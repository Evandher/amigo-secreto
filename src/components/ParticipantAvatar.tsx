import type { Participant } from '../types/workspace'

export function ParticipantAvatar({
  participant,
  title,
}: {
  participant: Participant
  title?: string
}) {
  return (
    <span className={`avatar ${participant.color}`} title={title}>
      {participant.initials}
    </span>
  )
}
