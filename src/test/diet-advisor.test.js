import test from 'node:test';
import assert from 'node:assert/strict';
import { dietAdvisorSchema, parseDietAdvisorJson } from '../api/diet-advisor.schema.js';
import { MAX_PDF_BYTES } from '../api/diet-advisor.constants.js';

const validResult = {
  isMedicalReport: true,
  reportType: 'Blood test',
  keyFindings: [{ name: 'LDL cholesterol', value: '160 mg/dL', referenceRange: 'Below 100 mg/dL', status: 'high' }],
  foodsToInclude: [{ food: 'Oats', reason: 'Soluble fibre may support cholesterol management.', relatedFinding: 'LDL cholesterol: 160 mg/dL' }],
  foodsToLimit: [{ food: 'Fried snacks', reason: 'These often contain saturated fats.', relatedFinding: 'LDL cholesterol: 160 mg/dL' }],
  sampleMealPlan: { breakfast: 'Vegetable oats', lunch: 'Dal and brown rice', snack: 'Fruit', dinner: 'Roti and vegetables' },
  lifestyleTips: ['Walk regularly.', 'Drink water regularly.'],
  questionsForDoctor: ['Should I repeat this test?'],
  confidenceNotes: 'Values were taken only from the report.',
  disclaimer: 'General information only, not medical advice. Consult your doctor or a registered dietitian.',
};

test('PDF limit is below the Vercel 4.5 MB request limit', () => {
  assert.equal(MAX_PDF_BYTES, 4 * 1024 * 1024);
  assert.ok(MAX_PDF_BYTES < 4.5 * 1024 * 1024);
});

test('accepts a complete Gemini result', () => {
  assert.doesNotThrow(() => dietAdvisorSchema.parse(validResult));
});

test('rejects invalid finding status', () => {
  const invalid = structuredClone(validResult);
  invalid.keyFindings[0].status = 'critical';
  assert.equal(dietAdvisorSchema.safeParse(invalid).success, false);
});

test('requires the complete response shape', () => {
  assert.equal(dietAdvisorSchema.safeParse({ isMedicalReport: true }).success, false);
});

test('parses a mocked Gemini JSON response', () => {
  const result = parseDietAdvisorJson(JSON.stringify(validResult));
  assert.equal(result.success, true);
  assert.equal(result.data.reportType, 'Blood test');
});

test('classifies invalid mocked Gemini JSON', () => {
  assert.deepEqual(parseDietAdvisorJson('{bad json'), { success: false, error: 'invalid-json' });
  assert.equal(parseDietAdvisorJson('{"isMedicalReport":true}').success, false);
});
