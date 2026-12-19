import type * as THREE from 'three';

let cachedSoftwareWebGL: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  try {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('forceGpu') === '1') {
      return false;
    }
    if (cachedSoftwareWebGL !== null) {
      return cachedSoftwareWebGL;
    }
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareWebGL = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareWebGL = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareWebGL;
  } catch {
    cachedSoftwareWebGL = true;
    return true;
  }
}

export const detectSoftwareGl = detectSoftwareWebGL;

export function afterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  registerTimer?: (id: number) => void,
): () => void {
  let cancelled = false;
  let timerId = 0;
  let sync: WebGLSync | null = null;
  const gl = renderer.getContext() as WebGL2RenderingContext;

  const schedule = (fn: () => void, delayMs: number) => {
    timerId = window.setTimeout(fn, delayMs);
    registerTimer?.(timerId);
  };

  if (typeof gl.fenceSync !== 'function') {
    schedule(() => {
      if (!cancelled) cb();
    }, 16);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }

  sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    if (cancelled) return;
    const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
    if (status === gl.UNSIGNALED) {
      schedule(poll, 4);
    } else {
      if (sync) {
        gl.deleteSync(sync);
        sync = null;
      }
      schedule(() => {
        if (!cancelled) cb();
      }, 16);
    }
  };
  schedule(poll, 4);

  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
    if (sync) {
      gl.deleteSync(sync);
      sync = null;
    }
  };
}
