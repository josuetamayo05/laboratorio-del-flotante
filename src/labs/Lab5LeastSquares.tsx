import { useMemo, useState } from 'react'
import { Analogy, Topic } from '../components/Deeper'
import LabPage from '../components/LabPage'
import Plot, { COLORS, pathFrom } from '../components/Plot'
import Tex from '../components/Tex'
import { Alert, Button, Card, CardTitle, Checkbox, Segmented, Slider, Stat, Table, TextField } from '../components/ui'
import { useWidth } from '../components/useWidth'
import { fmt, texNum } from '../lib/format'
import { cond2 } from '../numerics/linalg'
import {
  conicMatrix, conicType, conicValue, fitConic, marchingSquares, ORBIT_X, ORBIT_Y, perturb, polyEval, polyFit,
  type Conic,
} from '../numerics/leastSquares'

const DEMAND = '2004, 74\n2005, 79\n2006, 80\n2007, 90\n2008, 105\n2009, 142\n2010, 122'

function parsePoints(text: string): { xs: number[]; ys: number[]; bad: number } {
  const xs: number[] = [], ys: number[] = []
  let bad = 0
  for (const line of text.split(/\n|;/)) {
    if (!line.trim()) continue
    const nums = line.split(/[\s,]+/).filter(Boolean).map(Number)
    if (nums.length === 2 && nums.every(Number.isFinite)) {
      xs.push(nums[0])
      ys.push(nums[1])
    } else bad++
  }
  return { xs, ys, bad }
}

/** y = a0 + a1·t + … en LaTeX; t = "x" o "(x − x̄)" */
function polyTex(coef: number[], t: string): string {
  let s = ''
  for (let k = coef.length - 1; k >= 0; k--) {
    const c = coef[k]
    if (c === 0) continue
    const base = k === 0 ? '' : k === 1 ? t : `${t}^{${k}}`
    const sign = c < 0 ? '-' : s ? '+' : ''
    s += ` ${sign} ${texNum(Math.abs(c), 8)}${base}`
  }
  return `y = ${s.trim() || '0'}`
}

// ---------------------------------------------------------------------------
// Modo 1: recta / polinomio
// ---------------------------------------------------------------------------
function PolyMode({ text, setText, degree, setDegree, center, setCenter, predText, setPredText }: {
  predText: string
  setPredText: (s: string) => void
  text: string
  setText: (s: string) => void
  degree: number
  setDegree: (d: number) => void
  center: boolean
  setCenter: (c: boolean) => void
}) {
  const [wrap, width] = useWidth<HTMLDivElement>()
  const { xs, ys, bad } = useMemo(() => parsePoints(text), [text])
  const preds = predText.split(/[\s,;]+/).filter(Boolean).map(Number).filter(Number.isFinite)
  const mean = xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0
  const shift = center ? mean : 0

  const fit = useMemo(() => {
    try {
      return polyFit(xs.map(x => x - shift), ys, degree)
    } catch (e) {
      return (e as Error).message
    }
  }, [xs, ys, degree, shift])

  // Curva principal: QR si G tiene rango completo; si no, la pseudoinversa (SVD)
  const main = typeof fit === 'string' ? null : (fit.qr ?? fit.svd)
  const mainLabel = typeof fit !== 'string' && !fit.qr ? 'Pseudoinversa (SVD)' : 'QR (Householder)'
  const evalQR = (x: number) => (main ? polyEval(main, x - shift) : NaN)
  const evalN = (x: number) => (typeof fit === 'string' || !fit.normal ? NaN : polyEval(fit.normal, x - shift))

  const allX = [...xs, ...preds]
  const xMin = Math.min(...allX), xMax = Math.max(...allX)
  const padX = (xMax - xMin) * 0.08 || 1
  const dom: [number, number] = [xMin - padX, xMax + padX]
  const curve = (g: (x: number) => number) => Array.from({ length: 301 }, (_, i) => {
    const x = dom[0] + ((dom[1] - dom[0]) * i) / 300
    return [x, g(x)] as [number, number]
  })
  const qrCurve = curve(evalQR), nCurve = curve(evalN)
  const yVals = [...ys, ...preds.map(evalQR)].filter(Number.isFinite)
  const yMin = Math.min(...yVals), yMax = Math.max(...yVals)
  const padY = (yMax - yMin) * 0.15 || 1
  const t = center ? `(x - ${texNum(mean, 6)})` : 'x'

  return (
    <>
      <Card>
        <CardTitle>📈 Datos y modelo</CardTitle>
        <div className="grid gap-4 md:grid-cols-[minmax(0,14rem)_1fr]">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Puntos «x, y» (uno por línea)</span>
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              rows={8}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-950"
            />
            {bad > 0 && <span className="text-xs text-rose-500">{bad} línea(s) ignorada(s)</span>}
          </label>
          <div className="space-y-3">
            <div>
              <span className="mb-1 block text-xs font-medium text-slate-500">Grado del polinomio</span>
              <Segmented options={[1, 2, 3, 4, 5, 6].map(d => ({ value: String(d), label: d === 1 ? '1 (recta)' : String(d) }))} value={String(degree)} onChange={v => setDegree(Number(v))} />
            </div>
            <Checkbox label={<>Centrar los datos: usar x − x̄ (x̄ = {fmt(mean, 6)})</>} checked={center} onChange={setCenter} />
            <TextField className="max-w-xs" label="Pronosticar en x =" value={predText} onChange={setPredText} />
          </div>
        </div>
      </Card>

      {typeof fit === 'string' ? (
        <Alert kind="error">{fit}</Alert>
      ) : (
        <>
          <Card>
            <div ref={wrap}>
              <Plot width={width} height={Math.min(380, Math.max(260, width * 0.55))} x={dom} y={[yMin - padY, yMax + padY]} xFormat={v => fmt(v, 6)}>
                {s => (
                  <>
                    <path d={pathFrom(nCurve, s)} fill="none" stroke={COLORS.orange} strokeWidth={2} strokeDasharray="7 5" />
                    <path d={pathFrom(qrCurve, s)} fill="none" stroke={COLORS.blue} strokeWidth={2.2} />
                    {xs.map((x, i) => <circle key={i} cx={s.sx(x)} cy={s.sy(ys[i])} r={5} className="fill-slate-900 dark:fill-white" />)}
                    {preds.map(x => <circle key={`p${x}`} cx={s.sx(x)} cy={s.sy(evalQR(x))} r={6} fill={COLORS.green} stroke="white" strokeWidth={2} />)}
                  </>
                )}
              </Plot>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <span className="inline-flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded" style={{ background: COLORS.blue }} />{mainLabel}</span>
              <span className="inline-flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded border-t-2 border-dashed" style={{ borderColor: COLORS.orange }} />Ecuaciones normales</span>
              <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-full" style={{ background: COLORS.green }} />Pronósticos</span>
            </div>
          </Card>

          <Card>
            <CardTitle>🧾 Resultados</CardTitle>
            <div className="space-y-2 text-sm">
              <div className="overflow-x-auto rounded-xl bg-blue-50 px-3 dark:bg-blue-500/10">
                <span className="text-xs font-medium" style={{ color: COLORS.blue }}>QR (Householder)</span>
                {fit.qr ? <Tex block>{polyTex(fit.qr, t)}</Tex> : <p className="py-2 text-rose-500">Falló: {fit.qrError}</p>}
              </div>
              <div className="overflow-x-auto rounded-xl bg-emerald-50 px-3 dark:bg-emerald-500/10">
                <span className="text-xs font-medium" style={{ color: COLORS.green }}>Pseudoinversa a = G⁺y = VΣ⁺Uᵀy (SVD, solución de norma mínima)</span>
                <Tex block>{polyTex(fit.svd, t)}</Tex>
              </div>
              <div className="overflow-x-auto rounded-xl bg-orange-50 px-3 dark:bg-orange-500/10">
                <span className="text-xs font-medium" style={{ color: COLORS.orange }}>Ecuaciones normales GᵀG a = Gᵀy</span>
                {fit.normal ? <Tex block>{polyTex(fit.normal, t)}</Tex> : <p className="py-2 text-rose-500">Falló: {fit.normalError}</p>}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="cond(G)" value={fit.rank < degree + 1 ? '∞' : fmt(fit.condG, 4)} hint={fit.rank < degree + 1 ? 'σ_min = 0: G es singular' : undefined} />
              <Stat label="cond(GᵀG)" value={fmt(fit.condGtG, 4)} />
              <Stat
                label="cond(G)²"
                value={fmt(fit.condG ** 2, 4)}
                hint={Math.abs(fit.condGtG / fit.condG ** 2 - 1) < 0.05 ? '≈ cond(GᵀG) ✔️' : 'GᵀG ya ni se puede calcular bien en doble precisión'}
              />
              <Stat label="Residuo ‖Ga − y‖" value={fmt(fit.qr ? fit.residualQR : fit.residualSVD, 6)} hint={`normales: ${fmt(fit.residualNormal, 6)}`} />
              <Stat label="Rango de G" value={`${fit.rank} de ${degree + 1}`} hint={fit.rank < degree + 1 ? 'columnas dependientes: solo la SVD responde' : 'rango completo ✔️'} />
              <Stat
                label="Cifras que se pueden perder"
                value={fit.rank < degree + 1 || fit.condG > 1e16 ? 'todas' : `≈ ${Math.max(0, Math.log10(fit.condG)).toFixed(1)}`}
                hint="≈ log₁₀ cond(G), de unas 16"
              />
              <Stat label="…con ecuaciones normales" value={fit.rank < degree + 1 || fit.condGtG > 1e16 ? 'todas' : `≈ ${Math.max(0, Math.log10(fit.condGtG)).toFixed(1)}`} hint="≈ log₁₀ cond(GᵀG)" />
            </div>
            {!fit.qr && (
              <div className="mt-3">
                <Alert kind="warn">🧩 {fit.qrError} La curva azul usa la pseudoinversa: entre las infinitas soluciones, la de norma mínima.</Alert>
              </div>
            )}
            {fit.qr && fit.condG > 1e14 && (
              <div className="mt-3">
                <Alert kind="error">
                  🚨 cond(G) ≈ {fmt(fit.condG, 2)} ≥ 1/ε ≈ 4.5·10¹⁵: incluso QR pierde casi todas las cifras. {!center && 'Centrar los datos (x − x̄) lo arregla.'}
                </Alert>
              </div>
            )}
            {fit.qr && fit.condGtG > 1e12 && (
              <div className="mt-3">
                <Alert kind="warn">
                  ⚠️ cond(GᵀG) ≈ {fmt(fit.condGtG, 2)}: con ~16 cifras de doble precisión, las ecuaciones normales pueden perder casi todas.
                  {!center && ' Prueba a centrar los datos.'}
                </Alert>
              </div>
            )}
            {preds.length > 0 && (
              <Table
                className="mt-4"
                head={['x', `Pronóstico (${fit.qr ? 'QR' : 'SVD'})`, 'Pronóstico (normales)', 'Diferencia']}
                rows={preds.map(x => [fmt(x, 8), fmt(evalQR(x), 8), fmt(evalN(x), 8), fmt(Math.abs(evalQR(x) - evalN(x)), 3)])}
              />
            )}
          </Card>
        </>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Modo 2: órbita del planeta
// ---------------------------------------------------------------------------
const ORBIT_COLORS = ['#f43f5e', '#f59e0b', '#10b981', '#a855f7', '#06b6d4', '#ec4899']

interface Perturbed {
  xs: number[]
  ys: number[]
  conic: Conic
  amp: number
}

function OrbitMode({ noise, setNoise, runs, setRuns }: {
  noise: number
  setNoise: (v: number) => void
  runs: Perturbed[]
  setRuns: (f: (r: Perturbed[]) => Perturbed[]) => void
}) {
  const [wide, setWide] = useState(false)
  const [wrap, width] = useWidth<HTMLDivElement>()
  const height = Math.round(width < 640 ? width * 0.95 : 460)
  const base = useMemo(() => fitConic(ORBIT_X, ORBIT_Y), [])
  const condA = useMemo(() => cond2(conicMatrix(ORBIT_X, ORBIT_Y)), [])

  // Misma escala en x e y para que la elipse no se deforme
  const cx = wide ? 0.4 : 0.32, cyc = wide ? 0.6 : 0.62
  const spanX = wide ? 6 : 2.1
  const spanY = (spanX * height) / width
  const xDom: [number, number] = [cx - spanX / 2, cx + spanX / 2]
  const yDom: [number, number] = [cyc - spanY / 2, cyc + spanY / 2]

  const curves = useMemo(() => {
    const grid = Math.min(220, Math.max(120, Math.round(width / 4)))
    const draw = (k: Conic) => marchingSquares((x, y) => conicValue(k, x, y), xDom[0], xDom[1], yDom[0], yDom[1], grid, Math.round((grid * height) / width))
    return { base: draw(base), runs: runs.map(r => draw(r.conic)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, runs, wide, width, height])

  const segPath = (segs: [number, number, number, number][], sx: (v: number) => number, sy: (v: number) => number) =>
    segs.map(([a, b, c, d]) => `M${sx(a).toFixed(1)},${sy(b).toFixed(1)}L${sx(c).toFixed(1)},${sy(d).toFixed(1)}`).join('')

  const addRun = () => {
    const xs = perturb(ORBIT_X, noise), ys = perturb(ORBIT_Y, noise)
    setRuns(r => [...r, { xs, ys, conic: fitConic(xs, ys), amp: noise }].slice(-ORBIT_COLORS.length))
  }

  const coefRow = (k: Conic) => [k.b, k.c, k.d, k.e, k.f].map(v => fmt(v, 5))

  return (
    <>
      <Card>
        <CardTitle>🪐 La órbita y sus perturbaciones</CardTitle>
        <div className="mb-3 grid items-end gap-3 sm:grid-cols-[1fr_auto]">
          <Slider label="Ruido uniforme ±" min={0} max={0.01} step={0.0005} value={noise} onChange={setNoise} format={v => v.toFixed(4)} />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addRun}>🎲 Perturbar</Button>
            <Button onClick={() => setRuns(() => [])} disabled={!runs.length}>🧹 Limpiar</Button>
          </div>
        </div>
        <div className="mb-3">
          <Segmented options={[{ value: 'cerca', label: '🔬 Cerca de los datos' }, { value: 'lejos', label: '🔭 Vista amplia' }]} value={wide ? 'lejos' : 'cerca'} onChange={v => setWide(v === 'lejos')} />
        </div>
        <div ref={wrap}>
          <Plot width={width} height={height} x={xDom} y={yDom}>
            {s => (
              <>
                {curves.runs.map((segs, i) => <path key={i} d={segPath(segs, s.sx, s.sy)} stroke={ORBIT_COLORS[i]} strokeWidth={1.6} fill="none" />)}
                <path d={segPath(curves.base, s.sx, s.sy)} stroke={COLORS.blue} strokeWidth={3} fill="none" />
                {runs.map((r, i) => r.xs.map((x, j) => <circle key={`${i}-${j}`} cx={s.sx(x)} cy={s.sy(r.ys[j])} r={2.5} fill={ORBIT_COLORS[i]} />))}
                {ORBIT_X.map((x, j) => <circle key={j} cx={s.sx(x)} cy={s.sy(ORBIT_Y[j])} r={4} className="fill-slate-900 dark:fill-white" />)}
                <circle cx={s.sx(0)} cy={s.sy(0)} r={7} fill="#facc15" stroke="#f59e0b" strokeWidth={2} />
              </>
            )}
          </Plot>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          ● negro: observaciones · <span style={{ color: COLORS.blue }}>azul</span>: órbita ajustada sin ruido · colores: órbitas con datos perturbados · ☀️ el origen.
        </p>
      </Card>

      <Card>
        <CardTitle>🔢 Coeficientes de x² + b·xy + c·y² + d·x + e·y + f = 0</CardTitle>
        <Table
          head={['Ajuste', 'b', 'c', 'd', 'e', 'f', 'tipo']}
          rows={[
            [<span key="o" style={{ color: COLORS.blue }}>● sin ruido</span>, ...coefRow(base), conicType(base)],
            ...runs.map((r, i) => [<span key={i} style={{ color: ORBIT_COLORS[i] }}>● ruido ±{r.amp.toFixed(4)}</span>, ...coefRow(r.conic), conicType(r.conic)]),
          ]}
        />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Stat label="cond(A) del sistema 10×5" value={fmt(condA, 4)} hint="calculado con valores singulares (Jacobi)" />
          <Stat label="Datos con 2 decimales" value="± 0.005" hint="el redondeo de las observaciones ya es «ruido» de este tamaño" />
        </div>
        {runs.length === 0 && <div className="mt-3"><Alert kind="info">Pulsa 🎲 <b>Perturbar</b> varias veces y compara las órbitas en la vista amplia. 🔭</Alert></div>}
      </Card>
    </>
  )
}

export default function Lab5LeastSquares() {
  const [mode, setMode] = useState<'poly' | 'orbit'>('poly')
  const [text, setText] = useState(DEMAND)
  const [noise, setNoise] = useState(0.005)
  const [runs, setRuns] = useState<Perturbed[]>([])
  const [degree, setDegree] = useState(1)
  const [center, setCenter] = useState(false)
  const [predText, setPredText] = useState('2011, 2012')

  return (
    <LabPage
      emoji="🪐"
      title="Mínimos cuadrados"
      subtitle="Cuando hay más ecuaciones que incógnitas, buscamos el x que minimiza ‖Gx − y‖₂."
      explanation={
        <>
          <p>Un sistema sobredeterminado Gx ≈ y casi nunca tiene solución exacta; se busca la que minimiza la suma de los cuadrados de los residuos.</p>
          <p>Las <b>ecuaciones normales</b> GᵀGx = Gᵀy son sencillas, pero <b>cond(GᵀG) = cond(G)²</b>: si G ya está mal condicionada se pierde el doble de cifras.</p>
          <p>Con <b>QR de Householder</b> (G = QR, Q ortogonal) se resuelve Rx = Qᵀy sin formar GᵀG; el error depende solo de cond(G). Coste O(mn²).</p>
          <p>En la <b>órbita</b>, una perturbación del tamaño del redondeo de los datos apenas mueve la curva cerca de las observaciones, pero lejos de ellas la órbita cambia muchísimo: el problema está <b>mal condicionado</b>.</p>
        </>
      }
      formula={['\\min_x \\|Gx-y\\|_2 \\;\\Longrightarrow\\; Rx = Q^{T}y', '\\operatorname{cond}(G^{T}G) = \\operatorname{cond}(G)^2']}
      examples={[
        { label: '⚡ Demanda eléctrica 2004–2010 (recta)', description: 'y = 10.5357x − 21046.32 · pronósticos 141.0 y 151.54', load: () => { setMode('poly'); setText(DEMAND); setDegree(1); setCenter(false); setPredText('2011, 2012') } },
        { label: '😱 Mismos datos, grado 3 sin centrar', description: 'cond(GᵀG) explota y las ecuaciones normales se estropean', load: () => { setMode('poly'); setText(DEMAND); setDegree(3); setCenter(false); setPredText('2011, 2012') } },
        { label: '🧩 Datos repetidos, grado 2', description: 'Solo dos x distintas: G no tiene rango completo y QR no puede', load: () => { setMode('poly'); setText('1, 1\n1, 3\n2, 2\n2, 4'); setDegree(2); setCenter(false); setPredText('3') } },
        { label: '🪐 Órbita del planeta con ruido 0.005', description: 'Pulsa «Perturbar» varias veces', load: () => { setMode('orbit'); setNoise(0.005); setRuns([]) } },
      ]}
      deeper={
        <>
          <Topic title="📏 ¿Qué mide el número de condición?" formula="\operatorname{cond}(A) = \|A\|\,\|A^{-1}\| \ge 1,\qquad \frac{\|\Delta x\|}{\|x\|} \lesssim \operatorname{cond}(A)\,\frac{\|\Delta b\|}{\|b\|}">
            <p>Es el factor por el que se puede amplificar un error relativo en los datos. En norma 2 vale σ_max/σ_min (cociente de valores singulares). Regla práctica: se pierden unas <b>log₁₀ cond(A)</b> cifras de las ~16 de la doble precisión; si cond(A) ≈ 1/ε no queda ninguna fiable.</p>
            <p>Ojo: un residuo pequeño <b>no garantiza</b> un error pequeño cuando cond(A) es grande. Es una propiedad del <i>problema</i>, no del algoritmo: un buen algoritmo (QR) no la empeora; uno malo (GᵀG) la eleva al cuadrado.</p>
          </Topic>
          <Topic title="🔄 ¿Y la inversa de cualquier matriz?" formula="A = U\Sigma V^{T}\;\Longrightarrow\; A^{+} = V\Sigma^{+}U^{T},\qquad \Sigma^{+} = \operatorname{diag}(1/\sigma_i \text{ si } \sigma_i \ne 0)">
            <p>Si A no es cuadrada o es singular, la herramienta es la <b>pseudoinversa de Moore–Penrose</b>, que sale de la SVD: x = A⁺b es la solución de mínimos cuadrados de norma mínima (la tarjeta verde de arriba). Si A es invertible, A⁺ = A⁻¹.</p>
            <p>Para una A cuadrada invertible se factoriza una vez <b>PA = LU</b> y se resuelve AX = I columna a columna (n sistemas triangulares, O(n³)). Pero en la práctica casi nunca se calcula A⁻¹: para A⁻¹b se resuelve el sistema Ax = b, que es más barato y más estable.</p>
          </Topic>
          <Analogy emoji="🎂"><b>Pastel repartido</b>: no hay un corte que deje a todos exactamente satisfechos, así que mínimos cuadrados busca el reparto que minimiza la suma de las quejas al cuadrado.</Analogy>
        </>
      }
    >
      <Segmented options={[{ value: 'poly', label: '📈 Recta / polinomio' }, { value: 'orbit', label: '🪐 Órbita del planeta' }]} value={mode} onChange={setMode} />
      {mode === 'poly' ? <PolyMode text={text} setText={setText} degree={degree} setDegree={setDegree} center={center} setCenter={setCenter} predText={predText} setPredText={setPredText} /> : <OrbitMode noise={noise} setNoise={setNoise} runs={runs} setRuns={setRuns} />}
    </LabPage>
  )
}
