import * as QRCode from 'qrcode'
import { generateConsentToken } from './auth'
import { AccessScope } from '@prisma/client'
import { prisma } from './prisma'

export interface QRConsentData {
  qrCode: string
  token: string
  expiresAt: Date
  scopes: AccessScope[]
}

export async function generateConsentQR(
  patientId: string,
  scopes: AccessScope[] = [
    AccessScope.READ_RECORDS,
    AccessScope.WRITE_RECORDS,
    AccessScope.ISSUE_PRESCRIPTIONS
  ],
  expiresIn: string = '15m'
): Promise<QRConsentData> {
  if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
    const token = generateConsentToken(patientId, scopes, 900)
    const qrCode = await QRCode.toDataURL(token)
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000)
    return { qrCode, token, expiresAt, scopes }
  }
  // Generate the consent token
  // Convert expiresIn like '15m' | '1h' | '1d' to seconds for JWT
  let expiresInSeconds = 900
  const matchGen = expiresIn.match(/^(\d+)([mhd])$/)
  if (matchGen) {
    const amount = parseInt(matchGen[1], 10)
    const unit = matchGen[2]
    if (unit === 'm') expiresInSeconds = amount * 60
    if (unit === 'h') expiresInSeconds = amount * 60 * 60
    if (unit === 'd') expiresInSeconds = amount * 60 * 60 * 24
  }
  const token = generateConsentToken(patientId, scopes, expiresInSeconds)
  
  // Calculate expiration time
  const now = new Date()
  const expiresAt = new Date(now)
  // If expiresIn is provided in minutes like '15m', parse it; else default to 15m
  const match = expiresIn.match(/^(\d+)([mhd])$/)
  if (match) {
    const amount = parseInt(match[1], 10)
    const unit = match[2]
    if (unit === 'm') expiresAt.setMinutes(expiresAt.getMinutes() + amount)
    if (unit === 'h') expiresAt.setHours(expiresAt.getHours() + amount)
    if (unit === 'd') expiresAt.setDate(expiresAt.getDate() + amount)
  } else {
    expiresAt.setMinutes(expiresAt.getMinutes() + 15)
  }
  
  // Store the QR consent in database
  const qrConsent = await prisma.qRConsent.create({
    data: {
      patientId,
      token,
      scopes,
      expiresAt
    }
  })
  
  // Generate QR code image as data URL
  const qrCode = await QRCode.toDataURL(token, {
    errorCorrectionLevel: 'M',
    type: 'image/png',
    margin: 1,
    color: {
      dark: '#000000',
      light: '#FFFFFF'
    }
  })
  
  return {
    qrCode,
    token,
    expiresAt,
    scopes
  }
}

export async function validateAndExchangeQR(
  token: string,
  doctorId: string
): Promise<boolean> {
  try {
    if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
      return true
    }
    // Find the QR consent
    const qrConsent = await prisma.qRConsent.findFirst({
      where: {
        token,
        isUsed: false,
        expiresAt: { gt: new Date() }
      }
    })
    
    if (!qrConsent) {
      return false
    }
    
    // Mark as used
    await prisma.qRConsent.update({
      where: { id: qrConsent.id },
      data: { isUsed: true }
    })
    
    // Create access grant
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 24) // 24 hours access
    
    await prisma.accessGrant.create({
      data: {
        patientId: qrConsent.patientId,
        doctorId,
        scopes: qrConsent.scopes,
        expiresAt
      }
    })
    
    return true
  } catch (error) {
    console.error('Error exchanging QR consent:', error)
    return false
  }
}

export async function revokeAccess(
  patientId: string,
  doctorId: string
): Promise<void> {
  if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
    return
  }
  await prisma.accessGrant.updateMany({
    where: {
      patientId,
      doctorId,
      expiresAt: { gt: new Date() }
    },
    data: {
      expiresAt: new Date()
    }
  })
}

export async function getActiveAccessGrants(patientId: string) {
  if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
    return []
  }
  return prisma.accessGrant.findMany({
    where: {
      patientId,
      expiresAt: { gt: new Date() }
    },
    include: {
      doctor: {
        include: {
          user: true,
          hospital: true
        }
      }
    }
  })
}
