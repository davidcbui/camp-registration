'use client'

import { useState } from 'react'
import Link from 'next/link'
import CampHeader from '../components/CampHeader'

const API_URL =   ''//process.env.NEXT_PUBLIC_API_URL ||  'http://localhost:8002'

const STEPS = ['Family Info', 'Campers', 'Options', 'Review']

const POSITIONS = [
  { value: 'senior_pastor', label: 'Senior Pastor' },
  { value: 'asst_pastor', label: 'Asst. Pastor' },
  { value: 'member', label: 'Member' },
  { value: 'friend', label: 'Friend' },
]

function CheckCircle() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
      <polyline points="22 4 12 14.01 9 11.01"/>
    </svg>
  )
}

export default function Home() {
  const [step, setStep] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [submittedData, setSubmittedData] = useState(null)

  // Family info
  const [familyName, setFamilyName] = useState('')
  const [churchName, setChurchName] = useState('')
  const [position, setPosition] = useState('')

  // Campers
  const [campers, setCampers] = useState([{ full_name: '', age: '', gender: '', phone: '', email: '' }])

  // Options
  const [accommodation, setAccommodation] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [notes, setNotes] = useState('')

  // Price
  const [priceBreakdown, setPriceBreakdown] = useState(null)

  const addCamper = () => {
    setCampers([...campers, { full_name: '', age: '', gender: '', phone: '', email: '' }])
  }

  const removeCamper = (index) => {
    if (campers.length > 1) {
      setCampers(campers.filter((_, i) => i !== index))
    }
  }

  const updateCamper = (index, field, value) => {
    const updated = [...campers]
    updated[index] = { ...updated[index], [field]: value }
    setCampers(updated)
  }

  const calculatePrice = async () => {
    const validCampers = campers.filter(c => c.full_name && c.age !== '' && c.gender)
      .map(c => ({ ...c, age: parseInt(c.age) }))

    try {
      const res = await fetch(`${API_URL}/api/calculate-price`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campers: validCampers,
          accommodation,
          position,
        }),
      })
      const data = await res.json()
      setPriceBreakdown(data)
    } catch (err) {
      console.error('Price calculation failed:', err)
    }
  }

  const isPastor = position === 'senior_pastor' || position === 'asst_pastor'

  const canProceed = () => {
    switch (step) {
      case 0:
        return familyName.trim() && churchName.trim() && position
      case 1: {
        const emailRegex = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/
        const phones = campers.map(c => c.phone).filter(Boolean)
        const uniquePhones = new Set(phones)
        return campers.every(c =>
          c.full_name.trim() &&
          c.age !== '' && parseInt(c.age) >= 0 &&
          c.gender &&
          c.phone.trim() &&
          c.email.trim() &&
          emailRegex.test(c.email)
        ) && phones.length === uniquePhones.size
      }
      case 2:
        return accommodation && paymentMethod
      case 3:
        return true
      default:
        return false
    }
  }

  const goNext = async () => {
    if (step === 2) {
      await calculatePrice()
    }
    setStep(step + 1)
  }

  const goBack = () => setStep(step - 1)

  const handleSubmit = async () => {
    const payload = {
      family_name: familyName,
      church_name: churchName,
      position,
      accommodation,
      payment_method: paymentMethod,
      campers: campers.map(c => ({ ...c, age: parseInt(c.age) })),
      notes,
    }

    try {
      const res = await fetch(`${API_URL}/api/registrations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      setSubmittedData(data)
      setSubmitted(true)
    } catch (err) {
      alert('Registration failed. Please try again.')
      console.error(err)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-lg w-full animate-slide-up space-y-4">
          <CampHeader compact />
          <div className="camp-card p-10 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #2a5a34, #1e3a24)' }}>
            <CheckCircle />
          </div>
          <h1 className="font-display text-3xl font-bold text-camp-forest mb-3">
            Registration Complete!
          </h1>
          <p className="text-gray-600 mb-2">
            Thank you, <strong>{familyName}</strong> family!
          </p>
          <p className="text-gray-500 text-sm mb-6">
            Registration ID: <span className="font-mono font-bold text-camp-pine">#{submittedData?.id}</span>
          </p>
          <div className="bg-camp-cream rounded-xl p-5 mb-6 text-left">
            <div className="summary-row">
              <span className="text-gray-500">Total Amount</span>
              <span className="text-2xl font-bold text-camp-forest">${submittedData?.total_amount?.toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span className="text-gray-500">Payment Method</span>
              <span className={`badge ${paymentMethod === 'check' ? 'badge-check' : 'badge-zelle'}`}>
                {paymentMethod}
              </span>
            </div>
            <div className="summary-row">
              <span className="text-gray-500">Accommodation</span>
              <span className={`badge ${accommodation === 'cabin' ? 'badge-cabin' : 'badge-hotel'}`}>
                {accommodation}
              </span>
            </div>
          </div>
          <button
            onClick={() => {
              setSubmitted(false)
              setStep(0)
              setFamilyName('')
              setChurchName('')
              setPosition('')
              setCampers([{ full_name: '', age: '', gender: '', phone: '', email: '' }])
              setAccommodation('')
              setPaymentMethod('')
              setNotes('')
              setPriceBreakdown(null)
              setSubmittedData(null)
            }}
            className="camp-btn camp-btn-primary"
          >
            Register Another Family
          </button>
        </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      {/* Header Banner */}
      <header className="max-w-2xl mx-auto px-4 pt-6 pb-2">
        <CampHeader />
        <div className="text-right mb-2 mt-3">
          <Link href="/admin" className="text-sm text-camp-sky hover:text-camp-pine transition-colors underline underline-offset-2">
            Admin Dashboard &rarr;
          </Link>
        </div>
      </header>

      {/* Step Indicator */}
      <div className="max-w-2xl mx-auto px-4 mb-8">
        <div className="flex items-center justify-between">
          {STEPS.map((label, i) => (
            <div key={i} className="flex items-center">
              <div className="flex flex-col items-center">
                <div className={`step-dot ${i < step ? 'completed' : i === step ? 'active' : 'inactive'}`}>
                  {i < step ? '\u2713' : i + 1}
                </div>
                <span className={`text-xs mt-2 font-medium ${i <= step ? 'text-camp-forest' : 'text-gray-400'}`}>
                  {label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`h-0.5 w-12 sm:w-20 mx-2 mt-[-16px] rounded ${i < step ? 'bg-camp-meadow' : 'bg-gray-200'}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Form */}
      <div className="max-w-2xl mx-auto px-4 pb-16">
        <div className="camp-card p-8 animate-slide-up" key={step}>

          {/* Step 0: Family Info */}
          {step === 0 && (
            <div>
              <h2 className="font-display text-2xl font-bold text-camp-forest mb-1">Family Information</h2>
              <p className="text-gray-500 text-sm mb-6">Tell us about your family and church</p>

              <div className="space-y-5">
                <div>
                  <label className="camp-label">Family / Last Name</label>
                  <input
                    type="text"
                    className="camp-input"
                    placeholder="e.g., Johnson"
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="camp-label">Church Name</label>
                  <select
                    className="camp-input"
                    value={churchName}
                    onChange={(e) => setChurchName(e.target.value)}
                  >
                    <option value="">Select your church...</option>
                    <option value="HTLC Houston">HTLC Houston</option>
                    <option value="HT Alief">HT Alief</option>
                    <option value="HT Austin">HT Austin</option>
                    <option value="HT Grand Prairie">HT Grand Prairie</option>
                  </select>
                </div>
                <div>
                  <label className="camp-label">Primary Camper Position</label>
                  <select
                    className="camp-input"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                  >
                    <option value="">Select position...</option>
                    {POSITIONS.map(p => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                  {isPastor && (
                    <p className="text-camp-meadow text-xs mt-2 font-medium">
                      * Pastor discount: 50% off for all campers
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 1: Campers */}
          {step === 1 && (
            <div>
              <h2 className="font-display text-2xl font-bold text-camp-forest mb-1">Camper Details</h2>
              <p className="text-gray-500 text-sm mb-2">First camper is the primary registrant. Others are dependents.</p>
              <div className="bg-camp-cream/60 rounded-lg p-3 mb-2 text-sm text-camp-bark">
                <strong>Pricing ({accommodation === 'hotel' ? 'Hotel' : 'Cabin'}):</strong>&nbsp;
                Age 4-10: ${accommodation === 'hotel' ? '125' : '95'} &nbsp;|&nbsp;
                Age 11+: ${accommodation === 'hotel' ? '205' : '155'} &nbsp;|&nbsp;
                Under 4: Free &nbsp;|&nbsp;
                3rd child (4-10): Free
              </div>
              {isPastor && (
                <div className="bg-camp-meadow/10 border border-camp-meadow/30 rounded-lg p-3 mb-4 text-sm text-camp-forest">
                  <strong>Pastor Benefit:</strong> 50% discount applied to all campers including pastor
                </div>
              )}

              <div className="space-y-4">
                {campers.map((camper, idx) => (
                  <div key={idx} className="bg-camp-cream/40 rounded-xl p-5 border border-camp-sage/20 animate-fade-in">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-sm font-bold text-camp-pine">
                        {idx === 0 ? (
                          <>Camper 1 <span className="text-camp-sunset font-normal">(Primary - {POSITIONS.find(p => p.value === position)?.label})</span></>
                        ) : (
                          <>Camper {idx + 1} <span className="text-gray-400 font-normal">(Dependent)</span></>
                        )}
                      </span>
                      {campers.length > 1 && (
                        <button
                          onClick={() => removeCamper(idx)}
                          className="text-red-400 hover:text-red-600 text-sm font-medium transition-colors"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-1">
                        <label className="camp-label">Full Name</label>
                        <input
                          type="text"
                          className="camp-input"
                          placeholder="Full name"
                          value={camper.full_name}
                          onChange={(e) => updateCamper(idx, 'full_name', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="camp-label">Age</label>
                        <input
                          type="number"
                          className="camp-input"
                          placeholder="Age"
                          min="0"
                          max="120"
                          value={camper.age}
                          onChange={(e) => updateCamper(idx, 'age', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="camp-label">Gender</label>
                        <select
                          className="camp-input"
                          value={camper.gender}
                          onChange={(e) => updateCamper(idx, 'gender', e.target.value)}
                        >
                          <option value="">Select...</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
                      <div>
                        <label className="camp-label">Phone Number</label>
                        <input
                          type="tel"
                          className={`camp-input ${campers.filter((c, i) => i !== idx && c.phone && c.phone === camper.phone).length > 0 ? 'border-red-400 bg-red-50' : ''}`}
                          placeholder="(123) 456-7890"
                          value={camper.phone}
                          onChange={(e) => updateCamper(idx, 'phone', e.target.value)}
                        />
                        {campers.filter((c, i) => i !== idx && c.phone && c.phone === camper.phone).length > 0 && (
                          <p className="text-red-500 text-xs mt-1">Duplicate phone number</p>
                        )}
                      </div>
                      <div>
                        <label className="camp-label">Email</label>
                        <input
                          type="email"
                          className={`camp-input ${camper.email && !/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(camper.email) ? 'border-red-400 bg-red-50' : ''}`}
                          placeholder="name@email.com"
                          value={camper.email}
                          onChange={(e) => updateCamper(idx, 'email', e.target.value)}
                        />
                        {camper.email && !/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(camper.email) && (
                          <p className="text-red-500 text-xs mt-1">Enter a valid email</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button onClick={addCamper} className="camp-btn camp-btn-secondary mt-4 w-full justify-center">
                <span className="text-xl">+</span> Add Another Camper
              </button>
            </div>
          )}

          {/* Step 2: Options */}
          {step === 2 && (
            <div>
              <h2 className="font-display text-2xl font-bold text-camp-forest mb-1">Accommodation & Payment</h2>
              <p className="text-gray-500 text-sm mb-6">Choose your stay and payment method</p>

              <div className="mb-8">
                <label className="camp-label mb-3">Accommodation</label>
                <div className="grid grid-cols-2 gap-4">
                  <div
                    className={`selection-card ${accommodation === 'cabin' ? 'selected' : ''}`}
                    onClick={() => setAccommodation('cabin')}
                  >
                    <div className="text-3xl mb-2">&#127957;</div>
                    <div className="font-bold text-camp-forest">Cabin</div>
                    <div className="text-xs text-gray-500 mt-1">
                      Age 4-10: $95 | Age 11+: $155
                    </div>
                  </div>
                  <div
                    className={`selection-card ${accommodation === 'hotel' ? 'selected' : ''}`}
                    onClick={() => setAccommodation('hotel')}
                  >
                    <div className="text-3xl mb-2">&#127976;</div>
                    <div className="font-bold text-camp-forest">Hotel Room</div>
                    <div className="text-xs text-gray-500 mt-1">
                      Age 4-10: $125 | Age 11+: $205
                    </div>
                  </div>
                </div>
              </div>

              <div className="mb-6">
                <label className="camp-label mb-3">Payment Method</label>
                <div className="grid grid-cols-2 gap-4">
                  <div
                    className={`selection-card ${paymentMethod === 'check' ? 'selected' : ''}`}
                    onClick={() => setPaymentMethod('check')}
                  >
                    <div className="text-3xl mb-2">&#127974;</div>
                    <div className="font-bold text-camp-forest">Check</div>
                    <div className="text-xs text-gray-500 mt-1">Pay by personal check</div>
                  </div>
                  <div
                    className={`selection-card ${paymentMethod === 'zelle' ? 'selected' : ''}`}
                    onClick={() => setPaymentMethod('zelle')}
                  >
                    <div className="text-3xl mb-2">&#128184;</div>
                    <div className="font-bold text-camp-forest">Zelle</div>
                    <div className="text-xs text-gray-500 mt-1">Instant bank transfer</div>
                  </div>
                </div>
              </div>

              <div>
                <label className="camp-label">Notes (optional)</label>
                <textarea
                  className="camp-input"
                  rows="3"
                  placeholder="Any special requests, dietary needs, or comments..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Step 3: Review / Summary */}
          {step === 3 && (
            <div>
              <h2 className="font-display text-2xl font-bold text-camp-forest mb-1">Review & Submit</h2>
              <p className="text-gray-500 text-sm mb-6">Please review your registration before submitting</p>

              {/* Family Info Summary */}
              <div className="mb-6">
                <h3 className="text-sm font-bold text-camp-bark uppercase tracking-wider mb-3">Family Information</h3>
                <div className="bg-camp-cream/60 rounded-xl p-4">
                  <div className="summary-row">
                    <span className="text-gray-500">Family Name</span>
                    <span className="font-semibold">{familyName}</span>
                  </div>
                  <div className="summary-row">
                    <span className="text-gray-500">Church</span>
                    <span className="font-semibold">{churchName}</span>
                  </div>
                  <div className="summary-row">
                    <span className="text-gray-500">Position</span>
                    <span className="font-semibold">
                      {POSITIONS.find(p => p.value === position)?.label}
                      {isPastor && <span className="text-camp-meadow text-xs ml-2">(50% off all campers)</span>}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="text-gray-500">Accommodation</span>
                    <span className={`badge ${accommodation === 'cabin' ? 'badge-cabin' : 'badge-hotel'}`}>
                      {accommodation === 'cabin' ? 'Cabin' : 'Hotel Room'}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="text-gray-500">Payment</span>
                    <span className={`badge ${paymentMethod === 'check' ? 'badge-check' : 'badge-zelle'}`}>
                      {paymentMethod === 'check' ? 'Check' : 'Zelle'}
                    </span>
                  </div>
                  {notes && (
                    <div className="summary-row">
                      <span className="text-gray-500">Notes</span>
                      <span className="text-sm text-right max-w-[60%]">{notes}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Campers & Price Breakdown */}
              <div className="mb-6">
                <h3 className="text-sm font-bold text-camp-bark uppercase tracking-wider mb-3">Campers & Pricing</h3>
                <div className="bg-camp-cream/60 rounded-xl p-4">
                  {priceBreakdown?.breakdown?.map((item, i) => (
                    <div key={i} className="summary-row">
                      <div>
                        <span className="font-medium">{item.name}</span>
                        <span className="text-xs text-gray-400 ml-2">({item.category})</span>
                        {campers[i] && (
                          <div className="text-xs text-gray-400 mt-0.5">
                            Tel: {campers[i].phone} &nbsp;|&nbsp; Email: {campers[i].email}
                          </div>
                        )}
                      </div>
                      <span className={`font-bold ${item.price === 0 ? 'text-camp-meadow' : 'text-camp-forest'}`}>
                        {item.price === 0 ? 'FREE' : `$${item.price.toFixed(2)}`}
                      </span>
                    </div>
                  ))}

                  <div className="pine-divider">&#9978;</div>

                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-camp-forest">Total Amount</span>
                    <span className="text-3xl font-display font-bold text-camp-sunset">
                      ${priceBreakdown?.total?.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between mt-8 pt-6 border-t border-gray-100">
            {step > 0 ? (
              <button onClick={goBack} className="camp-btn camp-btn-secondary">
                &larr; Back
              </button>
            ) : <div />}

            {step < 3 ? (
              <button
                onClick={goNext}
                disabled={!canProceed()}
                className={`camp-btn camp-btn-primary ${!canProceed() ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                Continue &rarr;
              </button>
            ) : (
              <button onClick={handleSubmit} className="camp-btn camp-btn-sunset text-lg px-10">
                &#10003; Submit Registration
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
