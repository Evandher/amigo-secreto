import { createContext, useContext } from 'react'
import type { useWorkspaceState } from './useWorkspaceState'
import type { LiveControls } from '../types/workspace'
export type WorkspaceValue = ReturnType<typeof useWorkspaceState> & {
  live?: LiveControls
}
export const EventWorkspaceContext = createContext<WorkspaceValue | null>(null)
export function useEventWorkspace() {
  const value = useContext(EventWorkspaceContext)
  if (!value) throw new Error('El espacio del evento requiere su proveedor.')
  return value
}
