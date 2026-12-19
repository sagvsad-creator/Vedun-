import * as THREE from 'three';
import { createRng } from '../core/rng';

export interface AAATextureSuite {
  mudAlbedo: THREE.CanvasTexture;
  mudRoughness: THREE.CanvasTexture;
  mudNormal: THREE.DataTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  woodNormal: THREE.DataTexture;
  thatchAlbedo: THREE.CanvasTexture;
  thatchNormal: THREE.DataTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneNormal: THREE.DataTexture;
  birchAlbedo: THREE.CanvasTexture;
  hairAlbedo: THREE.CanvasTexture;
  chainmailAlbedo: THREE.CanvasTexture;
  chainmailRoughness: THREE.CanvasTexture;
  chainmailNormal: THREE.DataTexture;
  leatherAlbedo: THREE.CanvasTexture;
  leatherRoughness: THREE.CanvasTexture;
  leatherNormal: THREE.DataTexture;
  swordRuneAlbedo: THREE.CanvasTexture;
  swordRuneNormal: THREE.DataTexture;
  metalScratchRoughness: THREE.CanvasTexture;
  metalScratchNormal: THREE.DataTexture;
  skinAlbedo: THREE.CanvasTexture;
  skinRoughness: THREE.CanvasTexture;
  skinNormal: THREE.DataTexture;
  eyeIrisAmber: THREE.CanvasTexture;
  eyeIrisHuman: THREE.CanvasTexture;
  fabricAlbedo: THREE.CanvasTexture;
  fabricNormal: THREE.DataTexture;
  embroideryAlbedo: THREE.CanvasTexture;
  embroideryNormal: THREE.DataTexture;
  linenAlbedo: THREE.CanvasTexture;
  linenNormal: THREE.DataTexture;
  furAlbedo: THREE.CanvasTexture;
  furNormal: THREE.DataTexture;
  waterNormal: THREE.DataTexture;
  fireFlameSprite: THREE.CanvasTexture;
  svarogStreamTex: THREE.CanvasTexture;
  rayAlpha: THREE.CanvasTexture;
  mistSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose(): void;
}

const LUT_SIZE = 1024;
const LUT_MASK = LUT_SIZE - 1;
const LUT_RAD_TO_IDX = LUT_SIZE / (Math.PI * 2);
const SIN_LUT = new Float32Array(LUT_SIZE);
const COS_LUT = new Float32Array(LUT_SIZE);
for (let i = 0; i < LUT_SIZE; i++) {
  const a = (i / LUT_SIZE) * Math.PI * 2;
  SIN_LUT[i] = Math.sin(a);
  COS_LUT[i] = Math.cos(a);
}
const fastSin = (rad: number): number => SIN_LUT[(rad * LUT_RAD_TO_IDX) & LUT_MASK];
const fastCos = (rad: number): number => COS_LUT[(rad * LUT_RAD_TO_IDX) & LUT_MASK];

function heightToNormalDataTexture(
  heights: Float32Array,
  size: number,
  strength: number,
  maxAniso: number,
  repeat = 1,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
      const idx = (y * size + x) * 4;
      data[idx] = ((nx * 0.5 + 0.5) * 255) | 0;
      data[idx + 1] = ((ny * 0.5 + 0.5) * 255) | 0;
      data[idx + 2] = ((nz * 0.5 + 0.5) * 255) | 0;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function configureCanvasTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = repeatX,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDrawCanvas(width: number, height: number): HTMLCanvasElement {
  if (typeof OffscreenCanvas !== 'undefined') {
    const oc = new OffscreenCanvas(width, height);
    return oc as unknown as HTMLCanvasElement;
  }
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function makeSuiteApi(parts: Omit<AAATextureSuite, 'dispose'>): AAATextureSuite {
  return {
    ...parts,
    dispose() {
      parts.mudAlbedo.dispose();
      parts.mudRoughness.dispose();
      parts.mudNormal.dispose();
      parts.woodAlbedo.dispose();
      parts.woodRoughness.dispose();
      parts.woodNormal.dispose();
      parts.thatchAlbedo.dispose();
      parts.thatchNormal.dispose();
      parts.stoneAlbedo.dispose();
      parts.stoneNormal.dispose();
      parts.birchAlbedo.dispose();
      parts.hairAlbedo.dispose();
      parts.chainmailAlbedo.dispose();
      parts.chainmailRoughness.dispose();
      parts.chainmailNormal.dispose();
      parts.leatherAlbedo.dispose();
      parts.leatherRoughness.dispose();
      parts.leatherNormal.dispose();
      parts.swordRuneAlbedo.dispose();
      parts.swordRuneNormal.dispose();
      parts.metalScratchRoughness.dispose();
      parts.metalScratchNormal.dispose();
      parts.skinAlbedo.dispose();
      parts.skinRoughness.dispose();
      parts.skinNormal.dispose();
      parts.eyeIrisAmber.dispose();
      parts.eyeIrisHuman.dispose();
      parts.fabricAlbedo.dispose();
      parts.fabricNormal.dispose();
      parts.embroideryAlbedo.dispose();
      parts.embroideryNormal.dispose();
      parts.linenAlbedo.dispose();
      parts.linenNormal.dispose();
      parts.furAlbedo.dispose();
      parts.furNormal.dispose();
      parts.waterNormal.dispose();
      parts.fireFlameSprite.dispose();
      parts.svarogStreamTex.dispose();
      parts.rayAlpha.dispose();
      parts.mistSprite.dispose();
      parts.contactShadow.dispose();
    },
  };
}

function buildStep1Mud(aniso: number, rng: ReturnType<typeof createRng>) {
  const PI2 = Math.PI * 2;
  const S = 256;

  // =========================================================================
  // 1. Velen Wet Peat, Mud Ruts, Moss & Glossy Rain Pockets (256x256)
  // =========================================================================
  const mudCanvas = createDrawCanvas(S, S);
  const mctx = mudCanvas.getContext('2d')!;
  const mudImg = mctx.createImageData(S, S);
  const mudPx = mudImg.data;

  const mudRoughCanvas = createDrawCanvas(S, S);
  const mrctx = mudRoughCanvas.getContext('2d')!;
  const mudRoughImg = mrctx.createImageData(S, S);
  const mudRoughPx = mudRoughImg.data;

  const mudHeights = new Float32Array(S * S);
  const invS2Pi = PI2 / S;
  const cosNx4 = new Float32Array(S);
  const sinNx5 = new Float32Array(S);
  for (let x = 0; x < S; x++) {
    const nx = x * invS2Pi;
    cosNx4[x] = fastCos(nx * 4);
    sinNx5[x] = fastSin(nx * 5);
  }
  for (let y = 0; y < S; y++) {
    const ny = y * invS2Pi;
    const cosNy3 = fastCos(ny * 3);
    const sinNy3 = fastSin(ny * 3);
    const ny7 = ny * 7;
    const ny11 = ny * 11;
    const rowOff = y * S;
    for (let x = 0; x < S; x++) {
      const nx = x * invS2Pi;
      const hMacro = fastSin(nx * 4 + cosNy3) * 0.42 + fastCos(ny7 - sinNx5[x]) * 0.3;
      const hMid = fastSin(nx * 9 + ny * 6) * 0.16 + fastCos(nx * 14 + ny11) * 0.12;
      const hMicro = fastSin(nx * 23 - ny * 19 + sinNy3) * 0.06;
      const h = hMacro + hMid + hMicro;
      const idx = rowOff + x;
      mudHeights[idx] = h;

      const mossMask = Math.max(0, Math.min(1, hMid * 2.2 + 0.35 + hMicro * 1.4));
      const wetPocket = Math.max(0, Math.min(1, (-hMacro - 0.18) * 1.6));
      const grit = fastSin(nx * 31 + ny * 29) * 5;
      const pIdx = idx * 4;
      mudPx[pIdx] = Math.max(12, Math.min(92, (32 + mossMask * 20 - wetPocket * 14 + grit) | 0));
      mudPx[pIdx + 1] = Math.max(14, Math.min(96, (38 + mossMask * 24 - wetPocket * 14 + grit) | 0));
      mudPx[pIdx + 2] = Math.max(12, Math.min(72, (30 + mossMask * 10 - wetPocket * 10 + grit * 0.7) | 0));
      mudPx[pIdx + 3] = 255;

      const roughVal = Math.max(48, Math.min(238, (214 - wetPocket * 125 + mossMask * 24) | 0));
      mudRoughPx[pIdx] = roughVal;
      mudRoughPx[pIdx + 1] = roughVal;
      mudRoughPx[pIdx + 2] = roughVal;
      mudRoughPx[pIdx + 3] = 255;
    }
  }
  mctx.putImageData(mudImg, 0, 0);
  mrctx.putImageData(mudRoughImg, 0, 0);

  for (let i = 0; i < 20; i++) {
    const x = rng.range(16, S - 16);
    const y = rng.range(16, S - 16);
    const rad = rng.range(10, 26);
    const isRain = i < 12;
    const gA = mctx.createRadialGradient(x, y, rad * 0.1, x, y, rad);
    if (isRain) {
      gA.addColorStop(0, 'rgba(10, 14, 13, 0.64)');
      gA.addColorStop(0.65, 'rgba(18, 23, 20, 0.28)');
      gA.addColorStop(1, 'rgba(18, 23, 20, 0)');
    } else {
      gA.addColorStop(0, 'rgba(54, 66, 44, 0.34)');
      gA.addColorStop(0.7, 'rgba(46, 54, 38, 0.14)');
      gA.addColorStop(1, 'rgba(46, 54, 38, 0)');
    }
    mctx.fillStyle = gA;
    mctx.beginPath();
    mctx.arc(x, y, rad, 0, PI2);
    mctx.fill();

    if (isRain) {
      const gR = mrctx.createRadialGradient(x, y, rad * 0.12, x, y, rad);
      gR.addColorStop(0, 'rgba(26, 26, 26, 0.88)');
      gR.addColorStop(0.55, 'rgba(80, 80, 80, 0.50)');
      gR.addColorStop(1, 'rgba(190, 190, 190, 0)');
      mrctx.fillStyle = gR;
      mrctx.beginPath();
      mrctx.arc(x, y, rad, 0, PI2);
      mrctx.fill();
    }
  }

  const mudAlbedo = configureCanvasTex(mudCanvas, true, aniso, 18, 18);
  const mudRoughness = configureCanvasTex(mudRoughCanvas, false, aniso, 18, 18);
  const mudNormal = heightToNormalDataTexture(mudHeights, S, 2.1, aniso, 18);
  return { mudAlbedo, mudRoughness, mudNormal };
}

function buildStep2TimberThatch(aniso: number, rng: ReturnType<typeof createRng>) {
  const PI2 = Math.PI * 2;
  const W = 256;
  const invS2Pi = PI2 / W;

  // =========================================================================
  // 2. Weathered Dark Timber / Bark PBR Set (256x256 fast ImageData)
  // =========================================================================
  const woodCanvas = createDrawCanvas(W, W);
  const wctx = woodCanvas.getContext('2d')!;
  const woodImg = wctx.createImageData(W, W);
  const woodPx = woodImg.data;

  const woodRoughCanvas = createDrawCanvas(W, W);
  const wrctx = woodRoughCanvas.getContext('2d')!;
  const woodRoughImg = wrctx.createImageData(W, W);
  const woodRoughPx = woodRoughImg.data;

  const woodHeights = new Float32Array(W * W);
  const colBias = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    colBias[x] = Math.sin(x * 0.27) * 0.45 + Math.cos(x * 0.63) * 0.35 + (rng.next() - 0.5) * 0.6;
  }
  for (let y = 0; y < W; y++) {
    const ny = y * invS2Pi;
    const rowOff = y * W;
    for (let x = 0; x < W; x++) {
      const nx = x * invS2Pi;
      const grain = colBias[x] + fastSin(ny * 3 + fastSin(nx * 5) * 1.4) * 0.28;
      const moss = Math.max(0, fastSin(nx * 2 + ny * 3) * 0.6 - 0.25);
      const h = grain * 0.65 + fastSin(nx * 19 + ny * 2) * 0.14;
      const idx = rowOff + x;
      woodHeights[idx] = h;
      const pIdx = idx * 4;
      const shade = 52 + grain * 18;
      woodPx[pIdx] = Math.max(16, Math.min(108, (shade + 7 - moss * 8) | 0));
      woodPx[pIdx + 1] = Math.max(14, Math.min(102, (shade - 2 + moss * 18) | 0));
      woodPx[pIdx + 2] = Math.max(10, Math.min(82, (shade - 12 - moss * 6) | 0));
      woodPx[pIdx + 3] = 255;
      const rv = Math.max(145, Math.min(242, (214 - grain * 24) | 0));
      woodRoughPx[pIdx] = rv;
      woodRoughPx[pIdx + 1] = rv;
      woodRoughPx[pIdx + 2] = rv;
      woodRoughPx[pIdx + 3] = 255;
    }
  }
  wctx.putImageData(woodImg, 0, 0);
  wrctx.putImageData(woodRoughImg, 0, 0);
  for (let i = 0; i < 14; i++) {
    const x = rng.range(12, W - 12);
    const y = rng.range(12, W - 12);
    wctx.fillStyle = 'rgba(16, 13, 10, 0.56)';
    wctx.beginPath();
    wctx.ellipse(x, y, rng.range(3, 5.5), rng.range(8, 15), 0, 0, PI2);
    wctx.fill();
  }
  const woodAlbedo = configureCanvasTex(woodCanvas, true, aniso, 2, 2);
  const woodRoughness = configureCanvasTex(woodRoughCanvas, false, aniso, 2, 2);
  const woodNormal = heightToNormalDataTexture(woodHeights, W, 3.1, aniso, 2);

  // =========================================================================
  // 3. Weathered Straw Thatch Roof (256x256 fast ImageData)
  // =========================================================================
  const thatchCanvas = createDrawCanvas(W, W);
  const tctx = thatchCanvas.getContext('2d')!;
  const thatchImg = tctx.createImageData(W, W);
  const thatchPx = thatchImg.data;
  const thatchHeights = new Float32Array(W * W);
  for (let y = 0; y < W; y++) {
    const ny = y * invS2Pi;
    const rowOff = y * W;
    const bundleBand = fastSin(ny * 8) * 0.24;
    const strawShift = fastSin(ny * 6) * 0.8;
    for (let x = 0; x < W; x++) {
      const nx = x * invS2Pi;
      const straw = fastSin(x * 0.95 + strawShift) * 0.55 + fastCos(x * 2.1 + y * 0.14) * 0.3;
      const h = straw + bundleBand;
      const idx = rowOff + x;
      thatchHeights[idx] = h;
      const moss = Math.max(0, fastSin(nx * 3 + ny * 5) - 0.55) * 28;
      const pIdx = idx * 4;
      thatchPx[pIdx] = Math.max(20, Math.min(110, (62 + straw * 24 - moss * 0.4) | 0));
      thatchPx[pIdx + 1] = Math.max(20, Math.min(104, (54 + straw * 20 + moss * 0.5) | 0));
      thatchPx[pIdx + 2] = Math.max(14, Math.min(78, (39 + straw * 14 - moss * 0.3) | 0));
      thatchPx[pIdx + 3] = 255;
    }
  }
  tctx.putImageData(thatchImg, 0, 0);
  const thatchAlbedo = configureCanvasTex(thatchCanvas, true, aniso, 3, 2);
  const thatchNormal = heightToNormalDataTexture(thatchHeights, W, 3.2, aniso, 3);
  return { woodAlbedo, woodRoughness, woodNormal, thatchAlbedo, thatchNormal };
}

function buildStep3StoneBarkHair(aniso: number, rng: ReturnType<typeof createRng>) {
  const W = 256;
  const invS2Pi = (Math.PI * 2) / W;

  // =========================================================================
  // 4. Mossy Chiseled Barrow Stone (256x256 fast ImageData)
  // =========================================================================
  const stoneCanvas = createDrawCanvas(W, W);
  const stctx = stoneCanvas.getContext('2d')!;
  const stoneImg = stctx.createImageData(W, W);
  const stonePx = stoneImg.data;
  const stoneHeights = new Float32Array(W * W);
  for (let y = 0; y < W; y++) {
    const ny = y * invS2Pi;
    const sinNy5 = fastSin(ny * 5);
    const cosNy7 = fastCos(ny * 7);
    const rowOff = y * W;
    for (let x = 0; x < W; x++) {
      const nx = x * invS2Pi;
      const coarse = fastSin(nx * 4 + sinNy5) * 0.38 + fastCos(ny * 4 + fastSin(nx * 6)) * 0.32;
      const speck = fastSin(nx * 17 + ny * 13) * 0.18 + fastCos(nx * 29 - ny * 23 + cosNy7) * 0.12;
      const moss = Math.max(0, Math.min(1, coarse * 1.45 - 0.15));
      const h = coarse + speck;
      const idx = rowOff + x;
      stoneHeights[idx] = h;
      const pIdx = idx * 4;
      stonePx[pIdx] = Math.max(82, Math.min(204, (138 + speck * 38 + coarse * 22 - moss * 16) | 0));
      stonePx[pIdx + 1] = Math.max(88, Math.min(212, (144 + speck * 36 + coarse * 20 + moss * 18) | 0));
      stonePx[pIdx + 2] = Math.max(84, Math.min(198, (139 + speck * 32 + coarse * 18 - moss * 20) | 0));
      stonePx[pIdx + 3] = 255;
    }
  }
  stctx.putImageData(stoneImg, 0, 0);
  const stoneAlbedo = configureCanvasTex(stoneCanvas, true, aniso, 2, 2);
  const stoneNormal = heightToNormalDataTexture(stoneHeights, W, 2.8, aniso, 2);

  // =========================================================================
  // 5. Silver Birch Bark & Hair (fast fillRect)
  // =========================================================================
  const birchCanvas = createDrawCanvas(W, W);
  const bctx = birchCanvas.getContext('2d')!;
  bctx.fillStyle = '#9aa096';
  bctx.fillRect(0, 0, W, W);
  for (let i = 0; i < 140; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, W);
    bctx.fillStyle = i % 4 === 0 ? 'rgba(26, 28, 26, 0.78)' : 'rgba(54, 58, 52, 0.52)';
    bctx.fillRect(x, y, rng.range(12, 46), rng.range(2, 6));
  }
  const mossBaseGrad = bctx.createLinearGradient(0, W * 0.72, 0, W);
  mossBaseGrad.addColorStop(0, 'rgba(38, 46, 34, 0)');
  mossBaseGrad.addColorStop(1, 'rgba(30, 38, 28, 0.85)');
  bctx.fillStyle = mossBaseGrad;
  bctx.fillRect(0, W * 0.72, W, W * 0.28);
  const birchAlbedo = configureCanvasTex(birchCanvas, true, aniso, 1, 3);

  const hairCanvas = createDrawCanvas(128, 128);
  const hctx = hairCanvas.getContext('2d')!;
  hctx.fillStyle = '#9ea6a8';
  hctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 160; i++) {
    hctx.fillStyle = i % 2 === 0 ? 'rgba(220, 226, 228, 0.45)' : 'rgba(82, 88, 92, 0.4)';
    hctx.fillRect(rng.range(0, 128), 0, rng.range(1, 2.2), 128);
  }
  const hairAlbedo = configureCanvasTex(hairCanvas, true, aniso, 2, 2);

  return {
    stoneAlbedo,
    stoneNormal,
    birchAlbedo,
    hairAlbedo,
  };
}

function buildStep4ChainmailWaterVfx(aniso: number, rng: ReturnType<typeof createRng>) {
  const PI2 = Math.PI * 2;
  const W = 256;
  const invW2Pi = PI2 / W;

  // =========================================================================
  // 7. Chainmail & Scratched Witcher Steel (fast ImageData SDF rings — zero 882 arc()!)
  // =========================================================================
  const chainCanvas = createDrawCanvas(W, W);
  const cctx = chainCanvas.getContext('2d')!;
  const chainImg = cctx.createImageData(W, W);
  const chainPx = chainImg.data;

  const chainRoughCanvas = createDrawCanvas(W, W);
  const crctx = chainRoughCanvas.getContext('2d')!;
  const chainRoughImg = crctx.createImageData(W, W);
  const chainRoughPx = chainRoughImg.data;

  const chainHeights = new Float32Array(W * W);
  const step = 12;
  const halfStep = step * 0.5;
  for (let y = 0; y < W; y++) {
    const row = Math.floor(y / step);
    const localY = y - (row * step + halfStep);
    const rowShift = (row & 1) === 0 ? 0 : halfStep;
    const rowOff = y * W;
    for (let x = 0; x < W; x++) {
      // Check nearest ring center in staggered lattice
      const sx = x - rowShift;
      const col = Math.round(sx / step);
      const localX = sx - col * step;
      const d = Math.hypot(localX, localY);
      const ringBand = Math.max(0, 1 - Math.abs(d - 4.4) / 1.45);
      const idx = rowOff + x;
      chainHeights[idx] = ringBand;
      const pIdx = idx * 4;
      const tint = ((row + col) % 3 === 0 ? 0.84 : 1.0) * ringBand;
      chainPx[pIdx] = (26 + tint * 124) | 0;
      chainPx[pIdx + 1] = (30 + tint * 134) | 0;
      chainPx[pIdx + 2] = (33 + tint * 140) | 0;
      chainPx[pIdx + 3] = 255;
      const rv = (180 - ringBand * 124) | 0;
      chainRoughPx[pIdx] = rv;
      chainRoughPx[pIdx + 1] = rv;
      chainRoughPx[pIdx + 2] = rv;
      chainRoughPx[pIdx + 3] = 255;
    }
  }
  cctx.putImageData(chainImg, 0, 0);
  crctx.putImageData(chainRoughImg, 0, 0);
  const chainmailAlbedo = configureCanvasTex(chainCanvas, true, aniso, 3, 3);
  const chainmailRoughness = configureCanvasTex(chainRoughCanvas, false, aniso, 3, 3);
  const chainmailNormal = heightToNormalDataTexture(chainHeights, W, 3.0, aniso, 3);

  // =========================================================================
  // 8. Animated Swamp Water Normal + Volumetric Flame + Soft Mist + Contact Shadow
  // =========================================================================
  const waterHeights = new Float32Array(W * W);
  for (let y = 0; y < W; y++) {
    const v = y * invW2Pi;
    const v2 = v * 2;
    const v4 = v * 4;
    const v7 = v * 7;
    const rowOff = y * W;
    for (let x = 0; x < W; x++) {
      const u = x * invW2Pi;
      waterHeights[rowOff + x] =
        fastSin(u * 3 + v2) * 0.35 +
        fastCos(u * 5 - v4) * 0.25 +
        fastSin(u * 9 + v7) * 0.15;
    }
  }
  const waterNormal = heightToNormalDataTexture(waterHeights, W, 1.5, aniso, 6);

  const flameCanvas = createDrawCanvas(128, 192);
  const fctx = flameCanvas.getContext('2d')!;
  const fg = fctx.createRadialGradient(64, 136, 4, 64, 108, 66);
  fg.addColorStop(0, 'rgba(255, 246, 200, 1)');
  fg.addColorStop(0.28, 'rgba(255, 168, 56, 0.92)');
  fg.addColorStop(0.62, 'rgba(217, 74, 24, 0.45)');
  fg.addColorStop(1, 'rgba(180, 32, 12, 0)');
  fctx.fillStyle = fg;
  fctx.beginPath();
  fctx.moveTo(64, 10);
  fctx.bezierCurveTo(106, 70, 118, 146, 64, 186);
  fctx.bezierCurveTo(10, 146, 22, 70, 64, 10);
  fctx.fill();
  const fireFlameSprite = new THREE.CanvasTexture(flameCanvas);
  fireFlameSprite.colorSpace = THREE.SRGBColorSpace;
  fireFlameSprite.needsUpdate = true;

  const svCanvas = createDrawCanvas(128, 256);
  const svctx = svCanvas.getContext('2d')!;
  const svVert = svctx.createLinearGradient(0, 256, 0, 0);
  svVert.addColorStop(0, 'rgba(255, 250, 210, 0)');
  svVert.addColorStop(0.1, 'rgba(255, 248, 200, 0.96)');
  svVert.addColorStop(0.32, 'rgba(255, 178, 56, 0.92)');
  svVert.addColorStop(0.7, 'rgba(235, 86, 20, 0.78)');
  svVert.addColorStop(1, 'rgba(180, 34, 10, 0)');
  svctx.fillStyle = svVert;
  svctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 18; i++) {
    const cx = 64 + rng.range(-26, 26);
    const cy = rng.range(36, 232);
    const rad = rng.range(16, 40);
    const g = svctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(255, 245, 185, 0.9)' : 'rgba(255, 140, 32, 0.72)');
    g.addColorStop(1, 'rgba(210, 50, 12, 0)');
    svctx.fillStyle = g;
    svctx.beginPath();
    svctx.arc(cx, cy, rad, 0, PI2);
    svctx.fill();
  }
  svctx.globalCompositeOperation = 'destination-in';
  const svHoriz = svctx.createLinearGradient(0, 0, 128, 0);
  svHoriz.addColorStop(0, 'rgba(255,255,255,0)');
  svHoriz.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  svHoriz.addColorStop(0.5, 'rgba(255,255,255,1)');
  svHoriz.addColorStop(0.72, 'rgba(255,255,255,0.85)');
  svHoriz.addColorStop(1, 'rgba(255,255,255,0)');
  svctx.fillStyle = svHoriz;
  svctx.fillRect(0, 0, 128, 256);
  const svarogStreamTex = new THREE.CanvasTexture(svCanvas);
  svarogStreamTex.colorSpace = THREE.SRGBColorSpace;
  svarogStreamTex.needsUpdate = true;

  const mistCanvas = createDrawCanvas(256, 256);
  const msctx = mistCanvas.getContext('2d')!;
  for (let i = 0; i < 7; i++) {
    const ox = 128 + rng.range(-36, 36);
    const oy = 128 + rng.range(-24, 24);
    const rr = rng.range(60, 108);
    const g = msctx.createRadialGradient(ox, oy, rr * 0.08, ox, oy, rr);
    g.addColorStop(0, 'rgba(218, 232, 224, 0.34)');
    g.addColorStop(0.5, 'rgba(184, 202, 196, 0.16)');
    g.addColorStop(1, 'rgba(184, 202, 196, 0)');
    msctx.fillStyle = g;
    msctx.beginPath();
    msctx.arc(ox, oy, rr, 0, PI2);
    msctx.fill();
  }
  const mistSprite = new THREE.CanvasTexture(mistCanvas);
  mistSprite.colorSpace = THREE.SRGBColorSpace;
  mistSprite.needsUpdate = true;

  const rayCanvas = createDrawCanvas(128, 256);
  const rctx = rayCanvas.getContext('2d')!;
  rctx.fillStyle = '#000000';
  rctx.fillRect(0, 0, 128, 256);
  const rayRadial = rctx.createRadialGradient(64, 128, 4, 64, 128, 62);
  rayRadial.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  rayRadial.addColorStop(0.45, 'rgba(180, 180, 180, 0.52)');
  rayRadial.addColorStop(0.8, 'rgba(60, 60, 60, 0.14)');
  rayRadial.addColorStop(1, 'rgba(0, 0, 0, 0)');
  rctx.save();
  rctx.translate(64, 128);
  rctx.scale(1.0, 2.0);
  rctx.translate(-64, -128);
  rctx.fillStyle = rayRadial;
  rctx.fillRect(0, 0, 128, 256);
  rctx.restore();
  const rayAlpha = new THREE.CanvasTexture(rayCanvas);
  rayAlpha.needsUpdate = true;

  const shadowCanvas = createDrawCanvas(128, 128);
  const sctx = shadowCanvas.getContext('2d')!;
  const sgrad = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sgrad.addColorStop(0, 'rgba(6, 8, 9, 0.84)');
  sgrad.addColorStop(0.52, 'rgba(6, 8, 9, 0.38)');
  sgrad.addColorStop(1, 'rgba(6, 8, 9, 0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    chainmailAlbedo,
    chainmailRoughness,
    chainmailNormal,
    waterNormal,
    fireFlameSprite,
    svarogStreamTex,
    mistSprite,
    rayAlpha,
    contactShadow,
  };
}

function buildStep5LeatherSwordFabric(aniso: number, rng: ReturnType<typeof createRng>) {
  const PI2 = Math.PI * 2;
  const W = 256;
  const invW2Pi = PI2 / W;

  // =========================================================================
  // 9. Worn Brigandine Leather, Damascus Rune Steel & Woven Cloak PBR Maps
  // =========================================================================
  const leatherCanvas = createDrawCanvas(W, W);
  const lctx = leatherCanvas.getContext('2d')!;
  const leatherImg = lctx.createImageData(W, W);
  const leatherPx = leatherImg.data;

  const lRoughCanvas = createDrawCanvas(W, W);
  const lrctx = lRoughCanvas.getContext('2d')!;
  const lRoughImg = lrctx.createImageData(W, W);
  const lRoughPx = lRoughImg.data;

  const leatherHeights = new Float32Array(W * W);
  for (let y = 0; y < W; y++) {
    const ny = y * invW2Pi;
    const cosNy4 = fastCos(ny * 4);
    const rowOff = y * W;
    for (let x = 0; x < W; x++) {
      const nx = x * invW2Pi;
      const pebble =
        fastSin(x * 0.24 + y * 0.17) * 0.25 +
        fastCos(x * 0.61 - y * 0.43) * 0.18 +
        fastSin(nx * 5 + cosNy4) * 0.22;
      const idx = rowOff + x;
      leatherHeights[idx] = pebble;
      const pIdx = idx * 4;
      const wear = pebble * 14;
      leatherPx[pIdx] = Math.max(20, Math.min(84, (44 + wear) | 0));
      leatherPx[pIdx + 1] = Math.max(16, Math.min(68, (34 + wear * 0.85) | 0));
      leatherPx[pIdx + 2] = Math.max(12, Math.min(54, (26 + wear * 0.68) | 0));
      leatherPx[pIdx + 3] = 255;
      const rv = Math.max(115, Math.min(212, (164 - pebble * 36) | 0));
      lRoughPx[pIdx] = rv;
      lRoughPx[pIdx + 1] = rv;
      lRoughPx[pIdx + 2] = rv;
      lRoughPx[pIdx + 3] = 255;
    }
  }
  lctx.putImageData(leatherImg, 0, 0);
  lrctx.putImageData(lRoughImg, 0, 0);

  lctx.strokeStyle = 'rgba(72, 54, 40, 0.42)';
  lrctx.strokeStyle = 'rgba(92, 92, 92, 0.5)';
  lctx.lineWidth = 1.4;
  for (let s = 0; s < 32; s++) {
    const x1 = rng.range(0, W);
    const y1 = rng.range(0, W);
    const len = rng.range(14, 48);
    const ang = rng.range(0, PI2);
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;
    lctx.beginPath();
    lctx.moveTo(x1, y1);
    lctx.lineTo(x2, y2);
    lctx.stroke();
    lrctx.beginPath();
    lrctx.moveTo(x1, y1);
    lrctx.lineTo(x2, y2);
    lrctx.stroke();
  }
  for (let row = 16; row < W; row += 64) {
    lctx.strokeStyle = '#18110c';
    lctx.lineWidth = 2;
    lctx.beginPath();
    lctx.moveTo(0, row);
    lctx.lineTo(W, row);
    lctx.stroke();
    for (let sx = 6; sx < W; sx += 14) {
      lctx.fillStyle = '#9d8258';
      lctx.fillRect(sx, row - 4, 6, 2);
      leatherHeights[Math.min(W - 1, row) * W + sx] = 0.85;
    }
  }
  const leatherAlbedo = configureCanvasTex(leatherCanvas, true, aniso, 2, 2);
  const leatherRoughness = configureCanvasTex(lRoughCanvas, false, aniso, 2, 2);
  const leatherNormal = heightToNormalDataTexture(leatherHeights, W, 2.2, aniso, 2);

  // Etched Damascus / Slavic Rune Blade Texture (128x256)
  const swCanvas = createDrawCanvas(128, 256);
  const swctx = swCanvas.getContext('2d')!;
  const swImg = swctx.createImageData(128, 256);
  const swPixels = swImg.data;
  const swHeights = new Float32Array(128 * 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 128; x++) {
      const wave = fastSin(y * 0.16 + fastSin(x * 0.18) * 3.2) * 0.5 + 0.5;
      const shade = (178 + wave * 54) | 0;
      const pidx = (y * 128 + x) * 4;
      swPixels[pidx] = shade;
      swPixels[pidx + 1] = Math.min(255, shade + 8);
      swPixels[pidx + 2] = Math.min(255, shade + 14);
      swPixels[pidx + 3] = 255;
      swHeights[y * 128 + x] = wave * 0.35;
    }
  }
  swctx.putImageData(swImg, 0, 0);
  swctx.fillStyle = '#687882';
  swctx.fillRect(54, 18, 20, 210);
  swctx.strokeStyle = '#9ce6ff';
  swctx.lineWidth = 2;
  for (let ry = 36; ry < 210; ry += 22) {
    swctx.beginPath();
    swctx.moveTo(64, ry);
    swctx.lineTo(58, ry + 8);
    swctx.lineTo(70, ry + 12);
    swctx.lineTo(64, ry + 18);
    swctx.stroke();
    for (let k = 0; k < 14; k++) {
      swHeights[(ry + k) * 128 + 64] = -0.7;
    }
  }
  const swordRuneAlbedo = new THREE.CanvasTexture(swCanvas);
  swordRuneAlbedo.colorSpace = THREE.SRGBColorSpace;
  swordRuneAlbedo.anisotropy = aniso;
  swordRuneAlbedo.needsUpdate = true;

  const swNormData = new Uint8Array(128 * 256 * 4);
  for (let y = 0; y < 256; y++) {
    const ym = (y - 1 + 256) & 255;
    const yp = (y + 1) & 255;
    for (let x = 0; x < 128; x++) {
      const xm = (x - 1 + 128) & 127;
      const xp = (x + 1) & 127;
      const dx = (swHeights[y * 128 + xp] - swHeights[y * 128 + xm]) * 2.1;
      const dy = (swHeights[yp * 128 + x] - swHeights[ym * 128 + x]) * 2.1;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const idx = (y * 128 + x) * 4;
      swNormData[idx] = ((-dx * invLen * 0.5 + 0.5) * 255) | 0;
      swNormData[idx + 1] = ((-dy * invLen * 0.5 + 0.5) * 255) | 0;
      swNormData[idx + 2] = ((invLen * 0.5 + 0.5) * 255) | 0;
      swNormData[idx + 3] = 255;
    }
  }
  const swordRuneNormal = new THREE.DataTexture(swNormData, 128, 256, THREE.RGBAFormat);
  swordRuneNormal.colorSpace = THREE.NoColorSpace;
  swordRuneNormal.magFilter = THREE.LinearFilter;
  swordRuneNormal.minFilter = THREE.LinearMipmapLinearFilter;
  swordRuneNormal.generateMipmaps = true;
  swordRuneNormal.anisotropy = aniso;
  swordRuneNormal.needsUpdate = true;

  const fabCanvas = createDrawCanvas(128, 128);
  const fbctx = fabCanvas.getContext('2d')!;
  fbctx.fillStyle = '#1b2220';
  fbctx.fillRect(0, 0, 128, 128);
  const fabHeights = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y += 3) {
    fbctx.fillStyle = y % 6 === 0 ? 'rgba(42, 52, 48, 0.55)' : 'rgba(14, 18, 16, 0.55)';
    fbctx.fillRect(0, y, 128, 1.5);
  }
  for (let x = 0; x < 128; x += 3) {
    fbctx.fillStyle = x % 6 === 0 ? 'rgba(38, 46, 42, 0.45)' : 'rgba(12, 16, 15, 0.45)';
    fbctx.fillRect(x, 0, 1.5, 128);
  }
  const hemGrad = fbctx.createLinearGradient(0, 72, 0, 128);
  hemGrad.addColorStop(0, 'rgba(38, 30, 22, 0)');
  hemGrad.addColorStop(1, 'rgba(38, 30, 22, 0.72)');
  fbctx.fillStyle = hemGrad;
  fbctx.fillRect(0, 72, 128, 56);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      fabHeights[y * 128 + x] = ((x % 3 === 0 ? 0.5 : 0) + (y % 3 === 0 ? 0.5 : 0)) * 0.5;
    }
  }
  const fabricAlbedo = configureCanvasTex(fabCanvas, true, aniso, 2, 2);
  const fabricNormal = heightToNormalDataTexture(fabHeights, 128, 2.0, aniso, 2);
  return {
    leatherAlbedo,
    leatherRoughness,
    leatherNormal,
    swordRuneAlbedo,
    swordRuneNormal,
    fabricAlbedo,
    fabricNormal,
  };
}

function buildStep6MetalSkin(aniso: number, rng: ReturnType<typeof createRng>) {
  const W = 256;

  // =========================================================================
  // 10. Anisotropic Metal Microscratches & Forged Armor Wear (fast ImageData)
  // =========================================================================
  const scRoughCanvas = createDrawCanvas(W, W);
  const scrctx = scRoughCanvas.getContext('2d')!;
  const scImg = scrctx.createImageData(W, W);
  const scPx = scImg.data;
  const scHeights = new Float32Array(W * W);
  for (let y = 0; y < W; y++) {
    const brush = fastSin(y * 0.85) * 0.08 + fastCos(y * 2.3) * 0.05;
    const rowOff = y * W;
    for (let x = 0; x < W; x++) {
      const idx = rowOff + x;
      const v = brush + fastSin(x * 0.14 + y * 0.22) * 0.06;
      scHeights[idx] = v;
      const rv = (92 + v * 75) | 0;
      const pIdx = idx * 4;
      scPx[pIdx] = rv;
      scPx[pIdx + 1] = rv;
      scPx[pIdx + 2] = rv;
      scPx[pIdx + 3] = 255;
    }
  }
  for (let i = 0; i < 160; i++) {
    const x1 = rng.range(0, W);
    const y1 = rng.range(0, W);
    const len = Math.floor(rng.range(8, 44));
    const ang = rng.range(-0.65, 0.65) + (i % 5 === 0 ? Math.PI * 0.5 : 0);
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const bright = i % 3 === 0 ? 148 : 34;
    const hDelta = i % 4 === 0 ? 0.42 : 0.22;
    for (let s = 0; s < len; s++) {
      const px = ((Math.floor(x1 + cosA * s) & 255));
      const py = ((Math.floor(y1 + sinA * s) & 255));
      const idx = py * W + px;
      scHeights[idx] -= hDelta;
      const pIdx = idx * 4;
      scPx[pIdx] = bright;
      scPx[pIdx + 1] = bright;
      scPx[pIdx + 2] = bright;
    }
  }
  scrctx.putImageData(scImg, 0, 0);
  const metalScratchRoughness = configureCanvasTex(scRoughCanvas, false, aniso, 2, 2);
  const metalScratchNormal = heightToNormalDataTexture(scHeights, W, 1.75, aniso, 2);

  // =========================================================================
  // 11. Organic Skin, Irises, Embroidery, Linen & Wolf Fur (fast ImageData)
  // =========================================================================
  const skinCanvas = createDrawCanvas(128, 128);
  const skctx = skinCanvas.getContext('2d')!;
  const skinImg = skctx.createImageData(128, 128);
  const skinPx = skinImg.data;
  const skinRoughCanvas = createDrawCanvas(128, 128);
  const skrctx = skinRoughCanvas.getContext('2d')!;
  const skinRoughImg = skrctx.createImageData(128, 128);
  const skinRoughPx = skinRoughImg.data;
  const skinH = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y++) {
    const rowOff = y * 128;
    const yWave = fastCos(y * 0.15) * 1.8;
    for (let x = 0; x < 128; x++) {
      const pore = fastSin(x * 0.72 + y * 0.41) * 0.14 + fastCos(x * 1.15 - y * 0.89) * 0.1;
      const mottling = fastSin(x * 0.19 + yWave) * 10;
      const idx = rowOff + x;
      skinH[idx] = pore + (rng.next() - 0.5) * 0.16;
      const pIdx = idx * 4;
      skinPx[pIdx] = Math.max(150, Math.min(248, (228 + mottling) | 0));
      skinPx[pIdx + 1] = Math.max(130, Math.min(232, (206 + mottling * 0.85) | 0));
      skinPx[pIdx + 2] = Math.max(115, Math.min(220, (194 + mottling * 0.7) | 0));
      skinPx[pIdx + 3] = 255;
      const rt = Math.max(96, Math.min(182, (142 - mottling * 1.5) | 0));
      skinRoughPx[pIdx] = rt;
      skinRoughPx[pIdx + 1] = rt;
      skinRoughPx[pIdx + 2] = rt;
      skinRoughPx[pIdx + 3] = 255;
    }
  }
  skctx.putImageData(skinImg, 0, 0);
  skrctx.putImageData(skinRoughImg, 0, 0);
  const skinAlbedo = configureCanvasTex(skinCanvas, true, aniso, 2, 2);
  const skinRoughness = configureCanvasTex(skinRoughCanvas, false, aniso, 2, 2);
  const skinNormal = heightToNormalDataTexture(skinH, 128, 0.85, aniso, 3);
  return { metalScratchRoughness, metalScratchNormal, skinAlbedo, skinRoughness, skinNormal };
}

function buildStep7Details(aniso: number, rng: ReturnType<typeof createRng>) {
  const PI2 = Math.PI * 2;

  const buildIrisTex = (outerHex: string, midHex: string, innerHex: string): THREE.CanvasTexture => {
    const ic = createDrawCanvas(128, 128);
    const ictx = ic.getContext('2d')!;
    const ig = ictx.createRadialGradient(64, 64, 8, 64, 64, 62);
    ig.addColorStop(0, innerHex);
    ig.addColorStop(0.55, midHex);
    ig.addColorStop(0.88, outerHex);
    ig.addColorStop(1, '#12100e');
    ictx.fillStyle = ig;
    ictx.fillRect(0, 0, 128, 128);
    for (let s = 0; s < 54; s++) {
      const a = (s / 54) * PI2 + rng.range(-0.03, 0.03);
      ictx.strokeStyle = s % 2 === 0 ? 'rgba(255,245,210,0.28)' : 'rgba(18,14,10,0.34)';
      ictx.lineWidth = rng.range(0.8, 1.8);
      ictx.beginPath();
      ictx.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14);
      ictx.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
      ictx.stroke();
    }
    const tex = new THREE.CanvasTexture(ic);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
    return tex;
  };
  const eyeIrisAmber = buildIrisTex('#7a3e08', '#df8d1c', '#ffe27a');
  const eyeIrisHuman = buildIrisTex('#283b36', '#729486', '#b8cfc0');

  const embCanvas = createDrawCanvas(128, 128);
  const ectx = embCanvas.getContext('2d')!;
  ectx.fillStyle = '#cfc3a8';
  ectx.fillRect(0, 0, 128, 128);
  const embH = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y += 2) {
    ectx.fillStyle = y % 4 === 0 ? 'rgba(182, 168, 140, 0.45)' : 'rgba(220, 210, 186, 0.35)';
    ectx.fillRect(0, y, 128, 1);
  }
  for (let tile = 0; tile < 4; tile++) {
    const cx = tile * 32 + 16;
    const cy = 64;
    ectx.fillStyle = '#8b1b16';
    for (let dy = -12; dy <= 12; dy += 4) {
      const span = 12 - Math.abs(dy);
      for (let dx = -span; dx <= span; dx += 4) {
        ectx.fillRect(cx + dx - 1.5, cy + dy - 1.5, 3, 3);
        const hx = (cx + dx + 128) & 127;
        const hy = (cy + dy + 128) & 127;
        embH[hy * 128 + hx] = 0.78;
      }
    }
    ectx.fillStyle = '#d4a24c';
    ectx.fillRect(cx - 3, cy - 3, 6, 6);
    embH[cy * 128 + cx] = 1.0;
    ectx.fillStyle = '#731713';
    ectx.fillRect(tile * 32, 34, 32, 5);
    ectx.fillRect(tile * 32, 89, 32, 5);
    for (let bx = 0; bx < 32; bx++) {
      embH[36 * 128 + tile * 32 + bx] = 0.65;
      embH[91 * 128 + tile * 32 + bx] = 0.65;
    }
  }
  const embroideryAlbedo = configureCanvasTex(embCanvas, true, aniso, 2, 1);
  const embroideryNormal = heightToNormalDataTexture(embH, 128, 2.4, aniso, 2);

  const linCanvas = createDrawCanvas(128, 128);
  const lnctx = linCanvas.getContext('2d')!;
  lnctx.fillStyle = '#cfc3a9';
  lnctx.fillRect(0, 0, 128, 128);
  const linH = new Float32Array(128 * 128);
  for (let i = 0; i < 128; i += 2) {
    lnctx.fillStyle = i % 6 === 0 ? 'rgba(176, 162, 136, 0.42)' : 'rgba(218, 208, 188, 0.35)';
    lnctx.fillRect(0, i, 128, 1);
    lnctx.fillRect(i, 0, 1, 128);
    for (let j = 0; j < 128; j++) {
      linH[i * 128 + j] += (i + j) % 4 === 0 ? 0.35 : -0.15;
    }
  }
  const linenAlbedo = configureCanvasTex(linCanvas, true, aniso, 2, 2);
  const linenNormal = heightToNormalDataTexture(linH, 128, 1.8, aniso, 2);

  // Layered Wolf & Sheepskin Pelt Fur Texture (fast ImageData strands)
  const furCanvas = createDrawCanvas(128, 128);
  const fuctx = furCanvas.getContext('2d')!;
  const furImg = fuctx.createImageData(128, 128);
  const furPx = furImg.data;
  const furH = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y++) {
    const rowOff = y * 128;
    const strandShift = fastSin(y * 0.25) * 1.6;
    for (let x = 0; x < 128; x++) {
      const idx = rowOff + x;
      const tuft = fastSin(x * 1.15 + strandShift) * 0.48 + fastCos(x * 2.4 + y * 0.14) * 0.3;
      const guard = fastSin(x * 0.37 - y * 0.08) * 0.22;
      const h = tuft + guard;
      furH[idx] = h;
      const tone = 62 + h * 38;
      const pIdx = idx * 4;
      furPx[pIdx] = Math.max(20, Math.min(148, tone | 0));
      furPx[pIdx + 1] = Math.max(20, Math.min(144, (tone - 2) | 0));
      furPx[pIdx + 2] = Math.max(18, Math.min(132, (tone - 8) | 0));
      furPx[pIdx + 3] = 255;
    }
  }
  fuctx.putImageData(furImg, 0, 0);
  const furAlbedo = configureCanvasTex(furCanvas, true, aniso, 2, 2);
  const furNormal = heightToNormalDataTexture(furH, 128, 2.6, aniso, 2);

  return {
    eyeIrisAmber,
    eyeIrisHuman,
    embroideryAlbedo,
    embroideryNormal,
    linenAlbedo,
    linenNormal,
    furAlbedo,
    furNormal,
  };
}

function disposeTextureRecord(rec: Record<string, THREE.Texture>): void {
  for (const t of Object.values(rec)) {
    t.dispose();
  }
}

export function createAAATextureSuite(
  maxAnisotropy: number,
  seed = 74129,
  onProgress?: (fraction: number) => void,
): AAATextureSuite {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const rng = createRng(seed ^ 0x9e3779b9);
  onProgress?.(0.05);
  const s1 = buildStep1Mud(aniso, rng);
  onProgress?.(0.18);
  const s2 = buildStep2TimberThatch(aniso, rng);
  onProgress?.(0.32);
  const s3 = buildStep3StoneBarkHair(aniso, rng);
  onProgress?.(0.46);
  const s4 = buildStep4ChainmailWaterVfx(aniso, rng);
  onProgress?.(0.60);
  const s5 = buildStep5LeatherSwordFabric(aniso, rng);
  onProgress?.(0.74);
  const s6 = buildStep6MetalSkin(aniso, rng);
  onProgress?.(0.88);
  const s7 = buildStep7Details(aniso, rng);
  onProgress?.(1.0);
  return makeSuiteApi({ ...s1, ...s2, ...s3, ...s4, ...s5, ...s6, ...s7 });
}

export async function createAAATextureSuiteAsync(
  maxAnisotropy: number,
  seed = 74129,
  yieldStep: () => Promise<void>,
  onProgress?: (fraction: number) => void,
  isCancelled?: () => boolean,
): Promise<AAATextureSuite | null> {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const rng = createRng(seed ^ 0x9e3779b9);
  const created: Record<string, THREE.Texture>[] = [];
  const abortCleanup = () => {
    for (const part of created) disposeTextureRecord(part);
    return null;
  };

  onProgress?.(0.05);
  const s1 = buildStep1Mud(aniso, rng);
  created.push(s1);
  if (isCancelled?.()) return abortCleanup();
  onProgress?.(0.18);
  await yieldStep();
  if (isCancelled?.()) return abortCleanup();

  const s2 = buildStep2TimberThatch(aniso, rng);
  created.push(s2);
  onProgress?.(0.32);
  await yieldStep();
  if (isCancelled?.()) return abortCleanup();

  const s3 = buildStep3StoneBarkHair(aniso, rng);
  created.push(s3);
  onProgress?.(0.46);
  await yieldStep();
  if (isCancelled?.()) return abortCleanup();

  const s4 = buildStep4ChainmailWaterVfx(aniso, rng);
  created.push(s4);
  onProgress?.(0.60);
  await yieldStep();
  if (isCancelled?.()) return abortCleanup();

  const s5 = buildStep5LeatherSwordFabric(aniso, rng);
  created.push(s5);
  onProgress?.(0.74);
  await yieldStep();
  if (isCancelled?.()) return abortCleanup();

  const s6 = buildStep6MetalSkin(aniso, rng);
  created.push(s6);
  onProgress?.(0.88);
  await yieldStep();
  if (isCancelled?.()) return abortCleanup();

  const s7 = buildStep7Details(aniso, rng);
  created.push(s7);
  if (isCancelled?.()) return abortCleanup();
  onProgress?.(1.0);
  return makeSuiteApi({ ...s1, ...s2, ...s3, ...s4, ...s5, ...s6, ...s7 });
}
