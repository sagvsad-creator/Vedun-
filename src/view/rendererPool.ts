import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BlendFunction,
  BloomEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import type { GraphicsPresetId } from '../core/events';
import { detectSoftwareWebGL } from './softwareGl';
import type { LoadProgressEvent } from './textureCache';

export interface PooledRendererHandle {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  envTexture: THREE.Texture | null;
  shadersCompiled: boolean;
  ensureEnvTexture: () => THREE.Texture | null;
  markShadersCompiled: () => void;
  attachToMount: (
    mountEl: HTMLElement,
    width: number,
    height: number,
    quality?: GraphicsPresetId,
    onProgress?: (ev: LoadProgressEvent) => void,
  ) => void;
  detachForPool: () => void;
  acquireComposer: (
    gfx: GraphicsPresetId,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
  ) => EffectComposer | null;
  releaseComposer: () => void;
}

interface SharedPoolState {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  envTarget: THREE.WebGLRenderTarget | null;
  envTexture: THREE.Texture | null;
  shadersCompiled: boolean;
  composer: EffectComposer | null;
  composerGfx: GraphicsPresetId | null;
  renderPass: RenderPass | null;
  composerPasses: EffectPass[];
  inUse: boolean;
}

let sharedPool: SharedPoolState | null = null;
const DETACHED_SCENE = new THREE.Scene();
const DETACHED_CAMERA = new THREE.PerspectiveCamera();

function resetComposerBindings(pool: SharedPoolState): void {
  if (pool.renderPass) {
    pool.renderPass.mainScene = DETACHED_SCENE;
    pool.renderPass.mainCamera = DETACHED_CAMERA;
  }
  for (let i = 0; i < pool.composerPasses.length; i++) {
    pool.composerPasses[i].mainScene = DETACHED_SCENE;
    pool.composerPasses[i].mainCamera = DETACHED_CAMERA;
  }
}

function disposeComposerFromPool(pool: SharedPoolState): void {
  resetComposerBindings(pool);
  pool.composer?.dispose();
  pool.composer = null;
  pool.composerGfx = null;
  pool.renderPass = null;
  pool.composerPasses = [];
}

function createSharedPool(isSoftwareGl: boolean): SharedPoolState {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = isSoftwareGl ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.setPixelRatio(isSoftwareGl ? 0.75 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('data-testid', 'game-canvas');

  return {
    renderer,
    isSoftwareGl,
    envTarget: null,
    envTexture: null,
    shadersCompiled: false,
    composer: null,
    composerGfx: null,
    renderPass: null,
    composerPasses: [],
    inUse: false,
  };
}

export function acquireThreeRenderer(opts: {
  container: HTMLElement;
  width: number;
  height: number;
  quality?: GraphicsPresetId;
  onLoadProgress?: (ev: LoadProgressEvent) => void;
}): PooledRendererHandle {
  const isSoftwareGl = detectSoftwareWebGL();
  if (!sharedPool) {
    sharedPool = createSharedPool(isSoftwareGl);
  }
  const pool = sharedPool;
  pool.inUse = true;

  const ensureEnvTexture = (): THREE.Texture | null => {
    if (pool.envTexture || pool.isSoftwareGl) {
      return pool.envTexture;
    }
    const pmremGenerator = new THREE.PMREMGenerator(pool.renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmremGenerator.dispose();
    pool.envTarget = envTarget;
    pool.envTexture = envTarget.texture;
    return pool.envTexture;
  };

  const attachToMount: PooledRendererHandle['attachToMount'] = (
    mountEl,
    w,
    h,
    quality,
    onProgress,
  ) => {
    const safeW = Math.max(1, w);
    const safeH = Math.max(1, h);
    if (pool.renderer.domElement.parentNode !== mountEl) {
      mountEl.appendChild(pool.renderer.domElement);
    }
    pool.renderer.setSize(safeW, safeH);
    pool.composer?.setSize(safeW, safeH);
    if (quality === 'low' || pool.isSoftwareGl) {
      pool.renderer.shadowMap.enabled = false;
    } else if (quality) {
      pool.renderer.shadowMap.enabled = true;
    }
    if (pool.shadersCompiled) {
      onProgress?.({ pct: 100, stage: 'ready' });
    }
  };

  const detachForPool = () => {
    const dom = pool.renderer.domElement;
    if (dom.parentNode) {
      dom.parentNode.removeChild(dom);
    }
    resetComposerBindings(pool);
    pool.inUse = false;
  };

  attachToMount(opts.container, opts.width, opts.height, opts.quality, opts.onLoadProgress);

  return {
    renderer: pool.renderer,
    isSoftwareGl: pool.isSoftwareGl,
    get envTexture() {
      return pool.envTexture;
    },
    get shadersCompiled() {
      return pool.shadersCompiled;
    },
    ensureEnvTexture,
    markShadersCompiled() {
      pool.shadersCompiled = true;
    },
    attachToMount,
    detachForPool,
    acquireComposer(gfx, scene, camera, width, height) {
      if (pool.isSoftwareGl || gfx === 'low') {
        if (pool.composer) {
          disposeComposerFromPool(pool);
        }
        return null;
      }
      if (pool.composer && pool.composerGfx === gfx) {
        if (pool.renderPass) {
          pool.renderPass.mainScene = scene;
          pool.renderPass.mainCamera = camera;
        }
        for (const p of pool.composerPasses) {
          p.mainScene = scene;
          p.mainCamera = camera;
        }
        pool.composer.setSize(Math.max(1, width), Math.max(1, height));
        return pool.composer;
      }

      disposeComposerFromPool(pool);

      try {
        const composer = new EffectComposer(pool.renderer, { frameBufferType: THREE.HalfFloatType });
        const renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);

        const bloom = new BloomEffect({
          mipmapBlur: true,
          luminanceThreshold: 0.88,
          intensity: gfx === 'ultra' ? 0.72 : 0.56,
        });
        const toneMapping = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
        const vignette = new VignetteEffect({ darkness: 0.52, offset: 0.24 });
        const filmNoise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
        filmNoise.blendMode.opacity.value = gfx === 'ultra' ? 0.08 : 0.065;

        const passes: EffectPass[] = [];
        const p1 = new EffectPass(camera, bloom, toneMapping, vignette, filmNoise);
        composer.addPass(p1);
        passes.push(p1);
        composer.setSize(Math.max(1, width), Math.max(1, height));
        pool.composer = composer;
        pool.composerGfx = gfx;
        pool.renderPass = renderPass;
        pool.composerPasses = passes;
        return composer;
      } catch (err) {
        console.warn('[Vedun] PostFX fallback:', err);
        disposeComposerFromPool(pool);
        return null;
      }
    },
    releaseComposer() {
      if (pool.composer) {
        disposeComposerFromPool(pool);
      }
    },
  };
}

export function releaseThreeRenderer(handle?: PooledRendererHandle | null): void {
  if (handle) {
    handle.detachForPool();
    return;
  }
  if (sharedPool) {
    const dom = sharedPool.renderer.domElement;
    if (dom.parentNode) {
      dom.parentNode.removeChild(dom);
    }
    sharedPool.inUse = false;
  }
}

export function hasPooledRenderer(): boolean {
  return sharedPool !== null;
}

export function isPooledRendererInUse(): boolean {
  return Boolean(sharedPool?.inUse);
}

export function disposeSharedThreeRenderer(): void {
  if (!sharedPool) return;
  const dom = sharedPool.renderer.domElement;
  if (dom.parentNode) {
    dom.parentNode.removeChild(dom);
  }
  disposeComposerFromPool(sharedPool);
  sharedPool.envTarget?.dispose();
  sharedPool.envTarget = null;
  sharedPool.envTexture = null;
  sharedPool.renderer.dispose();
  sharedPool = null;
}
