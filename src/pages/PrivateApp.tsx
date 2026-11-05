import { AccessApp } from './AccessApp'
import { createSupabaseBrowserClient } from '../services/supabase/client'
import type { captureArrival } from '../services/supabase/arrival'
export default function PrivateApp({
  arrival,
}: {
  arrival: ReturnType<typeof captureArrival>
}) {
  try {
    return (
      <AccessApp client={createSupabaseBrowserClient()} arrival={arrival} />
    )
  } catch {
    return (
      <main className="access-page">
        <section className="card" role="alert">
          <h2>El acceso privado no está disponible</h2>
          <p>Intenta más tarde o consulta al organizador.</p>
          <a className="primary" href="/?modo=demo">
            Explorar la demo
          </a>
        </section>
      </main>
    )
  }
}
