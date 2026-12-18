// app/register/success/page.tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createPortal } from 'react-dom'
import { Orbitron, Ubuntu } from 'next/font/google'
import { supabase } from '@/utils/supabase/client'

// ===== FONTS + THEME (same as the register page) =====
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

const FALLBACK_NAME = 'Team COGYOK'
const SHARE_TEXT = 'I just registered for COGYOK! Join us and be part of the family.'

export default function RegisterSuccessPage() {
  const [userName, setUserName] = useState('')
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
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

  // latest member's name
  useEffect(() => {
    const fetchLatestMember = async () => {
      try {
        if (!supabase) {
          console.error('Supabase client not available')
          setUserName(FALLBACK_NAME)
          return
        }

        const { data, error } = await supabase
          .from('members')
          .select('full_name, nickname')
          .order('registered_at', { ascending: false })
          .limit(1)

        if (error) {
          console.error('Error fetching member:', error)
          setUserName(FALLBACK_NAME)
        } else if (data && data.length > 0) {
          setUserName(data[0].nickname || data[0].full_name)
        } else {
          setUserName(FALLBACK_NAME)
        }
      } catch (err) {
        console.error('Error:', err)
        setUserName(FALLBACK_NAME)
      } finally {
        setLoading(false)
      }
    }

    fetchLatestMember()
  }, [])

  const shareUrl = () => window.location.origin + '/register'

  // Opens the phone's own share options when available, otherwise our share sheet
  const openShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Join COGYOK', text: SHARE_TEXT, url: shareUrl() })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    setShareOpen(true)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard?.writeText(`${SHARE_TEXT} ${shareUrl()}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {}
  }

  const themeVars = { ...(isDark ? DARK : LIGHT), fontFamily: 'var(--font-ubuntu), system-ui, sans-serif' } as React.CSSProperties
  const cardStyle = { background: 'var(--card)', borderColor: 'var(--card-border)', boxShadow: 'var(--shadow)' } as const

  const page = (
    <div className={`${orbitron.variable} ${ubuntu.variable} fixed inset-0 z-[100] flex flex-col bg-black`} style={themeVars}>
      <style>{`
        @keyframes sheetUp { from { transform: translateY(100%) } to { transform: none } }
        .sheet-up { animation: sheetUp .26s ease both }
        @keyframes popIn { from { opacity: 0; transform: scale(.7) } to { opacity: 1; transform: none } }
        .pop-in { animation: popIn .45s cubic-bezier(.2,1.2,.4,1) both }
        @media (prefers-reduced-motion: reduce) { .pop-in, .sheet-up { animation: none } }
      `}</style>

      {/* HEADER */}
      <header
        className="relative z-10 shrink-0 bg-black px-4 pb-10"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}
      >
        <div className="mx-auto max-w-xl">
          <div className="mb-4 flex items-center justify-between">
            <div className="w-10" />
            <h1 className="text-lg font-bold tracking-[0.4px] text-white" style={HEADING}>Member Register</h1>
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

          <div className="flex flex-col items-center text-center">
            <div className="pop-in mb-5 flex h-[88px] w-[88px] items-center justify-center rounded-full bg-white/10 text-white">
              <i className="fas fa-check text-4xl" />
            </div>
            <h2 className="mb-2 text-2xl font-semibold tracking-[0.2px] text-white" style={HEADING}>
              Registration successful
            </h2>
            {loading ? (
              <p className="max-w-sm text-[13px] leading-[19px] text-[#A6A9AC]">
                Welcome to COGYOK! You&apos;re now officially part of the team.
              </p>
            ) : (
              <p className="max-w-sm text-[13px] leading-[19px] text-[#A6A9AC]">
                Welcome <span className="font-medium text-white">{userName}</span>! You&apos;re now officially part of COGYOK. We&apos;re glad to have you on board.
              </p>
            )}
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

      {/* CONTENT */}
      <main
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4"
        style={{ background: 'var(--page)', color: 'var(--text)', paddingTop: 28, paddingBottom: 24 }}
      >
        <div className="mx-auto max-w-xl">
          {/* Invite others */}
          <button
            type="button"
            onClick={openShare}
            className="mb-3 flex w-full items-center gap-3 rounded-[15px] border p-3 text-left transition-opacity active:opacity-75"
            style={cardStyle}
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
            >
              <i className="fas fa-share-nodes text-sm" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-bold tracking-[0.2px]">Invite others</span>
              <span className="mt-0.5 block text-[11px]" style={{ color: 'var(--muted)' }}>
                Share the registration link with friends
              </span>
            </span>
            <i className="fas fa-chevron-right text-sm" style={{ color: 'var(--muted)' }} />
          </button>

          <p className="mt-6 text-center text-xs" style={{ color: 'var(--faint)' }}>
            <i className="fas fa-lock mr-1" /> Your data is secure and confidential.
          </p>
        </div>
      </main>

      {/* ACTION BAR */}
      <div
        className="relative z-10 shrink-0 border-t px-4 pt-3"
        style={{ background: 'var(--page)', borderColor: 'var(--border)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
      >
        <div className="mx-auto flex max-w-xl gap-3">
          <Link
            href="/register"
            className="flex items-center justify-center gap-2 rounded-[15px] border px-5 py-4 text-[15px] font-bold tracking-wide"
            style={{ background: 'var(--card)', color: 'var(--text)', borderColor: 'var(--border)' }}
          >
            <i className="fas fa-user-plus text-sm" /> Register another
          </Link>
          <Link
            href="/members"
            className="flex flex-1 items-center justify-center gap-2 rounded-[15px] py-4 text-[15px] font-bold tracking-wide transition-opacity active:opacity-85"
            style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
          >
            <i className="fas fa-users text-sm" /> View members
          </Link>
        </div>
      </div>

      {/* SHARE SHEET (shown when the device has no built-in share menu) */}
      {shareOpen && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShareOpen(false)} />
          <div
            className="sheet-up absolute inset-x-0 bottom-0 mx-auto max-w-xl rounded-t-3xl px-4"
            style={{ background: 'var(--page)', color: 'var(--text)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}
          >
            <div className="flex justify-center py-2.5">
              <div className="h-1 w-10 rounded-full" style={{ background: 'var(--border)' }} />
            </div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold tracking-wide" style={HEADING}>Share</h2>
              <button type="button" onClick={() => setShareOpen(false)} aria-label="Close" className="p-1" style={{ color: 'var(--muted)' }}>
                <i className="fas fa-xmark text-xl" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {[
                { label: 'WhatsApp', icon: 'fab fa-whatsapp', href: `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${shareUrl()}`)}` },
                { label: 'Telegram', icon: 'fab fa-telegram', href: `https://t.me/share/url?url=${encodeURIComponent(shareUrl())}&text=${encodeURIComponent(SHARE_TEXT)}` },
                { label: 'Facebook', icon: 'fab fa-facebook-f', href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl())}` },
                { label: 'X', icon: 'fab fa-twitter', href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(SHARE_TEXT)}&url=${encodeURIComponent(shareUrl())}` },
                { label: 'Email', icon: 'fas fa-envelope', href: `mailto:?subject=${encodeURIComponent('Join COGYOK')}&body=${encodeURIComponent(`${SHARE_TEXT} ${shareUrl()}`)}` },
                { label: 'SMS', icon: 'fas fa-comment-sms', href: `sms:?&body=${encodeURIComponent(`${SHARE_TEXT} ${shareUrl()}`)}` },
              ].map(o => (
                <a
                  key={o.label}
                  href={o.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShareOpen(false)}
                  className="flex flex-col items-center gap-2 rounded-[15px] border py-3.5 transition-opacity active:opacity-70"
                  style={cardStyle}
                >
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-full"
                    style={{ background: 'var(--btn)', color: 'var(--btn-text)' }}
                  >
                    <i className={`${o.icon} text-base`} />
                  </span>
                  <span className="text-[11px] font-medium">{o.label}</span>
                </a>
              ))}
              <button
                type="button"
                onClick={copyLink}
                className="flex flex-col items-center gap-2 rounded-[15px] border py-3.5 transition-opacity active:opacity-70"
                style={cardStyle}
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full"
                  style={{ background: 'var(--alt)', color: 'var(--text)' }}
                >
                  <i className={`fas ${copied ? 'fa-check' : 'fa-link'} text-base`} />
                </span>
                <span className="text-[11px] font-medium">{copied ? 'Copied' : 'Copy link'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  if (!mounted) return null
  return createPortal(page, document.body)
}