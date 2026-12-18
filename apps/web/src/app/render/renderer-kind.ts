import { DEV } from '../core/env';

/**
 * Board renderer for the A/B benchmark (M07): `webgl` is the shipping WebGLRenderer; `webgpu` is three's WebGPURenderer,
 * and `webgpu-gl` the same renderer forced onto its WebGL2 backend. Dev builds only: ?renderer=… or
 * localStorage['aoth.renderer']. Production always gets `webgl` and never loads ./gpu.
 */
export type RendererKind = 'webgl' | 'webgpu' | 'webgpu-gl';

export function rendererKind(): RendererKind {
  if (!DEV || typeof location === 'undefined') return 'webgl';
  const v = new URLSearchParams(location.search).get('renderer') ?? localStorage.getItem('aoth.renderer');
  return v === 'webgpu' || v === 'webgpu-gl' ? v : 'webgl';
}

let gpu: typeof import('./gpu') | null = null;
/** Called once before the app starts (main.ts), so boards can build synchronously. */
export async function loadGpu() {
  if (rendererKind() !== 'webgl') gpu = await import('./gpu');
}
/** The WebGPU helpers when this page asked for WebGPURenderer, else null. */
export function gpuModule() { return gpu; }
