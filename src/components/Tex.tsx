import katex from 'katex'
import { useMemo } from 'react'

/** Renderiza LaTeX con KaTeX. `block` = fórmula centrada en su propia línea. */
export default function Tex({ children, block = false }: { children: string; block?: boolean }) {
  const html = useMemo(
    () => katex.renderToString(children, { displayMode: block, throwOnError: false, strict: false }),
    [children, block],
  )
  return block ? <div className="relative overflow-x-auto overflow-y-hidden" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />
}
