import { useEventWorkspace } from '../../hooks/EventWorkspaceContext'
import { Modal } from '../UI'
import { Copy, ShieldCheck } from 'lucide-react'
export function HelpDialog() {
  const { setModal, flash, live } = useEventWorkspace()
  if (live)
    return (
      <Modal
        title="Una tradición, sin complicaciones"
        close={() => setModal(null)}
      >
        <p>
          Comparte cada invitación solo con la persona indicada. Los enlaces
          vencen a los 7 días y se usan una vez.
        </p>
        <p>
          Si pierdes tu acceso, pide al organizador un enlace nuevo. Tus deseos
          se guardan con el botón «Guardar mis deseos».
        </p>
        <p>Cuando termines en un equipo compartido, usa «Cerrar sesión».</p>
        <button className="primary" onClick={() => setModal(null)}>
          Entendido
        </button>
      </Modal>
    )
  return (
    <Modal
      title="Una tradición, sin complicaciones"
      close={() => setModal(null)}
    >
      <p>
        Esta es la Fase 1 de Amigo Secreto: una demo navegable para revisar la
        experiencia visual.
      </p>
      <ol className="help-list">
        <li>Personaliza la fecha y el presupuesto del evento.</li>
        <li>Explora participantes y confirma los pendientes de prueba.</li>
        <li>Agrega hasta tres deseos y prueba la revelación.</li>
      </ol>
      <p>
        <ShieldCheck size={17} /> No hay cuentas, invitaciones reales ni
        asignaciones guardadas.
      </p>
      <button
        className="primary"
        onClick={() => {
          setModal(null)
          flash(
            'Demo local: comparte la dirección solo si el servidor está disponible en tu equipo.',
          )
        }}
      >
        <Copy size={16} /> Entendido
      </button>
    </Modal>
  )
}
