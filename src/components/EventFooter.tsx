import { Brand } from './UI'
import { Leaf } from 'lucide-react'
export function EventFooter() {
  return (
    <footer>
      <Brand />
      <span>Hecho para compartir, pensado para guardar secretos.</span>
      <span className="footer-leaf">
        <Leaf size={16} /> © {new Date().getFullYear()} Evandev
      </span>
    </footer>
  )
}
