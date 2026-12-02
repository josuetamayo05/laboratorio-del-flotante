import { describe, expect, it } from 'vitest'
import {
  bisection, bisectionTheoreticalIterations, correctDigits, newton, referenceRoot,
  regulaFalsi, secant,
} from './roots'

const opts = { tol: 1e-12, maxIter: 100 }

describe('Raíces', () => {
  const f = (x: number) => x * x - 2
  const df = (x: number) => 2 * x
  it('ACEPTACIÓN: x²-2 en [1,2] → 1.41421356…', () => {
    for (const r of [bisection(f, 1, 2, opts), regulaFalsi(f, 1, 2, opts), newton(f, df, 1.5, opts), secant(f, 1, 2, opts)]) {
      expect(r.converged).toBe(true)
      expect(r.root!).toBeCloseTo(Math.SQRT2, 10)
    }
  })
  it('ACEPTACIÓN: x² - log(10+x) → 1.5645919638 (x0 = 1.5)', () => {
    const g = (x: number) => x * x - Math.log(10 + x)
    const dg = (x: number) => 2 * x - 1 / (10 + x)
    expect(newton(g, dg, 1.5, opts).root!).toBeCloseTo(1.5645919638, 10)
    expect(bisection(g, 1, 2, opts).root!).toBeCloseTo(1.5645919638, 10)
    expect(secant(g, 1, 2, opts).root!).toBeCloseTo(1.5645919638, 10)
  })
  it('ACEPTACIÓN: 4cos(x) - e^x en [0,1] → 0.9047882179', () => {
    const h = (x: number) => 4 * Math.cos(x) - Math.exp(x)
    const dh = (x: number) => -4 * Math.sin(x) - Math.exp(x)
    expect(bisection(h, 0, 1, opts).root!).toBeCloseTo(0.9047882179, 10)
    expect(regulaFalsi(h, 0, 1, opts).root!).toBeCloseTo(0.9047882179, 10)
    expect(newton(h, dh, 0.5, opts).root!).toBeCloseTo(0.9047882179, 10)
  })
  it('bisección usa el número teórico de iteraciones', () => {
    const tol = 1e-6
    const N = bisectionTheoreticalIterations(1, 2, tol)
    expect(N).toBe(20)
    const r = bisection(f, 1, 2, { tol, ftol: 0, maxIter: 100 })
    expect(r.iterations).toBe(N)
    expect(Math.abs(r.root! - Math.SQRT2)).toBeLessThan(tol)
    // El primer punto medio es a + (b-a)/2
    expect(r.rows[0].x).toBe(1.5)
  })
  it('ACEPTACIÓN: Newton converge cuadráticamente (las cifras se duplican)', () => {
    const r = newton(f, df, 1, { tol: 1e-15, maxIter: 20 })
    const digits = r.rows.map(row => correctDigits(row.x, Math.SQRT2))
    // Cifras: ~1.2, ~2.6, ~5.8, ~11.8 → cada una ≈ el doble de la anterior
    for (let k = 1; k < 4; k++) expect(digits[k] / digits[k - 1]).toBeGreaterThan(1.8)
  })
  it('Newton es más rápido que bisección', () => {
    expect(newton(f, df, 1.5, opts).iterations).toBeLessThan(bisection(f, 1, 2, opts).iterations)
  })
  it('errores: sin cambio de signo, f\'=0, divergencia, NaN', () => {
    expect(bisection(f, 2, 3, opts).error).toMatch(/signo/)
    expect(regulaFalsi(f, 2, 3, opts).error).toMatch(/signo/)
    expect(newton(f, df, 0, opts).error).toMatch(/f'\(x\) = 0/)
    // arctan con x0 lejos diverge con Newton
    const r = newton(Math.atan, x => 1 / (1 + x * x), 3, opts)
    expect(r.converged).toBe(false)
    expect(r.error).toBeDefined()
    expect(bisection(Math.sqrt, -2, -1, opts).error).toMatch(/NaN/)
    // f(x) = 1 no tiene raíz: secante horizontal
    expect(secant(() => 1, 0, 1, opts).error).toBeDefined()
  })
  it('máximo de iteraciones', () => {
    const r = bisection(f, 1, 2, { tol: 1e-12, maxIter: 5 })
    expect(r.converged).toBe(false)
    expect(r.stopReason).toBe('maxIter')
    expect(r.iterations).toBe(5)
  })
  it('referenceRoot elige el resultado con menor |f|', () => {
    const rs = [bisection(f, 1, 2, { tol: 1e-3, maxIter: 50 }), newton(f, df, 1.5, opts)]
    expect(referenceRoot(f, rs)).toBeCloseTo(Math.SQRT2, 15)
  })
})

import { chord, dampedNewton, illinois } from './roots'

describe('Variantes de bisección y de Newton', () => {
  const f = (x: number) => x * x - 2, df = (x: number) => 2 * x
  const o = { tol: 1e-12, maxIter: 200 }
  it('Illinois no se estanca como Regula Falsi', () => {
    // x^10 − 1 en [0, 1.3]: Regula Falsi deja un extremo fijo mucho tiempo
    const g = (x: number) => x ** 10 - 1
    const rf = regulaFalsi(g, 0, 1.3, o), il = illinois(g, 0, 1.3, o)
    expect(il.root!).toBeCloseTo(1, 10)
    expect(il.iterations).toBeLessThan(rf.iterations / 3)
  })
  it('Newton amortiguado converge donde Newton diverge (arctan, x0 = 3)', () => {
    const dfa = (x: number) => 1 / (1 + x * x)
    expect(newton(Math.atan, dfa, 3, o).converged).toBe(false)
    const d = dampedNewton(Math.atan, dfa, 3, o)
    expect(d.converged).toBe(true)
    expect(Math.abs(d.root!)).toBeLessThan(1e-10)
    expect(d.rows[0].lambda).toBeLessThan(1)
  })
  it('la cuerda converge solo linealmente', () => {
    const c = chord(f, df, 1, o), n = newton(f, df, 1, o)
    expect(c.root!).toBeCloseTo(Math.SQRT2, 10)
    expect(c.iterations).toBeGreaterThan(3 * n.iterations)
  })
})
