import * as THREE from 'three';
import { createRng } from '../core/rng';
import { applyPbrRimSheen } from './rimShader';
import type { AAATextureSuite } from './textures';

export interface ShrineRig {
  group: THREE.Group;
  emberLight: THREE.PointLight;
  update(elapsed: number, fireBaseIntensity: number): void;
}

export interface BarrowRig {
  group: THREE.Group;
  runeLight: THREE.PointLight;
  update(elapsed: number, tod: 'dawn' | 'dusk' | 'night'): void;
}

export interface HutRig {
  group: THREE.Group;
  windowLight: THREE.PointLight | null;
  update(elapsed: number, tod: 'dawn' | 'dusk' | 'night'): void;
}

export interface TotemRig {
  group: THREE.Group;
  setPurged(purged: boolean): void;
  update(elapsed: number): void;
}

function buildCarvedSkull(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  boneMat: THREE.Material,
  socketMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const cranium = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.11, 0)), boneMat);
  cranium.scale.set(0.88, 1.05, 1.02);
  const jaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.06, 0.09)), boneMat);
  jaw.position.set(0, -0.075, 0.025);
  const eyeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.026, 0.03)), socketMat);
  eyeL.position.set(-0.034, -0.005, 0.085);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.034;
  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.016, 0.034, 3)), socketMat);
  nose.position.set(0, -0.035, 0.095);
  g.add(cranium, jaw, eyeL, eyeR, nose);
  g.scale.setScalar(scale);
  return g;
}

export function buildSlavicHut(opts: {
  textures: AAATextureSuite;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackInst?: (inst: THREE.InstancedMesh) => THREE.InstancedMesh;
  seed: number;
  withLight?: boolean;
  isSoftwareGl?: boolean;
}): HutRig {
  const { textures, trackGeo, trackMat, trackInst, seed, withLight = true, isSoftwareGl = false } = opts;
  const regInst = trackInst ?? ((i: THREE.InstancedMesh) => i);
  const rng = createRng(seed);
  const group = new THREE.Group();

  const logMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodAlbedo,
      roughnessMap: textures.woodRoughness,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x382d24,
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      roughness: 0.88,
      metalness: 0.06,
    }),
  );

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x929994,
      map: textures.stoneAlbedo,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.88,
      metalness: 0.05,
    }),
  );

  const thatchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.thatchAlbedo,
      normalMap: textures.thatchNormal,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.94,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );

  const lanternGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb35c,
      emissive: 0xf28c28,
      emissiveIntensity: 2.0,
      roughness: 0.3,
    }),
  );

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262b2f,
      roughnessMap: textures.metalScratchRoughness,
      normalMap: textures.metalScratchNormal,
      roughness: 0.44,
      metalness: 0.88,
    }),
  );

  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.45, 4.4)), stoneMat);
  plinth.position.y = 0.22;
  plinth.castShadow = !isSoftwareGl;
  plinth.receiveShadow = !isSoftwareGl;
  group.add(plinth);

  const logXGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 5.4, 8));
  logXGeo.rotateZ(Math.PI / 2);
  const logZGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 4.6, 8));
  logZGeo.rotateX(Math.PI / 2);

  // Instanced wall logs: 2 draw calls instead of 36 per hut (-102 draw calls across 3 huts)
  const logXInst = regInst(new THREE.InstancedMesh(logXGeo, logMat, 18));
  const logZInst = regInst(new THREE.InstancedMesh(logZGeo, logMat, 18));
  logXInst.castShadow = !isSoftwareGl;
  logXInst.receiveShadow = !isSoftwareGl;
  logZInst.castShadow = !isSoftwareGl;
  logZInst.receiveShadow = !isSoftwareGl;

  const logDummy = new THREE.Object3D();
  for (let row = 0; row < 9; row++) {
    const y = 0.54 + row * 0.23;
    const j1 = rng.range(-0.02, 0.02);

    logDummy.position.set(j1, y, 1.95);
    logDummy.updateMatrix();
    logXInst.setMatrixAt(row * 2, logDummy.matrix);

    logDummy.position.set(-j1, y, -1.95);
    logDummy.updateMatrix();
    logXInst.setMatrixAt(row * 2 + 1, logDummy.matrix);

    logDummy.position.set(-2.35, y + 0.11, j1);
    logDummy.updateMatrix();
    logZInst.setMatrixAt(row * 2, logDummy.matrix);

    logDummy.position.set(2.35, y + 0.11, -j1);
    logDummy.updateMatrix();
    logZInst.setMatrixAt(row * 2 + 1, logDummy.matrix);
  }
  logXInst.instanceMatrix.needsUpdate = true;
  logZInst.instanceMatrix.needsUpdate = true;
  logXInst.computeBoundingSphere();
  logZInst.computeBoundingSphere();
  group.add(logXInst, logZInst);

  const innerCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 2.25, 3.7)), darkTrimMat);
  innerCore.position.y = 1.52;
  group.add(innerCore);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.45, 0);
  gableShape.lineTo(2.45, 0);
  gableShape.lineTo(0, 2.25);
  gableShape.closePath();
  const gableGeo = trackGeo(
    new THREE.ExtrudeGeometry(gableShape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03 }),
  );
  const frontGable = new THREE.Mesh(gableGeo, logMat);
  frontGable.position.set(0, 2.55, 1.88);
  frontGable.castShadow = !isSoftwareGl;
  const backGable = new THREE.Mesh(gableGeo, logMat);
  backGable.position.set(0, 2.55, -2.06);
  backGable.castShadow = !isSoftwareGl;
  group.add(frontGable, backGable);

  const slopeGeo = trackGeo(new THREE.BoxGeometry(3.55, 0.24, 5.25));
  const leftRoof = new THREE.Mesh(slopeGeo, thatchMat);
  leftRoof.position.set(-1.32, 3.62, 0);
  leftRoof.rotation.z = 0.74;
  leftRoof.castShadow = !isSoftwareGl;
  leftRoof.receiveShadow = !isSoftwareGl;

  const rightRoof = new THREE.Mesh(slopeGeo, thatchMat);
  rightRoof.position.set(1.32, 3.62, 0);
  rightRoof.rotation.z = -0.74;
  rightRoof.castShadow = !isSoftwareGl;
  rightRoof.receiveShadow = !isSoftwareGl;

  const ridgeBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 5.55, 8)), darkTrimMat);
  ridgeBeam.rotation.x = Math.PI / 2;
  ridgeBeam.position.set(0, 4.86, 0);
  ridgeBeam.castShadow = !isSoftwareGl;

  const bargeGeo = trackGeo(new THREE.BoxGeometry(0.14, 3.95, 0.09));
  const bargeInst = regInst(new THREE.InstancedMesh(bargeGeo, darkTrimMat, 4));
  bargeInst.castShadow = !isSoftwareGl;
  let bargeIdx = 0;
  for (const zPos of [2.42, -2.42]) {
    logDummy.position.set(-1.12, 3.85, zPos);
    logDummy.rotation.set(0, 0, -0.76);
    logDummy.updateMatrix();
    bargeInst.setMatrixAt(bargeIdx++, logDummy.matrix);

    logDummy.position.set(1.12, 3.85, zPos);
    logDummy.rotation.set(0, 0, 0.76);
    logDummy.updateMatrix();
    bargeInst.setMatrixAt(bargeIdx++, logDummy.matrix);
  }
  bargeInst.instanceMatrix.needsUpdate = true;
  bargeInst.computeBoundingSphere();
  logDummy.rotation.set(0, 0, 0);

  // Carved Slavic konyok (horse-head / ridge finials) + pierced solar wheel emblem on front gable
  const finialGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.42, 4));
  const frontFinial = new THREE.Mesh(finialGeo, darkTrimMat);
  frontFinial.position.set(0, 5.02, 2.52);
  frontFinial.rotation.x = 0.38;
  const backFinial = new THREE.Mesh(finialGeo, darkTrimMat);
  backFinial.position.set(0, 5.02, -2.52);
  backFinial.rotation.x = -0.38;
  const solarCrest = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.032, 6, 12)), darkTrimMat);
  solarCrest.position.set(0, 4.18, 2.08);
  group.add(leftRoof, rightRoof, ridgeBeam, bargeInst, frontFinial, backFinial, solarCrest);

  const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 1.45, 0.68)), stoneMat);
  chimney.position.set(-1.15, 4.75, -0.75);
  chimney.castShadow = !isSoftwareGl;
  const chimneyCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.14, 0.84)), stoneMat);
  chimneyCap.position.set(-1.15, 5.5, -0.75);
  group.add(chimney, chimneyCap);

  const doorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 1.98, 0.22)), darkTrimMat);
  doorFrame.position.set(-0.55, 1.38, 2.02);
  const doorPlank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 1.82, 0.14)), logMat);
  doorPlank.position.set(-0.55, 1.35, 2.06);
  const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.06, 0.04)), ironMat);
  strap.position.set(-0.66, 1.75, 2.15);
  const strap2 = strap.clone();
  strap2.position.y = 0.95;

  const porchRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.1, 1.1)), thatchMat);
  porchRoof.position.set(-0.55, 2.48, 2.42);
  porchRoof.rotation.x = 0.35;
  porchRoof.castShadow = !isSoftwareGl;
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.08, 2.05, 7));
  const postL = new THREE.Mesh(postGeo, darkTrimMat);
  postL.position.set(-1.24, 1.32, 2.75);
  const postR = new THREE.Mesh(postGeo, darkTrimMat);
  postR.position.set(0.14, 1.32, 2.75);

  // Dried herb bundle hanging beneath porch eave
  const herbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x455832,
      roughness: 0.92,
      flatShading: true,
    }),
  );
  const herbBundle = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.34, 6)), herbMat);
  herbBundle.position.set(0.12, 2.14, 2.66);
  herbBundle.rotation.x = Math.PI;

  const winFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.72, 0.2)), darkTrimMat);
  winFrame.position.set(1.08, 1.56, 2.04);
  const winPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.52, 0.48)), lanternGlowMat);
  winPane.position.set(1.08, 1.56, 2.15);
  const winSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.08, 0.26)), darkTrimMat);
  winSill.position.set(1.08, 1.18, 2.12);
  const shutterGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.56, 0.06));
  const shutterL = new THREE.Mesh(shutterGeo, darkTrimMat);
  shutterL.position.set(0.66, 1.56, 2.12);
  shutterL.rotation.y = 0.35;
  const shutterR = new THREE.Mesh(shutterGeo, darkTrimMat);
  shutterR.position.set(1.5, 1.56, 2.12);
  shutterR.rotation.y = -0.35;

  const loftHole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.58, 0.16)), ironMat);
  loftHole.position.set(0, 3.35, 2.04);

  group.add(
    doorFrame,
    doorPlank,
    strap,
    strap2,
    porchRoof,
    postL,
    postR,
    herbBundle,
    winFrame,
    winPane,
    winSill,
    shutterL,
    shutterR,
    loftHole,
  );

  const stakeGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.048, 1.05, 5));
  const railGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 3.4, 5));
  railGeo.rotateZ(Math.PI / 2);
  const stakesInst = regInst(new THREE.InstancedMesh(stakeGeo, darkTrimMat, 6));
  stakesInst.castShadow = !isSoftwareGl;
  for (let i = 0; i < 6; i++) {
    logDummy.position.set(2.3 + i * 0.62, 0.48, 1.85 + Math.sin(i * 0.9) * 0.12);
    logDummy.rotation.set(0, 0, rng.range(-0.08, 0.08));
    logDummy.updateMatrix();
    stakesInst.setMatrixAt(i, logDummy.matrix);
  }
  stakesInst.instanceMatrix.needsUpdate = true;
  stakesInst.computeBoundingSphere();
  group.add(stakesInst);
  const railsInst = regInst(new THREE.InstancedMesh(railGeo, darkTrimMat, 2));
  railsInst.castShadow = !isSoftwareGl;
  for (let r = 0; r < 2; r++) {
    logDummy.position.set(3.85, 0.42 + r * 0.32, 1.86);
    logDummy.rotation.set(0, 0.04, 0);
    logDummy.updateMatrix();
    railsInst.setMatrixAt(r, logDummy.matrix);
  }
  railsInst.instanceMatrix.needsUpdate = true;
  railsInst.computeBoundingSphere();
  logDummy.rotation.set(0, 0, 0);
  group.add(railsInst);

  const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.25, 0.72, 10)), logMat);
  barrel.position.set(1.75, 0.58, 2.48);
  barrel.castShadow = !isSoftwareGl;
  const hoopGeo = trackGeo(new THREE.TorusGeometry(0.275, 0.018, 5, 12));
  hoopGeo.rotateX(Math.PI / 2);
  const hoopTop = new THREE.Mesh(hoopGeo, ironMat);
  hoopTop.position.set(1.75, 0.82, 2.48);
  const hoopLow = new THREE.Mesh(hoopGeo, ironMat);
  hoopLow.position.set(1.75, 0.38, 2.48);
  group.add(barrel, hoopTop, hoopLow);

  let windowLight: THREE.PointLight | null = null;
  if (withLight && !isSoftwareGl) {
    windowLight = new THREE.PointLight(0xf28c28, 1.8, 8, 1.8);
    windowLight.position.set(1.08, 1.6, 2.75);
    group.add(windowLight);
  }

  return {
    group,
    windowLight,
    update(elapsed, tod) {
      if (!group.visible) return;
      const base = tod === 'dawn' ? 1.15 : tod === 'dusk' ? 1.9 : 2.4;
      const flicker = 0.9 + Math.sin(elapsed * 7.2 + seed) * 0.1;
      lanternGlowMat.emissiveIntensity = base * flicker;
      if (windowLight) {
        windowLight.intensity = base * 1.15 * flicker;
      }
    },
  };
}

export function buildZbruchIdolShrine(opts: {
  textures: AAATextureSuite;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackInst?: (inst: THREE.InstancedMesh) => THREE.InstancedMesh;
  isSoftwareGl?: boolean;
}): ShrineRig {
  const { textures, trackGeo, trackMat, trackInst, isSoftwareGl = false } = opts;
  const regInst = trackInst ?? ((i: THREE.InstancedMesh) => i);
  const group = new THREE.Group();

  const oakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0c6b8,
      map: textures.woodAlbedo,
      roughnessMap: textures.woodRoughness,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const stoneMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0xa1aaa6,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughness: 0.78,
        metalness: 0.06,
      }),
      { colorHex: 0xaab4ba, strength: 0.22, power: 2.9 },
    ),
  );

  // Weathered dark ivory bone (flatShading + carved eye/nose sockets -> zero white ping-pong spheres!)
  const boneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x867d68,
      roughness: 0.82,
      metalness: 0.03,
      flatShading: true,
    }),
  );

  const socketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161412,
      roughness: 0.95,
    }),
  );

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x24282b,
      roughnessMap: textures.metalScratchRoughness,
      normalMap: textures.metalScratchNormal,
      roughness: 0.42,
      metalness: 0.88,
    }),
  );

  const runeCrimsonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a1e24,
      emissive: 0xc9343a,
      emissiveIntensity: 1.9,
      roughness: 0.3,
      metalness: 0.15,
    }),
  );

  const amberEmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf28c28,
      emissive: 0xf28c28,
      emissiveIntensity: 2.5,
      roughness: 0.3,
    }),
  );

  const step1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.65, 1.88, 0.28, 8)), stoneMat);
  step1.position.y = 0.14;
  step1.castShadow = !isSoftwareGl;
  step1.receiveShadow = !isSoftwareGl;
  const step2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.32, 0.34, 8)), stoneMat);
  step2.position.y = 0.44;
  step2.castShadow = !isSoftwareGl;
  step2.receiveShadow = !isSoftwareGl;
  group.add(step1, step2);

  const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.56, 3.65, 9)), oakMat);
  trunk.position.y = 2.38;
  trunk.castShadow = !isSoftwareGl;
  trunk.receiveShadow = !isSoftwareGl;
  group.add(trunk);

  for (const dir of [1, -1]) {
    const faceBaseZ = dir * 0.43;
    const brow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.12, 0.14)), oakMat);
    brow.position.set(0, 3.72, faceBaseZ);
    const nose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.28, 0.14)), oakMat);
    nose.position.set(0, 3.52, faceBaseZ + dir * 0.03);
    const beard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.42, 5)), oakMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 3.16, faceBaseZ);

    const eyeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.045, 0.04)), runeCrimsonMat);
    eyeL.position.set(-0.14, 3.62, faceBaseZ + dir * 0.02);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;
    group.add(brow, nose, beard, eyeL, eyeR);
  }

  // Subtle inset crimson Nav carvings instead of huge flat neon ring
  const runeRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.495, 0.495, 0.08, 10)), runeCrimsonMat);
  runeRing.position.y = 2.45;
  group.add(runeRing);

  const runeSlabGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.38, 0.05));
  const shrineRunesInst = regInst(new THREE.InstancedMesh(runeSlabGeo, runeCrimsonMat, 4));
  const shrineDummy = new THREE.Object3D();
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    shrineDummy.position.set(Math.sin(angle) * 0.49, 1.75, Math.cos(angle) * 0.49);
    shrineDummy.rotation.set(0, angle, 0);
    shrineDummy.updateMatrix();
    shrineRunesInst.setMatrixAt(i, shrineDummy.matrix);
  }
  shrineRunesInst.instanceMatrix.needsUpdate = true;
  shrineRunesInst.computeBoundingSphere();
  group.add(shrineRunesInst);

  // 3-Tier Zbruch Cosmology Relief Bands (Prav / Yav / Nav) & Braided Hemp Offering Cord
  const offeringCordMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b583d,
      map: textures.fabricAlbedo,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  for (const tierY of [1.22, 2.02, 2.86]) {
    const reliefBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.505, 0.045, 6, 12)), oakMat);
    reliefBand.rotation.x = Math.PI / 2;
    reliefBand.position.y = tierY;
    group.add(reliefBand);
  }
  const hempCoil = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.49, 0.032, 6, 14)), offeringCordMat);
  hempCoil.rotation.x = Math.PI / 2 + 0.08;
  hempCoil.position.y = 2.68;
  group.add(hempCoil);

  const censerPivots: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.13, 1.32, 7)), oakMat);
    arm.position.set(side * 0.86, 3.05, 0);
    arm.rotation.z = side * -1.15;
    arm.castShadow = !isSoftwareGl;

    const hand = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.13, 0.32, 5)), oakMat);
    hand.position.set(side * 1.44, 3.38, 0);
    hand.rotation.z = side * -0.45;

    const censerPivot = new THREE.Group();
    censerPivot.position.set(side * 1.24, 3.1, 0);
    const chain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.64, 6)), ironMat);
    chain.position.y = -0.32;
    const charmSkull = buildCarvedSkull(trackGeo, boneMat, socketMat, 0.95);
    charmSkull.position.y = -0.7;
    charmSkull.rotation.y = side * 0.4;
    const censerCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.048, 0.12, 7)), ironMat);
    censerCup.position.y = -0.92;
    const censerEmber = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), amberEmberMat);
    censerEmber.position.y = -0.86;
    censerPivot.add(chain, charmSkull, censerCup, censerEmber);
    censerPivots.push(censerPivot);
    group.add(arm, hand, censerPivot);
  }

  const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.6, 0.48, 0.44, 8)), oakMat);
  crown.position.y = 4.22;
  crown.castShadow = !isSoftwareGl;
  const crownCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.66, 0.45, 4)), oakMat);
  crownCap.position.y = 4.62;
  crownCap.rotation.y = Math.PI / 4;
  group.add(crown, crownCap);

  const ritualRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7a2428,
      emissive: 0xa82d32,
      emissiveIntensity: 0.7,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const groundRitualRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.36, 1.52, 24)), ritualRingMat);
  groundRitualRing.rotation.x = -Math.PI / 2;
  groundRitualRing.position.y = 0.29;
  const brazierBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.22, 0.32, 8)), stoneMat);
  brazierBowl.position.set(0, 0.74, 1.05);
  const brazierRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.35, 0.045, 6, 10)), ironMat);
  brazierRim.rotation.x = Math.PI / 2;
  brazierRim.position.set(0, 0.89, 1.05);
  const brazierEmbers = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.2, 8, 6)), amberEmberMat);
  brazierEmbers.scale.y = 0.45;
  brazierEmbers.position.set(0, 0.9, 1.05);
  group.add(groundRitualRing, brazierBowl, brazierRim, brazierEmbers);

  const skullPositions: [number, number, number][] = [
    [-0.58, 0.68, 0.86],
    [0.54, 0.68, 0.9],
    [0, 1.12, 0.56],
  ];
  for (const [sx, sy, sz] of skullPositions) {
    const sk = buildCarvedSkull(trackGeo, boneMat, socketMat, 1.15);
    sk.position.set(sx, sy, sz);
    group.add(sk);
  }

  const stakeGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.055, 2.1, 6));
  const stakePos: [number, number, number][] = [
    [-1.65, 0.85, 0.2],
    [1.65, 0.85, 0.15],
    [-1.25, -0.5, -1.3],
    [1.35, -0.45, -1.25],
  ];
  const shrineStakesInst = regInst(new THREE.InstancedMesh(stakeGeo, oakMat, stakePos.length));
  shrineStakesInst.castShadow = !isSoftwareGl;
  for (let i = 0; i < stakePos.length; i++) {
    const [px, rotZ, pz] = stakePos[i];
    shrineDummy.position.set(px, 1.0, pz);
    shrineDummy.rotation.set(0, 0, rotZ * 0.12);
    shrineDummy.updateMatrix();
    shrineStakesInst.setMatrixAt(i, shrineDummy.matrix);
    const tipSkull = buildCarvedSkull(trackGeo, boneMat, socketMat, 1.0);
    tipSkull.position.set(px - rotZ * 0.11, 2.04, pz);
    tipSkull.rotation.y = Math.atan2(-px, 4);
    group.add(tipSkull);
  }
  shrineStakesInst.instanceMatrix.needsUpdate = true;
  shrineStakesInst.computeBoundingSphere();
  group.add(shrineStakesInst);

  const emberLight = new THREE.PointLight(0xf28c28, isSoftwareGl ? 0 : 2.2, 13, 1.7);
  emberLight.visible = !isSoftwareGl;
  emberLight.position.set(0, 1.55, 1.25);
  group.add(emberLight);

  const wispGeo = trackGeo(new THREE.OctahedronGeometry(0.06, 0));
  const wisps: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(wispGeo, amberEmberMat);
    group.add(w);
    wisps.push(w);
  }

  return {
    group,
    emberLight,
    update(elapsed, fireBaseIntensity) {
      if (!group.visible) return;
      const flicker = 0.88 + Math.sin(elapsed * 7.8) * 0.1 + Math.sin(elapsed * 14.3) * 0.05;
      if (emberLight.visible) {
        emberLight.intensity = fireBaseIntensity * 0.55 * flicker;
      }
      runeCrimsonMat.emissiveIntensity = 1.6 + Math.sin(elapsed * 2.4) * 0.4;
      ritualRingMat.emissiveIntensity = 0.5 + Math.sin(elapsed * 2.4) * 0.2;
      censerPivots[0].rotation.z = Math.sin(elapsed * 1.3) * 0.08;
      censerPivots[1].rotation.z = Math.sin(elapsed * 1.3 + 0.9) * 0.08;
      for (let i = 0; i < wisps.length; i++) {
        const a = elapsed * 1.15 + (i * Math.PI * 2) / 3;
        wisps[i].position.set(Math.cos(a) * 0.88, 3.6 + Math.sin(elapsed * 2.2 + i) * 0.24, Math.sin(a) * 0.88);
        wisps[i].rotation.y = elapsed * 2.0;
      }
    },
  };
}

export function buildBarrowCrypt(opts: {
  textures: AAATextureSuite;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackInst?: (inst: THREE.InstancedMesh) => THREE.InstancedMesh;
  isSoftwareGl?: boolean;
}): BarrowRig {
  const { textures, trackGeo, trackMat, trackInst, isSoftwareGl = false } = opts;
  const regInst = trackInst ?? ((i: THREE.InstancedMesh) => i);
  const group = new THREE.Group();

  const stoneMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x7c8682,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(1.3, 1.3),
        roughness: 0.82,
        metalness: 0.06,
        flatShading: true,
      }),
      { colorHex: 0x7b969c, strength: 0.28, power: 2.7 },
    ),
  );
  const ironGateMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x524840,
        roughnessMap: textures.metalScratchRoughness,
        normalMap: textures.metalScratchNormal,
        roughness: 0.44,
        metalness: 0.84,
      }),
      { colorHex: 0xc26e5e, strength: 0.3, power: 2.5 },
    ),
  );

  const earthMossMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x364431,
      map: textures.mudAlbedo,
      normalMap: textures.mudNormal,
      roughness: 0.94,
      metalness: 0.03,
      flatShading: true,
    }),
  );

  const voidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x050708,
      roughness: 0.98,
    }),
  );

  const runeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x99262c,
      emissive: 0xc9343a,
      emissiveIntensity: 2.3,
      roughness: 0.25,
    }),
  );

  // Broad, low mossy earthen burial hillock enveloping the crypt stone frame
  const cairnGeo = trackGeo(new THREE.ConeGeometry(4.9, 2.8, 11, 3));
  const cp = cairnGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const y = cp.getY(i);
    const z = cp.getZ(i);
    const j = 0.86 + Math.sin(x * 1.9 + z * 1.3) * 0.16;
    cp.setXYZ(i, x * j, y + Math.cos(x * 2.2) * 0.16, z * j);
  }
  cairnGeo.computeVertexNormals();
  const cairnMound = new THREE.Mesh(cairnGeo, earthMossMat);
  cairnMound.position.set(0, 1.35, -1.65);
  cairnMound.scale.set(1.22, 0.96, 1.05);
  cairnMound.castShadow = !isSoftwareGl;
  cairnMound.receiveShadow = !isSoftwareGl;
  group.add(cairnMound);

  // Flanking rough megalithic boulders & mossy roof crags burying the lintel (InstancedMesh)
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 0));
  const boulderCoords: [number, number, number, number][] = [
    [-2.2, 0.55, 0.05, 1.25],
    [2.1, 0.6, 0.1, 1.2],
    [-1.4, 2.35, 0.25, 0.95],
    [1.3, 2.3, 0.22, 0.92],
    [0.0, 2.95, 0.15, 1.05],
  ];
  const bouldersInst = regInst(new THREE.InstancedMesh(rockGeo, stoneMat, boulderCoords.length));
  bouldersInst.castShadow = !isSoftwareGl;
  bouldersInst.receiveShadow = !isSoftwareGl;
  const bDummy = new THREE.Object3D();
  for (let i = 0; i < boulderCoords.length; i++) {
    const [rx, ry, rz, rs] = boulderCoords[i];
    bDummy.position.set(rx, ry, rz);
    bDummy.scale.set(rs * 1.25, rs * 0.68, rs);
    bDummy.rotation.set(rx, ry, rz);
    bDummy.updateMatrix();
    bouldersInst.setMatrixAt(i, bDummy.matrix);
  }
  bouldersInst.instanceMatrix.needsUpdate = true;
  bouldersInst.computeBoundingSphere();
  group.add(bouldersInst);

  // Tapered megalithic stone portal pillars & slanted pitched lintel tucked into mound
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.52, 2.35, 6));
  const leftPillar = new THREE.Mesh(pillarGeo, stoneMat);
  leftPillar.position.set(-1.02, 1.15, 0.78);
  leftPillar.rotation.z = -0.08;
  leftPillar.castShadow = !isSoftwareGl;
  leftPillar.receiveShadow = !isSoftwareGl;

  const rightPillar = new THREE.Mesh(pillarGeo, stoneMat);
  rightPillar.position.set(1.02, 1.15, 0.78);
  rightPillar.rotation.z = 0.08;
  rightPillar.castShadow = !isSoftwareGl;
  rightPillar.receiveShadow = !isSoftwareGl;

  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.95, 0.52, 1.05)), stoneMat);
  lintel.position.set(0, 2.48, 0.76);
  lintel.rotation.z = -0.02;
  lintel.castShadow = !isSoftwareGl;
  lintel.receiveShadow = !isSoftwareGl;

  const keystone = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.2, 0.56, 4)), stoneMat);
  keystone.position.set(0, 2.54, 1.18);
  keystone.rotation.y = Math.PI / 4;
  keystone.castShadow = !isSoftwareGl;

  const gableStone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.55, 0.95, 4)), earthMossMat);
  gableStone.position.set(0, 3.05, 0.55);
  gableStone.rotation.y = Math.PI / 4;
  gableStone.scale.set(1.35, 0.8, 0.85);
  gableStone.castShadow = !isSoftwareGl;

  const recessVoid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 2.1, 0.75)), voidMat);
  recessVoid.position.set(0, 1.05, 0.56);

  // Rusted forged-iron barred crypt gate & cross-lock
  const cryptGate = new THREE.Group();
  cryptGate.position.set(0, 0.08, 0.92);
  for (let b = -2; b <= 2; b++) {
    const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 2.02, 5)), ironGateMat);
    bar.position.set(b * 0.25, 1.01, 0);
    cryptGate.add(bar);
  }
  for (const cy of [0.65, 1.55]) {
    const crossBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.075, 0.06)), ironGateMat);
    crossBar.position.set(0, cy, 0.01);
    cryptGate.add(crossBar);
  }
  const lockRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.085, 0.022, 5, 10)), ironGateMat);
  lockRing.position.set(0.26, 1.08, 0.04);
  cryptGate.add(lockRing);

  const cryptMistMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x5c969c,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const cryptMistVeil = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.55, 16)), cryptMistMat);
  cryptMistVeil.rotation.x = -Math.PI / 2;
  cryptMistVeil.position.set(0, 0.04, 1.45);

  group.add(leftPillar, rightPillar, lintel, keystone, gableStone, recessVoid, cryptGate, cryptMistVeil);

  const runeStripGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.34, 0.05));
  const barrowRunesInst = regInst(new THREE.InstancedMesh(runeStripGeo, runeMat, 6));
  let barrowRuneIdx = 0;
  for (let i = 0; i < 3; i++) {
    bDummy.scale.set(1, 1, 1);
    bDummy.position.set(-0.98, 0.75 + i * 0.55, 1.12);
    bDummy.rotation.set(0, 0, (i % 2 === 0 ? 1 : -1) * 0.18);
    bDummy.updateMatrix();
    barrowRunesInst.setMatrixAt(barrowRuneIdx++, bDummy.matrix);

    bDummy.position.set(0.98, 0.75 + i * 0.55, 1.12);
    bDummy.rotation.set(0, 0, (i % 2 === 0 ? -1 : 1) * 0.18);
    bDummy.updateMatrix();
    barrowRunesInst.setMatrixAt(barrowRuneIdx++, bDummy.matrix);
  }
  barrowRunesInst.instanceMatrix.needsUpdate = true;
  barrowRunesInst.computeBoundingSphere();
  group.add(barrowRunesInst);

  const rootCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.3, 3.25, 0.8),
    new THREE.Vector3(-1.45, 2.2, 1.05),
    new THREE.Vector3(-1.55, 1.0, 1.08),
    new THREE.Vector3(-1.75, 0.1, 1.25),
  ]);
  const rootVine = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(rootCurve, 10, 0.06, 5, false)), earthMossMat);
  group.add(rootVine);

  const swayingVines: THREE.Mesh[] = [];
  for (let v = 0; v < 3; v++) {
    const vinePivot = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.042, 0.78 - v * 0.12, 5)), earthMossMat);
    vinePivot.position.set(-0.55 + v * 0.55, 2.02, 1.16);
    vinePivot.rotation.x = Math.PI;
    swayingVines.push(vinePivot);
    group.add(vinePivot);
  }

  const runeLight = new THREE.PointLight(0xc9343a, 0, 10, 1.7);
  runeLight.visible = false;
  runeLight.position.set(0, 1.45, 1.35);
  group.add(runeLight);

  return {
    group,
    runeLight,
    update(elapsed, tod) {
      if (!group.visible) return;
      const base = tod === 'night' ? 2.6 : tod === 'dusk' ? 1.8 : 1.0;
      const pulse = 0.85 + Math.sin(elapsed * 2.1) * 0.18;
      runeMat.emissiveIntensity = base * pulse;
      if (runeLight.visible) {
        runeLight.intensity = base * 0.85 * pulse;
      }
      cryptMistMat.opacity = (tod === 'night' ? 0.34 : tod === 'dusk' ? 0.26 : 0.12) * pulse;
      for (let v = 0; v < swayingVines.length; v++) {
        swayingVines[v].rotation.z = Math.sin(elapsed * 1.4 + v * 1.2) * 0.08;
      }
    },
  };
}

export function buildCursedTotem(opts: {
  textures: AAATextureSuite;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  seedOffset: number;
  isSoftwareGl?: boolean;
}): TotemRig {
  const { textures, trackGeo, trackMat, seedOffset, isSoftwareGl = false } = opts;
  const group = new THREE.Group();

  const stoneMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x3b4042,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        roughness: 0.82,
        metalness: 0.08,
        flatShading: true,
      }),
      { colorHex: 0xd9565c, strength: 0.28, power: 2.7 },
    ),
  );
  const ironBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x24282b,
      roughnessMap: textures.metalScratchRoughness,
      normalMap: textures.metalScratchNormal,
      roughness: 0.45,
      metalness: 0.88,
    }),
  );
  const boneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c7460, roughness: 0.84, flatShading: true }),
  );
  const socketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x121010, roughness: 0.95 }));
  const runeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa62028,
      emissive: 0xe6323a,
      emissiveIntensity: 2.3,
      roughness: 0.3,
    }),
  );
  const orbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff5a4a,
      emissive: 0xd92b32,
      emissiveIntensity: 2.8,
      roughness: 0.2,
    }),
  );

  const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.78, 0.34, 7)), stoneMat);
  plinth.position.y = 0.17;
  plinth.castShadow = !isSoftwareGl;
  plinth.receiveShadow = !isSoftwareGl;

  const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.38, 2.15, 6)), stoneMat);
  spire.position.y = 1.24;
  spire.castShadow = !isSoftwareGl;
  spire.receiveShadow = !isSoftwareGl;

  const spireCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.41, 0.16, 6)), ironBandMat);
  spireCollar.position.y = 1.32;
  const spireUpperBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.27, 0.29, 0.11, 6)), ironBandMat);
  spireUpperBand.position.y = 2.02;

  const hornL = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.08, 0.65, 5)), boneMat);
  hornL.position.set(-0.26, 2.28, 0);
  hornL.rotation.z = 0.42;
  const hornR = hornL.clone();
  hornR.position.x = 0.26;
  hornR.rotation.z = -0.42;

  const skull = buildCarvedSkull(trackGeo, boneMat, socketMat, 1.05);
  skull.position.set(0, 1.52, 0.3);

  const runeGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.34, 0.04));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const rm = new THREE.Mesh(runeGeo, runeMat);
    rm.position.set(Math.sin(a) * 0.31, 0.92, Math.cos(a) * 0.31);
    rm.rotation.y = a;
    group.add(rm);
  }

  const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), orbMat);
  orb.position.set(0, 2.58, 0);

  const orbCage = new THREE.Group();
  orbCage.position.set(0, 2.58, 0);
  const cageRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.022, 5, 12)), ironBandMat);
  cageRing.rotation.x = Math.PI / 3;
  orbCage.add(cageRing);
  const shardGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.16, 4));
  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2;
    const shard = new THREE.Mesh(shardGeo, stoneMat);
    shard.position.set(Math.cos(ang) * 0.34, Math.sin(ang * 2) * 0.05, Math.sin(ang) * 0.34);
    shard.rotation.z = ang * 0.3;
    orbCage.add(shard);
  }

  group.add(plinth, spire, spireCollar, spireUpperBand, hornL, hornR, skull, orb, orbCage);

  let isPurged = false;
  return {
    group,
    setPurged(purged) {
      if (purged === isPurged) return;
      isPurged = purged;
      orb.visible = !purged;
      orbCage.visible = !purged;
      if (purged) {
        runeMat.color.setHex(0x283230);
        runeMat.emissive.setHex(0x1f4f3c);
        runeMat.emissiveIntensity = 0.25;
      } else {
        runeMat.color.setHex(0xa62028);
        runeMat.emissive.setHex(0xe6323a);
        runeMat.emissiveIntensity = 2.3;
      }
    },
    update(elapsed) {
      if (!group.visible || isPurged) return;
      const pulse = 0.85 + Math.sin(elapsed * 3.1 + seedOffset) * 0.25;
      const bobY = 2.58 + Math.sin(elapsed * 2.4 + seedOffset) * 0.08;
      orb.position.y = bobY;
      orb.rotation.y = elapsed * 1.6 + seedOffset;
      orbCage.position.y = bobY;
      orbCage.rotation.y = -elapsed * 1.15 - seedOffset;
      orbCage.rotation.z = Math.sin(elapsed * 1.5 + seedOffset) * 0.22;
      runeMat.emissiveIntensity = 2.1 * pulse;
      orbMat.emissiveIntensity = 2.6 * pulse;
    },
  };
}
