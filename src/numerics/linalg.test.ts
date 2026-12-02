import { describe, expect, it } from 'vitest'
import {
  cond2, gaussSolve, householderQR, leastSquaresNormal, leastSquaresQR, matMul, singularValues, transpose,
} from './linalg'

describe('Álgebra lineal', () => {
  const A = [[1, 1], [1, 2], [1, 3], [1, 4]]
  const b = [6, 5, 7, 10]
  it('QR de Householder: R triangular y ‖R‖ = ‖A‖ por columnas', () => {
    const { R } = householderQR(A)
    expect(R[1][0]).toBe(0)
    expect(R[2][1]).toBe(0)
    expect(Math.abs(R[0][0])).toBeCloseTo(2, 12) // ‖(1,1,1,1)‖
    // RᵀR = AᵀA
    const RtR = matMul(transpose(R), R), AtA = matMul(transpose(A), A)
    RtR.forEach((r, i) => r.forEach((v, j) => expect(v).toBeCloseTo(AtA[i][j], 10)))
  })
  it('mínimos cuadrados: QR y ecuaciones normales coinciden en un problema bien condicionado', () => {
    const x1 = leastSquaresQR(A, b), x2 = leastSquaresNormal(A, b)
    expect(x1[0]).toBeCloseTo(3.5, 12)
    expect(x1[1]).toBeCloseTo(1.4, 12)
    x1.forEach((v, i) => expect(v).toBeCloseTo(x2[i], 10))
  })
  it('Gauss con pivoteo', () => {
    const x = gaussSolve([[0, 1], [1, 1]], [1, 3])
    expect(x).toEqual([2, 1])
  })
  it('valores singulares y cond(GᵀG) = cond(G)²', () => {
    expect(singularValues([[3, 0], [0, 4], [0, 0]])).toEqual([4, 3])
    const c = cond2(A)
    expect(cond2(matMul(transpose(A), A))).toBeCloseTo(c * c, 8)
  })
})

import { iterativeSolve, pseudoInverse, pseudoInverseSolve, svd } from './linalg'

describe('SVD, pseudoinversa y métodos iterativos', () => {
  it('A = UΣVᵀ', () => {
    const A = [[2, 0, 1], [1, 3, 0], [0, 1, 4], [1, 1, 1]]
    const { U, sigma, V } = svd(A)
    A.forEach((row, i) => row.forEach((a, j) => {
      const v = sigma.reduce((s, sg, k) => s + U[i][k] * sg * V[j][k], 0)
      expect(v).toBeCloseTo(a, 10)
    }))
  })
  it('la pseudoinversa de una matriz invertible es su inversa', () => {
    const P = pseudoInverse([[4, 7], [2, 6]])
    const inv = [[0.6, -0.7], [-0.2, 0.4]]
    P.forEach((r, i) => r.forEach((v, j) => expect(v).toBeCloseTo(inv[i][j], 12)))
  })
  it('pseudoinversa de una matriz singular (rango 1) cumple A A⁺ A = A', () => {
    const A = [[1, 2], [2, 4]]
    const P = pseudoInverse(A)
    const AP = matMul(A, P), APA = matMul(AP, A)
    APA.forEach((r, i) => r.forEach((v, j) => expect(v).toBeCloseTo(A[i][j], 12)))
    expect(pseudoInverseSolve(A, [1, 2]).rank).toBe(1)
  })
  it('Jacobi y Gauss–Seidel sin guardar la matriz', () => {
    // A = tridiagonal(1, 4, 1) de tamaño 50, generada fila a fila; solución x = 1
    const n = 50
    const row = (i: number) => {
      const cols = [i], vals = [4]
      let rhs = 4
      if (i > 0) { cols.push(i - 1); vals.push(1); rhs += 1 }
      if (i < n - 1) { cols.push(i + 1); vals.push(1); rhs += 1 }
      return { cols, vals, rhs }
    }
    const j = iterativeSolve(n, row, 'jacobi')
    const gs = iterativeSolve(n, row, 'gaussSeidel')
    expect(j.converged && gs.converged).toBe(true)
    j.x.concat(gs.x).forEach(v => expect(v).toBeCloseTo(1, 10))
    expect(gs.iterations).toBeLessThan(j.iterations) // Gauss–Seidel converge más rápido
  })
})
