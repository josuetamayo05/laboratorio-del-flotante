/// <reference lib="webworker" />
/**
 * Web Worker del fractal: calcula la imagen fuera del hilo principal para
 * que la interfaz no se congele mientras se hacen millones de iteraciones.
 */
import { renderNewtonFractal, type FractalParams } from '../numerics/newtonFractal'

export interface FractalRequest {
  id: number
  params: FractalParams
}
export interface FractalResponse {
  id: number
  width: number
  height: number
  pixels: Uint8ClampedArray<ArrayBuffer>
  ms: number
}

self.onmessage = (e: MessageEvent<FractalRequest>) => {
  const { id, params } = e.data
  const t0 = performance.now()
  const pixels = renderNewtonFractal(params) as Uint8ClampedArray<ArrayBuffer>
  const msg: FractalResponse = { id, width: params.width, height: params.height, pixels, ms: performance.now() - t0 }
  // Se transfiere el buffer (sin copiarlo)
  postMessage(msg, { transfer: [pixels.buffer] })
}
