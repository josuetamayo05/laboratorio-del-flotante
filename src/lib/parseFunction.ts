import { derivative, parse, type MathNode } from 'mathjs'

export interface ParsedFunction {
  f: (x: number) => number
  df: (x: number) => number
  tex: string
  dTex: string
  dText: string
}

/** Acepta "ln" como sinónimo de log natural y "^" para potencias. */
function normalize(expr: string): string {
  return expr.replace(/\bln\s*\(/g, 'log(').replace(/\*\*/g, '^')
}

/** Comprueba que solo aparezca la variable x (y constantes como e, pi). */
function checkSymbols(node: MathNode) {
  const allowed = new Set(['x', 'e', 'E', 'pi', 'PI'])
  node.traverse((n, _path, parent) => {
    if (n.type === 'SymbolNode') {
      const name = (n as unknown as { name: string }).name
      const isFn = parent?.type === 'FunctionNode' && (parent as unknown as { fn: MathNode }).fn === n
      if (!isFn && !allowed.has(name)) throw new Error(`Variable desconocida «${name}»: usa solo x.`)
    }
  })
}

const toNumber = (v: unknown) => (typeof v === 'number' ? v : NaN)

/**
 * Interpreta f(x) con mathjs y calcula f'(x) SIMBÓLICAMENTE.
 * Lanza un error en español si la expresión no es válida.
 */
export function parseFunction(expr: string): ParsedFunction {
  let node: MathNode
  try {
    node = parse(normalize(expr))
  } catch (e) {
    throw new Error(`No entiendo la expresión: ${(e as Error).message}`)
  }
  checkSymbols(node)
  const code = node.compile()
  const dNode = derivative(node, 'x')
  const dCode = dNode.compile()
  const f = (x: number) => toNumber(code.evaluate({ x }))
  const df = (x: number) => toNumber(dCode.evaluate({ x }))
  // Prueba rápida: si evaluar lanza un error (función desconocida), avisamos ya
  try {
    f(0.123)
  } catch (e) {
    throw new Error((e as Error).message)
  }
  return { f, df, tex: node.toTex(), dTex: dNode.toTex(), dText: dNode.toString() }
}
