import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyPassword, generateJWT, logAudit } from '@/lib/auth'
import { loginSchema } from '@/lib/validation'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate login data
    const loginData = loginSchema.parse(body)
    
    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: loginData.email },
      include: {
        patient: true,
        doctor: {
          include: {
            hospital: true
          }
        },
        hospitalAdmin: {
          include: {
            hospital: true
          }
        },
        pharmacy: true
      }
    })
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials' },
        { status: 401 }
      )
    }
    
    // Verify password
    const isValidPassword = await verifyPassword(loginData.password, user.password)
    
    if (!isValidPassword) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials' },
        { status: 401 }
      )
    }
    
    // Generate JWT token
    const token = generateJWT({
      userId: user.id,
      role: user.role,
      publicId: user.publicId
    })
    
    // Log audit
    await logAudit(
      user.id,
      'LOGIN',
      'USER',
      user.id,
      { role: user.role, loginTime: new Date() },
      request.headers.get('x-forwarded-for') || undefined,
      request.headers.get('user-agent') || undefined
    )
    
    // Return user data and token
    const userData = {
      id: user.id,
      publicId: user.publicId,
      name: user.name,
      email: user.email,
      role: user.role,
      profile: user.patient || user.doctor || user.hospitalAdmin || user.pharmacy
    }
    
    return NextResponse.json({
      success: true,
      message: 'Login successful',
      data: {
        user: userData,
        token
      }
    })
    
  } catch (error: any) {
    console.error('Login error:', error)
    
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
