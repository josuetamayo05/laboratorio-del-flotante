# Laboratorio del Flotante 🧪

Aplicación web educativa e interactiva para la asignatura **Matemática Numérica**
(Ciencia de la Computación, MATCOM, Universidad de La Habana, curso 2026-2027).

Son cinco laboratorios (y un extra) para **ver** lo que pasa dentro de los métodos
numéricos. Todo corre en el navegador, sin servidor. **Todos los métodos numéricos
están implementados a mano** en TypeScript en [`src/numerics/`](src/numerics/); la
única biblioteca matemática es `mathjs`, que se usa solo para leer las funciones que
escribe el usuario y derivarlas simbólicamente.

## Laboratorios

| # | Laboratorio | Métodos (archivo) | Complejidad |
|---|-------------|-------------------|-------------|
| 1 | 🔢 **La recta de los flotantes** | Generación de F(β,p,m,M), `fl(x)` por truncamiento y por redondeo, suma ingenua, Kahan y Neumaier ([floats.ts](src/numerics/floats.ts)) | Generar F: O(#F) = O(2(β−1)β^(p−1)(M−m+1)). `fl(x)`: O(p). Sumas: O(n) |
| 2 | 🏁 **Carrera de métodos** | Bisección, Regula Falsi, Newton-Raphson, Secante; variantes Illinois, Newton amortiguado y cuerda (Whittaker) ([roots.ts](src/numerics/roots.ts)) | O(1) por iteración (1–2 evaluaciones de f). Bisección: N = ⌊log₂((b−a)/tol)⌋+1 iteraciones (lineal, razón ½); Regula Falsi: lineal; Newton: cuadrática; Secante: orden ≈ 1.618 |
| 3 | 🌀 **Fractal de Newton** | Newton complejo + Horner para p y p′, raíces por Durand–Kerner ([newtonFractal.ts](src/numerics/newtonFractal.ts)); corre en un Web Worker | O(ancho·alto·maxIter·grado) |
| 4 | 〰️ **Polinomio vs spline** | Diferencias divididas (forma de Newton) + Horner; spline cúbico natural y sujeto con el algoritmo de Thomas, y sus momentos por Jacobi y Gauss–Seidel sin guardar la matriz; nodos de Chebyshev; energía de flexión ∫s″² ([interpolation.ts](src/numerics/interpolation.ts)) | Diferencias divididas O(n²); evaluar con Horner O(n); spline O(n) (Thomas) y evaluación O(log n) |
| 5 | 🪐 **Mínimos cuadrados** | QR de Householder, ecuaciones normales con Gauss y pivoteo, SVD por Jacobi de un lado y pseudoinversa A⁺ = VΣ⁺Uᵀ, Jacobi y Gauss–Seidel sin matriz ([linalg.ts](src/numerics/linalg.ts)); ajuste polinomial, cónica y marching squares ([leastSquares.ts](src/numerics/leastSquares.ts)) | QR: O(mn²); normales: O(mn² + n³); marching squares: O(nx·ny) |
| ⭐ | 💸 **Numérica en una app real** | Reparto de un costo en centavos enteros por el método del mayor residuo ([money.ts](src/numerics/money.ts)) | O(n log n) |

Cada laboratorio tiene: (a) la parte interactiva, (b) un recuadro **«¿Qué está
pasando?»** con la explicación y la fórmula clave (KaTeX) y (c) un recuadro
**«Pruébalo tú»** con ejemplos que se cargan con un clic y (d) un apartado plegable
**«📚 Para profundizar»** con la teoría de fondo (demostraciones, variantes de los
métodos, número de condición, pseudoinversa…) y analogías de la vida cotidiana.

### Detalles por laboratorio

- **Lab 1.** Dibuja todos los flotantes normalizados (más el cero) con zoom (rueda,
  pellizco, botones) y desplazamiento. Muestra cuántos hay, el mayor
  (1−β^−p)β^M, el menor positivo β^(m−1) y ε = β^(1−p). Redondea cualquier x
  (truncando y al más cercano), da la mantisa en base β, el error relativo y avisa de
  overflow/underflow. La sección Python/IEEE 754 calcula en vivo `0.1+0.2`, `0.3*3`,
  `1e100+1e83` y la suma de `[1e100] + [1e83]*10` en orden normal (1e+100), inverso
  y compensada (ambas 1.0000000000000002e+100).
- **Lab 2.** El usuario escribe f(x) (se acepta `log`/`ln`, `e^x`, `exp`, `sqrt`,
  `sin`…). Criterios de parada: paso relativo |x_{k+1}−x_k|/|x_{k+1}| < tol,
  |f(x)| < tol y máximo de iteraciones; en bisección se usa la cota (b−a)/2 < tol
  y el punto medio a+(b−a)/2. Tablas plegables, gráfica de error en escala
  logarítmica, cifras correctas de Newton (se duplican) y animación paso a paso con el
  intervalo de bisección y la tangente de Newton. La secante arranca con x₋₁ = a,
  x₀ = b. Con «➕ Variantes» se suman Illinois, Newton amortiguado (con su λ en la
  tabla) y el método de la cuerda.
- **Lab 3.** z³−1, z⁴−1 y z³−2z+2. Primero una vista previa a ¼ de resolución y luego
  la imagen completa; un trabajo nuevo cancela el anterior (se termina el worker).
  Clic/toque = zoom ×2, rueda, pellizco y arrastre. Descarga en PNG.
- **Lab 4.** Puntos que se añaden y arrastran con ratón o dedo (Pointer Events, con
  imán a una rejilla), tabla de diferencias divididas, fórmulas del polinomio y de
  cada tramo del spline, y el modo «Fenómeno de Runge» con n de 3 a 21 y el error
  máximo de cada interpolante, con nodos equiespaciados o de Chebyshev. Spline natural
  o sujeto, curva lineal a trozos (para ver las esquinas), energía de flexión de cada
  curva (el natural es el de curvatura mínima) y el sistema de los momentos resuelto
  también por Jacobi y Gauss–Seidel.
- **Lab 5.** Modo recta/polinomio (con el ejemplo de la demanda eléctrica 2004-2010,
  grado 1 a 6, opción de centrar los datos y pronósticos) que compara QR y
  ecuaciones normales y pseudoinversa (SVD), y muestra cond(G), cond(GᵀG), cond(G)²,
  el rango de G y las cifras que se pueden perder (≈ log₁₀ cond). Si G no tiene rango
  completo, QR avisa y la SVD da la solución de norma mínima. Modo órbita: ajusta
  x² + bxy + cy² + dx + ey + f = 0 (sistema 10×5), la dibuja con marching squares y
  permite perturbar los datos con ruido uniforme para ver el mal condicionamiento.

## Cómo correrlo

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev        # servidor de desarrollo en http://localhost:5173
npm test           # pruebas de src/numerics con Vitest
npm run build      # compilación de producción en dist/
npm run preview    # sirve dist/ para probar la versión de producción
```

Para abrirlo desde el móvil en la misma red Wi-Fi: `npm run dev -- --host` y abre la
dirección «Network» que aparece.

## Pruebas

Las pruebas están junto al código en `src/numerics/*.test.ts` e incluyen las pruebas
de aceptación del enunciado:

- F(2,3,−1,1) tiene 25 elementos y el mayor es 1.75.
- Suma de `[1e100, 10×1e83]`: 1e+100 en orden normal; 1.0000000000000002e+100 al
  revés y con suma compensada.
- x²−2 en [1,2] → 1.41421356…; x²−log(10+x) con x₀=1.5 → 1.5645919638;
  4cos(x)−eˣ en [0,1] → 0.9047882179; Newton duplica las cifras correctas.
- (1,2),(2,1),(3,6),(4,47) → 5x³−27x²+45x−21.
- Spline natural de (0,1),(1,1),(2,0),(3,10) → 1+x−x³; 1−2(x−1)−3(x−1)²+4(x−1)³;
  4(x−2)+9(x−2)²−3(x−2)³.
- Demanda eléctrica: y = 10.5357x − 21046.32, pronósticos 141.0 (2011) y 151.54 (2012).
- Órbita sin ruido: b≈−0.1436, c≈2.6356, d≈−0.5514, e≈−3.2229, f≈0.4329 (elipse).

## Publicarlo en Vercel

El proyecto es un sitio estático (Vite). El archivo [`vercel.json`](vercel.json)
redirige todas las rutas a `index.html` para que funcionen las URLs de React Router
(por ejemplo `/carrera`) al recargar la página.

**Opción A: desde la terminal**

```bash
npm install -g vercel
vercel login
vercel            # primera vez: acepta los valores detectados (Vite, npm run build, dist)
vercel --prod     # publica en producción
```

**Opción B: desde GitHub**

1. Sube el repositorio a GitHub.
2. En [vercel.com/new](https://vercel.com/new) importa el repositorio.
3. Vercel detecta Vite: *Build command* `npm run build`, *Output directory* `dist`.
4. Pulsa **Deploy**. Cada `git push` vuelve a publicar.

## Estructura

```
src/
├── numerics/        métodos numéricos (TypeScript puro) + pruebas Vitest
├── workers/         Web Worker del fractal
├── lib/             formato de números e intérprete de funciones (mathjs)
├── components/      layout, gráficas SVG, KaTeX, controles
├── labs/            los 5 laboratorios y el extra
└── pages/Home.tsx   portada
```

Tecnologías: React 19, TypeScript, Vite, Tailwind CSS 4, React Router, KaTeX, mathjs y
Vitest. Las gráficas están dibujadas a mano con SVG y canvas.
