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

// Event log, recorded from page load whether or not the readout is showing,
// so turning it on after the bug appears still shows what led up to it.
const MAX_LOG = 40
const SHOWN_LOG = 14
const eventLog = []
const stamp = () => new Date().toTimeString().slice(0, 8)
const logEvent = (text) => {
  const vv = window.visualViewport
  const vvh = vv ? round(vv.height) : 'n/a'
  eventLog.push(`${stamp()} ${text} [vv ${vvh} in ${window.innerHeight}]`)
  if (eventLog.length > MAX_LOG) eventLog.shift()
}

function startEventLog() {
  if (typeof window === 'undefined' || window.__viewportLogStarted) return
  window.__viewportLogStarted = true
  const vv = window.visualViewport
  const root = document.documentElement
  let lastVvHeight = vv?.height
  let lastInner = window.innerHeight
  let wasValid = !vv || vv.height > 0
  logEvent('page load')

  vv?.addEventListener('resize', () => {
    const valid = vv.height > 0
    if (valid !== wasValid) logEvent(valid ? 'vv valid again' : '!!! vv INVALID')
    else if (Math.abs(vv.height - lastVvHeight) >= 1) logEvent(`vv resize ${round(lastVvHeight)} -> ${round(vv.height)}`)
    wasValid = valid
    lastVvHeight = vv.height
  })
  window.addEventListener('resize', () => {
    if (window.innerHeight !== lastInner) logEvent(`window resize ${lastInner} -> ${window.innerHeight}`)
    lastInner = window.innerHeight
  })
  const fieldTag = (e) => {
    const tag = e.target?.tagName
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ? tag.toLowerCase() : null
  }
  document.addEventListener('focusin', (e) => { const t = fieldTag(e); if (t) logEvent(`focus ${t}`) })
  document.addEventListener('focusout', (e) => { const t = fieldTag(e); if (t) logEvent(`blur ${t}`) })
  document.addEventListener('visibilitychange', () => logEvent(`app ${document.visibilityState}`))
  window.addEventListener('pageshow', (e) => { if (e.persisted) logEvent('page restored') })
  window.addEventListener('orientationchange', () => logEvent('orientation change'))

  // Chat state: the sheet locks root scrolling while open on mobile and sets
  // data-chat-typing while the message box has focus.
  let lastOverflow = root.style.overflow
  let lastTyping = 'chatTyping' in root.dataset
  new MutationObserver(() => {
    if (root.style.overflow !== lastOverflow) {
      logEvent(root.style.overflow === 'hidden' ? 'chat open (scroll locked)' : 'chat closed (scroll unlocked)')
      lastOverflow = root.style.overflow
    }
    const typing = 'chatTyping' in root.dataset
    if (typing !== lastTyping) {
      logEvent(typing ? 'typing on' : 'typing off')
      lastTyping = typing
    }
  }).observe(root, { attributes: true, attributeFilter: ['style', 'data-chat-typing'] })
}
startEventLog()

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
      <div className="mt-1 pt-1 border-t border-white/30 text-white/60">recent events:</div>
      {eventLog.slice(-SHOWN_LOG).map((line, i) => (
        <div key={i} className={line.includes('INVALID') ? 'text-red-400' : undefined}>{line}</div>
      ))}
    </div>,
    document.body
  )
}
