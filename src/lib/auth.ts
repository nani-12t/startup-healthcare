import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { prisma } from './prisma'
import { Role, AccessScope } from '@prisma/client'

export interface JWTPayload {
  userId: string
  role: Role
  publicId: string
  iat?: number
  exp?: number
}

export interface ConsentPayload {
  patientId: string
  scopes: AccessScope[]
  iat?: number
  exp?: number
}

export class AuthError extends Error {
  constructor(message: string, public statusCode: number = 401) {
    super(message)
    this.name = 'AuthError'
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword)
}

export function generateJWT(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
  const secret = process.env.JWT_SECRET as string
  if (!secret) {
    throw new Error('JWT_SECRET not configured')
  }
  
  return jwt.sign(payload, secret, { expiresIn: '24h' })
}

export function generateConsentToken(patientId: string, scopes: AccessScope[], expiresInSeconds: number = 900): string {
  const secret = process.env.JWT_SECRET as string
  if (!secret) {
    throw new Error('JWT_SECRET not configured')
  }
  
  return jwt.sign({ patientId, scopes }, secret, { expiresIn: expiresInSeconds as any })
}

export function verifyJWT(token: string): JWTPayload {
  const secret = process.env.JWT_SECRET as string
  if (!secret) {
    throw new Error('JWT_SECRET not configured')
  }
  
  try {
    return jwt.verify(token, secret) as JWTPayload
  } catch (error) {
    throw new AuthError('Invalid or expired token')
  }
}

export function verifyConsentToken(token: string): ConsentPayload {
  const secret = process.env.JWT_SECRET as string
  if (!secret) {
    throw new Error('JWT_SECRET not configured')
  }
  
  try {
    return jwt.verify(token, secret) as ConsentPayload
  } catch (error) {
    throw new AuthError('Invalid or expired consent token')
  }
}

export async function authenticateUser(token: string): Promise<JWTPayload> {
  const payload = verifyJWT(token)
  
  // If DB is disabled, trust token without DB lookup
  if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
    return payload
  }
  
  // Check if user still exists in database
  const user = await (prisma as any).user.findUnique({
    where: { id: payload.userId }
  })
  
  if (!user) {
    throw new AuthError('User not found')
  }
  
  return payload
}

export function extractTokenFromHeader(authHeader: string | null): string {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AuthError('Missing or invalid authorization header')
  }
  
  return authHeader.substring(7)
}

export async function checkAccess(
  doctorId: string,
  patientId: string,
  requiredScopes: AccessScope[]
): Promise<boolean> {
  if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
    return true
  }
  const accessGrant = await (prisma as any).accessGrant.findFirst({
    where: {
      doctorId,
      patientId,
      expiresAt: { gt: new Date() }
    }
  })
  
  if (!accessGrant) {
    return false
  }
  
  // Check if all required scopes are granted
  return requiredScopes.every(scope => accessGrant.scopes.includes(scope))
}

export async function logAudit(
  userId: string,
  action: string,
  resource: string,
  resourceId: string,
  details?: any,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
    return
  }
  await (prisma as any).auditLog.create({
    data: {
      userId,
      action,
      resource,
      resourceId,
      details,
      ipAddress: ipAddress ?? undefined,
      userAgent: userAgent ?? undefined
    }
  })
}
