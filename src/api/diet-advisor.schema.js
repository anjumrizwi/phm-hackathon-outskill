import { z } from 'zod';

export const dietAdvisorSchema = z.object({
  isMedicalReport: z.boolean(),
  reportType: z.string(),
  keyFindings: z.array(z.object({
    name: z.string(),
    value: z.string(),
    referenceRange: z.string(),
    status: z.enum(['low', 'normal', 'high', 'unknown']),
  })),
  foodsToInclude: z.array(z.object({
    food: z.string(),
    reason: z.string(),
    relatedFinding: z.string(),
  })),
  foodsToLimit: z.array(z.object({
    food: z.string(),
    reason: z.string(),
    relatedFinding: z.string(),
  })),
  sampleMealPlan: z.object({
    breakfast: z.string(),
    lunch: z.string(),
    snack: z.string(),
    dinner: z.string(),
  }),
  lifestyleTips: z.array(z.string()),
  questionsForDoctor: z.array(z.string()),
  confidenceNotes: z.string(),
  disclaimer: z.string(),
});

export function parseDietAdvisorJson(text) {
  let parsed;
  try { parsed = JSON.parse(text); }
  catch { return { success: false, error: 'invalid-json' }; }
  const result = dietAdvisorSchema.safeParse(parsed);
  return result.success
    ? { success: true, data: result.data }
    : { success: false, error: 'invalid-schema' };
}

export const dietAdvisorJsonSchema = {
  type: 'object',
  properties: {
    isMedicalReport: { type: 'boolean' },
    reportType: { type: 'string' },
    keyFindings: { type: 'array', items: { type: 'object', properties: {
      name: { type: 'string' }, value: { type: 'string' }, referenceRange: { type: 'string' },
      status: { type: 'string', enum: ['low', 'normal', 'high', 'unknown'] },
    }, required: ['name', 'value', 'referenceRange', 'status'] } },
    foodsToInclude: { type: 'array', items: { type: 'object', properties: {
      food: { type: 'string' }, reason: { type: 'string' }, relatedFinding: { type: 'string' },
    }, required: ['food', 'reason', 'relatedFinding'] } },
    foodsToLimit: { type: 'array', items: { type: 'object', properties: {
      food: { type: 'string' }, reason: { type: 'string' }, relatedFinding: { type: 'string' },
    }, required: ['food', 'reason', 'relatedFinding'] } },
    sampleMealPlan: { type: 'object', properties: {
      breakfast: { type: 'string' }, lunch: { type: 'string' }, snack: { type: 'string' }, dinner: { type: 'string' },
    }, required: ['breakfast', 'lunch', 'snack', 'dinner'] },
    lifestyleTips: { type: 'array', items: { type: 'string' } },
    questionsForDoctor: { type: 'array', items: { type: 'string' } },
    confidenceNotes: { type: 'string' },
    disclaimer: { type: 'string' },
  },
  required: ['isMedicalReport', 'reportType', 'keyFindings', 'foodsToInclude', 'foodsToLimit', 'sampleMealPlan', 'lifestyleTips', 'questionsForDoctor', 'confidenceNotes', 'disclaimer'],
};
