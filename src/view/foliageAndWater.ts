import * as THREE from 'three';
import { createRng } from '../core/rng';
import { CLEARING_OBSTACLES, WATER_LEVEL, channelDepthAt, groundHeightAt } from '../world/terrain';
import {
  buildBarrowCrypt,
  buildSlavicHut,
  buildZbruchIdolShrine,
  type BarrowRig,
  type HutRig,
  type ShrineRig,
} from './slavicArchitecture';
import type { AAATextureSuite } from './textures';
import type { TodPhase } from '../core/events';

export interface ClearingWorldRig {
  group: THREE.Group;
  fireLight: THREE.PointLight;
  idolEmberLight: THREE.PointLight;
  setDrained(drained: boolean): void;
  update(elapsed: number, fireBaseIntensity: number, tod: TodPhase, heroX?: number, heroZ?: number): void;
  updateLods(camera: THREE.Camera): void;
  dispose(): void;
}

export function createClearingWorld(
  textures: AAATextureSuite,
  seed: number,
  isSoftwareGl: boolean,
): ClearingWorldRig {
  const rng = createRng(seed ^ 0x517cc1b7);
  const group = new THREE.Group();

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // =========================================================================
  // 1. Deformed Velen Peat, Mud & Moss Terrain with Vertex Color Blending
  // =========================================================================
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(118, 118, 96, 96));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tCol = new Float32Array(tPos.count * 3);
  const cDryMoss = new THREE.Color(0x6e8068);
  const cMud = new THREE.Color(0x524538);
  const cWetBank = new THREE.Color(0x161c19);
  const cTmp = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const y = groundHeightAt(x, z);
    tPos.setY(i, y);

    const ch = channelDepthAt(x, z);
    const radial = Math.min(1, Math.hypot(x, z) / 28);
    if (ch > 0.06) {
      cTmp.copy(cWetBank);
    } else {
      cTmp.copy(cMud).lerp(cDryMoss, 0.32 + radial * 0.56);
    }
    tCol[i * 3] = cTmp.r;
    tCol[i * 3 + 1] = cTmp.g;
    tCol[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: textures.mudAlbedo,
      roughnessMap: textures.mudRoughness,
      normalMap: textures.mudNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 1.0,
      metalness: 0.08,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = !isSoftwareGl;
  group.add(terrainMesh);

  // =========================================================================
  // 2. Dark Mirror-Reflective Meandering Swamp Creek Water
  // =========================================================================
  const waterUniforms = { uTime: { value: 0 } };
  const waterGeo = trackGeo(new THREE.PlaneGeometry(64, 96, 16, 24));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1615,
      roughness: 0.12,
      metalness: 0.32,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      iridescence: 0.18,
      iridescenceIOR: 1.33,
      envMapIntensity: 0.82,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(1.08, 1.08),
      transparent: true,
      opacity: 0.91,
    }),
  );
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      transformed.y += sin(position.x * 0.7 + uTime * 1.6) * 0.014 + cos(position.z * 0.55 - uTime * 1.2) * 0.012;
      `,
    );
  };
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(2.5, WATER_LEVEL, -6);
  waterMesh.receiveShadow = !isSoftwareGl;
  group.add(waterMesh);

  // =========================================================================
  // 3. Weathered Slavic Village Huts, Zbruch Idol Shrine & Sunken Barrow
  // =========================================================================
  const hutLeft: HutRig = buildSlavicHut({ textures, trackGeo, trackMat, seed: seed ^ 101, withLight: true, isSoftwareGl });
  hutLeft.group.position.set(-10.8, groundHeightAt(-10.8, -2.5) - 0.12, -2.5);
  hutLeft.group.rotation.y = 0.62;
  group.add(hutLeft.group);

  const hutRight: HutRig = buildSlavicHut({ textures, trackGeo, trackMat, seed: seed ^ 202, withLight: false, isSoftwareGl });
  hutRight.group.position.set(11.4, groundHeightAt(11.4, -4.2) - 0.12, -4.2);
  hutRight.group.rotation.y = -0.68;
  group.add(hutRight.group);

  const hutFar: HutRig = buildSlavicHut({ textures, trackGeo, trackMat, seed: seed ^ 303, withLight: false, isSoftwareGl });
  const hutFarLod = new THREE.LOD();
  hutFarLod.position.set(-14.5, groundHeightAt(-14.5, -18) - 0.15, -18);
  hutFarLod.rotation.y = 0.28;
  hutFarLod.scale.setScalar(0.92);
  hutFarLod.addLevel(hutFar.group, 0);

  const hutProxyGroup = new THREE.Group();
  const proxyWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      color: 0x6f5a46,
      roughness: 0.92,
    }),
  );
  const proxyRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.thatchAlbedo,
      color: 0x5c4f3d,
      roughness: 0.95,
    }),
  );
  const proxyWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 2.3, 3.6)), proxyWallMat);
  proxyWall.position.y = 1.15;
  const proxyRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.4, 2.5, 4)), proxyRoofMat);
  proxyRoof.position.y = 3.5;
  proxyRoof.rotation.y = Math.PI / 4;
  hutProxyGroup.add(proxyWall, proxyRoof);
  hutFarLod.addLevel(hutProxyGroup, 26);
  group.add(hutFarLod);

  const shrine: ShrineRig = buildZbruchIdolShrine({ textures, trackGeo, trackMat, isSoftwareGl });
  shrine.group.position.set(0, groundHeightAt(0, -7.5) - 0.04, -7.5);
  group.add(shrine.group);

  const barrow: BarrowRig = buildBarrowCrypt({ textures, trackGeo, trackMat, isSoftwareGl });
  barrow.group.position.set(-7.2, groundHeightAt(-7.2, -16.8) - 0.1, -16.8);
  barrow.group.rotation.y = 0.42;
  group.add(barrow.group);

  // =========================================================================
  // 4. Campfire Hearth with Soft Layered Flame Tongues + Footbridge
  // =========================================================================
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodAlbedo,
      roughnessMap: textures.woodRoughness,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.9,
      metalness: 0.04,
    }),
  );
  const stoneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.stoneAlbedo,
      normalMap: textures.stoneNormal,
      roughness: 0.78,
      metalness: 0.06,
      clearcoat: 0.24,
      clearcoatRoughness: 0.45,
      flatShading: true,
    }),
  );
  const emberBedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd94814,
      emissive: 0xf26419,
      emissiveIntensity: 2.2,
      roughness: 0.65,
    }),
  );
  const flameSpriteMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.fireFlameSprite,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const fireX = 3.6;
  const fireZ = -0.6;
  const fireY = groundHeightAt(fireX, fireZ);
  const campfireGroup = new THREE.Group();
  campfireGroup.position.set(fireX, fireY, fireZ);

  const dummy = new THREE.Object3D();
  const ringStoneGeo = trackGeo(new THREE.DodecahedronGeometry(0.21, 0));
  const ringStonesInst = new THREE.InstancedMesh(ringStoneGeo, stoneMat, 9);
  ringStonesInst.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.68, 0.09, Math.sin(a) * 0.68);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(1.25, 0.65, 1.05);
    dummy.updateMatrix();
    ringStonesInst.setMatrixAt(i, dummy.matrix);
  }
  ringStonesInst.instanceMatrix.needsUpdate = true;
  ringStonesInst.computeBoundingSphere();
  campfireGroup.add(ringStonesInst);

  const emberBed = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.38, 10, 6)), emberBedMat);
  emberBed.scale.set(1.1, 0.25, 1.1);
  emberBed.position.y = 0.06;
  campfireGroup.add(emberBed);

  const fireLogGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 1.05, 7));
  const fireLogsInst = new THREE.InstancedMesh(fireLogGeo, woodMat, 4);
  for (let i = 0; i < 4; i++) {
    dummy.position.set(0, 0.16, 0);
    dummy.rotation.set(0, (i * Math.PI) / 4, Math.PI / 2 - 0.24);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fireLogsInst.setMatrixAt(i, dummy.matrix);
  }
  fireLogsInst.instanceMatrix.needsUpdate = true;
  fireLogsInst.computeBoundingSphere();
  campfireGroup.add(fireLogsInst);

  // Layered flickering flame cards (crossed soft sprite planes, never white triangle)
  const flamePlanes: THREE.Mesh[] = [];
  const flamePlaneGeo = trackGeo(new THREE.PlaneGeometry(0.88, 1.18));
  for (let i = 0; i < 3; i++) {
    const fp = new THREE.Mesh(flamePlaneGeo, flameSpriteMat);
    fp.position.set((i - 1) * 0.06, 0.56, (i % 2 === 0 ? 1 : -1) * 0.04);
    fp.rotation.y = (i * Math.PI) / 3;
    campfireGroup.add(fp);
    flamePlanes.push(fp);
  }
  group.add(campfireGroup);

  const fireLight = new THREE.PointLight(0xf28c28, 4.4, 24, 1.5);
  fireLight.position.set(fireX, fireY + 1.05, fireZ);
  group.add(fireLight);

  // Wooden plank footbridge across bog channel near hero start (InstancedMesh)
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(2.3, WATER_LEVEL + 0.24, 3.8);
  bridgeGroup.rotation.y = -0.18;
  const plankGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.08, 1.85));
  const planksInst = new THREE.InstancedMesh(plankGeo, woodMat, 8);
  planksInst.castShadow = !isSoftwareGl;
  planksInst.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < 8; i++) {
    dummy.position.set(-1.5 + i * 0.44, Math.sin(i * 0.45) * 0.04, 0);
    dummy.rotation.set(0, rng.range(-0.04, 0.04), 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    planksInst.setMatrixAt(i, dummy.matrix);
  }
  planksInst.instanceMatrix.needsUpdate = true;
  planksInst.computeBoundingSphere();
  bridgeGroup.add(planksInst);

  const beamGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 3.8, 7));
  beamGeo.rotateZ(Math.PI / 2);
  const beamsInst = new THREE.InstancedMesh(beamGeo, woodMat, 2);
  [-0.62, 0.62].forEach((bz, idx) => {
    dummy.position.set(0, -0.06, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    beamsInst.setMatrixAt(idx, dummy.matrix);
  });
  beamsInst.instanceMatrix.needsUpdate = true;
  beamsInst.computeBoundingSphere();
  bridgeGroup.add(beamsInst);
  group.add(bridgeGroup);

  // =========================================================================
  // 5. Fallen Mossy Log, Standing Menhirs & Stepping Stones
  // =========================================================================
  const fallenObs = CLEARING_OBSTACLES[4];
  const fallenLog = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.4, 2.75, 9)), woodMat);
  fallenLog.rotation.z = Math.PI / 2;
  fallenLog.rotation.y = 0.48;
  fallenLog.position.set(fallenObs.x, groundHeightAt(fallenObs.x, fallenObs.z) + 0.22, fallenObs.z);
  fallenLog.castShadow = !isSoftwareGl;
  fallenLog.receiveShadow = !isSoftwareGl;
  group.add(fallenLog);

  const totemPos: [number, number, number][] = [
    [7.8, -15.4, 0.92],
    [9.1, -12.8, 1.1],
    [2.6, -16.8, 0.85],
  ];
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.44, 3.0, 5));
  const menhirsInst = new THREE.InstancedMesh(pillarGeo, stoneMat, totemPos.length);
  menhirsInst.castShadow = !isSoftwareGl;
  menhirsInst.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < totemPos.length; i++) {
    const [tx, tz, sc] = totemPos[i];
    dummy.position.set(tx, groundHeightAt(tx, tz) + 1.4 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(0, rng.range(0, Math.PI), rng.range(-0.07, 0.07));
    dummy.updateMatrix();
    menhirsInst.setMatrixAt(i, dummy.matrix);
  }
  menhirsInst.instanceMatrix.needsUpdate = true;
  menhirsInst.computeBoundingSphere();
  group.add(menhirsInst);

  const stepStoneGeo = trackGeo(new THREE.DodecahedronGeometry(0.38, 0));
  const stepPositions: [number, number][] = [
    [-0.9, 5.2],
    [0.8, 4.9],
    [-1.4, -3.2],
    [1.6, -4.4],
    [4.4, -2.5],
  ];
  const stepStonesInst = new THREE.InstancedMesh(stepStoneGeo, stoneMat, stepPositions.length);
  stepStonesInst.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < stepPositions.length; i++) {
    const [sx, sz] = stepPositions[i];
    dummy.position.set(sx, groundHeightAt(sx, sz) + 0.03, sz);
    dummy.rotation.set(0, rng.range(0, Math.PI), 0);
    dummy.scale.set(1.3, 0.28, 1.1);
    dummy.updateMatrix();
    stepStonesInst.setMatrixAt(i, dummy.matrix);
  }
  stepStonesInst.instanceMatrix.needsUpdate = true;
  stepStonesInst.computeBoundingSphere();
  group.add(stepStonesInst);

  // =========================================================================
  // 6. Ragged Multi-Tier Velen Spruces (Inner + Quadrant THREE.LOD Outer Ring) + Birches + Roots
  // =========================================================================
  const PINE_COUNT = 165;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.36, 5.6, 7));
  trunkGeo.translate(0, 2.8, 0);

  const makeCanopyTier = (radius: number, height: number, yBase: number) => {
    const g = trackGeo(new THREE.ConeGeometry(radius, height, 11, 3));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.2) {
        const j = 0.72 + Math.sin(i * 3.1) * 0.34;
        const droop = Math.abs(Math.cos(i * 2.3)) * 0.42;
        p.setXYZ(i, vx * j, vy - droop, vz * j);
      }
    }
    g.translate(0, yBase, 0);
    g.computeVertexNormals();
    return g;
  };
  const tier1Geo = makeCanopyTier(2.35, 3.6, 4.2);
  const tier2Geo = makeCanopyTier(1.82, 3.3, 6.1);
  const tier3Geo = makeCanopyTier(1.22, 2.9, 8.0);
  // Single low-poly pinched spruce silhouette for far outer-quadrant LOD (>= 52m from camera)
  const farCanopyProxyGeo = trackGeo(new THREE.ConeGeometry(2.1, 6.9, 7, 3));
  {
    const fp = farCanopyProxyGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const fx = fp.getX(i);
      const fy = fp.getY(i);
      const fz = fp.getZ(i);
      const rad = Math.hypot(fx, fz);
      if (rad > 0.18) {
        const tierPinch = 0.8 + Math.sin((fy + 3.45) * 1.95) * 0.24;
        fp.setXYZ(i, fx * tierPinch, fy, fz * tierPinch);
      }
    }
    farCanopyProxyGeo.computeVertexNormals();
  }
  farCanopyProxyGeo.translate(0, 5.8, 0);

  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      roughness: 0.93,
      metalness: 0.02,
    }),
  );
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x243429,
      roughness: 0.89,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  interface PineRecord {
    matrix: THREE.Matrix4;
    tint: THREE.Color;
  }
  const innerPines: PineRecord[] = [];
  const quadBuckets: PineRecord[][] = [[], [], [], []];

  const tint = new THREE.Color();
  for (let i = 0; i < PINE_COUNT; i++) {
    const angle = (i / PINE_COUNT) * Math.PI * 2 + rng.range(-0.1, 0.1);
    const radius = i < 46 ? rng.range(18, 26) : rng.range(26, 52);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const inSkyGap = tz < -16 && tx > -15 && tx < -4;
    const ty = groundHeightAt(tx, tz) - 0.18;
    const scale = inSkyGap ? rng.range(0.45, 0.62) : rng.range(0.86, 1.46);

    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(rng.range(-0.06, 0.06), rng.range(0, Math.PI * 2), rng.range(-0.06, 0.06));
    dummy.scale.set(scale, scale * rng.range(0.88, 1.3), scale);
    dummy.updateMatrix();

    const rec: PineRecord = {
      matrix: dummy.matrix.clone(),
      tint: new THREE.Color().setHSL(0.36 + rng.range(-0.04, 0.03), 0.18, 0.14 + rng.range(-0.03, 0.04)),
    };
    if (i < 46) {
      innerPines.push(rec);
    } else {
      const q = (tx >= 0 ? 1 : 0) + (tz >= 0 ? 2 : 0);
      quadBuckets[q].push(rec);
    }
  }

  const buildPineBatch = (records: PineRecord[], castInnerShadows: boolean, lodGroup: THREE.Group | null) => {
    if (records.length === 0) return;
    const trInst = new THREE.InstancedMesh(trunkGeo, barkMat, records.length);
    const t1Inst = new THREE.InstancedMesh(tier1Geo, foliageMat, records.length);
    const t2Inst = new THREE.InstancedMesh(tier2Geo, foliageMat, records.length);
    const t3Inst = new THREE.InstancedMesh(tier3Geo, foliageMat, records.length);
    trInst.castShadow = castInnerShadows && !isSoftwareGl;
    t1Inst.castShadow = castInnerShadows && !isSoftwareGl;
    for (let j = 0; j < records.length; j++) {
      const r = records[j];
      trInst.setMatrixAt(j, r.matrix);
      t1Inst.setMatrixAt(j, r.matrix);
      t2Inst.setMatrixAt(j, r.matrix);
      t3Inst.setMatrixAt(j, r.matrix);
      t1Inst.setColorAt(j, r.tint);
      t2Inst.setColorAt(j, r.tint);
      t3Inst.setColorAt(j, r.tint);
    }
    for (const inst of [trInst, t1Inst, t2Inst, t3Inst]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
    }
    if (t1Inst.instanceColor) t1Inst.instanceColor.needsUpdate = true;
    if (t2Inst.instanceColor) t2Inst.instanceColor.needsUpdate = true;
    if (t3Inst.instanceColor) t3Inst.instanceColor.needsUpdate = true;
    (lodGroup ?? group).add(trInst, t1Inst, t2Inst, t3Inst);
  };

  buildPineBatch(innerPines, true, null);

  const pineQuadLods: THREE.LOD[] = [];
  const quadCenters: [number, number][] = [
    [-34, -34],
    [34, -34],
    [-34, 34],
    [34, 34],
  ];
  for (let q = 0; q < 4; q++) {
    const records = quadBuckets[q];
    if (records.length === 0) continue;
    const [qx, qz] = quadCenters[q];
    const qLod = new THREE.LOD();
    qLod.position.set(qx, 0, qz);

    // Offset matrices into quadrant-local coordinates so THREE.LOD distance evaluates at quadrant center
    const localRecords = records.map((r) => {
      const m = r.matrix.clone();
      m.elements[12] -= qx;
      m.elements[14] -= qz;
      return { matrix: m, tint: r.tint };
    });

    const highGrp = new THREE.Group();
    buildPineBatch(localRecords, false, highGrp);
    qLod.addLevel(highGrp, 0);

    const lowGrp = new THREE.Group();
    const proxyTrunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, localRecords.length);
    const proxyCrownInst = new THREE.InstancedMesh(farCanopyProxyGeo, foliageMat, localRecords.length);
    for (let j = 0; j < localRecords.length; j++) {
      proxyTrunkInst.setMatrixAt(j, localRecords[j].matrix);
      proxyCrownInst.setMatrixAt(j, localRecords[j].matrix);
      proxyCrownInst.setColorAt(j, localRecords[j].tint);
    }
    proxyTrunkInst.instanceMatrix.needsUpdate = true;
    proxyCrownInst.instanceMatrix.needsUpdate = true;
    if (proxyCrownInst.instanceColor) proxyCrownInst.instanceColor.needsUpdate = true;
    proxyTrunkInst.computeBoundingSphere();
    proxyCrownInst.computeBoundingSphere();
    lowGrp.add(proxyTrunkInst, proxyCrownInst);
    qLod.addLevel(lowGrp, 52);

    group.add(qLod);
    pineQuadLods.push(qLod);
  }

  // Textured Gnarled Silver Birches with Slender Upper Branches & Sparse Autumn/Bog Foliage
  const birchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.birchAlbedo,
      normalMap: textures.woodNormal,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const birchTwigMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e211c,
      roughness: 0.92,
    }),
  );
  const birchPositions: [number, number][] = [
    [-7.5, -10.5],
    [-8.8, -11.4],
    [8.2, -9.8],
    [10.2, -11.8],
    [-12.5, -7.8],
    [13.4, 2.2],
  ];
  const birchTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.15, 8.6, 7));
  const birchForkGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.046, 2.7, 5));
  const birchTwigGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.016, 1.35, 4));
  const birchTrunksInst = new THREE.InstancedMesh(birchTrunkGeo, birchMat, birchPositions.length);
  const birchForksInst = new THREE.InstancedMesh(birchForkGeo, birchMat, birchPositions.length * 5);
  const birchTwigsInst = new THREE.InstancedMesh(birchTwigGeo, birchTwigMat, birchPositions.length * 5);
  birchTrunksInst.castShadow = !isSoftwareGl;

  let forkIdx = 0;
  for (let b = 0; b < birchPositions.length; b++) {
    const [bx, bz] = birchPositions[b];
    const by = groundHeightAt(bx, bz);
    dummy.position.set(bx, by + 4.3, bz);
    dummy.rotation.set(0, 0, rng.range(-0.06, 0.06));
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    birchTrunksInst.setMatrixAt(b, dummy.matrix);

    for (let k = 0; k < 5; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      dummy.position.set(bx + side * 0.52, by + 5.1 + k * 0.65, bz + rng.range(-0.28, 0.28));
      dummy.rotation.set(rng.range(-0.22, 0.22), 0, -side * rng.range(0.36, 0.64));
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      birchForksInst.setMatrixAt(forkIdx, dummy.matrix);

      dummy.position.set(bx + side * 0.96, by + 6.25 + k * 0.62, bz + rng.range(-0.25, 0.25));
      dummy.rotation.set(rng.range(-0.3, 0.3), 0, -side * rng.range(0.6, 1.05));
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      birchTwigsInst.setMatrixAt(forkIdx, dummy.matrix);
      forkIdx++;
    }
  }
  for (const inst of [birchTrunksInst, birchForksInst, birchTwigsInst]) {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }
  group.add(birchTrunksInst, birchForksInst, birchTwigsInst);

  const rootCurves: [number, number, number][][] = [
    [
      [7.8, 0.0, -7.2],
      [6.4, 0.35, -6.5],
      [5.1, 0.05, -5.6],
    ],
    [
      [-7.2, 0.0, 2.5],
      [-5.9, 0.38, 1.9],
      [-4.6, 0.02, 1.4],
    ],
  ];
  for (const pts of rootCurves) {
    const curve = new THREE.CatmullRomCurve3(
      pts.map(([rx, ry, rz]) => new THREE.Vector3(rx, groundHeightAt(rx, rz) + ry, rz)),
    );
    const rootMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 12, 0.14, 6, false)), woodMat);
    rootMesh.castShadow = !isSoftwareGl;
    rootMesh.receiveShadow = !isSoftwareGl;
    group.add(rootMesh);
  }

  // =========================================================================
  // 7. Swaying Bog Reeds (Near Multi-Seg + Outer Low-Poly + Hero Wind Culling)
  // =========================================================================
  const REED_COUNT = 340;
  const reedGeoNear = trackGeo(new THREE.CylinderGeometry(0.012, 0.032, 1.18, 4, 3));
  reedGeoNear.translate(0, 0.59, 0);
  const reedGeoFar = trackGeo(new THREE.CylinderGeometry(0.014, 0.032, 1.18, 3, 1));
  reedGeoFar.translate(0, 0.59, 0);

  const windUniforms = {
    uTime: { value: 0 },
    uHeroPos: { value: new THREE.Vector3() },
  };
  const reedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4834,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  reedMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uHeroPos = windUniforms.uHeroPos;
    shader.vertexShader = `uniform float uTime;\nuniform vec3 uHeroPos;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float reedWindMask = 1.0;
      #ifdef USE_INSTANCING
        vec3 reedWorldPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        reedWindMask = 1.0 - smoothstep(11.0, 17.0, distance(reedWorldPos.xz, uHeroPos.xz));
      #endif
      float sway = sin(uTime * 1.9 + position.y * 2.5 + float(gl_InstanceID) * 0.7) * 0.12 * position.y * reedWindMask;
      transformed.x += sway;
      transformed.z += sway * 0.6;
      `,
    );
  };

  interface ReedRecord {
    matrix: THREE.Matrix4;
    tint: THREE.Color;
  }
  const nearReeds: ReedRecord[] = [];
  const farReeds: ReedRecord[] = [];
  for (let i = 0; i < REED_COUNT; i++) {
    let rx = 0;
    let rz = 0;
    for (let attempt = 0; attempt < 6; attempt++) {
      rz = rng.range(-20, 9);
      const curveX = 2.6 + Math.sin(rz * 0.14) * 3.2;
      const bankSide = i % 2 === 0 ? -1 : 1;
      rx = curveX + bankSide * rng.range(1.1, 3.8);
      if (Math.hypot(rx - 2.3, rz - 3.8) > 2.6 && Math.hypot(rx - fireX, rz - fireZ) > 1.8) break;
    }
    const ry = groundHeightAt(rx, rz) - 0.05;
    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(rng.range(-0.14, 0.14), rng.range(0, Math.PI * 2), rng.range(-0.14, 0.14));
    dummy.scale.set(rng.range(0.7, 1.3), rng.range(0.65, 1.35), rng.range(0.7, 1.3));
    dummy.updateMatrix();

    const rRec: ReedRecord = {
      matrix: dummy.matrix.clone(),
      tint: new THREE.Color().setHSL(0.24 + rng.range(-0.04, 0.04), 0.24, 0.22 + rng.range(-0.05, 0.06)),
    };
    if (Math.hypot(rx, rz) <= 13) nearReeds.push(rRec);
    else farReeds.push(rRec);
  }
  for (const [list, geo] of [
    [nearReeds, reedGeoNear],
    [farReeds, reedGeoFar],
  ] as const) {
    if (list.length === 0) continue;
    const inst = new THREE.InstancedMesh(geo, reedMat, list.length);
    for (let i = 0; i < list.length; i++) {
      inst.setMatrixAt(i, list[i].matrix);
      inst.setColorAt(i, list[i].tint);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // Subtle damp-woodland mushroom caps near shrine & fallen logs
  const FUNGI_COUNT = 18;
  const fungiGeo = trackGeo(new THREE.SphereGeometry(0.065, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.52));
  fungiGeo.translate(0, 0.04, 0);
  const fungiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4d44,
      emissive: 0x2c685e,
      emissiveIntensity: 0.25,
      roughness: 0.72,
    }),
  );
  const fungiInst = new THREE.InstancedMesh(fungiGeo, fungiMat, FUNGI_COUNT);
  for (let i = 0; i < FUNGI_COUNT; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(3.0, 14.5);
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r - 5;
    dummy.position.set(fx, groundHeightAt(fx, fz) - 0.01, fz);
    dummy.rotation.set(rng.range(-0.12, 0.12), rng.range(0, Math.PI * 2), rng.range(-0.12, 0.12));
    dummy.scale.setScalar(rng.range(0.65, 1.25));
    dummy.updateMatrix();
    fungiInst.setMatrixAt(i, dummy.matrix);
  }
  fungiInst.instanceMatrix.needsUpdate = true;
  fungiInst.computeBoundingSphere();
  group.add(fungiInst);

  // =========================================================================
  // 7b. Instanced Moss-Covered Boulders, Curved Multi-Blade Bog Grass & Fallen Leaves
  // =========================================================================
  // Mossy boulders & shoreline pebbles (vertex-perturbed dodecahedron with granite/moss vertex tint)
  const ROCK_COUNT = 58;
  const mossRockGeo = trackGeo(new THREE.DodecahedronGeometry(0.38, 1));
  const mrPos = mossRockGeo.attributes.position;
  const mrCol = new Float32Array(mrPos.count * 3);
  const cGranite = new THREE.Color(0x474a49);
  const cRockMoss = new THREE.Color(0x3a4d34);
  for (let i = 0; i < mrPos.count; i++) {
    const vx = mrPos.getX(i);
    const vy = mrPos.getY(i);
    const vz = mrPos.getZ(i);
    const n = 0.84 + 0.24 * Math.sin(vx * 7.3 + vz * 5.1) * Math.cos(vy * 6.4);
    mrPos.setXYZ(i, vx * n, vy * (vy > 0 ? 0.72 * n : 0.55), vz * n);
    const mossBlend = Math.max(0, Math.min(1, (vy + 0.06) * 2.1));
    cTmp.copy(cGranite).lerp(cRockMoss, mossBlend);
    mrCol[i * 3] = cTmp.r;
    mrCol[i * 3 + 1] = cTmp.g;
    mrCol[i * 3 + 2] = cTmp.b;
  }
  mossRockGeo.setAttribute('color', new THREE.BufferAttribute(mrCol, 3));
  mossRockGeo.computeVertexNormals();

  const mossRockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: textures.stoneAlbedo,
      normalMap: textures.stoneNormal,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const mossRocksInst = new THREE.InstancedMesh(mossRockGeo, mossRockMat, ROCK_COUNT);
  mossRocksInst.castShadow = !isSoftwareGl;
  mossRocksInst.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < ROCK_COUNT; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const dist = i < 20 ? rng.range(4.2, 13.5) : rng.range(13.5, 25.0);
    const rx = Math.cos(ang) * dist;
    const rz = Math.sin(ang) * dist - 4.0;
    // Keep campfire hearth & spawn clear
    if (Math.hypot(rx - fireX, rz - fireZ) < 2.2 || Math.hypot(rx, rz - 4.5) < 2.1) {
      dummy.position.set(rx + 6.5, groundHeightAt(rx + 6.5, rz) - 0.08, rz);
    } else {
      dummy.position.set(rx, groundHeightAt(rx, rz) - 0.07, rz);
    }
    dummy.rotation.set(rng.range(-0.2, 0.2), rng.range(0, Math.PI * 2), rng.range(-0.2, 0.2));
    const rs = rng.range(0.55, 1.55);
    dummy.scale.set(rs * rng.range(0.85, 1.3), rs * rng.range(0.6, 1.0), rs * rng.range(0.85, 1.3));
    dummy.updateMatrix();
    mossRocksInst.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.28 + rng.range(-0.04, 0.04), 0.12, 0.85 + rng.range(-0.15, 0.15));
    mossRocksInst.setColorAt(i, tint);
  }
  mossRocksInst.instanceMatrix.needsUpdate = true;
  if (mossRocksInst.instanceColor) mossRocksInst.instanceColor.needsUpdate = true;
  mossRocksInst.computeBoundingSphere();
  group.add(mossRocksInst);

  // Curved multi-blade bog grass tufts (Near 3-segment arched + Outer THREE.LOD + Hero wind distance cull)
  const GRASS_COUNT = 460;
  const buildGrassTuftGeo = (heightSegs: number): THREE.BufferGeometry => {
    const b1 = new THREE.PlaneGeometry(0.18, 0.44, 1, heightSegs);
    b1.translate(0, 0.22, 0);
    const p1 = b1.attributes.position;
    for (let i = 0; i < p1.count; i++) {
      const y = p1.getY(i);
      const t = Math.max(0, y / 0.44);
      p1.setX(i, p1.getX(i) * (1 - t * 0.82));
      p1.setZ(i, t * t * 0.11);
    }
    const b2 = b1.clone();
    b2.rotateY(Math.PI * 0.46);
    b2.translate(0.03, 0, -0.02);

    const posA = b1.attributes.position.array as Float32Array;
    const posB = b2.attributes.position.array as Float32Array;
    const normA = b1.attributes.normal.array as Float32Array;
    const normB = b2.attributes.normal.array as Float32Array;
    const idxA = Array.from(b1.index!.array);
    const vCountA = b1.attributes.position.count;
    const idxB = Array.from(b2.index!.array).map((n) => n + vCountA);

    const merged = trackGeo(new THREE.BufferGeometry());
    const pos = new Float32Array(posA.length + posB.length);
    pos.set(posA, 0);
    pos.set(posB, posA.length);
    const norm = new Float32Array(normA.length + normB.length);
    norm.set(normA, 0);
    norm.set(normB, normA.length);

    const totalV = pos.length / 3;
    const cols = new Float32Array(totalV * 3);
    const rootC = new THREE.Color(0x1f281b);
    const tipC = new THREE.Color(0x52643d);
    for (let i = 0; i < totalV; i++) {
      const hFrac = Math.max(0, Math.min(1, pos[i * 3 + 1] / 0.44));
      cTmp.copy(rootC).lerp(tipC, hFrac);
      cols[i * 3] = cTmp.r;
      cols[i * 3 + 1] = cTmp.g;
      cols[i * 3 + 2] = cTmp.b;
    }

    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    merged.setIndex([...idxA, ...idxB]);
    merged.computeVertexNormals();
    b1.dispose();
    b2.dispose();
    return merged;
  };

  const grassTuftGeoNear = buildGrassTuftGeo(3);
  const grassTuftGeoFar = buildGrassTuftGeo(1);
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uHeroPos = windUniforms.uHeroPos;
    shader.vertexShader = `uniform float uTime;\nuniform vec3 uHeroPos;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float grassWindMask = 1.0;
      #ifdef USE_INSTANCING
        vec3 grassWorldPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        grassWindMask = 1.0 - smoothstep(10.5, 16.5, distance(grassWorldPos.xz, uHeroPos.xz));
      #endif
      float gSway = sin(uTime * 2.25 + position.y * 4.0 + float(gl_InstanceID) * 0.85) * 0.14 * position.y * grassWindMask;
      transformed.x += gSway;
      transformed.z += gSway * 0.55;
      `,
    );
  };

  const nearGrass: { matrix: THREE.Matrix4; tint: THREE.Color }[] = [];
  const outerGrassQuads: { matrix: THREE.Matrix4; tint: THREE.Color }[][] = [[], [], [], []];
  for (let i = 0; i < GRASS_COUNT; i++) {
    let gx = 0;
    let gz = 0;
    for (let attempt = 0; attempt < 6; attempt++) {
      const a = rng.range(0, Math.PI * 2);
      const rad = rng.range(1.6, 22.0);
      gx = Math.cos(a) * rad;
      gz = Math.sin(a) * rad - 4.0;
      if (
        channelDepthAt(gx, gz) < 0.06 &&
        Math.hypot(gx - fireX, gz - fireZ) > 1.7 &&
        Math.hypot(gx - 2.3, gz - 3.8) > 2.5
      )
        break;
    }
    const gy = groundHeightAt(gx, gz) - 0.02;
    dummy.position.set(gx, gy, gz);
    dummy.rotation.set(rng.range(-0.08, 0.08), rng.range(0, Math.PI * 2), rng.range(-0.08, 0.08));
    dummy.scale.set(rng.range(0.85, 1.45), rng.range(0.7, 1.38), rng.range(0.85, 1.45));
    dummy.updateMatrix();
    const rec = {
      matrix: dummy.matrix.clone(),
      tint: new THREE.Color().setHSL(0.24 + rng.range(-0.05, 0.05), 0.28 + rng.range(-0.06, 0.08), 0.78 + rng.range(-0.18, 0.18)),
    };
    if (Math.hypot(gx, gz) <= 13) {
      nearGrass.push(rec);
    } else {
      const q = (gx >= 0 ? 1 : 0) + (gz >= -4 ? 2 : 0);
      outerGrassQuads[q].push(rec);
    }
  }

  if (nearGrass.length > 0) {
    const nearGrassInst = new THREE.InstancedMesh(grassTuftGeoNear, grassMat, nearGrass.length);
    nearGrassInst.receiveShadow = !isSoftwareGl;
    for (let i = 0; i < nearGrass.length; i++) {
      nearGrassInst.setMatrixAt(i, nearGrass[i].matrix);
      nearGrassInst.setColorAt(i, nearGrass[i].tint);
    }
    nearGrassInst.instanceMatrix.needsUpdate = true;
    if (nearGrassInst.instanceColor) nearGrassInst.instanceColor.needsUpdate = true;
    nearGrassInst.computeBoundingSphere();
    group.add(nearGrassInst);
  }

  const grassQuadLods: THREE.LOD[] = [];
  const grassQuadCenters: [number, number][] = [
    [-14, -14],
    [14, -14],
    [-14, 10],
    [14, 10],
  ];
  for (let q = 0; q < 4; q++) {
    const list = outerGrassQuads[q];
    if (list.length === 0) continue;
    const [qx, qz] = grassQuadCenters[q];
    const gLod = new THREE.LOD();
    gLod.position.set(qx, 0, qz);

    const buildGrassBatch = (geo: THREE.BufferGeometry) => {
      const inst = new THREE.InstancedMesh(geo, grassMat, list.length);
      inst.receiveShadow = !isSoftwareGl;
      for (let i = 0; i < list.length; i++) {
        const m = list[i].matrix.clone();
        m.elements[12] -= qx;
        m.elements[14] -= qz;
        inst.setMatrixAt(i, m);
        inst.setColorAt(i, list[i].tint);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      return inst;
    };

    gLod.addLevel(buildGrassBatch(grassTuftGeoNear), 0);
    gLod.addLevel(buildGrassBatch(grassTuftGeoFar), 20);
    group.add(gLod);
    grassQuadLods.push(gLod);
  }

  // Scattered fallen autumn/bog leaves around birches, shrine & trails
  const LEAF_COUNT = 160;
  const leafGeo = trackGeo(new THREE.PlaneGeometry(0.14, 0.09, 1, 1));
  leafGeo.rotateX(-Math.PI / 2);
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, LEAF_COUNT);
  for (let i = 0; i < LEAF_COUNT; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = rng.range(1.4, 18.0);
    const lx = Math.cos(a) * rad;
    const lz = Math.sin(a) * rad - 4.5;
    const ly = groundHeightAt(lx, lz) + 0.025;
    dummy.position.set(lx, ly, lz);
    dummy.rotation.set(rng.range(-0.12, 0.12), rng.range(0, Math.PI * 2), rng.range(-0.12, 0.12));
    dummy.scale.setScalar(rng.range(0.75, 1.35));
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.08 + rng.range(-0.04, 0.05), 0.48, 0.24 + rng.range(-0.06, 0.1));
    leafInst.setColorAt(i, tint);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  leafInst.computeBoundingSphere();
  group.add(leafInst);

  // =========================================================================
  // 8. Zero-CPU GPU Shader Campfire Ember Sparks
  // =========================================================================
  const SPARK_COUNT = 26;
  const sparkBase = new Float32Array(SPARK_COUNT * 3);
  const sparkSeedAttr = new Float32Array(SPARK_COUNT * 3);
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkBase[i * 3] = fireX;
    sparkBase[i * 3 + 1] = fireY + 0.32;
    sparkBase[i * 3 + 2] = fireZ;
    sparkSeedAttr[i * 3] = rng.range(0, 1);
    sparkSeedAttr[i * 3 + 1] = rng.range(0.32, 0.68);
    sparkSeedAttr[i * 3 + 2] = rng.range(-0.5, 0.5);
  }
  const sparkGeo = trackGeo(new THREE.BufferGeometry());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkBase, 3));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeedAttr, 3));
  const sparkUniforms = { uTime: { value: 0 } };
  const sparkMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: sparkUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        varying float vLife;
        void main() {
          float t = fract(aSeed.x + uTime * aSeed.y);
          vLife = t;
          vec3 p = position;
          p.x += sin(t * 6.0 + aSeed.x * 18.0) * 0.22 + aSeed.z * t;
          p.y += t * 2.8;
          p.z += cos(t * 5.0 + aSeed.y * 12.0) * 0.22 - aSeed.z * t * 0.6;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((1.0 - t) * 26.0 / max(1.0, -mv.z), 1.5, 6.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vLife;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float glow = smoothstep(0.5, 0.05, d);
          vec3 col = mix(vec3(1.0, 0.78, 0.3), vec3(0.95, 0.35, 0.08), vLife);
          gl_FragColor = vec4(col, glow * (1.0 - vLife) * 0.92);
        }
      `,
    }),
  );
  const sparksPoints = new THREE.Points(sparkGeo, sparkMat);
  sparksPoints.frustumCulled = false;
  group.add(sparksPoints);

  // =========================================================================
  // 9. Zero-CPU GPU Shader Hearth & Chimney Smoke Plumes (1 draw call)
  // =========================================================================
  const SMOKE_COUNT = 22;
  const smokeBase = new Float32Array(SMOKE_COUNT * 3);
  const smokeSeedAttr = new Float32Array(SMOKE_COUNT * 3);
  const smokeAnchors: [number, number, number][] = [
    [fireX, fireY + 0.85, fireZ],
    [-11.9, groundHeightAt(-10.8, -2.5) + 5.4, -2.7],
    [10.8, groundHeightAt(11.4, -4.2) + 5.4, -5.2],
  ];
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const anchor = smokeAnchors[i < 10 ? 0 : i < 16 ? 1 : 2];
    smokeBase[i * 3] = anchor[0];
    smokeBase[i * 3 + 1] = anchor[1];
    smokeBase[i * 3 + 2] = anchor[2];
    smokeSeedAttr[i * 3] = rng.range(0, 1);
    smokeSeedAttr[i * 3 + 1] = rng.range(0.14, 0.24);
    smokeSeedAttr[i * 3 + 2] = rng.range(0.6, 1.3);
  }
  const smokeGeo = trackGeo(new THREE.BufferGeometry());
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokeBase, 3));
  smokeGeo.setAttribute('aSeed', new THREE.BufferAttribute(smokeSeedAttr, 3));
  const smokeUniforms = { uTime: { value: 0 } };
  const smokeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: smokeUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        varying float vLife;
        void main() {
          float t = fract(aSeed.x + uTime * aSeed.y);
          vLife = t;
          vec3 p = position;
          p.x += sin(t * 4.2 + aSeed.x * 11.0) * (0.28 + t * 0.45) + t * 0.35;
          p.y += t * 4.6 * aSeed.z;
          p.z += cos(t * 3.7 + aSeed.x * 8.0) * (0.22 + t * 0.32);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((18.0 + t * 48.0) / max(1.0, -mv.z), 4.0, 22.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vLife;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float puff = smoothstep(0.5, 0.08, d);
          float alpha = sin(vLife * 3.14159) * 0.22 * puff;
          gl_FragColor = vec4(vec3(0.46, 0.49, 0.51), alpha);
        }
      `,
    }),
  );
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.frustumCulled = false;
  group.add(smokePoints);

  let drainedTarget = false;
  let drainMix = 0;

  return {
    group,
    fireLight,
    idolEmberLight: shrine.emberLight,
    setDrained(drained) {
      drainedTarget = drained;
      if (!drained) {
        drainMix = 0;
        waterMesh.position.y = WATER_LEVEL;
        waterMat.opacity = 0.91;
      }
    },
    update(elapsed, fireBaseIntensity, tod, heroX = 0, heroZ = 0) {
      const targetMix = drainedTarget ? 1 : 0;
      drainMix += (targetMix - drainMix) * 0.045;
      waterMesh.position.y = WATER_LEVEL + (-0.56 - WATER_LEVEL) * drainMix;
      waterMat.opacity = 0.91 - 0.16 * drainMix;

      const flicker = 0.88 + Math.sin(elapsed * 9.3) * 0.08 + Math.sin(elapsed * 16.7) * 0.05;
      fireLight.intensity = fireBaseIntensity * flicker;
      for (let i = 0; i < flamePlanes.length; i++) {
        const fp = flamePlanes[i];
        fp.scale.set(0.92 + Math.sin(elapsed * 11 + i) * 0.14, 0.88 + Math.cos(elapsed * 14 + i) * 0.22, 1);
      }

      textures.waterNormal.offset.set(elapsed * 0.015, elapsed * 0.022);
      waterUniforms.uTime.value = elapsed;
      windUniforms.uTime.value = elapsed;
      windUniforms.uHeroPos.value.set(heroX, 0, heroZ);
      sparkUniforms.uTime.value = elapsed;
      smokeUniforms.uTime.value = elapsed;
      fungiMat.emissiveIntensity = tod === 'night' ? 0.95 : tod === 'dusk' ? 0.62 : 0.28;

      shrine.update(elapsed, fireBaseIntensity);
      barrow.update(elapsed, tod);
      hutLeft.update(elapsed, tod);
      hutRight.update(elapsed, tod);
      hutFar.update(elapsed, tod);
    },
    updateLods: (() => {
      let lodFrame = 0;
      return (camera: THREE.Camera) => {
        hutFarLod.update(camera);
        if ((lodFrame++ & 3) === 0) {
          for (let i = 0; i < pineQuadLods.length; i++) {
            pineQuadLods[i].update(camera);
          }
          for (let i = 0; i < grassQuadLods.length; i++) {
            grassQuadLods[i].update(camera);
          }
        }
      };
    })(),
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
