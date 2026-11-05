import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { Gift, Users, Heart, LockKeyhole } from 'lucide-react'
import { pages } from '../types/workspace'
const icons = [Gift, Users, Heart, LockKeyhole]
export function EventNavigation() {
  const { page, setPage, people } = useEventWorkspace()
  return (
    <nav aria-label="Navegación del evento">
      {pages.map((item, i) => {
        const Icon = icons[i]
        return (
          <button
            key={item}
            className={page === item ? 'nav-item active' : 'nav-item'}
            aria-current={page === item ? 'page' : undefined}
            onClick={() => setPage(item)}
          >
            <Icon size={17} />
            {item}
            {item === 'Participantes' && (
              <span className="nav-count">{people.length}</span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
