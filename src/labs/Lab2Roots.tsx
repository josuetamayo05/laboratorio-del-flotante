import { useMemo, useState } from 'react'
import { Analogy, Topic } from '../components/Deeper'
import LabPage from '../components/LabPage'
import Plot, { COLORS, pathFrom } from '../components/Plot'
import Tex from '../components/Tex'
import { Alert, Button, Card, CardTitle, Checkbox, NumField, Table, TextField } from '../components/ui'
import { useWidth } from '../components/useWidth'
import { fmt } from '../lib/format'
import { parseFunction, type ParsedFunction } from '../lib/parseFunction'
import {
  bisection, bisectionTheoreticalIterations, chord, correctDigits, dampedNewton, illinois, newton, referenceRoot,
  regulaFalsi, secant,
  type MethodId, type RootResult, type StopReason,
} from '../numerics/roots'

const METHODS: { id: MethodId; name: string; emoji: string; color: string }[] = [
  { id: 'biseccion', name: 'Bisección', emoji: '✂️', color: COLORS.blue },
  { id: 'regulaFalsi', name: 'Regula Falsi', emoji: '📐', color: COLORS.orange },
  { id: 'newton', name: 'Newton', emoji: '🚀', color: COLORS.green },
  { id: 'secante', name: 'Secante', emoji: '📏', color: COLORS.purple },
  // Variantes (se muestran al activar «Variantes»)
  { id: 'illinois', name: 'Illinois', emoji: '🔧', color: COLORS.rose },
  { id: 'newtonAmortiguado', name: 'Newton amortiguado', emoji: '🪂', color: '#0891b2' },
  { id: 'cuerda', name: 'Cuerda (Whittaker)', emoji: '🪢', color: COLORS.slate },
]

const STOP_TEXT: Record<StopReason, string> = {
  paso: 'paso relativo < tol',
  residuo: '|f(x)| < tol',
  maxIter: 'máximo de iteraciones',
  error: 'error',
  exacto: 'f(x) = 0 exacto',
}

interface Params {
  expr: string
  a: number
  b: number
  x0: number
  tol: number
  maxIter: number
}

/** Gráfica del error |x_k - x*| en escala logarítmica, los cuatro métodos juntos. */
function ErrorChart({ results, xStar }: { results: RootResult[]; xStar: number }) {
  const [wrap, width] = useWidth<HTMLDivElement>()
  const series = results.map(r => ({
    id: r.method,
    pts: r.rows.map(row => [row.k, Math.abs(row.x - xStar)] as [number, number]).filter(([, e]) => e > 0),
  }))
  const all = series.flatMap(s => s.pts)
  const maxK = Math.max(2, ...all.map(p => p[0]))
  const errs = all.map(p => p[1])
  const yMin = Math.max(1e-17, Math.min(1e-16, ...errs) / 3)
  const yMax = Math.max(1, ...errs) * 3
  return (
    <div ref={wrap}>
      <Plot width={width} height={Math.min(340, Math.max(240, width * 0.5))} x={[0, maxK + 0.5]} y={[yMin, yMax]} yLog xLabel="iteración k" yLabel="|x_k − x*|">
        {s => series.map(({ id, pts }) => {
          const color = METHODS.find(m => m.id === id)!.color
          return (
            <g key={id}>
              <path d={pathFrom(pts, s)} fill="none" stroke={color} strokeWidth={2} />
              {pts.map(([k, e]) => <circle key={k} cx={s.sx(k)} cy={s.sy(e)} r={3} fill={color} />)}
            </g>
          )
        })}
      </Plot>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {METHODS.filter(m => results.some(r => r.method === m.id)).map(m => (
          <span key={m.id} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-1 w-4 rounded" style={{ background: m.color }} />
            {m.name}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Animación paso a paso: intervalo de bisección y tangente de Newton sobre f(x). */
function StepAnimation({ fn, params, results }: { fn: ParsedFunction; params: Params; results: RootResult[] }) {
  const [wrap, width] = useWidth<HTMLDivElement>()
  const [step, setStep] = useState(1)
  const bis = results.find(r => r.method === 'biseccion')!
  const nw = results.find(r => r.method === 'newton')!
  const maxStep = Math.max(1, bis.rows.length, nw.rows.length)
  const k = Math.min(step, maxStep)

  // Dominio: [a, b] y x0, con margen
  const lo0 = Math.min(params.a, params.x0), hi0 = Math.max(params.b, params.x0)
  const padX = (hi0 - lo0) * 0.15 || 1
  const x0 = lo0 - padX, x1 = hi0 + padX
  const samples = useMemo(() => {
    const pts: [number, number][] = []
    for (let i = 0; i <= 400; i++) {
      const x = x0 + ((x1 - x0) * i) / 400
      pts.push([x, fn.f(x)])
    }
    return pts
  }, [fn, x0, x1])
  const ys = samples.map(p => p[1]).filter(Number.isFinite).sort((p, q) => p - q)
  let yLo = ys.length ? ys[Math.floor(ys.length * 0.02)] : -1
  let yHi = ys.length ? ys[Math.ceil(ys.length * 0.98) - 1] : 1
  yLo = Math.min(yLo, 0)
  yHi = Math.max(yHi, 0)
  const padY = (yHi - yLo) * 0.12 || 1

  const bRow = bis.rows[Math.min(k, bis.rows.length) - 1]
  const nRow = nw.rows[Math.min(k, nw.rows.length) - 1]

  return (
    <div ref={wrap}>
      <Plot width={width} height={Math.min(380, Math.max(260, width * 0.55))} x={[x0, x1]} y={[yLo - padY, yHi + padY]}>
        {s => (
          <>
            {bRow && bRow.a !== undefined && (
              <g>
                <rect x={s.sx(bRow.a)} y={s.top} width={s.sx(bRow.b!) - s.sx(bRow.a)} height={s.bottom - s.top} fill={COLORS.blue} opacity={0.12} />
                <line x1={s.sx(bRow.a)} x2={s.sx(bRow.a)} y1={s.top} y2={s.bottom} stroke={COLORS.blue} strokeDasharray="4 3" />
                <line x1={s.sx(bRow.b!)} x2={s.sx(bRow.b!)} y1={s.top} y2={s.bottom} stroke={COLORS.blue} strokeDasharray="4 3" />
                <circle cx={s.sx(bRow.x)} cy={s.sy(0)} r={5} fill={COLORS.blue} />
              </g>
            )}
            <path d={pathFrom(samples, s)} fill="none" strokeWidth={2.2} className="stroke-slate-800 dark:stroke-slate-100" />
            {nRow && nRow.from !== undefined && nRow.dfx !== undefined && (() => {
              // Tangente en x_{k-1}: y = f(x_{k-1}) + f'(x_{k-1})(x - x_{k-1})
              const xa = nRow.from, fa = fn.f(xa), d = nRow.dfx
              const tl = (x: number) => fa + d * (x - xa)
              return (
                <g>
                  <line x1={s.sx(x0)} y1={s.sy(tl(x0))} x2={s.sx(x1)} y2={s.sy(tl(x1))} stroke={COLORS.green} strokeWidth={1.8} />
                  <line x1={s.sx(xa)} x2={s.sx(xa)} y1={s.sy(0)} y2={s.sy(fa)} stroke={COLORS.green} strokeDasharray="3 3" />
                  <circle cx={s.sx(xa)} cy={s.sy(fa)} r={4.5} fill={COLORS.green} />
                  <circle cx={s.sx(nRow.x)} cy={s.sy(0)} r={5} fill="white" stroke={COLORS.green} strokeWidth={2.5} />
                </g>
              )
            })()}
          </>
        )}
      </Plot>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button onClick={() => setStep(1)} title="Reiniciar">⏮️</Button>
        <Button onClick={() => setStep(v => Math.max(1, Math.min(v, maxStep) - 1))}>◀️ Anterior</Button>
        <Button variant="primary" onClick={() => setStep(v => Math.min(maxStep, v + 1))} disabled={k >= maxStep}>Siguiente paso ▶️</Button>
        <span className="font-mono text-sm">k = {k} / {maxStep}</span>
      </div>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div className="rounded-xl bg-blue-50 p-3 dark:bg-blue-500/10">
          <b style={{ color: COLORS.blue }}>✂️ Bisección</b>{' '}
          {bRow ? <>intervalo [{fmt(bRow.a!, 8)}, {fmt(bRow.b!, 8)}], c = {fmt(bRow.x, 10)}</> : bis.error ?? 'sin iteraciones'}
        </div>
        <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
          <b style={{ color: COLORS.green }}>🚀 Newton</b>{' '}
          {nRow ? <>tangente en {fmt(nRow.from!, 8)} → x = {fmt(nRow.x, 12)}</> : nw.error ?? 'sin iteraciones'}
        </div>
      </div>
    </div>
  )
}

function MethodCard({ r, refRoot }: { r: RootResult; refRoot: number | null }) {
  const m = METHODS.find(mm => mm.id === r.method)!
  const showAB = r.method === 'biseccion' || r.method === 'regulaFalsi' || r.method === 'illinois'
  const showLambda = r.method === 'newtonAmortiguado'
  return (
    <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800" style={{ borderTop: `4px solid ${m.color}` }}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{m.emoji} {m.name}</h3>
        <span className={`rounded-full px-2 py-0.5 text-xs ${r.converged ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'}`}>
          {r.converged ? '✅ convergió' : '❌ no convergió'}
        </span>
      </div>
      <div className="mt-2 font-mono text-lg font-semibold break-all">{r.root === null ? '—' : fmt(r.root, 12)}</div>
      <div className="text-sm text-slate-500 dark:text-slate-400">
        {r.iterations} iteraciones · {STOP_TEXT[r.stopReason]}
      </div>
      {r.error && <div className="mt-2"><Alert kind="error">{r.error}</Alert></div>}
      {r.rows.length > 0 && (
        <details className="mt-3">
          <summary className="text-sm font-medium text-indigo-600 dark:text-indigo-400">📋 Tabla de iteraciones ▾</summary>
          <Table
            className="mt-2 max-h-80 overflow-y-auto"
            head={['k', ...(showAB ? ['a', 'b'] : []), ...(showLambda ? ['λ'] : []), 'x_k', 'f(x_k)', 'paso rel.', 'cifras ok']}
            rows={r.rows.map(row => [
              row.k,
              ...(showAB ? [fmt(row.a!, 8), fmt(row.b!, 8)] : []),
              ...(showLambda ? [fmt(row.lambda!, 4)] : []),
              fmt(row.x, 14),
              fmt(row.fx, 3),
              fmt(row.relStep, 3),
              refRoot === null ? '—' : correctDigits(row.x, refRoot).toFixed(1),
            ])}
          />
        </details>
      )}
    </div>
  )
}

export default function Lab2Roots() {
  const [p, setP] = useState<Params>({ expr: 'x^2 - 2', a: 1, b: 2, x0: 1, tol: 1e-12, maxIter: 60 })
  const [variants, setVariants] = useState(false)
  const set = (patch: Partial<Params>) => setP(q => ({ ...q, ...patch }))

  const parsed = useMemo(() => {
    try {
      return { fn: parseFunction(p.expr), error: null }
    } catch (e) {
      return { fn: null, error: (e as Error).message }
    }
  }, [p.expr])

  const results = useMemo(() => {
    if (!parsed.fn) return null
    const { f, df } = parsed.fn
    const opts = { tol: p.tol, maxIter: p.maxIter }
    try {
      const base = [
        bisection(f, p.a, p.b, opts),
        regulaFalsi(f, p.a, p.b, opts),
        newton(f, df, p.x0, opts),
        secant(f, p.a, p.b, opts),
      ]
      return variants
        ? [...base, illinois(f, p.a, p.b, opts), dampedNewton(f, df, p.x0, opts), chord(f, df, p.x0, opts)]
        : base
    } catch (e) {
      return (e as Error).message
    }
  }, [parsed, p, variants])

  const ref = parsed.fn && Array.isArray(results) ? referenceRoot(parsed.fn.f, results) : null
  const N = p.b > p.a && p.tol > 0 ? bisectionTheoreticalIterations(p.a, p.b, p.tol) : NaN
  const newtonDigits = Array.isArray(results) && ref !== null
    ? results[2].rows.slice(0, 6).map(r => correctDigits(r.x, ref))
    : []

  return (
    <LabPage
      emoji="🏁"
      title="Carrera de métodos"
      subtitle="Cuatro métodos buscan la misma raíz de f(x) = 0. ¿Quién llega primero?"
      explanation={
        <>
          <p><b>Bisección</b> parte el intervalo a la mitad: es lenta (gana un bit por paso) pero <b>nunca falla</b> si hay cambio de signo.</p>
          <p><b>Regula Falsi</b> usa la recta secante entre a y b; mantiene el cambio de signo pero puede quedarse con un extremo fijo.</p>
          <p><b>Newton</b> sigue la tangente: cerca de una raíz simple converge <b>cuadráticamente</b> (las cifras correctas se duplican), pero necesita f′ y un buen x₀.</p>
          <p><b>Secante</b> imita a Newton sin derivada (orden ≈ 1.618). Aquí arranca con x₋₁ = a y x₀ = b.</p>
          <p>En escala logarítmica, convergencia lineal = recta; cuadrática = curva que cae en picada.</p>
        </>
      }
      formula={['x_{k+1} = x_k - \\frac{f(x_k)}{f\'(x_k)}', 'N = \\left\\lfloor \\log_2 \\frac{b-a}{\\text{tol}} \\right\\rfloor + 1']}
      examples={[
        { label: '√2: x² − 2 en [1, 2]', description: 'Raíz 1.41421356…; x₀ = 1', load: () => setP({ expr: 'x^2 - 2', a: 1, b: 2, x0: 1, tol: 1e-12, maxIter: 60 }) },
        { label: 'x² − log(10 + x), x₀ = 1.5', description: 'Raíz 1.5645919638 (log = logaritmo natural)', load: () => setP({ expr: 'x^2 - log(10 + x)', a: 1, b: 2, x0: 1.5, tol: 1e-12, maxIter: 60 }) },
        { label: '4cos(x) − eˣ en [0, 1]', description: 'Raíz 0.9047882179', load: () => setP({ expr: '4cos(x) - e^x', a: 0, b: 1, x0: 0.5, tol: 1e-12, maxIter: 60 }) },
        { label: '🪂 arctan(x) con x₀ = 3', description: 'Newton se escapa; sus variantes no (activa «Variantes»)', load: () => { setVariants(true); setP({ expr: 'atan(x)', a: -1, b: 2, x0: 3, tol: 1e-12, maxIter: 60 }) } },
        { label: '🔧 x¹⁰ − 1 en [0, 1.3]', description: 'Regula Falsi se estanca; Illinois lo arregla', load: () => { setVariants(true); setP({ expr: 'x^10 - 1', a: 0, b: 1.3, x0: 1.3, tol: 1e-12, maxIter: 200 }) } },
      ]}
      deeper={
        <>
          <Topic title="✂️ Variantes de bisección">
            <p><b>Regula Falsi</b>: en vez del punto medio usa el corte de la recta entre (a, f(a)) y (b, f(b)). Mantiene el cambio de signo, pero si un extremo se queda fijo avanza muy despacio.</p>
            <p><b>Illinois</b> (Regula Falsi modificada): cuando el mismo extremo se retiene dos veces seguidas, divide a la mitad su valor de f; la recta se inclina y el extremo fijo por fin se mueve. Actívala con «Variantes» y prueba x¹⁰ − 1.</p>
            <p><b>Brent</b> (<code>scipy.optimize.brentq</code>, <code>fzero</code> de MATLAB): combina bisección, secante e interpolación cuadrática inversa. Tiene la seguridad de la bisección y casi la velocidad de la secante.</p>
          </Topic>
          <Topic title="🚀 Variantes de Newton" formula="x_{k+1} = x_k + \lambda_k h_k,\quad h_k = -\frac{f(x_k)}{f'(x_k)},\quad 0<\lambda_k\le 1\qquad J(x_k)\,h_k = -F(x_k)">
            <p><b>Secante</b>: aproxima f′ con dos puntos; no necesita derivada y tiene orden ≈ 1.618.</p>
            <p><b>Newton amortiguado</b>: da solo una fracción λ del paso de Newton (se parte a la mitad mientras |f| no baje) para no diverger. Con arctan(x) desde x₀ = 3, Newton se escapa y la versión amortiguada converge.</p>
            <p><b>Cuerda o Whittaker</b>: usa siempre la derivada del punto inicial, f′(x₀) (en sistemas, J(x₀)): una sola factorización, pero convergencia solo lineal.</p>
            <p><b>Newton para sistemas</b>: en cada paso se resuelve J(xₖ) hₖ = −F(xₖ) y se hace xₖ₊₁ = xₖ + hₖ. El fractal del Lab 3 es justo esto con z = x + iy.</p>
          </Topic>
          <Analogy emoji="☕"><b>Bisección es como colar café</b>: cada pasada por el filtro deja la mitad del intervalo, hasta que solo queda la raíz.</Analogy>
        </>
      }
    >
      <Card>
        <CardTitle>⚙️ Datos de la carrera</CardTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          <TextField className="col-span-2 sm:col-span-3 lg:col-span-2" label="f(x) =" value={p.expr} onChange={v => set({ expr: v })} error={!!parsed.error} placeholder="x^2 - 2" />
          <NumField label="a" value={p.a} onChange={v => set({ a: v })} />
          <NumField label="b" value={p.b} onChange={v => set({ b: v })} />
          <NumField label="x₀ (Newton)" value={p.x0} onChange={v => set({ x0: v })} />
          <NumField label="tolerancia" value={p.tol} min={1e-16} onChange={v => v > 0 && set({ tol: v })} />
          <NumField label="máx. iteraciones" value={p.maxIter} integer min={1} max={500} onChange={v => set({ maxIter: v })} />
        </div>
        <div className="mt-3"><Checkbox label="➕ Variantes: Illinois, Newton amortiguado y cuerda" checked={variants} onChange={setVariants} /></div>
        {parsed.error && <div className="mt-3"><Alert kind="error">⚠️ {parsed.error}</Alert></div>}
        {p.tol < Number.EPSILON && (
          <div className="mt-3">
            <Alert kind="warn">
              ⚠️ La tolerancia es menor que el épsilon de la máquina (ε ≈ 2.2·10⁻¹⁶). En doble precisión no se puede garantizar tanto: el paso relativo nunca bajará de ε y los métodos pararán por máximo de iteraciones o porque f(x) dé 0 exacto.
            </Alert>
          </div>
        )}
        {parsed.fn && (
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div className="overflow-x-auto rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60"><Tex>{`f(x) = ${parsed.fn.tex}`}</Tex></div>
            <div className="overflow-x-auto rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60"><Tex>{`f'(x) = ${parsed.fn.dTex}`}</Tex> <span className="text-xs text-slate-500">(derivada simbólica)</span></div>
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Se usa <code>log</code> o <code>ln</code> para el logaritmo natural, <code>e^x</code> o <code>exp(x)</code>, <code>sqrt</code>, <code>sin</code>, <code>cos</code>… Parada: paso relativo &lt; tol,
          |f(x)| &lt; tol o máximo de iteraciones (en bisección: (b−a)/2 &lt; tol).
        </p>
      </Card>

      {typeof results === 'string' && <Alert kind="error">{results}</Alert>}

      {Array.isArray(results) && parsed.fn && (
        <>
          <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {results.map(r => <MethodCard key={r.method} r={r} refRoot={ref} />)}
          </div>

          <Card>
            <CardTitle>🏆 Resultado</CardTitle>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
                <div className="mb-1 font-medium">Bisección: iteraciones teóricas</div>
                <Tex>{`N = \\left\\lfloor \\log_2 \\tfrac{${fmt(p.b - p.a)}}{${fmt(p.tol)}} \\right\\rfloor + 1 = ${Number.isFinite(N) ? N : '?'}`}</Tex>
                <div className="mt-1 text-slate-500">Reales: {results[0].iterations}{results[0].stopReason === 'residuo' && ' (paró antes porque |f(c)| < tol)'}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
                <div className="mb-1 font-medium">🚀 Newton: cifras correctas por iteración</div>
                {newtonDigits.length ? (
                  <div className="flex flex-wrap gap-1.5 font-mono">
                    {newtonDigits.map((d, i) => (
                      <span key={i} className="rounded-lg bg-emerald-100 px-2 py-0.5 dark:bg-emerald-500/20">{d >= 15.9 ? '≥16' : d.toFixed(1)}</span>
                    ))}
                  </div>
                ) : <span className="text-slate-500">—</span>}
                <div className="mt-1 text-slate-500">Se duplican en cada paso: convergencia cuadrática.</div>
              </div>
            </div>
          </Card>

          <Card>
            <CardTitle>📉 Error |x_k − x*| (escala logarítmica)</CardTitle>
            {ref === null ? <Alert>Ningún método convergió, no hay x* de referencia.</Alert> : <ErrorChart results={results} xStar={ref} />}
          </Card>

          <Card>
            <CardTitle>🎬 Paso a paso</CardTitle>
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
              En <span style={{ color: COLORS.blue }}>azul</span> el intervalo de bisección y su punto medio; en <span style={{ color: COLORS.green }}>verde</span> la tangente de Newton y el siguiente iterado (círculo blanco).
            </p>
            <StepAnimation key={`${p.expr}|${p.a}|${p.b}|${p.x0}`} fn={parsed.fn} params={p} results={results} />
          </Card>
        </>
      )}
    </LabPage>
  )
}
