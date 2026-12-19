import * as THREE from 'three';
import type { ActorVisualExtra } from './npcAndProps';
import { applyPbrRimSheen } from './rimShader';
import type { AAATextureSuite } from './textures';

export interface CreatureVisualRig {
  root: THREE.Group;
  update(elapsed: number, extra?: ActorVisualExtra): void;
  dispose(): void;
}

export function createLeshyVisual(contactShadowTex: THREE.Texture, textures: AAATextureSuite): CreatureVisualRig {
  const root = new THREE.Group();
  root.name = 'SK_Leshy_Boss';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T, needsTangents = true): T => {
    if (needsTangents && g.index && g.attributes.normal && g.attributes.uv) {
      g.computeTangents();
    }
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const withShadows = <T extends THREE.Object3D>(obj: T, cast = true, receive = true): T => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    });
    return obj;
  };

  const barkMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0xb6aa96,
        map: textures.woodAlbedo,
        roughnessMap: textures.woodRoughness,
        normalMap: textures.woodNormal,
        normalScale: new THREE.Vector2(1.65, 1.65),
        roughness: 0.92,
        metalness: 0.04,
      }),
      { colorHex: 0x6f8e56, strength: 0.34, power: 2.6 },
    ),
  );
  const mossMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2c1a,
      map: textures.mudAlbedo,
      normalMap: textures.mudNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.95,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  const skullMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x736958,
        map: textures.stoneAlbedo,
        roughnessMap: textures.metalScratchRoughness,
        normalMap: textures.metalScratchNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.72,
        metalness: 0.06,
        flatShading: true,
      }),
      { colorHex: 0xd9c29c, strength: 0.26, power: 2.8 },
    ),
  );
  const fetishCordMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a1f18,
      map: textures.leatherAlbedo,
      normalMap: textures.leatherNormal,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  const amberEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffaa3c,
      emissive: 0xf28c28,
      emissiveIntensity: 3.1,
      roughness: 0.18,
    }),
  );
  const cavityMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0c0a,
      roughness: 0.96,
    }),
  );

  const shadowDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(1.65, 24), false),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.82,
      }),
    ),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Gnarled Root Legs (Hip -> Thigh -> Knee -> Shin + Spreading Root Claws)
  const leshyLegs: THREE.Group[] = [];
  const leshyKnees: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.28, 1.24, 0.04);

    const thighCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.05, -0.32, -0.08),
      new THREE.Vector3(side * 0.09, -0.62, -0.1),
    ]);
    const thighMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(thighCurve, 8, 0.145, 8, false)), barkMat);
    legPivot.add(thighMesh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(side * 0.09, -0.62, -0.1);
    const shinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.05, -0.32, 0.08),
      new THREE.Vector3(side * 0.09, -0.62, 0.2),
    ]);
    const shinMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(shinCurve, 8, 0.125, 8, false)), barkMat);
    kneePivot.add(shinMesh);

    for (let r = -1; r <= 1; r++) {
      const rootClaw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.078, 0.58, 6)), barkMat);
      rootClaw.position.set(side * 0.09 + r * 0.14, -0.54, 0.32);
      rootClaw.rotation.x = Math.PI / 2 - 0.28;
      rootClaw.rotation.z = -r * 0.35;
      kneePivot.add(rootClaw);
    }
    legPivot.add(kneePivot);
    leshyLegs.push(legPivot);
    leshyKnees.push(kneePivot);
    bodyPivot.add(legPivot);
  }

  // Tapered Twisted Bark Torso + Vertical Bark Ridges + Glowing Sap Veins
  const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.43, 0.24, 1.34, 11)), barkMat);
  torso.position.y = 1.76;
  torso.rotation.x = 0.16;
  bodyPivot.add(torso);

  const ribBarkGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.052, 1.28, 6));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const rb = new THREE.Mesh(ribBarkGeo, barkMat);
    rb.position.set(Math.cos(a) * 0.27, 1.78, Math.sin(a) * 0.25 + 0.04);
    rb.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
    bodyPivot.add(rb);
  }

  const sapCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 8), false), amberEyeMat);
  sapCore.position.set(0, 1.82, 0.3);
  bodyPivot.add(sapCore);

  for (const side of [-1, 1]) {
    const sapVein = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.012, 0.62, 5), false), amberEyeMat);
    sapVein.position.set(side * 0.14, 1.78, 0.25);
    sapVein.rotation.z = side * 0.32;
    sapVein.rotation.x = 0.14;
    bodyPivot.add(sapVein);
  }

  // Gnarled Timber Shoulder Collar + Bone Fetishes
  const neckCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.085, 6, 12)), mossMat);
  neckCollar.rotation.x = Math.PI / 2 + 0.18;
  neckCollar.position.set(0, 2.34, 0.08);
  bodyPivot.add(neckCollar);

  const leshyVines: THREE.Mesh[] = [];
  const chestTalismanPivot = new THREE.Group();
  chestTalismanPivot.position.set(0, 2.26, 0.24);
  const talismanCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 5)), fetishCordMat);
  talismanCord.position.y = -0.18;
  const talismanBone = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.075, 0)), skullMat);
  talismanBone.position.y = -0.38;
  talismanBone.scale.set(0.85, 1.25, 0.55);
  const talismanAmber = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 6, 6), false), amberEyeMat);
  talismanAmber.position.set(0, -0.38, 0.042);
  chestTalismanPivot.add(talismanCord, talismanBone, talismanAmber);
  bodyPivot.add(chestTalismanPivot);

  for (const side of [-1, 1]) {
    const fetishCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5)), fetishCordMat);
    fetishCord.position.set(side * 0.28, 2.04, 0.26);
    fetishCord.rotation.z = side * 0.16;
    const fetishSkull = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.068, 0)), skullMat);
    fetishSkull.position.set(side * 0.31, 1.84, 0.29);
    fetishSkull.scale.set(0.85, 1.1, 0.95);
    const fetishTooth = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.14, 5)), skullMat);
    fetishTooth.position.set(side * 0.24, 1.78, 0.32);
    fetishTooth.rotation.x = Math.PI - 0.2;
    const hangingMoss = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.62, 5)), mossMat);
    hangingMoss.position.set(side * 0.64, 2.26, -0.14);
    hangingMoss.rotation.x = Math.PI;
    leshyVines.push(hangingMoss);
    bodyPivot.add(fetishCord, fetishSkull, fetishTooth, hangingMoss);
  }

  // Jagged Dead-Wood Shoulder Branches + Subtle Lichen Crevice Tufts
  for (const side of [-1, 1]) {
    const shoulderSpur = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.1, 1.08, 6)), barkMat);
    shoulderSpur.position.set(side * 0.56, 2.58, -0.14);
    shoulderSpur.rotation.z = side * -0.52;
    shoulderSpur.rotation.x = -0.22;

    const subSpur = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.058, 0.68, 5)), barkMat);
    subSpur.position.set(side * 0.78, 2.86, -0.24);
    subSpur.rotation.z = side * -0.88;
    subSpur.rotation.x = -0.1;

    const mossPatch = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.19, 0)), mossMat);
    mossPatch.position.set(side * 0.34, 2.26, -0.05);
    mossPatch.scale.set(0.98, 0.68, 0.92);
    bodyPivot.add(shoulderSpur, subSpur, mossPatch);
  }

  // Long Twisted Bark Arms (Shoulder -> Upper Arm -> Elbow -> Forearm + Gnarled Claws + Dangling Moss)
  const armGroupL = new THREE.Group();
  const armGroupR = new THREE.Group();
  const leshyElbows: THREE.Group[] = [];
  const leshyArmMoss: THREE.Mesh[] = [];
  for (const [side, grp] of [
    [-1, armGroupL],
    [1, armGroupR],
  ] as const) {
    grp.position.set(side * 0.54, 2.24, 0.05);
    const upperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.18, -0.28, 0.12),
      new THREE.Vector3(side * 0.32, -0.56, 0.22),
    ]);
    const upperMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(upperCurve, 7, 0.105, 7, false)), barkMat);
    grp.add(upperMesh);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(side * 0.32, -0.56, 0.22);
    const foreCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.06, -0.32, 0.18),
      new THREE.Vector3(side * 0.1, -0.62, 0.34),
    ]);
    const foreMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(foreCurve, 7, 0.088, 7, false)), barkMat);
    const armMossDrape = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.44, 5)), mossMat);
    armMossDrape.position.set(side * 0.04, -0.3, 0.08);
    armMossDrape.rotation.x = Math.PI;
    leshyArmMoss.push(armMossDrape);
    elbowPivot.add(foreMesh, armMossDrape);

    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.03, 0.48, 5)), barkMat);
      claw.position.set(side * 0.1 + c * 0.082, -0.79, 0.42);
      claw.rotation.x = 0.62;
      claw.rotation.z = c * -0.18;
      elbowPivot.add(claw);
    }
    grp.add(elbowPivot);
    leshyElbows.push(elbowPivot);
    bodyPivot.add(grp);
  }

  // Sculpted Forward-Facing Deer Skull + Recessed Eye Hollows + Hinged Jaw + Sweeping Antlers
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.58, 0.2);
  const cranium = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.2, 0)), skullMat);
  cranium.scale.set(0.88, 0.96, 1.14);
  const snout = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.135, 0.44, 6)), skullMat);
  snout.rotation.x = Math.PI / 2 + 0.28;
  snout.position.set(0, -0.07, 0.22);
  snout.scale.set(0.85, 1.0, 0.72);
  const mouthVoid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.13, 0.12), false), cavityMat);
  mouthVoid.position.set(0, -0.13, 0.16);

  const leshyJawPivot = new THREE.Group();
  leshyJawPivot.position.set(0, -0.13, 0.08);
  const leshyLowerJaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.24)), skullMat);
  leshyLowerJaw.position.set(0, -0.03, 0.14);
  leshyJawPivot.add(leshyLowerJaw);
  for (const sx of [-1, 1]) {
    const jawFang = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.015, 0.06, 4)), skullMat);
    jawFang.position.set(sx * 0.04, 0.02, 0.23);
    leshyJawPivot.add(jawFang);
  }
  headGroup.add(cranium, snout, mouthVoid, leshyJawPivot);

  for (const side of [-1, 1]) {
    const eyeSocket = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 6, 6), false), cavityMat);
    eyeSocket.position.set(side * 0.095, 0.03, 0.14);
    const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.019, 6, 6), false), amberEyeMat);
    eye.position.set(side * 0.095, 0.03, 0.175);
    const cheekPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.1, 0.16)), skullMat);
    cheekPlate.position.set(side * 0.125, -0.05, 0.11);
    cheekPlate.rotation.set(0.24, side * 0.28, 0);
    headGroup.add(eyeSocket, eye, cheekPlate);

    // Gnarled root crown branch framing skull behind antlers
    const crownCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.12, -0.05, -0.1),
      new THREE.Vector3(side * 0.36, 0.32, -0.22),
      new THREE.Vector3(side * 0.26, 0.72, -0.18),
    ]);
    const crownBranch = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(crownCurve, 8, 0.036, 6, false)), barkMat);
    const crownMoss = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.085, 0)), mossMat);
    crownMoss.position.set(side * 0.32, 0.46, -0.2);
    headGroup.add(crownBranch, crownMoss);

    const beamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.09, 0.14, -0.02),
      new THREE.Vector3(side * 0.56, 0.68, -0.12),
      new THREE.Vector3(side * 0.94, 1.24, 0.08),
      new THREE.Vector3(side * 0.82, 1.66, 0.24),
    ]);
    const antlerBeam = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(beamCurve, 14, 0.038, 7, false)), skullMat);
    headGroup.add(antlerBeam);

    const tine1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.026, 0.52, 5)), skullMat);
    tine1.position.set(side * 0.52, 0.88, 0.02);
    tine1.rotation.z = side * 0.28;
    const tine2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.023, 0.46, 5)), skullMat);
    tine2.position.set(side * 0.86, 1.3, 0.22);
    tine2.rotation.x = 0.45;
    const tine3 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.019, 0.34, 5)), skullMat);
    tine3.position.set(side * 0.72, 1.48, 0.16);
    tine3.rotation.z = side * -0.45;
    headGroup.add(tine1, tine2, tine3);
  }
  bodyPivot.add(headGroup);
  withShadows(bodyPivot, true, true);

  let lastFlashMode = -1;

  return {
    root,
    update(elapsed, extra) {
      if (!root.visible) return;
      const lodFar = Boolean(extra?.lodFar);
      const speed = extra?.moveSpeed ?? 0;
      const stridePhase = extra?.stridePhase ?? elapsed * 1.6;
      const strideAmp = lodFar ? 0 : Math.min(1, speed * 0.55 + (extra?.isTurningInPlace ? 0.5 : 0));
      const swing = strideAmp > 0 ? Math.sin(stridePhase) * 0.38 * strideAmp : 0;
      const strideCos = strideAmp > 0.05 ? Math.cos(stridePhase) : 0;

      bodyPivot.rotation.z = Math.sin(elapsed * 0.9) * 0.035 + strideCos * 0.04 * strideAmp;
      bodyPivot.position.y =
        Math.sin(elapsed * 1.4) * 0.025 +
        (strideAmp > 0.05 ? Math.abs(strideCos) * 0.05 : 0) -
        (extra?.slopeDip ?? 0);

      if (!lodFar) {
        leshyLegs[0].rotation.x = swing;
        leshyLegs[1].rotation.x = -swing;
        leshyKnees[0].rotation.x = Math.max(0, -swing * 0.9);
        leshyKnees[1].rotation.x = Math.max(0, swing * 0.9);

        if (extra?.windup) {
          armGroupL.rotation.x = -1.12;
          armGroupR.rotation.x = -1.12;
          leshyElbows[0].rotation.x = -0.58;
          leshyElbows[1].rotation.x = -0.58;
        } else {
          const armIdle = Math.sin(elapsed * 1.1) * 0.08;
          armGroupL.rotation.x = armIdle - swing * 0.65;
          armGroupR.rotation.x = -armIdle + swing * 0.65;
          leshyElbows[0].rotation.x = -0.24 - Math.max(0, swing) * 0.35;
          leshyElbows[1].rotation.x = -0.24 - Math.max(0, -swing) * 0.35;
        }
        leshyVines[0].rotation.z = Math.sin(elapsed * 1.9) * 0.14 + strideAmp * 0.1;
        leshyVines[1].rotation.z = -Math.sin(elapsed * 1.9 + 0.7) * 0.14 - strideAmp * 0.1;
        leshyArmMoss[0].rotation.z = Math.sin(elapsed * 2.4 + 0.4) * 0.16 + strideAmp * 0.14;
        leshyArmMoss[1].rotation.z = -Math.sin(elapsed * 2.4 + 1.1) * 0.16 - strideAmp * 0.14;
        chestTalismanPivot.rotation.z = -bodyPivot.rotation.z * 1.8 + Math.sin(elapsed * 2.6) * 0.08;
        chestTalismanPivot.rotation.x = 0.1 + strideAmp * 0.16;
      }
      headGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.14;
      headGroup.rotation.x = extra?.windup ? -0.18 : Math.sin(elapsed * 1.2) * 0.04;
      leshyJawPivot.rotation.x = extra?.windup ? 0.38 : 0.06 + Math.max(0, Math.sin(elapsed * 1.4)) * 0.05;
      const sapPulse = Math.sin(elapsed * 3.2);
      amberEyeMat.emissiveIntensity = (extra?.windup ? 4.2 : 2.6) + sapPulse * 0.5;
      sapCore.scale.setScalar(1 + sapPulse * 0.08);

      const flashMode = extra?.hitFlash ? 1 : extra?.burning ? 2 : extra?.windup ? 3 : 0;
      if (flashMode !== lastFlashMode) {
        lastFlashMode = flashMode;
        if (flashMode === 1) {
          barkMat.emissive.setHex(0xffffff);
          barkMat.emissiveIntensity = 0.75;
        } else if (flashMode === 2) {
          barkMat.emissive.setHex(0xf28c28);
          barkMat.emissiveIntensity = 0.55;
        } else if (flashMode === 3) {
          barkMat.emissive.setHex(0x5c181d);
          barkMat.emissiveIntensity = 0.22;
        } else {
          barkMat.emissive.setHex(0x000000);
          barkMat.emissiveIntensity = 0;
        }
      }
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}

export function createGhoulVisual(
  contactShadowTex: THREE.Texture,
  seedPhase = 0,
  textures?: AAATextureSuite,
): CreatureVisualRig {
  const root = new THREE.Group();
  root.name = 'SK_Ghoul_Upyr';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T, needsTangents = true): T => {
    if (needsTangents && g.index && g.attributes.normal && g.attributes.uv) {
      g.computeTangents();
    }
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const withShadows = <T extends THREE.Object3D>(obj: T, cast = true, receive = true): T => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    });
    return obj;
  };

  // Wet mottled corpse flesh with procedural pore/scratch micro-relief + feral sinew rim highlight
  const fleshMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x313a37,
        normalMap: textures?.skinNormal ?? null,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: textures?.metalScratchRoughness ?? null,
        roughness: 0.46,
        metalness: 0.08,
        flatShading: true,
      }),
      { colorHex: 0x7e4246, strength: 0.36, power: 2.5 },
    ),
  );
  const ribMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x626052,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      normalMap: textures?.metalScratchNormal ?? null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.54,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  const socketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090b0b,
      roughness: 0.95,
    }),
  );
  const feralEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xc9343a,
      emissiveIntensity: 3.0,
      roughness: 0.2,
    }),
  );

  const shadowDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.82, 20), false),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.76,
      }),
    ),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const pivot = new THREE.Group();
  root.add(pivot);

  // Crouched Humanoid Thigh + Articulated Knee + Shin Legs inside Hip Pivots
  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.055, 0.32, 7));
  const shinGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.036, 0.34, 7));
  const ghoulLegs: THREE.Group[] = [];
  const ghoulKnees: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const legGrp = new THREE.Group();
    legGrp.position.set(side * 0.15, 0.56, -0.04);
    const thigh = new THREE.Mesh(thighGeo, fleshMat);
    thigh.position.set(0, -0.14, 0.04);
    thigh.rotation.x = -0.68;

    const kneeGrp = new THREE.Group();
    kneeGrp.position.set(0, -0.25, 0.13);
    const shin = new THREE.Mesh(shinGeo, fleshMat);
    shin.position.set(0, -0.15, -0.08);
    shin.rotation.x = 0.48;
    kneeGrp.add(shin);

    legGrp.add(thigh, kneeGrp);
    ghoulLegs.push(legGrp);
    ghoulKnees.push(kneeGrp);
    pivot.add(legGrp);
  }

  // Gaunt Pelvis + Hunched Sinewy Ribcage & Spine
  const pelvis = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.145, 0)), fleshMat);
  pelvis.position.set(0, 0.56, -0.04);
  pelvis.scale.set(1.05, 0.75, 0.88);

  const waist = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.28, 7)), fleshMat);
  waist.position.set(0, 0.7, 0.06);
  waist.rotation.x = 0.55;

  const upperChest = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.21, 0)), fleshMat);
  upperChest.position.set(0, 0.9, 0.19);
  upperChest.scale.set(1.14, 0.86, 1.12);
  pivot.add(pelvis, waist, upperChest);

  // Dorsal spine spikes + gaunt collarbones + protruding weathered rib arches + burial shroud rags
  const ragMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262925,
      map: textures?.fabricAlbedo ?? null,
      roughness: 0.94,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const shroudRags: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const ragPivot = new THREE.Group();
    ragPivot.position.set(side * 0.13, 0.56, -0.08);
    const ragStrip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.065, 0.38, 4), false), ragMat);
    ragStrip.position.y = -0.19;
    ragStrip.rotation.x = Math.PI;
    ragStrip.scale.set(1.1, 1.0, 0.25);
    ragPivot.add(ragStrip);
    shroudRags.push(ragPivot);
    pivot.add(ragPivot);

    const clavicle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.011, 0.2, 5)), ribMat);
    clavicle.position.set(side * 0.12, 0.98, 0.27);
    clavicle.rotation.z = side * 1.18;
    clavicle.rotation.y = side * -0.35;
    pivot.add(clavicle);
  }
  for (let r = 0; r < 5; r++) {
    const spine = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.125, 4)), ribMat);
    spine.position.set(0, 0.76 + r * 0.065, 0.01 + r * 0.042);
    spine.rotation.x = -0.92;
    pivot.add(spine);
  }
  for (let r = 0; r < 3; r++) {
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14 - r * 0.015, 0.014, 5, 8, Math.PI * 0.55)), ribMat);
      rib.position.set(side * 0.06, 0.81 + r * 0.06, 0.24);
      rib.rotation.x = Math.PI / 2 - 0.35;
      rib.rotation.z = side * -0.45;
      pivot.add(rib);
    }
  }

  // Articulated Shoulder -> Upper Arm -> Elbow -> Forearm + Clawed Forelimbs
  const upperArmG = trackGeo(new THREE.CylinderGeometry(0.056, 0.042, 0.38, 7));
  const foreArmG = trackGeo(new THREE.CylinderGeometry(0.04, 0.026, 0.42, 7));
  const clawG = trackGeo(new THREE.ConeGeometry(0.016, 0.13, 4));
  const ghoulArms: THREE.Group[] = [];
  const ghoulElbows: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.9, 0.24);

    const uArm = new THREE.Mesh(upperArmG, fleshMat);
    uArm.position.set(side * 0.02, -0.14, 0.1);
    uArm.rotation.x = -0.68;
    uArm.rotation.z = side * 0.16;
    shoulder.add(uArm);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.04, -0.28, 0.22);
    const fArm = new THREE.Mesh(foreArmG, fleshMat);
    fArm.position.set(0, -0.18, 0.05);
    fArm.rotation.x = 0.26;
    elbow.add(fArm);

    for (let c = -1; c <= 1; c++) {
      const cl = new THREE.Mesh(clawG, ribMat);
      cl.position.set(c * 0.026, -0.42, 0.12);
      cl.rotation.x = 2.6;
      elbow.add(cl);
    }
    shoulder.add(elbow);
    ghoulArms.push(shoulder);
    ghoulElbows.push(elbow);
    pivot.add(shoulder);
  }

  // Gaunt Angular Ghoul Skull + Snapping Fanged Jaw + Pointed Ears + Recessed Sockets
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 1.0, 0.41);
  const head = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.125, 0)), fleshMat);
  head.scale.set(0.84, 0.96, 1.18);
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.05, 0.01);
  const jaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.065, 0.14)), fleshMat);
  jaw.position.set(0, -0.03, 0.05);
  jawPivot.add(jaw);
  for (const side of [-1, 1]) {
    const lowerFang = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.008, 0.03, 4)), ribMat);
    lowerFang.position.set(side * 0.022, 0.01, 0.11);
    jawPivot.add(lowerFang);
  }
  headGrp.add(head, jawPivot);

  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 6, 6), false), socketMat);
    socket.position.set(side * 0.044, 0.01, 0.1);
    const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.014, 6, 6), false), feralEyeMat);
    eye.position.set(side * 0.044, 0.01, 0.122);
    const ear = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.095, 4)), fleshMat);
    ear.position.set(side * 0.105, 0.06, -0.03);
    ear.rotation.z = side * -0.78;
    ear.rotation.x = -0.3;
    const fang = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.009, 0.036, 4)), ribMat);
    fang.position.set(side * 0.024, -0.055, 0.12);
    fang.rotation.x = Math.PI;
    headGrp.add(socket, eye, ear, fang);
  }
  pivot.add(headGrp);
  withShadows(pivot, true, true);

  let lastFlashMode = -1;
  let lastWindup = false;

  return {
    root,
    update(elapsed, extra) {
      if (!root.visible) return;
      const lodFar = Boolean(extra?.lodFar);
      const t = elapsed * 2.1 + seedPhase;
      const speed = extra?.moveSpeed ?? 0;
      const stridePhase = extra?.stridePhase ?? t * 1.4;
      const strideAmp = lodFar ? 0 : Math.min(1, speed * 0.32 + (extra?.isTurningInPlace ? 0.5 : 0));
      const swing = strideAmp > 0 ? Math.sin(stridePhase) * 0.62 * strideAmp : 0;

      pivot.position.y =
        Math.sin(t) * 0.024 +
        (strideAmp > 0.05 ? Math.abs(Math.cos(stridePhase)) * 0.05 : 0) -
        (extra?.slopeDip ?? 0);
      pivot.rotation.y = Math.sin(t * 0.55) * 0.12;
      pivot.rotation.x = extra?.windup ? 0.15 : 0;

      if (!lodFar) {
        ghoulLegs[0].rotation.x = swing;
        ghoulLegs[1].rotation.x = -swing;
        ghoulKnees[0].rotation.x = Math.max(0, -swing * 0.72);
        ghoulKnees[1].rotation.x = Math.max(0, swing * 0.72);

        if (extra?.windup) {
          ghoulArms[0].rotation.x = -0.92;
          ghoulArms[1].rotation.x = -0.92;
          ghoulArms[0].rotation.z = -0.32;
          ghoulArms[1].rotation.z = 0.32;
          ghoulElbows[0].rotation.x = -0.58;
          ghoulElbows[1].rotation.x = -0.58;
        } else {
          const armSway = Math.sin(t * 0.9) * 0.08;
          ghoulArms[0].rotation.x = -swing * 0.72 + armSway;
          ghoulArms[1].rotation.x = swing * 0.72 - armSway;
          ghoulArms[0].rotation.z = 0;
          ghoulArms[1].rotation.z = 0;
          ghoulElbows[0].rotation.x = -0.2 - Math.max(0, swing) * 0.45;
          ghoulElbows[1].rotation.x = -0.2 - Math.max(0, -swing) * 0.45;
        }
        const twitch = Math.sin(t * 3.7 + seedPhase * 2.1) > 0.88 ? Math.sin(t * 17) * 0.12 : 0;
        headGrp.rotation.y = Math.sin(t * 0.75) * 0.16 + twitch;
        headGrp.rotation.z = twitch * 0.6;
        jawPivot.rotation.x = extra?.windup ? 0.44 : 0.08 + Math.max(0, Math.sin(t * 1.9)) * 0.14;
        shroudRags[0].rotation.x = 0.22 + strideAmp * 0.35 + Math.sin(t * 2.1) * 0.1;
        shroudRags[1].rotation.x = 0.22 + strideAmp * 0.35 - Math.sin(t * 2.1 + 0.5) * 0.1;
      }

      const isWindup = Boolean(extra?.windup);
      if (isWindup !== lastWindup) {
        lastWindup = isWindup;
        feralEyeMat.emissiveIntensity = isWindup ? 4.4 : 3.0;
      }
      const flashMode = extra?.hitFlash ? 1 : extra?.burning ? 2 : isWindup ? 3 : 0;
      if (flashMode !== lastFlashMode) {
        lastFlashMode = flashMode;
        if (flashMode === 1) {
          fleshMat.emissive.setHex(0xffffff);
          fleshMat.emissiveIntensity = 0.78;
        } else if (flashMode === 2) {
          fleshMat.emissive.setHex(0xf28c28);
          fleshMat.emissiveIntensity = 0.58;
        } else if (flashMode === 3) {
          fleshMat.emissive.setHex(0x5c161b);
          fleshMat.emissiveIntensity = 0.18;
        } else {
          fleshMat.emissive.setHex(0x000000);
          fleshMat.emissiveIntensity = 0;
        }
      }
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
