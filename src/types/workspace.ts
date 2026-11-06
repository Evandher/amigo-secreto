export type Page =
  'Resumen' | 'Participantes' | 'Mis deseos' | 'Mi amigo secreto'
export type Wish = { description: string; url: string }
export type Participant = {
  id: string
  name: string
  initials: string
  confirmed: boolean
  color: string
}
export type LiveControls = {
  published: boolean
  prepareDraw: () => Promise<import('../services/supabase/access').DrawPreview>
  getResult: () => Promise<
    import('../services/supabase/access').Recipient | null
  >
  role: 'organizer' | 'participant'
  ownParticipantId: string | null
  total: number
  busy: boolean
  restrictionIds: string[]
  invitation: { name: string; url: string } | null
  closeInvitation: () => void
  back: () => void
  logout: () => void
  run: (action: string, data?: Record<string, unknown>) => Promise<boolean>
}
export const pages: Page[] = [
  'Resumen',
  'Participantes',
  'Mis deseos',
  'Mi amigo secreto',
]
