/**
 * Métodos para hallar ceros de funciones f(x) = 0.
 *
 * Criterios de parada (se detiene con el primero que se cumpla):
 *   1. Paso relativo: |x_{k+1} - x_k| / |x_{k+1}| < tol
 *      (en bisección se usa la cota del error (b_k - a_k)/2 < tol, que es la
 *      que da la fórmula teórica N = ⌊log2((b-a)/tol)⌋ + 1).
 *   2. Residuo: |f(x_{k+1})| < ftol.
 *   3. Máximo de iteraciones.
 */

export type Fn = (x: number) => number

export type MethodId = 'biseccion' | 'regulaFalsi' | 'newton' | 'secante' | 'illinois' | 'newtonAmortiguado' | 'cuerda'

export interface IterRow {
  k: number
  /** Aproximación x_k */
  x: number
  fx: number
  /** Extremos del intervalo usado en esta iteración (bisección / regula falsi) */
  a?: number
  b?: number
  /** Derivada en el punto anterior (Newton) */
  dfx?: number
  /** Punto desde el que se trazó la tangente/secante */
  from?: number
  /** Paso relativo |x_k - x_{k-1}| / |x_k| */
  relStep: number
  /** Factor de amortiguamiento λ (Newton amortiguado) */
  lambda?: number
}

export type StopReason = 'paso' | 'residuo' | 'maxIter' | 'error' | 'exacto'

export interface RootResult {
  method: MethodId
  root: number | null
  iterations: number
  rows: IterRow[]
  converged: boolean
  stopReason: StopReason
  error?: string
}

export interface RootOptions {
  tol: number
  /** Tolerancia para |f(x)|; por defecto igual a tol */
  ftol?: number
  maxIter: number
}

/** Si x está muy cerca de 0 usamos el paso absoluto para no dividir entre 0. */
function relStep(xNew: number, xOld: number): number {
  const d = Math.abs(xNew - xOld)
  return Math.abs(xNew) > 1e-300 ? d / Math.abs(xNew) : d
}

const bad = (v: number) => !Number.isFinite(v)

function fail(method: MethodId, rows: IterRow[], error: string): RootResult {
  return { method, root: null, iterations: rows.length, rows, converged: false, stopReason: 'error', error }
}

/** Número teórico de iteraciones de bisección: N = ⌊log2((b-a)/tol)⌋ + 1 */
export function bisectionTheoreticalIterations(a: number, b: number, tol: number): number {
  return Math.floor(Math.log2((b - a) / tol)) + 1
}

/**
 * BISECCIÓN. Si f(a)·f(b) < 0, por el teorema de Bolzano hay una raíz en [a,b].
 * Se toma el punto medio c = a + (b-a)/2 (más estable que (a+b)/2: no
 * desborda y siempre queda dentro del intervalo) y se conserva la mitad
 * donde f cambia de signo. El error se reduce a la mitad en cada paso:
 * convergencia lineal con razón 1/2.
 */
export function bisection(f: Fn, a: number, b: number, opts: RootOptions): RootResult {
  const { tol, maxIter } = opts
  const ftol = opts.ftol ?? tol
  const rows: IterRow[] = []
  let fa = f(a)
  const fb = f(b)
  if (bad(fa) || bad(fb)) return fail('biseccion', rows, 'f(a) o f(b) no es un número (NaN o ∞).')
  if (!(a < b)) return fail('biseccion', rows, 'Se necesita a < b.')
  if (fa === 0) return { method: 'biseccion', root: a, iterations: 0, rows, converged: true, stopReason: 'exacto' }
  if (fb === 0) return { method: 'biseccion', root: b, iterations: 0, rows, converged: true, stopReason: 'exacto' }
  if (Math.sign(fa) === Math.sign(fb)) return fail('biseccion', rows, 'f(a) y f(b) tienen el mismo signo: no hay cambio de signo en [a, b].')

  let prev = a
  for (let k = 1; k <= maxIter; k++) {
    const half = (b - a) / 2
    const c = a + half // punto medio
    const fc = f(c)
    if (bad(fc)) return fail('biseccion', rows, `f(${c}) dio NaN.`)
    rows.push({ k, x: c, fx: fc, a, b, relStep: k === 1 ? NaN : relStep(c, prev) })
    if (fc === 0) return { method: 'biseccion', root: c, iterations: k, rows, converged: true, stopReason: 'exacto' }
    // |c - x*| ≤ (b-a)/2: cota garantizada del error
    if (half < tol) return { method: 'biseccion', root: c, iterations: k, rows, converged: true, stopReason: 'paso' }
    if (Math.abs(fc) < ftol) return { method: 'biseccion', root: c, iterations: k, rows, converged: true, stopReason: 'residuo' }
    // Nos quedamos con la mitad donde hay cambio de signo
    if (Math.sign(fc) === Math.sign(fa)) {
      a = c
      fa = fc
    } else {
      b = c
    }
    prev = c
  }
  const last = rows[rows.length - 1]
  return { method: 'biseccion', root: last.x, iterations: maxIter, rows, converged: false, stopReason: 'maxIter' }
}

/**
 * REGULA FALSI (falsa posición). Como bisección, pero en vez del punto medio
 * usa el corte con el eje x de la recta que une (a,f(a)) y (b,f(b)):
 *     c = b - f(b)(b-a) / (f(b)-f(a))
 * Siempre mantiene el cambio de signo. Suele ser más rápida que bisección,
 * aunque puede estancarse si un extremo queda fijo (convergencia lineal).
 */
export function regulaFalsi(f: Fn, a: number, b: number, opts: RootOptions): RootResult {
  const { tol, maxIter } = opts
  const ftol = opts.ftol ?? tol
  const rows: IterRow[] = []
  let fa = f(a)
  let fb = f(b)
  if (bad(fa) || bad(fb)) return fail('regulaFalsi', rows, 'f(a) o f(b) no es un número (NaN o ∞).')
  if (!(a < b)) return fail('regulaFalsi', rows, 'Se necesita a < b.')
  if (fa === 0) return { method: 'regulaFalsi', root: a, iterations: 0, rows, converged: true, stopReason: 'exacto' }
  if (fb === 0) return { method: 'regulaFalsi', root: b, iterations: 0, rows, converged: true, stopReason: 'exacto' }
  if (Math.sign(fa) === Math.sign(fb)) return fail('regulaFalsi', rows, 'f(a) y f(b) tienen el mismo signo: no hay cambio de signo en [a, b].')

  let prev = NaN
  for (let k = 1; k <= maxIter; k++) {
    const c = b - (fb * (b - a)) / (fb - fa)
    const fc = f(c)
    if (bad(fc)) return fail('regulaFalsi', rows, `f(${c}) dio NaN.`)
    const step = k === 1 ? NaN : relStep(c, prev)
    rows.push({ k, x: c, fx: fc, a, b, relStep: step })
    if (fc === 0) return { method: 'regulaFalsi', root: c, iterations: k, rows, converged: true, stopReason: 'exacto' }
    if (Math.abs(fc) < ftol) return { method: 'regulaFalsi', root: c, iterations: k, rows, converged: true, stopReason: 'residuo' }
    if (step < tol) return { method: 'regulaFalsi', root: c, iterations: k, rows, converged: true, stopReason: 'paso' }
    if (Math.sign(fc) === Math.sign(fa)) {
      a = c
      fa = fc
    } else {
      b = c
      fb = fc
    }
    prev = c
  }
  return { method: 'regulaFalsi', root: rows[rows.length - 1].x, iterations: maxIter, rows, converged: false, stopReason: 'maxIter' }
}

/**
 * NEWTON-RAPHSON. Se sigue la tangente en x_k hasta cortar el eje x:
 *     x_{k+1} = x_k - f(x_k) / f'(x_k)
 * Si la raíz es simple y x0 está cerca, la convergencia es CUADRÁTICA:
 * |e_{k+1}| ≈ C |e_k|², o sea, el número de cifras correctas se duplica.
 * Falla si f'(x_k) = 0 (tangente horizontal) o si se aleja (diverge).
 */
export function newton(f: Fn, df: Fn, x0: number, opts: RootOptions): RootResult {
  const { tol, maxIter } = opts
  const ftol = opts.ftol ?? tol
  const rows: IterRow[] = []
  let x = x0
  let fx = f(x)
  if (bad(fx)) return fail('newton', rows, 'f(x0) no es un número (NaN o ∞).')
  if (fx === 0) return { method: 'newton', root: x, iterations: 0, rows, converged: true, stopReason: 'exacto' }
  for (let k = 1; k <= maxIter; k++) {
    const d = df(x)
    if (bad(d)) return fail('newton', rows, `f'(${x}) dio NaN.`)
    if (d === 0 || Math.abs(d) < 1e-300) return fail('newton', rows, `f'(x) = 0 en x = ${x}: la tangente es horizontal.`)
    const xNew = x - fx / d
    const fNew = f(xNew)
    if (bad(xNew) || bad(fNew)) return fail('newton', rows, 'Apareció NaN o ∞: el método diverge.')
    if (Math.abs(xNew) > 1e15) return fail('newton', rows, 'Divergencia: |x_k| creció sin control.')
    const step = relStep(xNew, x)
    rows.push({ k, x: xNew, fx: fNew, dfx: d, from: x, relStep: step })
    x = xNew
    fx = fNew
    if (fx === 0) return { method: 'newton', root: x, iterations: k, rows, converged: true, stopReason: 'exacto' }
    if (step < tol) return { method: 'newton', root: x, iterations: k, rows, converged: true, stopReason: 'paso' }
    if (Math.abs(fx) < ftol) return { method: 'newton', root: x, iterations: k, rows, converged: true, stopReason: 'residuo' }
  }
  return { method: 'newton', root: x, iterations: maxIter, rows, converged: false, stopReason: 'maxIter' }
}

/**
 * SECANTE. Como Newton pero aproximando la derivada con dos puntos:
 *     x_{k+1} = x_k - f(x_k) (x_k - x_{k-1}) / (f(x_k) - f(x_{k-1}))
 * No necesita f'. Orden de convergencia φ = (1+√5)/2 ≈ 1.618 (superlineal).
 */
export function secant(f: Fn, x0: number, x1: number, opts: RootOptions): RootResult {
  const { tol, maxIter } = opts
  const ftol = opts.ftol ?? tol
  const rows: IterRow[] = []
  let xPrev = x0
  let x = x1
  let fPrev = f(xPrev)
  let fx = f(x)
  if (bad(fPrev) || bad(fx)) return fail('secante', rows, 'f en los puntos iniciales no es un número.')
  for (let k = 1; k <= maxIter; k++) {
    const denom = fx - fPrev
    if (denom === 0) return fail('secante', rows, 'f(x_k) = f(x_{k-1}): la secante es horizontal.')
    const xNew = x - (fx * (x - xPrev)) / denom
    const fNew = f(xNew)
    if (bad(xNew) || bad(fNew)) return fail('secante', rows, 'Apareció NaN o ∞: el método diverge.')
    if (Math.abs(xNew) > 1e15) return fail('secante', rows, 'Divergencia: |x_k| creció sin control.')
    const step = relStep(xNew, x)
    rows.push({ k, x: xNew, fx: fNew, from: x, a: xPrev, relStep: step })
    xPrev = x
    fPrev = fx
    x = xNew
    fx = fNew
    if (fx === 0) return { method: 'secante', root: x, iterations: k, rows, converged: true, stopReason: 'exacto' }
    if (step < tol) return { method: 'secante', root: x, iterations: k, rows, converged: true, stopReason: 'paso' }
    if (Math.abs(fx) < ftol) return { method: 'secante', root: x, iterations: k, rows, converged: true, stopReason: 'residuo' }
  }
  return { method: 'secante', root: x, iterations: maxIter, rows, converged: false, stopReason: 'maxIter' }
}

/**
 * ILLINOIS (Regula Falsi modificada). Regula Falsi se estanca cuando un
 * extremo queda fijo muchas veces. Illinois divide a la mitad el valor de f
 * en el extremo que se retiene por segunda vez seguida: así la recta secante
 * "se inclina" y el extremo fijo termina moviéndose. Orden ≈ 1.44.
 */
export function illinois(f: Fn, a: number, b: number, opts: RootOptions): RootResult {
  const { tol, maxIter } = opts
  const ftol = opts.ftol ?? tol
  const rows: IterRow[] = []
  let fa = f(a)
  let fb = f(b)
  if (bad(fa) || bad(fb)) return fail('illinois', rows, 'f(a) o f(b) no es un número (NaN o ∞).')
  if (!(a < b)) return fail('illinois', rows, 'Se necesita a < b.')
  if (fa === 0) return { method: 'illinois', root: a, iterations: 0, rows, converged: true, stopReason: 'exacto' }
  if (fb === 0) return { method: 'illinois', root: b, iterations: 0, rows, converged: true, stopReason: 'exacto' }
  if (Math.sign(fa) === Math.sign(fb)) return fail('illinois', rows, 'f(a) y f(b) tienen el mismo signo: no hay cambio de signo en [a, b].')
  let side = 0 // -1: la última vez se movió b (a se quedó); +1: se movió a
  let prev = NaN
  for (let k = 1; k <= maxIter; k++) {
    const c = b - (fb * (b - a)) / (fb - fa)
    const fc = f(c)
    if (bad(fc)) return fail('illinois', rows, `f(${c}) dio NaN.`)
    const step = k === 1 ? NaN : relStep(c, prev)
    rows.push({ k, x: c, fx: fc, a, b, relStep: step })
    if (fc === 0) return { method: 'illinois', root: c, iterations: k, rows, converged: true, stopReason: 'exacto' }
    if (Math.abs(fc) < ftol) return { method: 'illinois', root: c, iterations: k, rows, converged: true, stopReason: 'residuo' }
    if (step < tol) return { method: 'illinois', root: c, iterations: k, rows, converged: true, stopReason: 'paso' }
    if (Math.sign(fc) === Math.sign(fb)) {
      b = c
      fb = fc
      if (side === -1) fa /= 2 // a se retiene por segunda vez: le bajamos el peso
      side = -1
    } else {
      a = c
      fa = fc
      if (side === 1) fb /= 2
      side = 1
    }
    prev = c
  }
  return { method: 'illinois', root: rows[rows.length - 1].x, iterations: maxIter, rows, converged: false, stopReason: 'maxIter' }
}

/**
 * NEWTON AMORTIGUADO. Se calcula la dirección de Newton h_k = -f(x_k)/f'(x_k)
 * y se avanza x_{k+1} = x_k + λ_k h_k con 0 < λ_k ≤ 1: se empieza con λ = 1 y
 * se divide a la mitad mientras |f| no disminuya. Evita que Newton salte lejos
 * y diverja; cerca de la raíz λ = 1 y vuelve a ser cuadrático.
 */
export function dampedNewton(f: Fn, df: Fn, x0: number, opts: RootOptions): RootResult {
  const { tol, maxIter } = opts
  const ftol = opts.ftol ?? tol
  const rows: IterRow[] = []
  let x = x0
  let fx = f(x)
  if (bad(fx)) return fail('newtonAmortiguado', rows, 'f(x0) no es un número (NaN o ∞).')
  if (fx === 0) return { method: 'newtonAmortiguado', root: x, iterations: 0, rows, converged: true, stopReason: 'exacto' }
  for (let k = 1; k <= maxIter; k++) {
    const d = df(x)
    if (bad(d)) return fail('newtonAmortiguado', rows, `f'(${x}) dio NaN.`)
    if (d === 0) return fail('newtonAmortiguado', rows, `f'(x) = 0 en x = ${x}: la tangente es horizontal.`)
    const h = -fx / d // dirección de Newton
    let lambda = 1
    let xNew = x + h
    let fNew = f(xNew)
    // Retroceso: mientras no mejore |f|, acortamos el paso a la mitad
    while ((bad(fNew) || Math.abs(fNew) >= Math.abs(fx)) && lambda > 1 / 1024) {
      lambda /= 2
      xNew = x + lambda * h
      fNew = f(xNew)
    }
    if (bad(xNew) || bad(fNew)) return fail('newtonAmortiguado', rows, 'Apareció NaN o ∞: el método diverge.')
    const step = relStep(xNew, x)
    rows.push({ k, x: xNew, fx: fNew, dfx: d, from: x, relStep: step, lambda })
    x = xNew
    fx = fNew
    if (fx === 0) return { method: 'newtonAmortiguado', root: x, iterations: k, rows, converged: true, stopReason: 'exacto' }
    if (step < tol) return { method: 'newtonAmortiguado', root: x, iterations: k, rows, converged: true, stopReason: 'paso' }
    if (Math.abs(fx) < ftol) return { method: 'newtonAmortiguado', root: x, iterations: k, rows, converged: true, stopReason: 'residuo' }
  }
  return { method: 'newtonAmortiguado', root: x, iterations: maxIter, rows, converged: false, stopReason: 'maxIter' }
}

/**
 * MÉTODO DE LA CUERDA (Whittaker). Como Newton pero con la derivada FIJA del
 * punto inicial:  x_{k+1} = x_k - f(x_k) / f'(x_0).
 * Solo se calcula f' una vez (en sistemas: una sola factorización de J(x0)),
 * a cambio de convergencia solo LINEAL.
 */
export function chord(f: Fn, df: Fn, x0: number, opts: RootOptions): RootResult {
  const { tol, maxIter } = opts
  const ftol = opts.ftol ?? tol
  const rows: IterRow[] = []
  const d0 = df(x0) // la única derivada que se calcula
  let x = x0
  let fx = f(x)
  if (bad(fx) || bad(d0)) return fail('cuerda', rows, 'f(x0) o f\'(x0) no es un número.')
  if (d0 === 0) return fail('cuerda', rows, "f'(x0) = 0: la cuerda es horizontal.")
  for (let k = 1; k <= maxIter; k++) {
    const xNew = x - fx / d0
    const fNew = f(xNew)
    if (bad(xNew) || bad(fNew) || Math.abs(xNew) > 1e15) return fail('cuerda', rows, 'Apareció NaN o ∞: el método diverge.')
    const step = relStep(xNew, x)
    rows.push({ k, x: xNew, fx: fNew, dfx: d0, from: x, relStep: step })
    x = xNew
    fx = fNew
    if (fx === 0) return { method: 'cuerda', root: x, iterations: k, rows, converged: true, stopReason: 'exacto' }
    if (step < tol) return { method: 'cuerda', root: x, iterations: k, rows, converged: true, stopReason: 'paso' }
    if (Math.abs(fx) < ftol) return { method: 'cuerda', root: x, iterations: k, rows, converged: true, stopReason: 'residuo' }
  }
  return { method: 'cuerda', root: x, iterations: maxIter, rows, converged: false, stopReason: 'maxIter' }
}

/**
 * Raíz de referencia x* para medir errores: la del método convergido con
 * menor |f(x)| (normalmente Newton).
 */
export function referenceRoot(f: Fn, results: RootResult[]): number | null {
  let best: number | null = null
  let bestF = Infinity
  for (const r of results) {
    if (!r.converged || r.root === null) continue
    const v = Math.abs(f(r.root))
    if (v < bestF) {
      bestF = v
      best = r.root
    }
  }
  return best
}

/** Cifras decimales correctas aproximadas: -log10(|x_k - x*| / |x*|) */
export function correctDigits(x: number, ref: number): number {
  const e = Math.abs(x - ref) / Math.max(Math.abs(ref), 1e-300)
  return e === 0 ? 16 : Math.max(0, -Math.log10(e))
}
