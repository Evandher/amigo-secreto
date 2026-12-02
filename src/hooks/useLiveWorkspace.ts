import { useCallback, useEffect, useState } from 'react'
import { useWorkspaceState } from './useWorkspaceState'
import { accessRequest } from '../services/supabase/access'
import type {
  BrowserClient,
  WorkspaceSnapshot,
  DrawPreview,
  Recipient,
} from '../services/supabase/access'
export function useLiveWorkspace(client: BrowserClient, eventId: string) {
  const state = useWorkspaceState({
    event: {
      name: '',
      date: new Date().toISOString().slice(0, 10),
      budget: 35,
    },
    people: [],
    wishes: [],
  })
  const { setEvent, setPeople, setWishes, setRestrictions, setNotice } = state
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null)
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [invitation, setInvitation] = useState<{
    name: string
    url: string
    emailStatus?: { accepted: boolean }
  } | null>(null)
  const refresh = useCallback(async () => {
    const { data } = await accessRequest<WorkspaceSnapshot>(
      client,
      'workspace',
      { event_id: eventId },
    )
    setSnapshot(data)
    setEvent({
      name: data.event.name,
      date: data.event.delivery_date,
      budget: Number(data.event.budget),
    })
    setPeople(
      data.people.map((p) => ({
        id: p.id,
        name: p.name,
        confirmed: p.status === 'confirmed',
        initials: p.name
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join('')
          .toUpperCase(),
        color: 'sage',
      })),
    )
    setWishes(
      data.wishes.map((w) => ({
        description: w.description,
        url: w.url ?? '',
      })),
    )
    setRestrictions(
      data.restrictions.map(
        (r) =>
          `${data.people.find((p) => p.id === r.participant_low)?.name ?? 'Participante'} ↔ ${data.people.find((p) => p.id === r.participant_high)?.name ?? 'Participante'}`,
      ),
    )
  }, [client, eventId, setEvent, setPeople, setWishes, setRestrictions])
  useEffect(() => {
    let active = true
    setLoading(true)
    refresh()
      .catch((e) => {
        if (active) setError(e.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refresh])
  async function run(action: string, data: Record<string, unknown> = {}) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      const result = await accessRequest<{ name?: string }>(client, action, {
        event_id: eventId,
        ...data,
      })
      if (result.token) {
        const link = new URL('/invitacion', window.location.origin)
        link.hash = result.token
        setInvitation({
          name: result.data.name ?? 'Participante',
          url: link.toString(),
          emailStatus: result.email,
        })
      }
      await refresh()
      setNotice(
        result.email && !result.token
          ? result.email.accepted
            ? 'Correo de configuración enviado al servicio de correo.'
            : 'La vinculación está preparada, pero no pudimos confirmar el envío. Revisa el correo y vuelve a intentar.'
          : action === 'draw_execute'
            ? 'Sorteo publicado. Cada participante puede abrir su regalo privado.'
            : action === 'save_wishes'
              ? 'Tus deseos se guardaron correctamente.'
              : 'Cambios guardados.',
      )
      return true
    } catch (e) {
      setNotice(
        e instanceof Error ? e.message : 'No pudimos guardar los cambios.',
      )
      return false
    } finally {
      setBusy(false)
    }
  }
  return {
    state,
    snapshot,
    loading,
    busy,
    error,
    invitation,
    setInvitation,
    refresh,
    run,
    prepareDraw: async () =>
      (
        await accessRequest<DrawPreview>(client, 'draw_preview', {
          event_id: eventId,
        })
      ).data,
    getResult: async () =>
      (
        await accessRequest<{ recipient: Recipient | null }>(
          client,
          'my_result',
          { event_id: eventId },
        )
      ).data.recipient,
  }
}
