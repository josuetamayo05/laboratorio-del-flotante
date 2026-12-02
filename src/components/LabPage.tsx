import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Tex from './Tex'

export interface Example {
  label: string
  description?: string
  load: () => void
}

/**
 * Esqueleto común de cada laboratorio:
 *  (a) la parte interactiva (children),
 *  (b) "¿Qué está pasando?" con la explicación y la fórmula clave,
 *  (c) "Pruébalo tú" con ejemplos que se cargan con un clic.
 */
export default function LabPage({
  emoji, title, subtitle, children, explanation, formula, examples, deeper,
}: {
  emoji: string
  title: string
  subtitle: string
  children: ReactNode
  explanation: ReactNode
  formula: string | string[]
  examples: Example[]
  /** Notas de ampliación (recuadro plegable al final) */
  deeper?: ReactNode
}) {
  const formulas = Array.isArray(formula) ? formula : [formula]
  return (
    <div className="min-w-0 space-y-6">
      <div>
        <Link to="/" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">← Todos los laboratorios</Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          <span className="mr-2">{emoji}</span>
          {title}
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">{subtitle}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 sm:p-5 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <h2 className="mb-2 font-semibold">🤔 ¿Qué está pasando?</h2>
          <div className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{explanation}</div>
          <div className="mt-3 rounded-xl bg-white/70 px-2 dark:bg-slate-900/60">
            {formulas.map(f => <Tex key={f} block>{f}</Tex>)}
          </div>
        </section>
        <section className="min-w-0 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <h2 className="mb-2 font-semibold">🧑‍🔬 Pruébalo tú</h2>
          <div className="grid gap-2">
            {examples.map(ex => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  ex.load()
                  document.getElementById('zona-interactiva')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
                className="rounded-xl bg-white px-3 py-2.5 text-left text-sm shadow-sm ring-1 ring-emerald-200 transition hover:ring-emerald-400 active:scale-[.99] dark:bg-slate-900 dark:ring-emerald-500/30"
              >
                <span className="font-medium">{ex.label}</span>
                {ex.description && <span className="block text-xs text-slate-500 dark:text-slate-400">{ex.description}</span>}
              </button>
            ))}
          </div>
        </section>
      </div>

      <div id="zona-interactiva" className="scroll-mt-20 space-y-4">{children}</div>

      {deeper && (
        <details className="group rounded-2xl border border-amber-200 bg-amber-50/60 p-4 sm:p-5 dark:border-amber-500/30 dark:bg-amber-500/10">
          <summary className="flex items-center justify-between font-semibold">
            <span>📚 Para profundizar</span>
            <span className="text-sm font-normal text-slate-500 transition group-open:rotate-180">▾</span>
          </summary>
          <div className="deeper mt-3 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{deeper}</div>
        </details>
      )}
    </div>
  )
}
