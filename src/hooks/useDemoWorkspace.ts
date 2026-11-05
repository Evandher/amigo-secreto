import { initialEvent, participants } from '../demo/data'
import { useWorkspaceState } from './useWorkspaceState'
export function useDemoWorkspace() {
  return useWorkspaceState({
    event: initialEvent,
    people: participants,
    wishes: [
      { description: 'Un libro para perderme entre historias', url: '' },
    ],
  })
}
