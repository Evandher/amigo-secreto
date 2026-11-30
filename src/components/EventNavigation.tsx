import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { House, Gift, Users, Heart } from 'lucide-react'
import { pages } from '../types/workspace'
const icons = [House, Users, Heart, Gift]
const labels = ['Inicio', 'Familia', 'Deseos', 'Mi regalo']
export function EventNavigation() {
  const { page, setPage, people, live } = useEventWorkspace()
  return (
    <nav className="event-navigation" aria-label="Navegación del evento">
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
            <span>{labels[i]}</span>
            {item === 'Participantes' && (
              <span className="nav-count">{live?.total ?? people.length}</span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
