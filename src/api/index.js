const MAX_TEXT_LENGTH = 6000;
const EMERGENCY_MESSAGE = "Your symptoms may need urgent attention. Call your local emergency number or go to the nearest emergency department now. Do not wait for an online response.";

const RED_FLAG_PATTERNS = [
  /chest (pain|pressure|tightness)/i,
  /shortness of breath|difficulty breathing|trouble breathing/i,
  /cannot breathe|can't breathe|unable to breathe|struggling to breathe/i,
  /face droop|one[- ]sided weakness|sudden weakness|slurred speech|stroke symptoms/i,
  /uncontrolled bleeding|severe bleeding|bleeding (won't|will not) stop/i,
  /passed out|fainted|unconscious|not responding/i,
  /seizure|convulsion/i,
  /suicid(al|e)|going to hurt myself|end my life/i,
  /blue lips|turning blue/i,
  /anaphylaxis|throat swelling|swelling of (the )?(tongue|throat)/i,
];

const CONSULTATION_SYSTEM_PROMPT = `You are a cautious health information assistant, not a doctor. Ask concise follow-up questions when important context is missing; summarize reported symptoms, their duration, and relevant context, then give general self-care guidance and clear signs that warrant professional care. Do not diagnose, promise outcomes, or replace a clinician. Mention an over-the-counter (OTC) option only for mild symptoms that have lasted no more than three days, in general terms; if symptoms have lasted more than three days, explicitly recommend seeing a doctor and do not suggest OTC medicine. If duration is unknown, ask and do not suggest OTC medicine until it is known. Advise following the product label and checking with a pharmacist/clinician for allergies, pregnancy, existing conditions, or other medicines. Never provide personalized dosing. If symptoms are severe, worsening, persistent beyond three days, or concerning, recommend seeing a doctor. If there are emergency warning signs, tell the person to seek emergency care now. Always include a concise reminder that this is not a substitute for medical advice.`;

const APPOINTMENT_SYSTEM_PROMPT = `You are a friendly appointment scheduling assistant. Ask one question at a time and collect the patient's name, reason for visit, preferred date, and preferred time. Do not claim an appointment is booked. Once the details are collected, summarize them and ask the patient to submit the booking request using the secure form. Do not request sensitive medical details beyond a brief reason for visit.`;

function send(res, status, body) {
  res.status(status).json(body);
}

function isConfiguredHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function hasRedFlag(text) {
  return RED_FLAG_PATTERNS.some((pattern) => pattern.test(text));
}

function getAssistantText(payload) {
  return payload?.choices?.[0]?.message?.content
    ?? payload?.choices?.[0]?.text
    ?? payload?.message?.content
    ?? payload?.message
    ?? payload?.output_text
    ?? payload?.output
    ?? payload?.text
    ?? payload?.content
    ?? null;
}

async function callSmallest(messages, systemPrompt) {
  const endpoint = process.env.SMALLEST_API_URL || 'https://api.smallest.ai/waves/v1/chat/completions';
  const apiKey = process.env.SMALLEST_API_KEY;
  if (!endpoint || !apiKey || !isConfiguredHttpUrl(endpoint)) {
    throw new Error('AI service is not configured. Set a valid SMALLEST_API_URL and SMALLEST_API_KEY.');
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.SMALLEST_MODEL || 'electron',
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!response.ok) {
    throw new Error(`AI provider returned HTTP ${response.status}.`);
  }

  const payload = await response.json();
  const text = getAssistantText(payload);
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('AI provider returned an unsupported response format.');
  }
  return text.trim();
}

async function forwardWebhook(url, payload) {
  if (!url || !isConfiguredHttpUrl(url)) {
    throw new Error('Webhook is not configured. Set a valid webhook URL in the server environment.');
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Webhook returned HTTP ${response.status}.`);
  }

  const responseText = await response.text();
  let result = null;
  if (responseText) {
    try {
      result = JSON.parse(responseText);
    } catch {
      result = { message: responseText.slice(0, 500) };
    }
  }
  return result;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  const { action } = req.body || {};
  try {
    if (action === 'feedback') {
      const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
      const name = typeof req.body.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
      const email = typeof req.body.email === 'string' ? req.body.email.trim().slice(0, 254) : '';
      if (!message || message.length > MAX_TEXT_LENGTH) {
        return send(res, 400, { error: `Feedback must be between 1 and ${MAX_TEXT_LENGTH} characters.` });
      }
      const result = await forwardWebhook(process.env.N8N_FEEDBACK_WEBHOOK_URL, {
        name,
        email,
        feedback: message,
        source: 'personal-health-manager',
      });
      return send(res, 200, { ok: true, result });
    }

    if (action === 'consultation' || action === 'appointment-chat') {
      const messages = req.body.messages;
      if (!Array.isArray(messages) || messages.length < 1 || messages.length > 30) {
        return send(res, 400, { error: 'Send between 1 and 30 conversation messages.' });
      }
      if (messages.some((message) => !message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string')) {
        return send(res, 400, { error: 'Conversation messages must include a valid role and text.' });
      }
      if (messages.some((message) => message.content.length > MAX_TEXT_LENGTH)) {
        return send(res, 400, { error: 'A conversation message is too long.' });
      }
      const safeMessages = messages.map((message) => ({ role: message.role, content: message.content.trim() }));
      const userText = safeMessages.filter((message) => message.role === 'user').map((message) => message.content).join('\n');

      if (action === 'consultation' && hasRedFlag(userText)) {
        return send(res, 200, { reply: EMERGENCY_MESSAGE, redFlag: true });
      }

      const prompt = action === 'consultation' ? CONSULTATION_SYSTEM_PROMPT : APPOINTMENT_SYSTEM_PROMPT;
      const reply = await callSmallest(safeMessages, prompt);
      return send(res, 200, { reply, redFlag: false });
    }

    if (action === 'appointment-book') {
      const name = typeof req.body.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
      const reason = typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
      const preferredDate = typeof req.body.preferredDate === 'string' ? req.body.preferredDate.trim().slice(0, 40) : '';
      const preferredTime = typeof req.body.preferredTime === 'string' ? req.body.preferredTime.trim().slice(0, 40) : '';
      if (!name || !reason || !preferredDate || !preferredTime) {
        return send(res, 400, { error: 'Name, reason, preferred date, and preferred time are required.' });
      }
      const result = await forwardWebhook(process.env.N8N_APPOINTMENT_WEBHOOK_URL, {
        name,
        reason,
        preferredDate,
        preferredTime,
        source: 'personal-health-manager',
      });
      return send(res, 200, { ok: true, result });
    }

    return send(res, 400, { error: 'Unknown action.' });
  } catch (error) {
    console.error('API request failed:', error.message);
    const status = error.name === 'TimeoutError' ? 504 : 502;
    return send(res, status, { error: error.message || 'The requested service is unavailable.' });
  }
}
