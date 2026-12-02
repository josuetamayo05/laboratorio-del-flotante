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
