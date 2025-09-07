import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authenticateUser, logAudit } from '@/lib/auth'
import { validateAndExchangeQR } from '@/lib/qr'
import { qrExchangeSchema } from '@/lib/validation'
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
    
    // Check if user is a doctor
    if (user.role !== Role.DOCTOR) {
      return NextResponse.json(
        { success: false, error: 'Only doctors can exchange QR consent' },
        { status: 403 }
      )
    }
    
    // Get doctor profile
    const doctor = await prisma.doctor.findUnique({
      where: { userId: user.userId }
    })
    
    if (!doctor) {
      return NextResponse.json(
        { success: false, error: 'Doctor profile not found' },
        { status: 404 }
      )
    }
    
    // Parse request body
    const body = await request.json()
    const exchangeData = qrExchangeSchema.parse(body)
    
    // Validate and exchange QR consent
    const success = await validateAndExchangeQR(exchangeData.token, doctor.id)
    
    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired QR consent token' },
        { status: 400 }
      )
    }
    
    // Get the access grant details
    const accessGrant = await prisma.accessGrant.findFirst({
      where: {
        doctorId: doctor.id,
        expiresAt: { gt: new Date() }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        patient: {
          include: {
            user: true
          }
        }
      }
    })
    
    if (!accessGrant) {
      return NextResponse.json(
        { success: false, error: 'Failed to create access grant' },
        { status: 500 }
      )
    }
    
    // Log audit
    await logAudit(
      user.userId,
      'CREATE',
      'ACCESS_GRANT',
      accessGrant.id,
      { 
        patientId: accessGrant.patientId,
        scopes: accessGrant.scopes,
        expiresAt: accessGrant.expiresAt
      },
      request.headers.get('x-forwarded-for') ?? undefined,
      request.headers.get('user-agent') ?? undefined
    )
    
    return NextResponse.json({
      success: true,
      message: 'Access granted successfully',
      data: {
        accessGrant: {
          id: accessGrant.id,
          scopes: accessGrant.scopes,
          grantedAt: accessGrant.createdAt,
          expiresAt: accessGrant.expiresAt
        },
        patient: {
          id: accessGrant.patient.id,
          publicId: accessGrant.patient.publicId,
          name: accessGrant.patient.user.name
        }
      }
    })
    
  } catch (error: any) {
    console.error('QR exchange error:', error)
    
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
    
    // Check if user is a doctor
    if (user.role !== Role.DOCTOR) {
      return NextResponse.json(
        { success: false, error: 'Only doctors can access consent data' },
        { status: 403 }
      )
    }
    
    // Get doctor profile
    const doctor = await prisma.doctor.findUnique({
      where: { userId: user.userId }
    })
    
    if (!doctor) {
      return NextResponse.json(
        { success: false, error: 'Doctor profile not found' },
        { status: 404 }
      )
    }
    
    // Get active access grants
    const accessGrants = await prisma.accessGrant.findMany({
      where: {
        doctorId: doctor.id,
        expiresAt: { gt: new Date() }
      },
      include: {
        patient: {
          include: {
            user: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
    
    return NextResponse.json({
      success: true,
      data: accessGrants.map(grant => ({
        id: grant.id,
        patient: {
          id: grant.patient.id,
          publicId: grant.patient.publicId,
          name: grant.patient.user.name
        },
        scopes: grant.scopes,
        grantedAt: grant.createdAt,
        expiresAt: grant.expiresAt
      }))
    })
    
  } catch (error: any) {
    console.error('Access grants fetch error:', error)
    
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
