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

import {
  chebyshevNodes, clampedCubicSpline, naturalSplineMomentsIterative, newtonEvalDerivs, polyBendingEnergy,
  rungeDerivative, splineBendingEnergy,
} from './interpolation'

describe('Más sobre splines', () => {
  const xs = [0, 1, 2, 3], ys = [1, 1, 0, 10]
  it('Gauss–Seidel y Jacobi sin matriz dan las mismas M_i que Thomas', () => {
    const exact = [0, -6, 18, 0] // del spline de la clase
    for (const m of ['jacobi', 'gaussSeidel'] as const) {
      const r = naturalSplineMomentsIterative(xs, ys, m)
      expect(r.converged).toBe(true)
      r.M.forEach((v, i) => expect(v).toBeCloseTo(exact[i], 9))
    }
  })
  it('spline sujeto respeta las pendientes en los extremos', () => {
    const s = clampedCubicSpline(xs, ys, 2, -1)
    expect(s[0].b).toBeCloseTo(2, 12)
    const last = s[s.length - 1], h = last.x1 - last.x0
    expect(last.b + 2 * last.c * h + 3 * last.d * h * h).toBeCloseTo(-1, 10)
    s.forEach((p, i) => expect(splineEval(s, p.x0)).toBeCloseTo(ys[i], 12))
  })
  it('el spline natural tiene la menor energía de flexión ∫ s″²', () => {
    const nat = splineBendingEnergy(naturalCubicSpline(xs, ys))
    for (const [d0, dn] of [[0, 0], [1, 5], [-2, 20], [0.5, 14]]) {
      expect(nat).toBeLessThan(splineBendingEnergy(clampedCubicSpline(xs, ys, d0, dn)))
    }
    const coef = newtonCoefficients(xs, ys)
    expect(nat).toBeLessThan(polyBendingEnergy(xs, coef, 0, 3))
    // Energía exacta del natural: ∫ (−6x)² en [0,1] + ∫ (−6+24t)² + ∫ (18−18t)² = 12 + 84 + 108
    expect(nat).toBeCloseTo(204, 10)
  })
  it('Horner generalizado da p, p′ y p″', () => {
    const coef = newtonCoefficients([1, 2, 3, 4], [2, 1, 6, 47]) // 5x³−27x²+45x−21
    const [p, d1, d2] = newtonEvalDerivs([1, 2, 3, 4], coef, 2.5)
    expect(p).toBeCloseTo(5 * 15.625 - 27 * 6.25 + 45 * 2.5 - 21, 10)
    expect(d1).toBeCloseTo(15 * 6.25 - 54 * 2.5 + 45, 10)
    expect(d2).toBeCloseTo(30 * 2.5 - 54, 10)
  })
  it('con nodos de Chebyshev el polinomio ya no sufre el fenómeno de Runge', () => {
    const cheb = chebyshevNodes(-1, 1, 5)
    expect(cheb[0]).toBeCloseTo(-Math.cos(Math.PI / 10), 12)
    const e = rungeExperiment(21, 2001, 'equi'), c = rungeExperiment(21, 2001, 'cheb')
    expect(c.polyErr).toBeLessThan(0.1)
    expect(e.polyErr / c.polyErr).toBeGreaterThan(100)
    expect(rungeDerivative(0.2)).toBeCloseTo(-10 / 4, 12)
  })
})
