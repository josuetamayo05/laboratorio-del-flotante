import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { EXTRA, LABS } from '../labs/registry'

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem('tema', dark ? 'oscuro' : 'claro')
    } catch {
      /* modo privado: no pasa nada */
    }
  }, [dark])
  return (
    <button
      onClick={() => setDark(d => !d)}
      className="grid size-10 place-items-center rounded-full text-xl transition hover:bg-slate-200/70 dark:hover:bg-slate-800"
      aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={dark ? 'Modo claro' : 'Modo oscuro'}
    >
      {dark ? '☀️' : '🌙'}
    </button>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
          <Link to="/" className="flex items-center gap-2 font-bold tracking-tight">
            <span className="text-2xl">🧪</span>
            <span className="hidden sm:inline">Laboratorio del Flotante</span>
          </Link>
          <nav className="ml-auto flex items-center gap-1 overflow-x-auto text-lg">
            {[...LABS, EXTRA].map(l => (
              <NavLink
                key={l.path}
                to={l.path}
                title={l.title}
                className={({ isActive }) =>
                  `grid size-10 shrink-0 place-items-center rounded-full transition ${isActive ? 'bg-indigo-100 dark:bg-indigo-500/20' : 'hover:bg-slate-200/70 dark:hover:bg-slate-800'}`
                }
              >
                {l.emoji}
              </NavLink>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 sm:py-10">{children}</main>
      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500 dark:border-slate-800">
        Matemática Numérica · Ciencia de la Computación · MATCOM, Universidad de La Habana · 2026-2027 🇨🇺
      </footer>
    </div>
  )
}
