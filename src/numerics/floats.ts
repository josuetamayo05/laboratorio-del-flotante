/**
 * Sistema de punto flotante F(β, p, m, M).
 *
 * Un flotante normalizado distinto de cero tiene la forma
 *     x = ± 0.d1 d2 … dp × β^e,   con d1 ≠ 0,  0 ≤ di ≤ β-1,  m ≤ e ≤ M.
 * Además se incluye el cero.
 */

export interface FloatSystem {
  /** Base β (2..16) */
  beta: number
  /** Precisión p: número de dígitos de la mantisa */
  p: number
  /** Exponente mínimo m */
  m: number
  /** Exponente máximo M */
  M: number
}

/** Cantidad de flotantes: 2(β-1)β^(p-1)(M-m+1) + 1.
 *  - 2 signos,
 *  - (β-1) opciones para d1 (no puede ser 0),
 *  - β^(p-1) opciones para d2…dp,
 *  - (M-m+1) exponentes,
 *  - +1 por el cero. */
export function countFloats({ beta, p, m, M }: FloatSystem): number {
  return 2 * (beta - 1) * beta ** (p - 1) * (M - m + 1) + 1
}

/** Mayor flotante: 0.(β-1)(β-1)…(β-1) × β^M = (1 - β^-p) β^M */
export function largestFloat({ beta, p, M }: FloatSystem): number {
  return (1 - beta ** -p) * beta ** M
}

/** Menor flotante positivo normalizado: 0.100…0 × β^m = β^(m-1) */
export function smallestPositive({ beta, m }: FloatSystem): number {
  return beta ** (m - 1)
}

/** Épsilon de la máquina: distancia de 1 al siguiente flotante, ε = β^(1-p) */
export function machineEpsilon({ beta, p }: FloatSystem): number {
  return beta ** (1 - p)
}

/** Valida los parámetros y devuelve un mensaje de error (o null si todo bien). */
export function validateSystem(s: FloatSystem): string | null {
  const { beta, p, m, M } = s
  if (![beta, p, m, M].every(Number.isInteger)) return 'β, p, m y M deben ser enteros.'
  if (beta < 2 || beta > 16) return 'La base β debe estar entre 2 y 16.'
  if (p < 1 || p > 6) return 'La precisión p debe estar entre 1 y 6.'
  if (m > M) return 'Debe cumplirse m ≤ M.'
  if (m < -30 || M > 30) return 'Usa exponentes entre -30 y 30.'
  return null
}

/**
 * Genera TODOS los flotantes de F(β,p,m,M), ordenados de menor a mayor.
 *
 * Idea: la mantisa 0.d1…dp equivale al entero D = d1 d2…dp (en base β)
 * dividido por β^p. Como d1 ≠ 0, D recorre β^(p-1) … β^p - 1.
 * Entonces x = D · β^(e-p).
 *
 * Si el conjunto tiene más de `limit` elementos se lanza un error para no
 * colgar el navegador.
 */
export function generateFloats(s: FloatSystem, limit = 200_000): number[] {
  const total = countFloats(s)
  if (total > limit) {
    throw new Error(`El conjunto tiene ${total.toLocaleString('es')} elementos (límite ${limit.toLocaleString('es')}).`)
  }
  const { beta, p, m, M } = s
  const positives: number[] = []
  const dMin = beta ** (p - 1)
  const dMax = beta ** p - 1
  for (let e = m; e <= M; e++) {
    // β^(e-p) puede ser negativo en el exponente; lo calculamos una vez por exponente
    const scale = beta ** (e - p)
    for (let D = dMin; D <= dMax; D++) positives.push(D * scale)
  }
  // Los negativos son simétricos; recorremos al revés para que queden ordenados
  const result: number[] = []
  for (let i = positives.length - 1; i >= 0; i--) result.push(-positives[i])
  result.push(0)
  for (const x of positives) result.push(x)
  return result
}

export type RoundingMode = 'truncate' | 'nearest'
export type FlStatus = 'ok' | 'overflow' | 'underflow' | 'zero'

export interface FlResult {
  /** fl(x); NaN si hay overflow */
  value: number
  status: FlStatus
  /** Error relativo |x - fl(x)| / |x| */
  relError: number
  /** Exponente e usado en la representación 0.d1…dp × β^e */
  exponent: number
  /** Dígitos d1…dp de la mantisa */
  digits: number[]
}

/** Exponente e tal que β^(e-1) ≤ |x| < β^e. Se corrige el posible error de log. */
function exponentOf(ax: number, beta: number): number {
  let e = Math.floor(Math.log(ax) / Math.log(beta)) + 1
  // log puede equivocarse por una unidad cerca de potencias exactas de β
  while (beta ** (e - 1) > ax) e--
  while (beta ** e <= ax) e++
  return e
}

function digitsOf(D: number, beta: number, p: number): number[] {
  const out: number[] = []
  for (let i = 0; i < p; i++) {
    out.unshift(D % beta)
    D = Math.floor(D / beta)
  }
  return out
}

/**
 * fl(x): representa x en F(β,p,m,M) por truncamiento (cortar dígitos) o por
 * redondeo al más cercano.
 *
 * 1. Se busca e con β^(e-1) ≤ |x| < β^e  (así la mantisa queda en [1/β, 1)).
 * 2. t = |x| / β^(e-p) está en [β^(p-1), β^p): es la mantisa "desplazada".
 * 3. Truncar: D = ⌊t⌋.  Redondear: D = ⌊t + 1/2⌋.
 *    Si al redondear D = β^p (p. ej. 0.999 → 1.00) se reajusta: D = β^(p-1), e+1.
 * 4. Si e > M hay overflow; si e < m, underflow (se devuelve 0).
 */
export function fl(x: number, s: FloatSystem, mode: RoundingMode): FlResult {
  const { beta, p, m, M } = s
  if (x === 0) return { value: 0, status: 'zero', relError: 0, exponent: 0, digits: [] }
  const sign = Math.sign(x)
  const ax = Math.abs(x)
  let e = exponentOf(ax, beta)
  if (e > M) return { value: NaN, status: 'overflow', relError: NaN, exponent: e, digits: [] }
  if (e < m) return { value: 0, status: 'underflow', relError: 1, exponent: e, digits: [] }

  let t = ax / beta ** (e - p)
  // Pequeña corrección: si t es casi entero por errores de la división binaria, lo tomamos entero
  const tr = Math.round(t)
  if (Math.abs(t - tr) < 1e-9 * t) t = tr

  let D = mode === 'truncate' ? Math.floor(t) : Math.floor(t + 0.5)
  if (D >= beta ** p) {
    D = beta ** (p - 1)
    e += 1
    if (e > M) return { value: NaN, status: 'overflow', relError: NaN, exponent: e, digits: [] }
  }
  const value = sign * D * beta ** (e - p)
  return {
    value,
    status: 'ok',
    relError: Math.abs(x - value) / ax,
    exponent: e,
    digits: digitsOf(D, beta, p),
  }
}

// ---------------------------------------------------------------------------
// Sumas en IEEE 754 doble precisión (lo mismo que usa Python)
// ---------------------------------------------------------------------------

/** Suma ingenua de izquierda a derecha. */
export function naiveSum(xs: readonly number[]): number {
  let s = 0
  for (const x of xs) s += x
  return s
}

/**
 * Suma compensada de Kahan.
 * c guarda la parte que se "perdió" al sumar y se resta en el siguiente paso.
 */
export function kahanSum(xs: readonly number[]): number {
  let sum = 0
  let c = 0 // compensación acumulada
  for (const x of xs) {
    const y = x - c // corregimos el sumando con lo que se perdió antes
    const t = sum + y // aquí se pierden los bits bajos de y
    c = t - sum - y // (t - sum) es lo que realmente se sumó; menos y = lo perdido
    sum = t
  }
  return sum
}

/**
 * Suma de Neumaier (Kahan mejorado): funciona también cuando el sumando es
 * mayor que la suma parcial. Al final se añade la compensación.
 */
export function neumaierSum(xs: readonly number[]): number {
  let sum = 0
  let c = 0
  for (const x of xs) {
    const t = sum + x
    if (Math.abs(sum) >= Math.abs(x)) c += sum - t + x // se perdieron bits de x
    else c += x - t + sum // se perdieron bits de sum
    sum = t
  }
  return sum + c
}

/** Formatea un número como lo imprime Python (repr): 1e+100, 0.30000000000000004 … */
export function pythonRepr(x: number): string {
  if (Number.isInteger(x) && Math.abs(x) < 1e16) return x.toFixed(1)
  return String(x)
}
