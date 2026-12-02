import { describe, expect, it } from 'vitest'
import { largestRemainderSplit, naiveSplit } from './money'

describe('Reparto de un costo', () => {
  it('con flotantes la suma no da 100.00', () => {
    const parts = naiveSplit(100, [1, 1, 1])
    expect(parts).toEqual([33.33, 33.33, 33.33])
    expect(parts.reduce((s, p) => s + p, 0)).not.toBe(100)
  })
  it('mayor residuo: suma exacta en centavos', () => {
    expect(largestRemainderSplit(10000, [1, 1, 1])).toEqual([3334, 3333, 3333])
    const w = [19.99, 35.5, 44.51]
    const parts = largestRemainderSplit(10000, w)
    expect(parts.reduce((s, p) => s + p, 0)).toBe(10000)
  })
  it('el centavo extra va al de mayor residuo', () => {
    // exactos: 1666.67, 3333.33, 5000 → enteros 1666, 3333, 5000 (sobra 1) → al primero
    expect(largestRemainderSplit(10000, [1, 2, 3])).toEqual([1667, 3333, 5000])
  })
})
