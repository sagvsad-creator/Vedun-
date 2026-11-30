import * as THREE from 'three';
import type { ActorVisualExtra } from './npcAndProps';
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
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    if (g.index && g.attributes.normal && g.attributes.uv) {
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
    new THREE.MeshPhysicalMaterial({
      color: 0xb6aa96,
      map: textures.woodAlbedo,
      roughnessMap: textures.woodRoughness,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(1.65, 1.65),
      roughness: 0.92,
      metalness: 0.04,
      clearcoat: 0.14,
      clearcoatRoughness: 0.74,
      sheen: 0.28,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0x3a4d2c),
    }),
  );
  const mossMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e2c1a,
      map: textures.mudAlbedo,
      normalMap: textures.mudNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.95,
      metalness: 0.02,
      sheen: 0.62,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color(0x36542b),
      flatShading: true,
    }),
  );
  const skullMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x736958,
      map: textures.stoneAlbedo,
      roughnessMap: textures.metalScratchRoughness,
      normalMap: textures.metalScratchNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.72,
      metalness: 0.06,
      clearcoat: 0.24,
      clearcoatRoughness: 0.46,
      flatShading: true,
    }),
  );
  const fetishCordMat = trackMat(
    new THREE.MeshPhysicalMaterial({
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
    trackGeo(new THREE.CircleGeometry(1.65, 24)),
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

  // Gnarled Root Legs + Spreading Root Feet inside pivots for stride animation
  const leshyLegs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.28, 1.24, 0.04);
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.18, -1.24, 0.1),
      new THREE.Vector3(side * 0.08, -0.59, -0.12),
      new THREE.Vector3(0, 0, 0),
    ]);
    const leg = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(legCurve, 12, 0.135, 8, false)), barkMat);
    legPivot.add(leg);

    for (let r = -1; r <= 1; r++) {
      const rootClaw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.078, 0.58, 6)), barkMat);
      rootClaw.position.set(side * 0.18 + r * 0.14, -1.16, 0.22);
      rootClaw.rotation.x = Math.PI / 2 - 0.28;
      rootClaw.rotation.z = -r * 0.35;
      legPivot.add(rootClaw);
    }
    leshyLegs.push(legPivot);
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

  const sapCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), amberEyeMat);
  sapCore.position.set(0, 1.82, 0.3);
  bodyPivot.add(sapCore);

  for (const side of [-1, 1]) {
    const sapVein = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.012, 0.62, 5)), amberEyeMat);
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
    bodyPivot.add(fetishCord, fetishSkull, fetishTooth);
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

  // Long Twisted Bark Arms + Gnarled Claws
  const armGroupL = new THREE.Group();
  const armGroupR = new THREE.Group();
  for (const [side, grp] of [
    [-1, armGroupL],
    [1, armGroupR],
  ] as const) {
    grp.position.set(side * 0.54, 2.24, 0.05);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.34, -0.52, 0.24),
      new THREE.Vector3(side * 0.42, -1.16, 0.54),
    ]);
    const armMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(armCurve, 12, 0.098, 7, false)), barkMat);
    grp.add(armMesh);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.03, 0.44, 5)), barkMat);
      claw.position.set(side * 0.42 + c * 0.07, -1.32, 0.6);
      claw.rotation.x = 0.62;
      grp.add(claw);
    }
    bodyPivot.add(grp);
  }

  // Sculpted Forward-Facing Deer Skull + Recessed Eye Hollows + Sweeping Antlers
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.58, 0.2);
  const cranium = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.2, 0)), skullMat);
  cranium.scale.set(0.88, 0.96, 1.14);
  const snout = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.135, 0.44, 6)), skullMat);
  snout.rotation.x = Math.PI / 2 + 0.28;
  snout.position.set(0, -0.1, 0.22);
  snout.scale.set(0.85, 1.0, 0.72);
  const mouthVoid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.14, 0.12)), cavityMat);
  mouthVoid.position.set(0, -0.15, 0.16);
  headGroup.add(cranium, snout, mouthVoid);

  for (const side of [-1, 1]) {
    const eyeSocket = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 6, 6)), cavityMat);
    eyeSocket.position.set(side * 0.095, 0.03, 0.14);
    const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.019, 6, 6)), amberEyeMat);
    eye.position.set(side * 0.095, 0.03, 0.175);
    headGroup.add(eyeSocket, eye);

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

  return {
    root,
    update(elapsed, extra) {
      const speed = extra?.moveSpeed ?? 0;
      const stridePhase = extra?.stridePhase ?? elapsed * 1.6;
      const strideAmp = extra?.lodFar ? 0 : Math.min(1, speed * 0.55 + (extra?.isTurningInPlace ? 0.5 : 0));
      const swing = Math.sin(stridePhase) * 0.38 * strideAmp;

      bodyPivot.rotation.z = Math.sin(elapsed * 0.9) * 0.035 + Math.cos(stridePhase) * 0.04 * strideAmp;
      bodyPivot.position.y =
        Math.sin(elapsed * 1.4) * 0.025 +
        (strideAmp > 0.05 ? Math.abs(Math.cos(stridePhase)) * 0.05 : 0) -
        (extra?.slopeDip ?? 0);

      if (!extra?.lodFar) {
        leshyLegs[0].rotation.x = swing;
        leshyLegs[1].rotation.x = -swing;
        armGroupL.rotation.x = extra?.windup ? -0.9 : Math.sin(elapsed * 1.1) * 0.08 - swing * 0.65;
        armGroupR.rotation.x = extra?.windup ? -0.9 : -Math.sin(elapsed * 1.1) * 0.08 + swing * 0.65;
      }
      headGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.14;
      amberEyeMat.emissiveIntensity = 2.6 + Math.sin(elapsed * 3.2) * 0.5;

      if (extra?.hitFlash) {
        barkMat.emissive.setHex(0xffffff);
        barkMat.emissiveIntensity = 0.75;
      } else if (extra?.burning) {
        barkMat.emissive.setHex(0xf28c28);
        barkMat.emissiveIntensity = 0.65;
      } else {
        barkMat.emissive.setHex(extra?.windup ? 0x8c2026 : 0x000000);
        barkMat.emissiveIntensity = extra?.windup ? 0.4 : 0;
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
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    if (g.index && g.attributes.normal && g.attributes.uv) {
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

  // Wet mottled corpse flesh with procedural pore/scratch micro-relief
  const fleshMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x313a37,
      normalMap: textures?.skinNormal ?? null,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: textures?.metalScratchRoughness ?? null,
      roughness: 0.46,
      metalness: 0.08,
      clearcoat: 0.4,
      clearcoatRoughness: 0.34,
      sheen: 0.3,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0x633336),
      flatShading: true,
    }),
  );
  const ribMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x626052,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      normalMap: textures?.metalScratchNormal ?? null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.54,
      metalness: 0.12,
      clearcoat: 0.28,
      clearcoatRoughness: 0.4,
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
    trackGeo(new THREE.CircleGeometry(0.82, 20)),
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

  // Crouched Humanoid Thigh + Shin Legs inside Hip Pivots
  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.055, 0.44, 7));
  const shinGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.036, 0.44, 7));
  const ghoulLegs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const legGrp = new THREE.Group();
    legGrp.position.set(side * 0.15, 0.56, -0.04);
    const thigh = new THREE.Mesh(thighGeo, fleshMat);
    thigh.position.set(0, -0.14, 0.04);
    thigh.rotation.x = -0.68;

    const shin = new THREE.Mesh(shinGeo, fleshMat);
    shin.position.set(0, -0.36, -0.01);
    shin.rotation.x = 0.48;
    legGrp.add(thigh, shin);
    ghoulLegs.push(legGrp);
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

  // Dorsal spine spikes + protruding weathered rib arches
  for (let r = 0; r < 4; r++) {
    const spine = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.025, 0.11, 4)), ribMat);
    spine.position.set(0, 0.8 + r * 0.075, 0.02 + r * 0.045);
    spine.rotation.x = -0.9;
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

  // Bent Clawed Forelimbs Reaching Forward Low Over Reeds
  const upperArmG = trackGeo(new THREE.CylinderGeometry(0.056, 0.042, 0.44, 7));
  const foreArmG = trackGeo(new THREE.CylinderGeometry(0.04, 0.026, 0.46, 7));
  const clawG = trackGeo(new THREE.ConeGeometry(0.016, 0.13, 4));
  for (const side of [-1, 1]) {
    const uArm = new THREE.Mesh(upperArmG, fleshMat);
    uArm.position.set(side * 0.25, 0.78, 0.3);
    uArm.rotation.x = -0.68;
    uArm.rotation.z = side * 0.2;

    const fArm = new THREE.Mesh(foreArmG, fleshMat);
    fArm.position.set(side * 0.27, 0.45, 0.48);
    fArm.rotation.x = 0.28;
    pivot.add(uArm, fArm);

    for (let c = -1; c <= 1; c++) {
      const cl = new THREE.Mesh(clawG, ribMat);
      cl.position.set(side * 0.27 + c * 0.026, 0.19, 0.55);
      cl.rotation.x = 2.6;
      pivot.add(cl);
    }
  }

  // Gaunt Angular Ghoul Skull + Snout + Fangs + Pointed Ears + Recessed Sockets
  const head = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.125, 0)), fleshMat);
  head.position.set(0, 1.0, 0.41);
  head.scale.set(0.84, 0.96, 1.18);
  const jaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.065, 0.14)), fleshMat);
  jaw.position.set(0, 0.92, 0.47);
  pivot.add(head, jaw);

  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 6, 6)), socketMat);
    socket.position.set(side * 0.044, 1.01, 0.51);
    const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.014, 6, 6)), feralEyeMat);
    eye.position.set(side * 0.044, 1.01, 0.532);
    const ear = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.095, 4)), fleshMat);
    ear.position.set(side * 0.105, 1.06, 0.38);
    ear.rotation.z = side * -0.78;
    ear.rotation.x = -0.3;
    const fang = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.009, 0.036, 4)), ribMat);
    fang.position.set(side * 0.024, 0.945, 0.53);
    fang.rotation.x = Math.PI;
    pivot.add(socket, eye, ear, fang);
  }
  withShadows(pivot, true, true);

  return {
    root,
    update(elapsed, extra) {
      const t = elapsed * 2.1 + seedPhase;
      const speed = extra?.moveSpeed ?? 0;
      const stridePhase = extra?.stridePhase ?? t * 1.4;
      const strideAmp = extra?.lodFar ? 0 : Math.min(1, speed * 0.32 + (extra?.isTurningInPlace ? 0.5 : 0));
      const swing = Math.sin(stridePhase) * 0.62 * strideAmp;

      pivot.position.y =
        Math.sin(t) * 0.024 +
        (strideAmp > 0.05 ? Math.abs(Math.cos(stridePhase)) * 0.05 : 0) -
        (extra?.slopeDip ?? 0);
      pivot.rotation.y = Math.sin(t * 0.55) * 0.12;

      if (!extra?.lodFar) {
        ghoulLegs[0].rotation.x = swing;
        ghoulLegs[1].rotation.x = -swing;
      }

      if (extra?.hitFlash) {
        fleshMat.emissive.setHex(0xffffff);
        fleshMat.emissiveIntensity = 0.85;
      } else if (extra?.burning) {
        fleshMat.emissive.setHex(0xf28c28);
        fleshMat.emissiveIntensity = 0.72;
      } else {
        fleshMat.emissive.setHex(extra?.windup ? 0xc9343a : 0x000000);
        fleshMat.emissiveIntensity = extra?.windup ? 0.5 : 0;
      }
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
