export type Participant = { id: number; name: string; initials: string; confirmed: boolean; color: string }
export const participants: Participant[] = [
  { id: 1, name: 'Isabel Martínez', initials: 'IM', confirmed: true, color: 'rose' },
  { id: 2, name: 'Carlos Martínez', initials: 'CM', confirmed: true, color: 'sage' },
  { id: 3, name: 'Lucía Martínez', initials: 'LM', confirmed: true, color: 'gold' },
  { id: 4, name: 'Andrés García', initials: 'AG', confirmed: true, color: 'blue' },
  { id: 5, name: 'Elena García', initials: 'EG', confirmed: true, color: 'rose' },
  { id: 6, name: 'Miguel Martínez', initials: 'MM', confirmed: true, color: 'sage' },
  { id: 7, name: 'Sofía García', initials: 'SG', confirmed: false, color: 'gold' },
  { id: 8, name: 'Daniel Martínez', initials: 'DM', confirmed: false, color: 'blue' },
]
export const initialEvent = { name: 'Navidad en familia', date: '2026-12-24', budget: 35 }
