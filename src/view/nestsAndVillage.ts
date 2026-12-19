import * as THREE from 'three';
import { groundHeightAt } from '../world/terrain';
import type { WorldNest } from '../world/worldGen';
import type { AAATextureSuite } from './textures';

export interface NestsAndVillageRig {
  group: THREE.Group;
  insertDynamicNest(nest: WorldNest): void;
  setOuterRitesState(completedIds: readonly string[]): void;
  applyKtx2Overrides(overrides: { woodAlbedo?: THREE.Texture; stoneAlbedo?: THREE.Texture }): void;
  update(
    elapsed: number,
    heroX: number,
    heroZ: number,
    chronicle?: { villageDefenseLevel: number; yagaHearthWard: boolean },
  ): void;
  dispose(): void;
}

export function createNestsAndVillage(
  textures: AAATextureSuite,
  nests: readonly WorldNest[],
  isSoftwareGl: boolean,
): NestsAndVillageRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );
  const thatchMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.thatchAlbedo,
      color: 0x766447,
      roughness: 0.94,
    }),
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.stoneAlbedo,
      normalMap: textures.stoneNormal,
      roughness: 0.84,
      metalness: 0.06,
      flatShading: true,
    }),
  );
  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2d3236,
      roughness: 0.42,
      metalness: 0.86,
    }),
  );
  const emberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd94e1f,
      emissive: 0xf27124,
      emissiveIntensity: 1.8,
      roughness: 0.65,
    }),
  );
  const fowlLegMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b7938,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const bloodDoughMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f4e39,
      emissive: 0x6b1e16,
      emissiveIntensity: 0.48,
      roughness: 0.58,
    }),
  );
  const furnaceGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b7e96,
      emissive: 0x52c7f2,
      emissiveIntensity: 1.5,
      roughness: 0.35,
    }),
  );
  const boardParchmentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4c29a,
      roughness: 0.88,
    }),
  );

  // =========================================================================
  // 1. Smithy of Doroga (-13.5, 10.5)
  // =========================================================================
  const smithy = new THREE.Group();
  smithy.position.set(-13.5, groundHeightAt(-13.5, 10.5), 10.5);
  smithy.rotation.y = 0.72;
  const smithBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.28, 3.2)), stoneMat);
  smithBase.position.y = 0.14;
  smithBase.receiveShadow = !isSoftwareGl;
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 2.6, 6));
  [[-1.6, -1.3], [1.6, -1.3], [-1.6, 1.3], [1.6, 1.3]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(postGeo, woodMat);
    p.position.set(px, 1.4, pz);
    p.castShadow = !isSoftwareGl;
    smithy.add(p);
  });
  const smithRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.16, 3.6)), thatchMat);
  smithRoof.position.set(0, 2.75, 0);
  smithRoof.rotation.x = 0.14;
  smithRoof.castShadow = !isSoftwareGl;
  const forgeHearth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.95, 1.05)), stoneMat);
  forgeHearth.position.set(-0.95, 0.65, -0.7);
  const forgeCoals = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 8, 6)), emberMat);
  forgeCoals.position.set(-0.95, 1.12, -0.7);
  forgeCoals.scale.set(1.1, 0.45, 0.95);
  const anvilStump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.56, 8)), woodMat);
  anvilStump.position.set(0.55, 0.42, 0.25);
  const anvilIron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.22, 0.24)), ironMat);
  anvilIron.position.set(0.55, 0.81, 0.25);
  const smithHammerHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.08, 0.09)), ironMat);
  smithHammerHead.position.set(0.58, 0.96, 0.24);
  smithHammerHead.rotation.y = 0.45;
  const smithHammerHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.02, 0.34, 6)), woodMat);
  smithHammerHandle.position.set(0.46, 0.94, 0.33);
  smithHammerHandle.rotation.set(Math.PI / 2, 0, 0.65);
  const bellowsBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.22, 0.32)), bloodDoughMat);
  bellowsBody.position.set(-0.22, 0.95, -0.72);
  bellowsBody.rotation.z = 0.14;
  const bellowsNozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.06, 0.28, 6)), ironMat);
  bellowsNozzle.position.set(-0.46, 0.95, -0.72);
  bellowsNozzle.rotation.z = Math.PI / 2;
  const quenchBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.62, 10)), woodMat);
  quenchBarrel.position.set(1.22, 0.45, -0.45);
  const quenchHoop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.315, 0.018, 5, 12)), ironMat);
  quenchHoop.rotation.x = Math.PI / 2;
  quenchHoop.position.set(1.22, 0.65, -0.45);
  const quenchWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.28, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x162d2b, roughness: 0.12, metalness: 0.35 })),
  );
  quenchWater.rotation.x = -Math.PI / 2;
  quenchWater.position.set(1.22, 0.77, -0.45);
  const bladeRack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.09, 0.14)), woodMat);
  bladeRack.position.set(0.0, 1.48, -1.22);
  for (let b = -1; b <= 1; b++) {
    const spareBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.72, 0.02)), ironMat);
    spareBlade.position.set(b * 0.26, 1.12, -1.2);
    spareBlade.rotation.z = b * 0.08;
    smithy.add(spareBlade);
  }
  const hangingTongs = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.022, 0.48, 5)), ironMat);
  hangingTongs.position.set(-0.28, 1.45, -0.78);
  hangingTongs.rotation.z = 0.22;
  smithy.add(
    smithBase,
    smithRoof,
    forgeHearth,
    forgeCoals,
    anvilStump,
    anvilIron,
    smithHammerHead,
    smithHammerHandle,
    bellowsBody,
    bellowsNozzle,
    quenchBarrel,
    quenchHoop,
    quenchWater,
    bladeRack,
    hangingTongs,
  );
  group.add(smithy);

  // =========================================================================
  // 2. Village Well (5.5, 10.2)
  // =========================================================================
  const well = new THREE.Group();
  well.position.set(5.5, groundHeightAt(5.5, 10.2), 10.2);
  const wellRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.05, 0.78, 10)), stoneMat);
  wellRim.position.y = 0.38;
  wellRim.castShadow = !isSoftwareGl;
  wellRim.receiveShadow = !isSoftwareGl;
  const wellHole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.72, 0.72, 0.79, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0b1011, roughness: 0.95 })),
  );
  wellHole.position.y = 0.39;
  const wellPostGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 1.95, 6));
  [-0.78, 0.78].forEach((wx) => {
    const wp = new THREE.Mesh(wellPostGeo, woodMat);
    wp.position.set(wx, 1.3, 0);
    well.add(wp);
  });
  const wellRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.28, 0.88, 4)), thatchMat);
  wellRoof.position.y = 2.45;
  wellRoof.rotation.y = Math.PI / 4;
  const winch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.65, 6)), woodMat);
  winch.rotation.z = Math.PI / 2;
  winch.position.y = 1.65;
  const ropeCoil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8)), boardParchmentMat);
  ropeCoil.rotation.z = Math.PI / 2;
  ropeCoil.position.set(0.18, 1.65, 0);
  const ropeDrop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 5)), boardParchmentMat);
  ropeDrop.position.set(0.18, 1.42, 0);
  const bucket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 7)), woodMat);
  bucket.position.set(0.18, 1.15, 0);
  const bucketRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.175, 0.015, 5, 10)), ironMat);
  bucketRim.rotation.x = Math.PI / 2;
  bucketRim.position.set(0.18, 1.26, 0);
  const wellCrank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.28, 0.05)), ironMat);
  wellCrank.position.set(0.92, 1.54, 0);
  well.add(wellRim, wellHole, wellRoof, winch, ropeCoil, ropeDrop, bucket, bucketRim, wellCrank);
  group.add(well);

  // =========================================================================
  // 3. Miroslav's Barn & Blood-Dough Trough (-17.5, -3.5)
  // =========================================================================
  const barn = new THREE.Group();
  barn.position.set(-17.5, groundHeightAt(-17.5, -3.5), -3.5);
  barn.rotation.y = 0.45;
  const barnWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 2.5, 3.6)), woodMat);
  barnWall.position.y = 1.25;
  barnWall.castShadow = !isSoftwareGl;
  barnWall.receiveShadow = !isSoftwareGl;
  const barnRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.4, 2.2, 4)), thatchMat);
  barnRoof.position.y = 3.55;
  barnRoof.rotation.y = Math.PI / 4;
  const barnDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 1.95, 0.1)), ironMat);
  barnDoor.position.set(0, 0.98, 1.82);
  const cartWheel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.055, 6, 12)), woodMat);
  cartWheel.position.set(-1.65, 0.58, 1.95);
  cartWheel.rotation.y = 0.25;
  for (let sp = 0; sp < 4; sp++) {
    const spoke = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.06, 5)), woodMat);
    spoke.rotation.z = (sp * Math.PI) / 4;
    cartWheel.add(spoke);
  }
  const trough = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.52, 0.46, 0.58, 9)), woodMat);
  trough.position.set(2.5, 0.3, 0.6);
  const doughMound = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.4, 8, 6)), bloodDoughMat);
  doughMound.position.set(2.5, 0.54, 0.6);
  doughMound.scale.set(1.0, 0.55, 1.0);
  barn.add(barnWall, barnRoof, barnDoor, cartWheel, trough, doughMound);
  group.add(barn);

  // =========================================================================
  // 4. Wanderer's Quest & Rumor Board (-1.5, 11.2)
  // =========================================================================
  const qBoard = new THREE.Group();
  qBoard.position.set(-1.5, groundHeightAt(-1.5, 11.2), 11.2);
  qBoard.rotation.y = -0.3;
  [-0.65, 0.65].forEach((bx) => {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 2.1, 6)), woodMat);
    leg.position.set(bx, 1.05, 0);
    qBoard.add(leg);
  });
  const boardPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.98, 0.09)), woodMat);
  boardPanel.position.y = 1.5;
  const note1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.54, 0.02)), boardParchmentMat);
  note1.position.set(-0.32, 1.52, 0.06);
  note1.rotation.z = 0.06;
  const note2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.48, 0.02)), boardParchmentMat);
  note2.position.set(0.28, 1.48, 0.06);
  note2.rotation.z = -0.08;
  const waxSealGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.022, 8));
  waxSealGeo.rotateX(Math.PI / 2);
  const waxSeal1 = new THREE.Mesh(waxSealGeo, emberMat);
  waxSeal1.position.set(-0.32, 1.32, 0.075);
  const waxSeal2 = new THREE.Mesh(waxSealGeo, emberMat);
  waxSeal2.position.set(0.28, 1.66, 0.075);
  const boardLantern = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.095, 0)), emberMat);
  boardLantern.position.set(0.76, 1.88, 0.14);
  const boardHood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.12, 0.45)), thatchMat);
  boardHood.position.set(0, 2.08, 0.04);
  boardHood.rotation.x = 0.25;
  qBoard.add(boardPanel, note1, note2, waxSeal1, waxSeal2, boardLantern, boardHood);
  group.add(qBoard);

  // =========================================================================
  // 5. Pasture Haystacks (46, 48) — Act I Kolobok Anchor
  // =========================================================================
  const pasture = new THREE.Group();
  pasture.position.set(46, groundHeightAt(46, 48), 48);
  [[-3.2, -1.8, 1.15], [2.8, 1.4, 1.3], [-0.4, 4.1, 0.95]].forEach(([hx, hz, hs]) => {
    const stack = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.45 * hs, 2.2 * hs, 9)), thatchMat);
    stack.position.set(hx, 1.05 * hs, hz);
    stack.castShadow = !isSoftwareGl;
    stack.receiveShadow = !isSoftwareGl;
    pasture.add(stack);
  });
  group.add(pasture);

  // =========================================================================
  // 6. Act II: Baba Yaga's Izba on Fowl Legs (74, -84)
  // =========================================================================
  const izbaBaseY = groundHeightAt(74, -84);
  const izba = new THREE.Group();
  izba.position.set(74, izbaBaseY, -84);
  izba.rotation.y = -0.78;
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 2.5, 7));
  const izbaLegs: THREE.Group[] = [];
  [-1.25, 1.25].forEach((lx) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 2.45, 0);
    const leg = new THREE.Mesh(legGeo, fowlLegMat);
    leg.position.set(0, -1.2, 0);
    leg.rotation.z = lx < 0 ? 0.09 : -0.09;
    leg.castShadow = !isSoftwareGl;
    legPivot.add(leg);
    // 3 spreading claw toes on ground
    [-0.32, 0, 0.32].forEach((ang) => {
      const claw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.14, 0.72)), fowlLegMat);
      claw.position.set(0, -2.38, 0.26);
      claw.rotation.y = ang;
      legPivot.add(claw);
    });
    izbaLegs.push(legPivot);
    izba.add(legPivot);
  });
  const izbaCabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 2.35, 3.6)), woodMat);
  izbaCabin.position.y = 3.45;
  izbaCabin.castShadow = !isSoftwareGl;
  const izbaRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.2, 2.25, 4)), thatchMat);
  izbaRoof.position.y = 5.65;
  izbaRoof.rotation.y = Math.PI / 4;
  const izbaDoorGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 1.45, 0.12)), emberMat);
  izbaDoorGlow.position.set(0, 3.15, 1.82);
  const izbaLanternPivot = new THREE.Group();
  izbaLanternPivot.position.set(1.25, 4.3, 1.98);
  const lanternCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 5)), ironMat);
  lanternCord.position.y = -0.17;
  const lanternSkull = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.16, 0)), emberMat);
  lanternSkull.position.y = -0.38;
  izbaLanternPivot.add(lanternCord, lanternSkull);
  // Baba Yaga's mortar (stupa) & iron-bound pestle beside the izba clearing
  const stupaMortar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.54, 0.38, 0.95, 9)), woodMat);
  stupaMortar.position.set(-2.55, 0.48, 2.05);
  stupaMortar.castShadow = !isSoftwareGl;
  const stupaHoop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.51, 0.025, 5, 12)), ironMat);
  stupaHoop.rotation.x = Math.PI / 2;
  stupaHoop.position.set(-2.55, 0.78, 2.05);
  const stupaPestle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.085, 1.45, 6)), woodMat);
  stupaPestle.position.set(-2.4, 1.05, 2.15);
  stupaPestle.rotation.z = -0.34;
  izba.add(izbaCabin, izbaRoof, izbaDoorGlow, izbaLanternPivot, stupaMortar, stupaHoop, stupaPestle);
  group.add(izba);

  // =========================================================================
  // 7. Act III: Flooded Barrow / Inverted Stove "The Bottom" (-88, -112)
  // =========================================================================
  const barrowBottom = new THREE.Group();
  barrowBottom.position.set(-88, groundHeightAt(-88, -112), -112);
  barrowBottom.rotation.y = 0.55;
  const dome = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.2, 4.4, 2.2, 10)),
    stoneMat,
  );
  dome.position.y = 0.85;
  dome.castShadow = !isSoftwareGl;
  dome.receiveShadow = !isSoftwareGl;
  const stoveMouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.4, 0.4)), furnaceGlowMat);
  stoveMouth.position.set(0, 1.05, 3.55);
  const archTop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.15, 0.26, 6, 12, Math.PI)), stoneMat);
  archTop.position.set(0, 1.55, 3.5);
  const damperGate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.18, 0.14)), ironMat);
  damperGate.position.set(0, 0.45, 3.72);
  const stoveChimney = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.82, 1.75, 8)), stoneMat);
  stoveChimney.position.set(0, 2.55, -0.4);
  const ironPoker = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 5)), ironMat);
  ironPoker.position.set(1.25, 0.82, 3.62);
  ironPoker.rotation.z = -0.24;
  ironPoker.rotation.x = 0.12;
  for (const cx of [-1.45, 1.45]) {
    const chainRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.028, 5, 10)), ironMat);
    chainRing.position.set(cx, 1.32, 3.46);
    chainRing.rotation.y = Math.PI / 2;
    barrowBottom.add(chainRing);
  }
  const ventSlitGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.52, 0.1));
  for (const vx of [-2.4, 2.4]) {
    const vent = new THREE.Mesh(ventSlitGeo, furnaceGlowMat);
    vent.position.set(vx, 1.05, 2.75);
    vent.rotation.y = vx < 0 ? -0.6 : 0.6;
    barrowBottom.add(vent);
  }
  barrowBottom.add(dome, stoveMouth, archTop, damperGate, stoveChimney, ironPoker);
  group.add(barrowBottom);

  // =========================================================================
  // 8. Layer-2 Semi-Procedural Nests (7 Distinct Templates + Runtime Dynamic Insertion)
  // =========================================================================
  const nestGroups: THREE.Group[] = [];
  const nestIds = new Set<string>();

  const appendNestVisual = (n: WorldNest): void => {
    if (nestIds.has(n.id)) return;
    nestIds.add(n.id);
    const ng = new THREE.Group();
    ng.position.set(n.x, groundHeightAt(n.x, n.z), n.z);
    ng.rotation.y = n.yaw;

    if (n.template === 'brook_crossing') {
      for (let p = 0; p < 5; p++) {
        const plank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.08, 1.8)), woodMat);
        plank.position.set(-1.0 + p * 0.5, 0.16, 0);
        ng.add(plank);
      }
      for (const bx of [-1.05, 1.05]) {
        const mooringPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.88, 6)), woodMat);
        mooringPost.position.set(bx, 0.42, 0.85);
        ng.add(mooringPost);
      }
      const stoneBank = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.55, 0)), stoneMat);
      stoneBank.position.set(-1.6, 0.2, 0.8);
      ng.add(stoneBank);
    } else if (n.template === 'blighted_grove') {
      for (let s = 0; s < 4; s++) {
        const ang = (s / 4) * Math.PI * 2;
        const stake = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 1.75, 5)), woodMat);
        stake.position.set(Math.cos(ang) * 1.4, 0.8, Math.sin(ang) * 1.4);
        stake.rotation.z = Math.cos(ang) * 0.25;
        ng.add(stake);
      }
      const fetishRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.52, 0.04, 5, 12)), ironMat);
      fetishRing.rotation.x = Math.PI / 2;
      fetishRing.position.y = 0.09;
      ng.add(fetishRing);
    } else if (n.template === 'forest_shelter') {
      const lean = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.12, 1.7)), thatchMat);
      lean.position.set(0, 0.95, 0);
      lean.rotation.x = 0.55;
      for (const sx of [-0.95, 0.95]) {
        const propPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 1.45, 5)), woodMat);
        propPost.position.set(sx, 0.7, -0.58);
        ng.add(propPost);
      }
      const hearth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.14, 7)), stoneMat);
      hearth.position.set(0, 0.07, 1.35);
      ng.add(lean, hearth);
    } else if (n.template === 'apiary_hollow') {
      const hiveBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 1.45, 7)), woodMat);
      hiveBase.position.set(0, 0.72, 0);
      const hiveLid = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.44, 0.45, 7)), thatchMat);
      hiveLid.position.set(0, 1.62, 0);
      const skepSide = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.46, 8)), thatchMat);
      skepSide.position.set(0.62, 0.23, 0.32);
      ng.add(hiveBase, hiveLid, skepSide);
    } else if (n.template === 'stake_shrine') {
      const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 2.35, 6)), woodMat);
      pillar.position.y = 1.15;
      const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.14, 0.18)), woodMat);
      cap.position.y = 2.05;
      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.025, 5, 10)), ironMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 1.65;
      const offerStone = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.35, 0)), stoneMat);
      offerStone.position.set(0.65, 0.18, 0.45);
      ng.add(pillar, cap, collar, offerStone);
    } else if (n.template === 'windfall') {
      const logA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 4.2, 7)), woodMat);
      logA.rotation.z = Math.PI / 2 - 0.12;
      logA.position.set(0, 0.38, 0);
      const logB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.26, 3.4, 7)), woodMat);
      logB.rotation.set(0.15, 0.9, Math.PI / 2);
      logB.position.set(0.4, 0.46, -0.3);
      const rootFlare = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.46, 0)), woodMat);
      rootFlare.position.set(-1.95, 0.48, 0);
      rootFlare.scale.set(0.6, 1.1, 1.2);
      ng.add(logA, logB, rootFlare);
    } else {
      // drowned_hut
      const sunkenFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.1, 2.8)), woodMat);
      sunkenFrame.position.set(0, 0.25, 0);
      sunkenFrame.rotation.z = 0.08;
      const brokenRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.5, 1.3, 4)), thatchMat);
      brokenRoof.position.set(0.15, 1.15, 0);
      brokenRoof.rotation.y = Math.PI / 4;
      brokenRoof.rotation.z = -0.14;
      const piling = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 1.25, 6)), woodMat);
      piling.position.set(-1.75, 0.45, 1.25);
      ng.add(sunkenFrame, brokenRoof, piling);
    }

    group.add(ng);
    nestGroups.push(ng);
  };

  for (let i = 0; i < nests.length; i++) {
    appendNestVisual(nests[i]);
  }

  // =========================================================================
  // 9. Outer Territory Landmarks & Interactive Rite Shrines
  // =========================================================================
  const riteGlowMillMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f8da3,
      emissive: 0x3ec8e8,
      emissiveIntensity: 0.75,
      roughness: 0.35,
    }),
  );
  const riteGlowBellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa68946,
      emissive: 0xf2c95e,
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.72,
    }),
  );
  const riteGlowBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb84723,
      emissive: 0xf28c28,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    }),
  );

  // 9A. Lower Watermill Weir (5.4, 58.0)
  const millGroup = new THREE.Group();
  millGroup.position.set(5.4, groundHeightAt(5.4, 58.0), 58.0);
  const millHouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.2, 2.8)), woodMat);
  millHouse.position.set(0, 1.1, 0);
  millHouse.castShadow = !isSoftwareGl;
  millHouse.receiveShadow = !isSoftwareGl;
  const millRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 1.45, 4)), thatchMat);
  millRoof.position.set(0, 2.9, 0);
  millRoof.rotation.y = Math.PI / 4;
  const sluiceFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 1.6, 2.6)), woodMat);
  sluiceFrame.position.set(-1.95, 0.72, 0);
  const sluiceTrough = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.14, 3.2)), woodMat);
  sluiceTrough.position.set(-1.95, 1.62, 0);
  sluiceTrough.rotation.x = 0.08;
  const millWheelPivot = new THREE.Group();
  millWheelPivot.position.set(-1.82, 0.95, 0);
  const wheelRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.88, 0.08, 6, 14)), woodMat);
  wheelRim.rotation.y = Math.PI / 2;
  const wheelHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.56, 8)), ironMat);
  wheelHub.rotation.z = Math.PI / 2;
  millWheelPivot.add(wheelRim, wheelHub);
  for (let p = 0; p < 6; p++) {
    const paddle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.1, 1.72)), woodMat);
    paddle.rotation.x = (p / 6) * Math.PI;
    millWheelPivot.add(paddle);
  }
  const millLantern = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), riteGlowMillMat);
  millLantern.position.set(1.5, 1.85, 1.45);
  millGroup.add(millHouse, millRoof, sluiceFrame, sluiceTrough, millWheelPivot, millLantern);
  group.add(millGroup);

  // 9B. Sunken Bog Bellfry (-66.0, 68.0)
  const bellGroup = new THREE.Group();
  bellGroup.position.set(-66.0, groundHeightAt(-66.0, 68.0), 68.0);
  for (const sx of [-1.2, 1.2]) {
    for (const sz of [-1.2, 1.2]) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 3.1, 6)), woodMat);
      post.position.set(sx, 1.55, sz);
      post.castShadow = !isSoftwareGl;
      bellGroup.add(post);
    }
  }
  const bellDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 0.16, 3.1)), woodMat);
  bellDeck.position.set(0, 0.18, 0);
  bellDeck.receiveShadow = !isSoftwareGl;
  const bellRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.35, 1.2, 4)), thatchMat);
  bellRoof.position.set(0, 3.55, 0);
  bellRoof.rotation.y = Math.PI / 4;
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 2.9, 0);
  const bogBell = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 0.72, 10)), riteGlowBellMat);
  bogBell.position.set(0, -0.42, 0);
  const bellLip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.42, 0.04, 6, 12)), riteGlowBellMat);
  bellLip.rotation.x = Math.PI / 2;
  bellLip.position.set(0, -0.76, 0);
  const bellClapper = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 6, 5)), ironMat);
  bellClapper.position.set(0, -0.84, 0);
  bellPivot.add(bogBell, bellLip, bellClapper);
  bellGroup.add(bellDeck, bellRoof, bellPivot);
  group.add(bellGroup);

  // 9C. Karachun Ash Beacon (-62.0, -52.0)
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(-62.0, groundHeightAt(-62.0, -52.0), -52.0);
  const beaconCairn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.45, 1.85, 0.85, 7)), stoneMat);
  beaconCairn.position.y = 0.42;
  beaconCairn.castShadow = !isSoftwareGl;
  beaconCairn.receiveShadow = !isSoftwareGl;
  const beaconMonolith = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 2.35, 0.5)), stoneMat);
  beaconMonolith.position.set(0, 1.55, -0.45);
  beaconMonolith.rotation.z = 0.06;
  const beaconCage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.34, 0.56, 6)), ironMat);
  beaconCage.position.set(0, 1.12, 0.35);
  const beaconRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.48, 0.032, 5, 10)), ironMat);
  beaconRim.rotation.x = Math.PI / 2;
  beaconRim.position.set(0, 1.38, 0.35);
  const beaconFlame = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 0)), riteGlowBeaconMat);
  beaconFlame.position.set(0, 1.48, 0.35);
  beaconGroup.add(beaconCairn, beaconMonolith, beaconCage, beaconRim, beaconFlame);
  group.add(beaconGroup);

  let millDone = false;
  let bellDone = false;
  let beaconDone = false;

  const landmarkGroups: readonly THREE.Group[] = [
    smithy,
    well,
    barn,
    qBoard,
    pasture,
    izba,
    barrowBottom,
    millGroup,
    bellGroup,
    beaconGroup,
  ];

  let lastNestCullX = Number.POSITIVE_INFINITY;
  let lastNestCullZ = Number.POSITIVE_INFINITY;

  return {
    group,
    insertDynamicNest(nest) {
      appendNestVisual(nest);
      lastNestCullX = Number.POSITIVE_INFINITY;
    },
    setOuterRitesState(completedIds) {
      const nextMill = completedIds.includes('mill_sluice');
      const nextBell = completedIds.includes('sunken_bell');
      const nextBeacon = completedIds.includes('karachun_beacon');
      if (nextMill === millDone && nextBell === bellDone && nextBeacon === beaconDone) return;
      millDone = nextMill;
      bellDone = nextBell;
      beaconDone = nextBeacon;
    },
    applyKtx2Overrides(overrides) {
      if (overrides.woodAlbedo) {
        woodMat.map = overrides.woodAlbedo;
        woodMat.needsUpdate = true;
      }
      if (overrides.stoneAlbedo) {
        stoneMat.map = overrides.stoneAlbedo;
        stoneMat.needsUpdate = true;
      }
    },
    update(elapsed, heroX, heroZ, chronicle) {
      const warmthBoost = chronicle?.yagaHearthWard
        ? 0.55
        : chronicle && chronicle.villageDefenseLevel >= 2
          ? 0.28
          : 0;
      const dxSmith = heroX + 13.5;
      const dzSmith = heroZ - 10.5;
      if (dxSmith * dxSmith + dzSmith * dzSmith < 1444) {
        emberMat.emissiveIntensity =
          1.65 + warmthBoost + Math.sin(elapsed * 7.2) * 0.35 + Math.cos(elapsed * 11.4) * 0.15;
      }
      // Chicken-legged izba breathes & shifts fowl legs subtly when hero approaches!
      const dxIzba = heroX - 74;
      const dzIzba = heroZ + 84;
      if (dxIzba * dxIzba + dzIzba * dzIzba < 3025) {
        izba.position.y = izbaBaseY + Math.sin(elapsed * 1.4) * 0.06;
        izba.rotation.z = Math.sin(elapsed * 0.9) * 0.015;
        const legSwing = Math.sin(elapsed * 1.1) * 0.055;
        izbaLegs[0].rotation.x = legSwing;
        izbaLegs[1].rotation.x = -legSwing;
        izbaLanternPivot.rotation.z = Math.sin(elapsed * 2.2) * 0.11;
      }
      const dxFurnace = heroX + 88;
      const dzFurnace = heroZ + 112;
      if (dxFurnace * dxFurnace + dzFurnace * dzFurnace < 3025) {
        furnaceGlowMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 4.4) * 0.38;
      }
      // Outer Rite landmark animations (distance-culled beyond 95m)
      const dxMill = heroX - 5.4;
      const dzMill = heroZ - 58.0;
      if (dxMill * dxMill + dzMill * dzMill < 9025) {
        millWheelPivot.rotation.x = elapsed * (millDone ? 1.65 : 0.25);
        riteGlowMillMat.emissiveIntensity = (millDone ? 2.4 : 0.65) + Math.sin(elapsed * 3.1) * 0.22;
      }
      const dxBell = heroX + 66.0;
      const dzBell = heroZ - 68.0;
      if (dxBell * dxBell + dzBell * dzBell < 9025) {
        bellPivot.rotation.z = Math.sin(elapsed * (bellDone ? 2.8 : 1.1)) * (bellDone ? 0.22 : 0.07);
        riteGlowBellMat.emissiveIntensity = (bellDone ? 2.1 : 0.45) + Math.sin(elapsed * 2.4) * 0.18;
      }
      const dxBeacon = heroX + 62.0;
      const dzBeacon = heroZ + 52.0;
      if (dxBeacon * dxBeacon + dzBeacon * dzBeacon < 9025) {
        beaconFlame.rotation.y = elapsed * (beaconDone ? 1.8 : 0.45);
        beaconFlame.scale.setScalar(beaconDone ? 1.18 + Math.sin(elapsed * 6.5) * 0.12 : 0.62);
        riteGlowBeaconMat.emissiveIntensity = (beaconDone ? 2.9 : 0.4) + Math.sin(elapsed * 7.0) * 0.3;
      }
      // Cull distant Nest & Landmark groups cleanly beyond 155m (only re-evaluate on >2.5m hero move)
      const dxCull = heroX - lastNestCullX;
      const dzCull = heroZ - lastNestCullZ;
      if (dxCull * dxCull + dzCull * dzCull > 6.25) {
        lastNestCullX = heroX;
        lastNestCullZ = heroZ;
        for (let i = 0; i < nestGroups.length; i++) {
          const ng = nestGroups[i];
          const ndx = heroX - ng.position.x;
          const ndz = heroZ - ng.position.z;
          ng.visible = ndx * ndx + ndz * ndz <= 24025;
        }
        for (let i = 0; i < landmarkGroups.length; i++) {
          const lg = landmarkGroups[i];
          const ldx = heroX - lg.position.x;
          const ldz = heroZ - lg.position.z;
          lg.visible = ldx * ldx + ldz * ldz <= 24025;
        }
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
