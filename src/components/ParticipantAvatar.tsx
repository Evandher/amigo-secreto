import type { Participant } from '../types/workspace'

export function ParticipantAvatar({
  participant,
  title,
}: {
  participant: Participant
  title?: string
}) {
  const tone =
    Array.from(participant.id).reduce(
      (total, char) => total + char.charCodeAt(0),
      0,
    ) % 5
  return (
    <span
      className={`avatar ${participant.color} avatar-tone-${tone}`}
      title={title}
    >
      {participant.initials}
    </span>
  )
}
