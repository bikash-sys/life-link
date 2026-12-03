import { z } from 'zod';

export const registerSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'Email is required')
      .email('Please provide a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .max(128, 'Password cannot exceed 128 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(150, 'Full name cannot exceed 150 characters'),
    phone: z
      .string()
      .trim()
      .min(7, 'Phone number must be at least 7 characters')
      .max(30, 'Phone number cannot exceed 30 characters'),
    city: z.string().trim().max(100).optional(),
    role: z.string().optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'Email is required')
      .email('Please provide a valid email address'),
    password: z
      .string()
      .min(1, 'Password is required'),
  })
  .strict();

export const googleAuthSchema = z
  .object({
    idToken: z.string().trim().min(10, 'Google ID token is required'),
  })
  .strict();

export const registerHospitalSchema = z
  .object({
    hospitalName: z
      .string()
      .trim()
      .min(2, 'Hospital name must be at least 2 characters')
      .max(150, 'Hospital name cannot exceed 150 characters'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'Email is required')
      .email('Please provide a valid email address'),
    contactPerson: z
      .string()
      .trim()
      .min(2, 'Contact person name must be at least 2 characters')
      .max(100, 'Contact person name cannot exceed 100 characters'),
    phone: z
      .string()
      .trim()
      .min(7, 'Phone number must be at least 7 characters')
      .max(30, 'Phone number cannot exceed 30 characters'),
    address: z
      .string()
      .trim()
      .min(5, 'Address must be at least 5 characters')
      .max(255, 'Address cannot exceed 255 characters'),
    city: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    postalCode: z.string().trim().max(20).optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .max(128, 'Password cannot exceed 128 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    sheetUrl: z
      .string()
      .trim()
      .max(500, 'Google Sheets URL cannot exceed 500 characters')
      .optional(),
    sheetMapping: z.record(z.string(), z.unknown()).optional(),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterHospitalInput = z.infer<typeof registerHospitalSchema>;
