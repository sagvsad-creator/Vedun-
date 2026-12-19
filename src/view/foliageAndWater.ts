import * as THREE from 'three';
import { createRng } from '../core/rng';
import {
  BIRCH_POSITIONS,
  CLEARING_OBSTACLES,
  MENHIR_PLACEMENTS,
  WATER_LEVEL,
  channelDepthAt,
  generateMossRockPlacements,
  groundHeightAt,
  type CircleCollider,
} from '../world/terrain';
import {
  buildBarrowCrypt,
  buildSlavicHut,
  buildZbruchIdolShrine,
  type BarrowRig,
  type HutRig,
  type ShrineRig,
} from './slavicArchitecture';
import { applyPbrRimSheen } from './rimShader';
import type { AAATextureSuite } from './textures';
import type { TodPhase } from '../core/events';

import {
  CHUNK_SIZE,
  createSplitSeeds,
  generateChunkFlora,
  getBiomeAt,
  getChunkCoord,
  getDeckTerrainTint,
  getRoadDistanceAt,
  spiralChunkCoords,
  type FloraSpecies,
  type FolkloreDeckId,
} from '../world/worldGen';

export interface Ktx2MaterialOverrides {
  mudAlbedo?: THREE.Texture;
  woodAlbedo?: THREE.Texture;
  stoneAlbedo?: THREE.Texture;
}

export interface ClearingWorldRig {
  group: THREE.Group;
  fireLight: THREE.PointLight;
  idolEmberLight: THREE.PointLight;
  colliders: CircleCollider[];
  setDrained(drained: boolean): void;
  setFolkloreDeck(deck: FolkloreDeckId): void;
  applyKtx2Overrides(overrides: Ktx2MaterialOverrides): void;
  update(elapsed: number, fireBaseIntensity: number, tod: TodPhase, heroX?: number, heroZ?: number): void;
  updateLods(camera: THREE.Camera): void;
  getLocalDominantFloraRatio(heroX: number, heroZ: number): number;
  injectDiversityCluster(heroX: number, heroZ: number): void;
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
  const instancedMeshes: THREE.InstancedMesh[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackInst = (inst: THREE.InstancedMesh): THREE.InstancedMesh => {
    instancedMeshes.push(inst);
    return inst;
  };

  // =========================================================================
  // 1. Deformed Multi-Biome 490m Terrain (Okolitsa, Dense Forest, Barrow Mire, Field Road)
  // =========================================================================
  const terrainSegs = isSoftwareGl ? 80 : 144;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(490, 490, terrainSegs, terrainSegs));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tCol = new Float32Array(tPos.count * 3);
  const cDryMoss = new THREE.Color(0x6e8068);
  const cMud = new THREE.Color(0x524538);
  const cWetBank = new THREE.Color(0x161c19);
  const cPineNeedle = new THREE.Color(0x2d2820);
  const cForestMoss = new THREE.Color(0x2d4329);
  const cMireSoot = new THREE.Color(0x191f1c);
  const cFieldRoad = new THREE.Color(0x736149);
  const cTmp = new THREE.Color();

  const terrainBiomes = new Uint8Array(tPos.count);
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const y = groundHeightAt(x, z);
    tPos.setY(i, y);

    const ch = channelDepthAt(x, z);
    const dist = Math.sqrt(x * x + z * z);
    const radial = Math.min(1, dist / 60);
    const roadDist = getRoadDistanceAt(x, z);
    const biome = getBiomeAt(x, z, roadDist);
    terrainBiomes[i] =
      biome === 'dense_forest' ? 1 : biome === 'barrow_mire' ? 2 : biome === 'field_road' ? 3 : 0;

    if (ch > 0.06) {
      cTmp.copy(cWetBank);
    } else if (roadDist < 4.5 && dist > 12) {
      const roadBlend = Math.max(0, 1 - roadDist / 4.5);
      cTmp.copy(cMud).lerp(cDryMoss, 0.35).lerp(cFieldRoad, roadBlend * 0.88);
    } else if (biome === 'dense_forest') {
      cTmp.copy(cPineNeedle).lerp(cForestMoss, 0.35 + 0.35 * Math.sin(x * 0.11 + z * 0.09));
    } else if (biome === 'barrow_mire') {
      cTmp.copy(cMireSoot).lerp(cWetBank, 0.45);
    } else {
      cTmp.copy(cMud).lerp(cDryMoss, 0.32 + radial * 0.56);
    }
    tCol[i * 3] = cTmp.r;
    tCol[i * 3 + 1] = cTmp.g;
    tCol[i * 3 + 2] = cTmp.b;
  }
  const baseTerrainColors = new Float32Array(tCol);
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
  const waterGeo = trackGeo(new THREE.PlaneGeometry(104, 196, 20, 32));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x0b1615,
          roughness: 0.16,
          metalness: 0.28,
          normalMap: textures.waterNormal,
          normalScale: new THREE.Vector2(1.0, 1.0),
          transparent: true,
          opacity: 0.91,
        })
      : new THREE.MeshPhysicalMaterial({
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
  waterMat.customProgramCacheKey = () => 'vedun_water_v1';
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = `uniform float uTime;\nvarying vec2 vWaterWorldXZ;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vWaterWorldXZ = position.xz;
      float wWave = sin(position.x * 0.72 + uTime * 1.65) * 0.015 + cos(position.z * 0.56 - uTime * 1.25) * 0.013;
      transformed.y += wWave;
      `,
    );
    shader.fragmentShader = `uniform float uTime;\nvarying vec2 vWaterWorldXZ;\n${shader.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float creekCenter = 2.6 + sin((vWaterWorldXZ.y - 6.0) * 0.14) * 3.2;
        float bankEdge = smoothstep(2.1, 3.6, abs(vWaterWorldXZ.x + 2.5 - creekCenter));
        float foamWave = sin(vWaterWorldXZ.y * 2.4 - uTime * 2.1 + vWaterWorldXZ.x * 1.9);
        float foamMask = bankEdge * smoothstep(0.35, 0.92, foamWave) * 0.22;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.48, 0.46), foamMask);
        `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        float glintRipple = sin(vWaterWorldXZ.x * 4.2 + uTime * 2.1) * cos(vWaterWorldXZ.y * 3.8 - uTime * 1.7);
        roughnessFactor = clamp(roughnessFactor - smoothstep(0.42, 0.98, glintRipple) * 0.09, 0.04, 1.0);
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
  const hutLeft: HutRig = buildSlavicHut({ textures, trackGeo, trackMat, trackInst, seed: seed ^ 101, withLight: true, isSoftwareGl });
  hutLeft.group.position.set(-10.8, groundHeightAt(-10.8, -2.5) - 0.12, -2.5);
  hutLeft.group.rotation.y = 0.62;
  group.add(hutLeft.group);

  const hutRight: HutRig = buildSlavicHut({ textures, trackGeo, trackMat, trackInst, seed: seed ^ 202, withLight: false, isSoftwareGl });
  hutRight.group.position.set(11.4, groundHeightAt(11.4, -4.2) - 0.12, -4.2);
  hutRight.group.rotation.y = -0.68;
  group.add(hutRight.group);

  const hutFar: HutRig = buildSlavicHut({ textures, trackGeo, trackMat, trackInst, seed: seed ^ 303, withLight: false, isSoftwareGl });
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
  const proxyWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 2.3, 3.8)), proxyWallMat);
  proxyWall.position.y = 1.25;
  const proxyRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.4, 2.5, 4)), proxyRoofMat);
  proxyRoof.position.y = 3.55;
  proxyRoof.rotation.y = Math.PI / 4;
  const proxyChimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 1.4, 0.66)), proxyWallMat);
  proxyChimney.position.set(-1.15, 4.7, -0.75);
  hutProxyGroup.add(proxyWall, proxyRoof, proxyChimney);
  hutFarLod.addLevel(hutProxyGroup, 26);
  group.add(hutFarLod);

  const shrine: ShrineRig = buildZbruchIdolShrine({ textures, trackGeo, trackMat, trackInst, isSoftwareGl });
  shrine.group.position.set(0, groundHeightAt(0, -7.5) - 0.04, -7.5);
  group.add(shrine.group);

  const barrow: BarrowRig = buildBarrowCrypt({ textures, trackGeo, trackMat, trackInst, isSoftwareGl });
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
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0xb2bcb5,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.78,
        metalness: 0.05,
      }),
      { colorHex: 0xaabdb0, strength: 0.24, power: 2.8 },
    ),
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
  const ringStoneGeo = trackGeo(new THREE.IcosahedronGeometry(0.21, 1));
  const ringStonesInst = trackInst(new THREE.InstancedMesh(ringStoneGeo, stoneMat, 9));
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
  const fireLogsInst = trackInst(new THREE.InstancedMesh(fireLogGeo, woodMat, 4));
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
  // Iron tripod & hanging witcher cauldron suspended over campfire + far seating log
  const campIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26292d,
      roughness: 0.44,
      metalness: 0.88,
    }),
  );
  const tripodPoleGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.028, 1.85, 5));
  for (let p = 0; p < 3; p++) {
    const a = (p / 3) * Math.PI * 2 + 0.35;
    const pole = new THREE.Mesh(tripodPoleGeo, campIronMat);
    pole.position.set(Math.cos(a) * 0.42, 0.78, Math.sin(a) * 0.42);
    pole.rotation.set(-Math.sin(a) * 0.44, 0, Math.cos(a) * 0.44);
    campfireGroup.add(pole);
  }
  const kettleChain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 5)), campIronMat);
  kettleChain.position.set(0, 1.32, 0);
  const kettlePot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 7)), campIronMat);
  kettlePot.position.set(0, 1.0, 0);
  kettlePot.scale.set(1.08, 0.88, 1.08);
  const kettleRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.02, 5, 10)), campIronMat);
  kettleRim.rotation.x = Math.PI / 2;
  kettleRim.position.set(0, 1.16, 0);
  const seatLog = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.21, 1.55, 8)), woodMat);
  seatLog.rotation.set(0, 0.82, Math.PI / 2);
  seatLog.position.set(1.38, 0.17, -1.22);
  seatLog.castShadow = !isSoftwareGl;
  campfireGroup.add(kettleChain, kettlePot, kettleRim, seatLog);
  group.add(campfireGroup);

  const fireLight = new THREE.PointLight(0xf28c28, 4.4, 24, 1.5);
  fireLight.position.set(fireX, fireY + 1.05, fireZ);
  group.add(fireLight);

  // Wooden plank footbridge across bog channel near hero start (InstancedMesh)
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(2.3, WATER_LEVEL + 0.24, 3.8);
  bridgeGroup.rotation.y = -0.18;
  const plankGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.08, 1.85));
  const planksInst = trackInst(new THREE.InstancedMesh(plankGeo, woodMat, 8));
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
  const beamsInst = trackInst(new THREE.InstancedMesh(beamGeo, woodMat, 2));
  [-0.62, 0.62].forEach((bz, idx) => {
    dummy.position.set(0, -0.06, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    beamsInst.setMatrixAt(idx, dummy.matrix);
  });
  beamsInst.instanceMatrix.needsUpdate = true;
  beamsInst.computeBoundingSphere();
  const mooringGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.92, 6));
  const mooringsInst = trackInst(new THREE.InstancedMesh(mooringGeo, woodMat, 4));
  let mIdx = 0;
  for (const mx of [-1.72, 1.72]) {
    for (const mz of [-0.96, 0.96]) {
      dummy.position.set(mx, 0.18, mz);
      dummy.rotation.set(0, 0, mx < 0 ? 0.05 : -0.05);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mooringsInst.setMatrixAt(mIdx++, dummy.matrix);
    }
  }
  mooringsInst.instanceMatrix.needsUpdate = true;
  mooringsInst.computeBoundingSphere();
  bridgeGroup.add(beamsInst, mooringsInst);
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

  const totemPos = MENHIR_PLACEMENTS;
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.44, 3.0, 7, 4));
  const pPos = pillarGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    const pz = pPos.getZ(i);
    const chisel = 0.92 + 0.14 * Math.sin(py * 4.2 + px * 5.5) + 0.06 * Math.cos(pz * 7.1 - py * 2.8);
    pPos.setXYZ(i, px * chisel, py + (py > 1.2 ? Math.sin(px * 6.0) * 0.12 : 0), pz * chisel);
  }
  pillarGeo.computeVertexNormals();
  const menhirsInst = trackInst(new THREE.InstancedMesh(pillarGeo, stoneMat, totemPos.length));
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

  const stepStoneGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.42, 0.22, 9, 2));
  const ssPos = stepStoneGeo.attributes.position;
  for (let i = 0; i < ssPos.count; i++) {
    const sx = ssPos.getX(i);
    const sy = ssPos.getY(i);
    const sz = ssPos.getZ(i);
    const bevel = 0.9 + 0.14 * Math.cos(sx * 7.4 + sz * 6.1);
    ssPos.setXYZ(i, sx * bevel, sy * (sy > 0 ? 0.92 : 1.0), sz * bevel);
  }
  stepStoneGeo.computeVertexNormals();
  const stepPositions: [number, number][] = [
    [-0.9, 5.2],
    [0.8, 4.9],
    [-1.4, -3.2],
    [1.6, -4.4],
    [4.4, -2.5],
  ];
  const stepStonesInst = trackInst(new THREE.InstancedMesh(stepStoneGeo, stoneMat, stepPositions.length));
  stepStonesInst.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < stepPositions.length; i++) {
    const [sx, sz] = stepPositions[i];
    dummy.position.set(sx, groundHeightAt(sx, sz) + 0.03, sz);
    dummy.rotation.set(0, rng.range(0, Math.PI), 0);
    dummy.scale.set(1.3, 0.72, 1.1);
    dummy.updateMatrix();
    stepStonesInst.setMatrixAt(i, dummy.matrix);
  }
  stepStonesInst.instanceMatrix.needsUpdate = true;
  stepStonesInst.computeBoundingSphere();
  group.add(stepStonesInst);

  // =========================================================================
  // 5b. Outer Woodland Landmarks (Perun Stone Circle, Ruined Watchpost, Cairn)
  // =========================================================================
  const amberRuneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6982e,
      emissive: 0xd97218,
      emissiveIntensity: 1.45,
      roughness: 0.28,
    }),
  );

  // Eastern Perun Stone Circle (28, -6)
  const circleObs = CLEARING_OBSTACLES[7];
  const circleGroup = new THREE.Group();
  circleGroup.position.set(circleObs.x, groundHeightAt(circleObs.x, circleObs.z), circleObs.z);
  const monolithGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 2.55, 5));
  const circleInst = trackInst(new THREE.InstancedMesh(monolithGeo, stoneMat, 7));
  circleInst.castShadow = !isSoftwareGl;
  circleInst.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + 0.18;
    const rad = 3.2;
    const mx = Math.cos(ang) * rad;
    const mz = Math.sin(ang) * rad;
    const my = groundHeightAt(circleObs.x + mx, circleObs.z + mz) - circleGroup.position.y;
    dummy.position.set(mx, my + 1.15, mz);
    dummy.rotation.set(rng.range(-0.08, 0.08), ang + Math.PI / 2, rng.range(-0.08, 0.08));
    dummy.scale.set(rng.range(0.85, 1.15), rng.range(0.85, 1.25), rng.range(0.85, 1.15));
    dummy.updateMatrix();
    circleInst.setMatrixAt(i, dummy.matrix);
  }
  circleInst.instanceMatrix.needsUpdate = true;
  circleInst.computeBoundingSphere();
  const altarSlab = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.38, 0.72, 7)), stoneMat);
  altarSlab.position.y = 0.34;
  altarSlab.castShadow = !isSoftwareGl;
  altarSlab.receiveShadow = !isSoftwareGl;
  const perunRuneRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.18, 0.045, 6, 20)), amberRuneMat);
  perunRuneRing.rotation.x = Math.PI / 2;
  perunRuneRing.position.y = 0.68;
  const perunCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.28, 0)), amberRuneMat);
  perunCrystal.position.y = 1.05;
  circleGroup.add(circleInst, altarSlab, perunRuneRing, perunCrystal);
  group.add(circleGroup);

  // Western Ruined Timber Watchpost (-29, 8)
  const watchObs = CLEARING_OBSTACLES[8];
  const watchGroup = new THREE.Group();
  watchGroup.position.set(watchObs.x, groundHeightAt(watchObs.x, watchObs.z), watchObs.z);
  watchGroup.rotation.y = 0.36;
  const watchPostGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.19, 3.6, 7));
  const watchPostsInst = trackInst(new THREE.InstancedMesh(watchPostGeo, woodMat, 4));
  watchPostsInst.castShadow = !isSoftwareGl;
  watchPostsInst.receiveShadow = !isSoftwareGl;
  const postCoords: [number, number][] = [
    [-1.15, -1.15],
    [1.15, -1.15],
    [-1.15, 1.15],
    [1.15, 1.15],
  ];
  for (let i = 0; i < 4; i++) {
    const [px, pz] = postCoords[i];
    dummy.position.set(px, 1.65, pz);
    dummy.rotation.set(rng.range(-0.05, 0.05), 0, rng.range(-0.05, 0.05));
    dummy.scale.set(1, i === 2 ? 0.72 : 1, 1);
    dummy.updateMatrix();
    watchPostsInst.setMatrixAt(i, dummy.matrix);
  }
  watchPostsInst.instanceMatrix.needsUpdate = true;
  watchPostsInst.computeBoundingSphere();
  const watchDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.16, 2.6)), woodMat);
  watchDeck.position.set(0, 2.25, 0);
  watchDeck.rotation.z = -0.06;
  watchDeck.castShadow = !isSoftwareGl;
  watchDeck.receiveShadow = !isSoftwareGl;
  const palisadeStakeGeo = trackGeo(new THREE.ConeGeometry(0.12, 1.9, 6));
  const palisadeInst = trackInst(new THREE.InstancedMesh(palisadeStakeGeo, woodMat, 6));
  for (let i = 0; i < 6; i++) {
    const sx = -1.6 + i * 0.64;
    dummy.position.set(sx, 0.85, 1.75);
    dummy.rotation.set(0.28, 0, rng.range(-0.08, 0.08));
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    palisadeInst.setMatrixAt(i, dummy.matrix);
  }
  palisadeInst.instanceMatrix.needsUpdate = true;
  palisadeInst.computeBoundingSphere();
  watchGroup.add(watchPostsInst, watchDeck, palisadeInst);
  group.add(watchGroup);

  // Southern Crossroads Cairn (14, 24)
  const cairnObs = CLEARING_OBSTACLES[9];
  const cairnGroup = new THREE.Group();
  cairnGroup.position.set(cairnObs.x, groundHeightAt(cairnObs.x, cairnObs.z), cairnObs.z);
  const cairnTierGeo = trackGeo(new THREE.IcosahedronGeometry(0.55, 1));
  const cairnInst = trackInst(new THREE.InstancedMesh(cairnTierGeo, stoneMat, 5));
  cairnInst.castShadow = !isSoftwareGl;
  cairnInst.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < 5; i++) {
    const sc = 1.45 - i * 0.24;
    dummy.position.set(rng.range(-0.06, 0.06), 0.28 + i * 0.36, rng.range(-0.06, 0.06));
    dummy.rotation.set(rng.range(-0.1, 0.1), i * 1.1, rng.range(-0.1, 0.1));
    dummy.scale.set(sc * 1.15, sc * 0.65, sc);
    dummy.updateMatrix();
    cairnInst.setMatrixAt(i, dummy.matrix);
  }
  cairnInst.instanceMatrix.needsUpdate = true;
  cairnInst.computeBoundingSphere();
  const signPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 2.25, 6)), woodMat);
  signPost.position.set(0.95, 1.05, 0.2);
  signPost.rotation.z = -0.05;
  const signArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.18, 0.06)), woodMat);
  signArm.position.set(0.75, 1.92, 0.2);
  signArm.rotation.y = 0.65;
  cairnGroup.add(cairnInst, signPost, signArm);
  group.add(cairnGroup);

  // Northern Moonlit Dolmen (-18, -36)
  const dolmenObs = CLEARING_OBSTACLES[10];
  const dolmenGroup = new THREE.Group();
  dolmenGroup.position.set(dolmenObs.x, groundHeightAt(dolmenObs.x, dolmenObs.z), dolmenObs.z);
  dolmenGroup.rotation.y = -0.32;
  const dolmenLegGeo = trackGeo(new THREE.BoxGeometry(0.68, 2.35, 0.85));
  const dolmenLegsInst = trackInst(new THREE.InstancedMesh(dolmenLegGeo, stoneMat, 2));
  dolmenLegsInst.castShadow = !isSoftwareGl;
  dolmenLegsInst.receiveShadow = !isSoftwareGl;
  [-1.05, 1.05].forEach((lx, idx) => {
    dummy.position.set(lx, 1.1, 0);
    dummy.rotation.set(0, idx * 0.14, idx === 0 ? 0.05 : -0.06);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    dolmenLegsInst.setMatrixAt(idx, dummy.matrix);
  });
  dolmenLegsInst.instanceMatrix.needsUpdate = true;
  dolmenLegsInst.computeBoundingSphere();
  const dolmenCapstone = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.35, 0.56, 1.68)), stoneMat);
  dolmenCapstone.position.set(0, 2.42, 0);
  dolmenCapstone.rotation.z = -0.03;
  dolmenCapstone.castShadow = !isSoftwareGl;
  dolmenCapstone.receiveShadow = !isSoftwareGl;
  const dolmenRuneSigil = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 0)), amberRuneMat);
  dolmenRuneSigil.position.set(0, 1.25, 0.25);
  dolmenGroup.add(dolmenLegsInst, dolmenCapstone, dolmenRuneSigil);
  group.add(dolmenGroup);

  // Southeastern Willow Hollow Shrine (32, 22)
  const willowObs = CLEARING_OBSTACLES[11];
  const willowGroup = new THREE.Group();
  willowGroup.position.set(willowObs.x, groundHeightAt(willowObs.x, willowObs.z), willowObs.z);
  const willowBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.45, 0.65, 8)), stoneMat);
  willowBase.position.y = 0.3;
  willowBase.castShadow = !isSoftwareGl;
  willowBase.receiveShadow = !isSoftwareGl;
  const willowPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.36, 2.45, 7)), woodMat);
  willowPillar.position.y = 1.5;
  willowPillar.castShadow = !isSoftwareGl;
  const willowTorch = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.26, 0)), amberRuneMat);
  willowTorch.position.y = 2.95;
  willowGroup.add(willowBase, willowPillar, willowTorch);
  group.add(willowGroup);

  // =========================================================================
  // 6. Ragged Multi-Tier Velen Spruces (Inner + Quadrant THREE.LOD Outer Ring) + Birches + Roots
  // =========================================================================
  const PINE_COUNT = 285;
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
  const pineColliders: CircleCollider[] = [];

  const tint = new THREE.Color();
  for (let i = 0; i < PINE_COUNT; i++) {
    const angle = (i / PINE_COUNT) * Math.PI * 2 + rng.range(-0.1, 0.1);
    const radius = i < 60 ? rng.range(19, 34) : rng.range(36, 98);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    // Keep outer landmark plazas clear of trees
    const dxCircle = tx - circleObs.x;
    const dzCircle = tz - circleObs.z;
    const dxWatch = tx - watchObs.x;
    const dzWatch = tz - watchObs.z;
    const dxCairn = tx - cairnObs.x;
    const dzCairn = tz - cairnObs.z;
    const dxDolmen = tx - dolmenObs.x;
    const dzDolmen = tz - dolmenObs.z;
    const dxWillow = tx - willowObs.x;
    const dzWillow = tz - willowObs.z;
    if (
      dxCircle * dxCircle + dzCircle * dzCircle < 27.04 ||
      dxWatch * dxWatch + dzWatch * dzWatch < 25.0 ||
      dxCairn * dxCairn + dzCairn * dzCairn < 17.64 ||
      dxDolmen * dxDolmen + dzDolmen * dzDolmen < 25.0 ||
      dxWillow * dxWillow + dzWillow * dzWillow < 23.04
    ) {
      continue;
    }
    const inSkyGap = tz < -16 && tx > -15 && tx < -4;
    const ty = groundHeightAt(tx, tz) - 0.18;
    const scale = inSkyGap ? rng.range(0.45, 0.62) : rng.range(0.86, 1.48);

    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(rng.range(-0.06, 0.06), rng.range(0, Math.PI * 2), rng.range(-0.06, 0.06));
    dummy.scale.set(scale, scale * rng.range(0.88, 1.3), scale);
    dummy.updateMatrix();
    pineColliders.push({ x: tx, z: tz, radius: 0.34 * scale });

    const rec: PineRecord = {
      matrix: dummy.matrix.clone(),
      tint: new THREE.Color().setHSL(0.36 + rng.range(-0.04, 0.03), 0.18, 0.14 + rng.range(-0.03, 0.04)),
    };
    if (i < 56) {
      innerPines.push(rec);
    } else {
      const q = (tx >= 0 ? 1 : 0) + (tz >= 0 ? 2 : 0);
      quadBuckets[q].push(rec);
    }
  }

  const buildPineBatch = (records: PineRecord[], castInnerShadows: boolean, lodGroup: THREE.Group | null) => {
    if (records.length === 0) return;
    const trInst = trackInst(new THREE.InstancedMesh(trunkGeo, barkMat, records.length));
    const t1Inst = trackInst(new THREE.InstancedMesh(tier1Geo, foliageMat, records.length));
    const t2Inst = trackInst(new THREE.InstancedMesh(tier2Geo, foliageMat, records.length));
    const t3Inst = trackInst(new THREE.InstancedMesh(tier3Geo, foliageMat, records.length));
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
    [-64, -64],
    [64, -64],
    [-64, 64],
    [64, 64],
  ];
  for (let q = 0; q < 4; q++) {
    const records = quadBuckets[q];
    if (records.length === 0) continue;
    const [qx, qz] = quadCenters[q];
    const qLod = new THREE.LOD();
    qLod.position.set(qx, 0, qz);

    const _quadLocalMat = new THREE.Matrix4();
    const localRecords = records.map((r) => {
      const m = new THREE.Matrix4().copy(r.matrix);
      m.elements[12] -= qx;
      m.elements[14] -= qz;
      return { matrix: m, tint: r.tint };
    });

    const highGrp = new THREE.Group();
    buildPineBatch(localRecords, false, highGrp);
    qLod.addLevel(highGrp, 0);

    const lowGrp = new THREE.Group();
    const proxyTrunkInst = trackInst(new THREE.InstancedMesh(trunkGeo, barkMat, localRecords.length));
    const proxyCrownInst = trackInst(new THREE.InstancedMesh(farCanopyProxyGeo, foliageMat, localRecords.length));
    for (let j = 0; j < localRecords.length; j++) {
      _quadLocalMat.copy(localRecords[j].matrix);
      proxyTrunkInst.setMatrixAt(j, _quadLocalMat);
      proxyCrownInst.setMatrixAt(j, _quadLocalMat);
      proxyCrownInst.setColorAt(j, localRecords[j].tint);
    }
    proxyTrunkInst.instanceMatrix.needsUpdate = true;
    proxyCrownInst.instanceMatrix.needsUpdate = true;
    if (proxyCrownInst.instanceColor) proxyCrownInst.instanceColor.needsUpdate = true;
    proxyTrunkInst.computeBoundingSphere();
    proxyCrownInst.computeBoundingSphere();
    lowGrp.add(proxyTrunkInst, proxyCrownInst);
    qLod.addLevel(lowGrp, 68);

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
  const birchPositions = BIRCH_POSITIONS;
  const birchTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.15, 8.6, 7));
  const birchForkGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.046, 2.7, 5));
  const birchTwigGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.016, 1.35, 4));
  const birchTrunksInst = trackInst(new THREE.InstancedMesh(birchTrunkGeo, birchMat, birchPositions.length));
  const birchForksInst = trackInst(new THREE.InstancedMesh(birchForkGeo, birchMat, birchPositions.length * 5));
  const birchTwigsInst = trackInst(new THREE.InstancedMesh(birchTwigGeo, birchTwigMat, birchPositions.length * 5));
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
  const REED_COUNT = 440;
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
  reedMat.customProgramCacheKey = () => 'vedun_wind_reed_v1';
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
      rz = rng.range(-38, 28);
      const curveX = 2.6 + Math.sin(rz * 0.14) * 3.2;
      const bankSide = i % 2 === 0 ? -1 : 1;
      rx = curveX + bankSide * rng.range(1.1, 3.8);
      const dBrX = rx - 2.3;
      const dBrZ = rz - 3.8;
      const dFiX = rx - fireX;
      const dFiZ = rz - fireZ;
      if (dBrX * dBrX + dBrZ * dBrZ > 6.76 && dFiX * dFiX + dFiZ * dFiZ > 3.24) break;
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
    if (rx * rx + rz * rz <= 169) nearReeds.push(rRec);
    else farReeds.push(rRec);
  }
  for (const [list, geo] of [
    [nearReeds, reedGeoNear],
    [farReeds, reedGeoFar],
  ] as const) {
    if (list.length === 0) continue;
    const inst = trackInst(new THREE.InstancedMesh(geo, reedMat, list.length));
    for (let i = 0; i < list.length; i++) {
      inst.setMatrixAt(i, list[i].matrix);
      inst.setColorAt(i, list[i].tint);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // Velvety dark cattail seed heads on near bog reeds
  if (nearReeds.length > 0) {
    const cattailGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.03, 0.19, 6));
    cattailGeo.translate(0, 1.04, 0);
    const cattailMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b2618,
        roughness: 0.94,
      }),
    );
    cattailMat.customProgramCacheKey = () => 'vedun_wind_reed_v1';
    cattailMat.onBeforeCompile = reedMat.onBeforeCompile;
    const cattailCount = Math.ceil(nearReeds.length * 0.45);
    const cattailInst = trackInst(new THREE.InstancedMesh(cattailGeo, cattailMat, cattailCount));
    for (let i = 0; i < cattailCount; i++) {
      cattailInst.setMatrixAt(i, nearReeds[i * 2 % nearReeds.length].matrix);
    }
    cattailInst.instanceMatrix.needsUpdate = true;
    cattailInst.computeBoundingSphere();
    group.add(cattailInst);
  }

  // Subtle damp-woodland mushroom caps near shrine & fallen logs
  const FUNGI_COUNT = 32;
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
  const fungiInst = trackInst(new THREE.InstancedMesh(fungiGeo, fungiMat, FUNGI_COUNT));
  for (let i = 0; i < FUNGI_COUNT; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(3.0, 34.0);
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
  // 7b. Instanced Stratified Granite & Moss Boulders + Satellite Outcrop Cobbles
  // =========================================================================
  const mossRockGeo = trackGeo(new THREE.IcosahedronGeometry(0.41, 2));
  const mrPos = mossRockGeo.attributes.position;
  const mrCol = new Float32Array(mrPos.count * 3);
  const cGranite = new THREE.Color(0xc4cdc6);
  const cQuartz = new THREE.Color(0xe5ebe3);
  const cRockMoss = new THREE.Color(0x7c9c5c);
  for (let i = 0; i < mrPos.count; i++) {
    const vx = mrPos.getX(i);
    const vy = mrPos.getY(i);
    const vz = mrPos.getZ(i);
    const strata = 0.88 + 0.16 * Math.sin(vx * 6.4 + vz * 4.8) * Math.cos(vy * 5.6);
    const ridge = 0.05 * Math.cos(vy * 13.5 + vx * 3.9);
    const warp = strata + ridge;
    const ny = vy > 0 ? vy * (0.76 * warp) : vy * (0.58 * strata);
    mrPos.setXYZ(i, vx * warp, ny, vz * warp);
    const crestBlend = Math.max(0, Math.min(1, ridge * 10 + 0.35));
    const mossBlend = Math.max(0, Math.min(1, (vy + 0.04) * 2.15));
    cTmp.copy(cGranite).lerp(cQuartz, crestBlend * 0.45).lerp(cRockMoss, mossBlend * 0.68);
    mrCol[i * 3] = cTmp.r;
    mrCol[i * 3 + 1] = cTmp.g;
    mrCol[i * 3 + 2] = cTmp.b;
  }
  mossRockGeo.setAttribute('color', new THREE.BufferAttribute(mrCol, 3));
  mossRockGeo.computeVertexNormals();

  const mossRockMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0xf0f4ee,
        vertexColors: true,
        map: textures.stoneAlbedo,
        normalMap: textures.stoneNormal,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughness: 0.78,
        metalness: 0.05,
        emissive: 0x1b211d,
        emissiveIntensity: 0.22,
      }),
      { colorHex: 0xaac29c, strength: 0.28, power: 2.6 },
    ),
  );
  const rockPlacements = generateMossRockPlacements(seed);
  const mossRocksInst = trackInst(new THREE.InstancedMesh(mossRockGeo, mossRockMat, rockPlacements.length));
  mossRocksInst.castShadow = !isSoftwareGl;
  mossRocksInst.receiveShadow = !isSoftwareGl;
  const cobblePlacements: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; hue: number; light: number }> = [];
  for (let i = 0; i < rockPlacements.length; i++) {
    const rp = rockPlacements[i];
    dummy.position.set(rp.x, rp.y, rp.z);
    dummy.rotation.set(rp.rx, rp.ry, rp.rz);
    dummy.scale.set(rp.sx, rp.sy, rp.sz);
    dummy.updateMatrix();
    mossRocksInst.setMatrixAt(i, dummy.matrix);
    tint.setHSL(rp.hue, 0.14, Math.min(0.98, rp.light + 0.08));
    mossRocksInst.setColorAt(i, tint);
    // Nest 2 low satellite granite cobbles well inside large boulder footprints (never protruding past collider)
    if (rp.colliderRadius >= 0.42) {
      for (let c = 0; c < 2; c++) {
        const ang = rp.ry + c * 2.15 + 0.4;
        const off = rp.colliderRadius * 0.48;
        const cx = rp.x + Math.cos(ang) * off;
        const cz = rp.z + Math.sin(ang) * off;
        cobblePlacements.push({
          x: cx,
          y: groundHeightAt(cx, cz) - 0.03,
          z: cz,
          rx: rp.rx * 0.5,
          ry: ang,
          rz: rp.rz * 0.5,
          s: 0.34 + c * 0.1,
          hue: rp.hue,
          light: Math.min(0.98, rp.light + 0.1),
        });
      }
    }
  }
  mossRocksInst.instanceMatrix.needsUpdate = true;
  if (mossRocksInst.instanceColor) mossRocksInst.instanceColor.needsUpdate = true;
  mossRocksInst.computeBoundingSphere();
  group.add(mossRocksInst);

  if (cobblePlacements.length > 0) {
    const cobblesInst = trackInst(new THREE.InstancedMesh(mossRockGeo, mossRockMat, cobblePlacements.length));
    cobblesInst.receiveShadow = !isSoftwareGl;
    for (let i = 0; i < cobblePlacements.length; i++) {
      const cp = cobblePlacements[i];
      dummy.position.set(cp.x, cp.y, cp.z);
      dummy.rotation.set(cp.rx, cp.ry, cp.rz);
      dummy.scale.set(cp.s * 1.1, cp.s * 0.65, cp.s * 0.95);
      dummy.updateMatrix();
      cobblesInst.setMatrixAt(i, dummy.matrix);
      tint.setHSL(cp.hue, 0.14, cp.light);
      cobblesInst.setColorAt(i, tint);
    }
    cobblesInst.instanceMatrix.needsUpdate = true;
    if (cobblesInst.instanceColor) cobblesInst.instanceColor.needsUpdate = true;
    cobblesInst.computeBoundingSphere();
    group.add(cobblesInst);
  }

  // Curved multi-blade bog grass tufts (Near 3-segment arched + Outer THREE.LOD + Hero wind distance cull)
  const GRASS_COUNT = 780;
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
  grassMat.customProgramCacheKey = () => 'vedun_wind_grass_v1';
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
      const rad = rng.range(1.6, 56.0);
      gx = Math.cos(a) * rad;
      gz = Math.sin(a) * rad - 4.0;
      const gFx = gx - fireX;
      const gFz = gz - fireZ;
      const gBx = gx - 2.3;
      const gBz = gz - 3.8;
      if (
        channelDepthAt(gx, gz) < 0.06 &&
        gFx * gFx + gFz * gFz > 2.89 &&
        gBx * gBx + gBz * gBz > 6.25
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
    if (gx * gx + gz * gz <= 169) {
      nearGrass.push(rec);
    } else {
      const q = (gx >= 0 ? 1 : 0) + (gz >= -4 ? 2 : 0);
      outerGrassQuads[q].push(rec);
    }
  }

  if (nearGrass.length > 0) {
    const nearGrassInst = trackInst(new THREE.InstancedMesh(grassTuftGeoNear, grassMat, nearGrass.length));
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
    [-32, -32],
    [32, -32],
    [-32, 24],
    [32, 24],
  ];
  for (let q = 0; q < 4; q++) {
    const list = outerGrassQuads[q];
    if (list.length === 0) continue;
    const [qx, qz] = grassQuadCenters[q];
    const gLod = new THREE.LOD();
    gLod.position.set(qx, 0, qz);

    const _grassLocalMat = new THREE.Matrix4();
    const buildGrassBatch = (geo: THREE.BufferGeometry) => {
      const inst = trackInst(new THREE.InstancedMesh(geo, grassMat, list.length));
      inst.receiveShadow = !isSoftwareGl;
      for (let i = 0; i < list.length; i++) {
        _grassLocalMat.copy(list[i].matrix);
        _grassLocalMat.elements[12] -= qx;
        _grassLocalMat.elements[14] -= qz;
        inst.setMatrixAt(i, _grassLocalMat);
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
  const LEAF_COUNT = 290;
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
  const leafInst = trackInst(new THREE.InstancedMesh(leafGeo, leafMat, LEAF_COUNT));
  for (let i = 0; i < LEAF_COUNT; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = rng.range(1.4, 48.0);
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

  // =========================================================================
  // 10. 64x64m Chunked InstancedMesh World Flora Streamer (220m World)
  // =========================================================================
  const splitSeeds = createSplitSeeds(seed);
  const chunkGroupRoot = new THREE.Group();
  group.add(chunkGroupRoot);

  const chunkWoodMat = woodMat;
  const chunkLeafMat = foliageMat;
  const chunkHayMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f7a49, roughness: 0.94 }));
  const chunkCrookedCanopy = trackGeo(new THREE.ConeGeometry(1.9, 4.8, 7, 2));
  chunkCrookedCanopy.translate(0.18, 4.6, 0);
  const chunkDryTrunk = trackGeo(new THREE.CylinderGeometry(0.1, 0.24, 5.2, 6));
  chunkDryTrunk.translate(0, 2.6, 0);
  const chunkBushGeo = trackGeo(new THREE.DodecahedronGeometry(0.75, 0));
  chunkBushGeo.translate(0, 0.55, 0);
  const chunkStumpGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.36, 0.65, 7));
  chunkStumpGeo.translate(0, 0.32, 0);
  const chunkHayGeo = trackGeo(new THREE.ConeGeometry(1.35, 2.0, 8));
  chunkHayGeo.translate(0, 0.98, 0);
  const chunkCrossPostGeo = trackGeo(new THREE.BoxGeometry(0.12, 1.9, 0.12));
  chunkCrossPostGeo.translate(0, 0.95, 0);

  interface BuiltChunk {
    key: string;
    cx: number;
    cz: number;
    grp: THREE.Group;
    speciesCounts: Partial<Record<FloraSpecies, number>>;
    totalFlora: number;
  }
  const MAX_CACHED_CHUNKS = isSoftwareGl ? 10 : 18;
  const builtChunks = new Map<string, BuiltChunk>();
  const injectedClusters: THREE.Mesh[] = [];
  let lastCenterCx = Number.NaN;
  let lastCenterCz = Number.NaN;
  let activeDeck: FolkloreDeckId = 'slavic';
  const pendingChunkQueue: { cx: number; cz: number; key: string }[] = [];
  const pendingChunkKeys = new Set<string>();
  const activeChunkKeys = new Set<string>();
  const _chunkColorScratch = new THREE.Color();
  const _chunkSpeciesBuckets = new Map<FloraSpecies, ReturnType<typeof generateChunkFlora>>();

  const disposeChunk = (ch: BuiltChunk) => {
    chunkGroupRoot.remove(ch.grp);
    for (let i = 0; i < ch.grp.children.length; i++) {
      const child = ch.grp.children[i];
      if (child instanceof THREE.InstancedMesh) {
        child.dispose();
      }
    }
  };

  const buildChunk = (cx: number, cz: number, key: string): BuiltChunk => {
    const grp = new THREE.Group();
    const specs = generateChunkFlora(cx, cz, splitSeeds.floraSeed, activeDeck);
    for (const arr of _chunkSpeciesBuckets.values()) {
      arr.length = 0;
    }
    const speciesCounts: Partial<Record<FloraSpecies, number>> = {};

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      // Skip inner 34m clearing where hand-crafted inner pines & huts live
      if (s.x * s.x + s.z * s.z < 1156) continue;
      let arr = _chunkSpeciesBuckets.get(s.species);
      if (!arr) {
        arr = [];
        _chunkSpeciesBuckets.set(s.species, arr);
      }
      arr.push(s);
      speciesCounts[s.species] = (speciesCounts[s.species] ?? 0) + 1;
    }

    const colorScratch = _chunkColorScratch;
    for (const [species, list] of _chunkSpeciesBuckets.entries()) {
      if (list.length === 0) continue;
      if (species === 'spruce_straight' || species === 'spruce_crooked' || species === 'willow' || species === 'alder') {
        const trunks = new THREE.InstancedMesh(trunkGeo, chunkWoodMat, list.length);
        const crowns = new THREE.InstancedMesh(
          species === 'spruce_crooked' ? chunkCrookedCanopy : farCanopyProxyGeo,
          chunkLeafMat,
          list.length,
        );
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const gy = groundHeightAt(item.x, item.z) - 0.14;
          dummy.position.set(item.x, gy, item.z);
          dummy.rotation.set(item.tiltX, item.yaw, item.tiltZ);
          dummy.scale.setScalar(item.scale);
          dummy.updateMatrix();
          trunks.setMatrixAt(i, dummy.matrix);
          crowns.setMatrixAt(i, dummy.matrix);
          const baseHue = species === 'willow' ? 0.28 : species === 'alder' ? 0.32 : 0.36;
          colorScratch.setHSL(baseHue + item.tintDelta * 0.4, 0.2, 0.16 + item.tintDelta);
          crowns.setColorAt(i, colorScratch);
        }
        trunks.instanceMatrix.needsUpdate = true;
        crowns.instanceMatrix.needsUpdate = true;
        if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
        trunks.computeBoundingSphere();
        crowns.computeBoundingSphere();
        grp.add(trunks, crowns);
      } else if (species === 'birch') {
        const birches = new THREE.InstancedMesh(birchTrunkGeo, birchMat, list.length);
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const gy = groundHeightAt(item.x, item.z) + 4.1 * item.scale;
          dummy.position.set(item.x, gy, item.z);
          dummy.rotation.set(item.tiltX, item.yaw, item.tiltZ);
          dummy.scale.setScalar(item.scale);
          dummy.updateMatrix();
          birches.setMatrixAt(i, dummy.matrix);
        }
        birches.instanceMatrix.needsUpdate = true;
        birches.computeBoundingSphere();
        grp.add(birches);
      } else {
        const geo =
          species === 'spruce_dry'
            ? chunkDryTrunk
            : species === 'stump'
              ? chunkStumpGeo
              : species === 'haystack'
                ? chunkHayGeo
                : species === 'cross'
                  ? chunkCrossPostGeo
                  : species === 'reed'
                    ? reedGeoFar
                    : chunkBushGeo;
        const mat =
          species === 'haystack'
            ? chunkHayMat
            : species === 'bush' || species === 'reed'
              ? chunkLeafMat
              : chunkWoodMat;
        const inst = new THREE.InstancedMesh(geo, mat, list.length);
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const gy = groundHeightAt(item.x, item.z) - 0.06;
          dummy.position.set(item.x, gy, item.z);
          dummy.rotation.set(
            species === 'felled_log' ? Math.PI / 2 : item.tiltX,
            item.yaw,
            item.tiltZ,
          );
          dummy.scale.setScalar(item.scale);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          if (mat === chunkLeafMat) {
            colorScratch.setHSL(0.3 + item.tintDelta, 0.22, 0.18 + item.tintDelta);
            inst.setColorAt(i, colorScratch);
          }
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        grp.add(inst);
      }
    }
    chunkGroupRoot.add(grp);
    return { key, cx, cz, grp, speciesCounts, totalFlora: specs.length };
  };

  const evictStaleChunks = () => {
    if (builtChunks.size <= MAX_CACHED_CHUNKS) return;
    for (const [k, ch] of builtChunks.entries()) {
      if (builtChunks.size <= MAX_CACHED_CHUNKS) break;
      if (!ch.grp.visible) {
        disposeChunk(ch);
        builtChunks.delete(k);
      }
    }
  };

  const syncChunksAround = (heroX: number, heroZ: number, immediateCenterOnly = false) => {
    const cx = Math.floor(heroX / CHUNK_SIZE);
    const cz = Math.floor(heroZ / CHUNK_SIZE);
    if (cx !== lastCenterCx || cz !== lastCenterCz) {
      lastCenterCx = cx;
      lastCenterCz = cz;
      const desired = spiralChunkCoords(heroX, heroZ, isSoftwareGl ? 1 : 2);
      activeChunkKeys.clear();
      for (let i = 0; i < desired.length; i++) {
        const d = desired[i];
        activeChunkKeys.add(d.key);
        const existing = builtChunks.get(d.key);
        if (existing) {
          existing.grp.visible = true;
          // Refresh LRU order in Map
          builtChunks.delete(d.key);
          builtChunks.set(d.key, existing);
        } else if (i === 0 && immediateCenterOnly) {
          const chunk = buildChunk(d.cx, d.cz, d.key);
          builtChunks.set(d.key, chunk);
        } else if (!pendingChunkKeys.has(d.key)) {
          pendingChunkQueue.push(d);
          pendingChunkKeys.add(d.key);
        }
      }
      for (const [k, ch] of builtChunks.entries()) {
        if (!activeChunkKeys.has(k)) {
          ch.grp.visible = false;
        }
      }
      evictStaleChunks();
    }
    // Build at most 1 queued chunk per frame to eliminate chunk-crossing frame spikes
    if (pendingChunkQueue.length > 0) {
      const next = pendingChunkQueue.shift()!;
      pendingChunkKeys.delete(next.key);
      if (!builtChunks.has(next.key)) {
        const chunk = buildChunk(next.cx, next.cz, next.key);
        builtChunks.set(next.key, chunk);
        evictStaleChunks();
      }
    }
  };
  syncChunksAround(0, 4.5, true);

  let drainedTarget = false;
  let drainMix = 0;
  let lastAppliedDrainMix = -1;
  let lastFungiTod: TodPhase | '' = '';

  return {
    group,
    fireLight,
    idolEmberLight: shrine.emberLight,
    colliders: pineColliders,
    setDrained(drained) {
      drainedTarget = drained;
      if (!drained) {
        drainMix = 0;
        lastAppliedDrainMix = 0;
        waterMesh.position.y = WATER_LEVEL;
        waterMat.opacity = 0.91;
      }
    },
    setFolkloreDeck(deck) {
      if (activeDeck === deck) return;
      activeDeck = deck;
      // Retint terrain vertex colors cleanly by cached biome + deck
      const colAttr = terrainGeo.attributes.color as THREE.BufferAttribute;
      const tints = [
        getDeckTerrainTint('okolitsa', deck),
        getDeckTerrainTint('dense_forest', deck),
        getDeckTerrainTint('barrow_mire', deck),
        getDeckTerrainTint('field_road', deck),
      ];
      for (let i = 0; i < tPos.count; i++) {
        const tintM = tints[terrainBiomes[i]];
        colAttr.setXYZ(
          i,
          Math.min(1, baseTerrainColors[i * 3] * tintM.r),
          Math.min(1, baseTerrainColors[i * 3 + 1] * tintM.g),
          Math.min(1, baseTerrainColors[i * 3 + 2] * tintM.b),
        );
      }
      colAttr.needsUpdate = true;
      // Clear & dispose cached chunks so staggered queue rebuilds flora cleanly with the chosen deck
      for (const ch of builtChunks.values()) {
        disposeChunk(ch);
      }
      builtChunks.clear();
      pendingChunkQueue.length = 0;
      pendingChunkKeys.clear();
      lastCenterCx = Number.NaN;
      lastCenterCz = Number.NaN;
    },
    applyKtx2Overrides(overrides) {
      if (overrides.mudAlbedo) {
        terrainMat.map = overrides.mudAlbedo;
        terrainMat.needsUpdate = true;
      }
      if (overrides.woodAlbedo) {
        woodMat.map = overrides.woodAlbedo;
        woodMat.needsUpdate = true;
        barkMat.map = overrides.woodAlbedo;
        barkMat.needsUpdate = true;
        proxyWallMat.map = overrides.woodAlbedo;
        proxyWallMat.needsUpdate = true;
      }
      if (overrides.stoneAlbedo) {
        stoneMat.map = overrides.stoneAlbedo;
        stoneMat.needsUpdate = true;
        mossRockMat.map = overrides.stoneAlbedo;
        mossRockMat.needsUpdate = true;
      }
    },
    update(elapsed, fireBaseIntensity, tod, heroX = 0, heroZ = 0) {
      const targetMix = drainedTarget ? 1 : 0;
      if (Math.abs(targetMix - drainMix) > 1e-4 || drainMix !== lastAppliedDrainMix) {
        drainMix += (targetMix - drainMix) * 0.045;
        if (Math.abs(targetMix - drainMix) <= 1e-4) drainMix = targetMix;
        lastAppliedDrainMix = drainMix;
        waterMesh.position.y = WATER_LEVEL + (-0.56 - WATER_LEVEL) * drainMix;
        waterMat.opacity = 0.91 - 0.16 * drainMix;
      }

      syncChunksAround(heroX, heroZ);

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
      if (tod !== lastFungiTod) {
        lastFungiTod = tod;
        fungiMat.emissiveIntensity = tod === 'night' ? 0.95 : tod === 'dusk' ? 0.62 : 0.28;
      }
      perunCrystal.rotation.y = elapsed * 0.85;
      perunCrystal.position.y = 1.05 + Math.sin(elapsed * 2.1) * 0.08;
      amberRuneMat.emissiveIntensity = (tod === 'night' ? 1.9 : 1.35) + Math.sin(elapsed * 3.0) * 0.25;

      const nearVillage = heroX * heroX + heroZ * heroZ < 1764;
      shrine.update(elapsed, fireBaseIntensity);
      const bdx = heroX + 8.5;
      const bdz = heroZ + 15;
      if (bdx * bdx + bdz * bdz < 1764) barrow.update(elapsed, tod);
      if (nearVillage) {
        hutLeft.update(elapsed, tod);
        hutRight.update(elapsed, tod);
      }
      const fdx = heroX + 19.5;
      const fdz = heroZ - 6;
      if (fdx * fdx + fdz * fdz < 1764) hutFar.update(elapsed, tod);
    },
    getLocalDominantFloraRatio(heroX, heroZ) {
      const c = getChunkCoord(heroX, heroZ);
      const chunk = builtChunks.get(`${c.cx},${c.cz}`);
      if (!chunk || chunk.totalFlora <= 0) return 0;
      let maxCount = 0;
      for (const sp in chunk.speciesCounts) {
        const cnt = chunk.speciesCounts[sp as FloraSpecies];
        if (typeof cnt === 'number' && cnt > maxCount) maxCount = cnt;
      }
      return maxCount / chunk.totalFlora;
    },
    injectDiversityCluster(heroX, heroZ) {
      // Spawn an immediate mixed birch + bush mini-cluster 12m ahead on [density] trigger (capped at 12)
      if (injectedClusters.length >= 12) {
        const oldest = injectedClusters.shift();
        if (oldest) group.remove(oldest);
      }
      const bx = heroX + Math.sin(CHUNK_SIZE) * 11;
      const bz = heroZ - 11;
      const gy = groundHeightAt(bx, bz);
      const m = new THREE.Mesh(chunkBushGeo, chunkLeafMat);
      m.position.set(bx, gy, bz);
      group.add(m);
      injectedClusters.push(m);
    },
    updateLods: (() => {
      let lodFrame = 0;
      let lastCamX = Number.NaN;
      let lastCamY = Number.NaN;
      let lastCamZ = Number.NaN;
      return (camera: THREE.Camera) => {
        const cp = camera.position;
        const dx = cp.x - lastCamX;
        const dy = cp.y - lastCamY;
        const dz = cp.z - lastCamZ;
        if (!(dx * dx + dy * dy + dz * dz >= 0.25)) return;
        lastCamX = cp.x;
        lastCamY = cp.y;
        lastCamZ = cp.z;
        hutFarLod.update(camera);
        if ((lodFrame++ & 3) === 0 || lodFrame === 1) {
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
      for (const ch of builtChunks.values()) disposeChunk(ch);
      builtChunks.clear();
      pendingChunkQueue.length = 0;
      pendingChunkKeys.clear();
      for (const m of injectedClusters) group.remove(m);
      injectedClusters.length = 0;
      pineQuadLods.length = 0;
      grassQuadLods.length = 0;
      for (const im of instancedMeshes) im.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      group.clear();
    },
  };
}
