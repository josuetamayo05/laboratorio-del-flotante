import { useState } from 'react'
import LabPage from '../components/LabPage'
import { Alert, Card, CardTitle, NumField, Stat, Table, TextField } from '../components/ui'
import { formatCents, largestRemainderSplit, naiveSplit } from '../numerics/money'

interface Product {
  name: string
  price: number
}

export default function ExtraMoney() {
  const [total, setTotal] = useState(100)
  const [products, setProducts] = useState<Product[]>([
    { name: '📱 Funda', price: 12 },
    { name: '🔌 Cargador', price: 12 },
    { name: '🎧 Audífonos', price: 12 },
  ])
  const setProduct = (i: number, patch: Partial<Product>) =>
    setProducts(ps => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)))

  const weights = products.map(p => p.price)
  const W = weights.reduce((s, w) => s + w, 0)
  const valid = W > 0 && total >= 0
  const totalCents = Math.round(total * 100)

  const naive = valid ? naiveSplit(total, weights) : []
  // Suma con flotantes, tal y como la haría un programa ingenuo
  const naiveSum = naive.reduce((s, v) => s + v, 0)
  const fixed = valid ? largestRemainderSplit(totalCents, weights) : []
  const exact = weights.map(w => (totalCents * w) / W)
  const fixedSum = fixed.reduce((s, v) => s + v, 0)
  // Quiénes recibieron el centavo extra
  const extra = fixed.map((c, i) => c - Math.floor(exact[i]))

  return (
    <LabPage
      emoji="💸"
      title="Numérica en una app real"
      subtitle="Una tienda reparte el costo de envío entre los productos del carrito, proporcional al precio de cada uno."
      explanation={
        <>
          <p>Cada parte exacta es total·pᵢ/Σp, que casi nunca cabe en centavos. Si redondeamos cada parte por separado, los errores de redondeo <b>se acumulan</b> y la suma ya no es el total.</p>
          <p>Además, 0.01 no es representable en binario: sumar importes con flotantes da cosas como 99.99000000000001.</p>
          <p>La solución profesional: trabajar con <b>centavos enteros</b> (exactos) y repartir el resto con el método del <b>mayor residuo</b>: se da la parte entera a cada uno y los centavos que sobran a quienes tienen mayor parte fraccionaria.</p>
        </>
      }
      formula="c_i = \left\lfloor \frac{T\,p_i}{\sum_j p_j} \right\rfloor + \begin{cases}1 & \text{si } i \text{ está entre los } R \text{ mayores residuos}\\ 0 & \text{si no}\end{cases},\quad R = T - \sum_i \left\lfloor \tfrac{T p_i}{\sum p_j}\right\rfloor"
      examples={[
        { label: '🟰 100 USD entre 3 productos iguales', description: '33.33 × 3 = 99.99: ¡falta un centavo!', load: () => { setTotal(100); setProducts([{ name: '📱 Funda', price: 12 }, { name: '🔌 Cargador', price: 12 }, { name: '🎧 Audífonos', price: 12 }]) } },
        { label: '🪙 5 centavos entre 3', description: 'Redondeando, cada uno paga 0.02 y se cobran 0.06: ¡sobra un centavo!', load: () => { setTotal(0.05); setProducts([{ name: '🍬 Caramelo', price: 1 }, { name: '🍭 Piruleta', price: 1 }, { name: '🍫 Chocolate', price: 1 }]) } },
        { label: '🛒 Precios distintos', description: '100 USD entre artículos de 7, 11 y 13 USD', load: () => { setTotal(100); setProducts([{ name: '📘 Libro', price: 7 }, { name: '🖊️ Bolígrafos', price: 11 }, { name: '🎒 Mochila', price: 13 }]) } },
      ]}
    >
      <Card>
        <CardTitle>🛒 Carrito</CardTitle>
        <NumField className="mb-4 max-w-xs" label="Costo de envío total (USD)" value={total} min={0} onChange={setTotal} />
        <div className="grid gap-3 sm:grid-cols-3">
          {products.map((p, i) => (
            <div key={i} className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <TextField label="Producto" value={p.name} onChange={v => setProduct(i, { name: v })} />
              <NumField label="Precio (USD)" value={p.price} min={0} onChange={v => setProduct(i, { price: v })} />
            </div>
          ))}
        </div>
      </Card>

      {!valid ? (
        <Alert kind="error">Los precios deben sumar algo positivo.</Alert>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Card className={Math.abs(naiveSum - total) > 1e-9 || String(naiveSum) !== String(total) ? 'ring-2 ring-rose-400/60' : ''}>
              <CardTitle>😬 Con flotantes y redondeo por separado</CardTitle>
              <div className="rounded-xl bg-slate-900 p-3 font-mono text-sm text-slate-100">
                {naive.map((v, i) => <div key={i}>{products[i].name}: <span className="text-sky-300">{v.toFixed(2)}</span></div>)}
                <div className="mt-2 border-t border-slate-700 pt-2">suma = <span className="text-rose-300">{String(naiveSum)}</span></div>
              </div>
              <div className="mt-3">
                {naiveSum.toFixed(2) !== total.toFixed(2) ? (
                  <Alert kind="error">❌ Se cobran {naiveSum.toFixed(2)} en vez de {total.toFixed(2)} USD.</Alert>
                ) : String(naiveSum) !== String(total) ? (
                  <Alert kind="warn">⚠️ Redondeado parece bien, pero en memoria la suma es {String(naiveSum)}.</Alert>
                ) : (
                  <Alert kind="ok">Esta vez cuadra por casualidad. Prueba los otros ejemplos.</Alert>
                )}
              </div>
            </Card>

            <Card className="ring-2 ring-emerald-400/60">
              <CardTitle>✅ Centavos enteros + mayor residuo</CardTitle>
              <div className="rounded-xl bg-slate-900 p-3 font-mono text-sm text-slate-100">
                {fixed.map((c, i) => (
                  <div key={i}>
                    {products[i].name}: <span className="text-emerald-300">{formatCents(c)}</span>
                    {extra[i] > 0 && <span className="text-amber-300"> (+1¢)</span>}
                  </div>
                ))}
                <div className="mt-2 border-t border-slate-700 pt-2">suma = <span className="text-emerald-300">{fixedSum} centavos = {formatCents(fixedSum)}</span></div>
              </div>
              <div className="mt-3"><Alert kind="ok">La suma es exactamente {formatCents(totalCents)} USD. 🎉</Alert></div>
            </Card>
          </div>

          <Card>
            <CardTitle>🔍 Paso a paso del mayor residuo</CardTitle>
            <Table
              head={['Producto', 'Parte exacta (¢)', 'Parte entera', 'Residuo', 'Centavo extra', 'Final (USD)']}
              rows={products.map((p, i) => [
                p.name,
                exact[i].toFixed(4),
                Math.floor(exact[i]),
                (exact[i] - Math.floor(exact[i])).toFixed(4),
                extra[i] > 0 ? '✅ +1' : '—',
                formatCents(fixed[i]),
              ])}
            />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Total en centavos T" value={totalCents} />
              <Stat label="Σ partes enteras" value={exact.reduce((s, e) => s + Math.floor(e), 0)} />
              <Stat label="Centavos a repartir R" value={totalCents - exact.reduce((s, e) => s + Math.floor(e), 0)} />
            </div>
          </Card>
        </>
      )}
    </LabPage>
  )
}
