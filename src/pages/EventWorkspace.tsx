import { AnimatePresence, motion } from 'motion/react'
import { createPortal } from 'react-dom'
import { ChevronRight, X } from 'lucide-react'
import { useDemoWorkspace } from '../hooks/useDemoWorkspace'
import {
  EventWorkspaceContext,
  useEventWorkspace,
} from '../hooks/EventWorkspaceContext'
import { EventHeader } from '../components/EventHeader'
import { EventHero } from '../components/EventHero'
import { EventNavigation } from '../components/EventNavigation'
import { EventFooter } from '../components/EventFooter'
import { EventDialogs } from '../components/EventDialogs'
import { OverviewPage } from './OverviewPage'
import { ParticipantsPage } from './ParticipantsPage'
import { WishesPage } from './WishesPage'
import { RevealPage } from './RevealPage'

export default function EventWorkspace() {
  const workspace = useDemoWorkspace()
  return (
    <EventWorkspaceContext.Provider value={workspace}>
      <WorkspaceShell />
    </EventWorkspaceContext.Provider>
  )
}
export function WorkspaceShell() {
  const { page, event, notice, setNotice, live } = useEventWorkspace()
  return (
    <div
      className={`app-shell stationery-workspace${live ? ' live-workspace' : ''}`}
    >
      <EventHeader />
      <main>
        <div className="breadcrumb">
          {live ? (
            <button className="text-button" onClick={live.back}>
              Mis eventos
            </button>
          ) : (
            'Mis eventos'
          )}{' '}
          <ChevronRight size={13} />
          <span>{event.name}</span>
        </div>
        {page === 'Resumen' ? (
          <EventHero />
        ) : (
          <div className="event-running-title">
            <span />
            {event.name}
            <span />
          </div>
        )}
        <EventNavigation />
        <AnimatePresence mode="wait">
          <motion.div
            className="workspace-page"
            key={page}
            initial={{ opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            {page === 'Resumen' && <OverviewPage />}
            {page === 'Participantes' && <ParticipantsPage />}
            {page === 'Mis deseos' && <WishesPage />}
            {page === 'Mi amigo secreto' && <RevealPage />}
          </motion.div>
        </AnimatePresence>
        <EventFooter />
      </main>
      {notice &&
        createPortal(
          <div
            className="notice workspace-notice"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <span>{notice}</span>
            <button
              className="icon-button"
              aria-label="Cerrar aviso"
              onClick={() => setNotice('')}
            >
              <X size={18} />
            </button>
          </div>,
          document.body,
        )}
      <EventDialogs />
    </div>
  )
}
