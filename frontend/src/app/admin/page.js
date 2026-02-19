'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'

const API_URL = process.env.NEXT_PUBLIC_API_URL || ''

export default function AdminPage() {
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingReg, setEditingReg] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)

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
    fetchRegistrations()
  }, [fetchRegistrations])

  const handleDelete = async (id) => {
    try {
      await fetch(`${API_URL}/api/registrations/${id}`, { method: 'DELETE' })
      setDeleteConfirm(null)
      fetchRegistrations()
    } catch (err) {
      alert('Delete failed')
    }
  }

  const handleEdit = (reg) => {
    setEditingReg({
      ...reg,
      campers: [...reg.campers],
    })
    setShowModal(true)
  }

  const handleSave = async () => {
    try {
      await fetch(`${API_URL}/api/registrations/${editingReg.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          family_name: editingReg.family_name,
          church_name: editingReg.church_name,
          accommodation: editingReg.accommodation,
          payment_method: editingReg.payment_method,
          campers: editingReg.campers,
          notes: editingReg.notes,
        }),
      })
      setShowModal(false)
      setEditingReg(null)
      fetchRegistrations()
    } catch (err) {
      alert('Update failed')
    }
  }

  const updateEditCamper = (index, field, value) => {
    const updated = { ...editingReg }
    updated.campers = [...updated.campers]
    updated.campers[index] = { ...updated.campers[index], [field]: field === 'age' ? parseInt(value) || 0 : value }
    setEditingReg(updated)
  }

  const addEditCamper = () => {
    setEditingReg({
      ...editingReg,
      campers: [...editingReg.campers, { full_name: '', age: 0, gender: '' }],
    })
  }

  const removeEditCamper = (index) => {
    if (editingReg.campers.length > 1) {
      const updated = { ...editingReg }
      updated.campers = updated.campers.filter((_, i) => i !== index)
      setEditingReg(updated)
    }
  }

  const totalRevenue = registrations.reduce((sum, r) => sum + (r.total_amount || 0), 0)
  const totalCampers = registrations.reduce((sum, r) => sum + (r.campers?.length || 0), 0)

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="py-8 px-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-camp-forest">Admin Dashboard</h1>
            <p className="text-gray-500 text-sm mt-1">Manage camp registrations</p>
          </div>
          <Link href="/" className="camp-btn camp-btn-secondary text-sm">
            ← Registration Form
          </Link>
        </div>
      </header>

      {/* Stats */}
      <div className="max-w-6xl mx-auto px-4 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="camp-card p-5">
            <div className="text-xs font-bold text-camp-bark uppercase tracking-wider mb-1">Registrations</div>
            <div className="text-3xl font-display font-bold text-camp-forest">{registrations.length}</div>
          </div>
          <div className="camp-card p-5">
            <div className="text-xs font-bold text-camp-bark uppercase tracking-wider mb-1">Total Campers</div>
            <div className="text-3xl font-display font-bold text-camp-pine">{totalCampers}</div>
          </div>
          <div className="camp-card p-5">
            <div className="text-xs font-bold text-camp-bark uppercase tracking-wider mb-1">Total Revenue</div>
            <div className="text-3xl font-display font-bold text-camp-sunset">${totalRevenue.toFixed(2)}</div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="max-w-6xl mx-auto px-4 pb-16">
        <div className="camp-card overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-gray-400">Loading registrations...</div>
          ) : registrations.length === 0 ? (
            <div className="p-12 text-center">
              <div className="text-4xl mb-3">⛺</div>
              <p className="text-gray-400">No registrations yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="camp-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Family</th>
                    <th>Church</th>
                    <th>Campers</th>
                    <th>Stay</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {registrations.map((reg) => (
                    <tr key={reg.id}>
                      <td className="font-mono text-camp-pine font-bold">#{reg.id}</td>
                      <td className="font-semibold">{reg.family_name}</td>
                      <td className="text-gray-600">{reg.church_name}</td>
                      <td>
                        <div className="text-sm">
                          {reg.campers?.map((c, i) => (
                            <div key={i} className="text-gray-600">
                              {c.full_name} <span className="text-gray-400">({c.age}y, {c.gender})</span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${reg.accommodation === 'cabin' ? 'badge-cabin' : 'badge-hotel'}`}>
                          {reg.accommodation}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${reg.payment_method === 'check' ? 'badge-check' : 'badge-zelle'}`}>
                          {reg.payment_method}
                        </span>
                      </td>
                      <td className="font-bold text-camp-forest">${reg.total_amount?.toFixed(2)}</td>
                      <td className="text-sm text-gray-500">
                        {new Date(reg.created_at).toLocaleDateString()}
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEdit(reg)}
                            className="text-camp-sky hover:text-camp-pine text-sm font-semibold transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(reg.id)}
                            className="text-red-400 hover:text-red-600 text-sm font-semibold transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal-content p-8 max-w-sm text-center" onClick={(e) => e.stopPropagation()}>
            <div className="text-4xl mb-4">⚠️</div>
            <h3 className="font-display text-xl font-bold text-camp-forest mb-2">Delete Registration?</h3>
            <p className="text-gray-500 text-sm mb-6">This action cannot be undone.</p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setDeleteConfirm(null)} className="camp-btn camp-btn-secondary">
                Cancel
              </button>
              <button onClick={() => handleDelete(deleteConfirm)} className="camp-btn camp-btn-danger">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showModal && editingReg && (
        <div className="modal-overlay" onClick={() => { setShowModal(false); setEditingReg(null) }}>
          <div className="modal-content p-8" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-2xl font-bold text-camp-forest mb-6">
              Edit Registration #{editingReg.id}
            </h3>

            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="camp-label">Family Name</label>
                  <input
                    type="text"
                    className="camp-input"
                    value={editingReg.family_name}
                    onChange={(e) => setEditingReg({ ...editingReg, family_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="camp-label">Church Name</label>
                  <input
                    type="text"
                    className="camp-input"
                    value={editingReg.church_name}
                    onChange={(e) => setEditingReg({ ...editingReg, church_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="camp-label">Accommodation</label>
                  <select
                    className="camp-input"
                    value={editingReg.accommodation}
                    onChange={(e) => setEditingReg({ ...editingReg, accommodation: e.target.value })}
                  >
                    <option value="cabin">Cabin</option>
                    <option value="hotel">Hotel Room</option>
                  </select>
                </div>
                <div>
                  <label className="camp-label">Payment Method</label>
                  <select
                    className="camp-input"
                    value={editingReg.payment_method}
                    onChange={(e) => setEditingReg({ ...editingReg, payment_method: e.target.value })}
                  >
                    <option value="check">Check</option>
                    <option value="zelle">Zelle</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="camp-label">Notes</label>
                <textarea
                  className="camp-input"
                  rows="2"
                  value={editingReg.notes || ''}
                  onChange={(e) => setEditingReg({ ...editingReg, notes: e.target.value })}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="camp-label mb-0">Campers</label>
                  <button onClick={addEditCamper} className="text-sm text-camp-pine font-semibold hover:text-camp-forest">
                    + Add Camper
                  </button>
                </div>
                <div className="space-y-3">
                  {editingReg.campers.map((camper, idx) => (
                    <div key={idx} className="bg-camp-cream/50 rounded-lg p-4 border border-camp-sage/20">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-camp-pine">Camper {idx + 1}</span>
                        {editingReg.campers.length > 1 && (
                          <button onClick={() => removeEditCamper(idx)} className="text-red-400 hover:text-red-600 text-xs">
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <input
                          type="text"
                          className="camp-input text-sm"
                          placeholder="Full name"
                          value={camper.full_name}
                          onChange={(e) => updateEditCamper(idx, 'full_name', e.target.value)}
                        />
                        <input
                          type="number"
                          className="camp-input text-sm"
                          placeholder="Age"
                          value={camper.age}
                          onChange={(e) => updateEditCamper(idx, 'age', e.target.value)}
                        />
                        <select
                          className="camp-input text-sm"
                          value={camper.gender}
                          onChange={(e) => updateEditCamper(idx, 'gender', e.target.value)}
                        >
                          <option value="">Gender...</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-8 pt-5 border-t border-gray-100">
              <button onClick={() => { setShowModal(false); setEditingReg(null) }} className="camp-btn camp-btn-secondary">
                Cancel
              </button>
              <button onClick={handleSave} className="camp-btn camp-btn-primary">
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
