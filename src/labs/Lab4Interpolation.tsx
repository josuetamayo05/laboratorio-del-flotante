import { useMemo, useRef, useState } from 'react'
import LabPage from '../components/LabPage'
import Plot, { COLORS, pathFrom, type Scales } from '../components/Plot'
import Tex from '../components/Tex'
import { Alert, Button, Card, CardTitle, Checkbox, Segmented, Slider, Stat, Table } from '../components/ui'
import { useWidth } from '../components/useWidth'
import { fmt, texNum } from '../lib/format'
import {
  dividedDifferences, naturalCubicSpline, newtonEval, newtonToMonomial, runge, rungeExperiment, splineEval,
  type SplinePiece,
} from '../numerics/interpolation'

interface Pt {
  id: number
  x: number
  y: number
}
interface Domain {
  x: [number, number]
  y: [number, number]
}

let nextId = 1
const mk = (pts: [number, number][]): Pt[] => pts.map(([x, y]) => ({ id: nextId++, x, y }))

const START: { pts: Pt[]; dom: Domain } = {
  pts: mk([[1, 2], [2.5, 4], [4, 3.2], [5.5, 5.5], [7, 2], [8.5, 3]]),
  dom: { x: [0, 10], y: [-2, 8] },
}

/** Término con signo para LaTeX: " + 3x^2", " - 2(x-1)" … */
function term(c: number, base: string, first: boolean): string {
  if (Math.abs(c) < 1e-12) return ''
  const sign = c < 0 ? '-' : first ? '' : '+'
  const abs = Math.abs(c)
  const coef = base && Math.abs(abs - 1) < 1e-12 ? '' : texNum(abs, 5)
  return ` ${sign} ${coef}${base}`
}

function polyTex(mono: number[]): string {
  let s = ''
  for (let k = mono.length - 1; k >= 0; k--) {
    const base = k === 0 ? '' : k === 1 ? 'x' : `x^{${k}}`
    const t = term(mono[k], base, s === '')
    s += t
  }
  return s.trim() || '0'
}

function shift(x0: number) {
  if (x0 === 0) return 'x'
  return x0 > 0 ? `(x-${texNum(x0, 5)})` : `(x+${texNum(-x0, 5)})`
}

function pieceTex(p: SplinePiece): string {
  const h = shift(p.x0)
  const h1 = h === 'x' ? 'x' : h
  let s = term(p.a, '', true)
  s += term(p.b, h1, s.trim() === '')
  s += term(p.c, `${h1}^2`, s.trim() === '')
  s += term(p.d, `${h1}^3`, s.trim() === '')
  return s.trim() || '0'
}

/** Paso de la rejilla para "imantar" los puntos (números redondos fáciles de explicar). */
function snapStep(span: number) {
  const raw = span / 100
  const mag = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 5, 10].map(s => s * mag).find(s => s >= raw) ?? raw
}

export default function Lab4Interpolation() {
  const [mode, setMode] = useState<'libre' | 'runge'>('libre')
  const [pts, setPts] = useState<Pt[]>(START.pts)
  const [dom, setDom] = useState<Domain>(START.dom)
  const [n, setN] = useState(11)
  const [showPoly, setShowPoly] = useState(true)
  const [showSpline, setShowSpline] = useState(true)
  const [showF, setShowF] = useState(true)
  const [fitY, setFitY] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [wrap, width] = useWidth<HTMLDivElement>()
  const height = Math.round(width < 640 ? Math.max(300, width * 0.95) : 440)
  const svgRef = useRef<SVGSVGElement>(null)
  const scalesRef = useRef<Scales | null>(null)
  const dragging = useRef<number | null>(null)

  // --- Datos según el modo ---
  const rungeData = useMemo(() => (mode === 'runge' ? rungeExperiment(n) : null), [mode, n])
  const sorted = useMemo(() => [...pts].sort((a, b) => a.x - b.x), [pts])
  const xs = rungeData ? rungeData.xs : sorted.map(p => p.x)
  const ys = rungeData ? rungeData.ys : sorted.map(p => p.y)

  const calc = useMemo(() => {
    if (xs.length < 2) return null
    try {
      const table = dividedDifferences(xs, ys)
      const coef = table.map(c => c[0])
      const spline = naturalCubicSpline(xs, ys)
      return { table, coef, spline, mono: newtonToMonomial(xs, coef) }
    } catch (e) {
      return { error: (e as Error).message }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xs.join(','), ys.join(',')])

  const domain: Domain = useMemo(() => {
    if (mode !== 'runge') return dom
    const base: Domain = { x: [-1.08, 1.08], y: [-0.6, 1.5] }
    if (fitY && calc && 'coef' in calc) {
      let lo = -0.6, hi = 1.5
      for (let i = 0; i <= 600; i++) {
        const v = newtonEval(xs, calc.coef!, -1 + (2 * i) / 600)
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
      }
      const pad = (hi - lo) * 0.06
      base.y = [lo - pad, hi + pad]
    }
    return base
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, dom, fitY, calc])

  const curves = useMemo(() => {
    if (!calc || !('coef' in calc)) return null
    const N = Math.max(300, Math.min(900, width))
    const [a, b] = domain.x
    const poly: [number, number][] = [], spl: [number, number][] = [], f: [number, number][] = []
    for (let i = 0; i <= N; i++) {
      const x = a + ((b - a) * i) / N
      poly.push([x, newtonEval(xs, calc.coef!, x)])
      if (x >= xs[0] && x <= xs[xs.length - 1]) spl.push([x, splineEval(calc.spline!, x)])
      if (mode === 'runge') f.push([x, runge(x)])
    }
    return { poly, spl, f }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calc, domain, width, mode])

  // --- Arrastrar y añadir puntos (ratón y dedo, con Pointer Events) ---
  const toData = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect()
    const s = scalesRef.current!
    const step = snapStep(dom.x[1] - dom.x[0])
    const stepY = snapStep(dom.y[1] - dom.y[0])
    const x = Math.round(s.ix(e.clientX - r.left) / step) * step
    const y = Math.round(s.iy(e.clientY - r.top) / stepY) * stepY
    return {
      x: Math.min(dom.x[1], Math.max(dom.x[0], +x.toFixed(10))),
      y: Math.min(dom.y[1], Math.max(dom.y[0], +y.toFixed(10))),
    }
  }
  /** Evita dos puntos con la misma x (la interpolación no estaría definida). */
  const freeX = (x: number, id: number, list: Pt[]) => {
    const step = snapStep(dom.x[1] - dom.x[0])
    let v = x
    for (let tries = 0; tries < 200 && list.some(p => p.id !== id && Math.abs(p.x - v) < step / 2); tries++) v = +(v + step).toFixed(10)
    return v
  }
  const onDown = (e: React.PointerEvent) => {
    if (mode !== 'libre') return
    svgRef.current!.setPointerCapture(e.pointerId)
    const target = (e.target as Element).closest('[data-id]')
    if (target) {
      const id = Number(target.getAttribute('data-id'))
      dragging.current = id
      setSelected(id)
      return
    }
    const { x, y } = toData(e)
    const p: Pt = { id: nextId++, x: freeX(x, -1, pts), y }
    setPts(list => [...list, p])
    dragging.current = p.id
    setSelected(p.id)
  }
  const onMove = (e: React.PointerEvent) => {
    if (dragging.current === null) return
    const { x, y } = toData(e)
    const id = dragging.current
    setPts(list => list.map(p => (p.id === id ? { ...p, x: freeX(x, id, list), y } : p)))
  }
  const onUp = () => {
    dragging.current = null
  }

  const loadPoints = (p: [number, number][], d: Domain) => {
    setMode('libre')
    setPts(mk(p))
    setDom(d)
    setSelected(null)
  }

  const maxShown = 8

  return (
    <LabPage
      emoji="〰️"
      title="Interpolación: polinomio vs spline"
      subtitle="Pon puntos (toca el lienzo) y arrástralos. Compara el polinomio interpolante con el spline cúbico natural."
      explanation={
        <>
          <p>Por n+1 puntos pasa un único polinomio de grado ≤ n. Lo construimos en <b>forma de Newton</b> con la tabla de <b>diferencias divididas</b> (O(n²)) y lo evaluamos con <b>Horner</b> (O(n)).</p>
          <p>El <b>spline cúbico natural</b> usa un cúbico distinto en cada tramo, pegados con S, S′ y S″ continuas y S″ = 0 en los extremos. Las incógnitas M_i = S″(x_i) salen de un sistema <b>tridiagonal</b> que se resuelve con el algoritmo de <b>Thomas</b> en O(n).</p>
          <p>Con nodos equiespaciados, subir el grado del polinomio puede <b>empeorar</b> la aproximación: oscila cerca de los bordes (fenómeno de <b>Runge</b>). El spline no tiene ese problema.</p>
        </>
      }
      formula={[
        'p(x) = f[x_0] + f[x_0,x_1](x-x_0) + \\dots + f[x_0,\\dots,x_n]\\prod_{i<n}(x-x_i)',
        'h_{i-1}M_{i-1} + 2(h_{i-1}+h_i)M_i + h_iM_{i+1} = 6\\left(\\tfrac{y_{i+1}-y_i}{h_i}-\\tfrac{y_i-y_{i-1}}{h_{i-1}}\\right)',
      ]}
      examples={[
        { label: '🧮 Polinomio de la clase', description: '(1,2), (2,1), (3,6), (4,47) → 5x³ − 27x² + 45x − 21', load: () => loadPoints([[1, 2], [2, 1], [3, 6], [4, 47]], { x: [0, 5], y: [-25, 55] }) },
        { label: '🧵 Spline de la clase', description: '(0,1), (1,1), (2,0), (3,10): mira los 3 tramos', load: () => loadPoints([[0, 1], [1, 1], [2, 0], [3, 10]], { x: [-0.5, 3.5], y: [-3, 12] }) },
        { label: '🌊 Fenómeno de Runge (n = 15)', description: 'f(x) = 1/(1+25x²) con 15 nodos equiespaciados', load: () => { setMode('runge'); setN(15); setFitY(false) } },
      ]}
    >
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <Segmented
            options={[{ value: 'libre', label: '✍️ Mis puntos' }, { value: 'runge', label: '🌊 Fenómeno de Runge' }]}
            value={mode}
            onChange={setMode}
          />
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <Checkbox label="Polinomio" color={COLORS.rose} checked={showPoly} onChange={setShowPoly} />
            <Checkbox label="Spline natural" color={COLORS.blue} checked={showSpline} onChange={setShowSpline} />
            {mode === 'runge' && <Checkbox label="f(x) real" color={COLORS.slate} checked={showF} onChange={setShowF} />}
          </div>
        </div>

        {mode === 'runge' && (
          <div className="mb-3 grid items-end gap-3 sm:grid-cols-[1fr_auto]">
            <Slider label="Número de nodos n" min={3} max={21} value={n} onChange={setN} />
            <Checkbox label="Ajustar eje y al polinomio" checked={fitY} onChange={setFitY} />
          </div>
        )}

        <div ref={wrap}>
          <Plot
            ref={svgRef}
            width={width}
            height={height}
            x={domain.x}
            y={domain.y}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={{ cursor: mode === 'libre' ? 'crosshair' : 'default' }}
          >
            {s => {
              scalesRef.current = s
              return (
                <>
                  {curves && mode === 'runge' && showF && <path d={pathFrom(curves.f, s)} fill="none" stroke={COLORS.slate} strokeWidth={1.5} strokeDasharray="5 4" />}
                  {curves && showPoly && <path d={pathFrom(curves.poly, s)} fill="none" stroke={COLORS.rose} strokeWidth={2.2} />}
                  {curves && showSpline && <path d={pathFrom(curves.spl, s)} fill="none" stroke={COLORS.blue} strokeWidth={2.2} />}
                  {mode === 'runge'
                    ? xs.map((x, i) => <circle key={i} cx={s.sx(x)} cy={s.sy(ys[i])} r={4} className="fill-slate-900 dark:fill-white" />)
                    : sorted.map(p => (
                        <g key={p.id} data-id={p.id} style={{ cursor: 'grab' }}>
                          {/* Zona de toque grande para el dedo */}
                          <circle cx={s.sx(p.x)} cy={s.sy(p.y)} r={18} fill="transparent" />
                          <circle
                            cx={s.sx(p.x)}
                            cy={s.sy(p.y)}
                            r={selected === p.id ? 8 : 6.5}
                            className={selected === p.id ? 'fill-amber-400 stroke-slate-900 dark:stroke-white' : 'fill-white stroke-slate-900 dark:fill-slate-900 dark:stroke-white'}
                            strokeWidth={2.5}
                          />
                        </g>
                      ))}
                </>
              )
            }}
          </Plot>
        </div>

        {mode === 'libre' && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button disabled={selected === null} onClick={() => { setPts(l => l.filter(p => p.id !== selected)); setSelected(null) }}>🗑️ Borrar seleccionado</Button>
            <Button onClick={() => { setPts([]); setSelected(null) }}>🧹 Limpiar</Button>
            <Button onClick={() => { setPts(START.pts); setDom(START.dom) }}>↩️ Puntos de inicio</Button>
            <span className="text-xs text-slate-500 sm:ml-auto">Toca un sitio vacío para añadir un punto · arrastra para moverlo</span>
          </div>
        )}

        {calc && 'error' in calc && <div className="mt-3"><Alert kind="error">{calc.error}</Alert></div>}
        {xs.length < 2 && <div className="mt-3"><Alert kind="info">Añade al menos 2 puntos tocando el lienzo. ✋</Alert></div>}

        {rungeData && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Stat label={<span style={{ color: COLORS.rose }}>Error máximo del polinomio (grado {n - 1})</span>} value={fmt(rungeData.polyErr, 5)} />
            <Stat label={<span style={{ color: COLORS.blue }}>Error máximo del spline</span>} value={fmt(rungeData.splineErr, 5)} />
          </div>
        )}
      </Card>

      {calc && 'coef' in calc && (
        <>
          <Card>
            <CardTitle>📐 Fórmulas</CardTitle>
            <div className="space-y-3 text-sm">
              <div>
                <div className="mb-1 font-medium" style={{ color: COLORS.rose }}>Polinomio interpolante (grado {xs.length - 1})</div>
                {xs.length <= maxShown ? (
                  <div className="overflow-x-auto rounded-xl bg-slate-50 px-3 dark:bg-slate-800/60"><Tex block>{`p(x) = ${polyTex(calc.mono!)}`}</Tex></div>
                ) : (
                  <p className="text-slate-500">Con {xs.length} puntos la fórmula es muy larga; mira los coeficientes en la tabla de abajo (primera fila).</p>
                )}
              </div>
              <div>
                <div className="mb-1 font-medium" style={{ color: COLORS.blue }}>Spline cúbico natural ({calc.spline!.length} tramos)</div>
                {calc.spline!.length <= maxShown ? (
                  <div className="overflow-x-auto rounded-xl bg-slate-50 px-3 dark:bg-slate-800/60">
                    <Tex block>{`S(x) = \\begin{cases} ${calc.spline!.map(p => `${pieceTex(p)} & x \\in [${texNum(p.x0, 4)}, ${texNum(p.x1, 4)}]`).join(' \\\\ ')} \\end{cases}`}</Tex>
                  </div>
                ) : (
                  <p className="text-slate-500">Demasiados tramos para mostrarlos todos.</p>
                )}
              </div>
            </div>
          </Card>

          <Card>
            <CardTitle>🧮 Tabla de diferencias divididas</CardTitle>
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
              La primera fila (resaltada) son los coeficientes de la forma de Newton. Columna k: <Tex>{'f[x_i,\\dots,x_{i+k}]'}</Tex>.
            </p>
            <Table
              head={['i', 'xᵢ', 'f[xᵢ]', ...calc.table!.slice(1).map((_, k) => `orden ${k + 1}`)]}
              rows={xs.map((x, i) => [
                i,
                fmt(x, 5),
                ...calc.table!.map((col, k) =>
                  i < col.length ? (
                    <span key={k} className={i === 0 ? 'font-bold text-indigo-600 dark:text-indigo-400' : ''}>{fmt(col[i], 5)}</span>
                  ) : '',
                ),
              ])}
            />
          </Card>
        </>
      )}
    </LabPage>
  )
}
