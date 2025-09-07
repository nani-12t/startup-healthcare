'use client'

import { useState, useEffect } from 'react'

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface Doctor {
  id: string
  publicId: string
  name: string
  specialty: string
  experience: number
  license: string
  createdAt: string
}

interface Appointment {
  id: string
  publicId: string
  scheduledAt: string
  status: string
  notes: string
  patient: {
    name: string
  }
  doctor: {
    name: string
    specialty: string
  }
}

export default function HospitalDashboard() {
  const [user, setUser] = useState<User | null>(null)
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')
    
    if (!token || !userData) {
      window.location.href = '/'
      return
    }
    
    const parsedUser = JSON.parse(userData)
    if (parsedUser.role !== 'HOSPITAL_ADMIN') {
      window.location.href = '/'
      return
    }
    
    setUser(parsedUser)
    fetchHospitalData(token)
  }, [])

  const fetchHospitalData = async (token: string) => {
    try {
      // Fetch appointments
      const appointmentsResponse = await fetch('/api/appointments', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      
      if (appointmentsResponse.ok) {
        const appointmentsData = await appointmentsResponse.json()
        setAppointments(appointmentsData.data || [])
      }
      
      // Note: In a real implementation, you'd have an API endpoint to fetch doctors
      // For now, we'll show a placeholder message
    } catch (error) {
      console.error('Error fetching hospital data:', error)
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
              <h1 className="text-2xl font-bold text-gray-900">Hospital Dashboard</h1>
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
              {doctors.length}
            </div>
            <div className="text-gray-600">Doctors</div>
          </div>
          
          <div className="card text-center">
            <div className="text-3xl font-bold text-green-600 mb-2">
              {appointments.length}
            </div>
            <div className="text-gray-600">Appointments</div>
          </div>
          
          <div className="card text-center">
            <div className="text-3xl font-bold text-purple-600 mb-2">
              🏥
            </div>
            <div className="text-gray-600">Hospital Admin</div>
          </div>
        </div>

        {/* Doctors Management */}
        <div className="card mb-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Doctors Management</h2>
            <span className="text-sm text-gray-500">
              {doctors.length} doctor{doctors.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          {doctors.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No doctors found.</p>
              <p className="text-sm">Doctors will appear here when they register and are assigned to your hospital.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {doctors.map((doctor) => (
                <div key={doctor.id} className="border rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-900">Dr. {doctor.name}</h3>
                      <p className="text-sm text-gray-600 mt-1">Specialty: {doctor.specialty}</p>
                      <p className="text-sm text-gray-600">Experience: {doctor.experience} years</p>
                      <p className="text-sm text-gray-600">License: {doctor.license}</p>
                    </div>
                    <div className="text-right text-sm text-gray-500">
                      <div>Joined: {new Date(doctor.createdAt).toLocaleDateString()}</div>
                      <div className="text-xs">{doctor.publicId}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Appointments */}
        <div className="card">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Appointments</h2>
            <span className="text-sm text-gray-500">
              {appointments.length} appointment{appointments.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          {appointments.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No appointments found.</p>
              <p className="text-sm">Appointments will appear here when patients schedule them.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {appointments.map((appointment) => (
                <div key={appointment.id} className="border rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-900">
                        Appointment with {appointment.patient.name}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        Dr. {appointment.doctor.name} - {appointment.doctor.specialty}
                      </p>
                      {appointment.notes && (
                        <p className="text-sm text-gray-600 mt-1">Notes: {appointment.notes}</p>
                      )}
                    </div>
                    <div className="text-right text-sm text-gray-500">
                      <div className="mb-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          appointment.status === 'COMPLETED' 
                            ? 'bg-green-100 text-green-800'
                            : appointment.status === 'CANCELLED'
                            ? 'bg-red-100 text-red-800'
                            : appointment.status === 'IN_PROGRESS'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {appointment.status}
                        </span>
                      </div>
                      <div>{new Date(appointment.scheduledAt).toLocaleDateString()}</div>
                      <div>{new Date(appointment.scheduledAt).toLocaleTimeString()}</div>
                      <div className="text-xs mt-1">{appointment.publicId}</div>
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
