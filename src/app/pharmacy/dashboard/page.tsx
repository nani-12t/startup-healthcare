'use client'

import { useState, useEffect } from 'react'

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface DispenseEvent {
  id: string
  prescription: {
    id: string
    publicId: string
    medications: any[]
    instructions: string
    status: string
    issuedAt: string
    expiresAt: string
    patient: {
      name: string
    }
    doctor: {
      name: string
      specialty: string
      hospital: string
    }
  }
  dispensedAt: string
  notes: string
}

export default function PharmacyDashboard() {
  const [user, setUser] = useState<User | null>(null)
  const [dispenseEvents, setDispenseEvents] = useState<DispenseEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [prescriptionId, setPrescriptionId] = useState('')
  const [dispenseNotes, setDispenseNotes] = useState('')
  const [dispensing, setDispensing] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')
    
    if (!token || !userData) {
      window.location.href = '/'
      return
    }
    
    const parsedUser = JSON.parse(userData)
    if (parsedUser.role !== 'PHARMACY') {
      window.location.href = '/'
      return
    }
    
    setUser(parsedUser)
    fetchPharmacyData(token)
  }, [])

  const fetchPharmacyData = async (token: string) => {
    try {
      // Fetch dispense events
      const dispenseResponse = await fetch('/api/dispense', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (dispenseResponse.ok) {
        const dispenseData = await dispenseResponse.json()
        setDispenseEvents(dispenseData.data || [])
      }
    } catch (error) {
      console.error('Error fetching pharmacy data:', error)
    } finally {
      setLoading(false)
    }
  }

  const logDispense = async () => {
    if (!prescriptionId.trim()) {
      alert('Please enter a prescription ID')
      return
    }
    
    setDispensing(true)
    
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/dispense', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          prescriptionId: prescriptionId.trim(),
          notes: dispenseNotes.trim() || undefined
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        alert(`Prescription dispensed successfully for ${data.data.patient.name}!`)
        setPrescriptionId('')
        setDispenseNotes('')
        // Refresh data
        fetchPharmacyData(token!)
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to log dispense')
      }
    } catch (error) {
      console.error('Error logging dispense:', error)
      alert('Failed to log dispense')
    } finally {
      setDispensing(false)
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
              <h1 className="text-2xl font-bold text-gray-900">Pharmacy Dashboard</h1>
              <p className="text-gray-600">Welcome back, {user.name}</p>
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
              {dispenseEvents.length}
            </div>
            <div className="text-gray-600">Dispense Events</div>
          </div>
          
          <div className="card text-center">
            <div className="text-3xl font-bold text-green-600 mb-2">
              💊
            </div>
            <div className="text-gray-600">Prescriptions</div>
          </div>
          
          <div className="card text-center">
            <div className="text-3xl font-bold text-purple-600 mb-2">
              🏥
            </div>
            <div className="text-gray-600">Pharmacy</div>
          </div>
        </div>

        {/* Prescription Dispense */}
        <div className="card mb-8">
          <h2 className="text-xl font-semibold mb-6">Log Prescription Dispense</h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="form-label">Prescription ID</label>
              <input
                type="text"
                className="input-field"
                placeholder="Enter prescription ID or scan barcode..."
                value={prescriptionId}
                onChange={(e) => setPrescriptionId(e.target.value)}
              />
              <p className="text-sm text-gray-500 mt-1">
                Enter the prescription ID from the patient's prescription or scan the barcode.
              </p>
              
              <div className="mt-4">
                <label className="form-label">Dispense Notes (Optional)</label>
                <textarea
                  className="input-field"
                  rows={3}
                  placeholder="Any additional notes about the dispense..."
                  value={dispenseNotes}
                  onChange={(e) => setDispenseNotes(e.target.value)}
                />
              </div>
            </div>
            
            <div className="flex flex-col justify-center">
              <button
                onClick={logDispense}
                disabled={dispensing || !prescriptionId.trim()}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {dispensing ? 'Processing...' : 'Log Dispense'}
              </button>
              
              <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                <h4 className="font-semibold text-blue-800 mb-2">How to dispense:</h4>
                <ol className="text-blue-700 text-sm space-y-1">
                  <li>1. Patient presents prescription</li>
                  <li>2. Enter prescription ID or scan barcode</li>
                  <li>3. Add any relevant notes</li>
                  <li>4. Click "Log Dispense"</li>
                  <li>5. Prescription status is updated</li>
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Dispense Events */}
        <div className="card">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Dispense History</h2>
            <span className="text-sm text-gray-500">
              {dispenseEvents.length} event{dispenseEvents.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          {dispenseEvents.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No dispense events found.</p>
              <p className="text-sm">Dispense events will appear here when you log prescriptions.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {dispenseEvents.map((event) => (
                <div key={event.id} className="border rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-900">
                        Prescription for {event.prescription.patient.name}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {event.prescription.medications.length} Medication{event.prescription.medications.length !== 1 ? 's' : ''}
                      </p>
                      <p className="text-sm text-gray-600">{event.prescription.instructions}</p>
                      <div className="mt-2">
                        <span className="text-sm font-medium text-gray-700">Medications: </span>
                        <div className="mt-1 space-y-1">
                          {event.prescription.medications.map((med, index) => (
                            <div key={index} className="text-sm text-gray-600 ml-4">
                              • {med.name} - {med.dosage} ({med.frequency})
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="mt-2 text-sm text-gray-500">
                        <span>Dr. {event.prescription.doctor.name} - {event.prescription.doctor.specialty}</span>
                        <span className="mx-2">•</span>
                        <span>{event.prescription.doctor.hospital}</span>
                      </div>
                      {event.notes && (
                        <div className="mt-2">
                          <span className="text-sm font-medium text-gray-700">Dispense Notes: </span>
                          <span className="text-sm text-gray-600">{event.notes}</span>
                        </div>
                      )}
                    </div>
                    <div className="text-right text-sm text-gray-500">
                      <div className="mb-2">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          DISPENSED
                        </span>
                      </div>
                      <div>Issued: {new Date(event.prescription.issuedAt).toLocaleDateString()}</div>
                      <div>Expires: {new Date(event.prescription.expiresAt).toLocaleDateString()}</div>
                      <div>Dispensed: {new Date(event.dispensedAt).toLocaleDateString()}</div>
                      <div className="text-xs mt-1">{event.prescription.publicId}</div>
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
