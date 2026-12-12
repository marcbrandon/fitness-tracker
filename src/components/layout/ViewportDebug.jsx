import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// TEMPORARY: live viewport numbers for diagnosing the iOS bug where the chat
// FAB scrolls with the page and the sheet stops lining up with the keyboard.
// Toggled by tapping the version number in the footer. Remove once fixed.

const VIEWPORT_DEBUG_KEY = 'fitness-viewport-debug'
// Fired by the footer's version button.
const VIEWPORT_DEBUG_EVENT = 'fitness-viewport-debug-toggle'

const round = (n) => (typeof n === 'number' ? Math.round(n * 10) / 10 : n)
const rect = (el) => {
  if (!el) return 'none'
  const r = el.getBoundingClientRect()
  return `top ${round(r.top)} bottom ${round(r.bottom)} h ${round(r.height)}`
}

function readViewport() {
  const vv = window.visualViewport
  const root = document.documentElement
  const active = document.activeElement
  return {
    inner: `${window.innerWidth} × ${window.innerHeight}`,
    'vv size': vv ? `${round(vv.width)} × ${round(vv.height)}` : 'n/a',
    'vv offset': vv ? `top ${round(vv.offsetTop)} left ${round(vv.offsetLeft)}` : 'n/a',
    'vv page': vv ? `top ${round(vv.pageTop)} left ${round(vv.pageLeft)}` : 'n/a',
    'vv scale': vv ? round(vv.scale) : 'n/a',
    scrollY: round(window.scrollY),
    'doc height': `${root.scrollHeight} (client ${root.clientHeight})`,
    'html overflow': root.style.overflow || '(unset)',
    'body scrollTop': document.body.scrollTop,
    typing: 'chatTyping' in root.dataset ? 'yes' : 'no',
    focus: active && active !== document.body ? active.tagName.toLowerCase() : 'none',
    fab: rect(document.querySelector('[data-chat-fab]')),
    sheet: rect(document.querySelector('[data-chat-sheet]')),
    standalone: window.navigator.standalone ? 'yes' : 'no',
  }
}

function readEnabled() {
  try {
    return localStorage.getItem(VIEWPORT_DEBUG_KEY) === '1'
  } catch {
    return false
  }
}

export default function ViewportDebug() {
  const [enabled, setEnabled] = useState(readEnabled)
  const [data, setData] = useState(null)

  useEffect(() => {
    const onToggle = () => {
      setEnabled((on) => {
        try {
          if (on) localStorage.removeItem(VIEWPORT_DEBUG_KEY)
          else localStorage.setItem(VIEWPORT_DEBUG_KEY, '1')
        } catch {
          // storage unavailable: still toggles for this page load
        }
        return !on
      })
    }
    window.addEventListener(VIEWPORT_DEBUG_EVENT, onToggle)
    return () => window.removeEventListener(VIEWPORT_DEBUG_EVENT, onToggle)
  }, [])

  useEffect(() => {
    if (!enabled) return
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setData(readViewport()))
    }
    update()
    // Events catch changes as they happen; the interval catches anything
    // iOS changes without firing an event.
    const vv = window.visualViewport
    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
    const interval = setInterval(update, 500)
    return () => {
      cancelAnimationFrame(frame)
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', update)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', update)
      clearInterval(interval)
    }
  }, [enabled])

  if (!enabled || !data) return null

  // Rendered into <body>, outside #root, so it stays visible while the chat
  // hides the page during typing.
  return createPortal(
    <div
      data-viewport-debug
      className="fixed left-2 z-[60] pointer-events-none rounded-md bg-black/80 text-white px-2 py-1.5 font-mono leading-tight"
      style={{ top: 'calc(0.5rem + env(safe-area-inset-top))', fontSize: '10px' }}
    >
      {Object.entries(data).map(([key, value]) => (
        <div key={key}>
          <span className="text-white/60">{key}:</span> {value}
        </div>
      ))}
    </div>,
    document.body
  )
}
