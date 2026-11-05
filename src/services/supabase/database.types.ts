// Contrato de LECTURA mantenido a mano para la frontera del navegador.
// No es una exportación autogenerada de toda la BD ni incluye el esquema private.
// Insert/Update bloqueados también en TypeScript; PostgreSQL revoca los grants de DML.
export type EventRow = {
  id: string
  organizer_id: string
  name: string
  delivery_date: string
  budget: number
  currency: string
  time_zone: string
  status: 'draft' | 'published'
  published_at: string | null
  created_at: string
  updated_at: string
}
export type Database = {
  public: {
    Tables: {
      events: { Row: EventRow; Insert: never; Update: never; Relationships: [] }
    }
    Views: { [key: string]: never }
    Functions: { [key: string]: never }
  }
}
