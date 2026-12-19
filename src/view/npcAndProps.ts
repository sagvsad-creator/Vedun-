import * as THREE from 'three';
import type { PlayerMotivationId } from '../core/events';
import { evaluateFacialExpression, expDamp, type FacialExpressionInput, type FacialExpressionOutput } from '../systems/kinematics';
import { applyPbrRimSheen } from './rimShader';
import type { AAATextureSuite } from './textures';

export interface ActorVisualExtra {
  hitFlash?: boolean;
  windup?: boolean;
  burning?: boolean;
  lookAtHeroYaw?: number;
  stridePhase?: number;
  moveSpeed?: number;
  isTurningInPlace?: boolean;
  slopeDip?: number;
  lodFar?: boolean;
  isTalking?: boolean;
}

export interface SimpleVisualActor {
  root: THREE.Group;
  update(elapsed: number, extra?: ActorVisualExtra): void;
  dispose(): void;
}

export type NpcVisualVariant =
  | 'zoryana'
  | 'miroslav'
  | 'doroga'
  | 'wanderer'
  | 'well_children'
  | 'fox_law'
  | 'yaga';

interface SharedNpcMaterials {
  linenMat: THREE.MeshStandardMaterial;
  embroideryMat: THREE.MeshStandardMaterial;
  furMat: THREE.MeshStandardMaterial;
  leatherMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  corneaMat: THREE.MeshStandardMaterial;
  pupilMat: THREE.MeshStandardMaterial;
  catchlightMat: THREE.MeshBasicMaterial;
  socketMat: THREE.MeshStandardMaterial;
  toothMat: THREE.MeshStandardMaterial;
  scleraMat: THREE.MeshStandardMaterial;
}

const sharedNpcMatsByTextures = new WeakMap<AAATextureSuite, SharedNpcMaterials>();
let sharedNpcNullBucket: SharedNpcMaterials | null = null;

function createSharedNpcMaterials(textures?: AAATextureSuite): SharedNpcMaterials {
  return {
    linenMat: new THREE.MeshStandardMaterial({
      color: 0xd2c8b2,
      map: textures?.linenAlbedo ?? textures?.fabricAlbedo ?? null,
      normalMap: textures?.linenNormal ?? textures?.fabricNormal ?? null,
      roughness: 0.86,
      metalness: 0.02,
    }),
    embroideryMat: new THREE.MeshStandardMaterial({
      color: 0xd8ccb2,
      map: textures?.embroideryAlbedo ?? textures?.fabricAlbedo ?? null,
      normalMap: textures?.embroideryNormal ?? textures?.fabricNormal ?? null,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.82,
      metalness: 0.03,
    }),
    furMat: applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x46433c,
        map: textures?.furAlbedo ?? textures?.hairAlbedo ?? null,
        normalMap: textures?.furNormal ?? null,
        normalScale: new THREE.Vector2(1.3, 1.3),
        roughness: 0.94,
        metalness: 0.02,
      }),
      { colorHex: 0xb4aa94, strength: 0.2, power: 3.1 },
    ),
    leatherMat: new THREE.MeshStandardMaterial({
      color: 0x2a1f17,
      map: textures?.leatherAlbedo ?? null,
      roughnessMap: textures?.leatherRoughness ?? null,
      normalMap: textures?.leatherNormal ?? null,
      roughness: 0.72,
    }),
    brassMat: new THREE.MeshStandardMaterial({
      color: 0xc99c4a,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      normalMap: textures?.metalScratchNormal ?? null,
      roughness: 0.3,
      metalness: 0.92,
    }),
    ironMat: new THREE.MeshStandardMaterial({
      color: 0x262a2e,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      roughness: 0.48,
      metalness: 0.88,
    }),
    amberMat: new THREE.MeshStandardMaterial({
      color: 0xe6982e,
      emissive: 0x9c5012,
      emissiveIntensity: 0.45,
      roughness: 0.16,
    }),
    corneaMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.02,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
    pupilMat: new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.1 }),
    catchlightMat: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    socketMat: new THREE.MeshStandardMaterial({ color: 0x1a1411, roughness: 0.92 }),
    toothMat: new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.36 }),
    scleraMat: new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.24 }),
  };
}

function getSharedNpcMaterials(textures?: AAATextureSuite): SharedNpcMaterials {
  if (!textures) {
    if (!sharedNpcNullBucket) {
      sharedNpcNullBucket = createSharedNpcMaterials(undefined);
    }
    return sharedNpcNullBucket;
  }
  let cached = sharedNpcMatsByTextures.get(textures);
  if (!cached) {
    cached = createSharedNpcMaterials(textures);
    sharedNpcMatsByTextures.set(textures, cached);
  }
  return cached;
}

export function createSlavicNpcVisual(
  contactShadowTex: THREE.Texture,
  role: 'zoryana' | 'miroslav',
  textures?: AAATextureSuite,
  isSoftwareGl = false,
  variant: NpcVisualVariant = role,
): SimpleVisualActor {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T, needsTangents = true) => {
    if (needsTangents && g.index && g.attributes.normal && g.attributes.uv) {
      g.computeTangents();
    }
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };
  const cast = !isSoftwareGl;
  const recv = !isSoftwareGl;

  const shadow = new THREE.Mesh(
    tg(new THREE.CircleGeometry(0.92, 22), false),
    tm(new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.76 })),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const woolColor =
    variant === 'doroga'
      ? 0x2b2421
      : variant === 'wanderer'
        ? 0x2c3b30
        : variant === 'well_children'
          ? 0x566b7a
          : variant === 'fox_law'
            ? 0x8a3d1e
            : variant === 'yaga'
              ? 0x2a312c
              : role === 'zoryana'
                ? 0x6f2622
                : 0x242830;
  const shawlColor =
    variant === 'doroga'
      ? 0x3b2c22
      : variant === 'wanderer'
        ? 0x3f4739
        : variant === 'well_children'
          ? 0xa89b7c
          : variant === 'fox_law'
            ? 0xb85826
            : variant === 'yaga'
              ? 0x3f4234
              : role === 'zoryana'
                ? 0x7c2d25
                : 0x413224;

  const {
    linenMat,
    embroideryMat,
    furMat,
    leatherMat,
    brassMat,
    ironMat,
    amberMat,
    corneaMat,
    pupilMat,
    catchlightMat,
    socketMat,
    toothMat,
    scleraMat,
  } = getSharedNpcMaterials(textures);

  const woolMat = tm(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: woolColor,
        map: textures?.fabricAlbedo ?? null,
        normalMap: textures?.fabricNormal ?? null,
        roughness: 0.88,
        metalness: 0.03,
      }),
      { colorHex: role === 'zoryana' ? 0xd99b72 : 0x8ea4b8, strength: 0.24, power: 2.8 },
    ),
  );
  const shawlMat = tm(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: shawlColor,
        map: textures?.fabricAlbedo ?? null,
        normalMap: textures?.fabricNormal ?? null,
        roughness: 0.9,
        metalness: 0.02,
      }),
      { colorHex: 0xc8a47c, strength: 0.22, power: 2.9 },
    ),
  );
  const skinMat = tm(
    new THREE.MeshStandardMaterial({
      color: role === 'zoryana' ? 0xc9a38c : 0xb08f78,
      map: textures?.skinAlbedo ?? null,
      roughnessMap: textures?.skinRoughness ?? null,
      normalMap: textures?.skinNormal ?? null,
      normalScale: new THREE.Vector2(0.58, 0.58),
      roughness: textures ? 0.84 : 0.56,
    }),
  );
  const lipMat = tm(
    new THREE.MeshStandardMaterial({
      color: role === 'zoryana' ? 0xa45752 : 0x865d55,
      roughness: 0.38,
    }),
  );
  const hairMat = tm(
    new THREE.MeshStandardMaterial({
      color: role === 'zoryana' ? 0x4c2818 : 0xb5bcbe,
      map: textures?.hairAlbedo ?? null,
      roughness: 0.64,
    }),
  );
  const irisMat = tm(
    new THREE.MeshStandardMaterial({
      color: role === 'zoryana' ? 0x8cc29e : 0x8eaac2,
      map: textures?.eyeIrisHuman ?? null,
      roughness: 0.12,
    }),
  );

  const pivot = new THREE.Group();
  root.add(pivot);
  const upperBody = new THREE.Group();
  upperBody.position.y = 0.92;
  pivot.add(upperBody);

  const chestGroup = new THREE.Group();
  upperBody.add(chestGroup);

  // =========================================================================
  // 1. Garment Lower Silhouette, Layered Sarafan / Winter Kaftan & Turnshoes
  // =========================================================================
  const skirtProfile =
    role === 'zoryana'
      ? [
          new THREE.Vector2(0.39, 0.05),
          new THREE.Vector2(0.34, 0.32),
          new THREE.Vector2(0.27, 0.64),
          new THREE.Vector2(0.2, 0.93),
        ]
      : [
          new THREE.Vector2(0.36, 0.05),
          new THREE.Vector2(0.31, 0.38),
          new THREE.Vector2(0.25, 0.68),
          new THREE.Vector2(0.22, 0.94),
        ];
  const skirt = new THREE.Mesh(tg(new THREE.LatheGeometry(skirtProfile, 22)), woolMat);
  skirt.castShadow = cast;
  skirt.receiveShadow = recv;

  const hemEmbroidery = new THREE.Mesh(
    tg(new THREE.CylinderGeometry(role === 'zoryana' ? 0.365 : 0.335, role === 'zoryana' ? 0.392 : 0.362, 0.11, 22, 1, true)),
    embroideryMat,
  );
  hemEmbroidery.position.y = 0.095;
  hemEmbroidery.castShadow = cast;

  // Turnshoes / Felt Boots peeking under hem
  const shoeGeo = tg(new THREE.BoxGeometry(0.095, 0.06, 0.19));
  for (const sx of [-1, 1]) {
    const shoe = new THREE.Mesh(shoeGeo, leatherMat);
    shoe.position.set(sx * 0.11, 0.03, 0.11);
    shoe.castShadow = cast;
    pivot.add(shoe);
  }

  // Torso Bodice / Kaftan
  const torsoProfile = [
    new THREE.Vector2(0.2, 0.0),
    new THREE.Vector2(0.225, 0.18),
    new THREE.Vector2(0.258, 0.42),
    new THREE.Vector2(0.225, 0.56),
    new THREE.Vector2(0.11, 0.6),
  ];
  const torso = new THREE.Mesh(tg(new THREE.LatheGeometry(torsoProfile, 20)), role === 'zoryana' ? linenMat : woolMat);
  torso.position.y = 0.92;
  torso.scale.set(1.06, 1.0, 0.86);
  torso.castShadow = cast;
  torso.receiveShadow = recv;

  if (role === 'zoryana') {
    // Crimson Sarafan Corset Bodice + White Embroidered Zapaska Apron + Herb Bundle
    const corset = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.23, 0.205, 0.34, 16)), woolMat);
    corset.scale.set(1.08, 1.0, 0.88);
    corset.position.y = 1.1;
    corset.castShadow = cast;

    const apron = new THREE.Mesh(
      tg(new THREE.CylinderGeometry(0.222, 0.348, 0.72, 14, 1, true, -Math.PI * 0.28, Math.PI * 0.56)),
      embroideryMat,
    );
    apron.position.set(0, 0.55, 0.035);
    apron.castShadow = cast;

    // Cross-laced crimson & brass bodice ties down front of Sarafan
    const laceGeo = tg(new THREE.BoxGeometry(0.056, 0.008, 0.012));
    for (let l = 0; l < 4; l++) {
      const lace = new THREE.Mesh(laceGeo, brassMat);
      lace.position.set(0, 1.02 + l * 0.055, 0.214);
      lace.rotation.z = l % 2 === 0 ? 0.28 : -0.28;
      pivot.add(lace);
    }

    // Amber bead necklace + bronze Slavic Lunula crescent amulet
    const beadGeo = tg(new THREE.SphereGeometry(0.016, 7, 6), false);
    for (let b = 0; b < 9; b++) {
      const a = -0.78 + (b / 8) * 1.56;
      const bead = new THREE.Mesh(beadGeo, amberMat);
      bead.position.set(Math.sin(a) * 0.16, 1.44 - Math.cos(a) * 0.06, Math.cos(a) * 0.175 + 0.03);
      pivot.add(bead);
    }
    const lunula = new THREE.Mesh(tg(new THREE.TorusGeometry(0.038, 0.008, 6, 14, Math.PI * 1.25)), brassMat);
    lunula.position.set(0, 1.35, 0.222);
    lunula.rotation.z = Math.PI * 0.875;

    const herbBundle = new THREE.Group();
    herbBundle.position.set(-0.22, 0.82, 0.14);
    herbBundle.rotation.z = 0.28;
    const twigGeo = tg(new THREE.ConeGeometry(0.022, 0.16, 5), false);
    const herbMat = tm(new THREE.MeshStandardMaterial({ color: 0x456b44, roughness: 0.88 }));
    for (let h = 0; h < 3; h++) {
      const twig = new THREE.Mesh(twigGeo, herbMat);
      twig.position.set((h - 1) * 0.018, -0.05, 0);
      twig.rotation.x = Math.PI;
      twig.rotation.z = (h - 1) * 0.18;
      herbBundle.add(twig);
    }
    const herbalistSatchel = new THREE.Mesh(tg(new THREE.BoxGeometry(0.11, 0.13, 0.065)), leatherMat);
    herbalistSatchel.position.set(-0.24, 0.78, 0.03);
    herbalistSatchel.rotation.z = 0.12;
    const satchelFlap = new THREE.Mesh(tg(new THREE.BoxGeometry(0.114, 0.055, 0.072)), woolMat);
    satchelFlap.position.set(-0.24, 0.82, 0.034);
    satchelFlap.rotation.z = 0.12;
    const satchelBuckle = new THREE.Mesh(tg(new THREE.BoxGeometry(0.026, 0.022, 0.016)), brassMat);
    satchelBuckle.position.set(-0.24, 0.795, 0.072);
    pivot.add(corset, apron, lunula, herbBundle, herbalistSatchel, satchelFlap, satchelBuckle);
  } else {
    // Elder Miroslav: Heavy Winter Kaftan Sash, Boyar Chain of Office, Brass Frogging Clasps, Fur Shawl, Keys & Ledger Scroll
    const kaftanSash = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.236, 0.244, 0.12, 16)), embroideryMat);
    kaftanSash.scale.set(1.06, 1.0, 0.88);
    kaftanSash.position.y = 0.94;
    const furCollar = new THREE.Mesh(tg(new THREE.TorusGeometry(0.22, 0.062, 10, 18, Math.PI * 1.6)), furMat);
    furCollar.rotation.x = Math.PI / 2 - 0.08;
    furCollar.rotation.z = Math.PI * 0.7;
    furCollar.scale.set(1.12, 0.94, 0.82);
    furCollar.position.set(0, 1.44, -0.015);
    furCollar.castShadow = cast;
    const boyarChainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 1.43, 0.12),
      new THREE.Vector3(-0.09, 1.32, 0.215),
      new THREE.Vector3(0.0, 1.28, 0.232),
      new THREE.Vector3(0.09, 1.32, 0.215),
      new THREE.Vector3(0.18, 1.43, 0.12),
    ]);
    const boyarChain = new THREE.Mesh(tg(new THREE.TubeGeometry(boyarChainCurve, 16, 0.012, 6, false)), brassMat);
    const elderSeal = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 10)), brassMat);
    elderSeal.rotation.x = Math.PI / 2;
    elderSeal.position.set(0, 1.275, 0.238);
    const sealGem = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.016, 0), false), amberMat);
    sealGem.position.set(0, 1.275, 0.248);

    const claspGeo = tg(new THREE.BoxGeometry(0.075, 0.018, 0.02));
    for (let c = 0; c < 4; c++) {
      const clasp = new THREE.Mesh(claspGeo, brassMat);
      clasp.position.set(0, 1.04 + c * 0.092, 0.215);
      pivot.add(clasp);
    }
    const keyRing = new THREE.Mesh(tg(new THREE.TorusGeometry(0.026, 0.005, 5, 10)), brassMat);
    keyRing.position.set(0.22, 0.85, 0.14);
    const ledgerScroll = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8)), linenMat);
    ledgerScroll.position.set(-0.2, 0.89, 0.14);
    ledgerScroll.rotation.set(0.25, 0.18, -0.35);
    const ledgerTie = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 8)), woolMat);
    ledgerTie.position.copy(ledgerScroll.position);
    ledgerTie.rotation.copy(ledgerScroll.rotation);
    const coinPouch = new THREE.Mesh(tg(new THREE.SphereGeometry(0.048, 8, 6)), leatherMat);
    coinPouch.scale.set(0.85, 1.2, 0.75);
    coinPouch.position.set(0.23, 0.81, 0.11);
    pivot.add(kaftanSash, furCollar, boyarChain, elderSeal, sealGem, keyRing, ledgerScroll, ledgerTie, coinPouch);
  }

  const belt = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.228, 0.234, 0.065, 16)), leatherMat);
  belt.scale.set(1.08, 1.0, 0.88);
  belt.position.y = 0.91;
  const buckle = new THREE.Mesh(tg(new THREE.BoxGeometry(0.082, 0.064, 0.036)), brassMat);
  buckle.position.set(0, 0.91, 0.214);

  const shoulderDrape = new THREE.Mesh(tg(new THREE.TorusGeometry(0.232, 0.062, 8, 18)), shawlMat);
  shoulderDrape.rotation.x = Math.PI / 2;
  shoulderDrape.scale.set(1.06, 0.88, 0.72);
  shoulderDrape.position.y = 1.41;

  // Clavicle -> Shoulder -> Elbow -> Wrist Hierarchy + 3-Phalanx Articulated Hands
  const upperArmGeo = tg(new THREE.CylinderGeometry(0.072, role === 'zoryana' ? 0.086 : 0.062, 0.27, 12));
  const foreArmGeo = tg(new THREE.CylinderGeometry(role === 'zoryana' ? 0.08 : 0.058, 0.044, 0.25, 12));
  const cuffGeo = tg(new THREE.CylinderGeometry(0.052, 0.05, 0.055, 12));
  const palmGeo = tg(new THREE.CylinderGeometry(0.033, 0.036, 0.072, 10));
  const fingerProxGeo = tg(new THREE.CylinderGeometry(0.0068, 0.006, 0.023, 6));
  const fingerMidGeo = tg(new THREE.CylinderGeometry(0.0058, 0.005, 0.018, 6));
  const fingerDistGeo = tg(new THREE.CylinderGeometry(0.0048, 0.0038, 0.015, 6));
  const thumbProxGeo = tg(new THREE.CylinderGeometry(0.0082, 0.007, 0.025, 6));
  const thumbDistGeo = tg(new THREE.CylinderGeometry(0.0068, 0.005, 0.02, 6));

  interface NpcArmRig {
    clavicle: THREE.Group;
    shoulder: THREE.Group;
    elbow: THREE.Group;
    wrist: THREE.Group;
    fingers: { prox: THREE.Group; mid: THREE.Group; dist: THREE.Group }[];
    thumb: THREE.Group;
    thumbDist: THREE.Group;
    side: -1 | 1;
  }
  const npcArms: NpcArmRig[] = [];

  for (const s of [-1, 1] as const) {
    const clavicle = new THREE.Group();
    clavicle.position.set(s * 0.1, 1.38 - 0.92, 0.01);
    chestGroup.add(clavicle);

    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.16, 0, 0.01);
    clavicle.add(shoulder);

    const deltoidCap = new THREE.Mesh(
      tg(new THREE.SphereGeometry(0.078, 10, 8)),
      role === 'zoryana' ? linenMat : woolMat,
    );
    deltoidCap.scale.set(1.0, 0.88, 0.92);
    shoulder.add(deltoidCap);

    const uArm = new THREE.Mesh(upperArmGeo, role === 'zoryana' ? linenMat : woolMat);
    uArm.position.set(s * 0.025, -0.13, 0.02);
    uArm.rotation.z = s * 0.14;
    uArm.castShadow = cast;
    shoulder.add(uArm);

    const elbow = new THREE.Group();
    elbow.position.set(s * 0.045, -0.25, 0.03);
    elbow.rotation.x = -0.52;
    shoulder.add(elbow);

    const fArm = new THREE.Mesh(foreArmGeo, role === 'zoryana' ? linenMat : woolMat);
    fArm.position.set(0, -0.125, 0.01);
    fArm.castShadow = cast;
    const cuff = new THREE.Mesh(cuffGeo, role === 'zoryana' ? embroideryMat : furMat);
    cuff.position.set(0, -0.21, 0.01);
    elbow.add(fArm, cuff);

    const wrist = new THREE.Group();
    wrist.position.set(0, -0.255, 0.018);
    elbow.add(wrist);

    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.scale.set(0.95, 1.0, 0.52);
    palm.position.set(0, -0.028, 0.012);
    wrist.add(palm);

    const fingers: { prox: THREE.Group; mid: THREE.Group; dist: THREE.Group }[] = [];
    for (let f = 0; f < 4; f++) {
      const lenScale = f === 1 ? 1.05 : f === 2 ? 1.0 : f === 3 ? 0.84 : 0.94;
      const prox = new THREE.Group();
      prox.position.set((f - 1.5) * 0.015 * s, -0.06, 0.016);
      const proxMesh = new THREE.Mesh(fingerProxGeo, skinMat);
      proxMesh.scale.y = lenScale;
      proxMesh.position.y = -0.011 * lenScale;
      prox.add(proxMesh);

      const mid = new THREE.Group();
      mid.position.y = -0.022 * lenScale;
      const midMesh = new THREE.Mesh(fingerMidGeo, skinMat);
      midMesh.scale.y = lenScale;
      midMesh.position.y = -0.009 * lenScale;
      mid.add(midMesh);
      prox.add(mid);

      const dist = new THREE.Group();
      dist.position.y = -0.017 * lenScale;
      const distMesh = new THREE.Mesh(fingerDistGeo, skinMat);
      distMesh.scale.y = lenScale;
      distMesh.position.y = -0.007 * lenScale;
      dist.add(distMesh);
      mid.add(dist);

      wrist.add(prox);
      fingers.push({ prox, mid, dist });
    }

    const thumb = new THREE.Group();
    thumb.position.set(-s * 0.03, -0.022, 0.024);
    thumb.rotation.set(-0.22, 0, -s * 0.42);
    const thumbProxMesh = new THREE.Mesh(thumbProxGeo, skinMat);
    thumbProxMesh.position.y = -0.012;
    const thumbDist = new THREE.Group();
    thumbDist.position.y = -0.024;
    const thumbDistMesh = new THREE.Mesh(thumbDistGeo, skinMat);
    thumbDistMesh.position.y = -0.009;
    thumbDist.add(thumbDistMesh);
    thumb.add(thumbProxMesh, thumbDist);
    wrist.add(thumb);

    npcArms.push({ clavicle, shoulder, elbow, wrist, fingers, thumb, thumbDist, side: s });
  }

  // =========================================================================
  // 2. Sculpted Realistic Head, Spherical Eyelids, Tracking Eyes, Jaw & Lips
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54 - 0.92, 0.01);

  const neck = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.058, 0.072, 0.12, 14)), skinMat);
  neck.position.y = 0.025;
  const cranium = new THREE.Mesh(tg(new THREE.SphereGeometry(0.124, 28, 20)), skinMat);
  cranium.position.y = 0.122;
  cranium.scale.set(role === 'zoryana' ? 0.86 : 0.9, 1.06, 0.98);
  cranium.castShadow = cast;

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.092, 0.012);
  headGroup.add(jawPivot);

  const jaw = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.088, 0.052, 0.095, 16)), skinMat);
  jaw.scale.set(role === 'zoryana' ? 0.8 : 0.9, 1.0, 1.02);
  jaw.position.set(0, -0.026, 0.018);
  jaw.rotation.x = 0.22;

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.018, -0.024, 0.086),
    new THREE.Vector3(-0.006, -0.03, 0.094),
    new THREE.Vector3(0, -0.031, 0.095),
    new THREE.Vector3(0.006, -0.03, 0.094),
    new THREE.Vector3(0.018, -0.024, 0.086),
  ]);
  const lipLower = new THREE.Mesh(tg(new THREE.TubeGeometry(lowerLipCurve, 10, 0.0052, 6, false), false), lipMat);
  jawPivot.add(jaw, lipLower);

  const browRidge = new THREE.Mesh(tg(new THREE.SphereGeometry(0.064, 14, 10)), skinMat);
  browRidge.scale.set(1.18, 0.22, 0.75);
  browRidge.position.set(0, 0.148, 0.09);

  const noseBridge = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.009, 0.016, 0.056, 10)), skinMat);
  noseBridge.position.set(0, 0.118, 0.115);
  noseBridge.rotation.x = -0.34;
  const noseTip = new THREE.Mesh(tg(new THREE.SphereGeometry(0.013, 10, 8)), skinMat);
  noseTip.position.set(0, 0.096, 0.126);
  const nostrilGeo = tg(new THREE.SphereGeometry(0.0046, 5, 4), false);
  const nostrilL = new THREE.Mesh(nostrilGeo, socketMat);
  nostrilL.position.set(-0.0075, 0.091, 0.121);
  const nostrilR = nostrilL.clone();
  nostrilR.position.x = 0.0075;
  const philtrum = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.0032, 0.004, 0.014, 6)), skinMat);
  philtrum.position.set(0, 0.082, 0.109);

  const eyeGlobes: THREE.Group[] = [];
  const eyelidTopPivots: THREE.Group[] = [];
  const eyelidBotPivots: THREE.Group[] = [];
  const npcBrows: THREE.Mesh[] = [];

  const upperLidShellGeo = tg(
    new THREE.SphereGeometry(0.0154, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.52),
  );
  const lowerLidShellGeo = tg(
    new THREE.SphereGeometry(0.015, 10, 7, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.36),
  );
  const npcBrowGeo = tg(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.019, -0.002, 0),
        new THREE.Vector3(0, 0.003, 0.003),
        new THREE.Vector3(0.019, -0.002, -0.002),
      ]),
      7,
      role === 'zoryana' ? 0.0035 : 0.0052,
      5,
      false,
    ),
  );

  const cheekGeo = tg(new THREE.SphereGeometry(0.028, 12, 10));
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, skinMat);
    cheek.scale.set(0.9, 0.72, 0.94);
    cheek.position.set(sx * 0.048, 0.106, 0.088);

    const ear = new THREE.Mesh(tg(new THREE.TorusGeometry(0.019, 0.007, 6, 12, Math.PI * 1.4)), skinMat);
    ear.position.set(sx * 0.106, 0.115, -0.002);
    ear.rotation.set(0.14, sx * 1.25, sx * -0.4);

    // Expressive Eye Sockets + Pivotable Eye Globes + Spherical-Pivot Upper/Lower Eyelids + Arched Brows
    const socket = new THREE.Mesh(tg(new THREE.SphereGeometry(0.022, 10, 8), false), socketMat);
    socket.scale.set(1.1, 0.78, 0.7);
    socket.position.set(sx * 0.038, 0.132, 0.097);

    const eyeGlobe = new THREE.Group();
    eyeGlobe.position.set(sx * 0.038, 0.132, 0.106);

    const sclera = new THREE.Mesh(tg(new THREE.SphereGeometry(0.0135, 10, 8), false), scleraMat);
    sclera.scale.set(1.02, 0.92, 0.95);
    const iris = new THREE.Mesh(tg(new THREE.SphereGeometry(0.0086, 10, 8), false), irisMat);
    iris.position.set(0, 0, 0.0074);
    const pupil = new THREE.Mesh(tg(new THREE.SphereGeometry(0.0044, 8, 6), false), pupilMat);
    pupil.position.set(0, 0, 0.013);
    const cornea = new THREE.Mesh(tg(new THREE.SphereGeometry(0.0142, 10, 8), false), corneaMat);
    const catchlight = new THREE.Mesh(tg(new THREE.SphereGeometry(0.0021, 5, 4), false), catchlightMat);
    catchlight.position.set(0.0032, 0.0032, 0.0145);
    eyeGlobe.add(sclera, iris, pupil, cornea, catchlight);
    eyeGlobes.push(eyeGlobe);

    const eyelidTopPivot = new THREE.Group();
    eyelidTopPivot.position.set(sx * 0.038, 0.132, 0.106);
    const upperCap = new THREE.Mesh(upperLidShellGeo, skinMat);
    upperCap.scale.set(1.1, 1.0, 1.02);
    upperCap.rotation.z = sx * (role === 'zoryana' ? -0.04 : -0.08);
    eyelidTopPivot.add(upperCap);
    eyelidTopPivots.push(eyelidTopPivot);

    const eyelidBotPivot = new THREE.Group();
    eyelidBotPivot.position.set(sx * 0.038, 0.132, 0.106);
    const lowerCap = new THREE.Mesh(lowerLidShellGeo, skinMat);
    lowerCap.scale.set(1.08, 1.0, 1.0);
    eyelidBotPivot.add(lowerCap);
    eyelidBotPivots.push(eyelidBotPivot);

    const brow = new THREE.Mesh(npcBrowGeo, hairMat);
    brow.position.set(sx * 0.039, 0.151, 0.112);
    brow.rotation.z = sx * (role === 'zoryana' ? -0.08 : -0.14);
    npcBrows.push(brow);

    headGroup.add(cheek, ear, socket, eyeGlobe, eyelidTopPivot, eyelidBotPivot, brow);
  }

  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.068, 0.096),
    new THREE.Vector3(-0.007, 0.072, 0.105),
    new THREE.Vector3(0, 0.07, 0.106),
    new THREE.Vector3(0.007, 0.072, 0.105),
    new THREE.Vector3(0.02, 0.068, 0.096),
  ]);
  const lipUpper = new THREE.Mesh(tg(new THREE.TubeGeometry(upperLipCurve, 10, 0.0046, 6, false), false), lipMat);
  const npcCommissureGeo = tg(new THREE.SphereGeometry(0.0046, 5, 4), false);
  const npcCommL = new THREE.Mesh(npcCommissureGeo, socketMat);
  npcCommL.position.set(-0.019, 0.068, 0.096);
  const npcCommR = npcCommL.clone();
  npcCommR.position.x = 0.019;
  const npcMouthInterior = new THREE.Mesh(tg(new THREE.SphereGeometry(0.016, 10, 8), false), socketMat);
  npcMouthInterior.scale.set(1.2, 0.62, 0.7);
  npcMouthInterior.position.set(0, 0.063, 0.09);
  const npcTeethUpper = new THREE.Mesh(tg(new THREE.BoxGeometry(0.02, 0.0048, 0.007), false), toothMat);
  npcTeethUpper.position.set(0, 0.065, 0.098);
  headGroup.add(neck, cranium, browRidge, noseBridge, noseTip, nostrilL, nostrilR, philtrum, npcMouthInterior, npcTeethUpper, lipUpper, npcCommL, npcCommR);

  let mustacheL: THREE.Mesh | null = null;
  let mustacheR: THREE.Mesh | null = null;
  let namitkaTailL: THREE.Mesh | null = null;
  let namitkaTailR: THREE.Mesh | null = null;

  if (role === 'zoryana') {
    // Traditional Slavic Embroidered Ochipok Cap + Silver Kolty Temple Rings + Flowing Namitka + Auburn Braid
    const hairFront = new THREE.Mesh(tg(new THREE.SphereGeometry(0.128, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), hairMat);
    hairFront.position.set(0, 0.13, -0.005);
    hairFront.rotation.x = -0.35;

    const ochipok = new THREE.Mesh(tg(new THREE.SphereGeometry(0.138, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)), embroideryMat);
    ochipok.position.set(0, 0.136, -0.018);
    ochipok.rotation.x = -0.28;
    ochipok.castShadow = cast;

    // Dangling Slavic crescent Kolty temple rings
    for (const sx of [-1, 1]) {
      const kolt = new THREE.Mesh(tg(new THREE.TorusGeometry(0.022, 0.0045, 5, 10, Math.PI * 1.45)), brassMat);
      kolt.position.set(sx * 0.118, 0.092, 0.012);
      kolt.rotation.y = sx * 1.15;
      kolt.rotation.z = Math.PI * 0.25;
      const koltBead = new THREE.Mesh(tg(new THREE.SphereGeometry(0.008, 6, 5), false), amberMat);
      koltBead.position.set(sx * 0.12, 0.068, 0.014);
      headGroup.add(kolt, koltBead);
    }

    const namitkaMat = tm(linenMat.clone());
    namitkaMat.side = THREE.DoubleSide;
    namitkaTailL = new THREE.Mesh(tg(new THREE.PlaneGeometry(0.12, 0.38)), namitkaMat);
    namitkaTailL.position.set(-0.08, -0.05, -0.12);
    namitkaTailL.rotation.set(0.14, 0.35, -0.1);

    namitkaTailR = namitkaTailL.clone();
    namitkaTailR.position.x = 0.08;
    namitkaTailR.rotation.set(0.14, -0.35, 0.1);

    const braidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.03, 0.08, -0.115),
      new THREE.Vector3(0.055, -0.04, -0.14),
      new THREE.Vector3(0.06, -0.22, -0.135),
      new THREE.Vector3(0.05, -0.36, -0.115),
    ]);
    const braid = new THREE.Mesh(tg(new THREE.TubeGeometry(braidCurve, 14, 0.025, 7, false), false), hairMat);
    const ribbonBow = new THREE.Mesh(tg(new THREE.BoxGeometry(0.048, 0.022, 0.02)), woolMat);
    ribbonBow.position.set(0.052, -0.34, -0.115);
    headGroup.add(hairFront, ochipok, namitkaTailL, namitkaTailR, braid, ribbonBow);
  } else {
    // Elder Miroslav: Boyar Kubanka Fur Hat + Amber/Brass Brooch + Drooping Mustache + Jaw-Mounted Forked Elder Beard
    const hatCrown = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.112, 0.132, 0.11, 14)), woolMat);
    hatCrown.position.set(0, 0.22, -0.012);
    hatCrown.castShadow = cast;
    const hatCrease = new THREE.Mesh(tg(new THREE.BoxGeometry(0.09, 0.012, 0.14), false), socketMat);
    hatCrease.position.set(0, 0.275, -0.012);
    const hatFurBand = new THREE.Mesh(tg(new THREE.TorusGeometry(0.124, 0.045, 10, 18)), furMat);
    hatFurBand.rotation.x = Math.PI / 2;
    hatFurBand.position.set(0, 0.185, -0.01);
    hatFurBand.castShadow = cast;
    const hatBrooch = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.022, 0)), brassMat);
    hatBrooch.position.set(0, 0.19, 0.145);
    const hatBroochGem = new THREE.Mesh(tg(new THREE.SphereGeometry(0.01, 6, 5), false), amberMat);
    hatBroochGem.position.set(0, 0.19, 0.16);

    mustacheL = new THREE.Mesh(tg(new THREE.ConeGeometry(0.02, 0.078, 7)), hairMat);
    mustacheL.position.set(-0.028, 0.072, 0.114);
    mustacheL.rotation.z = 1.95;
    mustacheL.rotation.y = 0.25;
    mustacheR = mustacheL.clone();
    mustacheR.position.x = 0.028;
    mustacheR.rotation.z = -1.95;
    mustacheR.rotation.y = -0.25;

    const beardCore = new THREE.Mesh(tg(new THREE.ConeGeometry(0.076, 0.24, 10)), hairMat);
    beardCore.rotation.x = Math.PI - 0.16;
    beardCore.position.set(0, -0.122, 0.066);
    const beardForkGeo = tg(new THREE.ConeGeometry(0.032, 0.21, 7));
    for (const sx of [-1, 1]) {
      const bSide = new THREE.Mesh(tg(new THREE.ConeGeometry(0.038, 0.16, 7)), hairMat);
      bSide.rotation.x = Math.PI - 0.14;
      bSide.rotation.z = sx * 0.22;
      bSide.position.set(sx * 0.045, -0.082, 0.064);
      const bLock = new THREE.Mesh(beardForkGeo, hairMat);
      bLock.rotation.x = Math.PI - 0.18;
      bLock.rotation.z = sx * -0.14;
      bLock.position.set(sx * 0.025, -0.172, 0.076);
      jawPivot.add(bSide, bLock);
    }
    jawPivot.add(beardCore);
    headGroup.add(hatCrown, hatCrease, hatFurBand, hatBrooch, hatBroochGem, mustacheL, mustacheR);
  }

  const collarBrooch = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.034, 0)), brassMat);
  collarBrooch.position.set(0, 1.38 - 0.92, 0.232);

  // Move upper torso & ornamentation cleanly into chestGroup for natural spine sway & speech leaning
  torso.position.y -= 0.92;
  belt.position.y -= 0.92;
  buckle.position.y -= 0.92;
  shoulderDrape.position.y -= 0.92;
  chestGroup.add(torso, belt, buckle, collarBrooch, shoulderDrape, headGroup);
  for (const child of [...pivot.children]) {
    if (
      child !== skirt &&
      child !== hemEmbroidery &&
      child !== upperBody &&
      child.position.y > 0.85
    ) {
      child.position.y -= 0.92;
      chestGroup.add(child);
    }
  }
  pivot.add(skirt, hemEmbroidery);

  // Held Prop: Zoryana Wrought-Iron & Amber Cage Lantern (in right hand) / Miroslav Carved Zbruch Volkhv Staff
  let lantern: THREE.Group | null = null;
  let staffCharmPivot: THREE.Group | null = null;
  let lanternHalo: THREE.Mesh | null = null;
  if (role === 'zoryana') {
    const lanternCoreMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0xffd27a,
        emissive: 0xf28c28,
        emissiveIntensity: 2.35,
        roughness: 0.2,
      }),
    );
    const lanternHaloMat = tm(
      new THREE.MeshBasicMaterial({
        color: 0xf5a642,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lantern = new THREE.Group();
    lantern.position.set(0.01, -0.02, 0.04);
    const ring = new THREE.Mesh(tg(new THREE.TorusGeometry(0.025, 0.005, 5, 10)), brassMat);
    ring.position.y = 0.015;
    const cap = new THREE.Mesh(tg(new THREE.ConeGeometry(0.056, 0.045, 6), false), ironMat);
    cap.position.y = -0.025;
    const glass = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.034, 0.032, 0.085, 6), false), lanternCoreMat);
    glass.position.y = -0.082;
    lanternHalo = new THREE.Mesh(tg(new THREE.SphereGeometry(0.11, 10, 8), false), lanternHaloMat);
    lanternHalo.position.y = -0.082;
    const base = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.048, 0.036, 0.024, 6), false), ironMat);
    base.position.y = -0.13;
    const barGeo = tg(new THREE.CylinderGeometry(0.004, 0.004, 0.095, 4), false);
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2;
      const bar = new THREE.Mesh(barGeo, ironMat);
      bar.position.set(Math.cos(a) * 0.042, -0.08, Math.sin(a) * 0.042);
      lantern.add(bar);
    }
    lantern.add(ring, cap, glass, lanternHalo, base);
    npcArms[1].wrist.add(lantern);
  } else {
    const staffCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.02, 0.2),
      new THREE.Vector3(-0.33, 0.56, 0.21),
      new THREE.Vector3(-0.35, 1.18, 0.19),
      new THREE.Vector3(-0.34, 1.68, 0.21),
    ]);
    const staff = new THREE.Mesh(tg(new THREE.TubeGeometry(staffCurve, 14, 0.022, 7, false)), leatherMat);
    staff.castShadow = cast;
    const brassFerule = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.025, 0.018, 0.08, 8)), brassMat);
    brassFerule.position.set(-0.34, 0.04, 0.2);
    const runeCollar = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.027, 0.027, 0.065, 8)), embroideryMat);
    runeCollar.position.set(-0.344, 1.38, 0.198);
    const carvedFinial = new THREE.Mesh(tg(new THREE.BoxGeometry(0.074, 0.14, 0.074)), brassMat);
    carvedFinial.position.set(-0.34, 1.75, 0.21);
    const finialFaceGeo = tg(new THREE.BoxGeometry(0.038, 0.056, 0.012), false);
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2;
      const face = new THREE.Mesh(finialFaceGeo, ironMat);
      face.position.set(-0.34 + Math.sin(a) * 0.038, 1.755, 0.21 + Math.cos(a) * 0.038);
      face.rotation.y = a;
      pivot.add(face);
    }
    const finialCap = new THREE.Mesh(tg(new THREE.ConeGeometry(0.058, 0.064, 4), false), ironMat);
    finialCap.position.set(-0.34, 1.85, 0.21);
    finialCap.rotation.y = Math.PI / 4;
    staffCharmPivot = new THREE.Group();
    staffCharmPivot.position.set(-0.31, 1.67, 0.22);
    const charmCord = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 4)), leatherMat);
    charmCord.position.y = -0.04;
    const staffCharm = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.026, 0), false), amberMat);
    staffCharm.position.y = -0.09;
    staffCharmPivot.add(charmCord, staffCharm);
    pivot.add(staff, brassFerule, runeCollar, carvedFinial, finialCap, staffCharmPivot);
  }

  // Bespoke 3D Accessories per Named Character Variant
  if (variant === 'doroga') {
    // Blacksmith leather apron + brass buckle strap + forged iron tongs & hammer at belt
    const smithApron = new THREE.Mesh(tg(new THREE.BoxGeometry(0.36, 0.72, 0.04)), leatherMat);
    smithApron.position.set(0, -0.05, 0.2);
    smithApron.castShadow = cast;
    const apronStrap = new THREE.Mesh(tg(new THREE.BoxGeometry(0.38, 0.04, 0.045), false), ironMat);
    apronStrap.position.set(0, 0.29, 0.2);
    const hammerHandle = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6)), leatherMat);
    hammerHandle.position.set(0.24, -0.02, 0.14);
    hammerHandle.rotation.z = 0.24;
    const hammerHead = new THREE.Mesh(tg(new THREE.BoxGeometry(0.11, 0.05, 0.055), false), ironMat);
    hammerHead.position.set(0.21, 0.14, 0.14);
    const tongs = new THREE.Mesh(tg(new THREE.BoxGeometry(0.025, 0.28, 0.02)), brassMat);
    tongs.position.set(-0.22, -0.03, 0.16);
    tongs.rotation.z = -0.18;
    chestGroup.add(smithApron, apronStrap, hammerHandle, hammerHead, tongs);
  } else if (variant === 'wanderer') {
    // Birchbark backpack + rolled bedroll + wide-brimmed traveler felt hat + brass compass charm
    const pack = new THREE.Mesh(tg(new THREE.BoxGeometry(0.32, 0.42, 0.18)), leatherMat);
    pack.position.set(0, 0.22, -0.25);
    pack.castShadow = cast;
    const packStrap = new THREE.Mesh(tg(new THREE.BoxGeometry(0.33, 0.04, 0.19)), embroideryMat);
    packStrap.position.set(0, 0.28, -0.25);
    const bedroll = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 8)), shawlMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.46, -0.25);
    const hatBrim = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.23, 0.25, 0.02, 14)), leatherMat);
    hatBrim.position.set(0, 0.26, -0.01);
    hatBrim.rotation.x = -0.08;
    const compass = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 10)), brassMat);
    compass.rotation.x = Math.PI / 2;
    compass.position.set(0.08, 0.28, 0.235);
    headGroup.add(hatBrim);
    chestGroup.add(pack, packStrap, bedroll, compass);
  } else if (variant === 'well_children') {
    // Wooden stave well bucket + carved birch toy horse + warm embroidered neckerchief
    const bucket = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10)), leatherMat);
    bucket.position.set(-0.46, 0.14, 0.22);
    bucket.castShadow = cast;
    const bucketRim = new THREE.Mesh(tg(new THREE.TorusGeometry(0.175, 0.014, 6, 12), false), ironMat);
    bucketRim.rotation.x = Math.PI / 2;
    bucketRim.position.set(-0.46, 0.25, 0.22);
    const neckerchief = new THREE.Mesh(tg(new THREE.ConeGeometry(0.09, 0.14, 6)), embroideryMat);
    neckerchief.rotation.x = Math.PI - 0.18;
    neckerchief.position.set(0, 0.36, 0.19);
    const toyHorse = new THREE.Mesh(tg(new THREE.BoxGeometry(0.14, 0.09, 0.05)), brassMat);
    toyHorse.position.set(-0.34, 0.05, 0.36);
    toyHorse.rotation.y = 0.55;
    chestGroup.add(neckerchief);
    root.add(bucket, bucketRim, toyHorse);
  } else if (variant === 'fox_law') {
    // Russet fox stole + pointed fur ears + brass scales of justice + law decree scroll
    const foxStole = new THREE.Mesh(tg(new THREE.TorusGeometry(0.24, 0.055, 8, 16)), furMat);
    foxStole.rotation.x = Math.PI / 2;
    foxStole.position.set(0, 0.48, 0.02);
    for (const s of [-1, 1]) {
      const foxEar = new THREE.Mesh(tg(new THREE.ConeGeometry(0.04, 0.1, 5)), shawlMat);
      foxEar.position.set(s * 0.085, 0.245, -0.01);
      foxEar.rotation.z = -s * 0.26;
      headGroup.add(foxEar);
    }
    const scaleBeam = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6)), brassMat);
    scaleBeam.rotation.z = Math.PI / 2;
    scaleBeam.position.set(0.24, 0.06, 0.2);
    const panL = new THREE.Mesh(tg(new THREE.ConeGeometry(0.045, 0.03, 6)), brassMat);
    panL.position.set(0.14, 0.01, 0.2);
    const panR = panL.clone();
    panR.position.set(0.34, 0.01, 0.2);
    const decreeScroll = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 8)), linenMat);
    decreeScroll.position.set(-0.22, 0.02, 0.16);
    decreeScroll.rotation.set(0.3, 0.2, -0.3);
    chestGroup.add(foxStole, scaleBeam, panL, panR, decreeScroll);
  } else if (variant === 'yaga') {
    // Crooked horned bog horns + hooked beak-nose accent + bone/amber beads + feather shoulder fetish
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(tg(new THREE.ConeGeometry(0.032, 0.2, 6)), linenMat);
      horn.position.set(s * 0.11, 0.23, 0.02);
      horn.rotation.z = -s * 0.42;
      horn.rotation.x = 0.15;
      const feather = new THREE.Mesh(tg(new THREE.BoxGeometry(0.024, 0.16, 0.01), false), ironMat);
      feather.position.set(s * 0.24, 0.36, 0.06);
      feather.rotation.z = s * 0.35;
      headGroup.add(horn);
      chestGroup.add(feather);
    }
    const skullCharm = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.045, 0)), linenMat);
    skullCharm.position.set(0, 0.34, 0.24);
    const noseHook = new THREE.Mesh(tg(new THREE.ConeGeometry(0.013, 0.042, 5)), skinMat);
    noseHook.rotation.x = Math.PI * 0.65;
    noseHook.position.set(0, 0.095, 0.132);
    headGroup.add(noseHook);
    chestGroup.add(skullCharm);
  }

  let smoothLookYaw = 0;
  let smoothTalk = 0;
  let lastElapsed = 0;
  let staticFingersApplied = false;
  const _npcFaceIn: FacialExpressionInput = {
    elapsed: 0,
    seedOffset: role === 'zoryana' ? 0.7 : 3.4,
    isTalking: false,
    attackPhase: 'idle',
    attackHeavy: false,
    castingSign: null,
    activeAbility: null,
    hurtFlash: false,
    isDashing: false,
    isGrounded: true,
    waterDepth: 0,
  };
  const _npcFaceOut: FacialExpressionOutput = {
    topLidDrop: 0,
    botLidLift: 0,
    eyeSquint: 0,
    browFurrow: 0,
    browRaise: 0,
    jawOpen: 0,
    lipSpread: 0,
    lipCornerPull: 0,
    lipPucker: 0,
  };

  return {
    root,
    update(elapsed, extra) {
      if (!root.visible) return;
      const dt = Math.min(0.1, Math.max(0.008, elapsed - lastElapsed));
      lastElapsed = elapsed;
      const t = elapsed + (role === 'zoryana' ? 0 : 1.5);
      const isTalking = Boolean(extra?.isTalking);
      const lodFar = Boolean(extra?.lodFar);
      smoothTalk = expDamp(smoothTalk, isTalking ? 1 : 0, 8, dt);

      const breath = Math.sin(t * 1.7);
      const weightShift = Math.sin(t * 0.58);
      pivot.position.y = breath * 0.01;
      pivot.position.x = weightShift * 0.014;
      pivot.rotation.z = weightShift * 0.018;

      upperBody.rotation.x = 0.02 + breath * 0.012 + smoothTalk * Math.sin(elapsed * 2.6) * 0.04;
      upperBody.rotation.z = -weightShift * 0.015 + Math.sin(t * 0.85) * 0.016;
      chestGroup.rotation.x = breath * 0.014;

      const desiredYaw =
        extra?.lookAtHeroYaw !== undefined
          ? Math.max(-0.68, Math.min(0.68, extra.lookAtHeroYaw))
          : Math.sin(elapsed * 0.7) * 0.16;
      smoothLookYaw = expDamp(smoothLookYaw, desiredYaw, 8, dt);
      chestGroup.rotation.y = smoothLookYaw * 0.28;
      headGroup.rotation.y = smoothLookYaw * 0.72;
      headGroup.rotation.x = (breath * 0.02) + smoothTalk * Math.sin(elapsed * 3.8) * 0.06;

      // Far-LOD skips fine eye/eyelid/brow/lip/3-phalanx finger updates past 18m
      if (!lodFar) {
        _npcFaceIn.elapsed = elapsed;
        _npcFaceIn.isTalking = isTalking;
        const face = evaluateFacialExpression(_npcFaceIn, _npcFaceOut);

        const saccadeX = Math.sin(elapsed * 2.1 + (role === 'zoryana' ? 0.5 : 2.1)) * 0.04;
        const eyeYaw = Math.max(-0.32, Math.min(0.32, (desiredYaw - headGroup.rotation.y) * 0.75 + saccadeX));
        for (let i = 0; i < 2; i++) {
          const sx = i === 0 ? -1 : 1;
          eyeGlobes[i].rotation.y = eyeYaw;
          eyeGlobes[i].rotation.x = -headGroup.rotation.x * 0.5;
          eyelidTopPivots[i].rotation.x = -0.3 + face.topLidDrop * 1.02;
          eyelidBotPivots[i].rotation.x = 0.22 - face.botLidLift * 0.5;
          npcBrows[i].position.y = 0.151 + face.browRaise * 0.0055 * smoothTalk;
          npcBrows[i].rotation.z = sx * ((role === 'zoryana' ? -0.08 : -0.14) + face.browRaise * 0.08 * smoothTalk);
        }

        const jawOpen = face.jawOpen * smoothTalk;
        jawPivot.rotation.x = jawOpen * 0.24;
        lipUpper.position.y = face.lipSpread * 0.0025 * smoothTalk;
        lipUpper.scale.x = 1 + face.lipSpread * 0.1 * smoothTalk;
        lipLower.scale.x = 1 + face.lipSpread * 0.12 * smoothTalk;
        npcCommL.position.set(-0.019 - face.lipSpread * 0.002 * smoothTalk, 0.068 + face.lipCornerPull * 0.004, 0.096);
        npcCommR.position.set(0.019 + face.lipSpread * 0.002 * smoothTalk, 0.068 + face.lipCornerPull * 0.004, 0.096);
        if (mustacheL && mustacheR) {
          mustacheL.position.y = 0.072 + jawOpen * 0.0025;
          mustacheR.position.y = 0.072 + jawOpen * 0.0025;
        }
        if (namitkaTailL && namitkaTailR) {
          const breeze = Math.sin(elapsed * 2.1) * 0.05;
          namitkaTailL.rotation.x = 0.14 + breeze;
          namitkaTailR.rotation.x = 0.14 - breeze * 0.8;
        }
      }

      // Clavicle + Arm + 3-Phalanx Finger Gestures
      if (role === 'zoryana') {
        npcArms[0].clavicle.rotation.z = -(breath * 0.02 + smoothTalk * 0.06);
        npcArms[1].clavicle.rotation.z = breath * 0.02;

        npcArms[0].shoulder.rotation.x = -0.14 - smoothTalk * (0.28 + Math.sin(elapsed * 2.7) * 0.12);
        npcArms[0].shoulder.rotation.z = 0.05 + smoothTalk * 0.08;
        npcArms[0].elbow.rotation.x = -0.58 - smoothTalk * (0.35 + Math.cos(elapsed * 3.4) * 0.16);
        npcArms[0].wrist.rotation.x = smoothTalk * Math.sin(elapsed * 4.2) * 0.22;
        npcArms[0].wrist.rotation.z = smoothTalk * 0.18;

        npcArms[1].shoulder.rotation.x = -0.26 + Math.sin(t * 1.3) * 0.04;
        npcArms[1].elbow.rotation.x = -0.68 + Math.cos(t * 1.5) * 0.05;
        npcArms[1].wrist.rotation.x = 0.45;
        if (lantern) {
          lantern.rotation.z = Math.sin(t * 1.9) * 0.06;
          lantern.rotation.x = Math.cos(t * 1.5) * 0.04;
        }
        if (!lodFar && (!staticFingersApplied || smoothTalk > 0.002)) {
          for (let f = 0; f < 4; f++) {
            const gest = smoothTalk * (0.18 + Math.sin(elapsed * 4.4 + f * 0.55) * 0.25);
            const pRot = 0.38 - gest;
            npcArms[0].fingers[f].prox.rotation.x = pRot;
            npcArms[0].fingers[f].mid.rotation.x = pRot * 0.86;
            npcArms[0].fingers[f].dist.rotation.x = 0.35 - gest * 0.8;
            npcArms[1].fingers[f].prox.rotation.x = 0.92;
            npcArms[1].fingers[f].mid.rotation.x = 0.88;
            npcArms[1].fingers[f].dist.rotation.x = 0.85;
          }
          npcArms[0].thumb.rotation.x = -0.22;
          npcArms[0].thumbDist.rotation.x = 0.2;
          npcArms[1].thumb.rotation.x = 0.55;
          npcArms[1].thumbDist.rotation.x = 0.48;
          staticFingersApplied = smoothTalk <= 0.002;
        }
      } else {
        npcArms[0].clavicle.rotation.z = -breath * 0.02 + smoothTalk * 0.025;
        npcArms[1].clavicle.rotation.z = breath * 0.02 + smoothTalk * 0.08;

        npcArms[0].shoulder.rotation.x = -0.22 + Math.sin(t * 1.1) * 0.03 + smoothTalk * 0.04;
        npcArms[0].elbow.rotation.x = -0.72 + Math.cos(t * 1.3) * 0.035;
        npcArms[0].wrist.rotation.x = Math.sin(t * 1.1) * 0.04;
        npcArms[0].wrist.rotation.z = -0.12;

        npcArms[1].shoulder.rotation.x = -0.14 - smoothTalk * (0.36 + Math.sin(elapsed * 2.4) * 0.14);
        npcArms[1].shoulder.rotation.z = -0.06 - smoothTalk * 0.11;
        npcArms[1].elbow.rotation.x = -0.52 - smoothTalk * (0.44 + Math.cos(elapsed * 3.1) * 0.18);
        npcArms[1].wrist.rotation.x = smoothTalk * Math.cos(elapsed * 3.6) * 0.24;
        npcArms[1].wrist.rotation.z = -smoothTalk * (0.16 + Math.sin(elapsed * 2.2) * 0.08);
        if (!lodFar && (!staticFingersApplied || smoothTalk > 0.002)) {
          for (let f = 0; f < 4; f++) {
            npcArms[0].fingers[f].prox.rotation.x = 0.94;
            npcArms[0].fingers[f].mid.rotation.x = 0.88;
            npcArms[0].fingers[f].dist.rotation.x = 0.86;

            const gest = smoothTalk * (0.22 + Math.sin(elapsed * 3.9 + f * 0.55) * 0.25);
            const pRot = Math.max(0.05, 0.42 - gest);
            npcArms[1].fingers[f].prox.rotation.x = pRot;
            npcArms[1].fingers[f].prox.rotation.z = smoothTalk * (f - 1.5) * 0.055;
            npcArms[1].fingers[f].mid.rotation.x = pRot * 0.84;
            npcArms[1].fingers[f].dist.rotation.x = Math.max(0.04, 0.38 - gest * 0.75);
          }
          npcArms[0].thumb.rotation.x = 0.52;
          npcArms[0].thumbDist.rotation.x = 0.46;
          npcArms[1].thumb.rotation.x = -0.22 + smoothTalk * Math.sin(elapsed * 3.1) * 0.08;
          npcArms[1].thumbDist.rotation.x = 0.18;
          staticFingersApplied = smoothTalk <= 0.002;
        }
      }

      if (lantern) {
        lantern.rotation.z = Math.sin(elapsed * 2.3) * 0.14;
        lantern.rotation.x = Math.cos(elapsed * 1.7) * 0.06;
        if (lanternHalo) {
          lanternHalo.scale.setScalar(0.95 + Math.sin(elapsed * 6.8) * 0.09);
        }
      }
      if (staffCharmPivot) {
        staffCharmPivot.rotation.z = Math.sin(elapsed * 2.1 + smoothTalk) * (0.1 + smoothTalk * 0.12);
        staffCharmPivot.rotation.x = Math.cos(elapsed * 1.6) * 0.06;
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

/**
 * Single-material Fresnel + Noise + Vertical Dissolve Nav Spirit Echo Visual
 * (hollow hooded/horned apparition, tattered flowing cloak, antler crown, pulsing crystal heart, orbiting wisps).
 */
export function createSpiritEchoVisual(seedOffset = 0): {
  root: THREE.Group;
  setDiscovered(discovered: boolean): void;
  update(elapsed: number, senseActive: boolean): void;
  dispose(): void;
} {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };

  const uniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0.65 },
  };

  const robeMat = tm(
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        varying vec2 vUv;
        varying float vWorldY;
        void main() {
          vUv = uv;
          vec3 p = position;
          float swayMask = clamp(1.0 - (p.y + 0.2) * 0.55, 0.0, 1.0);
          p.x += sin(uTime * 2.1 + p.y * 3.4) * 0.08 * swayMask;
          p.z += cos(uTime * 1.7 + p.y * 2.9) * 0.07 * swayMask;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          vWorldY = p.y;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        varying vec2 vUv;
        varying float vWorldY;
        void main() {
          float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.1);
          float noise = sin(vUv.x * 26.0 + uTime * 2.2) * cos(vUv.y * 20.0 - uTime * 1.6) * 0.5 + 0.5;
          float bottomFade = smoothstep(-0.08, 0.58 + noise * 0.22, vWorldY);
          vec3 coreCol = vec3(0.06, 0.22, 0.18);
          vec3 rimCol = vec3(0.28, 0.96, 0.68);
          vec3 finalCol = mix(coreCol, rimCol, clamp(fresnel * 1.35 + noise * 0.22, 0.0, 1.0));
          float alpha = bottomFade * (0.24 + fresnel * 0.72) * uIntensity;
          if (alpha < 0.03) discard;
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
    }),
  );

  const shroudPoints = [
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.32, 0.45),
    new THREE.Vector2(0.24, 0.95),
    new THREE.Vector2(0.29, 1.32),
    new THREE.Vector2(0.18, 1.62),
    new THREE.Vector2(0.12, 1.85),
    new THREE.Vector2(0.01, 1.94),
  ];
  const shroud = new THREE.Mesh(tg(new THREE.LatheGeometry(shroudPoints, 14)), robeMat);
  shroud.position.y = 0.18;

  // Spectral arms + finger wisps + ribcage silhouette + branching antler crown + tattered trailing ribbons
  const ribCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 1.32, 0.12),
    new THREE.Vector3(0.0, 1.28, 0.21),
    new THREE.Vector3(0.18, 1.32, 0.12),
  ]);
  shroud.add(new THREE.Mesh(tg(new THREE.TubeGeometry(ribCurve, 10, 0.022, 5, false)), robeMat));
  const ribCurveLow = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.16, 1.18, 0.12),
    new THREE.Vector3(0.0, 1.15, 0.2),
    new THREE.Vector3(0.16, 1.18, 0.12),
  ]);
  shroud.add(new THREE.Mesh(tg(new THREE.TubeGeometry(ribCurveLow, 10, 0.018, 5, false)), robeMat));

  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.2, 1.35, 0.05),
      new THREE.Vector3(s * 0.38, 1.18, 0.25),
      new THREE.Vector3(s * 0.3, 1.08, 0.48),
    ]);
    const arm = new THREE.Mesh(tg(new THREE.TubeGeometry(curve, 8, 0.045, 6, false)), robeMat);
    // Spectral reaching claw-finger wisps
    for (let f = -1; f <= 1; f++) {
      const fCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.3, 1.08, 0.48),
        new THREE.Vector3(s * (0.29 + f * 0.025), 1.04 + f * 0.015, 0.6),
      ]);
      shroud.add(new THREE.Mesh(tg(new THREE.TubeGeometry(fCurve, 4, 0.01, 4, false)), robeMat));
    }
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.08, 1.82, 0.0),
      new THREE.Vector3(s * 0.22, 2.02, -0.04),
      new THREE.Vector3(s * 0.16, 2.22, 0.05),
    ]);
    const horn = new THREE.Mesh(tg(new THREE.TubeGeometry(hornCurve, 7, 0.018, 5, false)), robeMat);
    const hornTine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.18, 2.0, -0.02),
      new THREE.Vector3(s * 0.31, 2.08, 0.06),
    ]);
    const tine = new THREE.Mesh(tg(new THREE.TubeGeometry(hornTine, 5, 0.011, 4, false)), robeMat);
    const tendrilCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.22, 1.25, -0.14),
      new THREE.Vector3(s * 0.32, 0.85, -0.24),
      new THREE.Vector3(s * 0.24, 0.42, -0.32),
    ]);
    const tendril = new THREE.Mesh(tg(new THREE.TubeGeometry(tendrilCurve, 7, 0.025, 5, false)), robeMat);
    shroud.add(arm, horn, tine, tendril);
  }
  root.add(shroud);

  const crystalMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x76ffd0,
      emissive: 0x38e89e,
      emissiveIntensity: 2.6,
      roughness: 0.15,
    }),
  );
  const heartCrystal = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.1, 0)), crystalMat);
  heartCrystal.scale.set(0.85, 1.35, 0.85);
  heartCrystal.position.set(0, 1.32, 0.18);
  const eyeL = new THREE.Mesh(tg(new THREE.SphereGeometry(0.018, 5, 5)), crystalMat);
  eyeL.position.set(-0.045, 1.72, 0.14);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.045;
  root.add(heartCrystal, eyeL, eyeR);

  const tendrilPivots: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const tp = new THREE.Group();
    tp.position.set((i === 0 ? -1 : 1) * 0.22, 1.38, -0.14);
    const ribbonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3((i === 0 ? -1 : 1) * 0.11, -0.42, -0.12),
      new THREE.Vector3((i === 0 ? -1 : 1) * 0.04, -0.84, -0.22),
    ]);
    tp.add(new THREE.Mesh(tg(new THREE.TubeGeometry(ribbonCurve, 7, 0.022, 5, false)), robeMat));
    shroud.add(tp);
    tendrilPivots.push(tp);
  }

  // Ground Nav sigil projection ring + counter-rotating spectral halo sigil behind antlers
  const sigilRingMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0x3be8a0,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const groundSigil = new THREE.Mesh(tg(new THREE.RingGeometry(0.42, 0.56, 20)), sigilRingMat);
  groundSigil.rotation.x = -Math.PI / 2;
  groundSigil.position.y = 0.04;
  const backHalo = new THREE.Mesh(tg(new THREE.TorusGeometry(0.32, 0.012, 6, 18, Math.PI * 1.35)), crystalMat);
  backHalo.position.set(0, 1.88, -0.08);
  shroud.add(backHalo);
  root.add(groundSigil);

  const wispGeo = tg(new THREE.SphereGeometry(0.026, 5, 5));
  const wisps: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const w = new THREE.Mesh(wispGeo, crystalMat);
    root.add(w);
    wisps.push(w);
  }

  let isDiscovered = false;
  return {
    root,
    setDiscovered(discovered) {
      isDiscovered = discovered;
    },
    update(elapsed, senseActive) {
      if (!root.visible) return;
      const t = elapsed + seedOffset;
      uniforms.uTime.value = t;
      const targetInt = isDiscovered ? 1.15 : senseActive ? 0.98 : 0.42;
      uniforms.uIntensity.value += (targetInt - uniforms.uIntensity.value) * 0.1;

      const hoverY = Math.sin(t * 1.9) * 0.09;
      shroud.position.y = 0.2 + hoverY;
      heartCrystal.position.y = 1.32 + hoverY;
      heartCrystal.rotation.y = t * 1.4;
      backHalo.rotation.z = -t * 0.85;
      groundSigil.rotation.z = t * 0.55;
      sigilRingMat.opacity = (isDiscovered ? 0.48 : senseActive ? 0.38 : 0.16) + Math.sin(t * 3.1) * 0.08;
      crystalMat.emissiveIntensity = (isDiscovered ? 2.9 : senseActive ? 2.5 : 1.1) + Math.sin(t * 4.2) * 0.4;

      for (let tpIdx = 0; tpIdx < tendrilPivots.length; tpIdx++) {
        tendrilPivots[tpIdx].rotation.x = 0.12 + Math.sin(t * 2.3 + tpIdx * 1.7) * 0.14;
      }
      for (let i = 0; i < wisps.length; i++) {
        const a = t * 1.4 + (i * Math.PI * 2) / wisps.length;
        const r = 0.48 + Math.sin(t * 1.7 + i) * 0.14;
        wisps[i].position.set(Math.cos(a) * r, 0.9 + Math.sin(t * 2.5 + i * 1.3) * 0.45, Math.sin(a) * r);
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function createDrownerVisual(contactShadowTex: THREE.Texture, seedPhase = 0, isSoftwareGl = false): SimpleVisualActor {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };

  const shadow = new THREE.Mesh(
    tg(new THREE.CircleGeometry(0.75, 18)),
    tm(new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.72 })),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const skinMat = tm(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x2a4b4d,
        roughness: 0.26,
        metalness: 0.08,
        flatShading: true,
      }),
      { colorHex: 0x5be0c4, strength: 0.36, power: 2.35 },
    ),
  );
  const finMat = tm(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x3b6a64,
        roughness: 0.42,
        flatShading: true,
      }),
      { colorHex: 0x62d9b8, strength: 0.28, power: 2.6 },
    ),
  );
  const barnacleMat = tm(new THREE.MeshStandardMaterial({ color: 0x8f8a74, roughness: 0.86, flatShading: true }));
  const fangMat = tm(new THREE.MeshStandardMaterial({ color: 0xd6cfb8, roughness: 0.42 }));
  const eyeMat = tm(
    new THREE.MeshStandardMaterial({ color: 0x99f2c8, emissive: 0x4de6a8, emissiveIntensity: 2.5 }),
  );

  const pivot = new THREE.Group();
  root.add(pivot);

  const torso = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.17, 0.12, 0.62, 7)), skinMat);
  torso.position.set(0, 0.78, 0.08);
  torso.rotation.x = 0.42;
  torso.castShadow = !isSoftwareGl;
  torso.receiveShadow = !isSoftwareGl;

  // Knobby spinal vertebrae ridge along hunched back
  const spineGeo = tg(new THREE.ConeGeometry(0.032, 0.11, 4));
  for (let sp = 0; sp < 4; sp++) {
    const vert = new THREE.Mesh(spineGeo, finMat);
    vert.position.set(0, 0.66 + sp * 0.11, -0.07 + sp * 0.025);
    vert.rotation.x = -0.82;
    pivot.add(vert);
  }

  const dorsalFin = new THREE.Mesh(tg(new THREE.ConeGeometry(0.06, 0.38, 4)), finMat);
  dorsalFin.position.set(0, 0.92, -0.08);
  dorsalFin.rotation.x = -0.6;
  dorsalFin.castShadow = !isSoftwareGl;

  const head = new THREE.Mesh(tg(new THREE.DodecahedronGeometry(0.13, 0)), skinMat);
  head.position.set(0, 1.12, 0.25);
  head.scale.set(0.85, 0.95, 1.15);
  head.castShadow = !isSoftwareGl;
  head.receiveShadow = !isSoftwareGl;

  // Protruding snout-jaw + snapped river fangs + lateral flared gill frills
  const lowerJaw = new THREE.Mesh(tg(new THREE.BoxGeometry(0.12, 0.06, 0.12)), skinMat);
  lowerJaw.position.set(0, 1.03, 0.31);
  lowerJaw.rotation.x = 0.16;
  const fangGeo = tg(new THREE.ConeGeometry(0.012, 0.048, 4));
  for (const s of [-1, 1]) {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.position.set(s * 0.036, 1.065, 0.36);
    const cheekGill = new THREE.Mesh(tg(new THREE.ConeGeometry(0.042, 0.16, 4)), finMat);
    cheekGill.position.set(s * 0.13, 1.1, 0.21);
    cheekGill.rotation.z = -s * 1.1;
    cheekGill.rotation.y = -s * 0.4;
    pivot.add(fang, cheekGill);
  }
  const barnacleA = new THREE.Mesh(tg(new THREE.ConeGeometry(0.036, 0.06, 5)), barnacleMat);
  barnacleA.position.set(0.15, 0.96, 0.12);
  barnacleA.rotation.z = -0.6;
  const barnacleB = new THREE.Mesh(tg(new THREE.ConeGeometry(0.028, 0.05, 5)), barnacleMat);
  barnacleB.position.set(0.11, 0.91, 0.08);
  barnacleB.rotation.z = -0.75;
  pivot.add(lowerJaw, barnacleA, barnacleB);

  const legs: THREE.Group[] = [];
  const knees: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const legHip = new THREE.Group();
    legHip.position.set(s * 0.13, 0.54, -0.02);
    const thigh = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.062, 0.048, 0.28, 6)), skinMat);
    thigh.position.y = -0.14;
    thigh.castShadow = !isSoftwareGl;
    const knee = new THREE.Group();
    knee.position.set(0, -0.27, 0);
    const shin = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.046, 0.032, 0.28, 6)), skinMat);
    shin.position.y = -0.14;
    shin.castShadow = !isSoftwareGl;
    knee.add(shin);
    legHip.add(thigh, knee);
    legs.push(legHip);
    knees.push(knee);

    const armGrp = new THREE.Group();
    armGrp.position.set(s * 0.22, 0.92, 0.16);
    const upperArm = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.048, 0.038, 0.29, 6)), skinMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = !isSoftwareGl;
    const elbowGrp = new THREE.Group();
    elbowGrp.position.set(0, -0.27, 0);
    const forearm = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.036, 0.026, 0.28, 6)), skinMat);
    forearm.position.y = -0.14;
    forearm.castShadow = !isSoftwareGl;
    elbowGrp.add(forearm);
    // 3 webbed river-claw digits per hand
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(tg(new THREE.ConeGeometry(0.011, 0.09, 4)), finMat);
      claw.position.set(c * 0.02, -0.31, 0.02);
      claw.rotation.x = Math.PI + 0.35;
      claw.rotation.z = -c * 0.18;
      elbowGrp.add(claw);
    }
    armGrp.add(upperArm, elbowGrp);
    arms.push(armGrp);
    elbows.push(elbowGrp);

    const eye = new THREE.Mesh(tg(new THREE.SphereGeometry(0.02, 5, 5)), eyeMat);
    eye.position.set(s * 0.055, 1.14, 0.35);
    pivot.add(legHip, armGrp, eye);
  }
  const raggedWrap = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.18, 0.22, 0.24, 8)), finMat);
  raggedWrap.position.set(0, 0.52, 0.02);
  raggedWrap.castShadow = !isSoftwareGl;
  // Dripping swaying river kelp rag strips hanging around waist
  const kelpStrips: THREE.Mesh[] = [];
  const kelpGeo = tg(new THREE.BoxGeometry(0.06, 0.32, 0.016));
  for (let k = 0; k < 3; k++) {
    const strip = new THREE.Mesh(kelpGeo, finMat);
    strip.position.set((k - 1) * 0.14, 0.34, k === 1 ? -0.16 : 0.12);
    pivot.add(strip);
    kelpStrips.push(strip);
  }
  for (let b = 0; b < 3; b++) {
    const gill = new THREE.Mesh(tg(new THREE.ConeGeometry(0.035, 0.14, 4)), finMat);
    gill.position.set((b - 1) * 0.1, 1.0 + Math.abs(b - 1) * 0.05, 0.1);
    gill.rotation.x = -0.7;
    gill.rotation.z = (b - 1) * -0.4;
    pivot.add(gill);
  }
  pivot.add(torso, dorsalFin, head, raggedWrap);

  let lastFlashMode = -1;
  let lastWindup = false;

  return {
    root,
    update(elapsed, extra) {
      if (!root.visible) return;
      const lodFar = Boolean(extra?.lodFar);
      const speed = extra?.moveSpeed ?? 0;
      const stridePhase = extra?.stridePhase ?? elapsed * 2.5;
      const strideAmp = lodFar ? 0 : Math.min(1, speed * 0.35 + (extra?.isTurningInPlace ? 0.55 : 0));
      const swing = strideAmp > 0 ? Math.sin(stridePhase) * 0.65 * strideAmp : 0;

      pivot.position.y =
        Math.sin(elapsed * 3.0 + seedPhase) * 0.025 +
        (strideAmp > 0.05 ? Math.abs(Math.cos(stridePhase)) * 0.055 : 0) -
        (extra?.slopeDip ?? 0);

      if (!lodFar) {
        pivot.rotation.y = extra?.windup ? 0 : Math.sin(stridePhase) * 0.08 * strideAmp;
        pivot.rotation.x = extra?.windup ? 0.14 : 0;
        torso.rotation.x = extra?.windup ? 0.58 : 0.42 + Math.sin(elapsed * 2.2 + seedPhase) * 0.04;
        head.rotation.y = Math.sin(elapsed * 1.45 + seedPhase) * 0.16;
        head.rotation.x = extra?.windup ? -0.22 : 0;

        legs[0].rotation.x = swing;
        legs[1].rotation.x = -swing;
        knees[0].rotation.x = Math.max(0, -swing * 0.7) + 0.15;
        knees[1].rotation.x = Math.max(0, swing * 0.7) + 0.15;
        arms[0].rotation.x = extra?.windup ? -1.15 : -0.45 - swing * 0.55;
        arms[1].rotation.x = extra?.windup ? -1.15 : -0.45 + swing * 0.55;
        arms[0].rotation.z = extra?.windup ? -0.24 : 0;
        arms[1].rotation.z = extra?.windup ? 0.24 : 0;
        elbows[0].rotation.x = extra?.windup ? -0.45 : -0.58 - Math.max(0, swing) * 0.3;
        elbows[1].rotation.x = extra?.windup ? -0.45 : -0.58 - Math.max(0, -swing) * 0.3;
        for (let k = 0; k < kelpStrips.length; k++) {
          kelpStrips[k].rotation.x = 0.08 + swing * 0.32 + Math.sin(elapsed * 3.8 + k * 1.5) * 0.12;
        }
      }

      const isWindup = Boolean(extra?.windup);
      if (isWindup !== lastWindup) {
        lastWindup = isWindup;
        eyeMat.emissive.setHex(isWindup ? 0xff4b4b : 0x4de6a8);
        eyeMat.emissiveIntensity = isWindup ? 4.2 : 2.5;
      }
      const flashMode = extra?.hitFlash ? 1 : extra?.burning ? 2 : isWindup ? 3 : 0;
      if (flashMode !== lastFlashMode) {
        lastFlashMode = flashMode;
        if (flashMode === 1) {
          skinMat.emissive.setHex(0xffffff);
          skinMat.emissiveIntensity = 0.85;
        } else if (flashMode === 2) {
          skinMat.emissive.setHex(0xf28c28);
          skinMat.emissiveIntensity = 0.7;
        } else if (flashMode === 3) {
          skinMat.emissive.setHex(0x5c181d);
          skinMat.emissiveIntensity = 0.24;
        } else {
          skinMat.emissive.setHex(0x000000);
          skinMat.emissiveIntensity = 0;
        }
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function createBanditVisual(contactShadowTex: THREE.Texture, textures: AAATextureSuite, isSoftwareGl = false): SimpleVisualActor {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };

  const shadow = new THREE.Mesh(
    tg(new THREE.CircleGeometry(0.85, 18)),
    tm(new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.74 })),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const armorMat = tm(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x45352c,
        map: textures.leatherAlbedo,
        roughnessMap: textures.leatherRoughness,
        normalMap: textures.leatherNormal,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughness: 0.84,
        metalness: 0.14,
      }),
      { colorHex: 0xa4886c, strength: 0.26, power: 2.8 },
    ),
  );
  const steelMat = tm(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6af,
        roughnessMap: textures.metalScratchRoughness,
        normalMap: textures.metalScratchNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.38,
        metalness: 0.88,
      }),
      { colorHex: 0xd0e2f0, strength: 0.3, power: 2.5 },
    ),
  );
  const woodMat = tm(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      roughnessMap: textures.woodRoughness,
      normalMap: textures.woodNormal,
      color: 0x7c6244,
      roughness: 0.86,
    }),
  );
  const furMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x3b352d,
      map: textures.furAlbedo,
      normalMap: textures.furNormal,
      roughness: 0.94,
    }),
  );
  const hairMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x2b1d14,
      map: textures.hairAlbedo,
      roughness: 0.78,
    }),
  );
  const crestMat = tm(new THREE.MeshStandardMaterial({ color: 0x7d1e1b, roughness: 0.85 }));
  const skinMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x997c66,
      normalMap: textures.skinNormal,
      roughness: 0.68,
    }),
  );

  const pivot = new THREE.Group();
  root.add(pivot);

  const torso = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.24, 0.2, 0.78, 10)), armorMat);
  torso.position.y = 1.08;
  torso.castShadow = !isSoftwareGl;
  torso.receiveShadow = !isSoftwareGl;
  const leatherBelt = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.215, 0.22, 0.09, 10)), armorMat);
  leatherBelt.position.y = 0.78;
  const beltBuckle = new THREE.Mesh(tg(new THREE.BoxGeometry(0.08, 0.075, 0.04)), steelMat);
  beltBuckle.position.set(0, 0.78, 0.215);

  const head = new THREE.Mesh(tg(new THREE.SphereGeometry(0.13, 10, 8)), skinMat);
  head.position.y = 1.62;
  head.castShadow = !isSoftwareGl;
  const helm = new THREE.Mesh(tg(new THREE.ConeGeometry(0.148, 0.22, 10)), steelMat);
  helm.position.y = 1.72;
  helm.castShadow = !isSoftwareGl;
  const helmRim = new THREE.Mesh(tg(new THREE.TorusGeometry(0.138, 0.014, 5, 14)), steelMat);
  helmRim.rotation.x = Math.PI / 2;
  helmRim.position.y = 1.63;
  const nasal = new THREE.Mesh(tg(new THREE.BoxGeometry(0.022, 0.1, 0.025)), steelMat);
  nasal.position.set(0, 1.63, 0.13);
  const crest = new THREE.Mesh(tg(new THREE.BoxGeometry(0.028, 0.11, 0.16)), crestMat);
  crest.position.set(0, 1.82, -0.02);

  const legs: THREE.Group[] = [];
  const knees: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.13, 0.72, 0);
    const thigh = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.08, 0.068, 0.36, 8)), armorMat);
    thigh.position.y = -0.18;
    thigh.castShadow = !isSoftwareGl;
    const knee = new THREE.Group();
    knee.position.y = -0.36;
    const shin = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.066, 0.055, 0.36, 8)), armorMat);
    shin.position.y = -0.18;
    shin.castShadow = !isSoftwareGl;
    knee.add(shin);
    hip.add(thigh, knee);
    legs.push(hip);
    knees.push(knee);
    pivot.add(hip);

    const cheekGuard = new THREE.Mesh(tg(new THREE.BoxGeometry(0.022, 0.1, 0.06)), steelMat);
    cheekGuard.position.set(s * 0.115, 1.59, 0.06);
    cheekGuard.rotation.z = s * 0.14;
    pivot.add(cheekGuard);
  }

  // Shield arm pivot on left shoulder, axe arm pivot on right shoulder
  const shieldArm = new THREE.Group();
  shieldArm.position.set(-0.3, 1.32, 0.1);
  const shield = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12)), woodMat);
  shield.rotation.x = Math.PI / 2;
  shield.position.set(-0.02, -0.2, 0.12);
  shield.castShadow = !isSoftwareGl;
  shield.receiveShadow = !isSoftwareGl;
  const shieldBoss = new THREE.Mesh(tg(new THREE.SphereGeometry(0.08, 8, 6)), steelMat);
  shieldBoss.position.set(-0.02, -0.2, 0.15);
  shieldBoss.castShadow = !isSoftwareGl;
  const shieldRim = new THREE.Mesh(tg(new THREE.TorusGeometry(0.32, 0.026, 6, 14)), steelMat);
  shieldRim.position.set(-0.02, -0.2, 0.12);
  const shieldStripe = new THREE.Mesh(tg(new THREE.BoxGeometry(0.11, 0.56, 0.055)), crestMat);
  shieldStripe.position.set(-0.02, -0.2, 0.122);
  shieldStripe.rotation.z = 0.52;
  const rivetGeo = tg(new THREE.SphereGeometry(0.012, 5, 4));
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2;
    const rivet = new THREE.Mesh(rivetGeo, steelMat);
    rivet.position.set(-0.02 + Math.cos(a) * 0.285, -0.2 + Math.sin(a) * 0.285, 0.148);
    shieldArm.add(rivet);
  }
  shieldArm.add(shield, shieldStripe, shieldRim, shieldBoss);

  const furShoulder = new THREE.Mesh(tg(new THREE.TorusGeometry(0.24, 0.056, 8, 14)), furMat);
  furShoulder.rotation.x = Math.PI / 2;
  furShoulder.position.set(0, 1.44, 0);
  const beard = new THREE.Mesh(tg(new THREE.ConeGeometry(0.075, 0.16, 6)), hairMat);
  beard.rotation.x = Math.PI - 0.12;
  beard.position.set(0, 1.5, 0.09);

  const axeArm = new THREE.Group();
  axeArm.position.set(0.3, 1.32, 0.06);
  const axeUpper = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.06, 0.05, 0.28, 7)), armorMat);
  axeUpper.position.y = -0.14;
  axeUpper.castShadow = !isSoftwareGl;
  const axeForearm = new THREE.Group();
  axeForearm.position.set(0, -0.26, 0);
  const axeLower = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.05, 0.04, 0.24, 7)), skinMat);
  axeLower.position.y = -0.12;
  const axeShaft = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6)), woodMat);
  axeShaft.position.set(0.02, -0.02, 0.2);
  axeShaft.rotation.x = 0.85;
  axeShaft.castShadow = !isSoftwareGl;
  const axeHead = new THREE.Mesh(tg(new THREE.BoxGeometry(0.036, 0.22, 0.18)), steelMat);
  axeHead.position.set(0.02, 0.14, 0.48);
  axeHead.castShadow = !isSoftwareGl;
  // Curved bearded blade edge bevel
  const axeEdge = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.14, 0.11, 0.02, 6, 1, false, -0.9, 1.8)), steelMat);
  axeEdge.rotation.z = Math.PI / 2;
  axeEdge.position.set(0.02, 0.12, 0.56);
  axeForearm.add(axeLower, axeShaft, axeHead, axeEdge);
  axeArm.add(axeUpper, axeForearm);

  const headGroup = new THREE.Group();
  headGroup.add(head, beard, helm, helmRim, nasal, crest);
  pivot.add(torso, leatherBelt, beltBuckle, furShoulder, headGroup, shieldArm, axeArm);

  let lastFlashMode = -1;

  return {
    root,
    update(elapsed, extra) {
      if (!root.visible) return;
      const lodFar = Boolean(extra?.lodFar);
      const speed = extra?.moveSpeed ?? 0;
      const stridePhase = extra?.stridePhase ?? elapsed * 2.4;
      const strideAmp = lodFar ? 0 : Math.min(1, speed * 0.4 + (extra?.isTurningInPlace ? 0.55 : 0));
      const swing = strideAmp > 0 ? Math.sin(stridePhase) * 0.56 * strideAmp : 0;

      pivot.position.y =
        Math.sin(elapsed * 2.2) * 0.018 +
        (strideAmp > 0.05 ? Math.abs(Math.cos(stridePhase)) * 0.04 : 0) -
        (extra?.slopeDip ?? 0);

      if (!lodFar) {
        pivot.rotation.y = extra?.windup ? -0.18 : -swing * 0.11;
        torso.rotation.x = extra?.windup ? 0.12 : strideAmp * 0.06;
        headGroup.rotation.y = extra?.windup ? 0.18 : Math.sin(elapsed * 1.15) * 0.09;
        legs[0].rotation.x = swing;
        legs[1].rotation.x = -swing;
        knees[0].rotation.x = Math.max(0, -swing * 0.65);
        knees[1].rotation.x = Math.max(0, swing * 0.65);
      }

      if (extra?.windup) {
        axeArm.rotation.x = -1.28;
        axeArm.rotation.z = -0.35;
        axeForearm.rotation.x = -0.62;
        shieldArm.rotation.x = -0.32;
        shieldArm.rotation.y = 0.44;
      } else {
        axeArm.rotation.x = Math.sin(elapsed * 2.4) * 0.08 - swing * 0.35;
        axeArm.rotation.z = 0;
        axeForearm.rotation.x = -0.38 - Math.max(0, swing) * 0.2;
        shieldArm.rotation.x = -0.12;
        shieldArm.rotation.y = 0.08 + swing * 0.14;
      }
      const flashMode = extra?.hitFlash ? 1 : extra?.burning ? 2 : extra?.windup ? 3 : 0;
      if (flashMode !== lastFlashMode) {
        lastFlashMode = flashMode;
        if (flashMode === 1) {
          armorMat.emissive.setHex(0xffffff);
          armorMat.emissiveIntensity = 0.8;
        } else if (flashMode === 2) {
          armorMat.emissive.setHex(0xf28c28);
          armorMat.emissiveIntensity = 0.65;
        } else if (flashMode === 3) {
          armorMat.emissive.setHex(0x5c181d);
          armorMat.emissiveIntensity = 0.22;
        } else {
          armorMat.emissive.setHex(0x000000);
          armorMat.emissiveIntensity = 0;
        }
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export interface AltarBrazierRig {
  root: THREE.Group;
  setLit(lit: boolean): void;
  update(elapsed: number, allowPointLight?: boolean): void;
  dispose(): void;
}

export function createAltarBrazierVisual(
  textures: AAATextureSuite,
  seedOffset = 0,
  isSoftwareGl = false,
): AltarBrazierRig {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };

  const stoneMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x3b403f,
      map: textures.stoneAlbedo,
      normalMap: textures.stoneNormal,
      roughness: 0.88,
      flatShading: true,
    }),
  );
  const ironMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x26292c,
      roughnessMap: textures.metalScratchRoughness,
      normalMap: textures.metalScratchNormal,
      roughness: 0.48,
      metalness: 0.88,
    }),
  );
  const coalMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x241612,
      emissive: 0xd94814,
      emissiveIntensity: 0.12,
      roughness: 0.85,
    }),
  );
  const flameMat = tm(
    new THREE.MeshBasicMaterial({
      map: textures.fireFlameSprite,
      color: 0xffd072,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const plinth = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.32, 0.44, 0.56, 7)), stoneMat);
  plinth.position.y = 0.28;
  plinth.castShadow = !isSoftwareGl;
  plinth.receiveShadow = !isSoftwareGl;

  const bowl = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.38, 0.18, 0.26, 8)), ironMat);
  bowl.position.y = 0.66;
  bowl.castShadow = !isSoftwareGl;

  const bowlRim = new THREE.Mesh(tg(new THREE.TorusGeometry(0.38, 0.026, 6, 12)), ironMat);
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 0.78;

  const legGeo = tg(new THREE.BoxGeometry(0.055, 0.44, 0.065));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.position.set(Math.cos(a) * 0.34, 0.46, Math.sin(a) * 0.34);
    leg.rotation.set(0, -a, -0.22);
    root.add(leg);
  }

  const coalBed = new THREE.Mesh(tg(new THREE.SphereGeometry(0.24, 8, 6)), coalMat);
  coalBed.scale.set(1.15, 0.4, 1.15);
  coalBed.position.y = 0.76;

  const flameGroup = new THREE.Group();
  flameGroup.position.y = 1.02;
  const fpGeo = tg(new THREE.PlaneGeometry(0.56, 0.86));
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const fp = new THREE.Mesh(fpGeo, flameMat);
    fp.rotation.y = (i * Math.PI) / 2;
    flameGroup.add(fp);
    flames.push(fp);
  }
  flameGroup.visible = false;

  root.add(plinth, bowl, bowlRim, coalBed, flameGroup);

  let isLit = false;
  return {
    root,
    setLit(lit) {
      isLit = lit;
      flameGroup.visible = lit;
      if (!lit) {
        coalMat.emissiveIntensity = 0.12;
      }
    },
    update(elapsed, _allowPointLight = true) {
      if (!root.visible) return;
      if (!isLit) {
        coalMat.emissiveIntensity = 0.1 + Math.sin(elapsed * 2.2 + seedOffset) * 0.05;
        return;
      }
      const pulse = 0.88 + Math.sin(elapsed * 8.5 + seedOffset) * 0.15;
      coalMat.emissiveIntensity = 1.8 * pulse;
      for (let i = 0; i < flames.length; i++) {
        flames[i].scale.set(0.95 + Math.sin(elapsed * 10 + i) * 0.12, 0.9 + Math.cos(elapsed * 13 + i) * 0.16, 1);
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export interface BirchbarkLoreRig {
  root: THREE.Group;
  setDiscovered(discovered: boolean): void;
  update(elapsed: number, senseActive: boolean): void;
  dispose(): void;
}

export function createBirchbarkLoreVisual(
  textures: AAATextureSuite,
  seedOffset = 0,
  isSoftwareGl = false,
  kind: 'scroll' | 'waystone' = 'scroll',
): BirchbarkLoreRig {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T) => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T) => {
    mats.push(m);
    return m;
  };

  const wispMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0x62f2b8,
      transparent: true,
      opacity: 0.85,
    }),
  );

  let glowMat: THREE.MeshStandardMaterial;
  const wisp = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.045, 0)), wispMat);

  if (kind === 'waystone') {
    const stoneMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0x454d4a,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.86,
        flatShading: true,
      }),
    );
    const mossMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0x2f4830,
        roughness: 0.94,
        flatShading: true,
      }),
    );
    glowMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0xe6b45a,
        roughness: 0.34,
        metalness: 0.88,
        emissive: 0x38e89e,
        emissiveIntensity: 0.4,
      }),
    );

    const monolith = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.24, 0.36, 1.48, 6)), stoneMat);
    monolith.position.y = 0.74;
    monolith.scale.set(1.12, 1.0, 0.78);
    monolith.castShadow = !isSoftwareGl;
    monolith.receiveShadow = !isSoftwareGl;

    const capstone = new THREE.Mesh(tg(new THREE.ConeGeometry(0.3, 0.34, 6)), stoneMat);
    capstone.position.y = 1.64;
    capstone.scale.set(1.1, 1.0, 0.78);
    capstone.castShadow = !isSoftwareGl;

    const plinth = new THREE.Mesh(tg(new THREE.DodecahedronGeometry(0.46, 0)), mossMat);
    plinth.scale.set(1.3, 0.42, 1.15);
    plinth.position.y = 0.14;
    plinth.receiveShadow = !isSoftwareGl;

    // Carved Slavic solar-wheel rune emblem + flanking glowing rune bars on monolith face
    const sunWheel = new THREE.Mesh(tg(new THREE.TorusGeometry(0.145, 0.018, 6, 16)), glowMat);
    sunWheel.position.set(0, 1.02, 0.24);
    const spokeGeo = tg(new THREE.BoxGeometry(0.26, 0.022, 0.018));
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, glowMat);
      spoke.rotation.z = (s * Math.PI) / 3;
      sunWheel.add(spoke);
    }
    const runeChannelGeo = tg(new THREE.BoxGeometry(0.024, 0.42, 0.022));
    for (const rx of [-0.21, 0.21]) {
      const rc = new THREE.Mesh(runeChannelGeo, glowMat);
      rc.position.set(rx, 0.68, 0.24);
      root.add(rc);
    }

    // Beeswax ritual candle on stone base
    const candleWax = new THREE.Mesh(
      tg(new THREE.CylinderGeometry(0.032, 0.038, 0.14, 7)),
      tm(new THREE.MeshStandardMaterial({ color: 0xe6d298, roughness: 0.72 })),
    );
    candleWax.position.set(0.22, 0.34, 0.28);
    const candleFlame = new THREE.Mesh(tg(new THREE.ConeGeometry(0.02, 0.055, 5)), wispMat);
    candleFlame.position.set(0.22, 0.44, 0.28);

    wisp.position.set(0, 1.92, 0);
    root.add(monolith, capstone, plinth, sunWheel, candleWax, candleFlame, wisp);
  } else {
    const postMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0x5c4732,
        map: textures.woodAlbedo,
        normalMap: textures.woodNormal,
        roughness: 0.9,
        flatShading: true,
      }),
    );
    const sealMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0x9e2a22,
        roughness: 0.55,
      }),
    );
    glowMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0xd8c39b,
        roughness: 0.72,
        emissive: 0x38e89e,
        emissiveIntensity: 0.25,
      }),
    );

    const post = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.11, 0.15, 1.38, 6)), postMat);
    post.position.y = 0.69;
    post.castShadow = !isSoftwareGl;
    post.receiveShadow = !isSoftwareGl;

    const capRoof = new THREE.Mesh(tg(new THREE.ConeGeometry(0.28, 0.24, 4)), postMat);
    capRoof.position.y = 1.46;
    capRoof.rotation.y = Math.PI / 4;
    capRoof.castShadow = !isSoftwareGl;

    const scroll = new THREE.Mesh(tg(new THREE.BoxGeometry(0.24, 0.3, 0.03)), glowMat);
    scroll.position.set(0, 0.98, 0.12);
    scroll.rotation.x = -0.14;
    const waxPin = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 8)), sealMat);
    waxPin.rotation.x = Math.PI / 2 - 0.14;
    waxPin.position.set(0, 1.08, 0.138);

    wisp.position.set(0, 1.68, 0);
    root.add(post, capRoof, scroll, waxPin, wisp);
  }

  let isDiscovered = false;
  return {
    root,
    setDiscovered(discovered) {
      if (discovered === isDiscovered) return;
      isDiscovered = discovered;
      wispMat.color.setHex(discovered ? 0xf2b44c : 0x62f2b8);
      glowMat.emissive.setHex(discovered ? 0xf2b44c : 0x38e89e);
    },
    update(elapsed, senseActive) {
      if (!root.visible) return;
      const t = elapsed + seedOffset;
      const baseWispY = kind === 'waystone' ? 1.9 : 1.66;
      wisp.position.y = baseWispY + Math.sin(t * 2.4) * 0.08;
      wisp.position.x = Math.sin(t * 1.5) * 0.14;
      wisp.position.z = Math.cos(t * 1.5) * 0.14;
      wisp.rotation.y = t * 1.8;
      glowMat.emissiveIntensity = senseActive ? 0.95 : isDiscovered ? 0.34 : 0.48 + Math.sin(t * 3.0) * 0.15;
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function createDamWeirVisual(
  textures: AAATextureSuite,
  isSoftwareGl: boolean,
): {
  root: THREE.Group;
  setDrained(drained: boolean): void;
  update(elapsed: number, senseActive: boolean): void;
  dispose(): void;
} {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const timberMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x56412d,
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const ironMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      roughness: 0.42,
      metalness: 0.86,
    }),
  );
  const lockCrystalMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x62d9e8,
      emissive: 0x2ea8c2,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    }),
  );
  const foamMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xa2cfd6,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );

  // Two heavy bank pilings + crossbeam + winch wheel
  const postGeo = tg(new THREE.CylinderGeometry(0.14, 0.17, 1.95, 7));
  for (const px of [-1.22, 1.22]) {
    const post = new THREE.Mesh(postGeo, timberMat);
    post.position.set(px, 0.86, 0);
    post.castShadow = !isSoftwareGl;
    post.receiveShadow = !isSoftwareGl;
    root.add(post);

    const ironCap = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.155, 0.155, 0.14, 7)), ironMat);
    ironCap.position.set(px, 1.78, 0);
    root.add(ironCap);
  }

  const beam = new THREE.Mesh(tg(new THREE.BoxGeometry(2.85, 0.2, 0.24)), timberMat);
  beam.position.set(0, 1.72, 0);
  beam.castShadow = !isSoftwareGl;
  root.add(beam);

  const winchWheel = new THREE.Mesh(tg(new THREE.TorusGeometry(0.24, 0.035, 6, 12)), ironMat);
  winchWheel.position.set(1.38, 1.56, 0);
  winchWheel.rotation.y = Math.PI / 2;
  const winchHandle = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6)), ironMat);
  winchHandle.rotation.z = Math.PI / 2;
  winchHandle.position.set(0.12, 0.2, 0);
  winchWheel.add(winchHandle);
  const ropeWrap = new THREE.Mesh(
    tg(new THREE.CylinderGeometry(0.085, 0.085, 0.28, 8)),
    tm(new THREE.MeshStandardMaterial({ color: 0xb99d70, roughness: 0.92 })),
  );
  ropeWrap.rotation.z = Math.PI / 2;
  ropeWrap.position.set(1.18, 1.56, 0);
  const driftwood = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.075, 0.11, 1.45, 6)), timberMat);
  driftwood.rotation.set(0.08, 0.42, Math.PI / 2);
  driftwood.position.set(-0.55, 0.12, -0.58);
  root.add(winchWheel, ropeWrap, driftwood);

  const sealOrb = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.14, 0)), lockCrystalMat);
  sealOrb.position.set(0, 1.96, 0.12);
  root.add(sealOrb);

  // Movable sluice gate planks + iron bracing
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0.72, 0);
  const gateBoard = new THREE.Mesh(tg(new THREE.BoxGeometry(2.18, 1.05, 0.12)), timberMat);
  gateBoard.castShadow = !isSoftwareGl;
  gateBoard.receiveShadow = !isSoftwareGl;
  const gateStrap = new THREE.Mesh(tg(new THREE.BoxGeometry(2.22, 0.1, 0.15)), ironMat);
  gateStrap.position.y = 0.28;
  const gateStrapLow = gateStrap.clone();
  gateStrapLow.position.y = -0.28;
  gateGroup.add(gateBoard, gateStrap, gateStrapLow);
  root.add(gateGroup);

  // Churning weir foam plane below gate
  const foamStrip = new THREE.Mesh(tg(new THREE.PlaneGeometry(2.2, 0.75)), foamMat);
  foamStrip.rotation.x = -Math.PI / 2;
  foamStrip.position.set(0, 0.08, 0.42);
  root.add(foamStrip);

  let isDrained = false;
  let gateDrop = 0;

  return {
    root,
    setDrained(drained) {
      if (drained === isDrained) return;
      isDrained = drained;
      lockCrystalMat.emissive.setHex(drained ? 0x4b5563 : 0x2ea8c2);
    },
    update(elapsed, senseActive) {
      if (!root.visible) return;
      const targetDrop = isDrained ? 1 : 0;
      if (Math.abs(targetDrop - gateDrop) > 0.001) {
        gateDrop += (targetDrop - gateDrop) * 0.08;
        gateGroup.position.y = 0.72 - gateDrop * 0.85;
        winchWheel.rotation.x = gateDrop * Math.PI * 2.2;
      } else {
        gateDrop = targetDrop;
      }
      const showFoam = gateDrop < 0.995;
      foamStrip.visible = showFoam;
      if (showFoam) {
        foamMat.opacity = (1 - gateDrop) * (0.36 + Math.sin(elapsed * 5.2) * 0.14);
        foamStrip.scale.set(1, 0.9 + Math.sin(elapsed * 4.5) * 0.14, 1);
      }

      sealOrb.rotation.y = elapsed * 1.4;
      sealOrb.position.y = 1.96 + Math.sin(elapsed * 2.6) * 0.05;
      lockCrystalMat.emissiveIntensity = isDrained ? 0.1 : senseActive ? 1.4 : 0.72 + Math.sin(elapsed * 3.1) * 0.2;
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function createBarrowRuneVisual(
  textures: AAATextureSuite,
  order: 1 | 2 | 3,
  isSoftwareGl: boolean,
): {
  root: THREE.Group;
  setLit(lit: boolean): void;
  update(elapsed: number, senseActive: boolean): void;
  dispose(): void;
} {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const stoneMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x626b68,
      map: textures.stoneAlbedo,
      normalMap: textures.stoneNormal,
      roughness: 0.86,
      flatShading: true,
    }),
  );
  const runeMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x4cd495,
      emissive: 0x2aa872,
      emissiveIntensity: 0.5,
      roughness: 0.35,
    }),
  );

  const plinth = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.42, 0.54, 0.26, 7)), stoneMat);
  plinth.position.y = 0.13;
  plinth.receiveShadow = !isSoftwareGl;
  const obelisk = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.18, 0.3, 1.38, 6)), stoneMat);
  obelisk.position.y = 0.88;
  obelisk.castShadow = !isSoftwareGl;
  obelisk.receiveShadow = !isSoftwareGl;
  const cap = new THREE.Mesh(tg(new THREE.ConeGeometry(0.22, 0.32, 6)), stoneMat);
  cap.position.y = 1.72;
  root.add(plinth, obelisk, cap);

  // Pip indicators (1, 2, or 3 glowing runes stacked vertically on pillar front) + flanking rune strokes
  const pipGeo = tg(new THREE.OctahedronGeometry(0.065, 0));
  for (let i = 0; i < order; i++) {
    const pip = new THREE.Mesh(pipGeo, runeMat);
    const offset = (i - (order - 1) * 0.5) * 0.2;
    pip.position.set(0, 0.94 + offset, 0.25);
    pip.scale.set(0.85, 1.25, 0.55);
    root.add(pip);
  }
  const strokeGeo = tg(new THREE.BoxGeometry(0.025, 0.52, 0.025));
  for (const sx of [-0.14, 0.14]) {
    const stroke = new THREE.Mesh(strokeGeo, runeMat);
    stroke.position.set(sx, 0.94, 0.23);
    root.add(stroke);
  }

  const orb = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.08, 0)), runeMat);
  orb.position.set(0, 2.02, 0);
  root.add(orb);

  let isLit = false;
  runeMat.emissive.setHex(0x28996e);
  return {
    root,
    setLit(lit) {
      if (lit === isLit) return;
      isLit = lit;
      runeMat.color.setHex(lit ? 0xffe184 : 0x4cd495);
      runeMat.emissive.setHex(lit ? 0xf59e0b : 0x28996e);
    },
    update(elapsed, senseActive) {
      if (!root.visible) return;
      orb.position.y = 2.02 + Math.sin(elapsed * 2.5 + order) * 0.06;
      orb.rotation.y = elapsed * 1.8;
      if (isLit) {
        runeMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 4.0) * 0.25;
      } else {
        runeMat.emissiveIntensity = senseActive ? 1.15 : 0.35 + Math.sin(elapsed * 2.4 + order) * 0.14;
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function createCursedChestVisual(
  textures: AAATextureSuite,
  isSoftwareGl: boolean,
): {
  root: THREE.Group;
  setState(unlocked: boolean, opened: boolean): void;
  update(elapsed: number, senseActive: boolean): void;
  dispose(): void;
} {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const oakMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x4b3321,
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      roughness: 0.85,
    }),
  );
  const ironMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      roughness: 0.38,
      metalness: 0.85,
    }),
  );
  const sealMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xe64d4d,
      emissive: 0xc22b2b,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
  );
  const lootMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xf4cf6e,
      emissive: 0xd99b26,
      emissiveIntensity: 0.85,
      metalness: 0.8,
      roughness: 0.25,
    }),
  );

  const slab = new THREE.Mesh(tg(new THREE.BoxGeometry(1.15, 0.12, 0.82)), ironMat);
  slab.position.y = 0.06;
  slab.receiveShadow = !isSoftwareGl;

  const body = new THREE.Mesh(tg(new THREE.BoxGeometry(0.92, 0.44, 0.58)), oakMat);
  body.position.y = 0.34;
  body.castShadow = !isSoftwareGl;

  const rimBand = new THREE.Mesh(tg(new THREE.BoxGeometry(0.95, 0.08, 0.61)), ironMat);
  rimBand.position.y = 0.52;

  const innerGold = new THREE.Mesh(tg(new THREE.BoxGeometry(0.76, 0.24, 0.42)), lootMat);
  innerGold.position.y = 0.44;
  innerGold.visible = false;

  // Hinged lid pivot at rear edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.56, -0.29);
  const lid = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.29, 0.29, 0.92, 8, 1, false, 0, Math.PI)), oakMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.set(0, 0, 0.29);
  lid.castShadow = !isSoftwareGl;
  const lidClasp = new THREE.Mesh(tg(new THREE.BoxGeometry(0.14, 0.14, 0.06)), lootMat);
  lidClasp.position.set(0, -0.02, 0.59);
  const lidStrapGeo = tg(new THREE.BoxGeometry(0.065, 0.04, 0.58));
  for (const sx of [-0.3, 0.3]) {
    const ls = new THREE.Mesh(lidStrapGeo, ironMat);
    ls.position.set(sx, 0.26, 0.29);
    lidPivot.add(ls);
  }
  const frontLockPlate = new THREE.Mesh(tg(new THREE.BoxGeometry(0.16, 0.16, 0.04)), ironMat);
  frontLockPlate.position.set(0, 0.42, 0.31);
  lidPivot.add(lid, lidClasp);

  // Spectral crimson chains crossing chest lid when locked
  const chainsGroup = new THREE.Group();
  const chainGeo = tg(new THREE.TorusGeometry(0.38, 0.028, 6, 16));
  const chainA = new THREE.Mesh(chainGeo, sealMat);
  chainA.position.set(-0.18, 0.48, 0);
  chainA.rotation.set(0.32, 0.4, 0);
  const chainB = new THREE.Mesh(chainGeo, sealMat);
  chainB.position.set(0.18, 0.48, 0);
  chainB.rotation.set(-0.32, -0.4, 0);
  chainsGroup.add(chainA, chainB);

  root.add(slab, body, rimBand, frontLockPlate, innerGold, lidPivot, chainsGroup);

  let isUnlocked = false;
  let isOpened = false;
  let openAngle = 0;

  return {
    root,
    setState(unlocked, opened) {
      isUnlocked = unlocked;
      isOpened = opened;
      chainsGroup.visible = !unlocked && !opened;
      innerGold.visible = opened;
    },
    update(elapsed, senseActive) {
      if (!root.visible) return;
      const targetAngle = isOpened ? -1.15 : 0;
      if (Math.abs(targetAngle - openAngle) > 0.001) {
        openAngle += (targetAngle - openAngle) * 0.12;
        lidPivot.rotation.x = openAngle;
      } else if (openAngle !== targetAngle) {
        openAngle = targetAngle;
        lidPivot.rotation.x = openAngle;
      }
      if (!isUnlocked && !isOpened) {
        sealMat.emissiveIntensity = (senseActive ? 1.4 : 0.75) + Math.sin(elapsed * 3.8) * 0.25;
      } else {
        lootMat.emissiveIntensity = isOpened ? 0.65 + Math.sin(elapsed * 3.0) * 0.2 : 0.9;
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function createMotivationRelicVisual(
  textures: AAATextureSuite,
  motivation: PlayerMotivationId,
  isSoftwareGl: boolean,
): {
  root: THREE.Group;
  setMotivation(m: PlayerMotivationId): void;
  setState(visible: boolean, claimed: boolean): void;
  update(elapsed: number, senseActive: boolean): void;
  dispose(): void;
} {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const pedestalMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x5c6360,
      map: textures.stoneAlbedo,
      normalMap: textures.stoneNormal,
      roughness: 0.85,
      flatShading: true,
    }),
  );
  const relicSilverMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xe6edf5,
      metalness: 0.92,
      roughness: 0.18,
      emissive: 0x4ca6d8,
      emissiveIntensity: 0.5,
    }),
  );
  const amberEmberMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xea580c,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    }),
  );
  const ledgerMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x5e2c1c,
      roughness: 0.65,
    }),
  );

  const plinth = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.45, 0.58, 0.62, 8)), pedestalMat);
  plinth.position.y = 0.31;
  plinth.castShadow = !isSoftwareGl;
  plinth.receiveShadow = !isSoftwareGl;
  const plinthCollar = new THREE.Mesh(tg(new THREE.TorusGeometry(0.46, 0.032, 6, 14)), relicSilverMat);
  plinthCollar.rotation.x = Math.PI / 2;
  plinthCollar.position.y = 0.62;
  root.add(plinth, plinthCollar);

  const relicSpinGroup = new THREE.Group();
  relicSpinGroup.position.set(0, 0.92, 0);
  root.add(relicSpinGroup);

  // Group A: Sister's Silver Ribbon & Amber Locket
  const sisterGroup = new THREE.Group();
  const ribbonLoop = new THREE.Mesh(tg(new THREE.TorusGeometry(0.18, 0.025, 8, 18)), relicSilverMat);
  ribbonLoop.rotation.x = 0.35;
  const amberGem = new THREE.Mesh(tg(new THREE.OctahedronGeometry(0.11, 0)), amberEmberMat);
  amberGem.position.set(0, -0.06, 0.12);
  sisterGroup.add(ribbonLoop, amberGem);

  // Group B: Root-Brand Brazier Effigy
  const curseGroup = new THREE.Group();
  const bowl = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.22, 0.12, 0.14, 7)), pedestalMat);
  const rootCore = new THREE.Mesh(tg(new THREE.IcosahedronGeometry(0.14, 0)), amberEmberMat);
  rootCore.position.y = 0.14;
  curseGroup.add(bowl, rootCore);

  // Group C: Guild Blood-Debt Coin Ledger & Silver Stack
  const debtGroup = new THREE.Group();
  const ledger = new THREE.Mesh(tg(new THREE.BoxGeometry(0.32, 0.07, 0.4)), ledgerMat);
  const clasp = new THREE.Mesh(tg(new THREE.BoxGeometry(0.06, 0.085, 0.12)), relicSilverMat);
  clasp.position.x = 0.15;
  const coinStack = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 10)), relicSilverMat);
  coinStack.position.set(-0.08, 0.09, 0.04);
  debtGroup.add(ledger, clasp, coinStack);

  relicSpinGroup.add(sisterGroup, curseGroup, debtGroup);

  let curMotivation: PlayerMotivationId = motivation;
  let isClaimed = false;
  const syncMotivationMeshes = () => {
    sisterGroup.visible = !isClaimed && curMotivation === 'find_sister';
    curseGroup.visible = !isClaimed && curMotivation === 'break_curse';
    debtGroup.visible = !isClaimed && curMotivation === 'pay_debt';
  };
  syncMotivationMeshes();

  return {
    root,
    setMotivation(m) {
      curMotivation = m;
      syncMotivationMeshes();
    },
    setState(visible, claimed) {
      root.visible = visible;
      isClaimed = claimed;
      syncMotivationMeshes();
    },
    update(elapsed, senseActive) {
      if (!root.visible || isClaimed) return;
      relicSpinGroup.position.y = 0.92 + Math.sin(elapsed * 2.2) * 0.08;
      relicSpinGroup.rotation.y = elapsed * 1.1;
      const pulse = (senseActive ? 1.5 : 0.85) + Math.sin(elapsed * 3.4) * 0.25;
      amberEmberMat.emissiveIntensity = pulse;
      relicSilverMat.emissiveIntensity = pulse * 0.55;
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
