import { describe, expect, it } from 'vitest'
import {
  countFloats, fl, generateFloats, kahanSum, largestFloat, machineEpsilon,
  naiveSum, neumaierSum, smallestPositive, validateSystem,
} from './floats'

const F = { beta: 2, p: 3, m: -1, M: 1 }

describe('Sistema F(β,p,m,M)', () => {
  it('ACEPTACIÓN: F(2,3,-1,1) tiene 25 elementos y el mayor es 1.75', () => {
    const xs = generateFloats(F)
    expect(xs).toHaveLength(25)
    expect(countFloats(F)).toBe(25)
    expect(Math.max(...xs)).toBe(1.75)
    expect(largestFloat(F)).toBe(1.75)
  })
  it('menor positivo, épsilon y simetría', () => {
    const xs = generateFloats(F)
    expect(smallestPositive(F)).toBe(0.25)
    expect(Math.min(...xs.filter(x => x > 0))).toBe(0.25)
    expect(machineEpsilon(F)).toBe(0.25)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    expect(xs.includes(0)).toBe(true)
    expect(xs.map(x => 0 - x).sort((a, b) => a - b)).toEqual(xs)
  })
  it('en base 10 la cuenta coincide con la fórmula', () => {
    const s = { beta: 10, p: 2, m: -2, M: 2 }
    expect(generateFloats(s)).toHaveLength(countFloats(s))
    expect(countFloats(s)).toBe(2 * 9 * 10 * 5 + 1)
  })
  it('rechaza conjuntos demasiado grandes', () => {
    expect(() => generateFloats({ beta: 16, p: 6, m: -30, M: 30 })).toThrow()
  })
  it('valida parámetros', () => {
    expect(validateSystem(F)).toBeNull()
    expect(validateSystem({ beta: 1, p: 3, m: 0, M: 1 })).not.toBeNull()
    expect(validateSystem({ beta: 2, p: 3, m: 2, M: 1 })).not.toBeNull()
  })
})

describe('fl(x)', () => {
  const D = { beta: 10, p: 3, m: -5, M: 5 }
  it('trunca y redondea', () => {
    expect(fl(3.14159, D, 'truncate').value).toBeCloseTo(3.14, 12)
    expect(fl(2.71828, D, 'truncate').value).toBeCloseTo(2.71, 12)
    expect(fl(2.71828, D, 'nearest').value).toBeCloseTo(2.72, 12)
    expect(fl(-2.71828, D, 'nearest').value).toBeCloseTo(-2.72, 12)
    expect(fl(2.71828, D, 'nearest').digits).toEqual([2, 7, 2])
  })
  it('redondear 0.9996 pasa al siguiente exponente', () => {
    const r = fl(0.9996, D, 'nearest')
    expect(r.value).toBeCloseTo(1, 12)
    expect(r.exponent).toBe(1)
  })
  it('el error relativo de redondeo está acotado por ε/2', () => {
    for (const x of [1.234567, 98765.4, 0.000123456, 7.77777]) {
      expect(fl(x, D, 'nearest').relError).toBeLessThanOrEqual(machineEpsilon(D) / 2 + 1e-15)
      expect(fl(x, D, 'truncate').relError).toBeLessThan(machineEpsilon(D))
    }
  })
  it('overflow y underflow', () => {
    expect(fl(1e6, D, 'nearest').status).toBe('overflow')
    expect(fl(99999, D, 'nearest').status).toBe('overflow') // redondea a 1.00e5 → 0.1×10^6
    expect(fl(1e-7, D, 'nearest').status).toBe('underflow')
    expect(fl(0, D, 'nearest').status).toBe('zero')
  })
  it('los elementos de F son puntos fijos de fl', () => {
    for (const x of generateFloats(F)) expect(fl(x, F, 'nearest').value || 0).toBe(x || 0)
  })
})

describe('IEEE 754 (como Python)', () => {
  it('0.1 + 0.2 !== 0.3, 0.3*3 y absorción', () => {
    expect(0.1 + 0.2).not.toBe(0.3)
    expect(String(0.1 + 0.2)).toBe('0.30000000000000004')
    expect(String(0.3 * 3)).toBe('0.8999999999999999')
    expect(1e100 + 1e83).toBe(1e100)
  })
  it('ACEPTACIÓN: suma de [1e100, 10×1e83]', () => {
    const xs = [1e100, ...Array(10).fill(1e83)]
    expect(String(naiveSum(xs))).toBe('1e+100')
    expect(String(naiveSum([...xs].reverse()))).toBe('1.0000000000000002e+100')
    expect(String(neumaierSum(xs))).toBe('1.0000000000000002e+100')
    expect(String(kahanSum(xs))).toBe('1.0000000000000002e+100')
  })
})
