/**
 * Ajustes por mínimos cuadrados: polinomio y cónica (órbita de un planeta).
 */
import { cond2, leastSquaresNormal, leastSquaresQR, matMul, pseudoInverseSolve, transpose, type Matrix } from './linalg'

/** Matriz de Vandermonde G[i] = [1, x_i, x_i², …, x_i^grado] */
export function vandermonde(xs: readonly number[], degree: number): Matrix {
  return xs.map(x => Array.from({ length: degree + 1 }, (_, j) => x ** j))
}

/** Evalúa a0 + a1 x + … con Horner */
export function polyEval(coef: readonly number[], x: number): number {
  let s = 0
  for (let i = coef.length - 1; i >= 0; i--) s = s * x + coef[i]
  return s
}

export interface PolyFitResult {
  /** Coeficientes por QR (de menor a mayor grado); null si G no tiene rango completo */
  qr: number[] | null
  qrError?: string
  /** Coeficientes por la pseudoinversa G⁺ = VΣ⁺Uᵀ (SVD): siempre existe */
  svd: number[]
  /** Rango numérico de G (número de σ no nulos) */
  rank: number
  /** Coeficientes por ecuaciones normales */
  normal: number[] | null
  normalError?: string
  condG: number
  condGtG: number
  /** Residuo ‖Gx - y‖₂ de cada método */
  residualQR: number
  residualNormal: number
  residualSVD: number
}

function residual(G: Matrix, coef: number[], y: readonly number[]): number {
  let s = 0
  for (let i = 0; i < G.length; i++) {
    const r = G[i].reduce((acc, g, j) => acc + g * coef[j], 0) - y[i]
    s += r * r
  }
  return Math.sqrt(s)
}

/**
 * Ajuste polinomial de grado dado por tres caminos:
 *  - QR de Householder (el recomendado),
 *  - ecuaciones normales (rápido, pero eleva al cuadrado la condición),
 *  - pseudoinversa con la SVD (funciona incluso si G no tiene rango completo:
 *    da la solución de norma mínima).
 */
export function polyFit(xs: readonly number[], ys: readonly number[], degree: number): PolyFitResult {
  if (xs.length < 1) throw new Error('Hacen falta datos.')
  const G = vandermonde(xs, degree)
  const { x: svdCoef, rank } = pseudoInverseSolve(G, ys.slice())
  let qr: number[] | null = null
  let qrError: string | undefined
  if (rank < degree + 1) {
    qrError = `G tiene rango ${rank} < ${degree + 1}: R tiene ceros en la diagonal y QR no puede despejar.`
  } else {
    try {
      qr = leastSquaresQR(G, ys.slice())
    } catch (e) {
      qrError = (e as Error).message
    }
  }
  let normal: number[] | null = null
  let normalError: string | undefined
  try {
    normal = leastSquaresNormal(G, ys.slice())
    if (!normal.every(Number.isFinite)) throw new Error('Resultado no finito.')
  } catch (e) {
    normal = null
    normalError = (e as Error).message
  }
  return {
    qr,
    qrError,
    svd: svdCoef,
    rank,
    normal,
    normalError,
    condG: cond2(G),
    condGtG: cond2(matMul(transpose(G), G)),
    residualQR: qr ? residual(G, qr, ys) : NaN,
    residualNormal: normal ? residual(G, normal, ys) : NaN,
    residualSVD: residual(G, svdCoef, ys),
  }
}

/** Datos de la órbita (ejercicio clásico de mínimos cuadrados). */
export const ORBIT_X = [1.02, 0.95, 0.87, 0.77, 0.67, 0.56, 0.44, 0.3, 0.16, 0.01]
export const ORBIT_Y = [0.39, 0.32, 0.27, 0.22, 0.18, 0.15, 0.13, 0.12, 0.13, 0.15]

/** Coeficientes de x² + b·xy + c·y² + d·x + e·y + f = 0 */
export interface Conic {
  b: number
  c: number
  d: number
  e: number
  f: number
}

/**
 * Ajuste de la cónica: cada punto da una ecuación lineal en (b,c,d,e,f)
 *    b·(xy) + c·(y²) + d·x + e·y + f = -x²
 * Con 10 puntos y 5 incógnitas es un sistema sobredeterminado 10×5 → QR.
 */
/** Matriz del sistema de la cónica: fila i = [x_i·y_i, y_i², x_i, y_i, 1] */
export function conicMatrix(xs: readonly number[], ys: readonly number[]): Matrix {
  return xs.map((x, i) => [x * ys[i], ys[i] * ys[i], x, ys[i], 1])
}

export function fitConic(xs: readonly number[], ys: readonly number[]): Conic {
  const A = conicMatrix(xs, ys)
  const rhs = xs.map(x => -x * x)
  const [b, c, d, e, f] = leastSquaresQR(A, rhs)
  return { b, c, d, e, f }
}

export function conicValue(k: Conic, x: number, y: number): number {
  return x * x + k.b * x * y + k.c * y * y + k.d * x + k.e * y + k.f
}

/** Discriminante b² - 4ac (aquí a = 1): < 0 elipse, = 0 parábola, > 0 hipérbola */
export function conicType(k: Conic): 'elipse' | 'parábola' | 'hipérbola' {
  const disc = k.b * k.b - 4 * k.c
  if (Math.abs(disc) < 1e-12) return 'parábola'
  return disc < 0 ? 'elipse' : 'hipérbola'
}

/** Segmento [x1, y1, x2, y2] */
export type Segment = [number, number, number, number]

/**
 * MARCHING SQUARES: dibuja la curva implícita F(x,y) = 0.
 * Se evalúa F en una malla; en cada celda, si F cambia de signo entre dos
 * esquinas, la curva cruza esa arista. El punto de cruce se estima por
 * interpolación lineal y se unen los cruces con segmentos.
 * Coste: O(nx·ny).
 */
export function marchingSquares(
  F: (x: number, y: number) => number,
  xmin: number, xmax: number, ymin: number, ymax: number,
  nx: number, ny: number,
): Segment[] {
  const dx = (xmax - xmin) / nx, dy = (ymax - ymin) / ny
  // Valores de F en los nodos de la malla
  const v: number[][] = []
  for (let j = 0; j <= ny; j++) {
    const row: number[] = []
    for (let i = 0; i <= nx; i++) row.push(F(xmin + i * dx, ymin + j * dy))
    v.push(row)
  }
  const segs: Segment[] = []
  // Punto de cruce sobre la arista entre (x1,y1,f1) y (x2,y2,f2)
  const lerp = (x1: number, y1: number, f1: number, x2: number, y2: number, f2: number): [number, number] => {
    const t = f1 / (f1 - f2)
    return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)]
  }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x0 = xmin + i * dx, y0 = ymin + j * dy, x1 = x0 + dx, y1 = y0 + dy
      // Esquinas en orden: abajo-izq, abajo-der, arriba-der, arriba-izq
      const f00 = v[j][i], f10 = v[j][i + 1], f11 = v[j + 1][i + 1], f01 = v[j + 1][i]
      const pts: [number, number][] = []
      if ((f00 > 0) !== (f10 > 0)) pts.push(lerp(x0, y0, f00, x1, y0, f10)) // abajo
      if ((f10 > 0) !== (f11 > 0)) pts.push(lerp(x1, y0, f10, x1, y1, f11)) // derecha
      if ((f11 > 0) !== (f01 > 0)) pts.push(lerp(x1, y1, f11, x0, y1, f01)) // arriba
      if ((f01 > 0) !== (f00 > 0)) pts.push(lerp(x0, y1, f01, x0, y0, f00)) // izquierda
      if (pts.length === 2) segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]])
      else if (pts.length === 4) {
        // Caso ambiguo (silla): decidimos con el valor del centro
        const center = (f00 + f10 + f11 + f01) / 4
        if ((center > 0) === (f00 > 0)) {
          segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]])
          segs.push([pts[2][0], pts[2][1], pts[3][0], pts[3][1]])
        } else {
          segs.push([pts[0][0], pts[0][1], pts[3][0], pts[3][1]])
          segs.push([pts[1][0], pts[1][1], pts[2][0], pts[2][1]])
        }
      }
    }
  return segs
}

/** Añade ruido uniforme en [-amp, amp] a cada dato. `rand` permite fijar la semilla en pruebas. */
export function perturb(values: readonly number[], amp: number, rand: () => number = Math.random): number[] {
  return values.map(v => v + amp * (2 * rand() - 1))
}

/** Generador pseudoaleatorio reproducible (mulberry32) para las pruebas. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
