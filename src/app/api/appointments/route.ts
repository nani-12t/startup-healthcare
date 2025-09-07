import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { authenticateUser, logAudit } from '@/lib/auth'
import { appointmentSchema } from '@/lib/validation'
import { Role, AppointmentStatus } from '@prisma/client'

export async function POST(request: NextRequest) {
  try {
    const db: any = prisma
    if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
      return NextResponse.json(
        { success: false, error: 'Database is disabled (DISABLE_DB). Enable DB to create appointments.' },
        { status: 503 }
      )
    }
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
    
    // Check if user is a patient or hospital admin
    if (user.role !== Role.PATIENT && user.role !== Role.HOSPITAL_ADMIN) {
      return NextResponse.json(
        { success: false, error: 'Only patients and hospital admins can create appointments' },
        { status: 403 }
      )
    }
    
    // Parse request body
    const body = await request.json()
    const appointmentData = appointmentSchema.parse(body)
    
    let patientId: string
    
    // If user is a patient, they can only create appointments for themselves
    if (user.role === Role.PATIENT) {
      const patient = await db.patient.findUnique({
        where: { userId: user.userId }
      })
      
      if (!patient) {
        return NextResponse.json(
          { success: false, error: 'Patient profile not found' },
          { status: 404 }
        )
      }
      
      patientId = patient.id
    } else {
      // Hospital admin must provide patientId in the request body
      try {
        patientId = z.string().uuid().parse(body.patientId)
      } catch {
        return NextResponse.json(
          { success: false, error: 'Valid patientId is required' },
          { status: 400 }
        )
      }
    }
    
    // Verify doctor exists and belongs to the specified hospital
    const doctor = await db.doctor.findUnique({
      where: { id: appointmentData.doctorId },
      include: { hospital: true }
    })
    
    if (!doctor) {
      return NextResponse.json(
        { success: false, error: 'Doctor not found' },
        { status: 404 }
      )
    }
    
    if (doctor.hospitalId !== appointmentData.hospitalId) {
      return NextResponse.json(
        { success: false, error: 'Doctor does not belong to the specified hospital' },
        { status: 400 }
      )
    }
    
    // Check if the time slot is available
    const conflictingAppointment = await db.appointment.findFirst({
      where: {
        doctorId: appointmentData.doctorId,
        dateTime: new Date(appointmentData.scheduledAt),
        status: {
          in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED]
        }
      }
    })
    
    if (conflictingAppointment) {
      return NextResponse.json(
        { success: false, error: 'Time slot is not available' },
        { status: 400 }
      )
    }
    
    // Create appointment
    const appointment = await db.appointment.create({
      data: {
        patientId,
        doctorId: appointmentData.doctorId,
        hospitalId: appointmentData.hospitalId,
        dateTime: new Date(appointmentData.scheduledAt),
        notes: appointmentData.notes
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
        },
        hospital: true
      }
    })
    
    // Log audit
    await logAudit(
      user.userId,
      'CREATE',
      'APPOINTMENT',
      appointment.id,
      { 
        patientId,
        doctorId: appointmentData.doctorId,
        hospitalId: appointmentData.hospitalId,
        scheduledAt: appointmentData.scheduledAt
      },
      request.headers.get('x-forwarded-for') ?? undefined,
      request.headers.get('user-agent') ?? undefined
    )
    
    return NextResponse.json({
      success: true,
      message: 'Appointment created successfully',
      data: {
        id: appointment.id,
        publicId: appointment.publicId,
        scheduledAt: appointment.dateTime,
        status: appointment.status,
        notes: appointment.notes,
        patient: {
          id: appointment.patient.id,
          publicId: appointment.patient.publicId,
          name: appointment.patient.user.name
        },
        doctor: {
          id: appointment.doctor.id,
          publicId: appointment.doctor.publicId,
          name: appointment.doctor.user.name,
          specialty: appointment.doctor.specialization
        },
        hospital: {
          id: appointment.hospital.id,
          publicId: appointment.hospital.publicId,
          name: appointment.hospital.name
        }
      }
    })
    
  } catch (error: any) {
    console.error('Appointment creation error:', error)
    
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
    const db: any = prisma
    if (process.env.DISABLE_DB === 'true' || process.env.DISABLE_DB === '1') {
      return NextResponse.json({ success: true, data: [] })
    }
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
    
    let appointments: any[] = []
    
    if (user.role === Role.PATIENT) {
      // Patient can only see their own appointments
      const patient = await db.patient.findUnique({
        where: { userId: user.userId }
      })
      
      if (!patient) {
        return NextResponse.json(
          { success: false, error: 'Patient profile not found' },
          { status: 404 }
        )
      }
      
      appointments = await db.appointment.findMany({
        where: { patientId: patient.id },
        include: {
          doctor: {
            include: {
              user: true,
              hospital: true
            }
          },
          hospital: true
        },
        orderBy: { dateTime: 'asc' }
      })
      
    } else if (user.role === Role.DOCTOR) {
      // Doctor can see appointments assigned to them
      const doctor = await db.doctor.findUnique({
        where: { userId: user.userId }
      })
      
      if (!doctor) {
        return NextResponse.json(
          { success: false, error: 'Doctor profile not found' },
          { status: 404 }
        )
      }
      
      appointments = await db.appointment.findMany({
        where: { doctorId: doctor.id },
        include: {
          patient: {
            include: {
              user: true
            }
          },
          hospital: true
        },
        orderBy: { dateTime: 'asc' }
      })
      
    } else if (user.role === Role.HOSPITAL_ADMIN) {
      // Hospital admin can see all appointments in their hospital
      const hospitalAdmin = await db.hospitalAdmin.findUnique({
        where: { userId: user.userId }
      })
      
      if (!hospitalAdmin) {
        return NextResponse.json(
          { success: false, error: 'Hospital admin profile not found' },
          { status: 404 }
        )
      }
      
      appointments = await db.appointment.findMany({
        where: { hospitalId: hospitalAdmin.hospitalId },
        include: {
          patient: {
            include: {
              user: true
            }
          },
          doctor: {
            include: {
              user: true
            }
          },
          hospital: true
        },
        orderBy: { dateTime: 'asc' }
      })
    }
    
    return NextResponse.json({
      success: true,
      data: appointments.map(appointment => ({
        id: appointment.id,
        publicId: appointment.publicId,
        scheduledAt: appointment.dateTime,
        status: appointment.status,
        notes: appointment.notes,
        patient: appointment.patient ? {
          id: appointment.patient.id,
          publicId: appointment.patient.publicId,
          name: appointment.patient.user.name
        } : null,
        doctor: appointment.doctor ? {
          id: appointment.doctor.id,
          publicId: appointment.doctor.publicId,
          name: appointment.doctor.user.name,
          specialty: appointment.doctor.specialization
        } : null,
        hospital: appointment.hospital ? {
          id: appointment.hospital.id,
          publicId: appointment.hospital.publicId,
          name: appointment.hospital.name
        } : null
      }))
    })
    
  } catch (error: any) {
    console.error('Appointments fetch error:', error)
    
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
