import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Analogy, Topic } from '../components/Deeper'
import LabPage from '../components/LabPage'
import { Button, Card, CardTitle, Segmented, Slider } from '../components/ui'
import { useWidth } from '../components/useWidth'
import { fmt } from '../lib/format'
import { polynomialRoots, type FractalParams, type RealPoly } from '../numerics/newtonFractal'
import type { FractalRequest, FractalResponse } from '../workers/fractal.worker'

type PolyId = 'z3' | 'z4' | 'z3b'
const POLYS: Record<PolyId, { label: string; coeffs: RealPoly; tex: string }> = {
  z3: { label: 'z³ − 1', coeffs: [1, 0, 0, -1], tex: 'z^3-1' },
  z4: { label: 'z⁴ − 1', coeffs: [1, 0, 0, 0, -1], tex: 'z^4-1' },
  z3b: { label: 'z³ − 2z + 2', coeffs: [1, 0, -2, 2], tex: 'z^3-2z+2' },
}
const PALETTE: [number, number, number][] = [
  [244, 63, 94], [34, 197, 94], [59, 130, 246], [245, 158, 11], [168, 85, 247],
]
const rgb = (c: [number, number, number]) => `rgb(${c.join(',')})`

interface View {
  cx: number
  cy: number
  span: number
}
const HOME: View = { cx: 0, cy: 0, span: 4 }

export default function Lab3Fractal() {
  const [polyId, setPolyId] = useState<PolyId>('z3')
  const [maxIter, setMaxIter] = useState(40)
  const [view, setView] = useState<View>(HOME)
  const [status, setStatus] = useState('')
  const [wrapRef, width] = useWidth<HTMLDivElement>()
  const height = Math.round(width < 640 ? width : Math.min(width * 0.62, 620))
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const workerRef = useRef<Worker | null>(null)
  const busy = useRef(false)
  const job = useRef(0)
  const [transform, setTransform] = useState('')

  const poly = POLYS[polyId]
  const roots = useMemo(() => polynomialRoots(poly.coeffs), [poly])

  // Escala para pantallas retina (limitada para que el móvil no sufra)
  const dpr = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 1.5)

  const draw = useCallback((res: FractalResponse) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const img = new ImageData(res.pixels, res.width, res.height)
    if (res.width === canvas.width) {
      ctx.putImageData(img, 0, 0)
    } else {
      // Vista previa de baja resolución: la estiramos
      const tmp = document.createElement('canvas')
      tmp.width = res.width
      tmp.height = res.height
      tmp.getContext('2d')!.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height)
    }
    setTransform('')
  }, [])

  const makeWorker = useCallback(() => {
    const w = new Worker(new URL('../workers/fractal.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<FractalResponse>) => {
      const res = e.data
      if (Math.floor(res.id / 2) !== job.current) return // resultado viejo
      draw(res)
      if (res.id % 2 === 1) {
        busy.current = false
        setStatus(`✅ Listo: ${res.width}×${res.height} píxeles en ${Math.round(res.ms)} ms`)
      }
    }
    return w
  }, [draw])

  useEffect(() => {
    workerRef.current = makeWorker()
    return () => workerRef.current?.terminate()
  }, [makeWorker])

  // Cada vez que cambia algo, se lanza un trabajo nuevo: primero una vista previa (1/4) y luego la imagen completa
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || width < 50) return
    const W = Math.round(width * dpr), H = Math.round(height * dpr)
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W
      canvas.height = H
    }
    // Si el worker sigue con un trabajo viejo, lo cancelamos de verdad
    if (busy.current) {
      workerRef.current?.terminate()
      workerRef.current = makeWorker()
    }
    busy.current = true
    const n = ++job.current
    setStatus('⏳ Calculando…')
    const base: Omit<FractalParams, 'width' | 'height'> = {
      coeffs: poly.coeffs, roots, cx: view.cx, cy: view.cy, span: view.span, maxIter, palette: PALETTE,
    }
    const send = (id: number, w: number, h: number) =>
      workerRef.current!.postMessage({ id, params: { ...base, width: w, height: h } } satisfies FractalRequest)
    send(2 * n, Math.max(1, Math.round(W / 4)), Math.max(1, Math.round(H / 4)))
    send(2 * n + 1, W, H)
  }, [view, maxIter, poly, roots, width, height, dpr, makeWorker])

  // --- Interacción: clic = zoom ×2, rueda, arrastrar y pellizcar ---
  const toComplex = (px: number, py: number, v: View = view) => ({
    x: v.cx + (px - width / 2) * (v.span / width),
    y: v.cy + (height / 2 - py) * (v.span / width),
  })
  const zoomAround = (px: number, py: number, factor: number, v: View = view): View => {
    const p = toComplex(px, py, v)
    // El punto bajo el cursor queda fijo
    return { cx: p.x + (v.cx - p.x) * factor, cy: p.y + (v.cy - p.y) * factor, span: v.span * factor }
  }

  const viewRef = useRef(view)
  viewRef.current = view
  const wheelTimer = useRef<number | undefined>(undefined)
  const pendingView = useRef<View | null>(null)
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const base = pendingView.current ?? viewRef.current
      const next = zoomAround(e.clientX - r.left, e.clientY - r.top, Math.exp(e.deltaY * 0.002), base)
      pendingView.current = next
      // Vista previa inmediata con CSS, cálculo real al terminar de girar la rueda
      const k = viewRef.current.span / next.span
      const c = { x: (next.cx - viewRef.current.cx) / (viewRef.current.span / width), y: (viewRef.current.cy - next.cy) / (viewRef.current.span / width) }
      setTransform(`translate(${-c.x * k}px, ${-c.y * k}px) scale(${k})`)
      clearTimeout(wheelTimer.current)
      wheelTimer.current = window.setTimeout(() => {
        setView(pendingView.current!)
        pendingView.current = null
      }, 180)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const start = useRef<{ pts: { x: number; y: number }[]; moved: boolean } | null>(null)
  const local = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const onDown = (e: React.PointerEvent) => {
    canvasRef.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
    start.current = { pts: [...pointers.current.values()].map(p => ({ ...p })), moved: false }
  }
  const gestureView = (): View | null => {
    const s = start.current
    if (!s) return null
    const now = [...pointers.current.values()]
    if (s.pts.length === 1 && now.length === 1) {
      const dx = now[0].x - s.pts[0].x, dy = now[0].y - s.pts[0].y
      const u = view.span / width
      return { cx: view.cx - dx * u, cy: view.cy + dy * u, span: view.span }
    }
    if (s.pts.length >= 2 && now.length >= 2) {
      const d0 = Math.hypot(s.pts[0].x - s.pts[1].x, s.pts[0].y - s.pts[1].y)
      const d1 = Math.hypot(now[0].x - now[1].x, now[0].y - now[1].y)
      const mx = (s.pts[0].x + s.pts[1].x) / 2, my = (s.pts[0].y + s.pts[1].y) / 2
      return zoomAround(mx, my, d0 / Math.max(10, d1))
    }
    return null
  }
  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !start.current) return
    pointers.current.set(e.pointerId, local(e))
    const s = start.current
    const now = [...pointers.current.values()]
    if (!s.moved && now.some((p, i) => s.pts[i] && Math.hypot(p.x - s.pts[i].x, p.y - s.pts[i].y) > 6)) s.moved = true
    if (!s.moved) return
    const next = gestureView()
    if (!next) return
    const k = view.span / next.span
    const u = view.span / width
    const tx = -((next.cx - view.cx) / u) * k, ty = ((next.cy - view.cy) / u) * k
    setTransform(`translate(${tx}px, ${ty}px) scale(${k})`)
  }
  const onUp = (e: React.PointerEvent) => {
    const s = start.current
    const p = local(e)
    if (s && !s.moved && s.pts.length === 1) {
      // clic: centramos en el punto pulsado y acercamos ×2
      const c = toComplex(p.x, p.y)
      setView({ cx: c.x, cy: c.y, span: view.span / 2 })
    } else if (s?.moved) {
      const next = gestureView()
      if (next) setView(next)
    }
    pointers.current.delete(e.pointerId)
    start.current = pointers.current.size ? { pts: [...pointers.current.values()].map(q => ({ ...q })), moved: true } : null
  }

  const download = () => {
    canvasRef.current?.toBlob(blob => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `fractal-newton-${polyId}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    })
  }

  const zoomLevel = HOME.span / view.span

  return (
    <LabPage
      emoji="🌀"
      title="Fractal de Newton"
      subtitle="Cada píxel es un punto inicial z₀ del plano complejo. Su color dice a qué raíz lo lleva Newton."
      explanation={
        <>
          <p>Aplicamos Newton a un polinomio p(z) desde cada punto z₀ y pintamos el píxel con el color de la raíz a la que converge; cuanto más oscuro, más iteraciones tardó. <b>Negro</b>: no convergió.</p>
          <p>Cerca de cada raíz la cuenca es tranquila (convergencia cuadrática). Pero en las <b>fronteras</b> entre cuencas los colores se mezclan sin fin: un cambio diminuto de z₀ cambia la raíz final.</p>
          <p>Esas fronteras son <b>fractales</b> (conjuntos de Julia): al hacer zoom reaparece la misma estructura. Por eso Newton es tan sensible al punto inicial.</p>
          <p>En z³ − 2z + 2 hay regiones negras: desde z₀ = 0 Newton cae en el ciclo 0 → 1 → 0 y nunca converge.</p>
        </>
      }
      formula="z_{k+1} = z_k - \frac{p(z_k)}{p'(z_k)},\qquad z_k \in \mathbb{C}"
      deeper={
        <>
          <Topic title="🧭 Newton para sistemas, visto en el plano" formula="z = x + iy:\quad J(x_k, y_k)\begin{pmatrix} h_x \\ h_y \end{pmatrix} = -\begin{pmatrix} \operatorname{Re} p \\ \operatorname{Im} p \end{pmatrix}">
            <p>Escribir p(z) = 0 con z = x + iy es un <b>sistema de dos ecuaciones reales</b> con dos incógnitas. La división p/p′ en complejos es exactamente resolver J h = −F con el jacobiano 2×2: el fractal es Newton para sistemas en acción.</p>
          </Topic>
          <Topic title="🎯 ¿Por qué tanta sensibilidad al punto inicial?">
            <p>La convergencia cuadrática de Newton es <b>local</b>: solo está garantizada si x₀ ya está cerca de una raíz simple. Lejos, la tangente puede mandar el iterado a cualquier parte; donde p′(z) ≈ 0 el paso es enorme.</p>
            <p>Por eso en la práctica se combina con métodos globales: bisección o Brent en una variable, o <b>Newton amortiguado</b> (pasos λh con λ ≤ 1), que el Lab 2 tiene en «Variantes».</p>
          </Topic>
          <Analogy emoji="🧅">Cada iteración de Newton es como quitar una <b>capa de cebolla</b>: te acerca al centro, la raíz. Pero si empiezas en la frontera entre dos cebollas, no sabes en cuál acabarás.</Analogy>
        </>
      }
      examples={[
        { label: '🌸 z³ − 1: las tres raíces de la unidad', description: 'La clásica, vista completa', load: () => { setPolyId('z3'); setView(HOME) } },
        { label: '🔍 Zoom en una frontera de z³ − 1', description: 'Centro (−0.5, 0), ×40: la estructura se repite', load: () => { setPolyId('z3'); setMaxIter(60); setView({ cx: -0.56, cy: 0, span: 0.1 }) } },
        { label: '🕳️ z³ − 2z + 2: puntos que no convergen', description: 'Ciclo 0 → 1 → 0 (manchas negras)', load: () => { setPolyId('z3b'); setView({ cx: 0, cy: 0, span: 3 }) } },
      ]}
    >
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <Segmented
            options={(Object.keys(POLYS) as PolyId[]).map(id => ({ value: id, label: POLYS[id].label }))}
            value={polyId}
            onChange={id => { setPolyId(id); setView(HOME) }}
          />
          <div className="w-full sm:w-56"><Slider label="Iteraciones máximas" min={10} max={150} value={maxIter} onChange={setMaxIter} /></div>
        </div>

        <div ref={wrapRef} className="relative w-full overflow-hidden rounded-xl bg-black" style={{ height }}>
          <canvas
            ref={canvasRef}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className="block cursor-zoom-in touch-none"
            style={{ width, height, transform, transformOrigin: 'center' }}
          />
          {/* Raíces marcadas encima */}
          <svg className="pointer-events-none absolute inset-0" width={width} height={height}>
            {roots.map(([re, im], i) => {
              const u = view.span / width
              const px = width / 2 + (re - view.cx) / u, py = height / 2 - (im - view.cy) / u
              return <circle key={i} cx={px} cy={py} r={5} fill="white" stroke="black" strokeWidth={1.5} />
            })}
          </svg>
          <div className="pointer-events-none absolute bottom-2 left-2 rounded-lg bg-black/60 px-2 py-1 font-mono text-[11px] text-white">
            centro {fmt(view.cx, 6)} {view.cy >= 0 ? '+' : '−'} {fmt(Math.abs(view.cy), 6)}i · zoom ×{fmt(zoomLevel, 4)}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={() => setView(v => ({ ...v, span: v.span * 2 }))}>🔍 Alejar</Button>
          <Button onClick={() => setView(HOME)}>🏠 Reiniciar</Button>
          <Button variant="primary" onClick={download}>💾 Descargar PNG</Button>
          <span className="text-xs text-slate-500 sm:ml-auto">{status}</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">Toca o haz clic para acercar ×2 · rueda del ratón o pellizco para zoom · arrastra para moverte.</p>
      </Card>

      <Card>
        <CardTitle>🎨 Raíces de p(z) = {poly.label}</CardTitle>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">Calculadas con el método de Durand–Kerner (también implementado a mano). Cada una tiene su color:</p>
        <div className="flex flex-wrap gap-2">
          {roots.map(([re, imRaw], i) => {
            const im = Math.abs(imRaw) < 1e-12 ? 0 : imRaw
            return (
            <span key={i} className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 font-mono text-sm dark:bg-slate-800/60">
              <span className="size-3 rounded-full" style={{ background: rgb(PALETTE[i]) }} />
              {fmt(re, 6)} {im >= 0 ? '+' : '−'} {fmt(Math.abs(im), 6)}i
            </span>
            )
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          ⚙️ El cálculo corre en un <b>Web Worker</b>: primero una vista previa a ¼ de resolución y luego la imagen completa. Coste O(píxeles × iteraciones × grado).
        </p>
      </Card>
    </LabPage>
  )
}
