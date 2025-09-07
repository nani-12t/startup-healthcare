import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword, logAudit } from '@/lib/auth'
import { 
  userRegistrationSchema, 
  patientProfileSchema, 
  doctorProfileSchema, 
  hospitalProfileSchema, 
  pharmacyProfileSchema 
} from '@/lib/validation'
import { Role } from '@prisma/client'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate user registration data
    const userData = userRegistrationSchema.parse(body)
    
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: userData.email }
    })
    
    if (existingUser) {
      return NextResponse.json(
        { success: false, error: 'User with this email already exists' },
        { status: 400 }
      )
    }
    
    // Hash password
    const hashedPassword = await hashPassword(userData.password)
    
    // Create user
    const user = await prisma.user.create({
      data: {
        name: userData.name,
        email: userData.email,
        password: hashedPassword,
        role: userData.role
      }
    })
    
    // Create role-specific profile based on user role
    let profileData: any = {}
    
    switch (userData.role) {
      case Role.PATIENT:
        if (body.patientProfile) {
          const patientData = patientProfileSchema.parse(body.patientProfile)
          profileData = await prisma.patient.create({
            data: {
              userId: user.id,
              dateOfBirth: new Date(patientData.dateOfBirth),
              gender: patientData.gender ?? 'Unknown',
              phone: patientData.phone ?? null,
              address: patientData.address ?? null,
              emergencyContact: patientData.emergencyContact ?? null
            }
          })
        }
        break
        
      case Role.DOCTOR:
        if (body.doctorProfile) {
          const doctorData = doctorProfileSchema.parse(body.doctorProfile)
          profileData = await prisma.doctor.create({
            data: {
              userId: user.id,
              hospitalId: doctorData.hospitalId,
              license: doctorData.license,
              specialization: doctorData.specialization
            }
          })
        }
        break
        
      case Role.HOSPITAL_ADMIN:
        if (body.hospitalProfile) {
          const hospitalData = hospitalProfileSchema.parse(body.hospitalProfile)
          const hospital = await prisma.hospital.create({
            data: {
              name: hospitalData.name,
              address: hospitalData.address,
              phone: hospitalData.phone,
              email: hospitalData.email,
              license: hospitalData.license
            }
          })
          
          profileData = await prisma.hospitalAdmin.create({
            data: {
              userId: user.id,
              hospitalId: hospital.id
            }
          })
        }
        break
        
      case Role.PHARMACY:
        if (body.pharmacyProfile) {
          const pharmacyData = pharmacyProfileSchema.parse(body.pharmacyProfile)
          profileData = await prisma.pharmacy.create({
            data: {
              userId: user.id,
              name: pharmacyData.name,
              address: pharmacyData.address,
              phone: pharmacyData.phone,
              license: pharmacyData.license
            }
          })
        }
        break
    }
    
    // Log audit
    await logAudit(
      user.id,
      'CREATE',
      'USER',
      user.id,
      { role: user.role, profileCreated: !!profileData },
      request.headers.get('x-forwarded-for') || 'unknown',
      request.headers.get('user-agent')
    )
    
    return NextResponse.json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: {
          id: user.id,
          publicId: user.publicId,
          name: user.name,
          email: user.email,
          role: user.role
        },
        profile: profileData
      }
    })
    
  } catch (error: any) {
    console.error('Registration error:', error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: error.errors },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
