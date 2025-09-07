import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authenticateUser, checkAccess, logAudit } from '@/lib/auth'
import { prescriptionSchema } from '@/lib/validation'
import { Role, AccessScope, PrescriptionStatus } from '@prisma/client'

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
        { success: false, error: 'Only doctors can issue prescriptions' },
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
    const prescriptionData = prescriptionSchema.parse(body)
    
    // Check if doctor has access to patient
    const patientId = body.patientId
    if (!patientId) {
      return NextResponse.json(
        { success: false, error: 'Patient ID is required' },
        { status: 400 }
      )
    }
    
    const hasAccess = await checkAccess(doctor.id, patientId, [AccessScope.ISSUE_PRESCRIPTIONS])
    if (!hasAccess) {
      return NextResponse.json(
        { success: false, error: 'No access to issue prescriptions for this patient' },
        { status: 403 }
      )
    }
    
    // Calculate expiration date
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + prescriptionData.expiresIn)
    
    // Map top-level fields required by schema from first medication
    const firstMedication = prescriptionData.medications[0]
    const topLevelDosage = firstMedication.dosage
    const topLevelFrequency = firstMedication.frequency
    const topLevelDuration = firstMedication.duration
    
    // Create prescription
    const prescription = await prisma.prescription.create({
      data: {
        patientId,
        doctorId: doctor.id,
        medications: prescriptionData.medications,
        notes: prescriptionData.instructions,
        dosage: topLevelDosage,
        frequency: topLevelFrequency,
        duration: topLevelDuration,
        expiresAt
      },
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
    
    // Log audit
    await logAudit(
      user.userId,
      'CREATE',
      'PRESCRIPTION',
      prescription.id,
      { 
        patientId,
        medicationCount: prescriptionData.medications.length,
        expiresAt
      },
      request.headers.get('x-forwarded-for') || undefined,
      request.headers.get('user-agent') || undefined
    )
    
    return NextResponse.json({
      success: true,
      message: 'Prescription issued successfully',
      data: {
        id: prescription.id,
        publicId: prescription.publicId,
        medications: prescription.medications,
        notes: prescription.notes,
        status: prescription.status,
        issuedAt: prescription.createdAt,
        expiresAt: prescription.expiresAt,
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
        }
      }
    })
    
  } catch (error: any) {
    console.error('Prescription creation error:', error)
    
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
    const { searchParams } = new URL(request.url)
    const patientId = searchParams.get('patientId')
    
    if (!patientId) {
      return NextResponse.json(
        { success: false, error: 'Patient ID is required' },
        { status: 400 }
      )
    }
    
    let prescriptions: any[] = []
    
    if (user.role === Role.PATIENT) {
      // Patient can only see their own prescriptions
      const patient = await prisma.patient.findUnique({
        where: { userId: user.userId }
      })
      
      if (!patient || patient.id !== patientId) {
        return NextResponse.json(
          { success: false, error: 'Access denied' },
          { status: 403 }
        )
      }
      
      prescriptions = await prisma.prescription.findMany({
        where: { patientId },
        include: {
          doctor: {
            include: {
              user: true,
              hospital: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      })
      
    } else if (user.role === Role.DOCTOR) {
      // Doctor needs consent to access patient prescriptions
      const doctor = await prisma.doctor.findUnique({
        where: { userId: user.userId }
      })
      
      if (!doctor) {
        return NextResponse.json(
          { success: false, error: 'Doctor profile not found' },
          { status: 404 }
        )
      }
      
      const hasAccess = await checkAccess(doctor.id, patientId, [AccessScope.READ_RECORDS])
      if (!hasAccess) {
        return NextResponse.json(
          { success: false, error: 'No access to patient prescriptions' },
          { status: 403 }
        )
      }
      
      prescriptions = await prisma.prescription.findMany({
        where: { patientId },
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
        },
        orderBy: { createdAt: 'desc' }
      })
      
      // Log audit for prescription access
      await logAudit(
        user.userId,
        'READ',
        'PRESCRIPTIONS',
        patientId,
        { 
          prescriptionCount: prescriptions.length,
          patientId
        },
        request.headers.get('x-forwarded-for') || undefined,
        request.headers.get('user-agent') || undefined
      )
    }
    
    return NextResponse.json({
      success: true,
      data: prescriptions.map(prescription => ({
        id: prescription.id,
        publicId: prescription.publicId,
        medications: prescription.medications,
        notes: prescription.notes,
        status: prescription.status,
        issuedAt: prescription.createdAt,
        expiresAt: prescription.expiresAt,
        doctor: prescription.doctor ? {
          id: prescription.doctor.id,
          publicId: prescription.doctor.publicId,
          name: prescription.doctor.user.name,
          specialty: prescription.doctor.specialization,
          hospital: prescription.doctor.hospital.name
        } : null,
        patient: prescription.patient ? {
          id: prescription.patient.id,
          publicId: prescription.patient.publicId,
          name: prescription.patient.user.name
        } : null
      }))
    })
    
  } catch (error: any) {
    console.error('Prescriptions fetch error:', error)
    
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
