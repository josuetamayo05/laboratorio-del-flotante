import type { ReactNode } from 'react'
import Tex from './Tex'

/** Un apartado de «Para profundizar»: título, texto y, opcionalmente, una fórmula. */
export function Topic({ title, children, formula }: { title: ReactNode; children: ReactNode; formula?: string }) {
  return (
    <div>
      <h3 className="mb-1 font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <div className="space-y-1.5">{children}</div>
      {formula && <div className="mt-2 rounded-xl bg-white/70 px-2 dark:bg-slate-900/60"><Tex block>{formula}</Tex></div>}
    </div>
  )
}

/** Analogía cotidiana (para explicar la idea con un ejemplo de la vida real). */
export function Analogy({ emoji, children }: { emoji: string; children: ReactNode }) {
  return (
    <p className="rounded-xl bg-white/70 px-3 py-2 dark:bg-slate-900/60">
      <span className="mr-1.5 text-lg">{emoji}</span>
      {children}
    </p>
  )
}
