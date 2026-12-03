import { z } from 'zod';

export const bloodGroupEnum = z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);
export const urgencyEnum = z.enum(['NORMAL', 'URGENT', 'CRITICAL']);
export const requestTypeEnum = z.enum(['BLOOD', 'MEDICINE']);
export const requestScopeEnum = z.enum(['LOCAL', 'NATIONWIDE']);
export const requestStatusEnum = z.enum([
  'PENDING',
  'APPROVED',
  'RESERVED',
  'PARTIALLY_FULFILLED',
  'FULFILLED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
]);

const baseCreateFields = {
  facilityId: z.string().guid('Invalid facility ID format'),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(1000, 'Quantity cannot exceed 1000 units per request'),
  requestScope: requestScopeEnum.optional(),
  requesterCity: z.string().trim().max(100, 'City cannot exceed 100 characters').optional(),
  urgency: urgencyEnum.optional().default('NORMAL'),
  clinicalNotes: z.string().trim().max(1000, 'Clinical notes cannot exceed 1000 characters').optional(),
  expiresAt: z
    .string()
    .datetime({ message: 'expiresAt must be a valid ISO-8601 datetime' })
    .optional(),
};

export const createBloodRequestSchema = z
  .object({
    requestType: z.literal('BLOOD'),
    bloodGroup: bloodGroupEnum,
    bloodComponentId: z.string().guid('Invalid blood component ID format').optional(),
    componentId: z.string().guid('Invalid blood component ID format').optional(),
    ...baseCreateFields,
  })
  .strict()
  .refine((data) => Boolean(data.bloodComponentId || data.componentId), {
    message: 'Invalid blood component ID format',
    path: ['componentId'],
  })
  .transform((data) => {
    const resolvedId = (data.bloodComponentId || data.componentId)!;
    return {
      ...data,
      bloodComponentId: resolvedId,
      componentId: resolvedId,
    };
  });

export const createMedicineRequestSchema = z
  .object({
    requestType: z.literal('MEDICINE'),
    medicineId: z.string().guid('Invalid medicine ID format'),
    ...baseCreateFields,
  })
  .strict();

export const createRequestSchema = z.discriminatedUnion('requestType', [
  createBloodRequestSchema,
  createMedicineRequestSchema,
]);

export const listRequestsQuerySchema = z.object({
  status: requestStatusEnum.optional(),
  requestType: requestTypeEnum.optional(),
  urgency: urgencyEnum.optional(),
  search: z.string().trim().max(120).optional(),
  facilityId: z.string().guid('Invalid facility ID format').optional(),
  scope: z.enum(['mine', 'facility', 'all']).optional(),
  sortBy: z.enum(['createdAt', 'urgency', 'status']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const requestActionNotesSchema = z
  .object({
    notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional(),
  })
  .strict()
  .optional()
  .default({});

export const rejectRequestSchema = z
  .object({
    notes: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500).optional(),
    reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500).optional(),
  })
  .strict()
  .optional()
  .default({});

export const fulfilRequestSchema = z
  .object({
    batchId: z.string().guid('Invalid inventory batch ID format'),
    quantity: z.coerce
      .number()
      .int('Fulfilment quantity must be a whole number')
      .min(1, 'Fulfilment quantity must be at least 1')
      .max(1000, 'Fulfilment quantity cannot exceed 1000 units'),
    notes: z.string().trim().max(500).optional(),
    idempotencyKey: z.string().trim().min(4).max(120).optional(),
  })
  .strict();

export const bloodMatchQuerySchema = z.object({
  bloodGroup: bloodGroupEnum,
  componentId: z.string().guid('Invalid blood component ID format').optional(),
  componentCode: z.string().trim().min(1).max(50).optional(),
  quantity: z.coerce.number().int().min(1).max(1000).optional().default(1),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  verifiedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const medicineMatchQuerySchema = z.object({
  medicineId: z.string().guid('Invalid medicine ID format'),
  quantity: z.coerce.number().int().min(1).max(1000).optional().default(1),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  verifiedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  allowPartial: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export type CreateBloodRequestInput = z.infer<typeof createBloodRequestSchema>;
export type CreateMedicineRequestInput = z.infer<typeof createMedicineRequestSchema>;
export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type FulfilRequestInput = z.infer<typeof fulfilRequestSchema>;
export type BloodMatchQuery = z.infer<typeof bloodMatchQuerySchema>;
export type MedicineMatchQuery = z.infer<typeof medicineMatchQuerySchema>;

