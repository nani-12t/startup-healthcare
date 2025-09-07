'use client'

import { useState, useEffect } from 'react'

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface AccessGrant {
  id: string
  patient: {
    id: string
    publicId: string
    name: string
  }
  scopes: string[]
  grantedAt: string
  expiresAt: string
}

interface MedicalRecord {
  id: string
  publicId: string
  diagnosis: string
  symptoms: string[]
  notes: string
  createdAt: string
  patient: {
    name: string
  }
}

export default function DoctorDashboard() {
  const [user, setUser] = useState<User | null>(null)
  const [accessGrants, setAccessGrants] = useState<AccessGrant[]>([])
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [qrToken, setQrToken] = useState('')
  const [scanning, setScanning] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')
    
    if (!token || !userData) {
      window.location.href = '/'
      return
    }
    
    const parsedUser = JSON.parse(userData)
    if (parsedUser.role !== 'DOCTOR') {
      window.location.href = '/'
      return
    }
    
    setUser(parsedUser)
    fetchDoctorData(token)
  }, [])

  const fetchDoctorData = async (token: string) => {
    try {
      // Fetch access grants
      const grantsResponse = await fetch('/api/consent/exchange', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (grantsResponse.ok) {
        const grantsData = await grantsResponse.json()
        setAccessGrants(grantsData.data || [])
      }
      
      // Fetch medical records for patients with access
      if (accessGrants.length > 0) {
        const recordsPromises = accessGrants.map(grant =>
          fetch(`/api/records?patientId=${grant.patient.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          })
        )
        
        const recordsResponses = await Promise.all(recordsPromises)
        const allRecords: MedicalRecord[] = []
        
        for (const response of recordsResponses) {
          if (response.ok) {
            const data = await response.json()
            allRecords.push(...(data.data || []))
          }
        }
        
        setMedicalRecords(allRecords)
      }
    } catch (error) {
      console.error('Error fetching doctor data:', error)
    } finally {
      setLoading(false)
    }
  }

  const scanQRCode = async () => {
    if (!qrToken.trim()) {
      alert('Please enter a QR token')
      return
    }
    
    setScanning(true)
    
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/consent/exchange', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ token: qrToken.trim() })
      })
      
      if (response.ok) {
        const data = await response.json()
        alert(`Access granted successfully! You now have access to ${data.data.patient.name}'s records.`)
        setQrToken('')
        // Refresh data
        fetchDoctorData(token!)
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to scan QR code')
      }
    } catch (error) {
      console.error('Error scanning QR:', error)
      alert('Failed to scan QR code')
    } finally {
      setScanning(false)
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
              <h1 className="text-2xl font-bold text-gray-900">Doctor Dashboard</h1>
              <p className="text-gray-600">Welcome back, Dr. {user.name}</p>
            </div>
            <button onClick={handleLogout} className="btn-secondary">
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card text-center">
            <div className="text-3xl font-bold text-blue-600 mb-2">
              {accessGrants.length}
            </div>
            <div className="text-gray-600">Active Access Grants</div>
          </div>
          
          <div className="card text-center">
            <div className="text-3xl font-bold text-green-600 mb-2">
              {medicalRecords.length}
            </div>
            <div className="text-gray-600">Medical Records</div>
          </div>
          
          <div className="card text-center">
            <div className="text-3xl font-bold text-purple-600 mb-2">
              QR
            </div>
            <div className="text-gray-600">Scan Patient QR</div>
          </div>
        </div>

        {/* QR Scanner */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold mb-6">Scan Patient QR Code</h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="form-label">QR Token</label>
              <textarea
                className="input-field"
                rows={4}
                placeholder="Paste the QR token here or enter manually for testing..."
                value={qrToken}
                onChange={(e) => setQrToken(e.target.value)}
              />
              <p className="text-sm text-gray-500 mt-1">
                Ask the patient to show you their QR code, then scan it or manually enter the token.
              </p>
            </div>
            
            <div className="flex flex-col justify-center">
              <button
                onClick={scanQRCode}
                disabled={scanning || !qrToken.trim()}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {scanning ? 'Processing...' : 'Scan QR Code'}
              </button>
              
              <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                <h4 className="font-semibold text-blue-800 mb-2">How to scan:</h4>
                <ol className="text-blue-700 text-sm space-y-1">
                  <li>1. Ask patient to generate QR code</li>
                  <li>2. Patient shows QR code on their device</li>
                  <li>3. Scan with your phone or enter token manually</li>
                  <li>4. Click "Scan QR Code" to get access</li>
                  <li>5. Access is granted for the specified duration</li>
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Active Access Grants */}
        <div className="card mb-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Active Access Grants</h2>
            <span className="text-sm text-gray-500">
              {accessGrants.length} grant{accessGrants.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          {accessGrants.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No active access grants found.</p>
              <p className="text-sm">Scan a patient's QR code to get access to their medical data.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {accessGrants.map((grant) => (
                <div key={grant.id} className="border rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-900">{grant.patient.name}</h3>
                      <p className="text-sm text-gray-600 mt-1">Patient ID: {grant.patient.publicId}</p>
                      <div className="mt-2">
                        <span className="text-sm font-medium text-gray-700">Permissions: </span>
                        <div className="mt-1">
                          {grant.scopes.map((scope) => (
                            <span key={scope} className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded mr-2 mb-1">
                              {scope.replace('_', ' ')}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-sm text-gray-500">
                      <div>Granted: {new Date(grant.grantedAt).toLocaleDateString()}</div>
                      <div>Expires: {new Date(grant.expiresAt).toLocaleDateString()}</div>
                      <div className="text-xs mt-1">{grant.id}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Medical Records */}
        <div className="card">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Medical Records</h2>
            <span className="text-sm text-gray-500">
              {medicalRecords.length} record{medicalRecords.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          {medicalRecords.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No medical records found.</p>
              <p className="text-sm">Records will appear here when you have access to patient data.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {medicalRecords.map((record) => (
                <div key={record.id} className="border rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-900">{record.diagnosis}</h3>
                      <p className="text-sm text-gray-600 mt-1">{record.notes}</p>
                      <div className="mt-2">
                        <span className="text-sm font-medium text-gray-700">Patient: </span>
                        <span className="text-sm text-gray-600">{record.patient.name}</span>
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
      </div>
    </div>
  )
}
