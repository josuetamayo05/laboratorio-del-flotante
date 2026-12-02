import { describe, expect, it } from 'vitest'
import {
  dividedDifferences, naturalCubicSpline, newtonCoefficients, newtonEval, newtonToMonomial,
  rungeExperiment, splineEval, thomas,
} from './interpolation'

describe('Interpolación de Newton', () => {
  const xs = [1, 2, 3, 4], ys = [2, 1, 6, 47]
  it('ACEPTACIÓN: (1,2),(2,1),(3,6),(4,47) → 5x³-27x²+45x-21', () => {
    const coef = newtonCoefficients(xs, ys)
    expect(coef).toEqual([2, -1, 3, 5])
    const mono = newtonToMonomial(xs, coef)
    expect(mono.map(c => Math.round(c * 1e9) / 1e9)).toEqual([-21, 45, -27, 5])
  })
  it('tabla de diferencias divididas', () => {
    expect(dividedDifferences(xs, ys)).toEqual([[2, 1, 6, 47], [-1, 5, 41], [3, 18], [5]])
  })
  it('Horner interpola los nodos', () => {
    const coef = newtonCoefficients(xs, ys)
    xs.forEach((x, i) => expect(newtonEval(xs, coef, x)).toBeCloseTo(ys[i], 12))
    expect(newtonEval(xs, coef, 0)).toBeCloseTo(-21, 12)
  })
  it('nodos repetidos dan error', () => {
    expect(() => newtonCoefficients([1, 1], [0, 1])).toThrow()
  })
})

describe('Spline cúbico natural', () => {
  it('Thomas resuelve un sistema tridiagonal', () => {
    // [2 1 0; 1 2 1; 0 1 2] u = [4 8 8] → u = [1 2 3]
    const u = thomas([0, 1, 1], [2, 2, 2], [1, 1, 0], [4, 8, 8])
    u.forEach((v, i) => expect(v).toBeCloseTo(i + 1, 12))
  })
  it('ACEPTACIÓN: (0,1),(1,1),(2,0),(3,10) → tramos conocidos', () => {
    const s = naturalCubicSpline([0, 1, 2, 3], [1, 1, 0, 10])
    const round = (v: number) => Math.round(v * 1e9) / 1e9 + 0
    expect(s.map(p => [p.a, p.b, p.c, p.d].map(round))).toEqual([
      [1, 1, 0, -1], // 1 + x - x³
      [1, -2, -3, 4], // 1 - 2(x-1) - 3(x-1)² + 4(x-1)³
      [0, 4, 9, -3], // 4(x-2) + 9(x-2)² - 3(x-2)³
    ])
    expect(splineEval(s, 0.5)).toBeCloseTo(1 + 0.5 - 0.125, 12)
    expect(splineEval(s, 2.5)).toBeCloseTo(4 * 0.5 + 9 * 0.25 - 3 * 0.125, 12)
  })
  it('con 2 puntos el spline es la recta', () => {
    const s = naturalCubicSpline([0, 2], [1, 5])
    expect(splineEval(s, 1)).toBeCloseTo(3, 12)
  })
})

describe('Fenómeno de Runge', () => {
  it('el polinomio empeora al subir n y el spline mejora', () => {
    const r11 = rungeExperiment(11), r21 = rungeExperiment(21)
    expect(r21.polyErr).toBeGreaterThan(r11.polyErr)
    expect(r21.polyErr).toBeGreaterThan(10)
    expect(r21.splineErr).toBeLessThan(r11.splineErr)
    expect(r21.splineErr).toBeLessThan(0.05)
  })
})
