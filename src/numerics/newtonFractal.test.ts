import { describe, expect, it } from 'vitest'
import { hornerComplex, newtonFromPoint, polynomialRoots, renderNewtonFractal } from './newtonFractal'

const Z3 = [1, 0, 0, -1]

describe('Fractal de Newton', () => {
  it('Horner complejo evalúa p y p\'', () => {
    // p(i) = i³ - 1 = -i - 1 ; p'(i) = 3i² = -3
    const [pr, pi, dr, di] = hornerComplex(Z3, 0, 1)
    expect([pr, pi, dr, di]).toEqual([-1, -1, -3, 0])
  })
  it('Durand–Kerner halla las raíces cúbicas de la unidad', () => {
    const roots = polynomialRoots(Z3)
    for (const [r, i] of roots) {
      const [pr, pi] = hornerComplex(Z3, r, i)
      expect(Math.hypot(pr, pi)).toBeLessThan(1e-12)
    }
    const real = roots.find(([r, i]) => Math.abs(i) < 1e-9)!
    expect(real[0]).toBeCloseTo(1, 12)
  })
  it('z³-2z+2: la raíz real es ≈ -1.7693 y desde 0 hay un ciclo 0→1→0', () => {
    const p = [1, 0, -2, 2]
    const roots = polynomialRoots(p)
    expect(roots.some(([r, i]) => Math.abs(i) < 1e-9 && Math.abs(r + 1.7692923542) < 1e-8)).toBe(true)
    expect(newtonFromPoint(p, roots, 0, 0, 50).root).toBe(-1)
  })
  it('un punto cercano a 1 converge a la raíz 1 en pocas iteraciones', () => {
    const roots = polynomialRoots(Z3)
    const idx = roots.findIndex(([r, i]) => Math.abs(r - 1) < 1e-9 && Math.abs(i) < 1e-9)
    const res = newtonFromPoint(Z3, roots, 1.2, 0.1, 50)
    expect(res.root).toBe(idx)
    expect(res.iterations).toBeLessThan(8)
  })
  it('renderiza una imagen RGBA del tamaño correcto', () => {
    const img = renderNewtonFractal({
      coeffs: Z3, roots: polynomialRoots(Z3), width: 8, height: 6, cx: 0, cy: 0, span: 4,
      maxIter: 30, palette: [[255, 0, 0], [0, 255, 0], [0, 0, 255]],
    })
    expect(img.length).toBe(8 * 6 * 4)
    for (let i = 3; i < img.length; i += 4) expect(img[i]).toBe(255)
  })
})
