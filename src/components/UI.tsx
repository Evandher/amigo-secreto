import type { ReactNode } from 'react'
import { X, Mail, Star } from 'lucide-react'
import { useEffect, useRef } from 'react'
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-icon">
        <Mail size={26} strokeWidth={1.2} />
        <Star className="brand-star" size={9} fill="currentColor" />
      </span>
      <span>
        amigo<span className="brand-light"> secreto</span>
        <small>REGALA CON EL CORAZÓN</small>
      </span>
    </span>
  )
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="modal-heading">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
