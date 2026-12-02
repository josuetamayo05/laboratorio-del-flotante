/**
 * Numérica en una app real: repartir un costo entre productos y redondear
 * a centavos sin que se pierda (ni aparezca) dinero.
 */

/** Reparto "ingenuo" con flotantes: cada parte se redondea a 2 decimales por separado. */
export function naiveSplit(total: number, weights: readonly number[]): number[] {
  const W = weights.reduce((s, w) => s + w, 0)
  return weights.map(w => Math.round(((total * w) / W) * 100) / 100)
}

/**
 * Método del MAYOR RESIDUO (Hamilton), todo en centavos ENTEROS:
 * 1. Cada parte exacta es total·w_i/W centavos; tomamos su parte entera.
 * 2. Sobran R = total - Σ partes enteras centavos (R < número de partes).
 * 3. Damos 1 centavo a las R partes con mayor residuo (parte fraccionaria).
 * Así la suma da EXACTAMENTE el total.
 */
export function largestRemainderSplit(totalCents: number, weights: readonly number[]): number[] {
  if (!Number.isInteger(totalCents)) throw new Error('El total debe estar en centavos enteros.')
  const W = weights.reduce((s, w) => s + w, 0)
  if (!(W > 0)) throw new Error('Los pesos deben sumar algo positivo.')
  const exact = weights.map(w => (totalCents * w) / W)
  const parts = exact.map(Math.floor)
  let rest = totalCents - parts.reduce((s, p) => s + p, 0)
  // Índices ordenados por residuo de mayor a menor (empate: el primero)
  const order = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((p, q) => q.r - p.r || p.i - q.i)
  for (let k = 0; rest > 0; k++, rest--) parts[order[k % order.length].i] += 1
  return parts
}

export const formatCents = (c: number) => (c / 100).toFixed(2)
