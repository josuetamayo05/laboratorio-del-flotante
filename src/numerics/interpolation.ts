/**
 * Interpolación polinomial (forma de Newton) y splines cúbicos.
 */
import { iterativeSolve, type IterativeResult } from './linalg'

/**
 * Tabla de diferencias divididas.
 * table[j][i] = f[x_i, …, x_{i+j}]   (columna j = diferencias de orden j)
 *
 *   f[x_i] = y_i
 *   f[x_i,…,x_{i+j}] = (f[x_{i+1},…,x_{i+j}] - f[x_i,…,x_{i+j-1}]) / (x_{i+j} - x_i)
 *
 * Coste O(n²). Los coeficientes de Newton son la "diagonal superior":
 * c_j = table[j][0].
 */
export function dividedDifferences(xs: readonly number[], ys: readonly number[]): number[][] {
  const n = xs.length
  if (n !== ys.length) throw new Error('xs e ys deben tener la misma longitud.')
  const table: number[][] = [ys.slice()]
  for (let j = 1; j < n; j++) {
    const prev = table[j - 1]
    const col: number[] = []
    for (let i = 0; i < n - j; i++) {
      const den = xs[i + j] - xs[i]
      if (den === 0) throw new Error('Hay dos nodos con la misma x.')
      col.push((prev[i + 1] - prev[i]) / den)
    }
    table.push(col)
  }
  return table
}

/** Coeficientes de Newton c_0, …, c_{n-1}. */
export function newtonCoefficients(xs: readonly number[], ys: readonly number[]): number[] {
  return dividedDifferences(xs, ys).map(col => col[0])
}

/**
 * Evalúa el polinomio de Newton con Horner (O(n)):
 *   p(x) = c0 + (x-x0)(c1 + (x-x1)(c2 + … (x-x_{n-2}) c_{n-1}))
 */
export function newtonEval(xs: readonly number[], coef: readonly number[], x: number): number {
  const n = coef.length
  let p = coef[n - 1]
  for (let i = n - 2; i >= 0; i--) p = p * (x - xs[i]) + coef[i]
  return p
}

/**
 * Horner generalizado: evalúa p(x), p'(x) y p''(x) a la vez desde la forma de
 * Newton, sin pasar a la forma estándar (que estaría mal condicionada).
 */
export function newtonEvalDerivs(xs: readonly number[], coef: readonly number[], x: number): [number, number, number] {
  const n = coef.length
  let p = coef[n - 1], d1 = 0, d2 = 0
  for (let i = n - 2; i >= 0; i--) {
    const t = x - xs[i]
    d2 = d2 * t + 2 * d1
    d1 = d1 * t + p
    p = p * t + coef[i]
  }
  return [p, d1, d2]
}

/**
 * Pasa la forma de Newton a la forma estándar a0 + a1 x + … (útil para
 * comprobar resultados). Devuelve coeficientes de menor a mayor grado.
 */
export function newtonToMonomial(xs: readonly number[], coef: readonly number[]): number[] {
  const n = coef.length
  let poly = [coef[n - 1]] // polinomio acumulado (Horner sobre polinomios)
  for (let i = n - 2; i >= 0; i--) {
    // poly ← poly·(x - x_i) + c_i
    const next = new Array(poly.length + 1).fill(0)
    for (let k = 0; k < poly.length; k++) {
      next[k + 1] += poly[k]
      next[k] -= poly[k] * xs[i]
    }
    next[0] += coef[i]
    poly = next
  }
  return poly
}

/**
 * Algoritmo de Thomas: resuelve un sistema TRIDIAGONAL en O(n).
 *   sub[i]·u_{i-1} + diag[i]·u_i + sup[i]·u_{i+1} = rhs[i]
 * (sub[0] y sup[n-1] no se usan.)
 * Es eliminación gaussiana sin pivoteo aprovechando que casi todo es cero;
 * es estable si la matriz es diagonalmente dominante (como la del spline).
 */
export function thomas(sub: readonly number[], diag: readonly number[], sup: readonly number[], rhs: readonly number[]): number[] {
  const n = diag.length
  const c = new Array<number>(n) // superdiagonal modificada
  const d = new Array<number>(n) // lado derecho modificado
  // Barrido hacia adelante: eliminamos la subdiagonal
  c[0] = sup[0] / diag[0]
  d[0] = rhs[0] / diag[0]
  for (let i = 1; i < n; i++) {
    const m = diag[i] - sub[i] * c[i - 1]
    c[i] = i < n - 1 ? sup[i] / m : 0
    d[i] = (rhs[i] - sub[i] * d[i - 1]) / m
  }
  // Sustitución hacia atrás
  const u = new Array<number>(n)
  u[n - 1] = d[n - 1]
  for (let i = n - 2; i >= 0; i--) u[i] = d[i] - c[i] * u[i + 1]
  return u
}

/** Tramo del spline: S_i(x) = a + b(x-x_i) + c(x-x_i)² + d(x-x_i)³ en [x_i, x_{i+1}] */
export interface SplinePiece {
  x0: number
  x1: number
  a: number
  b: number
  c: number
  d: number
}

function steps(xs: readonly number[]): number[] {
  const h: number[] = []
  for (let i = 0; i < xs.length - 1; i++) {
    h.push(xs[i + 1] - xs[i])
    if (!(h[i] > 0)) throw new Error('Los nodos deben estar ordenados y ser distintos.')
  }
  return h
}

/**
 * Con las segundas derivadas M_i = S''(x_i) ya conocidas, cada tramo es
 *   a = y_i,  b = (y_{i+1}-y_i)/h_i - h_i(2M_i + M_{i+1})/6,
 *   c = M_i/2,  d = (M_{i+1} - M_i)/(6h_i).
 */
export function piecesFromMoments(xs: readonly number[], ys: readonly number[], M: readonly number[]): SplinePiece[] {
  const h = steps(xs)
  return h.map((hi, i) => ({
    x0: xs[i],
    x1: xs[i + 1],
    a: ys[i],
    b: (ys[i + 1] - ys[i]) / hi - (hi * (2 * M[i] + M[i + 1])) / 6,
    c: M[i] / 2,
    d: (M[i + 1] - M[i]) / (6 * hi),
  }))
}

/**
 * Spline cúbico NATURAL (S'' = 0 en los extremos).
 *
 * ¿Por qué hacen falta condiciones extra? Con n tramos hay 4n incógnitas
 * (a, b, c, d de cada tramo). Interpolar da 2n ecuaciones y la continuidad
 * de S' y S'' en los n-1 nodos interiores, 2(n-1): en total 4n-2. FALTAN 2,
 * y según cuáles se elijan sale el tipo de spline (natural, sujeto, periódico,
 * not-a-knot).
 *
 * Incógnitas: M_i = S''(x_i). Con h_i = x_{i+1} - x_i, la continuidad de S'
 * da, para i = 1..n-1:
 *   h_{i-1} M_{i-1} + 2(h_{i-1}+h_i) M_i + h_i M_{i+1}
 *        = 6[(y_{i+1}-y_i)/h_i - (y_i-y_{i-1})/h_{i-1}]
 * con M_0 = M_n = 0. Es tridiagonal y estrictamente diagonal dominante,
 * así que se resuelve con Thomas en O(n).
 */
export function naturalCubicSpline(xs: readonly number[], ys: readonly number[]): SplinePiece[] {
  const n = xs.length - 1 // número de tramos
  if (n < 1) throw new Error('Se necesitan al menos 2 puntos.')
  const h = steps(xs)
  const M = new Array<number>(n + 1).fill(0)
  if (n >= 2) {
    const sub: number[] = [], diag: number[] = [], sup: number[] = [], rhs: number[] = []
    for (let i = 1; i < n; i++) {
      sub.push(h[i - 1])
      diag.push(2 * (h[i - 1] + h[i]))
      sup.push(h[i])
      rhs.push(6 * ((ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1]))
    }
    const inner = thomas(sub, diag, sup, rhs)
    for (let i = 1; i < n; i++) M[i] = inner[i - 1]
  }
  return piecesFromMoments(xs, ys, M)
}

/**
 * Spline cúbico SUJETO (clamped): en vez de S'' = 0 se fijan las pendientes
 * en los extremos, S'(x_0) = d0 y S'(x_n) = dn. Las dos ecuaciones que
 * faltaban son ahora:
 *   2h_0 M_0 + h_0 M_1 = 6[(y_1-y_0)/h_0 - d0]
 *   h_{n-1} M_{n-1} + 2h_{n-1} M_n = 6[dn - (y_n-y_{n-1})/h_{n-1}]
 * El sistema sigue siendo tridiagonal (n+1 incógnitas): Thomas, O(n).
 */
export function clampedCubicSpline(xs: readonly number[], ys: readonly number[], d0: number, dn: number): SplinePiece[] {
  const n = xs.length - 1
  if (n < 1) throw new Error('Se necesitan al menos 2 puntos.')
  const h = steps(xs)
  const sub: number[] = [0], diag: number[] = [2 * h[0]], sup: number[] = [h[0]]
  const rhs: number[] = [6 * ((ys[1] - ys[0]) / h[0] - d0)]
  for (let i = 1; i < n; i++) {
    sub.push(h[i - 1])
    diag.push(2 * (h[i - 1] + h[i]))
    sup.push(h[i])
    rhs.push(6 * ((ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1]))
  }
  sub.push(h[n - 1])
  diag.push(2 * h[n - 1])
  sup.push(0)
  rhs.push(6 * (dn - (ys[n] - ys[n - 1]) / h[n - 1]))
  return piecesFromMoments(xs, ys, thomas(sub, diag, sup, rhs))
}

/**
 * El MISMO sistema del spline natural, pero resuelto con Jacobi o
 * Gauss–Seidel SIN GUARDAR LA MATRIZ: cada fila (h_{i-1}, 2(h_{i-1}+h_i), h_i)
 * se calcula a partir de los nodos justo cuando se necesita. Converge porque
 * la matriz es estrictamente diagonal dominante: 2(h_{i-1}+h_i) > h_{i-1}+h_i.
 */
export function naturalSplineMomentsIterative(
  xs: readonly number[],
  ys: readonly number[],
  method: 'jacobi' | 'gaussSeidel',
  tol = 1e-12,
): IterativeResult & { M: number[] } {
  const n = xs.length - 1
  const inner = Math.max(0, n - 1)
  const res = iterativeSolve(
    inner,
    r => {
      const i = r + 1 // fila del nodo interior i
      const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i]
      const cols: number[] = [], vals: number[] = []
      if (r > 0) { cols.push(r - 1); vals.push(h0) }
      cols.push(r); vals.push(2 * (h0 + h1))
      if (r < inner - 1) { cols.push(r + 1); vals.push(h1) }
      return { cols, vals, rhs: 6 * ((ys[i + 1] - ys[i]) / h1 - (ys[i] - ys[i - 1]) / h0) }
    },
    method,
    { tol, maxIter: 5000 },
  )
  return { ...res, M: [0, ...res.x, 0] }
}

/**
 * "Energía de flexión" ∫ S''(x)² dx, exacta tramo a tramo:
 * S'' = 2c + 6d·t en [0, h]  ⇒  ∫ = 4c²h + 12cd·h² + 12d²·h³.
 * El spline natural es, entre TODAS las funciones C² que interpolan los
 * datos, la que minimiza esta integral (curvatura mínima): es la forma de una
 * regla elástica sujeta en los nodos y libre en los extremos.
 */
export function splineBendingEnergy(pieces: readonly SplinePiece[]): number {
  let e = 0
  for (const { x0, x1, c, d } of pieces) {
    const h = x1 - x0
    e += 4 * c * c * h + 12 * c * d * h * h + 12 * d * d * h * h * h
  }
  return e
}

/** ∫ p''(x)² dx del polinomio interpolante, con Simpson compuesto. */
export function polyBendingEnergy(xs: readonly number[], coef: readonly number[], a: number, b: number, intervals = 2000): number {
  const m = intervals % 2 === 0 ? intervals : intervals + 1
  const h = (b - a) / m
  let s = 0
  for (let k = 0; k <= m; k++) {
    const p2 = newtonEvalDerivs(xs, coef, a + k * h)[2]
    s += (k === 0 || k === m ? 1 : k % 2 ? 4 : 2) * p2 * p2
  }
  return (s * h) / 3
}

/** Evalúa el spline (búsqueda binaria del tramo + Horner del cúbico). */
export function splineEval(pieces: readonly SplinePiece[], x: number): number {
  let lo = 0, hi = pieces.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (x > pieces[mid].x1) lo = mid + 1
    else hi = mid
  }
  const p = pieces[lo]
  const t = x - p.x0
  return p.a + t * (p.b + t * (p.c + t * p.d))
}

/** Función de Runge f(x) = 1/(1+25x²) */
export const runge = (x: number) => 1 / (1 + 25 * x * x)

/** n nodos equiespaciados en [a, b] */
export function equispaced(a: number, b: number, n: number): number[] {
  if (n === 1) return [(a + b) / 2]
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))
}

/** Derivada de la función de Runge: f'(x) = -50x / (1+25x²)² */
export const rungeDerivative = (x: number) => (-50 * x) / (1 + 25 * x * x) ** 2

/**
 * n nodos de CHEBYSHEV en [a, b]: x_k = (a+b)/2 + (b-a)/2 · cos((2k+1)π / 2n).
 * Se amontonan cerca de los extremos, justo donde el polinomio con nodos
 * equiespaciados oscila; así el error de interpolación se reparte mejor.
 */
export function chebyshevNodes(a: number, b: number, n: number): number[] {
  return Array.from({ length: n }, (_, k) => (a + b) / 2 + ((b - a) / 2) * Math.cos(((2 * k + 1) * Math.PI) / (2 * n))).sort((p, q) => p - q)
}

/**
 * Experimento de Runge: interpola f con n nodos (equiespaciados o de
 * Chebyshev) en [-1, 1] y mide el error máximo, en una malla fina, del
 * polinomio y del spline.
 */
export function rungeExperiment(n: number, samples = 2001, nodes: 'equi' | 'cheb' = 'equi') {
  const xs = nodes === 'cheb' ? chebyshevNodes(-1, 1, n) : equispaced(-1, 1, n)
  const ys = xs.map(runge)
  const coef = newtonCoefficients(xs, ys)
  const spline = naturalCubicSpline(xs, ys)
  let polyErr = 0, splineErr = 0
  for (const x of equispaced(-1, 1, samples)) {
    const fx = runge(x)
    polyErr = Math.max(polyErr, Math.abs(newtonEval(xs, coef, x) - fx))
    splineErr = Math.max(splineErr, Math.abs(splineEval(spline, x) - fx))
  }
  return { xs, ys, coef, spline, polyErr, splineErr }
}
