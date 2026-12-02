import { forwardRef, type ReactNode, type SVGProps } from 'react'
import { fmt } from '../lib/format'

export interface Scales {
  /** dato → píxel */
  sx: (x: number) => number
  sy: (y: number) => number
  /** píxel → dato */
  ix: (px: number) => number
  iy: (py: number) => number
  left: number
  top: number
  right: number
  bottom: number
}

/** Marcas "bonitas" (1, 2, 5 × 10^k) para un eje lineal. */
export function niceTicks(min: number, max: number, count = 6): number[] {
  if (!(max > min)) return [min]
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map(s => s * mag).find(s => raw <= s) ?? 10 * mag
  const out: number[] = []
  for (let t = Math.ceil(min / step) * step; t <= max + step * 1e-9; t += step) out.push(Math.abs(t) < step * 1e-9 ? 0 : t)
  return out
}

/** Convierte una lista de puntos en el atributo d de un path (corta en NaN/∞). */
export function pathFrom(points: [number, number][], s: Scales, clipY = true): string {
  let d = ''
  let pen = false
  const yLimit = 1e5
  for (const [x, y] of points) {
    if (!Number.isFinite(y)) {
      pen = false
      continue
    }
    let py = s.sy(y)
    if (clipY) py = Math.max(-yLimit, Math.min(yLimit, py))
    d += `${pen ? 'L' : 'M'}${s.sx(x).toFixed(2)},${py.toFixed(2)}`
    pen = true
  }
  return d
}

interface PlotProps extends Omit<SVGProps<SVGSVGElement>, 'children' | 'ref' | 'x' | 'y'> {
  width: number
  height: number
  x: [number, number]
  y: [number, number]
  yLog?: boolean
  xLabel?: string
  yLabel?: string
  xTicks?: number[]
  children: (s: Scales) => ReactNode
  /** Formato de las etiquetas del eje x */
  xFormat?: (v: number) => string
}

/**
 * Lienzo SVG con ejes, rejilla y escalas. El contenido se dibuja con una
 * función que recibe las escalas (render prop).
 */
const Plot = forwardRef<SVGSVGElement, PlotProps>(function Plot(
  { width, height, x, y, yLog = false, xLabel, yLabel, xTicks, children, xFormat, ...rest },
  ref,
) {
  const compact = width < 480
  const left = compact ? 42 : 56, right = 12, top = 12, bottom = xLabel ? 40 : 28
  const W = width - left - right, H = height - top - bottom
  const [x0, x1] = x
  const ly0 = yLog ? Math.log10(y[0]) : y[0]
  const ly1 = yLog ? Math.log10(y[1]) : y[1]
  const s: Scales = {
    sx: v => left + ((v - x0) / (x1 - x0)) * W,
    sy: v => top + (1 - ((yLog ? Math.log10(v) : v) - ly0) / (ly1 - ly0)) * H,
    ix: px => x0 + ((px - left) / W) * (x1 - x0),
    iy: py => {
      const t = ly0 + (1 - (py - top) / H) * (ly1 - ly0)
      return yLog ? 10 ** t : t
    },
    left, top, right: left + W, bottom: top + H,
  }
  const xt = xTicks ?? niceTicks(x0, x1, compact ? 4 : 7)
  const yt = yLog
    ? (() => {
        const lo = Math.ceil(ly0), hi = Math.floor(ly1)
        const every = Math.max(1, Math.ceil((hi - lo + 1) / (compact ? 5 : 8)))
        const out: number[] = []
        for (let k = lo; k <= hi; k += every) out.push(10 ** k)
        return out
      })()
    : niceTicks(y[0], y[1], compact ? 4 : 6)
  const clipId = `clip-${left}-${top}-${W}-${H}`.replace(/\./g, '_')
  return (
    <svg ref={ref} width={width} height={height} className="block max-w-full touch-none select-none" {...rest}>
      <defs>
        <clipPath id={clipId}>
          <rect x={left} y={top} width={Math.max(0, W)} height={Math.max(0, H)} />
        </clipPath>
      </defs>
      <g className="text-slate-200 dark:text-slate-800" stroke="currentColor">
        {xt.map(t => <line key={`x${t}`} x1={s.sx(t)} x2={s.sx(t)} y1={top} y2={top + H} />)}
        {yt.map(t => <line key={`y${t}`} x1={left} x2={left + W} y1={s.sy(t)} y2={s.sy(t)} />)}
      </g>
      <g className="fill-slate-500 text-[10px] sm:text-[11px] dark:fill-slate-400" style={{ fontFamily: 'var(--font-mono)' }}>
        {xt.map(t => (
          <text key={`xl${t}`} x={s.sx(t)} y={top + H + 16} textAnchor="middle">{xFormat ? xFormat(t) : fmt(t, 4)}</text>
        ))}
        {yt.map(t => (
          <text key={`yl${t}`} x={left - 6} y={s.sy(t) + 3.5} textAnchor="end">
            {yLog ? `1e${Math.round(Math.log10(t))}` : fmt(t, 4)}
          </text>
        ))}
        {xLabel && <text x={left + W / 2} y={height - 4} textAnchor="middle">{xLabel}</text>}
        {yLabel && <text x={left + 4} y={top + 10}>{yLabel}</text>}
      </g>
      {/* Ejes x=0 e y=0 si están a la vista */}
      <g className="text-slate-400 dark:text-slate-600" stroke="currentColor">
        {!yLog && y[0] < 0 && y[1] > 0 && <line x1={left} x2={left + W} y1={s.sy(0)} y2={s.sy(0)} />}
        {x0 < 0 && x1 > 0 && <line x1={s.sx(0)} x2={s.sx(0)} y1={top} y2={top + H} />}
      </g>
      <rect x={left} y={top} width={Math.max(0, W)} height={Math.max(0, H)} fill="none" className="stroke-slate-300 dark:stroke-slate-700" />
      <g clipPath={`url(#${clipId})`}>{children(s)}</g>
    </svg>
  )
})

export default Plot

/** Paleta común (se lee bien en claro y oscuro). */
export const COLORS = {
  blue: '#3b82f6',
  orange: '#f97316',
  green: '#10b981',
  purple: '#a855f7',
  rose: '#f43f5e',
  amber: '#f59e0b',
  slate: '#64748b',
}
