'use client'

import React, { useState } from 'react'
import { Role } from '@prisma/client'

export default function Home() {
  const [isLogin, setIsLogin] = useState(true)
  const [selectedRole, setSelectedRole] = useState<Role>(Role.PATIENT)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    // Patient specific
    dateOfBirth: '',
    gender: '',
    phone: '',
    address: '',
    emergencyContact: '',
    
    // Doctor specific
    hospitalId: '',
    license: '',
    specialization: '',
    // Hospital specific
    hospitalName: '',
    hospitalAddress: '',
    hospitalPhone: '',
    hospitalEmail: '',
    hospitalLicense: '',
    // Pharmacy specific
    pharmacyName: '',
    pharmacyAddress: '',
    pharmacyPhone: '',
    pharmacyLicense: ''
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (isLogin) {
      // Handle login
      try {
        const response = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: formData.email,
            password: formData.password
          })
        })
        
        const data = await response.json()
        
        if (data.success) {
          localStorage.setItem('token', data.data.token)
          localStorage.setItem('user', JSON.stringify(data.data.user))
          
          // Redirect based on role
          switch (data.data.user.role) {
            case Role.PATIENT:
              window.location.href = '/patient/dashboard'
              break
            case Role.DOCTOR:
              window.location.href = '/doctor/dashboard'
              break
            case Role.HOSPITAL_ADMIN:
              window.location.href = '/hospital/dashboard'
              break
            case Role.PHARMACY:
              window.location.href = '/pharmacy/dashboard'
              break
          }
        } else {
          alert(data.error)
        }
      } catch (error) {
        console.error('Login error:', error)
        alert('Login failed')
      }
    } else {
      // Handle registration
      if (formData.password !== formData.confirmPassword) {
        alert('Passwords do not match')
        return
      }
      
      try {
        const registrationData: any = {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: selectedRole
        }
        
        // Add role-specific profile data
        switch (selectedRole) {
          case Role.PATIENT:
            registrationData.patientProfile = {
              dateOfBirth: formData.dateOfBirth,
              gender: formData.gender || undefined,
              phone: formData.phone || undefined,
              address: formData.address || undefined,
              emergencyContact: formData.emergencyContact || undefined
            }
            break
            
          case Role.DOCTOR:
            registrationData.doctorProfile = {
              hospitalId: formData.hospitalId,
              license: formData.license,
              specialization: formData.specialization
            }
            break
            
          case Role.HOSPITAL_ADMIN:
            registrationData.hospitalProfile = {
              name: formData.hospitalName,
              address: formData.hospitalAddress,
              phone: formData.hospitalPhone,
              email: formData.hospitalEmail,
              license: formData.hospitalLicense
            }
            break
            
          case Role.PHARMACY:
            registrationData.pharmacyProfile = {
              name: formData.pharmacyName,
              address: formData.pharmacyAddress,
              phone: formData.pharmacyPhone,
              license: formData.pharmacyLicense
            }
            break
        }
        
        const response = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(registrationData)
        })
        
        const data = await response.json()
        
        if (data.success) {
          alert('Registration successful! Please login.')
          setIsLogin(true)
          setFormData({
            name: '', email: '', password: '', confirmPassword: '',
            dateOfBirth: '', gender: '', phone: '', address: '', emergencyContact: '',
            hospitalId: '', license: '', specialization: '',
            hospitalName: '', hospitalAddress: '', hospitalPhone: '', hospitalEmail: '', hospitalLicense: '',
            pharmacyName: '', pharmacyAddress: '', pharmacyPhone: '', pharmacyLicense: ''
          })
        } else {
          alert(data.error)
        }
      } catch (error) {
        console.error('Registration error:', error)
        alert('Registration failed')
      }
    }
  }

  const renderRoleSpecificFields = () => {
    switch (selectedRole) {
      case Role.PATIENT:
        return (
          <>
            <div>
              <label className="form-label">Date of Birth</label>
              <input
                type="date"
                className="input-field"
                value={formData.dateOfBirth}
                onChange={(e) => setFormData({...formData, dateOfBirth: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Gender</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g., Male / Female / Other"
                value={formData.gender}
                onChange={(e) => setFormData({...formData, gender: e.target.value})}
              />
            </div>
            <div>
              <label className="form-label">Phone</label>
              <input
                type="tel"
                className="input-field"
                placeholder="Phone number"
                value={formData.phone}
                onChange={(e) => setFormData({...formData, phone: e.target.value})}
              />
            </div>
            <div>
              <label className="form-label">Address</label>
              <input
                type="text"
                className="input-field"
                placeholder="Street, City"
                value={formData.address}
                onChange={(e) => setFormData({...formData, address: e.target.value})}
              />
            </div>
            <div>
              <label className="label">Emergency Contact</label>
              <input
                type="text"
                className="input-field"
                placeholder="Emergency contact name"
                value={formData.emergencyContact}
                onChange={(e) => setFormData({...formData, emergencyContact: e.target.value})}
              />
            </div>
          </>
        )
        
      case Role.DOCTOR:
        return (
          <>
            <div>
              <label className="form-label">Hospital ID</label>
              <input
                type="text"
                className="input-field"
                placeholder="Enter hospital ID"
                value={formData.hospitalId}
                onChange={(e) => setFormData({...formData, hospitalId: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Medical License</label>
              <input
                type="text"
                className="input-field"
                placeholder="Medical license number"
                value={formData.license}
                onChange={(e) => setFormData({...formData, license: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Specialization</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g., Cardiology, Neurology"
                value={formData.specialization}
                onChange={(e) => setFormData({...formData, specialization: e.target.value})}
                required
              />
            </div>
          </>
        )
        
      case Role.HOSPITAL_ADMIN:
        return (
          <>
            <div>
              <label className="form-label">Hospital Name</label>
              <input
                type="text"
                className="input-field"
                placeholder="Hospital name"
                value={formData.hospitalName}
                onChange={(e) => setFormData({...formData, hospitalName: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Hospital Address</label>
              <input
                type="text"
                className="input-field"
                placeholder="Hospital address"
                value={formData.hospitalAddress}
                onChange={(e) => setFormData({...formData, hospitalAddress: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Hospital Phone</label>
              <input
                type="tel"
                className="input-field"
                placeholder="Hospital phone"
                value={formData.hospitalPhone}
                onChange={(e) => setFormData({...formData, hospitalPhone: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Hospital Email</label>
              <input
                type="email"
                className="input-field"
                placeholder="Hospital email"
                value={formData.hospitalEmail}
                onChange={(e) => setFormData({...formData, hospitalEmail: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Hospital License</label>
              <input
                type="text"
                className="input-field"
                placeholder="Hospital license number"
                value={formData.hospitalLicense}
                onChange={(e) => setFormData({...formData, hospitalLicense: e.target.value})}
                required
              />
            </div>
          </>
        )
        
      case Role.PHARMACY:
        return (
          <>
            <div>
              <label className="form-label">Pharmacy Name</label>
              <input
                type="text"
                className="input-field"
                placeholder="Pharmacy name"
                value={formData.pharmacyName}
                onChange={(e) => setFormData({...formData, pharmacyName: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Pharmacy Address</label>
              <input
                type="text"
                className="input-field"
                placeholder="Pharmacy address"
                value={formData.pharmacyAddress}
                onChange={(e) => setFormData({...formData, pharmacyAddress: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Pharmacy Phone</label>
              <input
                type="tel"
                className="input-field"
                placeholder="Pharmacy phone"
                value={formData.pharmacyPhone}
                onChange={(e) => setFormData({...formData, pharmacyPhone: e.target.value})}
                required
              />
            </div>
            <div>
              <label className="form-label">Pharmacy License</label>
              <input
                type="text"
                className="input-field"
                placeholder="Pharmacy license number"
                value={formData.pharmacyLicense}
                onChange={(e) => setFormData({...formData, pharmacyLicense: e.target.value})}
                required
              />
            </div>
          </>
        )
        
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Medical Health Records
            </h1>
            <p className="text-xl text-gray-600">
              Secure, privacy-focused medical records management system
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Login Form */}
            <div className="card">
              <h2 className="text-2xl font-semibold mb-6 text-center">
                {isLogin ? 'Sign In' : 'Create Account'}
              </h2>
              
              <form onSubmit={handleSubmit} className="space-y-4">
                {!isLogin && (
                  <div>
                    <label className="form-label">Full Name</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Enter your full name"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      required
                    />
                  </div>
                )}
                
                <div>
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="input-field"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    required
                  />
                </div>
                
                <div>
                  <label className="form-label">Password</label>
                  <input
                    type="password"
                    className="input-field"
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={(e) => setFormData({...formData, password: e.target.value})}
                    required
                  />
                </div>
                
                {!isLogin && (
                  <>
                    <div>
                      <label className="form-label">Confirm Password</label>
                      <input
                        type="password"
                        className="input-field"
                        placeholder="Confirm your password"
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
                        required
                      />
                    </div>
                    
                    <div>
                      <label className="form-label">Role</label>
                      <select
                        className="input-field"
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value as Role)}
                        required
                      >
                        <option value={Role.PATIENT}>Patient</option>
                        <option value={Role.DOCTOR}>Doctor</option>
                        <option value={Role.HOSPITAL_ADMIN}>Hospital Admin</option>
                        <option value={Role.PHARMACY}>Pharmacy</option>
                      </select>
                    </div>
                    
                    {renderRoleSpecificFields()}
                  </>
                )}
                
                <button
                  type="submit"
                  className="btn-primary w-full"
                >
                  {isLogin ? 'Sign In' : 'Create Account'}
                </button>
              </form>
              
              <div className="mt-6 text-center">
                <button
                  onClick={() => {
                    setIsLogin(!isLogin)
                    setFormData({
                      name: '', email: '', password: '', confirmPassword: '',
                      dateOfBirth: '', gender: '', phone: '', address: '', emergencyContact: '',
                      hospitalId: '', license: '', specialization: '',
                      hospitalName: '', hospitalAddress: '', hospitalPhone: '', hospitalEmail: '', hospitalLicense: '',
                      pharmacyName: '', pharmacyAddress: '', pharmacyPhone: '', pharmacyLicense: ''
                    })
                  }}
                  className="text-blue-600 hover:text-blue-800 underline"
                >
                  {isLogin ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
                </button>
              </div>
            </div>

            {/* Info Panel */}
            <div className="card">
              <h3 className="text-xl font-semibold mb-4">Features</h3>
              <ul className="space-y-3 text-gray-600">
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  Secure JWT authentication
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  Role-based access control
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  QR code consent sharing
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  Medical records management
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  Prescription tracking
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  Appointment scheduling
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  Comprehensive audit logging
                </li>
              </ul>
              
              <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                <h4 className="font-semibold text-blue-800 mb-2">Getting Started</h4>
                <p className="text-blue-700 text-sm">
                  Choose your role and create an account to get started with secure medical records management.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
