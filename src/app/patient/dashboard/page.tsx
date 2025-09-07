'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface MedicalRecord {
  id: string
  publicId: string
  diagnosis: string
  symptoms: string[]
  notes: string
  createdAt: string
  doctor: {
    name: string
    specialty: string
    hospital: string
  }
}

interface Prescription {
  id: string
  publicId: string
  medications: any[]
  instructions: string
  status: string
  issuedAt: string
  expiresAt: string
  doctor: {
    name: string
    specialty: string
    hospital: string
  }
}

export default function PatientDashboard() {
  const [user, setUser] = useState<User | null>(null)
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>([])
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')
    
    if (!token || !userData) {
      window.location.href = '/'
      return
    }
    
    const parsedUser = JSON.parse(userData)
    if (parsedUser.role !== 'PATIENT') {
      window.location.href = '/'
      return
    }
    
    setUser(parsedUser)
    fetchPatientData(token)
  }, [])

  const fetchPatientData = async (token: string) => {
    try {
      // Get patient profile to get patient ID
      const patientResponse = await fetch('/api/patient/qr', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (patientResponse.ok) {
        const patientData = await patientResponse.json()
        const patientId = patientData.data?.[0]?.patientId || user?.id
        
        // Fetch medical records
        const recordsResponse = await fetch(`/api/records?patientId=${patientId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
        
        if (recordsResponse.ok) {
          const recordsData = await recordsResponse.json()
          setMedicalRecords(recordsData.data || [])
        }
        
        // Fetch prescriptions
        const prescriptionsResponse = await fetch(`/api/prescriptions?patientId=${patientId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
        
        if (prescriptionsResponse.ok) {
          const prescriptionsData = await prescriptionsResponse.json()
          setPrescriptions(prescriptionsData.data || [])
        }
      }
    } catch (error) {
      console.error('Error fetching patient data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    window.location.href = '/'
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Patient Dashboard</h1>
              <p className="text-gray-600">Welcome back, {user.name}</p>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/patient/share" className="btn-primary">
                Generate QR Code
              </Link>
              <button onClick={handleLogout} className="btn-secondary">
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card text-center">
            <div className="text-3xl font-bold text-blue-600 mb-2">
              {medicalRecords.length}
            </div>
            <div className="text-gray-600">Medical Records</div>
          </div>
          
          <div className="card text-center">
            <div className="text-3xl font-bold text-green-600 mb-2">
              {prescriptions.length}
            </div>
            <div className="text-gray-600">Prescriptions</div>
          </div>
          
          <div className="card text-center">
            <Link href="/patient/share" className="block">
              <div className="text-3xl font-bold text-purple-600 mb-2">
                QR
              </div>
              <div className="text-gray-600">Share Access</div>
            </Link>
          </div>
        </div>

        {/* Medical Records */}
        <div className="card mb-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Medical Records</h2>
            <span className="text-sm text-gray-500">
              {medicalRecords.length} record{medicalRecords.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          {medicalRecords.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No medical records found.</p>
              <p className="text-sm">Records will appear here when doctors create them.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {medicalRecords.map((record) => (
                <div key={record.id} className="border rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-900">{record.diagnosis}</h3>
                      <p className="text-sm text-gray-600 mt-1">{record.notes}</p>
                      <div className="flex items-center mt-2 text-sm text-gray-500">
                        <span>Dr. {record.doctor.name}</span>
                        <span className="mx-2">•</span>
                        <span>{record.doctor.specialty}</span>
                        <span className="mx-2">•</span>
                        <span>{record.doctor.hospital}</span>
                      </div>
                    </div>
                    <div className="text-right text-sm text-gray-500">
                      <div>{new Date(record.createdAt).toLocaleDateString()}</div>
                      <div className="text-xs">{record.publicId}</div>
                    </div>
                  </div>
                  {record.symptoms.length > 0 && (
                    <div className="mt-3">
                      <span className="text-sm font-medium text-gray-700">Symptoms: </span>
                      <span className="text-sm text-gray-600">
                        {record.symptoms.join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Prescriptions */}
        <div className="card">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Prescriptions</h2>
            <span className="text-sm text-gray-500">
              {prescriptions.length} prescription{prescriptions.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          {prescriptions.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No prescriptions found.</p>
              <p className="text-sm">Prescriptions will appear here when doctors issue them.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {prescriptions.map((prescription) => (
                <div key={prescription.id} className="border rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-900">
                        {prescription.medications.length} Medication{prescription.medications.length !== 1 ? 's' : ''}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">{prescription.instructions}</p>
                      <div className="flex items-center mt-2 text-sm text-gray-500">
                        <span>Dr. {prescription.doctor.name}</span>
                        <span className="mx-2">•</span>
                        <span>{prescription.doctor.specialty}</span>
                        <span className="mx-2">•</span>
                        <span>{prescription.doctor.hospital}</span>
                      </div>
                      <div className="mt-2">
                        <span className="text-sm font-medium text-gray-700">Medications: </span>
                        <div className="mt-1 space-y-1">
                          {prescription.medications.map((med, index) => (
                            <div key={index} className="text-sm text-gray-600 ml-4">
                              • {med.name} - {med.dosage} ({med.frequency})
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-sm text-gray-500">
                      <div className="mb-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          prescription.status === 'DISPENSED' 
                            ? 'bg-green-100 text-green-800'
                            : prescription.status === 'EXPIRED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {prescription.status}
                        </span>
                      </div>
                      <div>Issued: {new Date(prescription.issuedAt).toLocaleDateString()}</div>
                      <div>Expires: {new Date(prescription.expiresAt).toLocaleDateString()}</div>
                      <div className="text-xs mt-1">{prescription.publicId}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
