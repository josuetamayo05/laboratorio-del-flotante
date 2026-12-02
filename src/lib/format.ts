/** Formatea con `sig` cifras significativas, sin ceros sobrantes. */
export function fmt(x: number | null | undefined, sig = 6): string {
  if (x === null || x === undefined || Number.isNaN(x)) return '—'
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '-∞'
  if (x === 0) return '0'
  const ax = Math.abs(x)
  if (ax >= 1e6 || ax < 1e-4) {
    const [m, e] = x.toExponential(sig - 1).split('e')
    return `${trimZeros(m)}e${e}`
  }
  return trimZeros(x.toPrecision(sig))
}

function trimZeros(s: string): string {
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}

/** Notación científica para KaTeX: 1.2 \times 10^{-5} */
export function texNum(x: number, sig = 4): string {
  if (!Number.isFinite(x)) return x > 0 ? '\\infty' : '-\\infty'
  if (x === 0) return '0'
  const ax = Math.abs(x)
  if (ax >= 1e5 || ax < 1e-3) {
    const [m, e] = x.toExponential(sig - 1).split('e')
    return `${trimZeros(m)} \\times 10^{${Number(e)}}`
  }
  return trimZeros(x.toPrecision(sig))
}
