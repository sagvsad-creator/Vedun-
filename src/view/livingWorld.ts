import * as THREE from 'three';
import type { DialogueNpcId, ContractProgress } from '../systems/contracts';
import { wrapAngleRad } from '../systems/kinematics';
import { groundHeightAt } from '../world/terrain';
import type { WorldNest } from '../world/worldGen';
import { createSlavicNpcVisual, type SimpleVisualActor } from './npcAndProps';
import { applyPbrRimSheen } from './rimShader';
import type { AAATextureSuite } from './textures';

export interface NarrativeSpot {
  id: DialogueNpcId;
  x: number;
  z: number;
  yaw: number;
  actMin?: 1 | 2 | 3;
}

import type { TodPhase } from '../core/events';
import type { EchoEvent } from '../systems/echoAndDensity';

export interface LivingWorldRig {
  group: THREE.Group;
  update(
    elapsed: number,
    dt: number,
    heroX: number,
    heroZ: number,
    activeDialogueNpc: DialogueNpcId | null,
    progress: ContractProgress,
    tod?: TodPhase,
    maturedEchoes?: readonly EchoEvent['sceneTag'][],
    chronicle?: {
      nightSwarmTier: number;
      villageDefenseLevel: number;
      bridgeTollActive: boolean;
      yagaHearthWard: boolean;
    },
  ): void;
  findNearbyNarrativeNpc(heroX: number, heroZ: number, progress: ContractProgress): NarrativeSpot | null;
  hasVisibleLivingActor(heroX: number, heroZ: number): boolean;
  spawnEmergencyFlock(heroX: number, heroZ: number): void;
  dispose(): void;
}

const MAX_FAUNA_POOL = 12;

interface PooledFaunaActor {
  kind: 'deer' | 'boar' | 'hare' | 'bird' | 'fisherman' | 'woodcutter';
  root: THREE.Group;
  limbA: THREE.Object3D;
  limbB: THREE.Object3D;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  phase: number;
  fleeTimer: number;
  fleeDirX: number;
  fleeDirZ: number;
  active: boolean;
  lastGroundX?: number;
  lastGroundZ?: number;
  lastGroundY?: number;
}

export function createLivingWorld(
  textures: AAATextureSuite,
  nests: readonly WorldNest[],
  isSoftwareGl: boolean,
): LivingWorldRig {
  const builder = initLivingWorldBuilder(textures, nests, isSoftwareGl);
  for (let i = 0; i < builder.namedCount; i++) {
    builder.buildNamedNpc(i);
  }
  const props = builder.buildPropsAndEchoes();
  builder.buildFaunaRange(0, builder.faunaCount);
  return builder.finalize(props);
}

export async function createLivingWorldAsync(
  textures: AAATextureSuite,
  nests: readonly WorldNest[],
  isSoftwareGl: boolean,
  yieldStep: () => Promise<void>,
  isCancelled?: () => boolean,
  onProgress?: (fraction: number) => void,
): Promise<LivingWorldRig | null> {
  const builder = initLivingWorldBuilder(textures, nests, isSoftwareGl);
  const totalSteps = builder.namedCount + 1 + Math.ceil(builder.faunaCount / 4);
  let done = 0;

  for (let i = 0; i < builder.namedCount; i++) {
    if (isCancelled?.()) {
      builder.abortDispose();
      return null;
    }
    builder.buildNamedNpc(i);
    done++;
    onProgress?.(done / totalSteps);
    await yieldStep();
  }

  if (isCancelled?.()) {
    builder.abortDispose();
    return null;
  }
  const props = builder.buildPropsAndEchoes();
  done++;
  onProgress?.(done / totalSteps);
  await yieldStep();

  for (let start = 0; start < builder.faunaCount; start += 4) {
    if (isCancelled?.()) {
      builder.abortDispose();
      return null;
    }
    builder.buildFaunaRange(start, Math.min(builder.faunaCount, start + 4));
    done++;
    onProgress?.(Math.min(1, done / totalSteps));
    if (start + 4 < builder.faunaCount) {
      await yieldStep();
    }
  }

  if (isCancelled?.()) {
    builder.abortDispose();
    return null;
  }
  return builder.finalize(props);
}

function initLivingWorldBuilder(
  textures: AAATextureSuite,
  nests: readonly WorldNest[],
  isSoftwareGl: boolean,
) {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const insts: THREE.InstancedMesh[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackInst = <T extends THREE.InstancedMesh>(im: T): T => {
    insts.push(im);
    return im;
  };

  // =========================================================================
  // 1. Named «Сказка есть быль» NPC Actors
  // =========================================================================
  const namedSpecs: Array<{
    id: DialogueNpcId;
    x: number;
    z: number;
    yaw: number;
    role: 'zoryana' | 'miroslav';
    scale?: number;
  }> = [
    { id: 'doroga', x: -11.4, z: 10.6, yaw: 0.78, role: 'miroslav', scale: 1.06 },
    { id: 'wanderer', x: -2.4, z: 10.9, yaw: 0.35, role: 'miroslav', scale: 0.98 },
    { id: 'well_children', x: 6.4, z: 9.8, yaw: -0.95, role: 'zoryana', scale: 0.68 },
    { id: 'fox_law', x: 15.2, z: 23.2, yaw: -2.1, role: 'zoryana', scale: 0.94 },
    { id: 'yaga', x: 71.2, z: -80.8, yaw: -0.78, role: 'zoryana', scale: 1.04 },
  ];

  const namedVisuals: Array<{ spec: (typeof namedSpecs)[number]; visual: SimpleVisualActor }> = [];
  const buildNamedNpc = (idx: number) => {
    const spec = namedSpecs[idx];
    if (!spec) return;
    const v = createSlavicNpcVisual(
      textures.contactShadow,
      spec.role,
      textures,
      isSoftwareGl,
      spec.id as 'doroga' | 'wanderer' | 'well_children' | 'fox_law' | 'yaga',
    );
    v.root.position.set(spec.x, groundHeightAt(spec.x, spec.z), spec.z);
    v.root.rotation.y = spec.yaw;
    if (spec.scale) v.root.scale.setScalar(spec.scale);
    group.add(v.root);
    namedVisuals.push({ spec, visual: v });
  };

  const scarfMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({ color: 0x7b2520, roughness: 0.88 }),
      { colorHex: 0xc96352, strength: 0.2, power: 2.9 },
    ),
  );

  const buildPropsAndEchoes = () => {
    // Living Kolobok-Ded (Pasture sphere with textured golden crust, scoring bands, cheeks, bushy brows, scarf & orbiting crumbs)
    const kolobokRoot = new THREE.Group();
    const kolobokPos = { x: 44.5, z: 45.8 };
    kolobokRoot.position.set(kolobokPos.x, groundHeightAt(kolobokPos.x, kolobokPos.z) + 0.56, kolobokPos.z);
  const loafMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0xd89a4e,
        map: textures.thatchAlbedo,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.72,
        metalness: 0.04,
      }),
      { colorHex: 0xffb454, strength: 0.3, power: 2.6 },
    ),
  );
  const crustScoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa46224,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6c968,
      emissive: 0xe68b24,
      emissiveIntensity: 1.4,
    }),
  );
  const cheekMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc95a4b, roughness: 0.72 }),
  );
  const strawBrowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6cf9a, roughness: 0.88 }),
  );
  const kolobokBody = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.55, 20, 14)), loafMat);
  kolobokBody.castShadow = !isSoftwareGl;
  // Crossed wheat bake-scoring bands + baked crust nodules rotating with the loaf
  const scoreRingA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.54, 0.022, 5, 22)), crustScoreMat);
  const scoreRingB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.54, 0.022, 5, 22)), crustScoreMat);
  scoreRingB.rotation.y = Math.PI / 2;
  kolobokBody.add(scoreRingA, scoreRingB);
  const crustBlisterGeo = trackGeo(new THREE.DodecahedronGeometry(0.055, 0));
  for (let cb = 0; cb < 5; cb++) {
    const phi = 0.6 + cb * 1.15;
    const theta = cb * 1.4;
    const blister = new THREE.Mesh(crustBlisterGeo, crustScoreMat);
    blister.position.set(
      Math.sin(phi) * Math.cos(theta) * 0.53,
      Math.cos(phi) * 0.53,
      Math.sin(phi) * Math.sin(theta) * 0.53,
    );
    blister.scale.set(1.2, 0.45, 1.0);
    blister.lookAt(0, 0, 0);
    kolobokBody.add(blister);
  }

  const kolobokScarf = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.08, 6, 14)), scarfMat);
  kolobokScarf.rotation.x = Math.PI / 2;
  kolobokScarf.position.y = -0.18;
  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(0.32, -0.22, 0.28);
  const scarfTailA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.26, 0.03)), scarfMat);
  scarfTailA.position.set(0.02, -0.11, 0.03);
  scarfTailA.rotation.z = 0.28;
  const scarfTailB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.21, 0.03)), scarfMat);
  scarfTailB.position.set(0.09, -0.12, -0.05);
  scarfTailB.rotation.z = 0.45;
  scarfTailPivot.add(scarfTailA, scarfTailB);

  const eyeL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 6, 6)), eyeMat);
  eyeL.position.set(-0.18, 0.14, 0.49);
  const eyeR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 6, 6)), eyeMat);
  eyeR.position.set(0.18, 0.14, 0.49);
  const browGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.045, 0.05));
  const browL = new THREE.Mesh(browGeo, strawBrowMat);
  browL.position.set(-0.18, 0.24, 0.48);
  browL.rotation.z = 0.22;
  const browR = new THREE.Mesh(browGeo, strawBrowMat);
  browR.position.set(0.18, 0.24, 0.48);
  browR.rotation.z = -0.22;
  const cheekGeo = trackGeo(new THREE.SphereGeometry(0.068, 6, 5));
  const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
  cheekL.position.set(-0.29, 0.03, 0.45);
  cheekL.scale.set(1.15, 0.7, 0.55);
  const cheekR = new THREE.Mesh(cheekGeo, cheekMat);
  cheekR.position.set(0.29, 0.03, 0.45);
  cheekR.scale.set(1.15, 0.7, 0.55);
  const grinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, -0.02, 0.51),
    new THREE.Vector3(0, -0.09, 0.55),
    new THREE.Vector3(0.2, -0.02, 0.51),
  ]);
  const kolobokGrin = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(grinCurve, 10, 0.024, 5, false)), scarfMat);

  // Orbiting baked bread crumbs around Kolobok's base
  const crumbPivot = new THREE.Group();
  crumbPivot.position.y = -0.34;
  const crumbGeo = trackGeo(new THREE.TetrahedronGeometry(0.065, 0));
  for (let cr = 0; cr < 4; cr++) {
    const ca = (cr / 4) * Math.PI * 2;
    const crumb = new THREE.Mesh(crumbGeo, crustScoreMat);
    crumb.position.set(Math.cos(ca) * 0.74, (cr & 1) * 0.14, Math.sin(ca) * 0.74);
    crumb.rotation.set(cr * 0.7, cr * 1.1, 0.4);
    crumbPivot.add(crumb);
  }

  kolobokRoot.add(
    kolobokBody,
    kolobokScarf,
    scarfTailPivot,
    eyeL,
    eyeR,
    browL,
    browR,
    cheekL,
    cheekR,
    kolobokGrin,
    crumbPivot,
  );
  group.add(kolobokRoot);

  // Act II: Zoryana's Vasilisa Doll (-6.3, 0.9) whose head rotates toward Yaga's forest (74, -84) at night
  const dollRoot = new THREE.Group();
  dollRoot.position.set(-6.3, groundHeightAt(-6.3, 0.9), 0.9);
  const dollMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb99d7c, roughness: 0.85 }));
  const dollDressMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6f2320, roughness: 0.9 }));
  const dollTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6dac2, roughness: 0.86 }));
  const dollBody = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.34, 8)), dollDressMat);
  dollBody.position.y = 0.17;
  const dollApron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.22, 0.04)), dollTrimMat);
  dollApron.position.set(0, 0.15, 0.095);
  dollApron.rotation.x = -0.18;
  const dollSash = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.085, 0.016, 5, 10)), scarfMat);
  dollSash.rotation.x = Math.PI / 2;
  dollSash.position.y = 0.25;
  const dollHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 8, 6)), dollMat);
  dollHead.position.y = 0.4;
  const dollKerchief = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.098, 0.11, 7)), dollDressMat);
  dollKerchief.position.set(0, 0.045, -0.01);
  const dollBraid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.014, 0.18, 5)), strawBrowMat);
  dollBraid.position.set(0.04, -0.06, -0.06);
  dollBraid.rotation.z = -0.2;
  const dollNose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.026, 0.065)), eyeMat);
  dollNose.position.set(0, -0.01, 0.08);
  const dollEyeGeo = trackGeo(new THREE.SphereGeometry(0.014, 5, 4));
  const dEyeL = new THREE.Mesh(dollEyeGeo, eyeMat);
  dEyeL.position.set(-0.032, 0.015, 0.074);
  const dEyeR = new THREE.Mesh(dollEyeGeo, eyeMat);
  dEyeR.position.set(0.032, 0.015, 0.074);
  dollHead.add(dollKerchief, dollBraid, dollNose, dEyeL, dEyeR);
  dollRoot.add(dollBody, dollApron, dollSash, dollHead);
  group.add(dollRoot);

  // Act II: Dobrynya Threshold Cairn at pine border (38, -28)
  // Sculpted granite cairn boulders + InstancedMesh pebbles + Lathe ashwood spear with bevelled steel head + fluttering sealed pennant
  const dobrynyaRoot = new THREE.Group();
  dobrynyaRoot.position.set(38.0, groundHeightAt(38.0, -28.0), -28.0);
  const dobrynyaGraniteMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x9aa39d,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.84,
        metalness: 0.08,
      }),
      { colorHex: 0xb7c5bc, strength: 0.24, power: 2.7 },
    ),
  );
  const dobrynyaAshMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6f5136,
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );
  const dobrynyaBronzeMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({ color: 0xb88c42, metalness: 0.82, roughness: 0.34 }),
      { colorHex: 0xf4cf86, strength: 0.28, power: 2.4 },
    ),
  );
  const dobrynyaSteelMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({ color: 0xafb9c2, metalness: 0.88, roughness: 0.26 }),
      { colorHex: 0xdaf0ff, strength: 0.32, power: 2.2 },
    ),
  );
  const dobrynyaMossMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4d34, roughness: 0.94 }),
  );

  // Displaced organic granite boulder geometry (no bare cylinder)
  const makeBoulderGeo = (radius: number, seedOffset: number) => {
    const g = new THREE.IcosahedronGeometry(radius, 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n =
        0.84 +
        0.16 * Math.sin(vx * 4.3 + seedOffset) * Math.cos(vz * 3.9 - seedOffset * 0.7) +
        0.08 * Math.sin(vy * 5.7 + seedOffset * 1.3);
      pos.setXYZ(i, vx * n, vy * (vy < 0 ? 0.56 : 0.72) * n, vz * n);
    }
    g.computeVertexNormals();
    return trackGeo(g);
  };
  const cairnMainGeo = makeBoulderGeo(0.48, 0.4);
  const cairnSideGeo = makeBoulderGeo(0.32, 1.9);
  const cairnCapGeo = makeBoulderGeo(0.28, 3.1);

  const cairnBase = new THREE.Mesh(cairnMainGeo, dobrynyaGraniteMat);
  cairnBase.position.set(0, 0.22, 0);
  cairnBase.scale.set(1.22, 0.92, 1.12);
  cairnBase.castShadow = !isSoftwareGl;
  cairnBase.receiveShadow = !isSoftwareGl;
  dobrynyaRoot.add(cairnBase);

  const cairnStoneSpecs: [number, number, number, number, number][] = [
    [-0.42, 0.16, 0.22, 1.05, 0.4],
    [0.44, 0.15, -0.18, 0.95, 1.2],
    [0.14, 0.17, 0.44, 0.92, 2.3],
    [-0.18, 0.16, -0.44, 0.88, -0.8],
  ];
  for (let cs = 0; cs < cairnStoneSpecs.length; cs++) {
    const [sx, sy, sz, sc, ry] = cairnStoneSpecs[cs];
    const st = new THREE.Mesh(cairnSideGeo, dobrynyaGraniteMat);
    st.position.set(sx, sy, sz);
    st.scale.setScalar(sc);
    st.rotation.y = ry;
    st.castShadow = !isSoftwareGl;
    dobrynyaRoot.add(st);
  }
  const cairnCap = new THREE.Mesh(cairnCapGeo, dobrynyaGraniteMat);
  cairnCap.position.set(-0.04, 0.52, 0.03);
  cairnCap.scale.set(1.15, 0.72, 1.08);
  dobrynyaRoot.add(cairnCap);

  // Creeping moss vine tendril wrapping cairn stones + InstancedMesh perimeter pebbles
  const mossCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 0.12, 0.24),
    new THREE.Vector3(-0.24, 0.36, 0.36),
    new THREE.Vector3(0.18, 0.44, 0.26),
    new THREE.Vector3(0.45, 0.2, -0.06),
  ]);
  const mossTendril = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(mossCurve, 12, 0.042, 5, false)), dobrynyaMossMat);
  dobrynyaRoot.add(mossTendril);

  const pebbleGeo = makeBoulderGeo(0.085, 4.7);
  const cairnPebbles = trackInst(new THREE.InstancedMesh(pebbleGeo, dobrynyaGraniteMat, 10));
  const pebbleDummy = new THREE.Object3D();
  for (let p = 0; p < 10; p++) {
    const pa = (p / 10) * Math.PI * 2 + (p % 2) * 0.22;
    const pr = 0.74 + (p % 3) * 0.14;
    pebbleDummy.position.set(Math.cos(pa) * pr, 0.04, Math.sin(pa) * pr);
    pebbleDummy.rotation.set((p % 3) * 0.4, pa, 0.2);
    pebbleDummy.scale.set(0.9 + (p % 2) * 0.35, 0.65, 1.05);
    pebbleDummy.updateMatrix();
    cairnPebbles.setMatrixAt(p, pebbleDummy.matrix);
  }
  cairnPebbles.instanceMatrix.needsUpdate = true;
  dobrynyaRoot.add(cairnPebbles);

  // Turned Lathe ashwood border spear + bronze socket collar + bevelled ExtrudeGeometry spearhead
  const spearGroup = new THREE.Group();
  spearGroup.position.set(0.02, 0.36, 0);
  spearGroup.rotation.z = 0.095;
  const spearProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.024, 0.0),
    new THREE.Vector2(0.042, 0.14),
    new THREE.Vector2(0.036, 0.85),
    new THREE.Vector2(0.048, 1.15),
    new THREE.Vector2(0.034, 1.48),
    new THREE.Vector2(0.042, 1.85),
    new THREE.Vector2(0.052, 1.94),
    new THREE.Vector2(0.028, 2.02),
  ];
  const spearPost = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(spearProfile, 10)), dobrynyaAshMat);
  spearPost.castShadow = !isSoftwareGl;
  spearGroup.add(spearPost);

  const socketCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.052, 0.015, 6, 12)), dobrynyaBronzeMat);
  socketCollar.rotation.x = Math.PI / 2;
  socketCollar.position.y = 1.94;
  spearGroup.add(socketCollar);

  const spearBladeShape = new THREE.Shape();
  spearBladeShape.moveTo(0, 0);
  spearBladeShape.quadraticCurveTo(0.075, 0.12, 0.055, 0.28);
  spearBladeShape.quadraticCurveTo(0.022, 0.42, 0, 0.52);
  spearBladeShape.quadraticCurveTo(-0.022, 0.42, -0.055, 0.28);
  spearBladeShape.quadraticCurveTo(-0.075, 0.12, 0, 0);
  const spearBladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(spearBladeShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  spearBladeGeo.translate(0, 0, -0.007);
  const spearHead = new THREE.Mesh(spearBladeGeo, dobrynyaSteelMat);
  spearHead.position.y = 1.98;
  spearGroup.add(spearHead);

  // Braided hemp cord coil around grip
  const cordPts: THREE.Vector3[] = [];
  for (let c = 0; c <= 16; c++) {
    const t = c / 16;
    const ang = t * Math.PI * 6;
    cordPts.push(new THREE.Vector3(Math.cos(ang) * 0.048, 1.5 + t * 0.14, Math.sin(ang) * 0.048));
  }
  const hempCoil = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 24, 0.011, 5, false)),
    strawBrowMat,
  );
  spearGroup.add(hempCoil);

  // Swallowtail crimson wax-sealed pennant with flutter pivot
  const dobrynyaBannerPivot = new THREE.Group();
  dobrynyaBannerPivot.position.set(0.04, 1.82, 0);
  const pennantShape = new THREE.Shape();
  pennantShape.moveTo(0, 0.07);
  pennantShape.quadraticCurveTo(0.24, 0.09, 0.48, 0.02);
  pennantShape.lineTo(0.38, -0.04);
  pennantShape.lineTo(0.49, -0.11);
  pennantShape.quadraticCurveTo(0.22, -0.1, 0, -0.08);
  pennantShape.closePath();
  const pennantGeo = trackGeo(
    new THREE.ExtrudeGeometry(pennantShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 1,
    }),
  );
  pennantGeo.translate(0, 0, -0.007);
  const warnSeal = new THREE.Mesh(pennantGeo, scarfMat);
  const waxMedallion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.028, 10)), eyeMat);
  waxMedallion.rotation.x = Math.PI / 2;
  waxMedallion.position.set(0.06, -0.005, 0.014);
  dobrynyaBannerPivot.add(warnSeal, waxMedallion);
  spearGroup.add(dobrynyaBannerPivot);
  dobrynyaRoot.add(spearGroup);
  group.add(dobrynyaRoot);

  // Act II: Flying Featherbeds (перины) circling dusk/night sky around outskirts & pine border
  const featherBedMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0xe9e4d7,
        roughness: 0.92,
        emissive: 0x6b7e88,
        emissiveIntensity: 0.18,
      }),
      { colorHex: 0xbfd8e6, strength: 0.24, power: 2.8 },
    ),
  );
  const featherBeds: { root: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; phase: number; radius: number }[] = [];
  const tasselGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.26, 5));
  for (let fb = 0; fb < 3; fb++) {
    const fbGroup = new THREE.Group();
    const quiltCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.26, 2.0)), featherBedMat);
    const quiltBolster = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 1.32, 8)), featherBedMat);
    quiltBolster.rotation.z = Math.PI / 2;
    quiltBolster.position.set(0, 0.18, 0.72);
    const wingGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.08, 1.55));
    const wL = new THREE.Mesh(wingGeo, featherBedMat);
    wL.position.set(-1.05, 0.04, 0);
    const wR = new THREE.Mesh(wingGeo, featherBedMat);
    wR.position.set(1.05, 0.04, 0);
    const ribbon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.46, 0.28, 0.14)), scarfMat);
    const ribbonLong = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.28, 2.04)), scarfMat);
    fbGroup.add(quiltCore, quiltBolster, wL, wR, ribbon, ribbonLong);
    for (const sx of [-0.66, 0.66]) {
      for (const sz of [-0.95, 0.95]) {
        const tassel = new THREE.Mesh(tasselGeo, scarfMat);
        tassel.position.set(sx, -0.2, sz);
        tassel.rotation.x = Math.PI;
        fbGroup.add(tassel);
      }
    }
    fbGroup.visible = false;
    group.add(fbGroup);
    featherBeds.push({ root: fbGroup, wingL: wL, wingR: wR, phase: fb * 2.1, radius: 24 + fb * 9 });
  }

  // Matured Echo 3D Manifestations (toggled cleanly by echoQueue maturation)
  const echoGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9cf4d1,
      emissive: 0x3bd49d,
      emissiveIntensity: 1.4,
      roughness: 0.35,
    }),
  );
  const echoSaltMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({ color: 0xd9e6df, roughness: 0.62, metalness: 0.08 }),
      { colorHex: 0x9cf4d1, strength: 0.32, power: 2.5 },
    ),
  );
  const echoHearthClayMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x826554,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        roughness: 0.78,
        metalness: 0.12,
      }),
      { colorHex: 0xf4a95a, strength: 0.34, power: 2.4 },
    ),
  );

  // Living Road Sign 1A: Kolobok Vygon Braided Salt-Straw Ward + 6 Carved Boundary Stakes
  const echoKolobokWard = new THREE.Group();
  echoKolobokWard.position.y = -0.38;
  const braidPts: THREE.Vector3[] = [];
  for (let bi = 0; bi < 18; bi++) {
    const ba = (bi / 18) * Math.PI * 2;
    const wr = 0.88 + Math.sin(bi * 3) * 0.035;
    braidPts.push(new THREE.Vector3(Math.cos(ba) * wr, Math.cos(bi * 3) * 0.022, Math.sin(ba) * wr));
  }
  const braidRing = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(braidPts, true), 48, 0.036, 6, true)),
    strawBrowMat,
  );
  const wardRuneRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.84, 0.018, 6, 28)), echoGlowMat);
  wardRuneRing.rotation.x = Math.PI / 2;
  wardRuneRing.position.y = 0.03;
  echoKolobokWard.add(braidRing, wardRuneRing);

  const stakeProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.012, 0.0),
    new THREE.Vector2(0.034, 0.12),
    new THREE.Vector2(0.03, 0.34),
    new THREE.Vector2(0.044, 0.4),
    new THREE.Vector2(0.022, 0.48),
    new THREE.Vector2(0.0, 0.54),
  ];
  const stakeGeo = trackGeo(new THREE.LatheGeometry(stakeProfile, 7));
  const saltTipGeo = trackGeo(new THREE.OctahedronGeometry(0.042, 0));
  for (let sk = 0; sk < 6; sk++) {
    const sa = (sk / 6) * Math.PI * 2;
    const stakePivot = new THREE.Group();
    stakePivot.position.set(Math.cos(sa) * 0.88, -0.02, Math.sin(sa) * 0.88);
    stakePivot.rotation.y = -sa;
    stakePivot.rotation.z = -0.22;
    const stakeMesh = new THREE.Mesh(stakeGeo, dobrynyaAshMat);
    const crystalTip = new THREE.Mesh(saltTipGeo, echoSaltMat);
    crystalTip.position.y = 0.52;
    stakePivot.add(stakeMesh, crystalTip);
    echoKolobokWard.add(stakePivot);
  }
  echoKolobokWard.visible = false;
  kolobokRoot.add(echoKolobokWard);

  // Chronicle Beacon 1: Fox-Law's Toll Post & Articulated Balance Scales (beside Fox-Law at bridge approach)
  const echoFoxSealPos = { x: 16.35, z: 22.45 };
  const echoFoxSeal = new THREE.Group();
  echoFoxSeal.position.set(
    echoFoxSealPos.x,
    groundHeightAt(echoFoxSealPos.x, echoFoxSealPos.z),
    echoFoxSealPos.z,
  );
  echoFoxSeal.rotation.y = -0.58;

  const foxStoneBase = new THREE.Mesh(makeBoulderGeo(0.28, 7.1), dobrynyaGraniteMat);
  foxStoneBase.position.y = 0.12;
  foxStoneBase.scale.set(1.18, 0.72, 1.12);
  foxStoneBase.castShadow = !isSoftwareGl;
  echoFoxSeal.add(foxStoneBase);

  const foxPostProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.082, 0.16),
    new THREE.Vector2(0.056, 0.24),
    new THREE.Vector2(0.05, 1.05),
    new THREE.Vector2(0.068, 1.12),
    new THREE.Vector2(0.048, 1.22),
    new THREE.Vector2(0.046, 1.78),
    new THREE.Vector2(0.072, 1.88),
    new THREE.Vector2(0.042, 1.98),
    new THREE.Vector2(0.0, 2.08),
  ];
  const foxPost = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(foxPostProfile, 10)), dobrynyaAshMat);
  foxPost.position.y = 0.14;
  foxPost.castShadow = !isSoftwareGl;
  echoFoxSeal.add(foxPost);

  const foxCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.062, 0.015, 6, 12)), dobrynyaBronzeMat);
  foxCollar.rotation.x = Math.PI / 2;
  foxCollar.position.y = 1.78;
  echoFoxSeal.add(foxCollar);

  // Bevelled toll decree plaque affixed to post
  const decreeShape = new THREE.Shape();
  decreeShape.moveTo(-0.14, -0.18);
  decreeShape.lineTo(0.14, -0.18);
  decreeShape.lineTo(0.16, 0.14);
  decreeShape.quadraticCurveTo(0, 0.23, -0.16, 0.14);
  decreeShape.closePath();
  const decreeGeo = trackGeo(
    new THREE.ExtrudeGeometry(decreeShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 2,
    }),
  );
  decreeGeo.translate(0, 0, -0.011);
  const decreePlaque = new THREE.Mesh(decreeGeo, dobrynyaAshMat);
  decreePlaque.position.set(0, 1.36, 0.068);
  const decreeSeal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.042, 0)), scarfMat);
  decreeSeal.position.set(0.05, 1.26, 0.09);
  const decreeRibbon = new THREE.Mesh(
    trackGeo(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.05, 1.26, 0.09),
          new THREE.Vector3(0.07, 1.15, 0.105),
          new THREE.Vector3(0.04, 1.03, 0.095),
        ]),
        8,
        0.012,
        5,
        false,
      ),
    ),
    scarfMat,
  );
  echoFoxSeal.add(decreePlaque, decreeSeal, decreeRibbon);

  // Forged iron/bronze arm extending toward path
  const foxArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.66, 0),
    new THREE.Vector3(0.16, 1.84, 0.12),
    new THREE.Vector3(0.34, 1.88, 0.24),
    new THREE.Vector3(0.42, 1.79, 0.3),
  ]);
  const foxArm = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(foxArmCurve, 14, 0.02, 6, false)), dobrynyaSteelMat);
  echoFoxSeal.add(foxArm);

  // Articulated balance-scale pivot hanging from the forged arm
  const echoFoxBeamPivot = new THREE.Group();
  echoFoxBeamPivot.position.set(0.42, 1.74, 0.3);
  const beamYoke = new THREE.Mesh(
    trackGeo(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.34, -0.04, 0),
          new THREE.Vector3(-0.14, 0.02, 0),
          new THREE.Vector3(0, 0.04, 0),
          new THREE.Vector3(0.14, 0.02, 0),
          new THREE.Vector3(0.34, -0.04, 0),
        ]),
        16,
        0.016,
        6,
        false,
      ),
    ),
    dobrynyaBronzeMat,
  );
  echoFoxBeamPivot.add(beamYoke);

  const panProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.03),
    new THREE.Vector2(0.075, -0.022),
    new THREE.Vector2(0.125, 0.015),
    new THREE.Vector2(0.115, 0.025),
    new THREE.Vector2(0.065, -0.008),
    new THREE.Vector2(0.0, -0.014),
  ];
  const panGeo = trackGeo(new THREE.LatheGeometry(panProfile, 12));
  const chainGeo = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.03, -0.14, 0.02),
        new THREE.Vector3(0, -0.28, 0),
      ]),
      8,
      0.006,
      4,
      false,
    ),
  );
  for (let side = -1; side <= 1; side += 2) {
    const panChain = new THREE.Mesh(chainGeo, dobrynyaSteelMat);
    panChain.position.set(side * 0.34, -0.04, 0);
    const panBowl = new THREE.Mesh(panGeo, dobrynyaBronzeMat);
    panBowl.position.set(side * 0.34, -0.32, 0);
    echoFoxBeamPivot.add(panChain, panBowl);
  }
  const tollAmberSeal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.058, 1)), eyeMat);
  tollAmberSeal.position.set(-0.34, -0.29, 0);
  const tollWeight = new THREE.Mesh(
    trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0),
          new THREE.Vector2(0.044, 0.01),
          new THREE.Vector2(0.036, 0.065),
          new THREE.Vector2(0.048, 0.08),
          new THREE.Vector2(0.0, 0.095),
        ],
        8,
      ),
    ),
    scarfMat,
  );
  tollWeight.position.set(0.34, -0.33, 0);
  echoFoxBeamPivot.add(tollAmberSeal, tollWeight);
  echoFoxSeal.add(echoFoxBeamPivot);
  echoFoxSeal.visible = false;
  group.add(echoFoxSeal);

  // Living Road Sign 1B: Yaga's Warm Hearth Ward — Lathe Clay/Iron Brazier + Birch Tripod + Ember Core + Floating Rune Sparks
  const echoCampBlessing = new THREE.Group();
  echoCampBlessing.position.set(3.1, groundHeightAt(3.1, -1.2), -1.2);
  const brazierProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.16, 0.08),
    new THREE.Vector2(0.13, 0.16),
    new THREE.Vector2(0.29, 0.27),
    new THREE.Vector2(0.35, 0.42),
    new THREE.Vector2(0.31, 0.44),
    new THREE.Vector2(0.22, 0.34),
    new THREE.Vector2(0.0, 0.3),
  ];
  const brazierBowl = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(brazierProfile, 14)), echoHearthClayMat);
  brazierBowl.castShadow = !isSoftwareGl;
  const brazierRimBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.345, 0.018, 6, 16)), dobrynyaBronzeMat);
  brazierRimBand.rotation.x = Math.PI / 2;
  brazierRimBand.position.y = 0.41;
  echoCampBlessing.add(brazierBowl, brazierRimBand);

  for (let tr = 0; tr < 3; tr++) {
    const ta = (tr / 3) * Math.PI * 2 + 0.4;
    const staveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ta) * 0.48, 0.0, Math.sin(ta) * 0.48),
      new THREE.Vector3(Math.cos(ta) * 0.36, 0.42, Math.sin(ta) * 0.36),
      new THREE.Vector3(Math.cos(ta) * 0.05, 0.94, Math.sin(ta) * 0.05),
    ]);
    const stave = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(staveCurve, 10, 0.024, 5, false)), dobrynyaAshMat);
    echoCampBlessing.add(stave);
  }
  const tripodCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.068, 0.016, 5, 10)), dobrynyaBronzeMat);
  tripodCollar.rotation.x = Math.PI / 2;
  tripodCollar.position.y = 0.86;
  const emberBedGeo = makeBoulderGeo(0.2, 6.2);
  const emberBed = new THREE.Mesh(emberBedGeo, echoGlowMat);
  emberBed.position.y = 0.35;
  emberBed.scale.set(1.1, 0.55, 1.1);
  const echoCampSparksPivot = new THREE.Group();
  echoCampSparksPivot.position.y = 0.58;
  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.038, 0));
  for (let sp = 0; sp < 4; sp++) {
    const sa = (sp / 4) * Math.PI * 2;
    const spMesh = new THREE.Mesh(sparkGeo, eyeMat);
    spMesh.position.set(Math.cos(sa) * 0.22, (sp & 1) * 0.09, Math.sin(sa) * 0.22);
    echoCampSparksPivot.add(spMesh);
  }
  echoCampBlessing.add(tripodCollar, emberBed, echoCampSparksPivot);
  echoCampBlessing.visible = false;
  group.add(echoCampBlessing);

  // Chronicle Beacon 2: Malaja's Threshold Lantern (beside Baba Yaga's clearing edge)
  const echoMalajaPos = { x: 70.4, z: -81.9 };
  const echoMalajaLantern = new THREE.Group();
  echoMalajaLantern.position.set(
    echoMalajaPos.x,
    groundHeightAt(echoMalajaPos.x, echoMalajaPos.z),
    echoMalajaPos.z,
  );
  echoMalajaLantern.rotation.y = 0.62;

  const malajaBaseStone = new THREE.Mesh(makeBoulderGeo(0.27, 8.4), dobrynyaGraniteMat);
  malajaBaseStone.position.y = 0.11;
  malajaBaseStone.scale.set(1.16, 0.68, 1.08);
  malajaBaseStone.castShadow = !isSoftwareGl;
  echoMalajaLantern.add(malajaBaseStone);

  const malajaStaffCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.12, 0),
    new THREE.Vector3(-0.04, 0.72, 0.02),
    new THREE.Vector3(0.05, 1.38, -0.02),
    new THREE.Vector3(0.02, 1.98, 0.04),
    new THREE.Vector3(0.18, 2.22, 0.18),
    new THREE.Vector3(0.36, 2.15, 0.28),
  ]);
  const malajaStaff = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(malajaStaffCurve, 22, 0.042, 7, false)),
    dobrynyaAshMat,
  );
  malajaStaff.castShadow = !isSoftwareGl;
  echoMalajaLantern.add(malajaStaff);

  const malajaHookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, 1.88, 0.03),
    new THREE.Vector3(0.24, 2.24, 0.2),
    new THREE.Vector3(0.42, 2.14, 0.34),
    new THREE.Vector3(0.44, 1.98, 0.36),
  ]);
  const malajaHook = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(malajaHookCurve, 14, 0.017, 5, false)),
    dobrynyaSteelMat,
  );
  const malajaHookEye = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.036, 0.01, 5, 10)), dobrynyaBronzeMat);
  malajaHookEye.position.set(0.44, 1.96, 0.36);
  echoMalajaLantern.add(malajaHook, malajaHookEye);

  // Suspended lantern pivot with bronze hood, forged ribs, glowing ember core & carved feather charm
  const echoMalajaLanternPivot = new THREE.Group();
  echoMalajaLanternPivot.position.set(0.44, 1.96, 0.36);
  const lanternLink = new THREE.Mesh(
    trackGeo(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.01, -0.08, 0),
          new THREE.Vector3(0, -0.16, 0),
        ]),
        6,
        0.008,
        4,
        false,
      ),
    ),
    dobrynyaSteelMat,
  );
  const lanternHoodProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.14),
    new THREE.Vector2(0.04, -0.17),
    new THREE.Vector2(0.15, -0.23),
    new THREE.Vector2(0.19, -0.25),
    new THREE.Vector2(0.13, -0.25),
    new THREE.Vector2(0.0, -0.23),
  ];
  const lanternHood = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(lanternHoodProfile, 10)), dobrynyaBronzeMat);
  const lanternBaseProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.13, -0.49),
    new THREE.Vector2(0.15, -0.52),
    new THREE.Vector2(0.08, -0.57),
    new THREE.Vector2(0.0, -0.59),
  ];
  const lanternBaseCup = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(lanternBaseProfile, 10)), dobrynyaBronzeMat);

  const lanternFlameProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.49),
    new THREE.Vector2(0.072, -0.44),
    new THREE.Vector2(0.082, -0.37),
    new THREE.Vector2(0.052, -0.3),
    new THREE.Vector2(0.0, -0.26),
  ];
  const lanternFlame = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(lanternFlameProfile, 10)), eyeMat);
  const lanternSoulCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.044, 0)), echoGlowMat);
  lanternSoulCore.position.y = -0.38;

  const cageStrutGeo = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.13, -0.24, 0),
        new THREE.Vector3(0.155, -0.37, 0),
        new THREE.Vector3(0.125, -0.5, 0),
      ]),
      8,
      0.01,
      4,
      false,
    ),
  );
  for (let cs = 0; cs < 4; cs++) {
    const rib = new THREE.Mesh(cageStrutGeo, dobrynyaSteelMat);
    rib.rotation.y = (cs / 4) * Math.PI * 2;
    echoMalajaLanternPivot.add(rib);
  }

  // Carved feather charm hanging under the lantern
  const featherShape = new THREE.Shape();
  featherShape.moveTo(0, 0);
  featherShape.quadraticCurveTo(0.042, -0.07, 0.025, -0.18);
  featherShape.lineTo(0, -0.22);
  featherShape.lineTo(-0.022, -0.17);
  featherShape.quadraticCurveTo(-0.04, -0.06, 0, 0);
  const featherGeo = trackGeo(
    new THREE.ExtrudeGeometry(featherShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 1,
    }),
  );
  featherGeo.translate(0, 0, -0.004);
  const featherCharm = new THREE.Mesh(featherGeo, scarfMat);
  featherCharm.position.y = -0.59;
  featherCharm.rotation.z = 0.08;

  echoMalajaLanternPivot.add(lanternLink, lanternHood, lanternBaseCup, lanternFlame, lanternSoulCore, featherCharm);
  echoMalajaLantern.add(echoMalajaLanternPivot);
  echoMalajaLantern.visible = false;
  group.add(echoMalajaLantern);

  // Chronicle Procession 3: Barrow Dawn Memorial Shrines (3 Slavic golubets shrines + instanced wax candles)
  const echoProcessionGroup = new THREE.Group();
  const procCoords: readonly [number, number][] = [
    [-36, -46],
    [-60, -78],
    [-81, -103],
  ];
  const procPlinthGeo = makeBoulderGeo(0.32, 13.4);
  const procPostProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.082, 0.14),
    new THREE.Vector2(0.056, 0.24),
    new THREE.Vector2(0.05, 0.92),
    new THREE.Vector2(0.068, 1.0),
    new THREE.Vector2(0.052, 1.1),
    new THREE.Vector2(0.054, 1.62),
    new THREE.Vector2(0.074, 1.72),
    new THREE.Vector2(0.0, 1.84),
  ];
  const procPostGeo = trackGeo(new THREE.LatheGeometry(procPostProfile, 10));

  const procGableShape = new THREE.Shape();
  procGableShape.moveTo(-0.34, 0.0);
  procGableShape.lineTo(-0.02, 0.24);
  procGableShape.lineTo(0.02, 0.24);
  procGableShape.lineTo(0.34, 0.0);
  procGableShape.lineTo(0.28, -0.05);
  procGableShape.lineTo(0.0, 0.15);
  procGableShape.lineTo(-0.28, -0.05);
  procGableShape.closePath();
  const procGableGeo = trackGeo(
    new THREE.ExtrudeGeometry(procGableShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    }),
  );
  procGableGeo.translate(0, 0, -0.17);

  const procCrestGeo = trackGeo(new THREE.TorusGeometry(0.055, 0.014, 6, 12));
  const procArmGeo = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.44, 0),
        new THREE.Vector3(0, 1.62, 0.18),
        new THREE.Vector3(0, 1.64, 0.34),
        new THREE.Vector3(0, 1.54, 0.38),
      ]),
      14,
      0.017,
      6,
      false,
    ),
  );
  const procHangLinkGeo = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.07, 0.006),
        new THREE.Vector3(0, -0.14, 0),
      ]),
      6,
      0.008,
      4,
      false,
    ),
  );
  const procHoodGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.12),
        new THREE.Vector2(0.036, -0.15),
        new THREE.Vector2(0.14, -0.21),
        new THREE.Vector2(0.17, -0.23),
        new THREE.Vector2(0.11, -0.23),
        new THREE.Vector2(0.0, -0.21),
      ],
      10,
    ),
  );
  const procSaucerGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.11, -0.44),
        new THREE.Vector2(0.135, -0.47),
        new THREE.Vector2(0.065, -0.51),
        new THREE.Vector2(0.0, -0.525),
      ],
      10,
    ),
  );
  const procFlameGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.44),
        new THREE.Vector2(0.056, -0.39),
        new THREE.Vector2(0.064, -0.32),
        new THREE.Vector2(0.038, -0.25),
        new THREE.Vector2(0.0, -0.22),
      ],
      10,
    ),
  );
  const procCageGeo = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.11, -0.22, 0),
        new THREE.Vector3(0.13, -0.33, 0),
        new THREE.Vector3(0.105, -0.45, 0),
      ]),
      8,
      0.009,
      4,
      false,
    ),
  );

  const echoProcessionShrines: {
    root: THREE.Group;
    x: number;
    z: number;
    lanternPivot: THREE.Group;
    phase: number;
  }[] = [];

  const candleMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({ color: 0xe6d7b0, roughness: 0.72, metalness: 0.04 }),
      { colorHex: 0xffe4a8, strength: 0.28, power: 2.2 },
    ),
  );
  const candleBodyGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.034, 0.0),
        new THREE.Vector2(0.03, 0.14),
        new THREE.Vector2(0.035, 0.16),
        new THREE.Vector2(0.024, 0.18),
        new THREE.Vector2(0.0, 0.19),
      ],
      8,
    ),
  );
  const candleWickGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
  const candlesPerShrine = 5;
  const totalCandles = procCoords.length * candlesPerShrine;
  const procCandleInst = trackInst(new THREE.InstancedMesh(candleBodyGeo, candleMat, totalCandles));
  const procCandleFlameInst = trackInst(new THREE.InstancedMesh(candleWickGeo, echoGlowMat, totalCandles));
  const procDummy = new THREE.Object3D();

  for (let pi = 0; pi < procCoords.length; pi++) {
    const [px, pz] = procCoords[pi];
    const py = groundHeightAt(px, pz);
    const shrineRoot = new THREE.Group();
    shrineRoot.position.set(px, py, pz);
    // Face shrine hood & lantern toward barrow causeway (-88, -112)
    const dirToBarrowYaw = Math.atan2(-88 - px, -112 - pz) + 0.45;
    shrineRoot.rotation.y = dirToBarrowYaw;

    const plinth = new THREE.Mesh(procPlinthGeo, dobrynyaGraniteMat);
    plinth.position.y = 0.11;
    plinth.scale.set(1.24, 0.68, 1.18);
    plinth.castShadow = !isSoftwareGl;

    const post = new THREE.Mesh(procPostGeo, dobrynyaAshMat);
    post.position.y = 0.12;
    post.castShadow = !isSoftwareGl;

    const collar = new THREE.Mesh(procCrestGeo, dobrynyaBronzeMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.62;

    const gable = new THREE.Mesh(procGableGeo, dobrynyaAshMat);
    gable.position.set(0, 1.82, 0.08);
    gable.castShadow = !isSoftwareGl;

    const crest = new THREE.Mesh(procCrestGeo, dobrynyaBronzeMat);
    crest.position.set(0, 2.1, 0.08);

    const arm = new THREE.Mesh(procArmGeo, dobrynyaSteelMat);

    const lanternPivot = new THREE.Group();
    lanternPivot.position.set(0, 1.54, 0.38);
    const link = new THREE.Mesh(procHangLinkGeo, dobrynyaSteelMat);
    const hood = new THREE.Mesh(procHoodGeo, dobrynyaBronzeMat);
    const saucer = new THREE.Mesh(procSaucerGeo, dobrynyaBronzeMat);
    const flame = new THREE.Mesh(procFlameGeo, echoGlowMat);
    lanternPivot.add(link, hood, saucer, flame);
    for (let rc = 0; rc < 4; rc++) {
      const rib = new THREE.Mesh(procCageGeo, dobrynyaSteelMat);
      rib.rotation.y = (rc / 4) * Math.PI * 2;
      lanternPivot.add(rib);
    }

    shrineRoot.add(plinth, post, collar, gable, crest, arm, lanternPivot);
    echoProcessionGroup.add(shrineRoot);
    echoProcessionShrines.push({
      root: shrineRoot,
      x: px,
      z: pz,
      lanternPivot,
      phase: pi * 1.9,
    });

    // Scatter 5 instanced memorial wax candles around the base kerb of each shrine
    for (let ci = 0; ci < candlesPerShrine; ci++) {
      const idx = pi * candlesPerShrine + ci;
      const cAng = (ci / candlesPerShrine) * Math.PI * 2 + pi * 0.65;
      const cRad = 0.44 + (ci & 1) * 0.14;
      const cx = px + Math.cos(cAng) * cRad;
      const cz = pz + Math.sin(cAng) * cRad;
      const cy = groundHeightAt(cx, cz);
      const cScale = 0.82 + ((ci * 3 + pi) % 5) * 0.14;

      procDummy.position.set(cx, cy - 0.01, cz);
      procDummy.rotation.set(0, cAng, 0);
      procDummy.scale.set(1, cScale, 1);
      procDummy.updateMatrix();
      procCandleInst.setMatrixAt(idx, procDummy.matrix);

      procDummy.position.set(cx, cy + 0.21 * cScale, cz);
      procDummy.rotation.set(0, cAng, 0);
      procDummy.scale.setScalar(1);
      procDummy.updateMatrix();
      procCandleFlameInst.setMatrixAt(idx, procDummy.matrix);
    }
  }
  procCandleInst.instanceMatrix.needsUpdate = true;
  procCandleFlameInst.instanceMatrix.needsUpdate = true;
  echoProcessionGroup.add(procCandleInst, procCandleFlameInst);
  echoProcessionGroup.visible = false;
  group.add(echoProcessionGroup);

  // Barrow Bottom First Kolobok (appears at Inverted Stove: dark rune-cracked sourdough sovereign)
  const barrowBaseY = groundHeightAt(-85.5, -108.8);
  const barrowRoot = new THREE.Group();
  barrowRoot.position.set(-85.5, barrowBaseY + 0.65, -108.8);
  const darkLoafMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x3b312a,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        emissive: 0x4b93b8,
        emissiveIntensity: 0.42,
        roughness: 0.68,
      }),
      { colorHex: 0x5ec8e8, strength: 0.38, power: 2.5 },
    ),
  );
  const barrowObsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2124,
      roughness: 0.54,
      metalness: 0.25,
    }),
  );
  const barrowSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.68, 20, 14)), darkLoafMat);
  // Jagged obsidian crust spikes & cracked brow ridges around the Sovereign loaf
  const bSpikeGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.28, 5));
  for (let bs = 0; bs < 6; bs++) {
    const ba = (bs / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(bSpikeGeo, barrowObsidianMat);
    spike.position.set(Math.cos(ba) * 0.62, 0.24 + (bs & 1) * 0.16, Math.sin(ba) * 0.62);
    spike.lookAt(Math.cos(ba) * 1.4, 0.6, Math.sin(ba) * 1.4);
    spike.rotateX(Math.PI / 2);
    barrowSphere.add(spike);
  }
  const barrowRuneRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.76, 0.036, 6, 20)), echoGlowMat);
  barrowRuneRing.rotation.x = Math.PI / 2.4;
  const barrowInnerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.9, 0.024, 5, 22)), echoGlowMat);
  barrowInnerRing.rotation.x = -Math.PI / 2.8;
  barrowInnerRing.rotation.z = 0.55;
  const bEyeL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 6, 6)), echoGlowMat);
  bEyeL.position.set(-0.22, 0.16, 0.62);
  const bEyeR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 6, 6)), echoGlowMat);
  bEyeR.position.set(0.22, 0.16, 0.62);
  const bBrowGeo = trackGeo(new THREE.BoxGeometry(0.19, 0.04, 0.06));
  const bBrowL = new THREE.Mesh(bBrowGeo, barrowObsidianMat);
  bBrowL.position.set(-0.22, 0.26, 0.61);
  bBrowL.rotation.z = -0.3;
  const bBrowR = new THREE.Mesh(bBrowGeo, barrowObsidianMat);
  bBrowR.position.set(0.22, 0.26, 0.61);
  bBrowR.rotation.z = 0.3;
  const bScowl = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.026, 5, 10, Math.PI)), echoGlowMat);
  bScowl.position.set(0, -0.08, 0.63);
  bScowl.rotation.z = Math.PI;
    barrowRoot.add(barrowSphere, barrowRuneRing, barrowInnerRing, bEyeL, bEyeR, bBrowL, bBrowR, bScowl);
    group.add(barrowRoot);

    return {
      kolobokRoot,
      kolobokPos,
      kolobokBody,
      scarfTailPivot,
      crumbPivot,
      dollRoot,
      dollHead,
      dobrynyaRoot,
      dobrynyaBannerPivot,
      featherBeds,
      echoKolobokWard,
      echoFoxSeal,
      echoFoxSealPos,
      echoFoxBeamPivot,
      echoCampBlessing,
      echoCampSparksPivot,
      echoMalajaLantern,
      echoMalajaPos,
      echoMalajaLanternPivot,
      echoProcessionGroup,
      echoProcessionShrines,
      barrowBaseY,
      barrowRoot,
      barrowRuneRing,
      barrowInnerRing,
    };
  };

  // =========================================================================
  // 2. Pooled Living Background (Max 12 Animated Rigs: Fauna + Ambient NPCs)
  // =========================================================================
  const deerMat = trackMat(
    applyPbrRimSheen(new THREE.MeshStandardMaterial({ color: 0x6f533b, roughness: 0.85 }), {
      colorHex: 0xc29e74,
      strength: 0.24,
      power: 2.9,
    }),
  );
  const boarMat = trackMat(
    applyPbrRimSheen(new THREE.MeshStandardMaterial({ color: 0x362b24, roughness: 0.9 }), {
      colorHex: 0x8b7e6d,
      strength: 0.22,
      power: 3.0,
    }),
  );
  const hareMat = trackMat(
    applyPbrRimSheen(new THREE.MeshStandardMaterial({ color: 0x877b6a, roughness: 0.86 }), {
      colorHex: 0xc6baa8,
      strength: 0.24,
      power: 2.8,
    }),
  );
  const birdMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x242629, roughness: 0.78 }));
  const tunicMat = trackMat(
    applyPbrRimSheen(new THREE.MeshStandardMaterial({ color: 0x525747, roughness: 0.92 }), {
      colorHex: 0x9aa48e,
      strength: 0.2,
      power: 3.0,
    }),
  );

  const faunaPool: PooledFaunaActor[] = [];
  const spawnCoords: Array<{
    kind: PooledFaunaActor['kind'];
    x: number;
    z: number;
  }> = [
    { kind: 'bird', x: 8, z: 14 },
    { kind: 'hare', x: -8, z: 18 },
    { kind: 'deer', x: 24, z: 18 },
    { kind: 'boar', x: 38, z: -12 },
    { kind: 'bird', x: -24, z: -14 },
    { kind: 'fisherman', x: 5.5, z: -22 },
    { kind: 'woodcutter', x: -34, z: 22 },
    { kind: 'deer', x: 52, z: -38 },
    { kind: 'hare', x: 18, z: 36 },
    { kind: 'bird', x: -46, z: -48 },
    { kind: 'boar', x: 64, z: -64 },
    { kind: 'bird', x: -72, z: -84 },
  ];

  // Reassign up to 3 pool slots onto Nest hosts so Nests visibly feel occupied
  let nestHostSlot = 0;
  for (let i = 0; i < nests.length && nestHostSlot < 3; i++) {
    const n = nests[i];
    if (n.hostType === 'fauna' || n.hostType === 'npc') {
      const targetSlot = spawnCoords[5 + nestHostSlot];
      if (targetSlot) {
        targetSlot.x = n.x + 1.8;
        targetSlot.z = n.z + 1.4;
      }
      nestHostSlot++;
    }
  }

  const ivoryMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.45 }));
  const hoofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.55 }));
  const snoutDiscMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9e7164, roughness: 0.65 }));
  const vestMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.86 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa2a8, roughness: 0.34, metalness: 0.85 }));
  const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f744b, roughness: 0.88 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4d3826, map: textures.woodAlbedo, roughness: 0.85 }));

  const faunaTotal = Math.min(MAX_FAUNA_POOL, spawnCoords.length);
  const buildFaunaRange = (startIdx: number, endIdx: number) => {
    for (let i = startIdx; i < endIdx && i < faunaTotal; i++) {
      const sc = spawnCoords[i];
      const root = new THREE.Group();
      let limbA: THREE.Object3D;
      let limbB: THREE.Object3D;

    if (sc.kind === 'deer') {
      const body = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.22, 0.68, 5, 10)), deerMat);
      body.rotation.x = Math.PI / 2;
      body.position.y = 0.78;
      body.castShadow = !isSoftwareGl;
      const tailScut = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.065, 0.16, 6)), ivoryMat);
      tailScut.position.set(0, 0.86, -0.52);
      tailScut.rotation.x = -0.55;
      const neck = new THREE.Group();
      neck.position.set(0, 0.88, 0.36);
      neck.rotation.x = 0.42;
      const neckMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 0.56, 7)), deerMat);
      neckMesh.position.y = 0.24;
      const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.17, 0.34)), deerMat);
      head.position.set(0, 0.48, 0.1);
      const muzzleTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 6, 5)), hoofMat);
      muzzleTip.position.set(0, 0.46, 0.27);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.15, 5)), deerMat);
        ear.position.set(s * 0.1, 0.56, -0.02);
        ear.rotation.z = -s * 0.75;
        ear.rotation.x = -0.35;
        const antler = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 0.42, 5)), ivoryMat);
        antler.position.set(s * 0.09, 0.66, 0.02);
        antler.rotation.z = -s * 0.36;
        const tine = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.014, 0.2, 4)), ivoryMat);
        tine.position.set(s * 0.16, 0.72, 0.1);
        tine.rotation.x = 0.5;
        neck.add(ear, antler, tine);
      }
      neck.add(neckMesh, head, muzzleTip);
      const legGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.03, 0.68, 6));
      const hoofGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.08, 6));
      const frontPair = new THREE.Group();
      frontPair.position.set(0, 0.68, 0.32);
      const backPair = new THREE.Group();
      backPair.position.set(0, 0.68, -0.32);
      for (const s of [-1, 1]) {
        const legF = new THREE.Mesh(legGeo, deerMat);
        legF.position.set(s * 0.13, -0.34, 0);
        legF.castShadow = !isSoftwareGl;
        const hoofF = new THREE.Mesh(hoofGeo, hoofMat);
        hoofF.position.set(s * 0.13, -0.64, 0);
        const legB = new THREE.Mesh(legGeo, deerMat);
        legB.position.set(s * 0.13, -0.34, 0);
        legB.castShadow = !isSoftwareGl;
        const hoofB = new THREE.Mesh(hoofGeo, hoofMat);
        hoofB.position.set(s * 0.13, -0.64, 0);
        frontPair.add(legF, hoofF);
        backPair.add(legB, hoofB);
      }
      limbA = neck;
      limbB = frontPair;
      root.userData.backLegs = backPair;
      root.add(body, tailScut, neck, frontPair, backPair);
    } else if (sc.kind === 'boar') {
      const body = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.24, 0.56, 5, 8)), boarMat);
      body.rotation.x = Math.PI / 2;
      body.position.y = 0.44;
      body.castShadow = !isSoftwareGl;
      const mane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.14, 0.66)), boarMat);
      mane.position.set(0, 0.68, 0.02);
      const bristleGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.14, 4));
      for (let br = 0; br < 4; br++) {
        const ridge = new THREE.Mesh(bristleGeo, hoofMat);
        ridge.position.set(0, 0.74, 0.24 - br * 0.16);
        ridge.rotation.x = -0.35;
        root.add(ridge);
      }
      const snout = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 0.24, 6)), boarMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0.4, 0.44);
      const snoutDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.03, 7)), snoutDiscMat);
      snoutDisc.rotation.x = Math.PI / 2;
      snoutDisc.position.set(0, 0.4, 0.56);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.05, 0.14, 4)), boarMat);
        ear.position.set(s * 0.14, 0.62, 0.28);
        ear.rotation.z = -s * 0.45;
        const tusk = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.13, 5)), ivoryMat);
        tusk.position.set(s * 0.095, 0.39, 0.49);
        tusk.rotation.z = -s * 0.58;
        tusk.rotation.x = -0.35;
        root.add(ear, tusk);
      }
      const bLegGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.036, 0.38, 6));
      const bHoofGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.042, 0.07, 6));
      const frontPair = new THREE.Group();
      frontPair.position.set(0, 0.36, 0.24);
      const backPair = new THREE.Group();
      backPair.position.set(0, 0.36, -0.24);
      for (const s of [-1, 1]) {
        const lf = new THREE.Mesh(bLegGeo, boarMat);
        lf.position.set(s * 0.16, -0.18, 0);
        const hf = new THREE.Mesh(bHoofGeo, hoofMat);
        hf.position.set(s * 0.16, -0.34, 0);
        const lb = new THREE.Mesh(bLegGeo, boarMat);
        lb.position.set(s * 0.16, -0.18, 0);
        const hb = new THREE.Mesh(bHoofGeo, hoofMat);
        hb.position.set(s * 0.16, -0.34, 0);
        frontPair.add(lf, hf);
        backPair.add(lb, hb);
      }
      limbA = frontPair;
      limbB = backPair;
      root.add(body, mane, snout, snoutDisc, frontPair, backPair);
    } else if (sc.kind === 'hare') {
      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 6)), hareMat);
      body.scale.set(0.85, 0.8, 1.3);
      body.position.y = 0.2;
      const haunchGeo = trackGeo(new THREE.SphereGeometry(0.095, 6, 5));
      for (const s of [-1, 1]) {
        const haunch = new THREE.Mesh(haunchGeo, hareMat);
        haunch.position.set(s * 0.11, 0.14, -0.11);
        haunch.scale.set(0.75, 1.15, 1.25);
        root.add(haunch);
      }
      const hHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 7, 6)), hareMat);
      hHead.position.set(0, 0.29, 0.18);
      const hNose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 5, 4)), snoutDiscMat);
      hNose.position.set(0, 0.29, 0.27);
      const tail = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), ivoryMat);
      tail.position.set(0, 0.2, -0.22);
      const earGroup = new THREE.Group();
      earGroup.position.set(0, 0.34, 0.16);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.22, 0.04)), hareMat);
        ear.position.set(s * 0.04, 0.1, 0);
        ear.rotation.z = -s * 0.16;
        const earTip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.055, 0.042)), hoofMat);
        earTip.position.set(s * 0.055, 0.2, 0);
        earTip.rotation.z = -s * 0.16;
        earGroup.add(ear, earTip);
      }
      limbA = earGroup;
      limbB = body;
      root.add(body, hHead, hNose, tail, earGroup);
    } else if (sc.kind === 'bird') {
      const body = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.08, 0.32, 6)), birdMat);
      body.rotation.x = Math.PI / 2;
      const headCrest = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.025, 0.08, 4)), scarfMat);
      headCrest.position.set(0, 0.075, 0.09);
      headCrest.rotation.x = -0.45;
      const beak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.025, 0.09, 4)), ivoryMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0, 0.2);
      const tailFan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.02, 0.14)), birdMat);
      tailFan.position.set(0, 0.02, -0.2);
      const wingL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.02, 0.14)), birdMat);
      wingL.position.x = -0.18;
      const wingR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.02, 0.14)), birdMat);
      wingR.position.x = 0.18;
      limbA = wingL;
      limbB = wingR;
      root.add(body, headCrest, beak, tailFan, wingL, wingR);
      root.position.y = groundHeightAt(sc.x, sc.z) + 0.35;
    } else {
      // Fisherman / Woodcutter articulated ambient NPC with vest, belt pouch, hat & tool prop
      const legL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.56, 6)), woodMat);
      legL.position.set(-0.11, 0.28, 0);
      const legR = legL.clone();
      legR.position.x = 0.11;
      const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 0.82, 8)), tunicMat);
      torso.position.y = 0.96;
      torso.castShadow = !isSoftwareGl;
      const vest = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.238, 0.275, 0.46, 8)), vestMat);
      vest.position.y = 1.1;
      const belt = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.255, 0.032, 5, 12)), hoofMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.84;
      const pouch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.14, 0.08)), hatMat);
      pouch.position.set(-0.22, 0.78, 0.12);
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 8, 6)), hareMat);
      head.position.y = 1.54;
      if (sc.kind === 'woodcutter') {
        const beard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.2, 6)), boarMat);
        beard.position.set(0, -0.1, 0.11);
        beard.rotation.x = Math.PI - 0.18;
        head.add(beard);
      }
      const hatBrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 10)), hatMat);
      hatBrim.position.y = 1.65;
      const hatCrown = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.18, 8)), hatMat);
      hatCrown.position.y = 1.74;
      const hatBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.155, 0.018, 5, 10)), scarfMat);
      hatBand.rotation.x = Math.PI / 2;
      hatBand.position.y = 1.67;
      const armL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.58, 6)), tunicMat);
      armL.position.set(-0.27, 1.06, 0.06);
      armL.rotation.x = 0.25;
      const armR = new THREE.Group();
      armR.position.set(0.27, 1.24, 0.06);
      const armRMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.58, 6)), tunicMat);
      armRMesh.position.y = -0.26;
      armR.add(armRMesh);
      if (sc.kind === 'fisherman') {
        const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.022, 1.85, 5)), woodMat);
        rod.position.set(0, -0.35, 0.72);
        rod.rotation.x = 1.15;
        const line = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.72, 4)), ivoryMat);
        line.position.set(0, -0.36, 1.54);
        const bobber = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 5, 4)), scarfMat);
        bobber.position.set(0, -0.72, 1.54);
        armR.add(rod, line, bobber);
      } else {
        const axe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.76, 5)), woodMat);
        axe.position.set(0, -0.4, 0.22);
        axe.rotation.x = 0.78;
        const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.18, 0.16)), steelMat);
        blade.position.set(0, -0.22, 0.48);
        armR.add(axe, blade);
      }
      limbA = armR;
      limbB = head;
      root.add(legL, legR, torso, vest, belt, pouch, head, hatBrim, hatCrown, hatBand, armL, armR);
    }

    root.position.set(sc.x, groundHeightAt(sc.x, sc.z) + (sc.kind === 'bird' ? 0.3 : 0), sc.z);
    group.add(root);
      faunaPool.push({
        kind: sc.kind,
        root,
        limbA,
        limbB,
        x: sc.x,
        z: sc.z,
        homeX: sc.x,
        homeZ: sc.z,
        yaw: (i * 1.3) % (Math.PI * 2),
        phase: i * 1.7,
        fleeTimer: 0,
        fleeDirX: 0,
        fleeDirZ: 1,
        active: true,
      });
    }
  };

  const finalize = (props: ReturnType<typeof buildPropsAndEchoes>): LivingWorldRig => {
    const {
      kolobokRoot,
      kolobokPos,
      kolobokBody,
      scarfTailPivot,
      crumbPivot,
      dollRoot,
      dollHead,
      dobrynyaRoot,
      dobrynyaBannerPivot,
      featherBeds,
      echoKolobokWard,
      echoFoxSeal,
      echoFoxSealPos,
      echoFoxBeamPivot,
      echoCampBlessing,
      echoCampSparksPivot,
      echoMalajaLantern,
      echoMalajaPos,
      echoMalajaLanternPivot,
      echoProcessionGroup,
      echoProcessionShrines,
      barrowBaseY,
      barrowRoot,
      barrowRuneRing,
      barrowInnerRing,
    } = props;

    const baseNarrativeSpots: readonly NarrativeSpot[] = [
      { id: 'doroga', x: -11.4, z: 10.6, yaw: 0.78 },
      { id: 'wanderer', x: -2.4, z: 10.9, yaw: 0.35 },
      { id: 'well_children', x: 6.4, z: 9.8, yaw: -0.95 },
      { id: 'fox_law', x: 15.2, z: 23.2, yaw: -2.1 },
      { id: 'yaga', x: 71.2, z: -80.8, yaw: -0.78 },
      { id: 'barrow_bottom', x: -85.5, z: -108.8, yaw: 0.55 },
    ];
    const kolobokSpot: NarrativeSpot = { id: 'kolobok', x: kolobokPos.x, z: kolobokPos.z, yaw: 0 };

    let livingFrame = 0;
    let kolobokGroundX = 1e9;
    let kolobokGroundZ = 1e9;
    let kolobokGroundY = 0;
    let lastEchoLen = -1;
    let lastKolobokOutcome = '';
    let lastBrotherOutcome = '';
    let lastBarrowCleared = false;
    let lastDefenseLevel = -1;
    let lastBridgeToll = false;
    let lastHearthWard = false;
    let cachedHasFox = false;
    let cachedHasYaga = false;
    let cachedHasMalaja = false;
    let cachedHasBarrow = false;

    const dollNightYaw = Math.atan2(74 - -6.3, -84 - 0.9);
    const _namedUpdateOpts: Parameters<SimpleVisualActor['update']>[1] = {
      lookAtHeroYaw: undefined,
      isTalking: false,
      lodFar: false,
    };

    return {
      group,
      update(elapsed, dt, heroX, heroZ, activeDialogueNpc, progress, tod = 'dawn', maturedEchoes = [], chronicle) {
      livingFrame++;
      // Kolobok rolls subtly at pasture OR hides if slain/sent to Fox
      const hideKolobok =
        progress.act1KolobokOutcome === 'slain' || progress.act1KolobokOutcome === 'fox';
      if (hideKolobok) {
        kolobokRoot.visible = false;
      } else {
        const orbitAng = elapsed * 0.45;
        const kx = progress.act1KolobokOutcome === 'ded' ? 14 + Math.cos(orbitAng) * 4.5 : kolobokPos.x + Math.cos(orbitAng) * 1.8;
        const kz = progress.act1KolobokOutcome === 'ded' ? 6 + Math.sin(orbitAng) * 4.5 : kolobokPos.z + Math.sin(orbitAng) * 1.8;
        const kdx = heroX - kx;
        const kdz = heroZ - kz;
        const nearKolobok = kdx * kdx + kdz * kdz <= 16900;
        kolobokRoot.visible = nearKolobok;
        if (nearKolobok) {
          const kgdx = kx - kolobokGroundX;
          const kgdz = kz - kolobokGroundZ;
          if (kgdx * kgdx + kgdz * kgdz > 0.04) {
            kolobokGroundX = kx;
            kolobokGroundZ = kz;
            kolobokGroundY = groundHeightAt(kx, kz);
          }
          kolobokRoot.position.set(kx, kolobokGroundY + 0.56, kz);
          kolobokRoot.rotation.y = Math.atan2(kdx, kdz);
          kolobokBody.rotation.x += dt * 1.8;
          scarfTailPivot.rotation.x = Math.sin(elapsed * 4.2) * 0.22;
          scarfTailPivot.rotation.z = Math.cos(elapsed * 3.1) * 0.16;
          crumbPivot.rotation.y = elapsed * 1.4;
        }
      }

      // Act II: Vasilisa Doll faces hero by day, turns squarely toward Yaga's hut (74, -84) at dusk/night
      const ddx = heroX + 6.3;
      const ddz = heroZ - 0.9;
      dollRoot.visible = ddx * ddx + ddz * ddz <= 16900;
      if (dollRoot.visible) {
        const dollTargetYaw =
          tod === 'night' || tod === 'dusk'
            ? dollNightYaw
            : Math.atan2(ddx, ddz);
        dollHead.rotation.y += wrapAngleRad(dollTargetYaw - dollHead.rotation.y) * Math.min(1, dt * 3.5);
      }

      const dbx = heroX - 38.0;
      const dbz = heroZ + 28.0;
      dobrynyaRoot.visible = dbx * dbx + dbz * dbz <= 18225;
      if (dobrynyaRoot.visible) {
        dobrynyaBannerPivot.rotation.y = Math.sin(elapsed * 2.6) * 0.14;
        dobrynyaBannerPivot.rotation.z = Math.cos(elapsed * 1.9) * 0.05;
      }

      // Act II: Flying Featherbeds soar overhead at dusk & night (escalates with multi-day nightSwarmTier)
      const showFeatherBeds = tod === 'dusk' || tod === 'night';
      const swarmTier = chronicle?.nightSwarmTier ?? 1;
      for (let fb = 0; fb < featherBeds.length; fb++) {
        const bed = featherBeds[fb];
        bed.root.visible = showFeatherBeds;
        if (!showFeatherBeds) continue;
        const ang = elapsed * (0.24 + (swarmTier - 1) * 0.08) + bed.phase;
        const orbRadius = Math.max(12, bed.radius - (swarmTier >= 3 ? 4.5 : 0));
        const fx = Math.cos(ang) * orbRadius;
        const fz = -24 + Math.sin(ang) * orbRadius;
        const fy = groundHeightAt(fx, fz) + 7.5 + Math.sin(elapsed * 1.6 + fb) * 1.1;
        bed.root.position.set(fx, fy, fz);
        bed.root.rotation.y = -ang;
        const flap = Math.sin(elapsed * (4.5 + (swarmTier - 1) * 1.1) + fb) * 0.42;
        bed.wingL.rotation.z = flap;
        bed.wingR.rotation.z = -flap;
      }

      // 3D Matured Echo Manifestations (recomputed only when echo count or chronicle/story state changes)
      const curDefense = chronicle?.villageDefenseLevel ?? 0;
      const curToll = Boolean(chronicle?.bridgeTollActive);
      const curHearth = Boolean(chronicle?.yagaHearthWard);
      const curKolobokOut = progress.act1KolobokOutcome ?? '';
      const curBrotherOut = progress.act2BrotherOutcome ?? '';
      const curBarrowCleared = Boolean(progress.barrowCleared);
      if (
        lastEchoLen !== maturedEchoes.length ||
        lastKolobokOutcome !== curKolobokOut ||
        lastBrotherOutcome !== curBrotherOut ||
        lastBarrowCleared !== curBarrowCleared ||
        lastDefenseLevel !== curDefense ||
        lastBridgeToll !== curToll ||
        lastHearthWard !== curHearth
      ) {
        lastEchoLen = maturedEchoes.length;
        lastKolobokOutcome = curKolobokOut;
        lastBrotherOutcome = curBrotherOut;
        lastBarrowCleared = curBarrowCleared;
        lastDefenseLevel = curDefense;
        lastBridgeToll = curToll;
        lastHearthWard = curHearth;

        let hasKolobok = curKolobokOut === 'ded' || curDefense >= 2;
        let hasFox = curToll;
        let hasYaga = curHearth;
        let hasMalaja = curBrotherOut === 'malaja_yaga';
        let hasBarrow = curBarrowCleared;
        for (let mi = 0; mi < maturedEchoes.length; mi++) {
          const tag = maturedEchoes[mi];
          if (tag === 'kolobok_ded' || tag === 'vygon_watch') hasKolobok = true;
          else if (tag === 'fox_debt' || tag === 'fox_toll_post') hasFox = true;
          else if (tag === 'yaga_gift' || tag === 'yaga_hearth_aura') hasYaga = true;
          else if (tag === 'malaja_yaga') hasMalaja = true;
          else if (tag === 'barrow_procession' || tag === 'barrow_dawn_lanterns') hasBarrow = true;
        }
        cachedHasFox = hasFox;
        cachedHasYaga = hasYaga;
        cachedHasMalaja = hasMalaja;
        cachedHasBarrow = hasBarrow;
        echoKolobokWard.visible = hasKolobok;
        echoCampBlessing.visible = hasYaga;
        echoProcessionGroup.visible = hasBarrow;
      }
      if (cachedHasFox) {
        const fdx = heroX - echoFoxSealPos.x;
        const fdz = heroZ - echoFoxSealPos.z;
        echoFoxSeal.visible = fdx * fdx + fdz * fdz <= 18225;
        if (echoFoxSeal.visible) {
          echoFoxBeamPivot.rotation.z = Math.sin(elapsed * 1.45) * 0.095;
          echoFoxBeamPivot.rotation.y = Math.cos(elapsed * 0.95) * 0.14;
        }
      } else {
        echoFoxSeal.visible = false;
      }
      if (cachedHasYaga) {
        echoCampSparksPivot.rotation.y = elapsed * 1.25;
        echoCampSparksPivot.position.y = 0.58 + Math.sin(elapsed * 2.8) * 0.05;
      }
      if (cachedHasMalaja) {
        const mdx = heroX - echoMalajaPos.x;
        const mdz = heroZ - echoMalajaPos.z;
        echoMalajaLantern.visible = mdx * mdx + mdz * mdz <= 18225;
        if (echoMalajaLantern.visible) {
          echoMalajaLanternPivot.rotation.z = Math.sin(elapsed * 1.85) * 0.09;
          echoMalajaLanternPivot.rotation.x = Math.cos(elapsed * 1.35) * 0.06;
        }
      } else {
        echoMalajaLantern.visible = false;
      }
      if (cachedHasBarrow) {
        for (let psi = 0; psi < echoProcessionShrines.length; psi++) {
          const ps = echoProcessionShrines[psi];
          const sdx = heroX - ps.x;
          const sdz = heroZ - ps.z;
          const nearShrine = sdx * sdx + sdz * sdz <= 18225;
          ps.root.visible = nearShrine;
          if (nearShrine) {
            ps.lanternPivot.rotation.z = Math.sin(elapsed * 1.6 + ps.phase) * 0.075;
            ps.lanternPivot.rotation.x = Math.cos(elapsed * 1.15 + ps.phase) * 0.05;
          }
        }
      }

      const bdx = heroX + 85.5;
      const bdz = heroZ + 108.8;
      const nearBarrow = bdx * bdx + bdz * bdz <= 18225;
      barrowRoot.visible = nearBarrow;
      if (nearBarrow && bdx * bdx + bdz * bdz <= 9025) {
        barrowRoot.position.y = barrowBaseY + 0.65 + Math.sin(elapsed * 1.6) * 0.08;
        barrowRuneRing.rotation.z = elapsed * 0.9;
        barrowInnerRing.rotation.z = 0.55 - elapsed * 1.25;
      }

      for (let i = 0; i < namedVisuals.length; i++) {
        const { spec, visual } = namedVisuals[i];
        const dx = heroX - spec.x;
        const dz = heroZ - spec.z;
        const distSq = dx * dx + dz * dz;
        visual.root.visible = distSq <= 18225;
        if (!visual.root.visible) continue;
        const isTalking = activeDialogueNpc === spec.id;
        const shouldUpdate =
          distSq <= 676 ||
          isTalking ||
          (distSq <= 1296 ? (livingFrame & 1) === (i & 1) : (livingFrame & 7) === (i & 7));
        if (shouldUpdate) {
          _namedUpdateOpts.lookAtHeroYaw = distSq < 42.25 ? Math.atan2(dx, dz) - spec.yaw : undefined;
          _namedUpdateOpts.isTalking = isTalking;
          _namedUpdateOpts.lodFar = distSq > 324;
          visual.update(elapsed, _namedUpdateOpts);
        }
      }

      // Update 12-slot living background pool
      for (let i = 0; i < faunaPool.length; i++) {
        const f = faunaPool[i];
        if (!f.active) {
          f.root.visible = false;
          continue;
        }
        const dx = f.x - heroX;
        const dz = f.z - heroZ;
        const distSq = dx * dx + dz * dz;
        f.root.visible = distSq <= 16900;
        if (!f.root.visible) continue;

        if (f.kind === 'deer' || f.kind === 'hare' || f.kind === 'bird' || f.kind === 'boar') {
          if (distSq < 56.25 && f.fleeTimer <= 0) {
            f.fleeTimer = 3.2;
            const len = distSq > 0.0025 ? Math.sqrt(distSq) : 1;
            f.fleeDirX = dx / len;
            f.fleeDirZ = dz / len;
          }
          if (f.fleeTimer > 0) {
            f.fleeTimer = Math.max(0, f.fleeTimer - dt);
            const spd = f.kind === 'bird' ? 9.5 : f.kind === 'deer' ? 7.2 : 5.4;
            f.x += f.fleeDirX * spd * dt;
            f.z += f.fleeDirZ * spd * dt;
            f.yaw = Math.atan2(f.fleeDirX, f.fleeDirZ);
          } else {
            // Gentle idle wander near home
            f.x = f.homeX + Math.sin(elapsed * 0.28 + f.phase) * 2.4;
            f.z = f.homeZ + Math.cos(elapsed * 0.24 + f.phase) * 2.4;
          }
          if (
            f.lastGroundY === undefined ||
            Math.abs(f.x - (f.lastGroundX ?? 1e9)) + Math.abs(f.z - (f.lastGroundZ ?? 1e9)) > 0.25
          ) {
            f.lastGroundX = f.x;
            f.lastGroundZ = f.z;
            f.lastGroundY = groundHeightAt(f.x, f.z);
          }
          const gy = f.lastGroundY;
          if (f.kind === 'bird') {
            const lift = f.fleeTimer > 0 ? 3.5 + (3.2 - f.fleeTimer) * 1.4 : 0.22;
            f.root.position.set(f.x, gy + lift, f.z);
            const flap = Math.sin(elapsed * (f.fleeTimer > 0 ? 18 : 4) + f.phase) * 0.55;
            f.limbA.rotation.z = flap;
            f.limbB.rotation.z = -flap;
          } else if (f.kind === 'hare') {
            const hop = f.fleeTimer > 0 ? Math.abs(Math.sin(elapsed * 12 + f.phase)) * 0.32 : 0;
            f.root.position.set(f.x, gy + hop, f.z);
            f.limbA.rotation.x = Math.sin(elapsed * 4.2 + f.phase) * 0.14;
          } else {
            f.root.position.set(f.x, gy, f.z);
            const gaitSwing = Math.sin(elapsed * (f.fleeTimer > 0 ? 11 : 3.2) + f.phase) * (f.fleeTimer > 0 ? 0.55 : 0.22);
            if (f.kind === 'deer') {
              f.limbA.rotation.x = 0.42 + Math.sin(elapsed * 1.6 + f.phase) * 0.22;
              f.limbB.rotation.x = gaitSwing;
              const backLegs = f.root.userData.backLegs as THREE.Object3D | undefined;
              if (backLegs) backLegs.rotation.x = -gaitSwing;
            } else if (f.kind === 'boar') {
              f.limbA.rotation.x = gaitSwing;
              f.limbB.rotation.x = -gaitSwing;
            }
          }
          f.root.rotation.y = f.yaw;
        } else {
          // Fisherman / Woodcutter idle animation
          f.limbA.rotation.x = 0.15 + Math.sin(elapsed * 1.7 + f.phase) * 0.22;
        }
      }
    },
    findNearbyNarrativeNpc(heroX, heroZ, progress) {
      let best: NarrativeSpot | null = null;
      let bestDSq = 10.24; // 3.2^2
      for (let i = 0; i < baseNarrativeSpots.length; i++) {
        const s = baseNarrativeSpots[i];
        const dx = heroX - s.x;
        const dz = heroZ - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDSq) {
          bestDSq = dSq;
          best = s;
        }
      }
      if (!progress.act1KolobokOutcome || progress.act1KolobokOutcome === 'none') {
        const dx = heroX - kolobokSpot.x;
        const dz = heroZ - kolobokSpot.z;
        if (dx * dx + dz * dz < bestDSq) {
          best = kolobokSpot;
        }
      }
      return best;
    },
    hasVisibleLivingActor(heroX, heroZ) {
      for (let i = 0; i < faunaPool.length; i++) {
        const f = faunaPool[i];
        if (!f.active) continue;
        const dx = f.x - heroX;
        const dz = f.z - heroZ;
        if (dx * dx + dz * dz <= 784) return true;
      }
      return false;
    },
    spawnEmergencyFlock(heroX, heroZ) {
      // Relocate a startled bird / hare slot near player ahead of camera view
      const slot = faunaPool.find((f) => f.kind === 'bird' || f.kind === 'hare') ?? faunaPool[0];
      if (!slot) return;
      slot.x = heroX + 6.5;
      slot.z = heroZ - 6.5;
      slot.homeX = slot.x;
      slot.homeZ = slot.z;
      slot.fleeTimer = 2.5;
      slot.fleeDirX = 0.7;
      slot.fleeDirZ = -0.7;
      slot.active = true;
    },
      dispose() {
        for (const nv of namedVisuals) nv.visual.dispose();
        for (const im of insts) im.dispose();
        for (const g of geos) g.dispose();
        for (const m of mats) m.dispose();
      },
    };
  };

  return {
    namedCount: namedSpecs.length,
    faunaCount: faunaTotal,
    buildNamedNpc,
    buildPropsAndEchoes,
    buildFaunaRange,
    finalize,
    abortDispose() {
      for (const nv of namedVisuals) nv.visual.dispose();
      for (const im of insts) im.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
