import { describe, expect, it } from 'vitest'
import {
  conicType, conicValue, fitConic, marchingSquares, ORBIT_X, ORBIT_Y, perturb, polyEval, polyFit, seededRandom,
} from './leastSquares'

describe('Ajuste de la demanda eléctrica', () => {
  const years = [2004, 2005, 2006, 2007, 2008, 2009, 2010]
  const demand = [74, 79, 80, 90, 105, 142, 122]
  it('ACEPTACIÓN: recta y = 10.5357x - 21046.32 y pronósticos', () => {
    const r = polyFit(years, demand, 1)
    expect(r.qr![1]).toBeCloseTo(10.5357, 4)
    expect(r.qr![0]).toBeCloseTo(-21046.32, 2)
    expect(polyEval(r.qr!, 2011)).toBeCloseTo(141.0, 1)
    expect(polyEval(r.qr!, 2012)).toBeCloseTo(151.54, 2)
    expect(r.normal![1]).toBeCloseTo(10.5357, 3)
  })
  it('cond(GᵀG) ≈ cond(G)²', () => {
    const r = polyFit(years, demand, 1)
    expect(r.condGtG / (r.condG * r.condG)).toBeCloseTo(1, 3)
  })
})

describe('Órbita del planeta', () => {
  it('ACEPTACIÓN: coeficientes de la cónica sin ruido (elipse)', () => {
    const k = fitConic(ORBIT_X, ORBIT_Y)
    expect(k.b).toBeCloseTo(-0.1436, 4)
    expect(k.c).toBeCloseTo(2.6356, 4)
    expect(k.d).toBeCloseTo(-0.5514, 4)
    expect(k.e).toBeCloseTo(-3.2229, 4)
    expect(k.f).toBeCloseTo(0.4329, 4)
    expect(conicType(k)).toBe('elipse')
  })
  it('perturbar los datos cambia la órbita', () => {
    const rand = seededRandom(42)
    const k0 = fitConic(ORBIT_X, ORBIT_Y)
    const k1 = fitConic(perturb(ORBIT_X, 0.005, rand), perturb(ORBIT_Y, 0.005, rand))
    expect(k1.b).not.toBeCloseTo(k0.b, 4)
  })
  it('marching squares traza un círculo', () => {
    const segs = marchingSquares((x, y) => x * x + y * y - 1, -2, 2, -2, 2, 60, 60)
    expect(segs.length).toBeGreaterThan(50)
    for (const [x1, y1] of segs) expect(Math.hypot(x1, y1)).toBeCloseTo(1, 2)
  })
  it('la cónica ajustada casi pasa por los datos', () => {
    const k = fitConic(ORBIT_X, ORBIT_Y)
    ORBIT_X.forEach((x, i) => expect(Math.abs(conicValue(k, x, ORBIT_Y[i]))).toBeLessThan(0.01))
  })
})

describe('Pseudoinversa en el ajuste', () => {
  it('con rango completo coincide con QR', () => {
    const r = polyFit([0, 1, 2, 3, 4], [1, 3, 2, 5, 4], 2)
    expect(r.rank).toBe(3)
    r.svd.forEach((c, i) => expect(c).toBeCloseTo(r.qr![i], 10))
  })
  it('sin rango completo QR no puede, pero la pseudoinversa sí', () => {
    // Solo 2 abscisas distintas y grado 2: G tiene rango 2 < 3
    const r = polyFit([1, 1, 2, 2], [1, 3, 2, 4], 2)
    expect(r.rank).toBe(2)
    expect(r.qr).toBeNull()
    expect(r.residualSVD).toBeCloseTo(2, 10) // ‖(−1, 1, −1, 1)‖
  })
})
