/**
 * Método de Newton en el plano complejo:  z_{k+1} = z_k - p(z_k) / p'(z_k).
 *
 * Para cada píxel (un z0 inicial) se itera hasta que z_k esté a menos de
 * `tolRoot` de alguna raíz. Se pinta con el color de esa raíz y un brillo
 * que baja con el número de iteraciones. Si no converge, negro.
 */

/** Número complejo como par [re, im] */
export type Complex = [number, number]

/** Polinomio con coeficientes REALES, de mayor a menor grado: [a_n, …, a_0] */
export type RealPoly = number[]

/** Evalúa p(z) y p'(z) a la vez con Horner (O(n) operaciones complejas). */
export function hornerComplex(coeffs: RealPoly, zr: number, zi: number): [number, number, number, number] {
  // p = valor del polinomio, d = valor de la derivada
  let pr = coeffs[0], pi = 0
  let dr = 0, di = 0
  for (let k = 1; k < coeffs.length; k++) {
    // d = d·z + p   (regla de Horner para la derivada)
    const ndr = dr * zr - di * zi + pr
    const ndi = dr * zi + di * zr + pi
    dr = ndr; di = ndi
    // p = p·z + a_k
    const npr = pr * zr - pi * zi + coeffs[k]
    const npi = pr * zi + pi * zr
    pr = npr; pi = npi
  }
  return [pr, pi, dr, di]
}

/**
 * Raíces de un polinomio por el método de Durand–Kerner (Weierstrass):
 * todas las raíces se refinan a la vez con
 *     z_i ← z_i - p(z_i) / ∏_{j≠i} (z_i - z_j)
 */
export function polynomialRoots(coeffs: RealPoly, iters = 500): Complex[] {
  const n = coeffs.length - 1
  const lead = coeffs[0]
  const monic = coeffs.map(c => c / lead)
  // Puntos iniciales clásicos: potencias de (0.4 + 0.9i)
  const z: Complex[] = []
  let wr = 1, wi = 0
  for (let i = 0; i < n; i++) {
    z.push([wr, wi])
    const t = wr * 0.4 - wi * 0.9
    wi = wr * 0.9 + wi * 0.4
    wr = t
  }
  for (let it = 0; it < iters; it++) {
    let maxChange = 0
    for (let i = 0; i < n; i++) {
      const [pr, pi] = hornerComplex(monic, z[i][0], z[i][1])
      // denominador ∏ (z_i - z_j)
      let qr = 1, qi = 0
      for (let j = 0; j < n; j++) {
        if (j === i) continue
        const ar = z[i][0] - z[j][0], ai = z[i][1] - z[j][1]
        const t = qr * ar - qi * ai
        qi = qr * ai + qi * ar
        qr = t
      }
      const den = qr * qr + qi * qi
      const cr = (pr * qr + pi * qi) / den
      const ci = (pi * qr - pr * qi) / den
      z[i] = [z[i][0] - cr, z[i][1] - ci]
      maxChange = Math.max(maxChange, Math.hypot(cr, ci))
    }
    if (maxChange < 1e-15) break
  }
  return z
}

export interface NewtonPixelResult {
  /** Índice de la raíz a la que converge, o -1 si no converge */
  root: number
  iterations: number
}

/** Itera Newton desde z0 y dice a qué raíz llegó y en cuántas iteraciones. */
export function newtonFromPoint(
  coeffs: RealPoly,
  roots: Complex[],
  zr: number,
  zi: number,
  maxIter: number,
  tolRoot = 1e-6,
): NewtonPixelResult {
  const tol2 = tolRoot * tolRoot
  for (let k = 0; k <= maxIter; k++) {
    for (let r = 0; r < roots.length; r++) {
      const dx = zr - roots[r][0], dy = zi - roots[r][1]
      if (dx * dx + dy * dy < tol2) return { root: r, iterations: k }
    }
    const [pr, pi, dr, di] = hornerComplex(coeffs, zr, zi)
    const den = dr * dr + di * di
    if (den === 0) return { root: -1, iterations: k } // p'(z) = 0: Newton no está definido
    // z ← z - p/p'   (división compleja)
    zr -= (pr * dr + pi * di) / den
    zi -= (pi * dr - pr * di) / den
    if (!Number.isFinite(zr) || !Number.isFinite(zi)) return { root: -1, iterations: k }
  }
  return { root: -1, iterations: maxIter }
}

export interface FractalParams {
  coeffs: RealPoly
  roots: Complex[]
  width: number
  height: number
  /** Ventana del plano complejo: centro y ancho (el alto sale de la proporción) */
  cx: number
  cy: number
  span: number
  maxIter: number
  /** Colores RGB de cada raíz */
  palette: [number, number, number][]
}

/**
 * Genera la imagen RGBA del fractal. Coste: O(ancho · alto · maxIter · n).
 * Brillo = 1 - 0.85·(k / maxIter)^0.5: converger rápido → color vivo.
 */
export function renderNewtonFractal(params: FractalParams): Uint8ClampedArray {
  const { coeffs, roots, width, height, cx, cy, span, maxIter, palette } = params
  const out = new Uint8ClampedArray(width * height * 4)
  const scale = span / width // unidades del plano por píxel
  for (let py = 0; py < height; py++) {
    const zi = cy + (height / 2 - py - 0.5) * scale // el eje imaginario crece hacia arriba
    for (let px = 0; px < width; px++) {
      const zr = cx + (px + 0.5 - width / 2) * scale
      const { root, iterations } = newtonFromPoint(coeffs, roots, zr, zi, maxIter)
      const o = (py * width + px) * 4
      if (root >= 0) {
        const shade = 1 - 0.85 * Math.sqrt(Math.min(iterations, maxIter) / maxIter)
        const [r, g, b] = palette[root % palette.length]
        out[o] = r * shade
        out[o + 1] = g * shade
        out[o + 2] = b * shade
      }
      out[o + 3] = 255
    }
  }
  return out
}
