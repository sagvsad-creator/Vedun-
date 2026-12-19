import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { createAAATextureSuite, createAAATextureSuiteAsync, type AAATextureSuite } from './textures';

export type LoadingStage = 'textures' | 'ktx2' | 'world' | 'shaders' | 'ready';

export interface LoadProgressEvent {
  pct: number;
  stage: LoadingStage;
}

export interface Ktx2PbrOverride {
  mudAlbedo?: THREE.CompressedTexture | THREE.Texture;
  woodAlbedo?: THREE.CompressedTexture | THREE.Texture;
  stoneAlbedo?: THREE.CompressedTexture | THREE.Texture;
}

interface CachedTextureEntry {
  suite: AAATextureSuite;
  ktx2Textures: THREE.Texture[];
  refCount: number;
  rawDispose?: () => void;
}

const SUITE_CACHE = new Map<string, CachedTextureEntry>();
let sharedBitmapCanvasSupport: boolean | null = null;

export function supportsOffscreenTextureCache(): boolean {
  if (sharedBitmapCanvasSupport !== null) return sharedBitmapCanvasSupport;
  sharedBitmapCanvasSupport =
    typeof OffscreenCanvas !== 'undefined' || typeof createImageBitmap === 'function';
  return sharedBitmapCanvasSupport;
}

function registerCachedSuite(key: string, suite: AAATextureSuite): { suite: AAATextureSuite; release: () => void; cacheHit: boolean } {
  const rawDispose = suite.dispose.bind(suite);
  const entry: CachedTextureEntry = {
    suite,
    ktx2Textures: [],
    refCount: 1,
    rawDispose,
  };
  SUITE_CACHE.set(key, entry);

  // Wrap dispose as a no-op until cache eviction via release()
  suite.dispose = () => {
    void rawDispose;
  };

  if (SUITE_CACHE.size > 1) {
    for (const [oldKey, oldEntry] of SUITE_CACHE.entries()) {
      if (oldKey !== key && oldEntry.refCount === 0 && SUITE_CACHE.size > 1) {
        disposeCachedEntry(oldEntry);
        SUITE_CACHE.delete(oldKey);
      }
    }
  }

  return {
    suite,
    cacheHit: false,
    release: () => releaseCachedTextureSuite(key),
  };
}

/**
 * Acquires or builds a cached AAATextureSuite so repeated scene mounts or NPC spawns
 * reuse cached OffscreenCanvas / CanvasTexture GPU resources instead of recomputing.
 */
export function acquireCachedTextureSuite(
  maxAnisotropy: number,
  seed = 74129,
  onProgress?: (ev: LoadProgressEvent) => void,
): { suite: AAATextureSuite; release: () => void; cacheHit: boolean } {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const key = `${seed}:${aniso}`;
  const existing = SUITE_CACHE.get(key);
  if (existing) {
    existing.refCount++;
    SUITE_CACHE.delete(key);
    SUITE_CACHE.set(key, existing);
    onProgress?.({ pct: 42, stage: 'textures' });
    return {
      suite: existing.suite,
      cacheHit: true,
      release: () => releaseCachedTextureSuite(key),
    };
  }

  onProgress?.({ pct: 8, stage: 'textures' });
  const suite = createAAATextureSuite(aniso, seed, (fraction) => {
    const pct = Math.round(8 + Math.max(0, Math.min(1, fraction)) * 34);
    onProgress?.({ pct, stage: 'textures' });
  });

  return registerCachedSuite(key, suite);
}

/**
 * Progressive async texture cache acquisition that yields across frames between texture batches.
 */
export async function acquireCachedTextureSuiteAsync(
  maxAnisotropy: number,
  seed: number,
  yieldStep: () => Promise<void>,
  onProgress?: (ev: LoadProgressEvent) => void,
  isCancelled?: () => boolean,
): Promise<{ suite: AAATextureSuite; release: () => void; cacheHit: boolean } | null> {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const key = `${seed}:${aniso}`;
  const existing = SUITE_CACHE.get(key);
  if (existing) {
    existing.refCount++;
    SUITE_CACHE.delete(key);
    SUITE_CACHE.set(key, existing);
    onProgress?.({ pct: 42, stage: 'textures' });
    return {
      suite: existing.suite,
      cacheHit: true,
      release: () => releaseCachedTextureSuite(key),
    };
  }

  onProgress?.({ pct: 10, stage: 'textures' });
  const suite = await createAAATextureSuiteAsync(
    aniso,
    seed,
    yieldStep,
    (fraction) => {
      const pct = Math.round(10 + Math.max(0, Math.min(1, fraction)) * 32);
      onProgress?.({ pct, stage: 'textures' });
    },
    isCancelled,
  );
  if (!suite || isCancelled?.()) {
    suite?.dispose();
    return null;
  }
  return registerCachedSuite(key, suite);
}

function disposeCachedEntry(entry: CachedTextureEntry): void {
  for (const tex of entry.ktx2Textures) tex.dispose();
  entry.ktx2Textures.length = 0;
  entry.rawDispose?.();
}

function releaseCachedTextureSuite(key: string): void {
  const entry = SUITE_CACHE.get(key);
  if (!entry) return;
  entry.refCount = Math.max(0, entry.refCount - 1);
  if (SUITE_CACHE.size > 1) {
    for (const [k, candidate] of SUITE_CACHE.entries()) {
      if (candidate.refCount === 0 && SUITE_CACHE.size > 1) {
        disposeCachedEntry(candidate);
        SUITE_CACHE.delete(k);
      }
    }
  }
}

export function disposeIdleCachedTextures(): number {
  let evicted = 0;
  for (const [k, entry] of SUITE_CACHE.entries()) {
    if (entry.refCount === 0) {
      disposeCachedEntry(entry);
      SUITE_CACHE.delete(k);
      evicted++;
    }
  }
  return evicted;
}

export function getTextureCacheSize(): number {
  return SUITE_CACHE.size;
}

export function clearTextureCacheForTests(): void {
  for (const entry of SUITE_CACHE.values()) {
    disposeCachedEntry(entry);
  }
  SUITE_CACHE.clear();
}

export interface Ktx2PipelineHandle {
  manager: THREE.LoadingManager;
  loader: KTX2Loader | null;
  dispose: () => void;
}

/**
 * Initializes Basis Universal KTX2Loader + THREE.LoadingManager for asynchronous compressed PBR loading.
 * Safely skips transcoder allocation & network requests unless VITE_KTX2_BASE_URL is configured.
 */
export function initKtx2PbrPipeline(
  renderer: THREE.WebGLRenderer,
  onProgress?: (ev: LoadProgressEvent) => void,
  onLoaded?: (overrides: Ktx2PbrOverride) => void,
): Ktx2PipelineHandle {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => {
    if (total > 0) {
      const pct = Math.round(42 + (loaded / total) * 8);
      onProgress?.({ pct, stage: 'ktx2' });
    }
  };

  const baseUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_KTX2_BASE_URL;
  if (!baseUrl) {
    onProgress?.({ pct: 48, stage: 'ktx2' });
    return {
      manager,
      loader: null,
      dispose: () => {},
    };
  }

  let loader: KTX2Loader | null = null;
  try {
    loader = new KTX2Loader(manager);
    const transcoderPath =
      (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_KTX2_TRANSCODER_PATH ??
      '/basis/';
    loader.setTranscoderPath(transcoderPath);
    loader.detectSupport(renderer);
  } catch {
    loader = null;
  }

  onProgress?.({ pct: 45, stage: 'ktx2' });

  let disposed = false;
  const loadedKtx2: THREE.Texture[] = [];
  if (loader) {
    const cleanBase = baseUrl.replace(/\/$/, '');
    Promise.allSettled([
      loader.loadAsync(`${cleanBase}/mud_albedo.ktx2`),
      loader.loadAsync(`${cleanBase}/wood_albedo.ktx2`),
      loader.loadAsync(`${cleanBase}/stone_albedo.ktx2`),
    ]).then(([mudRes, woodRes, stoneRes]) => {
      if (disposed) {
        if (mudRes.status === 'fulfilled') mudRes.value.dispose();
        if (woodRes.status === 'fulfilled') woodRes.value.dispose();
        if (stoneRes.status === 'fulfilled') stoneRes.value.dispose();
        return;
      }
      const overrides: Ktx2PbrOverride = {};
      if (mudRes.status === 'fulfilled') {
        overrides.mudAlbedo = mudRes.value;
        loadedKtx2.push(mudRes.value);
      }
      if (woodRes.status === 'fulfilled') {
        overrides.woodAlbedo = woodRes.value;
        loadedKtx2.push(woodRes.value);
      }
      if (stoneRes.status === 'fulfilled') {
        overrides.stoneAlbedo = stoneRes.value;
        loadedKtx2.push(stoneRes.value);
      }
      onProgress?.({ pct: 50, stage: 'ktx2' });
      if (overrides.mudAlbedo || overrides.woodAlbedo || overrides.stoneAlbedo) {
        onLoaded?.(overrides);
      }
    });
  } else {
    onProgress?.({ pct: 50, stage: 'ktx2' });
  }

  return {
    manager,
    loader,
    dispose: () => {
      disposed = true;
      for (const tex of loadedKtx2) tex.dispose();
      loadedKtx2.length = 0;
      loader?.dispose();
    },
  };
}
