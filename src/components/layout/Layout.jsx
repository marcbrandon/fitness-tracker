import { Link } from 'react-router-dom'
import Header from './Header'
import Navigation from './Navigation'
import ChatButton from '@/components/chat/ChatButton'
import ChatOverlay from '@/components/chat/ChatOverlay'
import ViewportDebug from './ViewportDebug'
import { useChatContext } from '@/hooks/useChatContext'

const APP_VERSION = 'v0.10.0'

export default function Layout({ children }) {
  const { chatOpen, setChatOpen, corner, setCorner, ...chat } = useChatContext()

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <div className="min-h-screen bg-muted/40 flex flex-col">
      <Header />
      <Navigation />
      <main className="max-w-6xl mx-auto px-4 py-6 flex-1 w-full">
        {children}
      </main>
      <footer className="border-t bg-background">
        <div
          className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground"
          style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
        >
          <div className="flex items-center gap-4">
            <span>{today}</span>
            {/* Tapping the version toggles the temporary viewport readout. */}
            <button type="button" onClick={() => window.dispatchEvent(new Event('fitness-viewport-debug-toggle'))} className="hover:text-foreground transition-colors">
              {APP_VERSION}
            </button>
          </div>
          <Link to="/import" className="hover:text-foreground transition-colors">
            Import data
          </Link>
        </div>
      </footer>
      <ChatButton isOpen={chatOpen} onClick={() => setChatOpen((o) => !o)} corner={corner} onCornerChange={setCorner} />
      <ChatOverlay isOpen={chatOpen} onClose={() => setChatOpen(false)} chat={chat} corner={corner} />
      <ViewportDebug />
    </div>
  )
}
