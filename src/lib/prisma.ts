import { PrismaClient } from '@prisma/client'

// Allow running the app without a database by setting DISABLE_DB=true
const isDbDisabled = process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1'

type PrismaMock = {
  user: { findUnique: (...args: any[]) => Promise<any> }
  patient: { findUnique: (...args: any[]) => Promise<any> }
  doctor: { findUnique: (...args: any[]) => Promise<any> }
  hospitalAdmin: { findUnique: (...args: any[]) => Promise<any> }
  appointment: {
    findFirst: (...args: any[]) => Promise<any>
    findMany: (...args: any[]) => Promise<any[]>
    create: (...args: any[]) => Promise<any>
  }
  qRConsent: {
    create: (...args: any[]) => Promise<any>
    findFirst: (...args: any[]) => Promise<any>
    update: (...args: any[]) => Promise<any>
  }
  auditLog: { create: (...args: any[]) => Promise<void> }
  accessGrant: { findFirst: (...args: any[]) => Promise<any> }
  $disconnect?: () => Promise<void>
}

function createPrismaMock(): PrismaMock {
  return {
    user: {
      findUnique: async () => null,
    },
    patient: {
      findUnique: async () => null,
    },
    doctor: {
      findUnique: async () => null,
    },
    hospitalAdmin: {
      findUnique: async () => null,
    },
    appointment: {
      findFirst: async () => null,
      findMany: async () => [],
      create: async () => ({
        id: 'mock-id',
        publicId: 'mock-public-id',
        dateTime: new Date(),
        status: 'SCHEDULED',
        notes: null,
        patient: { id: 'mock-patient', publicId: 'mock-patient-public', user: { name: 'Mock Patient' } },
        doctor: { id: 'mock-doctor', publicId: 'mock-doctor-public', user: { name: 'Mock Doctor' }, specialization: 'General' },
        hospital: { id: 'mock-hospital', publicId: 'mock-hospital-public', name: 'Mock Hospital' },
      }),
    },
    qRConsent: {
      create: async () => ({ id: 'mock-qr', patientId: 'mock-patient', token: 'mock-token', scopes: [], expiresAt: new Date(), isUsed: false }),
      findFirst: async () => null,
      update: async () => ({}),
    },
    auditLog: {
      create: async () => {},
    },
    accessGrant: {
      findFirst: async () => null,
    },
    $disconnect: async () => {},
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | PrismaMock | undefined
}

export const prisma: PrismaClient | PrismaMock =
  globalForPrisma.prisma ?? (isDbDisabled ? createPrismaMock() : new PrismaClient())

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
