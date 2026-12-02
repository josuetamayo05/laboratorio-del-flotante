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
 * Valores singulares por el método de Jacobi de un lado (Hestenes).
 * Se aplican rotaciones a pares de columnas hasta que todas sean ortogonales;
 * entonces las normas de las columnas son los valores singulares.
 * Es muy preciso (no forma AᵀA). Devuelve σ ordenados de mayor a menor.
 */
export function singularValues(A: Matrix, sweeps = 60): number[] {
  const U = clone(A)
  const m = U.length, n = U[0].length
  for (let sweep = 0; sweep < sweeps; sweep++) {
    let off = 0
    for (let p = 0; p < n - 1; p++)
      for (let q = p + 1; q < n; q++) {
        let alpha = 0, beta = 0, gamma = 0
        for (let i = 0; i < m; i++) {
          alpha += U[i][p] * U[i][p]
          beta += U[i][q] * U[i][q]
          gamma += U[i][p] * U[i][q]
        }
        if (gamma === 0) continue
        off = Math.max(off, Math.abs(gamma) / Math.sqrt(alpha * beta))
        // Rotación que hace ortogonales las columnas p y q
        const zeta = (beta - alpha) / (2 * gamma)
        const t = Math.sign(zeta || 1) / (Math.abs(zeta) + Math.sqrt(1 + zeta * zeta))
        const c = 1 / Math.sqrt(1 + t * t)
        const s = c * t
        for (let i = 0; i < m; i++) {
          const up = U[i][p], uq = U[i][q]
          U[i][p] = c * up - s * uq
          U[i][q] = s * up + c * uq
        }
      }
    if (off < 1e-15) break
  }
  const sigma: number[] = []
  for (let j = 0; j < n; j++) {
    let s = 0
    for (let i = 0; i < m; i++) s += U[i][j] * U[i][j]
    sigma.push(Math.sqrt(s))
  }
  return sigma.sort((a, b) => b - a)
}

/** Número de condición en norma 2: cond(A) = σ_max / σ_min. */
export function cond2(A: Matrix): number {
  const s = singularValues(A)
  const min = s[s.length - 1]
  return min === 0 ? Infinity : s[0] / min
}
