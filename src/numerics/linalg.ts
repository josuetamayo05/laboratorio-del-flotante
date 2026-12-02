/**
 * Álgebra lineal densa mínima para mínimos cuadrados.
 * Las matrices son arreglos de filas: A[i][j].
 */

export type Matrix = number[][]
export type Vector = number[]

export const clone = (A: Matrix): Matrix => A.map(r => r.slice())

export function transpose(A: Matrix): Matrix {
  return A[0].map((_, j) => A.map(r => r[j]))
}

export function matMul(A: Matrix, B: Matrix): Matrix {
  const n = A.length, m = B[0].length, k = B.length
  const C: Matrix = Array.from({ length: n }, () => new Array(m).fill(0))
  for (let i = 0; i < n; i++)
    for (let t = 0; t < k; t++) {
      const a = A[i][t]
      for (let j = 0; j < m; j++) C[i][j] += a * B[t][j]
    }
  return C
}

export function matVec(A: Matrix, x: Vector): Vector {
  return A.map(r => r.reduce((s, a, j) => s + a * x[j], 0))
}

/** Sustitución hacia atrás para R x = b con R triangular superior n×n. O(n²). */
export function backSubstitution(R: Matrix, b: Vector): Vector {
  const n = b.length
  const x = new Array<number>(n)
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i]
    for (let j = i + 1; j < n; j++) s -= R[i][j] * x[j]
    if (R[i][i] === 0) throw new Error('La matriz es singular (rango deficiente).')
    x[i] = s / R[i][i]
  }
  return x
}

/**
 * Factorización QR por reflexiones de HOUSEHOLDER, aplicada a la vez a A
 * (m×n, m ≥ n) y al vector b.
 *
 * En el paso k se construye v tal que H_k = I - 2vvᵀ/(vᵀv) anula los
 * elementos de la columna k por debajo de la diagonal:
 *    v = x + sign(x_1)‖x‖ e_1   (el signo evita la cancelación catastrófica)
 * Al final A queda convertida en R y b en Qᵀb (Q nunca se forma).
 * Coste: O(2mn² - 2n³/3).
 */
export function householderQR(A: Matrix, b?: Vector): { R: Matrix; qtb?: Vector } {
  const R = clone(A)
  const qtb = b ? b.slice() : undefined
  const m = R.length, n = R[0].length
  for (let k = 0; k < Math.min(n, m - 1); k++) {
    // x = parte de la columna k desde la diagonal hacia abajo
    let norm = 0
    for (let i = k; i < m; i++) norm += R[i][k] * R[i][k]
    norm = Math.sqrt(norm)
    if (norm === 0) continue
    const alpha = R[k][k] >= 0 ? -norm : norm // nuevo valor de la diagonal
    const v = new Array<number>(m).fill(0)
    v[k] = R[k][k] - alpha
    for (let i = k + 1; i < m; i++) v[i] = R[i][k]
    let vv = 0
    for (let i = k; i < m; i++) vv += v[i] * v[i]
    if (vv === 0) continue
    // Aplicamos H = I - 2vvᵀ/vᵀv a las columnas j ≥ k:  col ← col - (2 vᵀcol / vᵀv) v
    for (let j = k; j < n; j++) {
      let s = 0
      for (let i = k; i < m; i++) s += v[i] * R[i][j]
      const f = (2 * s) / vv
      for (let i = k; i < m; i++) R[i][j] -= f * v[i]
    }
    if (qtb) {
      let s = 0
      for (let i = k; i < m; i++) s += v[i] * qtb[i]
      const f = (2 * s) / vv
      for (let i = k; i < m; i++) qtb[i] -= f * v[i]
    }
    // Limpiamos los ceros "exactos" bajo la diagonal
    R[k][k] = alpha
    for (let i = k + 1; i < m; i++) R[i][k] = 0
  }
  return { R, qtb }
}

/**
 * Mínimos cuadrados min ‖Ax - b‖₂ con QR:
 *   ‖Ax-b‖ = ‖QᵀAx - Qᵀb‖ = ‖Rx - Qᵀb‖  ⇒  resolver R₁ x = (Qᵀb)₁ (n×n).
 * No se forma AᵀA, así que el error depende de cond(A) y no de cond(A)².
 */
export function leastSquaresQR(A: Matrix, b: Vector): Vector {
  const n = A[0].length
  const { R, qtb } = householderQR(A, b)
  return backSubstitution(R.slice(0, n).map(r => r.slice(0, n)), qtb!.slice(0, n))
}

/** Eliminación gaussiana con pivoteo parcial para A x = b (n×n). O(n³). */
export function gaussSolve(A: Matrix, b: Vector): Vector {
  const n = A.length
  const M = A.map((r, i) => [...r, b[i]])
  for (let k = 0; k < n; k++) {
    // Pivote: el mayor |M[i][k]| con i ≥ k
    let p = k
    for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i
    if (M[p][k] === 0) throw new Error('Sistema singular.')
    ;[M[k], M[p]] = [M[p], M[k]]
    for (let i = k + 1; i < n; i++) {
      const f = M[i][k] / M[k][k]
      for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j]
    }
  }
  return backSubstitution(M.map(r => r.slice(0, n)), M.map(r => r[n]))
}

/**
 * Mínimos cuadrados por ECUACIONES NORMALES: (AᵀA) x = Aᵀb.
 * Es más barato, pero cond(AᵀA) = cond(A)², así que se pierden el doble de
 * cifras significativas.
 */
export function leastSquaresNormal(A: Matrix, b: Vector): Vector {
  const At = transpose(A)
  return gaussSolve(matMul(At, A), matVec(At, b))
}

/**
 * SVD por el método de Jacobi de un lado (Hestenes): A = U Σ Vᵀ.
 * Se aplican rotaciones a pares de columnas de A (y las mismas a V) hasta que
 * todas las columnas sean ortogonales. Entonces σ_j = ‖columna j‖ y
 * u_j = columna j / σ_j. Es muy preciso porque nunca forma AᵀA.
 * Devuelve σ ordenados de mayor a menor, con U (m×n) y V (n×n) a juego.
 */
export function svd(A: Matrix, sweeps = 60): { U: Matrix; sigma: number[]; V: Matrix } {
  const W = clone(A)
  const m = W.length, n = W[0].length
  const V: Matrix = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))
  for (let sweep = 0; sweep < sweeps; sweep++) {
    let off = 0
    for (let p = 0; p < n - 1; p++)
      for (let q = p + 1; q < n; q++) {
        let alpha = 0, beta = 0, gamma = 0
        for (let i = 0; i < m; i++) {
          alpha += W[i][p] * W[i][p]
          beta += W[i][q] * W[i][q]
          gamma += W[i][p] * W[i][q]
        }
        if (gamma === 0 || alpha === 0 || beta === 0) continue
        off = Math.max(off, Math.abs(gamma) / Math.sqrt(alpha * beta))
        // Rotación de Jacobi que hace ortogonales las columnas p y q
        const zeta = (beta - alpha) / (2 * gamma)
        const t = Math.sign(zeta || 1) / (Math.abs(zeta) + Math.sqrt(1 + zeta * zeta))
        const c = 1 / Math.sqrt(1 + t * t)
        const s = c * t
        for (let i = 0; i < m; i++) {
          const wp = W[i][p], wq = W[i][q]
          W[i][p] = c * wp - s * wq
          W[i][q] = s * wp + c * wq
        }
        for (let i = 0; i < n; i++) {
          const vp = V[i][p], vq = V[i][q]
          V[i][p] = c * vp - s * vq
          V[i][q] = s * vp + c * vq
        }
      }
    if (off < 1e-15) break
  }
  // Normas de las columnas = valores singulares
  const cols = Array.from({ length: n }, (_, j) => {
    let s2 = 0
    for (let i = 0; i < m; i++) s2 += W[i][j] * W[i][j]
    return { j, sigma: Math.sqrt(s2) }
  }).sort((a, b) => b.sigma - a.sigma)
  const sigma = cols.map(c => c.sigma)
  const U: Matrix = Array.from({ length: m }, (_, i) => cols.map(({ j, sigma: sg }) => (sg > 0 ? W[i][j] / sg : 0)))
  const Vs: Matrix = Array.from({ length: n }, (_, i) => cols.map(({ j }) => V[i][j]))
  return { U, sigma, V: Vs }
}

/** Valores singulares de A, de mayor a menor. */
export function singularValues(A: Matrix): number[] {
  return svd(A).sigma
}

/**
 * PSEUDOINVERSA (Moore–Penrose): A⁺ = V Σ⁺ Uᵀ, donde Σ⁺ invierte solo los
 * σ_i "no nulos" (mayores que rtol·σ_max). Existe para CUALQUIER matriz:
 * cuadrada o rectangular, invertible o singular.
 * Aquí se aplica directamente a b: x = A⁺b = Σ_i (u_iᵀ b / σ_i) v_i,
 * sin formar A⁺. Si A tiene rango completo da la misma solución de mínimos
 * cuadrados que QR; si no, da la de norma mínima.
 */
export function pseudoInverseSolve(A: Matrix, b: Vector, rtol = 1e-12): { x: Vector; rank: number } {
  const { U, sigma, V } = svd(A)
  const n = V.length
  const x = new Array<number>(n).fill(0)
  let rank = 0
  for (let k = 0; k < sigma.length; k++) {
    if (sigma[k] <= rtol * sigma[0]) continue // σ ≈ 0: no se invierte
    rank++
    let ub = 0
    for (let i = 0; i < U.length; i++) ub += U[i][k] * b[i]
    const coef = ub / sigma[k]
    for (let i = 0; i < n; i++) x[i] += coef * V[i][k]
  }
  return { x, rank }
}

/** Pseudoinversa explícita A⁺ = V Σ⁺ Uᵀ (n×m). */
export function pseudoInverse(A: Matrix, rtol = 1e-12): Matrix {
  const { U, sigma, V } = svd(A)
  const n = V.length, m = U.length
  const P: Matrix = Array.from({ length: n }, () => new Array(m).fill(0))
  for (let k = 0; k < sigma.length; k++) {
    if (sigma[k] <= rtol * sigma[0]) continue
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) P[i][j] += (V[i][k] * U[j][k]) / sigma[k]
  }
  return P
}

/** Fila de una matriz que se calcula al vuelo: solo sus elementos no nulos. */
export interface MatrixFreeRow {
  cols: number[]
  vals: number[]
  rhs: number
}

export interface IterativeResult {
  x: Vector
  iterations: number
  converged: boolean
  /** ‖x_{k+1} - x_k‖_∞ en cada iteración */
  history: number[]
}

/**
 * Métodos ITERATIVOS de JACOBI y GAUSS–SEIDEL SIN GUARDAR LA MATRIZ.
 * `row(i)` genera la fila i (sus a_ij no nulos y b_i) cuando hace falta y
 * luego se descarta: en memoria solo vive el vector x (Jacobi: x y x_nuevo).
 *   Jacobi:        x_i ← (b_i - Σ_{j≠i} a_ij x_j^(viejo)) / a_ii
 *   Gauss–Seidel:  igual, pero usando los x_j ya actualizados en esta pasada.
 * Convergen, por ejemplo, si A es estrictamente diagonal dominante.
 */
export function iterativeSolve(
  n: number,
  row: (i: number) => MatrixFreeRow,
  method: 'jacobi' | 'gaussSeidel',
  { tol = 1e-12, maxIter = 1000, x0 }: { tol?: number; maxIter?: number; x0?: Vector } = {},
): IterativeResult {
  const x = x0 ? x0.slice() : new Array<number>(n).fill(0)
  const history: number[] = []
  for (let k = 1; k <= maxIter; k++) {
    const source = method === 'jacobi' ? x.slice() : x // Jacobi lee la iteración anterior
    let change = 0
    for (let i = 0; i < n; i++) {
      const { cols, vals, rhs } = row(i)
      let diag = 0
      let s = rhs
      for (let t = 0; t < cols.length; t++) {
        if (cols[t] === i) diag = vals[t]
        else s -= vals[t] * source[cols[t]]
      }
      if (diag === 0) throw new Error(`a_${i}${i} = 0: el método no está definido.`)
      const xi = s / diag
      change = Math.max(change, Math.abs(xi - x[i]))
      x[i] = xi
    }
    history.push(change)
    if (!Number.isFinite(change)) return { x, iterations: k, converged: false, history }
    if (change < tol * Math.max(1, ...x.map(Math.abs))) return { x, iterations: k, converged: true, history }
  }
  return { x, iterations: maxIter, converged: false, history }
}

/** Número de condición en norma 2: cond(A) = σ_max / σ_min. */
export function cond2(A: Matrix): number {
  const s = singularValues(A)
  const min = s[s.length - 1]
  return min === 0 ? Infinity : s[0] / min
}
