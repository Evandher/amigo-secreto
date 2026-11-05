import { useState } from 'react'
import type { Page, Wish, Participant } from '../types/workspace'
import { useCountdown } from './useCountdown'
export type WorkspaceSeed = {
  event: { name: string; date: string; budget: number }
  people: Participant[]
  wishes: Wish[]
}
export function useWorkspaceState(seed: WorkspaceSeed) {
  const [page, setPage] = useState<Page>('Resumen')
  const [event, setEvent] = useState(seed.event)
  const [people, setPeople] = useState(seed.people)
  const [modal, setModal] = useState<
    'event' | 'invite' | 'rules' | 'help' | null
  >(null)
  const [notice, setNotice] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [wishes, setWishes] = useState<Wish[]>(seed.wishes)
  const [restrictions, setRestrictions] = useState<string[]>([])
  const days = useCountdown(event.date)
  const count = people.filter((p) => p.confirmed).length
  function flash(message: string) {
    setNotice(message)
  }

  return {
    page,
    setPage,
    event,
    setEvent,
    people,
    setPeople,
    modal,
    setModal,
    notice,
    setNotice,
    revealed,
    setRevealed,
    confirmed,
    setConfirmed,
    wishes,
    setWishes,
    restrictions,
    setRestrictions,
    days,
    count,
    flash,
  }
}
