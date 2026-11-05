import EventWorkspace from './pages/EventWorkspace'
import { lazy, Suspense } from 'react'
import { captureArrival } from './services/supabase/arrival'
const PrivateApp = lazy(() => import('./pages/PrivateApp'))
const arrival = captureArrival(window.location, window.history)
export default function App() {
  const real =
    arrival.invitation ||
    arrival.callback ||
    arrival.code ||
    arrival.error ||
    arrival.mode === 'real' ||
    (import.meta.env.VITE_APP_MODE === 'live' && arrival.mode !== 'demo')
  if (real)
    return (
      <Suspense
        fallback={
          <main className="access-page">
            <section className="card" role="status">
              Preparando el acceso privado…
            </section>
          </main>
        }
      >
        <PrivateApp arrival={arrival} />
      </Suspense>
    )
  return <EventWorkspace />
}
