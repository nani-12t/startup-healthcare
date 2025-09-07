'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface QRData {
  qrCode: string
  expiresAt: string
  scopes: string[]
  token: string
}

export default function PatientShare() {
  const [user, setUser] = useState<User | null>(null)
  const [qrData, setQrData] = useState<QRData | null>(null)
  const [loading, setLoading] = useState(false)
  const [selectedScopes, setSelectedScopes] = useState<string[]>([
    'READ_RECORDS',
    'WRITE_RECORDS',
    'ISSUE_PRESCRIPTIONS'
  ])
  const [expiresIn, setExpiresIn] = useState('15m')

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
  }, [])

  const generateQR = async () => {
    setLoading(true)
    
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/patient/qr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          scopes: selectedScopes,
          expiresIn
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        setQrData(data.data)
      } else {
        const errorData = await response.json()
        alert(errorData.error || 'Failed to generate QR code')
      }
    } catch (error) {
      console.error('Error generating QR:', error)
      alert('Failed to generate QR code')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    window.location.href = '/'
  }

  const copyToken = () => {
    if (qrData?.token) {
      navigator.clipboard.writeText(qrData.token)
      alert('Token copied to clipboard!')
    }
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
              <h1 className="text-2xl font-bold text-gray-900">Share Access</h1>
              <p className="text-gray-600">Generate QR codes to share your medical data with doctors</p>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/patient/dashboard" className="btn-secondary">
                Dashboard
              </Link>
              <button onClick={handleLogout} className="btn-secondary">
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid md:grid-cols-2 gap-8">
          {/* QR Generation Form */}
          <div className="card">
            <h2 className="text-xl font-semibold mb-6">Generate QR Consent Code</h2>
            
            <div className="space-y-4">
              <div>
                <label className="form-label">Access Scopes</label>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={selectedScopes.includes('READ_RECORDS')}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedScopes([...selectedScopes, 'READ_RECORDS'])
                        } else {
                          setSelectedScopes(selectedScopes.filter(s => s !== 'READ_RECORDS'))
                        }
                      }}
                      className="mr-2"
                    />
                    Read Medical Records
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={selectedScopes.includes('WRITE_RECORDS')}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedScopes([...selectedScopes, 'WRITE_RECORDS'])
                        } else {
                          setSelectedScopes(selectedScopes.filter(s => s !== 'WRITE_RECORDS'))
                        }
                      }}
                      className="mr-2"
                    />
                    Write Medical Records
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={selectedScopes.includes('ISSUE_PRESCRIPTIONS')}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedScopes([...selectedScopes, 'ISSUE_PRESCRIPTIONS'])
                        } else {
                          setSelectedScopes(selectedScopes.filter(s => s !== 'ISSUE_PRESCRIPTIONS'))
                        }
                      }}
                      className="mr-2"
                    />
                    Issue Prescriptions
                  </label>
                </div>
              </div>
              
              <div>
                <label className="form-label">Expiration Time</label>
                <select
                  className="input-field"
                  value={expiresIn}
                  onChange={(e) => setExpiresIn(e.target.value)}
                >
                  <option value="5m">5 minutes</option>
                  <option value="15m">15 minutes</option>
                  <option value="30m">30 minutes</option>
                  <option value="1h">1 hour</option>
                </select>
              </div>
              
              <button
                onClick={generateQR}
                disabled={loading || selectedScopes.length === 0}
                className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Generating...' : 'Generate QR Code'}
              </button>
            </div>
            
            <div className="mt-6 p-4 bg-blue-50 rounded-lg">
              <h4 className="font-semibold text-blue-800 mb-2">How it works:</h4>
              <ol className="text-blue-700 text-sm space-y-1">
                <li>1. Select the permissions you want to grant</li>
                <li>2. Choose how long the access should last</li>
                <li>3. Generate the QR code</li>
                <li>4. Show the QR code to your doctor</li>
                <li>5. The doctor scans it to get temporary access</li>
              </ol>
            </div>
          </div>

          {/* QR Display */}
          <div className="card">
            <h2 className="text-xl font-semibold mb-6">QR Consent Code</h2>
            
            {!qrData ? (
              <div className="text-center py-12 text-gray-500">
                <div className="text-6xl mb-4">📱</div>
                <p>Generate a QR code to get started</p>
                <p className="text-sm mt-2">The QR code will contain a secure token that grants temporary access to your medical data.</p>
              </div>
            ) : (
              <div className="text-center">
                <div className="mb-6">
                  <img 
                    src={qrData.qrCode} 
                    alt="QR Consent Code" 
                    className="mx-auto border-4 border-gray-200 rounded-lg"
                    style={{ maxWidth: '300px' }}
                  />
                </div>
                
                <div className="space-y-4 text-left">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Expires:</label>
                    <p className="text-gray-900">{new Date(qrData.expiresAt).toLocaleString()}</p>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium text-gray-700">Permissions:</label>
                    <div className="mt-1 space-y-1">
                      {qrData.scopes.map((scope) => (
                        <span key={scope} className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded mr-2 mb-1">
                          {scope.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium text-gray-700">Token (for testing):</label>
                    <div className="flex items-center mt-1">
                      <input
                        type="text"
                        value={qrData.token}
                        readOnly
                        className="input-field text-xs font-mono"
                      />
                      <button
                        onClick={copyToken}
                        className="ml-2 btn-secondary text-sm px-3 py-1"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                </div>
                
                <div className="mt-6 p-4 bg-yellow-50 rounded-lg">
                  <h4 className="font-semibold text-yellow-800 mb-2">⚠️ Important</h4>
                  <ul className="text-yellow-700 text-sm space-y-1">
                    <li>• This QR code expires in {expiresIn}</li>
                    <li>• Only share with trusted healthcare providers</li>
                    <li>• You can revoke access anytime from your dashboard</li>
                    <li>• Each QR code can only be used once</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
