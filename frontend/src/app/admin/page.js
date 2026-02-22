'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8002'

const CHURCHES = ['HTLC Houston', 'HT Alief', 'HT Austin', 'HT Grand Prairie','HT An Dien' ,'HT Cuu An' , 'HT Thi Thien', 'Other']
const POSITIONS = [
  { value: 'senior_pastor', label: 'Senior Pastor' },
  { value: 'asst_pastor', label: 'Asst. Pastor' },
  { value: 'member', label: 'Member' },
  { value: 'friend', label: 'Friend' },
]

// Only these admins can toggle paid/unpaid (case-insensitive, matched against login name)
const PAYMENT_ADMINS = ['admin', 'david' ,'phucphuc']

// ─── Login Screen ─────────────────────────────────────────

function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!username.trim() || !password) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      if (res.ok) {
        const data = await res.json()
        onLogin(data.username)
      } else {
        const err = await res.json()
        setError(err.detail || 'Access denied')
      }
    } catch (err) {
      setError('Unable to connect to server')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="camp-card p-10 max-w-md w-full animate-slide-up">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #2d5a3f, #1a3a2a)' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
          </div>
          <h1 className="font-display text-2xl font-bold text-camp-forest">Admin Access</h1>
          <p className="text-gray-500 text-sm mt-1">Enter your credentials to continue</p>
        </div>
        <form onSubmit={handleLogin}>
          <div className="mb-4">
            <label className="camp-label">Your Name</label>
            <input type="text" className="camp-input text-center text-lg" placeholder="Enter your name" value={username} onChange={(e) => { setUsername(e.target.value); setError('') }} autoFocus />
          </div>
          <div className="mb-4">
            <label className="camp-label">Password</label>
            <input type="password" className="camp-input text-center text-lg" placeholder="Enter password" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} />
          </div>
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm text-center animate-fade-in">{error}</div>
          )}
          <button type="submit" disabled={!username.trim() || !password || loading} className={`camp-btn camp-btn-primary w-full justify-center text-base ${(!username.trim() || !password || loading) ? 'opacity-40 cursor-not-allowed' : ''}`}>
            {loading ? 'Verifying...' : 'Sign In'}
          </button>
        </form>
        <div className="mt-6 pt-5 border-t border-gray-100 text-center">
          <Link href="/" className="text-sm text-camp-sky hover:text-camp-pine transition-colors">← Back to Registration</Link>
        </div>
      </div>
    </div>
  )
}

// ─── Pagination Controls ──────────────────────────────────

function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null

  const pages = []
  const maxVisible = 5
  let start = Math.max(1, currentPage - Math.floor(maxVisible / 2))
  let end = Math.min(totalPages, start + maxVisible - 1)
  if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1)

  for (let i = start; i <= end; i++) pages.push(i)

  return (
    <div className="flex items-center justify-center gap-1 mt-6">
      <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className="px-3 py-1.5 rounded-lg text-sm font-medium disabled:opacity-30 disabled:cursor-not-allowed text-camp-forest hover:bg-camp-sage/20 transition-colors">
        ← Prev
      </button>
      {start > 1 && (
        <>
          <button onClick={() => onPageChange(1)} className="w-8 h-8 rounded-lg text-sm font-medium text-camp-forest hover:bg-camp-sage/20">1</button>
          {start > 2 && <span className="text-gray-400 px-1">…</span>}
        </>
      )}
      {pages.map(p => (
        <button key={p} onClick={() => onPageChange(p)} className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${p === currentPage ? 'bg-camp-forest text-white shadow' : 'text-camp-forest hover:bg-camp-sage/20'}`}>
          {p}
        </button>
      ))}
      {end < totalPages && (
        <>
          {end < totalPages - 1 && <span className="text-gray-400 px-1">…</span>}
          <button onClick={() => onPageChange(totalPages)} className="w-8 h-8 rounded-lg text-sm font-medium text-camp-forest hover:bg-camp-sage/20">{totalPages}</button>
        </>
      )}
      <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} className="px-3 py-1.5 rounded-lg text-sm font-medium disabled:opacity-30 disabled:cursor-not-allowed text-camp-forest hover:bg-camp-sage/20 transition-colors">
        Next →
      </button>
    </div>
  )
}

// ─── Admin Dashboard ──────────────────────────────────────

export default function AdminPage() {
  const [adminUser, setAdminUser] = useState(null)
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingReg, setEditingReg] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  // DataTable state
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  // CSV export state
  const [exportChurch, setExportChurch] = useState('')

  const canManagePayment = adminUser && PAYMENT_ADMINS.includes(adminUser.toLowerCase())

  const fetchRegistrations = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/registrations`)
      const data = await res.json()
      setRegistrations(data)
    } catch (err) {
      console.error('Failed to fetch:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (adminUser) fetchRegistrations()
  }, [adminUser, fetchRegistrations])

  // ─── Filtering & Pagination ───
  const filteredRegistrations = useMemo(() => {
    if (!searchQuery.trim()) return registrations
    const q = searchQuery.toLowerCase()
    return registrations.filter(reg =>
      reg.family_name.toLowerCase().includes(q) ||
      reg.church_name.toLowerCase().includes(q) ||
      (reg.position || '').toLowerCase().includes(q) ||
      reg.accommodation.toLowerCase().includes(q) ||
      reg.payment_method.toLowerCase().includes(q) ||
      String(reg.id).includes(q) ||
      (q === 'paid' && reg.paid) ||
      (q === 'unpaid' && !reg.paid) ||
      reg.campers?.some(c =>
        c.full_name.toLowerCase().includes(q) ||
        (c.phone || '').includes(q) ||
        (c.email || '').toLowerCase().includes(q)
      )
    )
  }, [registrations, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredRegistrations.length / rowsPerPage))
  const paginatedRegistrations = filteredRegistrations.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  )

  useEffect(() => { setCurrentPage(1) }, [searchQuery, rowsPerPage])

  // ─── CSV Export ───
  const handleExportCSV = () => {
    const params = exportChurch ? `?church_name=${encodeURIComponent(exportChurch)}` : ''
    window.open(`${API_URL}/api/export/csv${params}`, '_blank')
  }

  // ─── Toggle Paid ───
  const handleTogglePaid = async (regId) => {
    try {
      const res = await fetch(`${API_URL}/api/registrations/${regId}/toggle-paid`, { method: 'PATCH' })
      if (res.ok) {
        const updated = await res.json()
        setRegistrations(prev => prev.map(r => r.id === regId ? updated : r))
      }
    } catch (err) {
      console.error('Toggle paid failed:', err)
    }
  }

  // ─── CRUD ───
  const handleLogin = (username) => setAdminUser(username)
  const handleLogout = () => { setAdminUser(null); setRegistrations([]); setLoading(true) }

  const handleDelete = async (id) => {
    try {
      await fetch(`${API_URL}/api/registrations/${id}`, { method: 'DELETE' })
      setDeleteConfirm(null)
      fetchRegistrations()
    } catch (err) { alert('Delete failed') }
  }

  const handleEdit = (reg) => {
    setEditingReg({ ...reg, campers: [...reg.campers] })
    setShowModal(true)
  }

  const handleSave = async () => {
    try {
      const res = await fetch(`${API_URL}/api/registrations/${editingReg.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          family_name: editingReg.family_name,
          church_name: editingReg.church_name,
          position: editingReg.position,
          accommodation: editingReg.accommodation,
          payment_method: editingReg.payment_method,
          campers: editingReg.campers,
          notes: editingReg.notes,
          paid: editingReg.paid,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        alert(err.detail || 'Update failed')
        return
      }
      setShowModal(false)
      setEditingReg(null)
      fetchRegistrations()
    } catch (err) { alert('Update failed') }
  }

  const updateEditCamper = (index, field, value) => {
    const updated = { ...editingReg }
    updated.campers = [...updated.campers]
    updated.campers[index] = { ...updated.campers[index], [field]: field === 'age' ? parseInt(value) || 0 : value }
    setEditingReg(updated)
  }

  const addEditCamper = () => {
    setEditingReg({ ...editingReg, campers: [...editingReg.campers, { full_name: '', age: 0, gender: '', phone: '', email: '' }] })
  }

  const removeEditCamper = (index) => {
    if (editingReg.campers.length > 1) {
      setEditingReg({ ...editingReg, campers: editingReg.campers.filter((_, i) => i !== index) })
    }
  }

  // ─── Login Gate ───
  if (!adminUser) return <LoginScreen onLogin={handleLogin} />

  const totalRevenue = registrations.reduce((sum, r) => sum + (r.total_amount || 0), 0)
  const totalCampers = registrations.reduce((sum, r) => sum + (r.campers?.length || 0), 0)
  const totalPaid = registrations.filter(r => r.paid).reduce((sum, r) => sum + (r.total_amount || 0), 0)
  const totalUnpaid = totalRevenue - totalPaid

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="py-8 px-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-camp-forest">Admin Dashboard</h1>
            <p className="text-gray-500 text-sm mt-1">
              Logged in as <span className="font-semibold text-camp-pine capitalize">{adminUser}</span>
              {canManagePayment
                ? <span className="ml-2 text-xs text-camp-meadow">(Payment Admin)</span>
                : <span className="ml-2 text-xs text-gray-400">(View Only - Payments)</span>
              }
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="camp-btn camp-btn-secondary text-sm">← Registration Form</Link>
            <button onClick={handleLogout} className="camp-btn text-sm bg-gray-100 text-gray-600 hover:bg-gray-200">Sign Out</button>
          </div>
        </div>
      </header>

      {/* Stats */}
      <div className="max-w-6xl mx-auto px-4 mb-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="camp-card p-5">
            <div className="text-xs font-bold text-camp-bark uppercase tracking-wider mb-1">Registrations</div>
            <div className="text-3xl font-display font-bold text-camp-forest">{registrations.length}</div>
          </div>
          <div className="camp-card p-5">
            <div className="text-xs font-bold text-camp-bark uppercase tracking-wider mb-1">Total Campers</div>
            <div className="text-3xl font-display font-bold text-camp-pine">{totalCampers}</div>
          </div>
          <div className="camp-card p-5">
            <div className="text-xs font-bold text-camp-bark uppercase tracking-wider mb-1">Paid</div>
            <div className="text-3xl font-display font-bold text-camp-meadow">${totalPaid.toFixed(2)}</div>
          </div>
          <div className="camp-card p-5">
            <div className="text-xs font-bold text-camp-bark uppercase tracking-wider mb-1">Outstanding</div>
            <div className="text-3xl font-display font-bold text-camp-sunset">${totalUnpaid.toFixed(2)}</div>
          </div>
        </div>
      </div>

      {/* CSV Export Bar */}
      <div className="max-w-6xl mx-auto px-4 mb-6">
        <div className="camp-card p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-camp-forest">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Export CSV
            </div>
            <select className="camp-input text-sm py-2 flex-1 max-w-xs" value={exportChurch} onChange={(e) => setExportChurch(e.target.value)}>
              <option value="">All Churches</option>
              {CHURCHES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <button onClick={handleExportCSV} className="camp-btn camp-btn-primary text-sm py-2">
              ⬇ Download CSV
            </button>
          </div>
        </div>
      </div>

      {/* Search & Rows Per Page */}
      <div className="max-w-6xl mx-auto px-4 mb-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="text"
              className="camp-input pl-10 text-sm py-2.5"
              placeholder="Search name, church, phone, email, paid, unpaid..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-lg leading-none">&times;</button>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>Show</span>
            <select className="camp-input text-sm py-1.5 w-20" value={rowsPerPage} onChange={(e) => setRowsPerPage(Number(e.target.value))}>
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>entries</span>
            <span className="ml-3 text-camp-pine font-medium">
              {filteredRegistrations.length} of {registrations.length} results
            </span>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="max-w-6xl mx-auto px-4 pb-4">
        <div className="camp-card overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-gray-400">Loading registrations...</div>
          ) : filteredRegistrations.length === 0 ? (
            <div className="p-12 text-center">
              <div className="text-4xl mb-3">{searchQuery ? '🔍' : '⛺'}</div>
              <p className="text-gray-400">{searchQuery ? `No results for "${searchQuery}"` : 'No registrations yet'}</p>
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="camp-btn camp-btn-secondary text-sm mt-3">Clear Search</button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="camp-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Family</th>
                    <th>Church</th>
                    <th>Position</th>
                    <th>Campers</th>
                    <th>Stay</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th style={{ textAlign: 'center' }}>Paid</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRegistrations.map((reg) => (
                    <tr key={reg.id}>
                      <td className="font-mono text-camp-pine font-bold">#{reg.id}</td>
                      <td className="font-semibold">{reg.family_name}</td>
                      <td className="text-gray-600">{reg.church_name}</td>
                      <td>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          reg.position === 'senior_pastor' || reg.position === 'asst_pastor'
                            ? 'bg-camp-meadow/15 text-camp-forest'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {POSITIONS.find(p => p.value === reg.position)?.label || (reg.position || 'Member').replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </span>
                      </td>
                      <td>
                        <div className="text-sm">
                          {reg.campers?.map((c, i) => (
                            <div key={i} className="text-gray-600 mb-1">
                              <div>{c.full_name} <span className="text-gray-400">({c.age}y, {c.gender})</span></div>
                              <div className="text-xs text-gray-400">📞 {c.phone} &nbsp; ✉️ {c.email}</div>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${reg.accommodation === 'cabin' ? 'badge-cabin' : reg.accommodation === 'day' ? 'badge-cabin' : 'badge-hotel'}`}>{reg.accommodation === 'day' ? 'Day' : reg.accommodation}</span>
                      </td>
                      <td>
                        <span className={`badge ${reg.payment_method === 'check' ? 'badge-check' : 'badge-zelle'}`}>{reg.payment_method}</span>
                      </td>
                      <td className="font-bold text-camp-forest">${reg.total_amount?.toFixed(2)}</td>
                      <td style={{ textAlign: 'center' }}>
                        <label className={`inline-flex items-center gap-2 select-none ${canManagePayment ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`} title={!canManagePayment ? 'You do not have permission to change payment status' : reg.paid ? 'Paid in full - click to unmark' : 'Click to mark as paid'}>
                          <input
                            type="checkbox"
                            checked={reg.paid || false}
                            onChange={() => canManagePayment && handleTogglePaid(reg.id)}
                            disabled={!canManagePayment}
                            className="sr-only peer"
                          />
                          <div className={`w-10 h-6 rounded-full relative transition-colors duration-200 ${reg.paid ? 'bg-camp-meadow' : 'bg-gray-300'}`}>
                            <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${reg.paid ? 'translate-x-4' : 'translate-x-0'}`} />
                          </div>
                          <span className={`text-xs font-bold uppercase tracking-wider ${reg.paid ? 'text-camp-meadow' : 'text-gray-400'}`}>
                            {reg.paid ? 'Paid' : 'Due'}
                          </span>
                        </label>
                      </td>
                      <td className="text-sm text-gray-500">{new Date(reg.created_at).toLocaleDateString()}</td>
                      <td>
                        <div className="flex gap-2">
                          <button onClick={() => handleEdit(reg)} className="text-camp-sky hover:text-camp-pine text-sm font-semibold transition-colors">Edit</button>
                          <button onClick={() => setDeleteConfirm(reg.id)} className="text-red-400 hover:text-red-600 text-sm font-semibold transition-colors">Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {filteredRegistrations.length > 0 && (
          <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal-content p-8 max-w-sm text-center" onClick={(e) => e.stopPropagation()}>
            <div className="text-4xl mb-4">⚠️</div>
            <h3 className="font-display text-xl font-bold text-camp-forest mb-2">Delete Registration?</h3>
            <p className="text-gray-500 text-sm mb-6">This action cannot be undone.</p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setDeleteConfirm(null)} className="camp-btn camp-btn-secondary">Cancel</button>
              <button onClick={() => handleDelete(deleteConfirm)} className="camp-btn camp-btn-danger">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showModal && editingReg && (
        <div className="modal-overlay" onClick={() => { setShowModal(false); setEditingReg(null) }}>
          <div className="modal-content p-8" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-2xl font-bold text-camp-forest mb-6">Edit Registration #{editingReg.id}</h3>
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="camp-label">Family Name</label>
                  <input type="text" className="camp-input" value={editingReg.family_name} onChange={(e) => setEditingReg({ ...editingReg, family_name: e.target.value })} />
                </div>
                <div>
                  <label className="camp-label">Church Name</label>
                  <select className="camp-input" value={editingReg.church_name} onChange={(e) => setEditingReg({ ...editingReg, church_name: e.target.value })}>
                    <option value="">Select church...</option>
                    {CHURCHES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="camp-label">Position</label>
                  <select className="camp-input" value={editingReg.position || 'member'} onChange={(e) => setEditingReg({ ...editingReg, position: e.target.value })}>
                    {POSITIONS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="camp-label">Accommodation</label>
                  <select className="camp-input" value={editingReg.accommodation} onChange={(e) => setEditingReg({ ...editingReg, accommodation: e.target.value })}>
                    <option value="cabin">Cabin</option>
                    <option value="hotel">Hotel Room</option>
                    <option value="day">Day Attendee</option>
                  </select>
                </div>
                <div>
                  <label className="camp-label">Payment Method</label>
                  <select className="camp-input" value={editingReg.payment_method} onChange={(e) => setEditingReg({ ...editingReg, payment_method: e.target.value })}>
                    <option value="check">Check</option>
                    <option value="zelle">Zelle</option>
                  </select>
                </div>
              </div>

              {/* Payment Status */}
              <div
                className={`rounded-xl p-4 border-2 transition-all ${canManagePayment ? 'cursor-pointer' : 'cursor-not-allowed'} ${editingReg.paid ? 'border-camp-meadow bg-camp-meadow/5' : 'border-gray-200 bg-gray-50 hover:border-gray-300'}`}
                onClick={() => canManagePayment && setEditingReg({ ...editingReg, paid: !editingReg.paid })}
              >
                <label className={`flex items-center gap-3 ${canManagePayment ? 'cursor-pointer' : 'cursor-not-allowed'}`}>
                  <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${editingReg.paid ? 'bg-camp-meadow border-camp-meadow' : 'border-gray-300 bg-white'}`}>
                    {editingReg.paid && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    )}
                  </div>
                  <div>
                    <div className={`font-semibold text-sm ${editingReg.paid ? 'text-camp-meadow' : 'text-gray-500'}`}>
                      {editingReg.paid ? 'Payment Received - Paid in Full' : 'Payment Not Yet Received'}
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      Total: ${editingReg.total_amount?.toFixed(2)} via {editingReg.payment_method}
                      {!canManagePayment && <span className="ml-2 text-red-400">(Only authorized admins can change payment status)</span>}
                    </div>
                  </div>
                </label>
              </div>

              <div>
                <label className="camp-label">Notes</label>
                <textarea className="camp-input" rows="2" value={editingReg.notes || ''} onChange={(e) => setEditingReg({ ...editingReg, notes: e.target.value })} />
              </div>
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="camp-label mb-0">Campers</label>
                  <button onClick={addEditCamper} className="text-sm text-camp-pine font-semibold hover:text-camp-forest">+ Add Camper</button>
                </div>
                <div className="space-y-3">
                  {editingReg.campers.map((camper, idx) => (
                    <div key={idx} className="bg-camp-cream/50 rounded-lg p-4 border border-camp-sage/20">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-camp-pine">Camper {idx + 1}</span>
                        {editingReg.campers.length > 1 && (
                          <button onClick={() => removeEditCamper(idx)} className="text-red-400 hover:text-red-600 text-xs">Remove</button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <input type="text" className="camp-input text-sm" placeholder="Full name" value={camper.full_name} onChange={(e) => updateEditCamper(idx, 'full_name', e.target.value)} />
                        <input type="number" className="camp-input text-sm" placeholder="Age" value={camper.age} onChange={(e) => updateEditCamper(idx, 'age', e.target.value)} />
                        <select className="camp-input text-sm" value={camper.gender} onChange={(e) => updateEditCamper(idx, 'gender', e.target.value)}>
                          <option value="">Gender...</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3 mt-2">
                        <input type="tel" className="camp-input text-sm" placeholder="Phone number" value={camper.phone || ''} onChange={(e) => updateEditCamper(idx, 'phone', e.target.value)} />
                        <input type="email" className="camp-input text-sm" placeholder="Email" value={camper.email || ''} onChange={(e) => updateEditCamper(idx, 'email', e.target.value)} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-8 pt-5 border-t border-gray-100">
              <button onClick={() => { setShowModal(false); setEditingReg(null) }} className="camp-btn camp-btn-secondary">Cancel</button>
              <button onClick={handleSave} className="camp-btn camp-btn-primary">Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}