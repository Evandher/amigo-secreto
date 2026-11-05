import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { EditEventDialog } from './dialogs/EditEventDialog'
import { InviteParticipantDialog } from './dialogs/InviteParticipantDialog'
import { RestrictionsDialog } from './dialogs/RestrictionsDialog'
import { HelpDialog } from './dialogs/HelpDialog'
export function EventDialogs() {
  const { modal } = useEventWorkspace()
  return (
    <>
      {modal === 'event' ? (
        <EditEventDialog />
      ) : modal === 'invite' ? (
        <InviteParticipantDialog />
      ) : modal === 'rules' ? (
        <RestrictionsDialog />
      ) : modal === 'help' ? (
        <HelpDialog />
      ) : null}
    </>
  )
}
