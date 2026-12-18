// app/register/page.tsx
'use client'

import { useState, useRef, useEffect, useMemo, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { createPortal } from 'react-dom'
import { Orbitron, Ubuntu } from 'next/font/google'
import { supabase } from '@/utils/supabase/client'

// ===== FONTS (same pairing as GatePass) =====
const orbitron = Orbitron({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-orbitron' })
const ubuntu = Ubuntu({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-ubuntu' })
const HEADING = { fontFamily: 'var(--font-orbitron), monospace' } as const

// ===== THEME (same palettes as GatePass) =====
const THEME_KEY = 'theme_preference'
type ThemeMode = 'light' | 'dark' | 'system'

const LIGHT = {
  '--page': '#fafafa',
  '--card': '#ffffff',
  '--alt': '#f1f3f2',
  '--text': '#121816',
  '--muted': '#5a6663',
  '--faint': '#8a9593',
  '--border': '#e8ecea',
  '--card-border': 'transparent',
  '--btn': '#000000',
  '--btn-text': '#ffffff',
  '--danger': '#c62828',
  '--shadow': '0 2px 8px rgba(0,0,0,0.06)',
} as const

const DARK = {
  '--page': '#0d0f0e',
  '--card': '#171a19',
  '--alt': '#202423',
  '--text': '#f2f5f4',
  '--muted': '#a3aeab',
  '--faint': '#6e7977',
  '--border': '#262b29',
  '--card-border': '#262b29',
  '--btn': '#ffffff',
  '--btn-text': '#000000',
  '--danger': '#ef5350',
  '--shadow': '0 2px 8px rgba(0,0,0,0.4)',
} as const

// ===== TYPES / DATA =====
type FormData = {
  fullName: string
  nickname: string
  phoneCall: string
  phoneWhatsApp: string
  email: string
  notes: string
  regionId: string
  villageId: string
}

type Region = { id: number; name: string }
type Village = { id: number; region_id: number; name: string }
type Warn = { title: string; message: string; icon: string }

const STEPS = [
  { icon: 'fa-user', title: "What's your name?", sub: 'Use the name on your records. Add the nickname people know you by.' },
  { icon: 'fa-phone', title: 'How do we reach you?', sub: 'We use these numbers for events and contributions.' },
  { icon: 'fa-location-dot', title: 'Where do you belong?', sub: 'Pick your region, then your local village group.' },
  { icon: 'fa-circle-check', title: 'Check and send', sub: 'Make sure everything is right, then register.' },
]

const faqs = [
  {
    q: 'What is the purpose of this register?',
    a: 'To have an accurate, up-to-date record of all active COGYOK members across all regions and villages. This helps us plan events, manage contributions, and communicate effectively.',
  },
  {
    q: 'Why do you need my region and village?',
    a: 'COGYOK is now organized by region and village. Selecting yours helps us route you to the right leadership, events, and contributions.',
  },
  {
    q: 'How will this affect contributions?',
    a: 'When we know our real numbers per region and village, we can allocate contributions fairly and avoid being overburdened by inflated expectations.',
  },
  {
    q: 'Is my data safe?',
    a: 'Yes. All data is stored securely and will only be used for official COGYOK purposes. It will not be shared outside the leadership team.',
  },
]

// ===== SMALL UI PIECES =====
const cardStyle = {
  background: 'var(--card)',
  borderColor: 'var(--card-border)',
  boxShadow: 'var(--shadow)',
} as const

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[15px] border p-4 mb-3" style={cardStyle}>
      {children}
    </div>
  )
}

function Label({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <div className="mb-2 text-[10px] font-bold uppercase tracking-[1.2px]" style={{ color: 'var(--muted)' }}>
      {children}
      {required && <span style={{ color: 'var(--danger)' }}> *</span>}
    </div>
  )
}

function TextField({
  value, onChange, placeholder, type = 'text', autoFocus, onEnter, disabled, inputMode,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
  autoFocus?: boolean
  onEnter?: () => void
  disabled?: boolean
  inputMode?: 'text' | 'tel' | 'email'
}) {
  return (
    <input
      type={type}
      inputMode={inputMode}
      value={value}
      disabled={disabled}
      autoFocus={autoFocus}
      placeholder={placeholder}
      onChange={e => onChange(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter() } }}
      className="w-full rounded-[10px] border px-3.5 py-3 text-base outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--text)] disabled:opacity-50"
      style={{ background: 'var(--card)', color: 'var(--text)', borderColor: 'var(--border)' }}
    />
  )
}

function Switch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="relative h-[26px] w-11 shrink-0 rounded-full transition-colors"
      style={{ background: on ? 'var(--btn)' : 'var(--border)' }}
    >
      <span
        className="absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow transition-transform"
        style={{ transform: on ? 'translateX(18px)' : 'translateX(0)', outline: on ? 'none' : '1px solid rgba(0,0,0,0.08)' }}
      />
    </button>
  )
}

function SelectorRow({
  label, value, placeholder, onClick, disabled, required,
}: {
  label: string
  value?: string
  placeholder: string
  onClick: () => void
  disabled?: boolean
  required?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mb-3 flex w-full items-center gap-3 rounded-[15px] border p-4 text-left transition-opacity active:opacity-70 disabled:opacity-50"
      style={cardStyle}
    >
      <div className="flex-1">
        <Label required={required}>{label}</Label>
        <div
          className="text-lg"
          style={{ ...(value ? HEADING : {}), color: value ? 'var(--text)' : 'var(--faint)', fontWeight: value ? 500 : 400, fontSize: value ? 18 : 15 }}
        >
          {value || placeholder}
        </div>
      </div>
      <i className="fas fa-chevron-down text-sm" style={{ color: 'var(--muted)' }} />
    </button>
  )
}

// Slide-up sheet with drag-to-dismiss (same idea as the GatePass house picker)
function BottomSheet({
  open, onClose, title, children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startY = useRef<number | null>(null)

  useEffect(() => {
    if (open) {
      setMounted(true)
      const t = setTimeout(() => setShown(true), 20)
      return () => clearTimeout(t)
    }
    setShown(false)
    setDragY(0)
    const t = setTimeout(() => setMounted(false), 260)
    return () => clearTimeout(t)
  }, [open])

  if (!mounted) return null

  const onDown = (e: React.PointerEvent) => {
    startY.current = e.clientY
    setDragging(true)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onMove = (e: React.PointerEvent) => {
    if (startY.current === null) return
    setDragY(Math.max(0, e.clientY - startY.current))
  }
  const onUp = () => {
    const far = dragY > 120
    startY.current = null
    setDragging(false)
    if (far) onClose()
    else setDragY(0)
  }

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-black/40 transition-opacity duration-[260ms]"
        style={{ opacity: shown ? 1 : 0 }}
        onClick={onClose}
      />
      <div
        className="absolute inset-x-0 bottom-0 mx-auto flex max-w-xl flex-col rounded-t-3xl px-4"
        style={{
          height: '72vh',
          background: 'var(--page)',
          color: 'var(--text)',
          transform: shown ? `translateY(${dragY}px)` : 'translateY(100%)',
          transition: dragging ? 'none' : 'transform 260ms ease',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)',
        }}
      >
        <div
          className="flex cursor-grab justify-center py-2.5 touch-none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <div className="h-1 w-10 rounded-full" style={{ background: 'var(--border)' }} />
        </div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-wide" style={HEADING}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1" style={{ color: 'var(--muted)' }}>
            <i className="fas fa-xmark text-xl" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  )
}

// Searchable list with an inline "add new" row (used for regions and villages)
function ListPicker({
  items, selectedId, onSelect, onAdd, addLabel, emptyText, searchPlaceholder, addPlaceholder,
}: {
  items: { id: number; name: string }[]
  selectedId: string
  onSelect: (id: number) => void
  onAdd: (name: string) => Promise<boolean>
  addLabel: string
  emptyText: string
  searchPlaceholder: string
  addPlaceholder: string
}) {
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? items.filter(i => i.name.toLowerCase().includes(s)) : items
  }, [items, q])

  const submitAdd = async () => {
    if (!name.trim() || busy) return
    setBusy(true)
    const ok = await onAdd(name)
    setBusy(false)
    if (ok) { setName(''); setAdding(false) }
  }

  return (
    <>
      <div className="flex items-center gap-3 rounded-[15px] border px-4 py-3" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
        <i className="fas fa-magnifying-glass text-sm" style={{ color: 'var(--muted)' }} />
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder={searchPlaceholder}
          className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--faint)]"
          style={{ color: 'var(--text)' }}
        />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label="Clear search" style={{ color: 'var(--muted)' }}>
            <i className="fas fa-xmark" />
          </button>
        )}
      </div>

      <div className="mb-2.5 mt-3 text-[11px] font-bold uppercase tracking-[1.2px]" style={{ color: 'var(--muted)' }}>
        {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {filtered.length === 0 && (
          <div className="py-8 text-center text-sm" style={{ color: 'var(--muted)' }}>{emptyText}</div>
        )}
        {filtered.map(i => {
          const sel = selectedId === String(i.id)
          return (
            <button
              key={i.id}
              type="button"
              onClick={() => onSelect(i.id)}
              className="mb-2 flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-opacity active:opacity-70"
              style={{
                background: sel ? 'var(--btn)' : 'var(--card)',
                color: sel ? 'var(--btn-text)' : 'var(--text)',
                borderColor: sel ? 'var(--btn)' : 'var(--border)',
              }}
            >
              <span className="text-[15px] font-medium">{i.name}</span>
              {sel && <i className="fas fa-check text-sm" />}
            </button>
          )
        })}

        {adding ? (
          <div className="mb-2 rounded-xl border p-3" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
            <input
              autoFocus
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); submitAdd() }
                if (e.key === 'Escape') { setAdding(false); setName('') }
              }}
              placeholder={addPlaceholder}
              className="mb-2 w-full rounded-lg border px-3 py-2.5 text-base outline-none placeholder:text-[var(--faint)] focus:border-[var(--text)]"
              style={{ background: 'var(--card)', color: 'var(--text)', borderColor: 'var(--border)' }}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={submitAdd}
                disabled={busy}
                className="flex-1 rounded-lg py-2.5 text-sm font-bold disabled:opacity-60"
                style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
              >
                {busy ? 'Adding…' : 'Add'}
              </button>
              <button
                type="button"
                onClick={() => { setAdding(false); setName('') }}
                className="flex-1 rounded-lg py-2.5 text-sm font-bold"
                style={{ background: 'var(--alt)', color: 'var(--text)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="mb-2 flex w-full items-center gap-2 rounded-xl border border-dashed px-4 py-3.5 text-left text-[15px]"
            style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            <i className="fas fa-plus text-xs" /> {addLabel}
          </button>
        )}
      </div>
    </>
  )
}

function WarningModal({ warning, onDismiss }: { warning: Warn | null; onDismiss: () => void }) {
  if (!warning) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-6">
      <div
        className="w-full max-w-[340px] rounded-[20px] border p-6"
        style={cardStyle}
        role="alertdialog"
        aria-labelledby="warn-title"
      >
        <div className="mb-2.5 flex items-center gap-2.5" style={{ color: 'var(--text)' }}>
          <i className={`fas ${warning.icon} text-xl`} />
          <h3 id="warn-title" className="text-[17px] font-semibold tracking-wide" style={HEADING}>{warning.title}</h3>
        </div>
        <p className="mb-5 text-[13px] leading-[19px]" style={{ color: 'var(--muted)' }}>{warning.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          autoFocus
          className="w-full rounded-[14px] py-3.5 text-sm font-bold tracking-wide"
          style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
        >
          Got it
        </button>
      </div>
    </div>
  )
}

// ===== PAGE =====
export default function RegisterPage() {
  const router = useRouter()

  // theme
  const [themeMode, setThemeMode] = useState<ThemeMode>('system')
  const [systemDark, setSystemDark] = useState(true)
  const isDark = themeMode === 'system' ? systemDark : themeMode === 'dark'

  useEffect(() => {
    try {
      const v = localStorage.getItem(THEME_KEY)
      if (v === 'light' || v === 'dark' || v === 'system') setThemeMode(v)
    } catch {}
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    setSystemDark(mq.matches)
    const h = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [])

  const toggleTheme = () => {
    const next: ThemeMode = isDark ? 'light' : 'dark'
    setThemeMode(next)
    try { localStorage.setItem(THEME_KEY, next) } catch {}
  }

  // The page is a full-screen layer on document.body, so no parent layout
  // (transforms, overflow, site navbar) can break the fixed header and footer.
  const scrollRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  // Keep touch/wheel scrolling inside the list (stops smooth-scroll libraries from hijacking it)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const stop = (e: Event) => e.stopPropagation()
    el.addEventListener('wheel', stop, { passive: true })
    el.addEventListener('touchmove', stop, { passive: true })
    return () => {
      el.removeEventListener('wheel', stop)
      el.removeEventListener('touchmove', stop)
    }
  }, [mounted])

  // flow
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd')
  const [formData, setFormData] = useState<FormData>({
    fullName: '', nickname: '', phoneCall: '', phoneWhatsApp: '', email: '',
    notes: '', regionId: '', villageId: '',
  })
  const [sameAsCalls, setSameAsCalls] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [warning, setWarning] = useState<Warn | null>(null)

  // reference data
  const [regions, setRegions] = useState<Region[]>([])
  const [villages, setVillages] = useState<Village[]>([])
  const [refLoading, setRefLoading] = useState(true)

  // sheets
  const [regionSheet, setRegionSheet] = useState(false)
  const [villageSheet, setVillageSheet] = useState(false)
  const [faqSheet, setFaqSheet] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  useEffect(() => {
    if (!supabase) { setRefLoading(false); return }
    ;(async () => {
      const [{ data: r, error: rErr }, { data: v, error: vErr }] = await Promise.all([
        supabase.from('regions').select('id, name').order('name'),
        supabase.from('villages').select('id, region_id, name').order('name'),
      ])
      if (rErr) console.error('regions load error', rErr)
      if (vErr) console.error('villages load error', vErr)
      setRegions(r ?? [])
      setVillages(v ?? [])
      setRefLoading(false)
    })()
  }, [])

  const villagesForRegion = useMemo(
    () => (formData.regionId ? villages.filter(v => v.region_id === Number(formData.regionId)) : []),
    [villages, formData.regionId]
  )
  const selectedRegion = regions.find(r => r.id === Number(formData.regionId))
  const selectedVillage = villages.find(v => v.id === Number(formData.villageId))

  // field helpers
  const set = (field: keyof FormData, value: string) => {
    if (field === 'phoneCall' && sameAsCalls) {
      setFormData(p => ({ ...p, phoneCall: value, phoneWhatsApp: value }))
      return
    }
    setFormData(p => ({ ...p, [field]: value }))
  }

  const toggleSameAsCalls = () => {
    const next = !sameAsCalls
    setSameAsCalls(next)
    if (next) setFormData(p => ({ ...p, phoneWhatsApp: p.phoneCall }))
  }

  const pickRegion = (id: number) => {
    setFormData(p => ({ ...p, regionId: String(id), villageId: p.regionId === String(id) ? p.villageId : '' }))
    setRegionSheet(false)
  }
  const pickVillage = (id: number) => {
    setFormData(p => ({ ...p, villageId: String(id) }))
    setVillageSheet(false)
  }

  const addRegion = async (raw: string) => {
    const name = raw.trim()
    if (!name || !supabase) return false
    const existing = regions.find(r => r.name.toLowerCase() === name.toLowerCase())
    if (existing) { pickRegion(existing.id); return true }

    const { data, error: err } = await supabase.from('regions').insert({ name }).select('id, name').single()
    if (err || !data) {
      setWarning({ title: 'Could not add region', message: err?.message ?? 'Please try again.', icon: 'fa-circle-exclamation' })
      return false
    }
    setRegions(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
    setFormData(p => ({ ...p, regionId: String(data.id), villageId: '' }))
    setRegionSheet(false)
    return true
  }

  const addVillage = async (raw: string) => {
    const name = raw.trim()
    if (!name || !formData.regionId || !supabase) return false
    const regionId = Number(formData.regionId)
    const existing = villages.find(v => v.region_id === regionId && v.name.toLowerCase() === name.toLowerCase())
    if (existing) { pickVillage(existing.id); return true }

    const { data, error: err } = await supabase
      .from('villages')
      .insert({ name, region_id: regionId })
      .select('id, region_id, name')
      .single()
    if (err || !data) {
      setWarning({ title: 'Could not add village', message: err?.message ?? 'Please try again.', icon: 'fa-circle-exclamation' })
      return false
    }
    setVillages(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
    setFormData(p => ({ ...p, villageId: String(data.id) }))
    setVillageSheet(false)
    return true
  }

  // validation per step
  const validate = (s: number): Warn | null => {
    if (s === 0 && !formData.fullName.trim())
      return { title: 'Missing name', message: 'Please enter your full name to continue.', icon: 'fa-user' }
    if (s === 1) {
      if (!formData.phoneCall.trim())
        return { title: 'Missing number', message: 'Please enter the number we can call you on.', icon: 'fa-phone' }
      if (!formData.phoneWhatsApp.trim())
        return { title: 'Missing WhatsApp', message: 'Please enter your WhatsApp number, or switch on "Same as calls number".', icon: 'fa-comment' }
    }
    if (s === 2) {
      if (!formData.regionId)
        return { title: 'Missing region', message: 'Please select your region before continuing.', icon: 'fa-map' }
      if (!formData.villageId)
        return { title: 'Missing village', message: 'Please select your village before continuing.', icon: 'fa-location-dot' }
    }
    return null
  }

  const goTo = (n: number) => {
    setDir(n > step ? 'fwd' : 'back')
    setStep(n)
    scrollRef.current?.scrollTo({ top: 0 })
  }

  const next = () => {
    const w = validate(step)
    if (w) { setWarning(w); return }
    goTo(step + 1)
  }
  const back = () => (step === 0 ? router.back() : goTo(step - 1))

  const submit = async () => {
    for (let s = 0; s < 3; s++) {
      const w = validate(s)
      if (w) { goTo(s); setWarning(w); return }
    }
    if (!supabase) {
      setWarning({ title: 'Connection problem', message: 'Please refresh the page and try again.', icon: 'fa-circle-exclamation' })
      return
    }

    setIsSubmitting(true)
    try {
      const insertData = {
        full_name: formData.fullName.trim(),
        nickname: formData.nickname.trim() || null,
        phone_call: formData.phoneCall.trim(),
        phone_whatsapp: formData.phoneWhatsApp.trim(),
        email: formData.email.trim() || null,
        notes: formData.notes.trim() || null,
        agreed: true,
        region_id: Number(formData.regionId),
        village_id: Number(formData.villageId),
      }

      const { data, error: supabaseError } = await supabase.from('members').insert([insertData]).select()

      if (supabaseError) {
        console.error('Supabase Error:', supabaseError)
        let message = supabaseError.message || 'Something went wrong. Please try again.'
        if (supabaseError.code === '42501') message = 'Permission denied. Please contact the administrator.'
        else if (supabaseError.code === '42P01') message = 'Table does not exist. Please contact the administrator.'
        else if (supabaseError.code === '23505') message = 'This record already exists. Please check your details.'
        else if (/failed to fetch|networkerror/i.test(message)) message = 'Cannot reach the server. Check your internet connection and try again.'
        setWarning({ title: 'Could not register', message, icon: 'fa-circle-exclamation' })
      } else {
        console.log('Success! Data inserted:', data)
        router.push('/register/success')
        return
      }
    } catch (err) {
      console.error('Error:', err)
      setWarning({ title: 'Could not register', message: 'An unexpected error occurred. Please try again.', icon: 'fa-circle-exclamation' })
    }
    setIsSubmitting(false)
  }

  const meta = STEPS[step]
  const isLast = step === STEPS.length - 1
  const themeVars = { ...(isDark ? DARK : LIGHT), fontFamily: 'var(--font-ubuntu), system-ui, sans-serif' } as React.CSSProperties

  const reviewRows = [
    { label: 'Name', value: formData.fullName.trim() + (formData.nickname.trim() ? ` (${formData.nickname.trim()})` : ''), step: 0 },
    { label: 'Calls', value: formData.phoneCall, step: 1 },
    { label: 'WhatsApp', value: formData.phoneWhatsApp, step: 1 },
    ...(formData.email.trim() ? [{ label: 'Email', value: formData.email.trim(), step: 1 }] : []),
    { label: 'Region', value: selectedRegion?.name ?? '', step: 2 },
    { label: 'Village', value: selectedVillage?.name ?? '', step: 2 },
  ]

  const page = (
    <div className={`${orbitron.variable} ${ubuntu.variable} fixed inset-0 z-[100] flex flex-col bg-black`} style={themeVars}>
      <style>{`
        @keyframes stepInFwd { from { opacity: 0; transform: translateX(24px) } to { opacity: 1; transform: none } }
        @keyframes stepInBack { from { opacity: 0; transform: translateX(-24px) } to { opacity: 1; transform: none } }
        .step-fwd { animation: stepInFwd .28s ease both }
        .step-back { animation: stepInBack .28s ease both }
        @media (prefers-reduced-motion: reduce) { .step-fwd, .step-back { animation: none } }
      `}</style>

      {/* HEADER (always pinned to the top) */}
      <div
        className="relative z-10 shrink-0 bg-black px-4 pb-6"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}
      >
        <div className="mx-auto max-w-xl">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={back}
              aria-label="Back"
              className="flex h-10 w-10 items-center justify-start text-white"
            >
              <i className="fas fa-chevron-left text-xl" />
            </button>
            <h1 className="text-lg font-bold tracking-[0.4px] text-white" style={HEADING}>Member Register</h1>
            <div className="flex w-[76px] items-center justify-end gap-1">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Switch theme"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
              >
                <i className={`fas ${isDark ? 'fa-sun' : 'fa-moon'} text-sm`} />
              </button>
              <button
                type="button"
                onClick={() => setFaqSheet(true)}
                aria-label="Help"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
              >
                <i className="fas fa-circle-question text-sm" />
              </button>
            </div>
          </div>

          {/* progress */}
          <div className="mb-5 flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
            {STEPS.map((_, i) => (
              <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: i <= step ? '100%' : '0%' }}
                />
              </div>
            ))}
          </div>

          <div key={`hero-${step}`} className={`flex items-center gap-4 px-2 ${dir === 'fwd' ? 'step-fwd' : 'step-back'}`}>
            <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
              <i className={`fas ${meta.icon} text-[28px]`} />
            </div>
            <div className="flex-1">
              <div className="mb-1 text-[11px] font-medium text-[#A6A9AC]">Step {step + 1} of {STEPS.length}</div>
              <h2 className="mb-1.5 text-xl font-semibold tracking-[0.2px] text-white" style={HEADING}>{meta.title}</h2>
              <p className="text-[13px] leading-[19px] text-[#A6A9AC]">{meta.sub}</p>
            </div>
          </div>
        </div>

        {/* rounded top corners of the content sheet, drawn under the fixed header */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-0 top-full h-4 w-4"
          style={{ background: 'radial-gradient(circle at 100% 100%, transparent 15.5px, #000 16px)' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute right-0 top-full h-4 w-4"
          style={{ background: 'radial-gradient(circle at 0 100%, transparent 15.5px, #000 16px)' }}
        />
      </div>

      {/* CONTENT SHEET */}
      <div
        ref={scrollRef}
        data-lenis-prevent
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4"
        style={{ background: 'var(--page)', color: 'var(--text)', paddingTop: 28, paddingBottom: 24, touchAction: 'pan-y' }}
      >
        <div key={`step-${step}`} className={`mx-auto max-w-xl ${dir === 'fwd' ? 'step-fwd' : 'step-back'}`}>

          {/* STEP 1 — NAME */}
          {step === 0 && (
            <>
              <Card>
                <Label required>Full name</Label>
                <TextField
                  value={formData.fullName}
                  onChange={v => set('fullName', v)}
                  placeholder="e.g. Simon Ngugi"
                  autoFocus
                  onEnter={next}
                />
              </Card>
              <Card>
                <Label>Nickname (optional)</Label>
                <TextField
                  value={formData.nickname}
                  onChange={v => set('nickname', v)}
                  placeholder="e.g. Mutha, Shiru"
                  onEnter={next}
                />
                <p className="mt-2 text-xs" style={{ color: 'var(--faint)' }}>The name most people know you by.</p>
              </Card>
            </>
          )}

          {/* STEP 2 — CONTACT */}
          {step === 1 && (
            <>
              <Card>
                <Label required>Phone (calls)</Label>
                <TextField
                  type="tel" inputMode="tel"
                  value={formData.phoneCall}
                  onChange={v => set('phoneCall', v)}
                  placeholder="07XX XXX XXX"
                  autoFocus
                />
              </Card>
              <Card>
                <Label required>WhatsApp number</Label>
                <TextField
                  type="tel" inputMode="tel"
                  value={sameAsCalls ? formData.phoneCall : formData.phoneWhatsApp}
                  onChange={v => set('phoneWhatsApp', v)}
                  placeholder="07XX XXX XXX"
                  disabled={sameAsCalls}
                />
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-sm" style={{ color: 'var(--muted)' }}>Same as calls number</span>
                  <Switch on={sameAsCalls} onToggle={toggleSameAsCalls} />
                </div>
              </Card>
              <Card>
                <Label>Email (optional)</Label>
                <TextField
                  type="email" inputMode="email"
                  value={formData.email}
                  onChange={v => set('email', v)}
                  placeholder="you@example.com"
                  onEnter={next}
                />
              </Card>
            </>
          )}

          {/* STEP 3 — LOCATION */}
          {step === 2 && (
            <>
              <SelectorRow
                label="Region"
                required
                value={refLoading ? undefined : selectedRegion?.name}
                placeholder={refLoading ? 'Loading regions…' : 'Tap to select region'}
                onClick={() => setRegionSheet(true)}
                disabled={refLoading}
              />
              <SelectorRow
                label="Village"
                required
                value={selectedVillage?.name}
                placeholder={formData.regionId ? 'Tap to select village' : 'Select a region first'}
                onClick={() => setVillageSheet(true)}
                disabled={!formData.regionId}
              />
              <p className="px-1 text-xs" style={{ color: 'var(--faint)' }}>Your village is your local COGYOK group.</p>
            </>
          )}

          {/* STEP 4 — REVIEW */}
          {step === 3 && (
            <>
              <div className="mb-3 rounded-[15px] border px-4" style={cardStyle}>
                {reviewRows.map((r, i) => (
                  <div
                    key={r.label}
                    className="flex items-center gap-3 py-3.5"
                    style={i !== reviewRows.length - 1 ? { borderBottom: '1px solid var(--border)' } : undefined}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-[1.2px]" style={{ color: 'var(--muted)' }}>{r.label}</div>
                      <div className="mt-0.5 break-words text-[15px] font-medium">{r.value}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => goTo(r.step)}
                      className="rounded-lg px-3 py-1.5 text-xs font-bold"
                      style={{ background: 'var(--alt)', color: 'var(--text)' }}
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>

              <Card>
                <Label>Anything else? (optional)</Label>
                <textarea
                  value={formData.notes}
                  onChange={e => set('notes', e.target.value)}
                  rows={3}
                  placeholder="e.g. I'm away for school but will be back in December..."
                  className="w-full resize-y rounded-[10px] border px-3.5 py-3 text-base outline-none placeholder:text-[var(--faint)] focus:border-[var(--text)]"
                  style={{ background: 'var(--card)', color: 'var(--text)', borderColor: 'var(--border)' }}
                />
              </Card>

              <p className="mt-4 text-center text-xs" style={{ color: 'var(--faint)' }}>
                <i className="fas fa-lock mr-1" /> Your data is secure and confidential.
              </p>
            </>
          )}
        </div>
      </div>

      {/* ACTION BAR (always pinned to the bottom) */}
      <div
        className="relative z-10 shrink-0 border-t px-4 pt-3"
        style={{ background: 'var(--page)', borderColor: 'var(--border)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
      >
        <div className="mx-auto flex max-w-xl gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={back}
              className="rounded-[15px] border px-5 py-4 text-[15px] font-bold tracking-wide"
              style={{ background: 'var(--card)', color: 'var(--text)', borderColor: 'var(--border)' }}
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={isLast ? submit : next}
            disabled={isSubmitting}
            className="flex flex-1 items-center justify-center gap-2 rounded-[15px] py-4 text-[15px] font-bold tracking-wide transition-opacity active:opacity-85 disabled:opacity-60"
            style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
          >
            {isSubmitting ? (
              <><i className="fas fa-spinner fa-spin" /> Registering…</>
            ) : isLast ? (
              <><i className="fas fa-user-plus" /> Register now</>
            ) : (
              <>Continue <i className="fas fa-arrow-right text-sm" /></>
            )}
          </button>
        </div>
      </div>

      {/* REGION SHEET */}
      <BottomSheet open={regionSheet} onClose={() => setRegionSheet(false)} title="Select region">
        <ListPicker
          items={regions}
          selectedId={formData.regionId}
          onSelect={pickRegion}
          onAdd={addRegion}
          addLabel="Add new region"
          emptyText="No regions found. Add the first one below."
          searchPlaceholder="Search region…"
          addPlaceholder="New region name"
        />
      </BottomSheet>

      {/* VILLAGE SHEET */}
      <BottomSheet open={villageSheet} onClose={() => setVillageSheet(false)} title="Select village">
        <ListPicker
          items={villagesForRegion}
          selectedId={formData.villageId}
          onSelect={pickVillage}
          onAdd={addVillage}
          addLabel={`Add new village${selectedRegion ? ` in ${selectedRegion.name}` : ''}`}
          emptyText={`No villages found${selectedRegion ? ` in ${selectedRegion.name}` : ''}. Add the first one below.`}
          searchPlaceholder="Search village…"
          addPlaceholder="New village name"
        />
      </BottomSheet>

      {/* FAQ SHEET */}
      <BottomSheet open={faqSheet} onClose={() => setFaqSheet(false)} title="Questions">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {faqs.map((f, i) => (
            <div key={f.q} className="mb-2.5 overflow-hidden rounded-xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
              >
                <span className="text-sm font-medium">{f.q}</span>
                <i className={`fas fa-chevron-down text-xs transition-transform duration-200 ${openFaq === i ? 'rotate-180' : ''}`} style={{ color: 'var(--muted)' }} />
              </button>
              {openFaq === i && (
                <p className="px-4 pb-4 text-[13px] leading-[19px]" style={{ color: 'var(--muted)' }}>{f.a}</p>
              )}
            </div>
          ))}
        </div>
      </BottomSheet>

      <WarningModal warning={warning} onDismiss={() => setWarning(null)} />
    </div>
  )

  if (!mounted) return null
  return createPortal(page, document.body)
}