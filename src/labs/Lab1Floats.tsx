import { useEffect, useMemo, useRef, useState } from 'react'
import { Analogy, Topic } from '../components/Deeper'
import LabPage from '../components/LabPage'
import Tex from '../components/Tex'
import { Alert, Button, Card, CardTitle, NumField, Stat, Table, TextField } from '../components/ui'
import { useWidth } from '../components/useWidth'
import { niceTicks } from '../components/Plot'
import {
  countFloats, fl, generateFloats, kahanSum, largestFloat, machineEpsilon, naiveSum, neumaierSum,
  pythonRepr, smallestPositive, validateSystem, type FloatSystem, type FlResult,
} from '../numerics/floats'
import { fmt } from '../lib/format'

/** Máximo de puntos que dibujamos (más allá el SVG se vuelve lento en el móvil). */
const MAX_POINTS = 50_000
const DIGITS = '0123456789ABCDEF'

function mantissaText(r: FlResult, beta: number): string {
  if (r.status !== 'ok') return '—'
  const sign = r.value < 0 ? '-' : ''
  return `${sign}0.${r.digits.map(d => DIGITS[d]).join('')} × ${beta}^${r.exponent}`
}

/** Recta numérica con zoom (rueda, pellizco, botones) y desplazamiento (arrastrar). */
function NumberLine({
  sys, floats, marks, view, setView,
}: {
  sys: FloatSystem
  floats: number[]
  marks: { x: number; color: string; label: string; row: number }[]
  view: [number, number]
  setView: (v: [number, number]) => void
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>()
  const svgRef = useRef<SVGSVGElement>(null)
  const height = 156
  const pad = 16
  const W = width - 2 * pad
  const [lo, hi] = view
  const sx = (x: number) => pad + ((x - lo) / (hi - lo)) * W

  // Mantener la vista accesible en los manejadores nativos
  const viewRef = useRef(view)
  viewRef.current = view
  const zoomAt = (px: number, factor: number) => {
    const [a, b] = viewRef.current
    const c = a + ((px - pad) / W) * (b - a)
    setView([c - (c - a) * factor, c + (b - c) * factor])
  }

  // Rueda del ratón (listener no pasivo para poder evitar el scroll de la página)
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      zoomAt(e.clientX - rect.left, Math.exp(e.deltaY * 0.0015))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  // Arrastrar (1 dedo / ratón) y pellizcar (2 dedos)
  const pointers = useRef(new Map<number, number>())
  const gesture = useRef<{ view: [number, number]; x?: number; dist?: number; mid?: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    const rect = svgRef.current!.getBoundingClientRect()
    pointers.current.set(e.pointerId, e.clientX - rect.left)
    const ps = [...pointers.current.values()]
    gesture.current = ps.length === 1
      ? { view: viewRef.current, x: ps[0] }
      : { view: viewRef.current, dist: Math.abs(ps[0] - ps[1]), mid: (ps[0] + ps[1]) / 2 }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    const rect = svgRef.current!.getBoundingClientRect()
    pointers.current.set(e.pointerId, e.clientX - rect.left)
    const ps = [...pointers.current.values()]
    const g = gesture.current
    const [a, b] = g.view
    if (ps.length === 1 && g.x !== undefined) {
      const dx = ((ps[0] - g.x) / W) * (b - a)
      setView([a - dx, b - dx])
    } else if (ps.length >= 2 && g.dist) {
      const factor = g.dist / Math.max(4, Math.abs(ps[0] - ps[1]))
      const c = a + ((g.mid! - pad) / W) * (b - a)
      setView([c - (c - a) * factor, c + (b - c) * factor])
    }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const ps = [...pointers.current.values()]
    gesture.current = ps.length === 1 ? { view: viewRef.current, x: ps[0] } : null
  }

  // Un path por exponente: así se ve que el espaciado se multiplica por β al cambiar de exponente
  const groups = useMemo(() => {
    const out: { e: number; d: string }[] = []
    const yTop = 52, yBot = 92
    const inView = floats.filter(x => x >= lo && x <= hi)
    const step = Math.max(1, Math.ceil(inView.length / 20000))
    for (let e = sys.m; e <= sys.M; e++) {
      const low = sys.beta ** (e - 1), high = sys.beta ** e
      let d = ''
      for (let i = 0; i < inView.length; i += step) {
        const ax = Math.abs(inView[i])
        if (ax >= low && ax < high) d += `M${sx(inView[i]).toFixed(1)},${yTop}V${yBot}`
      }
      out.push({ e, d })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floats, lo, hi, width, sys])

  const ticks = niceTicks(lo, hi, width < 480 ? 4 : 8)
  const big = largestFloat(sys), tiny = smallestPositive(sys)
  const visibleCount = floats.filter(x => x >= lo && x <= hi).length

  return (
    <div ref={wrapRef} className="w-full">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="block cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {/* Zonas de overflow y de underflow */}
        <rect x={sx(big)} y={40} width={Math.max(0, sx(hi) - sx(big))} height={64} className="fill-rose-500/10" />
        <rect x={sx(lo)} y={40} width={Math.max(0, sx(-big) - sx(lo))} height={64} className="fill-rose-500/10" />
        <rect x={sx(-tiny)} y={40} width={Math.max(0, sx(tiny) - sx(-tiny))} height={64} className="fill-amber-400/15" />
        <line x1={pad} x2={pad + W} y1={92} y2={92} className="stroke-slate-400 dark:stroke-slate-600" />
        {groups.map(({ e, d }) => (
          <path key={e} d={d} strokeWidth={1.2} stroke={`hsl(${(((e - sys.m) * 47) % 360) + 200} 75% 55%)`} />
        ))}
        {/* El cero en otro color */}
        {lo <= 0 && hi >= 0 && <line x1={sx(0)} x2={sx(0)} y1={46} y2={98} strokeWidth={2} className="stroke-slate-800 dark:stroke-slate-100" />}
        {ticks.map(t => (
          <text key={t} x={sx(t)} y={112} textAnchor="middle" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">
            {fmt(t, 4)}
          </text>
        ))}
        {marks.map(mk => {
          if (!Number.isFinite(mk.x) || mk.x < lo || mk.x > hi) return null
          // fila 0: arriba; fila 2: arriba pero más baja (para no tapar a x); fila 1: debajo de la recta
          const labelY = [12, 146, 32][mk.row], dotY = [18, 128, 38][mk.row], lineEnd = mk.row === 1 ? 98 : 92
          return (
            <g key={mk.label}>
              <line x1={sx(mk.x)} x2={sx(mk.x)} y1={dotY} y2={lineEnd} stroke={mk.color} strokeWidth={2} />
              <circle cx={sx(mk.x)} cy={dotY} r={4} fill={mk.color} />
              <text x={sx(mk.x)} y={labelY - 2} textAnchor="middle" fontSize={11} fontWeight={600} fill={mk.color}>{mk.label}</text>
            </g>
          )
        })}
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Button onClick={() => zoomAt(pad + W / 2, 0.5)} title="Acercar">🔍 +</Button>
        <Button onClick={() => zoomAt(pad + W / 2, 2)} title="Alejar">🔍 −</Button>
        <Button onClick={() => setView([-big * 1.08, big * 1.08])}>🌍 Ver todo</Button>
        <Button onClick={() => setView([-tiny * sys.beta * 1.2, tiny * sys.beta * 1.2])}>🔬 Cerca de 0</Button>
        <span className="ml-auto text-xs text-slate-500">{visibleCount.toLocaleString('es')} flotantes a la vista · arrastra o pellizca</span>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Cada color es un exponente distinto. <span className="rounded bg-amber-400/30 px-1">Ámbar</span>: hueco de underflow.{' '}
        <span className="rounded bg-rose-500/20 px-1">Rosa</span>: overflow.
      </p>
    </div>
  )
}

function PythonDemo() {
  const xs = [1e100, ...Array<number>(10).fill(1e83)]
  const rows: { code: string; out: string; ok?: boolean }[] = [
    { code: '0.1 + 0.2', out: pythonRepr(0.1 + 0.2) },
    { code: '0.1 + 0.2 == 0.3', out: 0.1 + 0.2 === 0.3 ? 'True' : 'False', ok: false },
    { code: '0.3 * 3', out: pythonRepr(0.3 * 3) },
    { code: '1e100 + 1e83 == 1e100', out: 1e100 + 1e83 === 1e100 ? 'True' : 'False', ok: false },
    { code: "f'{0.1:.55f}'", out: (0.1).toFixed(55) },
    { code: 'sys.float_info.epsilon', out: pythonRepr(Number.EPSILON) },
    { code: '1 + 2**-53 == 1', out: 1 + 2 ** -53 === 1 ? 'True' : 'False', ok: false },
    { code: '1 + 2**-52 == 1', out: 1 + 2 ** -52 === 1 ? 'True' : 'False' },
  ]
  const sums = [
    { label: 'sum(xs)  # orden normal', v: naiveSum(xs), note: 'cada 1e83 se "pierde" al sumarse a 1e100' },
    { label: 'sum(reversed(xs))', v: naiveSum([...xs].reverse()), note: 'primero se suman los pequeños: 1e84 sí se nota' },
    { label: 'math.fsum(xs)  # Neumaier', v: neumaierSum(xs), note: 'suma compensada: guarda lo que se pierde' },
    { label: 'kahan(xs)', v: kahanSum(xs), note: 'Kahan clásico también lo recupera' },
  ]
  return (
    <Card>
      <CardTitle>🐍 Python / IEEE 754 en vivo</CardTitle>
      <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
        JavaScript y Python usan el mismo formato: <b>binary64</b> (β = 2, p = 53). Estos resultados se calculan ahora mismo en tu navegador.
      </p>
      <div className="overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100 sm:text-sm">
        {rows.map(r => (
          <div key={r.code}>
            <span className="text-emerald-400">&gt;&gt;&gt; </span>
            {r.code}
            <div className={`whitespace-nowrap ${r.ok === false ? 'text-rose-300' : 'text-sky-300'}`}>{r.out}</div>
          </div>
        ))}
        <div className="mt-2">
          <span className="text-emerald-400">&gt;&gt;&gt; </span>xs = [1e100] + [1e83] * 10
        </div>
        {sums.map(s => (
          <div key={s.label}>
            <span className="text-emerald-400">&gt;&gt;&gt; </span>
            {s.label}
            <div className="text-sky-300">
              {pythonRepr(s.v)} <span className="text-slate-500"># {s.note}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
        La suma exacta es 1e100 + 1e84. Un ulp de 1e100 vale 2²⁸⁰ ≈ 1.94·10⁸⁴, así que cada 1e83 suelto está por debajo de medio ulp y
        desaparece; 1e84 junto, no.
      </p>
    </Card>
  )
}

export default function Lab1Floats() {
  const [sys, setSys] = useState<FloatSystem>({ beta: 2, p: 3, m: -1, M: 1 })
  const [xText, setXText] = useState('1.3')
  const [view, setView] = useState<[number, number]>([-1.9, 1.9])

  const error = validateSystem(sys)
  const total = error ? 0 : countFloats(sys)
  const tooMany = total > MAX_POINTS
  const floats = useMemo(() => (error || tooMany ? [] : generateFloats(sys, MAX_POINTS)), [sys, error, tooMany])

  const x = Number(xText)
  const xValid = xText.trim() !== '' && Number.isFinite(x)
  const trunc = !error && xValid ? fl(x, sys, 'truncate') : null
  const near = !error && xValid ? fl(x, sys, 'nearest') : null

  const update = (patch: Partial<FloatSystem>) => setSys(s => ({ ...s, ...patch }))
  const fitView = (s: FloatSystem) => {
    if (validateSystem(s)) return
    const b = largestFloat(s) * 1.08
    setView([-b, b])
  }
  // Cuando cambian los parámetros, se reencuadra la recta
  useEffect(() => {
    fitView(sys)
  }, [sys])

  const load = (s: FloatSystem, xv: string, v?: [number, number]) => {
    setSys(s)
    setXText(xv)
    if (v) setTimeout(() => setView(v), 0)
  }

  const statusAlert = (r: FlResult | null) => {
    if (!r) return null
    if (r.status === 'overflow') return <Alert kind="error">💥 <b>Overflow</b>: |x| es mayor que el mayor flotante {fmt(largestFloat(sys))}.</Alert>
    if (r.status === 'underflow') return <Alert kind="warn">🫥 <b>Underflow</b>: |x| es menor que β^(m-1) = {fmt(smallestPositive(sys))}; se redondea a 0.</Alert>
    return null
  }

  return (
    <LabPage
      emoji="🔢"
      title="La recta de los flotantes"
      subtitle="Aritmética de punto flotante: el ordenador solo conoce un conjunto finito de números."
      explanation={
        <>
          <p>Un sistema F(β, p, m, M) contiene los números ±0.d₁d₂…dₚ × βᵉ con d₁ ≠ 0 y m ≤ e ≤ M, más el cero. Es un conjunto <b>finito</b>.</p>
          <p>Los flotantes <b>no están equiespaciados</b>: dentro de cada exponente la distancia es constante (βᵉ⁻ᵖ) y se multiplica por β al pasar al siguiente. Cerca de 0 hay un hueco (underflow).</p>
          <p>Cualquier real x se aproxima por fl(x). Con redondeo al más cercano el error relativo es como mucho ε/2 (la unidad de redondeo); truncando, menos de ε.</p>
          <p>Por eso 0.1 no existe en binario, y por eso sumar números de tamaños muy distintos pierde información.</p>
        </>
      }
      deeper={
        <>
          <Topic
            title="🎯 ¿Por qué importa tanto el épsilon de la máquina?"
            formula="\mathrm{fl}(x) = x(1+\delta),\quad |\delta| \le \tfrac{\varepsilon}{2}\qquad\varepsilon_{\text{doble}} = 2^{-52} \approx 2.22\times 10^{-16}"
          >
            <p>Es la cota del <b>error relativo</b> que se comete al guardar cualquier número: todo dato entra ya con un error de hasta ε/2. En doble precisión eso son unas <b>16 cifras</b>: ningún cálculo puede ser más exacto.</p>
            <p>Mira la consola de arriba: <code>1 + 2⁻⁵³</code> vuelve a dar 1 (está por debajo de ε/2), pero <code>1 + 2⁻⁵²</code> ya no.</p>
            <p>Se combina con la condición del problema: se pierden unas log₁₀ cond cifras, así que si <b>cond ≈ 1/ε ≈ 4.5·10¹⁵ no queda ninguna cifra correcta</b> (lo verás en el Lab 5).</p>
            <p>También dice cuándo parar un método iterativo: pedir una tolerancia relativa menor que ε no tiene sentido (el Lab 2 te avisa si lo intentas).</p>
          </Topic>
          <Analogy emoji="🧀">La recta de los flotantes es como un <b>queso suizo</b>: está llena de huecos. Un real que cae en un hueco no existe para la máquina y se redondea al borde más cercano; y los huecos son más grandes cuanto más lejos del centro (del 0).</Analogy>
        </>
      }
      formula={[
        '\\#F = 2(\\beta-1)\\beta^{p-1}(M-m+1)+1',
        '\\frac{|x-\\mathrm{fl}(x)|}{|x|} \\le \\tfrac12\\,\\varepsilon,\\qquad \\varepsilon = \\beta^{1-p}',
      ]}
      examples={[
        { label: '✅ F(2, 3, −1, 1): el de la clase', description: '25 elementos, el mayor es 1.75', load: () => load({ beta: 2, p: 3, m: -1, M: 1 }, '1.3') },
        { label: '🔟 Base 10: F(10, 2, −1, 2)', description: 'Redondear π = 3.14159… con 2 dígitos', load: () => load({ beta: 10, p: 2, m: -1, M: 2 }, '3.14159') },
        { label: '💥 Provocar overflow', description: 'F(2, 4, −2, 3) y x = 9', load: () => load({ beta: 2, p: 4, m: -2, M: 3 }, '9') },
      ]}
    >
      <Card>
        <CardTitle>⚙️ Parámetros del sistema F(β, p, m, M)</CardTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumField label="Base β (2–16)" value={sys.beta} integer min={2} max={16} onChange={v => update({ beta: v })} />
          <NumField label="Precisión p (1–6)" value={sys.p} integer min={1} max={6} onChange={v => update({ p: v })} />
          <NumField label="Exponente mínimo m" value={sys.m} integer min={-30} max={30} onChange={v => update({ m: v })} />
          <NumField label="Exponente máximo M" value={sys.M} integer min={-30} max={30} onChange={v => update({ M: v })} />
        </div>
        {error && <div className="mt-3"><Alert kind="error">{error}</Alert></div>}
        {!error && (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Cantidad de flotantes" value={total.toLocaleString('es')} hint={<Tex>{`2(${sys.beta}-1)\\,${sys.beta}^{${sys.p - 1}}(${sys.M}-(${sys.m})+1)+1`}</Tex>} />
            <Stat label="Mayor flotante" value={fmt(largestFloat(sys), 8)} hint={<Tex>{`(1-\\beta^{-p})\\beta^M`}</Tex>} />
            <Stat label="Menor positivo" value={fmt(smallestPositive(sys), 8)} hint={<Tex>{`\\beta^{m-1}`}</Tex>} />
            <Stat label="Épsilon de la máquina ε" value={fmt(machineEpsilon(sys), 8)} hint={<Tex>{`\\beta^{1-p}`}</Tex>} />
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>📏 Todos los flotantes sobre la recta</CardTitle>
        {tooMany ? (
          <Alert kind="warn">
            ⚠️ Este sistema tiene {total.toLocaleString('es')} flotantes: demasiados para dibujarlos (límite {MAX_POINTS.toLocaleString('es')}).
            Reduce p, β o el rango de exponentes. Las estadísticas de arriba siguen siendo válidas.
          </Alert>
        ) : error ? null : (
          <NumberLine
            sys={sys}
            floats={floats}
            view={view}
            setView={setView}
            marks={[
              ...(xValid ? [{ x, color: '#ef4444', label: 'x', row: 0 }] : []),
              ...(trunc?.status === 'ok' ? [{ x: trunc.value, color: '#f59e0b', label: 'trunc', row: 1 }] : []),
              ...(near?.status === 'ok' || near?.status === 'underflow' ? [{ x: near.value, color: '#10b981', label: 'fl(x)', row: 2 }] : []),
            ]}
          />
        )}
      </Card>

      <Card>
        <CardTitle>🎯 Redondear x</CardTitle>
        <div className="flex flex-wrap items-end gap-3">
          <TextField className="w-48" label="x =" value={xText} onChange={setXText} error={!xValid} />
          <Button
            disabled={!xValid || !!error}
            onClick={() => {
              const w = Math.max(Math.abs(x) * 0.3, smallestPositive(sys))
              setView([x - w, x + w])
            }}
          >
            🔎 Ir a x en la recta
          </Button>
        </div>
        {xValid && !error && trunc && near && (
          <div className="mt-4 space-y-3">
            {statusAlert(near) ?? statusAlert(trunc)}
            <Table
              head={['Modo', 'fl(x)', 'Mantisa × βᵉ', 'Error relativo']}
              rows={[
                ['✂️ Truncamiento', fmt(trunc.value, 10), mantissaText(trunc, sys.beta), fmt(trunc.relError, 4)],
                ['🎯 Al más cercano', fmt(near.value, 10), mantissaText(near, sys.beta), fmt(near.relError, 4)],
              ]}
            />
            <p className="text-xs text-slate-500">
              Cota teórica: truncando, error &lt; ε = {fmt(machineEpsilon(sys))}; redondeando, ≤ ε/2 = {fmt(machineEpsilon(sys) / 2)}.
            </p>
          </div>
        )}
      </Card>

      <PythonDemo />
    </LabPage>
  )
}
