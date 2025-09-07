import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authenticateUser, logAudit } from '@/lib/auth'
import { generateConsentQR } from '@/lib/qr'
import { consentScopeSchema } from '@/lib/validation'
import { Role } from '@prisma/client'

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const authHeader = request.headers.get('authorization')
    const token = authHeader ? authHeader.substring(7) : ''
    
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Authorization token required' },
        { status: 401 }
      )
    }
    
    const user = await authenticateUser(token)
    
    // Check if user is a patient
    if (user.role !== Role.PATIENT) {
      return NextResponse.json(
        { success: false, error: 'Only patients can generate QR codes' },
        { status: 403 }
      )
    }
    
    // Get patient profile
    const patient = await prisma.patient.findUnique({
      where: { userId: user.userId }
    })
    
    if (!patient) {
      return NextResponse.json(
        { success: false, error: 'Patient profile not found' },
        { status: 404 }
      )
    }
    
    // Parse request body for custom scopes and expiration
    const body = await request.json()
    const consentData = consentScopeSchema.parse(body)
    
    // Generate QR consent
    const qrData = await generateConsentQR(
      patient.id,
      consentData.scopes,
      consentData.expiresIn
    )
    
    // Log audit
    await logAudit(
      user.userId,
      'CREATE',
      'QR_CONSENT',
      patient.id,
      { 
        scopes: consentData.scopes, 
        expiresIn: consentData.expiresIn,
        qrGenerated: true
      },
      request.headers.get('x-forwarded-for') || undefined,
      request.headers.get('user-agent') || undefined
    )
    
    return NextResponse.json({
      success: true,
      message: 'QR consent generated successfully',
      data: {
        qrCode: qrData.qrCode,
        expiresAt: qrData.expiresAt,
        scopes: qrData.scopes,
        token: qrData.token // For testing purposes, remove in production
      }
    })
    
  } catch (error: any) {
    console.error('QR generation error:', error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: error.errors },
        { status: 400 }
      )
    }
    
    if (error.name === 'AuthError') {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.statusCode }
      )
    }
    
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const authHeader = request.headers.get('authorization')
    const token = authHeader ? authHeader.substring(7) : ''
    
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Authorization token required' },
        { status: 401 }
      )
    }
    
    const user = await authenticateUser(token)
    
    // Check if user is a patient
    if (user.role !== Role.PATIENT) {
      return NextResponse.json(
        { success: false, error: 'Only patients can access QR data' },
        { status: 403 }
      )
    }
    
    // Get patient profile
    const patient = await prisma.patient.findUnique({
      where: { userId: user.userId }
    })
    
    if (!patient) {
      return NextResponse.json(
        { success: false, error: 'Patient profile not found' },
        { status: 404 }
      )
    }
    
    // Get active QR consents
    const qrConsents = await prisma.qRConsent.findMany({
      where: {
        patientId: patient.id,
        expiresAt: { gt: new Date() }
      },
      orderBy: { createdAt: 'desc' }
    })
    
    return NextResponse.json({
      success: true,
      data: qrConsents.map(consent => ({
        id: consent.id,
        scopes: consent.scopes,
        expiresAt: consent.expiresAt,
        isUsed: consent.isUsed,
        createdAt: consent.createdAt
      }))
    })
    
  } catch (error: any) {
    console.error('QR fetch error:', error)
    
    if (error.name === 'AuthError') {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.statusCode }
      )
    }
    
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
