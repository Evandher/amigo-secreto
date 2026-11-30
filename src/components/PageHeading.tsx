import type { ReactNode } from 'react'
import { PineSprig } from './PineSprig'

export function PageHeading({
  title,
  description,
  children,
  eyebrow,
  level = 2,
}: {
  title: string
  description: ReactNode
  children?: ReactNode
  eyebrow?: string
  level?: 1 | 2
}) {
  const Heading = level === 1 ? 'h1' : 'h2'
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <span className="overline">{eyebrow}</span>}
        <Heading>{title}</Heading>
        <p>{description}</p>
      </div>
      {eyebrow && <PineSprig className="heading-sprig" />}
      {children}
    </div>
  )
}
