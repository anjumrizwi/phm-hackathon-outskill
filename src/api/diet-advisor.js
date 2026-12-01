import crypto from 'node:crypto';
import Busboy from 'busboy';
import { GoogleGenAI } from '@google/genai';
import { MAX_PDF_BYTES, DIET_ADVISOR_SYSTEM_INSTRUCTION, DIET_ADVISOR_USER_PROMPT } from './diet-advisor.constants.js';
import { dietAdvisorSchema, dietAdvisorJsonSchema, parseDietAdvisorJson } from './diet-advisor.schema.js';

const REQUEST_TIMEOUT_MS = 45000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const requestBuckets = new Map();

function send(res, status, body) {
  res.status(status).json(body);
}

function getClientKey(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '';
  return ip || req.headers['x-session-id'] || req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(req) {
  const key = getClientKey(req);
  const now = Date.now();
  const bucket = requestBuckets.get(key);
  if (!bucket || now - bucket.startedAt >= RATE_LIMIT_WINDOW_MS) {
    requestBuckets.set(key, { startedAt: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

async function readMultipartPdf(req) {
  return new Promise((resolve, reject) => {
    if (!req.headers['content-type']?.startsWith('multipart/form-data')) {
      reject(Object.assign(new Error('A PDF file is required.'), { code: 'BAD_REQUEST' }));
      return;
    }

    let file = null;
    let tooLarge = false;
    let wrongType = false;
    let consentAccepted = false;
    const chunks = [];
    const busboy = Busboy({
      headers: req.headers,
      limits: { files: 1, fields: 5, fileSize: MAX_PDF_BYTES },
    });

    busboy.on('field', (name, value) => {
      if (name === 'consent' && value === 'true') consentAccepted = true;
    });
    busboy.on('file', (_name, stream, info) => {
      if (info.mimeType !== 'application/pdf') {
        wrongType = true;
        stream.resume();
        return;
      }
      stream.on('limit', () => { tooLarge = true; stream.resume(); });
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('end', () => {
        file = { filename: info.filename, mimeType: info.mimeType, bytes: Buffer.concat(chunks) };
      });
    });
    busboy.on('finish', () => {
      if (!consentAccepted) return reject(Object.assign(new Error('Consent is required before analysis.'), { code: 'BAD_REQUEST' }));
      if (wrongType) return reject(Object.assign(new Error('Only PDF files are supported.'), { code: 'WRONG_TYPE' }));
      if (tooLarge || (file && file.bytes.length > MAX_PDF_BYTES)) return reject(Object.assign(new Error('The PDF exceeds the 4 MB limit.'), { code: 'TOO_LARGE' }));
      if (!file) return reject(Object.assign(new Error('A PDF file is required.'), { code: 'BAD_REQUEST' }));
      resolve(file);
    });
    busboy.on('error', reject);
    req.pipe(busboy);
  });
}

async function callGemini(pdfBytes) {
  if (!process.env.GEMINI_API_KEY) throw Object.assign(new Error('Gemini is not configured.'), { code: 'PROVIDER_CONFIG' });
  if (!process.env.GEMINI_MODEL) throw Object.assign(new Error('Gemini model is not configured.'), { code: 'PROVIDER_CONFIG' });

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL,
    contents: [{ role: 'user', parts: [
      { inlineData: { mimeType: 'application/pdf', data: pdfBytes.toString('base64') } },
      { text: DIET_ADVISOR_USER_PROMPT },
    ] }],
    config: {
      systemInstruction: DIET_ADVISOR_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseJsonSchema: dietAdvisorJsonSchema,
      abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  });

  const text = response.text;
  if (typeof text !== 'string' || !text.trim()) throw Object.assign(new Error('Gemini returned no JSON.'), { code: 'INVALID_JSON' });

  const validation = parseDietAdvisorJson(text);
  if (!validation.success) {
    const code = validation.error === 'invalid-json' ? 'INVALID_JSON' : 'INVALID_SCHEMA';
    throw Object.assign(new Error(code === 'INVALID_JSON' ? 'Gemini returned invalid JSON.' : 'Gemini returned a response with an invalid shape.'), { code });
  }
  return validation.data;
}

async function callGeminiWithRetry(pdfBytes) {
  try { return await callGemini(pdfBytes); }
  catch (error) {
    if (!['INVALID_JSON', 'INVALID_SCHEMA'].includes(error.code)) throw error;
    return callGemini(pdfBytes);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  const requestId = crypto.randomUUID();
  const startedAt = Date.now();
  let status = 200;

  try {
    if (isRateLimited(req)) {
      status = 429;
      return send(res, status, { error: 'Too many reports have been submitted. Please wait and try again.' });
    }

    const file = await readMultipartPdf(req);
    if (file.bytes.length < 5 || file.bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
      status = 400;
      return send(res, status, { error: 'The file is not a valid PDF.' });
    }

    const head = file.bytes.subarray(0, 64 * 1024).toString('latin1');
    if (/\/Encrypt\b/.test(head) || /\/P\s+\d+/.test(head)) {
      status = 400;
      return send(res, status, { error: 'Password-protected or encrypted PDFs are not supported.' });
    }

    const result = await callGeminiWithRetry(file.bytes);
    if (!result.isMedicalReport) {
      status = 422;
      return send(res, status, { error: 'This document does not appear to be a medical report. Please upload a readable medical report.' });
    }

    return send(res, 200, result);
  } catch (error) {
    if (error.code === 'WRONG_TYPE') status = 415;
    else if (error.code === 'TOO_LARGE') status = 413;
    else if (error.code === 'BAD_REQUEST') status = 400;
    else if (error.code === 'PROVIDER_CONFIG') status = 503;
    else if (error.name === 'TimeoutError' || error.name === 'AbortError') status = 504;
    else if (error.code === 'INVALID_JSON' || error.code === 'INVALID_SCHEMA') status = 502;
    else status = 502;

    let message;
    if (status === 504) message = 'The report analysis timed out. Please retry.';
    else if (status === 502) message = 'The report could not be analysed. Please retry.';
    else if (status === 503) message = 'Diet Advisor is temporarily unavailable.';
    else if (status === 429) message = 'Too many reports have been submitted. Please wait and try again.';
    else message = error.message || 'The report could not be processed.';

    return send(res, status, { error: message });
  } finally {
    console.error(JSON.stringify({ requestId, status, latencyMs: Date.now() - startedAt }));
  }
}
