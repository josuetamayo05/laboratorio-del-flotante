import { useEffect, useState, type ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900 ${className}`}>
      {children}
    </section>
  )
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-lg font-semibold tracking-tight">{children}</h2>
}

type BtnVariant = 'primary' | 'secondary' | 'ghost'
export function Button({
  children, onClick, variant = 'secondary', disabled, className = '', title,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: BtnVariant
  disabled?: boolean
  className?: string
  title?: string
}) {
  const styles: Record<BtnVariant, string> = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm',
    secondary: 'bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700',
    ghost: 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
  }
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition active:scale-[.97] disabled:pointer-events-none disabled:opacity-40 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-950'

/**
 * Campo numérico que deja escribir estados intermedios ("-", "1e-") y solo
 * avisa al padre cuando el texto es un número válido.
 */
export function NumField({
  label, value, onChange, step, min, max, integer, className = '',
}: {
  label: ReactNode
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  integer?: boolean
  className?: string
}) {
  const [text, setText] = useState(String(value))
  useEffect(() => {
    if (Number(text) !== value) setText(String(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  const v = Number(text)
  const invalid = text.trim() === '' || !Number.isFinite(v) || (integer && !Number.isInteger(v)) ||
    (min !== undefined && v < min) || (max !== undefined && v > max)
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
      <input
        className={`${inputCls} ${invalid ? 'border-rose-400 dark:border-rose-500' : ''}`}
        inputMode={integer ? 'numeric' : 'decimal'}
        type="text"
        value={text}
        step={step}
        onChange={e => {
          setText(e.target.value)
          const n = Number(e.target.value)
          const ok = e.target.value.trim() !== '' && Number.isFinite(n) && (!integer || Number.isInteger(n)) &&
            (min === undefined || n >= min) && (max === undefined || n <= max)
          if (ok) onChange(n)
        }}
      />
    </label>
  )
}

export function TextField({
  label, value, onChange, placeholder, className = '', error,
}: {
  label: ReactNode
  value: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
  error?: boolean
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
      <input
        className={`${inputCls} ${error ? 'border-rose-400 dark:border-rose-500' : ''}`}
        value={value}
        placeholder={placeholder}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={e => onChange(e.target.value)}
      />
    </label>
  )
}

export function Segmented<T extends string>({
  options, value, onChange,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${o.value === value ? 'bg-white shadow-sm dark:bg-slate-950' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Slider({
  label, value, onChange, min, max, step = 1, format,
}: {
  label: ReactNode
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step?: number
  format?: (v: number) => string
}) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
        <span>{label}</span>
        <span className="font-mono text-slate-800 dark:text-slate-200">{format ? format(value) : value}</span>
      </span>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
    </label>
  )
}

export function Checkbox({ label, checked, onChange, color }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; color?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none">
      <input type="checkbox" className="size-4 accent-indigo-600" checked={checked} onChange={e => onChange(e.target.checked)} />
      {color && <span className="inline-block h-1 w-4 rounded" style={{ background: color }} />}
      {label}
    </label>
  )
}

export function Stat({ label, value, hint }: { label: ReactNode; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-0.5 font-mono text-base font-semibold break-all sm:text-lg">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
    </div>
  )
}

export function Alert({ kind = 'warn', children }: { kind?: 'warn' | 'error' | 'ok' | 'info'; children: ReactNode }) {
  const s = {
    warn: 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:border-amber-500/30',
    error: 'bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-500/10 dark:text-rose-200 dark:border-rose-500/30',
    ok: 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-200 dark:border-emerald-500/30',
    info: 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-500/10 dark:text-sky-200 dark:border-sky-500/30',
  }[kind]
  return <div className={`rounded-xl border px-3 py-2 text-sm ${s}`}>{children}</div>
}

/** Tabla con desplazamiento horizontal (para el móvil). */
export function Table({ head, rows, className = '' }: { head: ReactNode[]; rows: ReactNode[][]; className?: string }) {
  return (
    <div className={`overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 ${className}`}>
      <table className="w-full text-right font-mono text-xs whitespace-nowrap sm:text-sm">
        <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <tr>{head.map((h, i) => <th key={i} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
              {r.map((c, j) => <td key={j} className="px-3 py-1.5">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
