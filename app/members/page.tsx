// app/members/page.tsx
'use client'

import { useState, useRef, useEffect, useMemo, useCallback, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createPortal } from 'react-dom'
import { Orbitron, Ubuntu } from 'next/font/google'
import { supabase } from '@/utils/supabase/client'

// ===== FONTS + THEME (same as the register pages) =====
const orbitron = Orbitron({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-orbitron' })
const ubuntu = Ubuntu({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-ubuntu' })
const HEADING = { fontFamily: 'var(--font-orbitron), monospace' } as const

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
  '--shadow': '0 2px 8px rgba(0,0,0,0.4)',
} as const

// ===== TYPES / HELPERS =====
type Member = {
  id: number | string
  full_name: string
  nickname: string | null
  phone_call: string | null
  phone_whatsapp: string | null
  email: string | null
  region_id: number | null
  village_id: number | null
  registered_at: string | null
}
type Region = { id: number; name: string }
type Village = { id: number; region_id: number; name: string }

const cardStyle = { background: 'var(--card)', borderColor: 'var(--card-border)', boxShadow: 'var(--shadow)' } as const

const initials = (name: string) =>
  name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?'

// 07XX XXX XXX -> 2547XXXXXXXX for wa.me links
const waNumber = (raw: string) => {
  const d = raw.replace(/\D/g, '')
  if (d.startsWith('254')) return d
  if (d.startsWith('0')) return '254' + d.slice(1)
  return d
}

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

// Slide-up sheet with drag-to-dismiss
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
          className="flex cursor-grab touch-none justify-center py-2.5"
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
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  )
}

function FilterOption({
  label, count, selected, onClick,
}: {
  label: string
  count?: number
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-2 flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-opacity active:opacity-70"
      style={{
        background: selected ? 'var(--btn)' : 'var(--card)',
        color: selected ? 'var(--btn-text)' : 'var(--text)',
        borderColor: selected ? 'var(--btn)' : 'var(--border)',
      }}
    >
      <span className="text-[15px] font-medium">{label}</span>
      <span className="flex items-center gap-3 text-xs" style={{ opacity: 0.7 }}>
        {count !== undefined && <span>{count}</span>}
        {selected && <i className="fas fa-check text-sm" />}
      </span>
    </button>
  )
}

// ===== PAGE =====
export default function MembersPage() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  // theme
  const [themeMode, setThemeMode] = useState<ThemeMode>('system')
  const [systemDark, setSystemDark] = useState(true)
  const isDark = themeMode === 'system' ? systemDark : themeMode === 'dark'

  useEffect(() => {
    setMounted(true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    try {
      const v = localStorage.getItem(THEME_KEY)
      if (v === 'light' || v === 'dark' || v === 'system') setThemeMode(v)
    } catch {}
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    setSystemDark(mq.matches)
    const h = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', h)
    return () => {
      document.body.style.overflow = prev
      mq.removeEventListener('change', h)
    }
  }, [])

  const toggleTheme = () => {
    const next: ThemeMode = isDark ? 'light' : 'dark'
    setThemeMode(next)
    try { localStorage.setItem(THEME_KEY, next) } catch {}
  }

  // data
  const [members, setMembers] = useState<Member[]>([])
  const [regions, setRegions] = useState<Region[]>([])
  const [villages, setVillages] = useState<Village[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    if (!supabase) {
      setLoadError('Please refresh the page and try again.')
      setLoading(false)
      return
    }
    try {
      const [m, r, v] = await Promise.all([
        supabase
          .from('members')
          .select('id, full_name, nickname, phone_call, phone_whatsapp, email, region_id, village_id, registered_at')
          .order('full_name'),
        supabase.from('regions').select('id, name').order('name'),
        supabase.from('villages').select('id, region_id, name').order('name'),
      ])
      if (m.error) {
        console.error('members load error', m.error)
        setLoadError(m.error.code === '42501' ? 'Permission denied. Please contact the administrator.' : 'Could not load members. Please try again.')
      } else {
        setMembers((m.data ?? []) as Member[])
      }
      if (r.error) console.error('regions load error', r.error)
      if (v.error) console.error('villages load error', v.error)
      setRegions(r.data ?? [])
      setVillages(v.data ?? [])
    } catch (err) {
      console.error('Error:', err)
      setLoadError('Could not load members. Please try again.')
    }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // filters
  const [query, setQuery] = useState('')
  const [regionId, setRegionId] = useState<number | null>(null)
  const [villageId, setVillageId] = useState<number | null>(null)
  const [regionSheet, setRegionSheet] = useState(false)
  const [villageSheet, setVillageSheet] = useState(false)
  const [expandedId, setExpandedId] = useState<number | string | null>(null)

  const regionName = (id: number | null) => regions.find(r => r.id === id)?.name
  const villageName = (id: number | null) => villages.find(v => v.id === id)?.name
  const villagesForRegion = useMemo(
    () => (regionId ? villages.filter(v => v.region_id === regionId) : []),
    [villages, regionId]
  )

  const regionCounts = useMemo(() => {
    const c = new Map<number, number>()
    members.forEach(m => m.region_id && c.set(m.region_id, (c.get(m.region_id) ?? 0) + 1))
    return c
  }, [members])
  const villageCounts = useMemo(() => {
    const c = new Map<number, number>()
    members.forEach(m => m.village_id && c.set(m.village_id, (c.get(m.village_id) ?? 0) + 1))
    return c
  }, [members])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const qDigits = q.replace(/\D/g, '')
    return members.filter(m => {
      if (regionId && m.region_id !== regionId) return false
      if (villageId && m.village_id !== villageId) return false
      if (!q) return true
      return (
        m.full_name.toLowerCase().includes(q) ||
        (m.nickname ?? '').toLowerCase().includes(q) ||
        (qDigits.length > 0 &&
          ((m.phone_call ?? '').replace(/\D/g, '').includes(qDigits) ||
            (m.phone_whatsapp ?? '').replace(/\D/g, '').includes(qDigits)))
      )
    })
  }, [members, query, regionId, villageId])

  const hasFilters = !!(query.trim() || regionId || villageId)
  const clearFilters = () => { setQuery(''); setRegionId(null); setVillageId(null) }

  const pickRegion = (id: number | null) => {
    setRegionId(id)
    setVillageId(null)
    setRegionSheet(false)
  }
  const pickVillage = (id: number | null) => {
    setVillageId(id)
    setVillageSheet(false)
  }

  const themeVars = { ...(isDark ? DARK : LIGHT), fontFamily: 'var(--font-ubuntu), system-ui, sans-serif' } as React.CSSProperties

  const page = (
    <div className={`${orbitron.variable} ${ubuntu.variable} fixed inset-0 z-[100] flex flex-col bg-black`} style={themeVars}>
      {/* HEADER */}
      <header
        className="relative z-10 shrink-0 bg-black px-4 pb-6"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}
      >
        <div className="mx-auto max-w-xl">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Back"
              className="flex h-10 w-10 items-center justify-start text-white"
            >
              <i className="fas fa-chevron-left text-xl" />
            </button>
            <h1 className="text-lg font-bold tracking-[0.4px] text-white" style={HEADING}>Members</h1>
            <div className="flex w-10 justify-end">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Switch theme"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
              >
                <i className={`fas ${isDark ? 'fa-sun' : 'fa-moon'} text-sm`} />
              </button>
            </div>
          </div>

          <div className="mb-4 flex items-center gap-4 px-2">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
              <i className="fas fa-users text-xl" />
            </div>
            <div>
              <div className="text-2xl font-semibold leading-none text-white" style={HEADING}>
                {loading ? '…' : filtered.length}
              </div>
              <div className="mt-1.5 text-[13px] text-[#A6A9AC]">
                {filtered.length === 1 ? 'member' : 'members'}
                {!loading && hasFilters ? ` of ${members.length}` : ' registered'}
              </div>
            </div>
          </div>

          {/* search */}
          <div className="mb-3 flex items-center gap-3 rounded-[15px] bg-white/10 px-4 py-3">
            <i className="fas fa-magnifying-glass text-sm text-[#A6A9AC]" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search name, nickname or phone…"
              className="flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-[#A6A9AC]"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-[#A6A9AC]">
                <i className="fas fa-xmark" />
              </button>
            )}
          </div>

          {/* filters */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setRegionSheet(true)}
              className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors"
              style={regionId ? { background: '#fff', color: '#000' } : { background: 'rgba(255,255,255,0.1)', color: '#fff' }}
            >
              <span className="truncate">{regionName(regionId) ?? 'All regions'}</span>
              <i className="fas fa-chevron-down text-xs opacity-70" />
            </button>
            <button
              type="button"
              onClick={() => regionId && setVillageSheet(true)}
              disabled={!regionId}
              className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors disabled:opacity-40"
              style={villageId ? { background: '#fff', color: '#000' } : { background: 'rgba(255,255,255,0.1)', color: '#fff' }}
            >
              <span className="truncate">{villageName(villageId) ?? 'All villages'}</span>
              <i className="fas fa-chevron-down text-xs opacity-70" />
            </button>
          </div>
        </div>

        {/* rounded top corners of the content sheet */}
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
      </header>

      {/* LIST */}
      <main
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4"
        style={{ background: 'var(--page)', color: 'var(--text)', paddingTop: 28, paddingBottom: 24 }}
      >
        <div className="mx-auto max-w-xl">
          {loading && (
            <>
              {[0, 1, 2, 3, 4].map(i => (
                <div key={i} className="mb-3 flex animate-pulse items-center gap-3 rounded-[15px] border p-3.5" style={cardStyle}>
                  <div className="h-11 w-11 rounded-full" style={{ background: 'var(--alt)' }} />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/3 rounded" style={{ background: 'var(--alt)' }} />
                    <div className="h-3 w-1/3 rounded" style={{ background: 'var(--alt)' }} />
                  </div>
                </div>
              ))}
            </>
          )}

          {!loading && loadError && (
            <div className="flex flex-col items-center py-14 text-center">
              <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-full border" style={{ background: 'var(--alt)', borderColor: 'var(--border)' }}>
                <i className="fas fa-circle-exclamation text-2xl" />
              </div>
              <h3 className="mb-1.5 text-[15px] font-semibold" style={HEADING}>Could not load members</h3>
              <p className="mb-5 max-w-xs text-xs" style={{ color: 'var(--muted)' }}>{loadError}</p>
              <button
                type="button"
                onClick={load}
                className="rounded-[14px] px-6 py-3 text-sm font-bold"
                style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !loadError && filtered.length === 0 && (
            <div className="flex flex-col items-center py-14 text-center">
              <div className="mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-full border" style={{ background: 'var(--alt)', borderColor: 'var(--border)' }}>
                <i className="fas fa-user-slash text-2xl" />
              </div>
              <h3 className="mb-1.5 text-[15px] font-semibold" style={HEADING}>
                {hasFilters ? 'No members found' : 'No members yet'}
              </h3>
              <p className="mb-5 max-w-xs text-xs" style={{ color: 'var(--muted)' }}>
                {hasFilters ? 'Nothing matches your search or filters.' : 'Registered members will show up here.'}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-[14px] px-6 py-3 text-sm font-bold"
                  style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {!loading && !loadError && filtered.map(m => {
            const open = expandedId === m.id
            const place = [villageName(m.village_id), regionName(m.region_id)].filter(Boolean).join(', ')
            return (
              <div
                key={m.id}
                className="mb-3 overflow-hidden rounded-[15px] border"
                style={cardStyle}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={open}
                  onClick={() => setExpandedId(open ? null : m.id)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setExpandedId(open ? null : m.id) } }}
                  className="flex cursor-pointer items-center gap-3 p-3.5 transition-opacity active:opacity-75"
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold tracking-wide"
                    style={{ ...HEADING, background: 'var(--btn)', color: 'var(--btn-text)' }}
                  >
                    {initials(m.full_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {m.full_name}
                      {m.nickname && <span className="font-normal" style={{ color: 'var(--muted)' }}> · {m.nickname}</span>}
                    </div>
                    <div className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                      {place || 'No location'}
                    </div>
                  </div>
                  <i
                    className={`fas fa-chevron-down text-xs transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                    style={{ color: 'var(--muted)' }}
                  />
                </div>

                {open && (
                  <div className="border-t px-3.5 pb-3.5 pt-3" style={{ borderColor: 'var(--border)' }}>
                    <dl className="mb-3 space-y-2.5 text-[13px]">
                      {m.phone_call && (
                        <div className="flex justify-between gap-3">
                          <dt style={{ color: 'var(--muted)' }}>Calls</dt>
                          <dd className="font-medium">{m.phone_call}</dd>
                        </div>
                      )}
                      {m.phone_whatsapp && (
                        <div className="flex justify-between gap-3">
                          <dt style={{ color: 'var(--muted)' }}>WhatsApp</dt>
                          <dd className="font-medium">{m.phone_whatsapp}</dd>
                        </div>
                      )}
                      {m.email && (
                        <div className="flex justify-between gap-3">
                          <dt style={{ color: 'var(--muted)' }}>Email</dt>
                          <dd className="break-all text-right font-medium">{m.email}</dd>
                        </div>
                      )}
                      {m.registered_at && (
                        <div className="flex justify-between gap-3">
                          <dt style={{ color: 'var(--muted)' }}>Registered</dt>
                          <dd className="font-medium">{formatDate(m.registered_at)}</dd>
                        </div>
                      )}
                    </dl>

                    <div className="flex gap-2">
                      {m.phone_call && (
                        <a
                          href={`tel:${m.phone_call.replace(/\s/g, '')}`}
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold"
                          style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
                        >
                          <i className="fas fa-phone text-xs" /> Call
                        </a>
                      )}
                      {m.phone_whatsapp && (
                        <a
                          href={`https://wa.me/${waNumber(m.phone_whatsapp)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold"
                          style={{ background: 'var(--alt)', color: 'var(--text)' }}
                        >
                          <i className="fab fa-whatsapp text-sm" /> WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </main>

      {/* ACTION BAR */}
      <div
        className="relative z-10 shrink-0 border-t px-4 pt-3"
        style={{ background: 'var(--page)', borderColor: 'var(--border)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
      >
        <div className="mx-auto max-w-xl">
          <Link
            href="/register"
            className="flex items-center justify-center gap-2 rounded-[15px] py-4 text-[15px] font-bold tracking-wide transition-opacity active:opacity-85"
            style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
          >
            <i className="fas fa-user-plus text-sm" /> Register new member
          </Link>
        </div>
      </div>

      {/* REGION FILTER */}
      <BottomSheet open={regionSheet} onClose={() => setRegionSheet(false)} title="Filter by region">
        <FilterOption label="All regions" count={members.length} selected={!regionId} onClick={() => pickRegion(null)} />
        {regions.map(r => (
          <FilterOption
            key={r.id}
            label={r.name}
            count={regionCounts.get(r.id) ?? 0}
            selected={regionId === r.id}
            onClick={() => pickRegion(r.id)}
          />
        ))}
      </BottomSheet>

      {/* VILLAGE FILTER */}
      <BottomSheet open={villageSheet} onClose={() => setVillageSheet(false)} title="Filter by village">
        <FilterOption
          label={`All villages in ${regionName(regionId) ?? 'region'}`}
          count={regionId ? regionCounts.get(regionId) ?? 0 : 0}
          selected={!villageId}
          onClick={() => pickVillage(null)}
        />
        {villagesForRegion.map(v => (
          <FilterOption
            key={v.id}
            label={v.name}
            count={villageCounts.get(v.id) ?? 0}
            selected={villageId === v.id}
            onClick={() => pickVillage(v.id)}
          />
        ))}
        {villagesForRegion.length === 0 && (
          <p className="py-8 text-center text-sm" style={{ color: 'var(--muted)' }}>No villages in this region yet.</p>
        )}
      </BottomSheet>
    </div>
  )

  if (!mounted) return null
  return createPortal(page, document.body)
}