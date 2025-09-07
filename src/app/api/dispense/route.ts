import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authenticateUser, logAudit } from '@/lib/auth'
import { dispenseSchema } from '@/lib/validation'
import { Role, PrescriptionStatus } from '@prisma/client'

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
    
    // Check if user is a pharmacy
    if (user.role !== Role.PHARMACY) {
      return NextResponse.json(
        { success: false, error: 'Only pharmacies can log dispense events' },
        { status: 403 }
      )
    }
    
    // Get pharmacy profile
    const pharmacy = await prisma.pharmacy.findUnique({
      where: { userId: user.userId }
    })
    
    if (!pharmacy) {
      return NextResponse.json(
        { success: false, error: 'Pharmacy profile not found' },
        { status: 404 }
      )
    }
    
    // Parse request body
    const body = await request.json()
    const dispenseData = dispenseSchema.parse(body)
    
    // Get prescription details
    const prescription = await prisma.prescription.findUnique({
      where: { id: dispenseData.prescriptionId },
      include: {
        patient: {
          include: {
            user: true
          }
        },
        doctor: {
          include: {
            user: true,
            hospital: true
          }
        }
      }
    })
    
    if (!prescription) {
      return NextResponse.json(
        { success: false, error: 'Prescription not found' },
        { status: 404 }
      )
    }
    
    // Check if prescription is already dispensed
    if (prescription.status === PrescriptionStatus.DISPENSED) {
      return NextResponse.json(
        { success: false, error: 'Prescription already dispensed' },
        { status: 400 }
      )
    }
    
    // Check if prescription has expired
    if (new Date() > prescription.expiresAt) {
      return NextResponse.json(
        { success: false, error: 'Prescription has expired' },
        { status: 400 }
      )
    }
    
    // Create dispense event
    const dispenseEvent = await prisma.dispenseEvent.create({
      data: {
        prescriptionId: prescription.id,
        pharmacyId: pharmacy.id,
        notes: dispenseData.notes
      }
    })
    
    // Update prescription status
    await prisma.prescription.update({
      where: { id: prescription.id },
      data: { status: PrescriptionStatus.DISPENSED }
    })
    
    // Log audit
    await logAudit(
      user.userId,
      'CREATE',
      'DISPENSE_EVENT',
      dispenseEvent.id,
      { 
        prescriptionId: prescription.id,
        patientId: prescription.patientId,
        notes: dispenseData.notes
      },
      request.headers.get('x-forwarded-for') ?? undefined,
      request.headers.get('user-agent') ?? undefined
    )
    
    return NextResponse.json({
      success: true,
      message: 'Dispense event logged successfully',
      data: {
        id: dispenseEvent.id,
        prescription: {
          id: prescription.id,
          publicId: prescription.publicId,
          medications: prescription.medications,
          notes: prescription.notes,
          status: PrescriptionStatus.DISPENSED,
          issuedAt: prescription.createdAt,
          expiresAt: prescription.expiresAt
        },
        patient: {
          id: prescription.patient.id,
          publicId: prescription.patient.publicId,
          name: prescription.patient.user.name
        },
        doctor: {
          id: prescription.doctor.id,
          publicId: prescription.doctor.publicId,
          name: prescription.doctor.user.name,
          specialty: prescription.doctor.specialization,
          hospital: prescription.doctor.hospital.name
        },
        pharmacy: {
          id: pharmacy.id,
          publicId: pharmacy.publicId,
          name: pharmacy.name
        },
        dispensedAt: dispenseEvent.dispensedAt,
        notes: dispenseEvent.notes
      }
    })
    
  } catch (error: any) {
    console.error('Dispense event creation error:', error)
    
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
    
    // Check if user is a pharmacy
    if (user.role !== Role.PHARMACY) {
      return NextResponse.json(
        { success: false, error: 'Only pharmacies can access dispense data' },
        { status: 403 }
      )
    }
    
    // Get pharmacy profile
    const pharmacy = await prisma.pharmacy.findUnique({
      where: { userId: user.userId }
    })
    
    if (!pharmacy) {
      return NextResponse.json(
        { success: false, error: 'Pharmacy profile not found' },
        { status: 404 }
      )
    }
    
    // Get dispense events for this pharmacy
    const dispenseEvents = await prisma.dispenseEvent.findMany({
      where: { pharmacyId: pharmacy.id },
      include: {
        prescription: {
          include: {
            patient: {
              include: {
                user: true
              }
            },
            doctor: {
              include: {
                user: true,
                hospital: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
    
    return NextResponse.json({
      success: true,
      data: dispenseEvents.map(event => ({
        id: event.id,
        prescription: {
          id: event.prescription.id,
          publicId: event.prescription.publicId,
          medications: event.prescription.medications,
          notes: event.prescription.notes,
          status: event.prescription.status,
          issuedAt: event.prescription.createdAt,
          expiresAt: event.prescription.expiresAt
        },
        patient: {
          id: event.prescription.patient.id,
          publicId: event.prescription.patient.publicId,
          name: event.prescription.patient.user.name
        },
        doctor: {
          id: event.prescription.doctor.id,
          publicId: event.prescription.doctor.publicId,
          name: event.prescription.doctor.user.name,
          specialty: event.prescription.doctor.specialization,
          hospital: event.prescription.doctor.hospital.name
        },
        dispensedAt: event.dispensedAt,
        notes: event.notes,
        createdAt: event.createdAt
      }))
    })
    
  } catch (error: any) {
    console.error('Dispense events fetch error:', error)
    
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
