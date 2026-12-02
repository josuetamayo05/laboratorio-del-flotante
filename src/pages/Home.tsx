import { Link } from 'react-router-dom'
import { EXTRA, LABS, type LabInfo } from '../labs/registry'

function LabCard({ lab, index }: { lab: LabInfo; index?: number }) {
  return (
    <Link
      to={lab.path}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
    >
      <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${lab.gradient}`} />
      <div className="flex items-start justify-between">
        <span className={`grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-2xl shadow-sm ${lab.gradient}`}>{lab.emoji}</span>
        <span className="text-xs font-medium text-slate-400">{index !== undefined ? `Lab ${index + 1}` : '⭐ Extra'}</span>
      </div>
      <p className="mt-4 text-xs font-semibold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">{lab.topic}</p>
      <h3 className="mt-1 text-lg font-semibold tracking-tight">{lab.title}</h3>
      <p className="mt-1 flex-1 text-sm text-slate-600 dark:text-slate-400">{lab.tagline}</p>
      <span className="mt-4 text-sm font-medium text-indigo-600 group-hover:underline dark:text-indigo-400">Entrar al laboratorio →</span>
    </Link>
  )
}

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -top-6 -right-4 text-[9rem] leading-none opacity-15 select-none sm:text-[13rem]">🧪</div>
        <p className="text-sm font-medium text-indigo-100">Matemática Numérica · MATCOM · UH</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">Laboratorio del Flotante 🧪</h1>
        <p className="mt-4 max-w-xl text-indigo-50 sm:text-lg">
          Cinco experimentos interactivos para <b>ver</b> lo que pasa dentro de los métodos numéricos: dónde viven los flotantes,
          quién gana la carrera hacia una raíz, por qué Newton dibuja fractales y cuándo un polinomio se vuelve loco.
        </p>
        <div className="mt-6 flex flex-wrap gap-2 font-mono text-sm">
          <span className="rounded-full bg-white/15 px-3 py-1">0.1 + 0.2 = 0.30000000000000004</span>
          <span className="rounded-full bg-white/15 px-3 py-1">ε = β¹⁻ᵖ</span>
          <span className="rounded-full bg-white/15 px-3 py-1">cond(GᵀG) = cond(G)²</span>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold tracking-tight">🔬 Laboratorios</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LABS.map((l, i) => <LabCard key={l.path} lab={l} index={i} />)}
          <LabCard lab={EXTRA} />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <h2 className="mb-2 font-semibold text-slate-800 dark:text-slate-200">🛠️ ¿Cómo está hecho?</h2>
        Todos los métodos (bisección, Newton, diferencias divididas, spline con Thomas, QR de Householder, marching squares…)
        están programados a mano en TypeScript y corren en tu navegador. Solo se usa <code>mathjs</code> para leer las funciones
        que escribes y derivarlas simbólicamente.
      </section>
    </div>
  )
}
