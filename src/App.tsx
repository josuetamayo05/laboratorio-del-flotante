import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'

// Cada laboratorio se carga bajo demanda (la portada abre rápido en el móvil)
const Lab1 = lazy(() => import('./labs/Lab1Floats'))
const Lab2 = lazy(() => import('./labs/Lab2Roots'))
const Lab3 = lazy(() => import('./labs/Lab3Fractal'))
const Lab4 = lazy(() => import('./labs/Lab4Interpolation'))
const Lab5 = lazy(() => import('./labs/Lab5LeastSquares'))
const Extra = lazy(() => import('./labs/ExtraMoney'))

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<p className="py-20 text-center text-slate-500">Cargando laboratorio… ⏳</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/flotantes" element={<Lab1 />} />
          <Route path="/carrera" element={<Lab2 />} />
          <Route path="/fractal" element={<Lab3 />} />
          <Route path="/interpolacion" element={<Lab4 />} />
          <Route path="/minimos-cuadrados" element={<Lab5 />} />
          <Route path="/dinero" element={<Extra />} />
          <Route path="*" element={<p className="py-20 text-center">Página no encontrada 🤷</p>} />
        </Routes>
      </Suspense>
    </Layout>
  )
}
