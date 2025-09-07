import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authenticateUser, checkAccess, logAudit } from '@/lib/auth'
import { medicalRecordSchema, medicalRecordUpdateSchema } from '@/lib/validation'
import { Role, AccessScope } from '@prisma/client'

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
        { success: false, error: 'Only doctors can create medical records' },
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
    const recordData = medicalRecordSchema.parse(body)
    
    // Check if doctor has access to patient
    const patientId = body.patientId
    if (!patientId) {
      return NextResponse.json(
        { success: false, error: 'Patient ID is required' },
        { status: 400 }
      )
    }
    
    const hasAccess = await checkAccess(doctor.id, patientId, [AccessScope.WRITE_RECORDS])
    if (!hasAccess) {
      return NextResponse.json(
        { success: false, error: 'No access to patient records' },
        { status: 403 }
      )
    }
    
    // Create medical record
    const medicalRecord = await prisma.medicalRecord.create({
      data: {
        patientId,
        doctorId: doctor.id,
        diagnosis: recordData.diagnosis,
        vitals: recordData.vitals,
        notes: recordData.notes,
        attachments: recordData.attachments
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
      'MEDICAL_RECORD',
      medicalRecord.id,
      { 
        patientId,
        diagnosis: recordData.diagnosis
      },
      request.headers.get('x-forwarded-for') || undefined,
      request.headers.get('user-agent') || undefined
    )
    
    return NextResponse.json({
      success: true,
      message: 'Medical record created successfully',
      data: {
        id: medicalRecord.id,
        publicId: medicalRecord.publicId,
        diagnosis: medicalRecord.diagnosis,
        vitals: medicalRecord.vitals,
        notes: medicalRecord.notes,
        attachments: medicalRecord.attachments,
        createdAt: medicalRecord.createdAt,
        patient: {
          id: medicalRecord.patient.id,
          publicId: medicalRecord.patient.publicId,
          name: medicalRecord.patient.user.name
        },
        doctor: {
          id: medicalRecord.doctor.id,
          publicId: medicalRecord.doctor.publicId,
          name: medicalRecord.doctor.user.name,
          specialty: medicalRecord.doctor.specialization,
          hospital: medicalRecord.doctor.hospital.name
        }
      }
    })
    
  } catch (error: any) {
    console.error('Medical record creation error:', error)
    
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
    
    let records: any[] = []
    
    if (user.role === Role.PATIENT) {
      // Patient can only see their own records
      const patient = await prisma.patient.findUnique({
        where: { userId: user.userId }
      })
      
      if (!patient || patient.id !== patientId) {
        return NextResponse.json(
          { success: false, error: 'Access denied' },
          { status: 403 }
        )
      }
      
      records = await prisma.medicalRecord.findMany({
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
      // Doctor needs consent to access patient records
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
          { success: false, error: 'No access to patient records' },
          { status: 403 }
        )
      }
      
      records = await prisma.medicalRecord.findMany({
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
      
      // Log audit for record access
      await logAudit(
        user.userId,
        'READ',
        'MEDICAL_RECORDS',
        patientId,
        { 
          recordCount: records.length,
          patientId
        },
        request.headers.get('x-forwarded-for') || undefined,
        request.headers.get('user-agent') || undefined
      )
    }
    
    return NextResponse.json({
      success: true,
      data: records.map(record => ({
        id: record.id,
        publicId: record.publicId,
        diagnosis: record.diagnosis,
        vitals: record.vitals,
        notes: record.notes,
        attachments: record.attachments,
        createdAt: record.createdAt,
        doctor: record.doctor ? {
          id: record.doctor.id,
          publicId: record.doctor.publicId,
          name: record.doctor.user.name,
          specialty: record.doctor.specialization,
          hospital: record.doctor.hospital.name
        } : null,
        patient: record.patient ? {
          id: record.patient.id,
          publicId: record.patient.publicId,
          name: record.patient.user.name
        } : null
      }))
    })
    
  } catch (error: any) {
    console.error('Medical records fetch error:', error)
    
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
