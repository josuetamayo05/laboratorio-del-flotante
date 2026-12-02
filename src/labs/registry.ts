/** Datos de cada laboratorio (para la portada y la navegación). */
export interface LabInfo {
  path: string
  emoji: string
  title: string
  tagline: string
  topic: string
  /** Clases del degradado de la tarjeta */
  gradient: string
}

export const LABS: LabInfo[] = [
  {
    path: '/flotantes',
    emoji: '🔢',
    title: 'La recta de los flotantes',
    tagline: 'Dibuja todo F(β,p,m,M), redondea números y ve por qué 0.1 + 0.2 ≠ 0.3.',
    topic: 'Aritmética de punto flotante',
    gradient: 'from-sky-500 to-indigo-500',
  },
  {
    path: '/carrera',
    emoji: '🏁',
    title: 'Carrera de métodos',
    tagline: 'Bisección, Regula Falsi, Newton y Secante compiten por la misma raíz.',
    topic: 'Ceros de funciones',
    gradient: 'from-amber-500 to-rose-500',
  },
  {
    path: '/fractal',
    emoji: '🌀',
    title: 'Fractal de Newton',
    tagline: 'Newton en el plano complejo: ¿a qué raíz llega cada punto?',
    topic: 'Sensibilidad al punto inicial',
    gradient: 'from-fuchsia-500 to-purple-600',
  },
  {
    path: '/interpolacion',
    emoji: '〰️',
    title: 'Polinomio vs spline',
    tagline: 'Arrastra puntos y descubre el fenómeno de Runge.',
    topic: 'Interpolación',
    gradient: 'from-emerald-500 to-teal-600',
  },
  {
    path: '/minimos-cuadrados',
    emoji: '🪐',
    title: 'Mínimos cuadrados',
    tagline: 'QR vs ecuaciones normales y la órbita de un planeta mal condicionada.',
    topic: 'Ajuste de datos',
    gradient: 'from-orange-500 to-amber-500',
  },
]

export const EXTRA: LabInfo = {
  path: '/dinero',
  emoji: '💸',
  title: 'Numérica en una app real',
  tagline: 'Repartir 100 USD entre 3 productos sin perder un centavo.',
  topic: 'Extra',
  gradient: 'from-lime-500 to-green-600',
}
