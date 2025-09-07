import { z } from 'zod'
import { Role, AccessScope, AppointmentStatus, PrescriptionStatus } from '@prisma/client'

// User registration schemas
export const userRegistrationSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.nativeEnum(Role)
})

export const patientProfileSchema = z.object({
  dateOfBirth: z.string().datetime(),
  gender: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  emergencyContact: z.string().optional()
})

export const doctorProfileSchema = z.object({
  hospitalId: z.string().uuid(),
  license: z.string().min(1, 'License is required'),
  specialization: z.string().min(1, 'Specialization is required')
})

export const hospitalProfileSchema = z.object({
  name: z.string().min(1, 'Hospital name is required'),
  address: z.string().min(1, 'Address is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Invalid email address'),
  license: z.string().min(1, 'License is required')
})

export const pharmacyProfileSchema = z.object({
  name: z.string().min(1, 'Pharmacy name is required'),
  address: z.string().min(1, 'Address is required'),
  phone: z.string().min(1, 'Phone is required'),
  license: z.string().min(1, 'License is required')
})

// Login schema
export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required')
})

// Medical record schemas
export const medicalRecordSchema = z.object({
  diagnosis: z.string().min(1, 'Diagnosis is required'),
  symptoms: z.array(z.string()).min(1, 'At least one symptom is required'),
  vitals: z.record(z.any()), // JSON object for vitals
  notes: z.string().min(1, 'Notes are required'),
  attachments: z.array(z.string()).default([])
})

export const medicalRecordUpdateSchema = medicalRecordSchema.partial()

// Prescription schemas
export const prescriptionSchema = z.object({
  medications: z.array(z.object({
    name: z.string().min(1, 'Medication name is required'),
    dosage: z.string().min(1, 'Dosage is required'),
    frequency: z.string().min(1, 'Frequency is required'),
    duration: z.string().min(1, 'Duration is required')
  })).min(1, 'At least one medication is required'),
  instructions: z.string().min(1, 'Instructions are required'),
  expiresIn: z.number().int().min(1, 'Expiration time must be at least 1 day')
})

// Appointment schemas
export const appointmentSchema = z.object({
  doctorId: z.string().uuid(),
  hospitalId: z.string().uuid(),
  scheduledAt: z.string().datetime(),
  notes: z.string().optional()
})

export const appointmentUpdateSchema = z.object({
  status: z.nativeEnum(AppointmentStatus).optional(),
  notes: z.string().optional()
})

// Consent schemas
export const consentScopeSchema = z.object({
  scopes: z.array(z.nativeEnum(AccessScope)).min(1, 'At least one scope is required'),
  expiresIn: z.string().optional().default('15m')
})

export const qrExchangeSchema = z.object({
  token: z.string().min(1, 'QR token is required')
})

// Dispense schemas
export const dispenseSchema = z.object({
  prescriptionId: z.string().uuid(),
  notes: z.string().optional()
})

// File upload schemas
export const fileUploadSchema = z.object({
  fileName: z.string().min(1, 'File name is required'),
  contentType: z.string().min(1, 'Content type is required'),
  size: z.number().max(10 * 1024 * 1024, 'File size must be less than 10MB') // 10MB limit
})

// Search and filter schemas
export const searchSchema = z.object({
  query: z.string().optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20)
})

export const dateRangeSchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional()
})

// Response schemas
export const apiResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  data: z.any().optional(),
  error: z.string().optional()
})

export const paginatedResponseSchema = z.object({
  success: z.boolean(),
  data: z.array(z.any()),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number()
  })
})
