import { useEffect, useState } from 'react'
export function daysUntil(date: string, now = Date.now()) {
  return Math.max(
    0,
    Math.ceil((new Date(`${date}T00:00:00-05:00`).getTime() - now) / 86400000),
  )
}
export function useCountdown(date: string) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  return daysUntil(date, now)
}
