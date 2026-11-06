export type DrawGraph = {
  participants: string[]
  restrictions: [string, string][]
}
export type Assignment = { giver_id: string; recipient_id: string }

// Rechazo del sobrante: evita el sesgo de aplicar módulo directamente a uint32.
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max
  const value = new Uint32Array(1)
  do crypto.getRandomValues(value)
  while (value[0] >= limit)
  return value[0] % max
}
function shuffle<T>(values: T[]): T[] {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

// Backtracking con poda por matching bipartito completo (incluye casos de Hall).
// MRV y desempates aleatorios; no es un muestreador uniforme de soluciones.
export function solveDraw(graph: DrawGraph): Assignment[] | null {
  const ids = graph.participants
  if (ids.length < 6 || ids.length > 15 || new Set(ids).size !== ids.length)
    return null
  const blocked = new Set(
    graph.restrictions.flatMap(([a, b]) => [`${a}:${b}`, `${b}:${a}`]),
  )
  const allowed = new Map(
    ids.map((id) => [
      id,
      shuffle(ids.filter((to) => to !== id && !blocked.has(`${id}:${to}`))),
    ]),
  )
  const used = new Set<string>()
  const chosen = new Map<string, string>()
  function feasible(remaining: string[]): boolean {
    const matched = new Map<string, string>()
    function augment(giver: string, seen: Set<string>): boolean {
      for (const recipient of allowed.get(giver)!) {
        if (used.has(recipient) || seen.has(recipient)) continue
        seen.add(recipient)
        const previous = matched.get(recipient)
        if (!previous || augment(previous, seen)) {
          matched.set(recipient, giver)
          return true
        }
      }
      return false
    }
    return remaining.every((giver) => augment(giver, new Set()))
  }
  function search(remaining: string[]): boolean {
    if (!remaining.length) return true
    if (!feasible(remaining)) return false
    const order = shuffle(remaining).sort(
      (a, b) =>
        allowed.get(a)!.filter((x) => !used.has(x)).length -
        allowed.get(b)!.filter((x) => !used.has(x)).length,
    )
    const giver = order[0]
    for (const recipient of shuffle(allowed.get(giver)!)) {
      if (used.has(recipient)) continue
      used.add(recipient)
      chosen.set(giver, recipient)
      if (search(order.slice(1))) return true
      used.delete(recipient)
      chosen.delete(giver)
    }
    return false
  }
  return search(ids)
    ? Array.from(chosen, ([giver_id, recipient_id]) => ({
        giver_id,
        recipient_id,
      }))
    : null
}
