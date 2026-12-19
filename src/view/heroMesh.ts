import * as THREE from 'three';
import type { AbilityId, BladeKind } from '../core/events';
import type { OilKind } from '../systems/combat';
import {
  computeFullBodyMotion,
  computeGaitBiomechanics,
  evaluateFacialExpression,
  expDamp,
  type FacialExpressionInput,
  type FacialExpressionOutput,
  type FullBodyMotionInput,
  type FullBodyMotionOutput,
  type GaitBiomechanics,
  wrapAngleRad,
} from '../systems/kinematics';
import { CloakVerletSim, type CloakStepInput } from '../systems/clothVerlet';
import { slerpActorYaw } from './cameraController';
import { applyPbrRimSheen } from './rimShader';
import type { AAATextureSuite } from './textures';

export type HeroStance = 'idle' | 'svarog' | 'silver_ready' | 'steel_ready';

export interface HeroVisualRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  cloak: THREE.Mesh;
  medallion: THREE.Mesh;
  setStance(stance: HeroStance): void;
  setBlade(blade: BladeKind, tier: number, drawn: boolean, activeOil?: OilKind): void;
  update(opts: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    gaitPhase: number;
    isMoving: boolean;
    isDashing: boolean;
    moveSpeed?: number;
    walkSpeed?: number;
    isGrounded?: boolean;
    vy?: number;
    waterDepth?: number;
    slopeDip?: number;
    squashY?: number;
    attackPhase?: 'idle' | 'startup' | 'active' | 'recovery';
    attackProgress?: number;
    comboIndex?: number;
    attackHeavy?: boolean;
    castingSign?: 'svarog' | 'veles' | 'makosh' | 'mara' | null;
    activeAbility?: AbilityId | null;
    abilityProgress?: number;
    hurtFlash?: boolean;
    senseActive?: boolean;
    lookYaw?: number;
    nearCampfire?: boolean;
    isTalking?: boolean;
    activeOil?: OilKind;
    tod?: 'dawn' | 'dusk' | 'night';
    dt: number;
  }): void;
  dispose(): void;
}

export function createHeroVisual(
  contactShadowTex: THREE.Texture,
  textures?: AAATextureSuite,
  isSoftwareGl = false,
): HeroVisualRig {
  const root = new THREE.Group();
  root.name = 'hero_vedun';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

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
  const withShadows = <T extends THREE.Object3D>(obj: T, cast = true, receive = !isSoftwareGl): T => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    });
    return obj;
  };

  // =========================================================================
  // 1. Cinematic Multi-Layered PBR Materials
  // =========================================================================
  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f2e23,
      map: textures?.leatherAlbedo ?? null,
      roughnessMap: textures?.leatherRoughness ?? null,
      normalMap: textures?.leatherNormal ?? null,
      normalScale: new THREE.Vector2(1.28, 1.28),
      roughness: textures ? 0.88 : 0.64,
      metalness: 0.08,
    }),
  );
  const darkStrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1410,
      map: textures?.leatherAlbedo ?? null,
      roughnessMap: textures?.leatherRoughness ?? null,
      normalMap: textures?.leatherNormal ?? null,
      normalScale: new THREE.Vector2(1.12, 1.12),
      roughness: 0.7,
      metalness: 0.14,
    }),
  );
  const trousersMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b2125,
      map: textures?.fabricAlbedo ?? null,
      normalMap: textures?.fabricNormal ?? null,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const gambesonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262a28,
      map: textures?.fabricAlbedo ?? null,
      normalMap: textures?.fabricNormal ?? null,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const embroideryTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4c8b0,
      map: textures?.embroideryAlbedo ?? textures?.fabricAlbedo ?? null,
      normalMap: textures?.embroideryNormal ?? textures?.fabricNormal ?? null,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const cloakMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x222b28,
        map: textures?.fabricAlbedo ?? null,
        normalMap: textures?.fabricNormal ?? null,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughness: 0.92,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
      { colorHex: 0x6f8b7d, strength: 0.28, power: 2.8 },
    ),
  );
  const furMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x45423c,
      map: textures?.furAlbedo ?? textures?.hairAlbedo ?? null,
      normalMap: textures?.furNormal ?? null,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  const chainmailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2cdd4,
      map: textures?.chainmailAlbedo ?? null,
      roughnessMap: textures?.chainmailRoughness ?? null,
      normalMap: textures?.chainmailNormal ?? null,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughness: textures ? 0.9 : 0.3,
      metalness: 0.93,
      envMapIntensity: 1.4,
    }),
  );
  const darkPlateMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0x4b555c,
        roughnessMap: textures?.metalScratchRoughness ?? null,
        normalMap: textures?.metalScratchNormal ?? null,
        normalScale: new THREE.Vector2(0.88, 0.88),
        roughness: textures ? 0.84 : 0.3,
        metalness: 0.94,
        envMapIntensity: 1.5,
      }),
      { colorHex: 0x9db4c4, strength: 0.34, power: 2.6 },
    ),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcda050,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      normalMap: textures?.metalScratchNormal ?? null,
      normalScale: new THREE.Vector2(0.58, 0.58),
      roughness: textures ? 0.68 : 0.26,
      metalness: 0.93,
      envMapIntensity: 1.42,
    }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0dde5,
      map: textures?.swordRuneAlbedo ?? null,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      normalMap: textures?.swordRuneNormal ?? null,
      normalScale: new THREE.Vector2(1.18, 1.18),
      roughness: textures ? 0.52 : 0.18,
      metalness: 0.97,
      envMapIntensity: 1.6,
    }),
  );
  const silverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeaf8ff,
      map: textures?.swordRuneAlbedo ?? null,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      normalMap: textures?.swordRuneNormal ?? null,
      normalScale: new THREE.Vector2(1.28, 1.28),
      roughness: textures ? 0.42 : 0.12,
      metalness: 0.99,
      emissive: 0x5caed0,
      emissiveIntensity: 0.72,
      envMapIntensity: 1.7,
    }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc29c84,
      map: textures?.skinAlbedo ?? null,
      roughnessMap: textures?.skinRoughness ?? null,
      normalMap: textures?.skinNormal ?? null,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughness: textures ? 0.84 : 0.52,
      metalness: 0.02,
    }),
  );
  const stubbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8b7466,
      map: textures?.skinAlbedo ?? null,
      normalMap: textures?.skinNormal ?? null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const scarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b3e3b,
      roughness: 0.44,
      metalness: 0.04,
    }),
  );
  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f5b53,
      roughness: 0.4,
    }),
  );
  const hairMat = trackMat(
    applyPbrRimSheen(
      new THREE.MeshStandardMaterial({
        color: 0xd4dcde,
        map: textures?.hairAlbedo ?? null,
        roughness: 0.62,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
      { colorHex: 0xe6f2f6, strength: 0.3, power: 2.7 },
    ),
  );
  const scleraMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6dfd3,
      roughness: 0.24,
    }),
  );
  const irisAmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7c252,
      map: textures?.eyeIrisAmber ?? null,
      emissive: 0xd47d16,
      emissiveIntensity: 0.85,
      roughness: 0.1,
    }),
  );
  const corneaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.02,
      metalness: 0.0,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  const pupilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x050608,
      roughness: 0.08,
    }),
  );
  const catchlightMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    }),
  );
  const socketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.92 }));
  const tuskMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9cfb8, roughness: 0.46 }));
  const toothMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.36 }));
  const medallionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbe8f2,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      normalMap: textures?.metalScratchNormal ?? null,
      roughness: 0.34,
      metalness: 0.96,
      emissive: 0x76c2dc,
      emissiveIntensity: 1.25,
    }),
  );
  const emberSashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b241d,
      map: textures?.fabricAlbedo ?? null,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const swallowVialMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x52e088,
      emissive: 0x269e54,
      emissiveIntensity: 1.25,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const oilVialMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9922c,
      emissive: 0x9c5a14,
      emissiveIntensity: 0.78,
      roughness: 0.18,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const svarogFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures?.svarogStreamTex ?? textures?.fireFlameSprite ?? null,
      color: 0xffd078,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const svarogCoreMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xff9426, transparent: true, opacity: 0.72, depthWrite: false }),
  );

  // Soft Ground Contact Shadow
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.82 }),
  );
  const shadowDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.06, 24)), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  // =========================================================================
  // 2. Sculpted Pelvis & Articulated 3-Segment Legs (Hip -> Knee -> Ankle)
  // =========================================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.9;
  bodyPivot.add(pelvisGroup);

  const pelvis = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.228, 0.212, 0.2, 16)), leatherMat));
  pelvis.position.y = 0.02;
  pelvisGroup.add(pelvis);

  const skirtPoints = [
    new THREE.Vector2(0.226, 0.24),
    new THREE.Vector2(0.245, 0.13),
    new THREE.Vector2(0.295, 0.03),
    new THREE.Vector2(0.33, -0.07),
  ];
  const mailSkirt = withShadows(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(skirtPoints, 18)), chainmailMat));
  mailSkirt.position.y = -0.12;
  pelvisGroup.add(mailSkirt);

  // Embroidered gambeson coat tail peeking beneath chainmail skirt
  const hemCoatPoints = [
    new THREE.Vector2(0.25, 0.12),
    new THREE.Vector2(0.31, -0.02),
    new THREE.Vector2(0.345, -0.14),
  ];
  const hemCoat = withShadows(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(hemCoatPoints, 16)), embroideryTrimMat));
  hemCoat.position.y = -0.15;
  pelvisGroup.add(hemCoat);

  const leatherTassetL = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.185, 0.26, 0.038)), leatherMat));
  leatherTassetL.position.set(-0.22, -0.11, 0.125);
  leatherTassetL.rotation.set(-0.16, -0.35, 0.18);
  const leatherTassetR = withShadows(leatherTassetL.clone());
  leatherTassetR.position.x = 0.22;
  leatherTassetR.rotation.set(-0.16, 0.35, -0.18);
  pelvisGroup.add(leatherTassetL, leatherTassetR);

  const fauldGeo = trackGeo(new THREE.BoxGeometry(0.165, 0.085, 0.026));
  for (const sx of [-1, 1]) {
    const fauldTop = withShadows(new THREE.Mesh(fauldGeo, darkPlateMat));
    fauldTop.position.set(sx * 0.215, -0.03, 0.142);
    fauldTop.rotation.set(-0.14, sx * 0.34, sx * -0.15);
    const fauldLow = withShadows(new THREE.Mesh(fauldGeo, darkPlateMat));
    fauldLow.scale.set(0.9, 0.9, 1);
    fauldLow.position.set(sx * 0.225, -0.115, 0.146);
    fauldLow.rotation.set(-0.18, sx * 0.35, sx * -0.18);
    const tassetStud = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.024, 0.022)), brassMat));
    tassetStud.position.set(sx * 0.22, 0.01, 0.154);
    pelvisGroup.add(fauldTop, fauldLow, tassetStud);
  }

  const thighProfile = [
    new THREE.Vector2(0.104, 0.0),
    new THREE.Vector2(0.118, -0.14),
    new THREE.Vector2(0.1, -0.32),
    new THREE.Vector2(0.085, -0.44),
  ];
  const thighGeo = trackGeo(new THREE.LatheGeometry(thighProfile, 14));
  const shinProfile = [
    new THREE.Vector2(0.084, 0.0),
    new THREE.Vector2(0.088, -0.14),
    new THREE.Vector2(0.068, -0.32),
    new THREE.Vector2(0.064, -0.4),
  ];
  const shinGeo = trackGeo(new THREE.LatheGeometry(shinProfile, 14));
  const kneeCupGeo = trackGeo(new THREE.SphereGeometry(0.09, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const kneeWingGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.022, 0.05, 6));
  const cuisseGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.092, 0.22, 12, 1, true, -Math.PI * 0.4, Math.PI * 0.8));
  const greaveGeo = trackGeo(new THREE.CylinderGeometry(0.086, 0.066, 0.22, 12, 1, true, -Math.PI * 0.38, Math.PI * 0.76));
  const strapBandGeo = trackGeo(new THREE.TorusGeometry(0.088, 0.012, 6, 14));
  const bootUpperGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.072, 0.2, 12));
  const bootFootGeo = trackGeo(new THREE.CylinderGeometry(0.066, 0.072, 0.16, 10));
  const bootToeGeo = trackGeo(new THREE.SphereGeometry(0.066, 10, 8));
  const bootHeelGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.064, 0.055, 8));
  const bootSpurGeo = trackGeo(new THREE.ConeGeometry(0.012, 0.044, 5));

  const kneeJoints: THREE.Group[] = [];
  const ankleJoints: THREE.Group[] = [];
  const toeJoints: THREE.Group[] = [];
  const makeLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.15, -0.02, 0);

    const thigh = withShadows(new THREE.Mesh(thighGeo, trousersMat));
    const thighCuisse = withShadows(new THREE.Mesh(cuisseGeo, darkPlateMat));
    thighCuisse.position.set(0, -0.23, 0.012);
    const thighStrap = withShadows(new THREE.Mesh(strapBandGeo, darkStrapMat));
    thighStrap.rotation.x = Math.PI / 2;
    thighStrap.position.y = -0.22;
    hip.add(thigh, thighCuisse, thighStrap);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    kneeJoints.push(knee);

    const poleyn = withShadows(new THREE.Mesh(kneeCupGeo, darkPlateMat));
    poleyn.rotation.x = Math.PI / 2;
    poleyn.position.set(0, 0.01, 0.06);
    const poleynWing = withShadows(new THREE.Mesh(kneeWingGeo, darkPlateMat));
    poleynWing.position.set(side * 0.082, 0.01, 0.02);
    poleynWing.rotation.z = side * 0.85;
    const poleynBoss = withShadows(new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.021, 0)), brassMat));
    poleynBoss.position.set(0, 0.012, 0.114);

    const shin = withShadows(new THREE.Mesh(shinGeo, leatherMat));
    const greave = withShadows(new THREE.Mesh(greaveGeo, darkPlateMat));
    greave.position.set(0, -0.15, 0.012);
    const bootUpper = withShadows(new THREE.Mesh(bootUpperGeo, leatherMat));
    bootUpper.position.set(0, -0.27, 0);

    const bootCuff = withShadows(new THREE.Mesh(strapBandGeo, brassMat));
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.set(0, -0.17, 0);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.37, 0);
    ankleJoints.push(ankle);

    const ankleStrap = withShadows(new THREE.Mesh(strapBandGeo, darkStrapMat));
    ankleStrap.rotation.x = Math.PI / 2 - 0.14;
    ankleStrap.scale.setScalar(0.84);
    ankleStrap.position.set(0, 0.03, 0.02);
    const ankleBuckle = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.022, 0.016)), brassMat));
    ankleBuckle.position.set(side * 0.056, 0.025, 0.068);

    const bootHeel = withShadows(new THREE.Mesh(bootHeelGeo, darkStrapMat));
    bootHeel.scale.set(0.92, 1.0, 1.15);
    bootHeel.position.set(0, -0.045, -0.018);
    const bootSpur = withShadows(new THREE.Mesh(bootSpurGeo, steelMat));
    bootSpur.rotation.x = -Math.PI / 2;
    bootSpur.position.set(0, -0.042, -0.088);

    const toePivot = new THREE.Group();
    toePivot.position.set(0, -0.035, 0.068);
    toeJoints.push(toePivot);

    const bootFoot = withShadows(new THREE.Mesh(bootFootGeo, darkStrapMat));
    bootFoot.rotation.x = Math.PI / 2;
    bootFoot.scale.set(0.95, 1.0, 0.62);
    bootFoot.position.set(0, 0.008, 0.018);
    const bootToe = withShadows(new THREE.Mesh(bootToeGeo, darkStrapMat));
    bootToe.scale.set(0.92, 0.56, 1.32);
    bootToe.position.set(0, -0.004, 0.105);

    toePivot.add(bootFoot, bootToe);
    ankle.add(ankleStrap, ankleBuckle, bootHeel, bootSpur, toePivot);
    knee.add(poleyn, poleynWing, poleynBoss, shin, greave, bootUpper, bootCuff, ankle);
    hip.add(knee);
    return hip;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  pelvisGroup.add(leftLeg, rightLeg);

  // =========================================================================
  // 3. Multi-Segment Anatomical Spine (Lumbar -> Chest -> Clavicles) & Armor
  // =========================================================================
  const upperBodyGroup = new THREE.Group();
  upperBodyGroup.position.y = 0.94;
  bodyPivot.add(upperBodyGroup);

  const lumbarGroup = new THREE.Group();
  upperBodyGroup.add(lumbarGroup);

  const chestGroup = new THREE.Group();
  chestGroup.position.y = 0.2;
  lumbarGroup.add(chestGroup);

  const upperTorso = new THREE.Group();
  upperTorso.position.y = -0.2;
  chestGroup.add(upperTorso);

  const torsoProfile = [
    new THREE.Vector2(0.2, 0.0),
    new THREE.Vector2(0.218, 0.14),
    new THREE.Vector2(0.258, 0.34),
    new THREE.Vector2(0.3, 0.5),
    new THREE.Vector2(0.252, 0.58),
    new THREE.Vector2(0.112, 0.62),
  ];
  const torsoBase = withShadows(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(torsoProfile, 18)), gambesonMat));
  torsoBase.scale.set(1.08, 1.0, 0.84);
  upperTorso.add(torsoBase);

  const mailChestProfile = [
    new THREE.Vector2(0.262, 0.32),
    new THREE.Vector2(0.304, 0.49),
    new THREE.Vector2(0.244, 0.57),
    new THREE.Vector2(0.122, 0.61),
  ];
  const mailChest = withShadows(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(mailChestProfile, 18)), chainmailMat));
  mailChest.scale.set(1.09, 1.0, 0.85);
  upperTorso.add(mailChest);

  const cuirassFront = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.278, 0.23, 0.34, 16)), leatherMat));
  cuirassFront.scale.set(1.11, 1.0, 0.88);
  cuirassFront.position.y = 0.24;
  upperTorso.add(cuirassFront);

  // Beveled Steel Gorget with Brass Slavonic Sun-Trim & Front Clasp
  const gorget = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.194, 0.086, 16)), darkPlateMat));
  gorget.position.set(0, 0.576, 0.01);
  const gorgetTrim = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.172, 0.011, 6, 20)), brassMat));
  gorgetTrim.rotation.x = Math.PI / 2;
  gorgetTrim.position.set(0, 0.542, 0.012);
  const gorgetClasp = withShadows(new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), brassMat));
  gorgetClasp.position.set(0, 0.555, 0.175);
  upperTorso.add(gorget, gorgetTrim, gorgetClasp);

  // Sculpted Beveled Pectoral Plates + Curved Rib Lames
  const pecShape = new THREE.Shape();
  pecShape.moveTo(-0.068, -0.072);
  pecShape.lineTo(0.066, -0.056);
  pecShape.quadraticCurveTo(0.082, 0.02, 0.056, 0.075);
  pecShape.lineTo(-0.052, 0.082);
  pecShape.quadraticCurveTo(-0.082, 0.01, -0.068, -0.072);
  const pecPlateGeo = trackGeo(
    new THREE.ExtrudeGeometry(pecShape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 }),
  );
  for (const sx of [-1, 1]) {
    const pec = withShadows(new THREE.Mesh(pecPlateGeo, darkPlateMat));
    pec.position.set(sx * 0.1, 0.422, 0.205);
    pec.rotation.set(-0.18, sx * 0.26, sx * -0.06);
    upperTorso.add(pec);
  }

  const sternumStrip = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.024, 0.36, 8)), darkStrapMat));
  sternumStrip.scale.set(1.2, 1.0, 0.72);
  sternumStrip.position.set(0, 0.28, 0.232);
  const sternumKeel = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.01, 0.25, 6)), brassMat));
  sternumKeel.position.set(0, 0.35, 0.248);
  upperTorso.add(sternumStrip, sternumKeel);

  const ribPlateGeo = trackGeo(
    new THREE.CylinderGeometry(0.248, 0.244, 0.048, 12, 1, false, -0.45, 0.9),
  );
  for (let r = 0; r < 3; r++) {
    for (const sx of [-1, 1]) {
      const rp = withShadows(new THREE.Mesh(ribPlateGeo, darkPlateMat));
      rp.position.set(sx * 0.02, 0.19 + r * 0.072, 0.01 - r * 0.004);
      rp.rotation.set(-0.06, sx * 0.32, sx * -0.08);
      upperTorso.add(rp);
    }
  }
  const fangTalisman = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.015, 0.072, 6)), tuskMat));
  fangTalisman.position.set(0.095, -0.058, 0.236);
  fangTalisman.rotation.x = Math.PI;
  fangTalisman.rotation.z = -0.22;
  upperTorso.add(fangTalisman);

  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.011, 6, 5));
  for (let row = 0; row < 4; row++) {
    for (const sx of [-0.145, -0.065, 0.065, 0.145]) {
      const rv = withShadows(new THREE.Mesh(rivetGeo, brassMat));
      const yPos = 0.14 + row * 0.085;
      const curveZ = 0.228 - Math.abs(sx) * 0.22 + row * 0.008;
      rv.position.set(sx, yPos, curveZ);
      upperTorso.add(rv);
    }
  }

  // Diagonal Sword Baldric with Brass Buckle & D-Ring Harness
  const baldricCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.22, 0.56, 0.15),
      new THREE.Vector3(0.0, 0.3, 0.264),
      new THREE.Vector3(0.24, 0.06, 0.14),
      new THREE.Vector3(0.18, 0.06, -0.22),
      new THREE.Vector3(-0.08, 0.34, -0.25),
      new THREE.Vector3(-0.22, 0.56, -0.1),
    ],
    true,
  );
  const baldricBand = withShadows(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(baldricCurve, 30, 0.032, 7, true)), darkStrapMat));
  // Secondary back cross-harness strap + central brass scabbard anchor ring
  const backCrossCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.21, 0.55, 0.14),
      new THREE.Vector3(0.18, 0.42, -0.22),
      new THREE.Vector3(0.0, 0.3, -0.255),
      new THREE.Vector3(-0.22, 0.1, -0.2),
      new THREE.Vector3(-0.23, 0.09, 0.14),
    ],
    false,
  );
  const backCrossStrap = withShadows(
    new THREE.Mesh(trackGeo(new THREE.TubeGeometry(backCrossCurve, 22, 0.022, 6, false)), darkStrapMat),
  );
  const backHarnessRing = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.038, 0.008, 6, 14)), brassMat));
  backHarnessRing.position.set(-0.01, 0.32, -0.255);
  const chestBuckle = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.078, 0.066, 0.036)), brassMat));
  chestBuckle.position.set(-0.07, 0.39, 0.248);
  chestBuckle.rotation.z = -0.65;
  const chestRing = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.025, 0.006, 5, 12)), brassMat));
  chestRing.position.set(0.12, 0.19, 0.238);
  upperTorso.add(baldricBand, backCrossStrap, backHarnessRing, chestBuckle, chestRing);

  // Crimson-Embroidered Waist Sash + Double Leather Belt + Hunting Dagger Sheath
  const sash = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.248, 0.12, 16)), emberSashMat));
  sash.scale.set(1.08, 1.0, 0.88);
  sash.position.y = 0.01;
  const waistBelt = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.248, 0.252, 0.068, 16)), darkStrapMat));
  waistBelt.scale.set(1.1, 1.0, 0.9);
  waistBelt.position.y = -0.01;
  const buckle = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.098, 0.078, 0.042)), brassMat));
  buckle.position.set(0.0, -0.01, 0.238);
  const beltDaggerSheath = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.24, 6)), darkStrapMat));
  beltDaggerSheath.position.set(-0.14, -0.06, 0.222);
  beltDaggerSheath.rotation.set(0.25, 0, -2.35);
  const beltDaggerHilt = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.092, 6)), brassMat));
  beltDaggerHilt.position.set(-0.22, -0.01, 0.198);
  beltDaggerHilt.rotation.set(0.25, 0, -2.35);
  upperTorso.add(sash, waistBelt, buckle, beltDaggerSheath, beltDaggerHilt);

  const pouchL = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.098, 0.122, 0.068)), leatherMat));
  pouchL.position.set(-0.22, -0.06, 0.16);
  pouchL.rotation.y = -0.5;
  const pouchLClasp = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.022, 0.018)), brassMat));
  pouchLClasp.position.set(0, 0.015, 0.035);
  pouchL.add(pouchLClasp);

  const pouchR = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.102, 0.112, 0.068)), leatherMat));
  pouchR.position.set(0.24, -0.05, 0.12);
  pouchR.rotation.y = 0.6;
  pouchR.add(pouchLClasp.clone());

  const buildVial = (x: number, z: number, mat: THREE.Material) => {
    const vg = new THREE.Group();
    vg.position.set(x, -0.06, z);
    vg.rotation.z = -0.18;
    const body = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.092, 8)), mat));
    const cork = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.026, 6)), leatherMat));
    cork.position.y = 0.056;
    vg.add(body, cork);
    return vg;
  };
  upperTorso.add(pouchL, pouchR, buildVial(0.275, 0.02, swallowVialMat), buildVial(0.26, -0.06, oilVialMat));

  // Waist Ember Lantern
  const lanternBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x202426,
      roughnessMap: textures?.metalScratchRoughness ?? null,
      normalMap: textures?.metalScratchNormal ?? null,
      roughness: 0.46,
      metalness: 0.9,
    }),
  );
  const waistLanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd07e,
      emissive: 0xf28c28,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    }),
  );
  const lanternHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const waistLantern = new THREE.Group();
  waistLantern.position.set(-0.285, -0.04, 0.06);
  const bailLink = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.014, 0.004, 5, 10)), brassMat));
  bailLink.position.y = 0.082;
  bailLink.rotation.y = Math.PI / 2;
  const lanternRing = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.022, 0.005, 5, 10)), brassMat));
  lanternRing.position.y = 0.065;
  const lanternCap = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.052, 0.036, 6)), lanternBodyMat));
  lanternCap.position.y = 0.04;
  const lanternBase = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.034, 0.025, 6)), lanternBodyMat));
  lanternBase.position.y = -0.05;
  const lanternGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.03, 0.07, 6)), waistLanternMat);
  const lanternHalo = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 10, 8), false), lanternHaloMat);
  const cageBarGeo = trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.082, 4));
  for (let c = 0; c < 4; c++) {
    const ang = (c / 4) * Math.PI * 2 + Math.PI / 4;
    const bar = withShadows(new THREE.Mesh(cageBarGeo, lanternBodyMat));
    bar.position.set(Math.cos(ang) * 0.038, -0.005, Math.sin(ang) * 0.038);
    waistLantern.add(bar);
  }
  let heroTorchLight: THREE.PointLight | null = null;
  if (!isSoftwareGl) {
    heroTorchLight = new THREE.PointLight(0xff9c38, 0, 5.5, 1.8);
    heroTorchLight.position.set(-0.08, 0, 0.08);
    waistLantern.add(heroTorchLight);
  }
  waistLantern.add(bailLink, lanternRing, lanternCap, lanternBase, lanternGlass, lanternHalo);
  upperTorso.add(waistLantern);

  // 3D Sculpted Wolf-Head Vedun Medallion + Neck Chain
  const chainNeck = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.155, 0.007, 5, 18, Math.PI * 1.15)), brassMat));
  chainNeck.rotation.x = Math.PI / 2 + 0.55;
  chainNeck.rotation.z = -Math.PI * 0.08;
  chainNeck.position.set(0, 0.51, 0.095);
  upperTorso.add(chainNeck);

  const medallion = withShadows(new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.056, 0)), medallionMat));
  medallion.position.set(0, 0.39, 0.28);
  medallion.scale.set(1.08, 1.22, 0.68);
  const medRunicRing = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.064, 0.006, 6, 16)), brassMat));
  medRunicRing.position.z = -0.012;
  const wolfSnout = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.025, 0.058, 4)), medallionMat));
  wolfSnout.rotation.x = Math.PI / 2;
  wolfSnout.position.set(0, -0.015, 0.032);
  const wolfEarL = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.015, 0.04, 3)), medallionMat));
  wolfEarL.position.set(-0.027, 0.05, 0.0);
  wolfEarL.rotation.z = 0.26;
  const wolfEarR = withShadows(wolfEarL.clone());
  wolfEarR.position.x = 0.027;
  wolfEarR.rotation.z = -0.26;
  const cheekSpikeGeo = trackGeo(new THREE.ConeGeometry(0.011, 0.032, 3));
  for (const sx of [-1, 1]) {
    const spike = withShadows(new THREE.Mesh(cheekSpikeGeo, medallionMat));
    spike.position.set(sx * 0.044, -0.014, 0.008);
    spike.rotation.z = sx * -1.15;
    const fang = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.0045, 0.016, 4)), tuskMat);
    fang.position.set(sx * 0.012, -0.036, 0.04);
    fang.rotation.x = Math.PI;
    medallion.add(spike, fang);
  }
  const medEyeL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0065, 5, 5)), irisAmberMat);
  medEyeL.position.set(-0.016, 0.012, 0.039);
  const medEyeR = medEyeL.clone();
  medEyeR.position.x = 0.016;
  medallion.add(medRunicRing, wolfSnout, wolfEarL, wolfEarR, medEyeL, medEyeR);
  upperTorso.add(medallion);

  // Tailored Draped Wolf-Pelt Shoulder Mantle (layered fur tufts)
  const furCollar = withShadows(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.228, 0.046, 10, 20, Math.PI * 1.55)), furMat),
  );
  furCollar.rotation.x = Math.PI / 2 - 0.08;
  furCollar.rotation.z = Math.PI * 0.725;
  furCollar.scale.set(1.16, 0.92, 0.78);
  furCollar.position.set(0, 0.525, -0.02);
  upperTorso.add(furCollar);

  const furTuftGeo = trackGeo(new THREE.ConeGeometry(0.034, 0.15, 5));
  for (let i = 0; i < 15; i++) {
    const ang = Math.PI * 0.28 + (i / 14) * Math.PI * 1.44;
    const tuft = withShadows(new THREE.Mesh(furTuftGeo, i % 2 === 0 ? furMat : hairMat));
    tuft.position.set(Math.sin(ang) * 0.252, 0.488 - (i % 2) * 0.016, Math.cos(ang) * 0.202 - 0.015);
    tuft.rotation.x = Math.PI - Math.cos(ang) * 0.45;
    tuft.rotation.z = -Math.sin(ang) * 0.54;
    tuft.scale.set(1, i % 2 === 0 ? 1 : 0.72, 1);
    upperTorso.add(tuft);
  }

  // Articulated 5-Lame Shoulder Pauldrons with Riveted Brass Trim & Wolf-Claw Boss
  const lameGeo = trackGeo(new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52));
  for (const side of [-1, 1]) {
    const pGrp = new THREE.Group();
    pGrp.position.set(side * 0.31, 0.525, 0);
    pGrp.rotation.z = side * -0.44;
    for (let l = 0; l < 5; l++) {
      const lame = withShadows(new THREE.Mesh(lameGeo, l % 2 === 0 ? darkPlateMat : leatherMat));
      lame.scale.set(1.06 - l * 0.065, 0.6, 1.08 - l * 0.05);
      lame.position.set(side * l * 0.02, -l * 0.038, 0);
      lame.rotation.z = side * l * -0.14;
      pGrp.add(lame);
    }
    const trim = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.112, 0.01, 5, 14)), brassMat));
    trim.rotation.x = Math.PI / 2;
    trim.position.y = -0.02;
    const bossStud = withShadows(new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.025, 0)), brassMat));
    bossStud.position.set(side * 0.042, 0.075, 0.062);
    pGrp.add(trim, bossStud);
    upperTorso.add(pGrp);
  }

  // =========================================================================
  // 4. Scapula Clavicles + Winged Couters + Vambraces + 3-Phalanx Gauntlets
  // =========================================================================
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.078, 0.066, 0.3, 12));
  const elbowCouterGeo = trackGeo(new THREE.SphereGeometry(0.07, 10, 8));
  const elbowWingGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.018, 0.064, 6));
  const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.067, 0.053, 0.28, 12));
  const gauntletGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.048, 0.102, 10));
  const cuffRingGeo = trackGeo(new THREE.TorusGeometry(0.062, 0.011, 6, 12));
  const fingerProxGeo = trackGeo(new THREE.CylinderGeometry(0.0074, 0.0066, 0.024, 6));
  const fingerMidGeo = trackGeo(new THREE.CylinderGeometry(0.0065, 0.0056, 0.02, 6));
  const fingerDistGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0042, 0.016, 6));
  const thumbProxGeo = trackGeo(new THREE.CylinderGeometry(0.0095, 0.0082, 0.03, 6));
  const thumbDistGeo = trackGeo(new THREE.CylinderGeometry(0.0078, 0.0058, 0.024, 6));

  const clavicleJoints: THREE.Group[] = [];
  const elbowJoints: THREE.Group[] = [];
  const handJoints: THREE.Group[] = [];
  interface ArticulatedHand {
    fingerProx: THREE.Group[];
    fingerMid: THREE.Group[];
    fingerDist: THREE.Group[];
    thumbJoint: THREE.Group;
    thumbDist: THREE.Group;
  }
  const handsMeta: ArticulatedHand[] = [];

  const makeArm = (side: number) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * 0.12, 0.29, 0.01);
    clavicleJoints.push(clavicle);
    chestGroup.add(clavicle);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.21, -0.01, -0.01);
    clavicle.add(shoulder);

    const deltoidCap = withShadows(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.084, 10, 8)), chainmailMat));
    deltoidCap.scale.set(1.02, 0.92, 0.96);
    shoulder.add(deltoidCap);

    const upper = withShadows(new THREE.Mesh(upperArmGeo, chainmailMat));
    upper.position.y = -0.14;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    elbowJoints.push(elbow);

    const couter = withShadows(new THREE.Mesh(elbowCouterGeo, darkPlateMat));
    couter.scale.set(0.95, 0.85, 1.15);
    couter.position.set(side * 0.01, 0.0, -0.032);
    const couterWing = withShadows(new THREE.Mesh(elbowWingGeo, darkPlateMat));
    couterWing.position.set(side * 0.056, 0.0, -0.02);
    couterWing.rotation.set(0.2, side * 0.45, side * 0.35);

    const vambrace = withShadows(new THREE.Mesh(forearmGeo, leatherMat));
    vambrace.position.y = -0.14;
    const armPlate = withShadows(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.055, 0.195, 10, 1, false, -0.7, 1.4)), darkPlateMat),
    );
    armPlate.position.set(side * 0.008, -0.14, 0.008);
    armPlate.rotation.y = side * 0.35;

    const strap1 = withShadows(new THREE.Mesh(cuffRingGeo, darkStrapMat));
    strap1.rotation.x = Math.PI / 2;
    strap1.position.y = -0.08;
    const strap2 = withShadows(new THREE.Mesh(cuffRingGeo, brassMat));
    strap2.rotation.x = Math.PI / 2;
    strap2.scale.setScalar(0.88);
    strap2.position.y = -0.22;

    const wristGuard = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.054, 0.05, 0.046, 10)), leatherMat));
    wristGuard.position.y = -0.255;

    const hand = new THREE.Group();
    hand.position.set(0, -0.29, 0.01);
    handJoints.push(hand);

    const palm = withShadows(new THREE.Mesh(gauntletGeo, darkStrapMat));
    palm.scale.set(0.95, 1.0, 0.68);
    palm.position.y = -0.04;
    const knuckles = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.04, 0.032, 10)), darkPlateMat));
    knuckles.scale.set(1.02, 1.0, 0.72);
    knuckles.position.set(0, -0.062, 0.016);

    // 3-phalanx articulated gauntlet fingers (proximal -> middle -> distal) + 2-joint articulated thumb
    const wrapRingGeo = trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.009, 6));
    const fingerProx: THREE.Group[] = [];
    const fingerMid: THREE.Group[] = [];
    const fingerDist: THREE.Group[] = [];
    for (let f = 0; f < 4; f++) {
      const fOriginX = (-0.027 + f * 0.018) * (side === -1 ? -1 : 1);
      const lenScale = f === 1 ? 1.06 : f === 2 ? 1.0 : f === 3 ? 0.84 : 0.94;
      const proxGrp = new THREE.Group();
      proxGrp.position.set(fOriginX, -0.078, 0.022);
      const proxMesh = withShadows(new THREE.Mesh(fingerProxGeo, darkPlateMat));
      proxMesh.scale.y = lenScale;
      proxMesh.position.y = -0.012 * lenScale;
      const fWrap = withShadows(new THREE.Mesh(wrapRingGeo, leatherMat));
      fWrap.position.y = -0.011 * lenScale;

      const midGrp = new THREE.Group();
      midGrp.position.set(0, -0.023 * lenScale, 0);
      const midMesh = withShadows(new THREE.Mesh(fingerMidGeo, darkPlateMat));
      midMesh.scale.y = lenScale;
      midMesh.position.y = -0.01 * lenScale;

      const distGrp = new THREE.Group();
      distGrp.position.set(0, -0.019 * lenScale, 0);
      const distMesh = withShadows(new THREE.Mesh(fingerDistGeo, darkPlateMat));
      distMesh.scale.y = lenScale;
      distMesh.position.y = -0.008 * lenScale;

      distGrp.add(distMesh);
      midGrp.add(midMesh, distGrp);
      proxGrp.add(proxMesh, fWrap, midGrp);
      hand.add(proxGrp);
      fingerProx.push(proxGrp);
      fingerMid.push(midGrp);
      fingerDist.push(distGrp);
    }

    const thumbJoint = new THREE.Group();
    thumbJoint.position.set(-side * 0.04, -0.026, 0.026);
    const thumbProxMesh = withShadows(new THREE.Mesh(thumbProxGeo, leatherMat));
    thumbProxMesh.position.y = -0.014;
    const thumbDist = new THREE.Group();
    thumbDist.position.y = -0.028;
    const thumbDistMesh = withShadows(new THREE.Mesh(thumbDistGeo, darkPlateMat));
    thumbDistMesh.position.y = -0.011;
    thumbDist.add(thumbDistMesh);
    thumbJoint.add(thumbProxMesh, thumbDist);

    handsMeta.push({ fingerProx, fingerMid, fingerDist, thumbJoint, thumbDist });
    hand.add(palm, knuckles, thumbJoint);
    elbow.add(couter, couterWing, vambrace, armPlate, strap1, strap2, wristGuard, hand);
    shoulder.add(elbow);
    return shoulder;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Drawn Diamond-Cross-Section Rune Witcher Sword (Right Hand) + Blade Oil Film Overlay
  const drawnSwordGroup = new THREE.Group();
  drawnSwordGroup.position.set(0, -0.05, 0.045);
  drawnSwordGroup.rotation.x = Math.PI / 2 - 0.14;

  const drawnGrip = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.25, 10)), darkStrapMat));
  const gripRing1 = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.023, 0.005, 5, 10)), brassMat));
  gripRing1.rotation.x = Math.PI / 2;
  gripRing1.position.y = 0.04;
  const gripRing2 = gripRing1.clone();
  gripRing2.position.y = -0.05;
  const drawnPommel = withShadows(new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.034, 0)), brassMat));
  drawnPommel.position.y = -0.14;
  const pommelRing = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.02, 0.0045, 5, 10)), brassMat));
  pommelRing.position.y = -0.175;
  pommelRing.rotation.y = Math.PI / 2;
  const drawnGuard = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.026, 0.038)), brassMat));
  drawnGuard.position.y = 0.125;
  const guardLanget = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.046, 0.064, 0.046)), brassMat));
  guardLanget.position.y = 0.156;
  const rainGuard = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.038, 0.03, 6)), leatherMat));
  rainGuard.scale.set(1.2, 1.0, 0.65);
  rainGuard.position.y = 0.142;
  const guardWingL = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.018, 0.082, 4)), brassMat));
  guardWingL.rotation.z = 1.25;
  guardWingL.position.set(-0.15, 0.142, 0);
  const guardWingR = withShadows(guardWingL.clone());
  guardWingR.rotation.z = -1.25;
  guardWingR.position.x = 0.15;

  const drawnBlade = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.034, 1.06, 4)), silverMat));
  drawnBlade.scale.set(0.95, 1.0, 0.28);
  drawnBlade.rotation.y = Math.PI / 4;
  drawnBlade.position.y = 0.66;
  const bladeFuller = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.84, 0.018)), darkPlateMat));
  bladeFuller.position.y = 0.6;
  const bladeRuneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8be4ff,
      emissive: 0x52c4eb,
      emissiveIntensity: 1.35,
      roughness: 0.22,
    }),
  );
  const bladeRuneInlay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.006, 0.56, 0.021), false), bladeRuneMat);
  bladeRuneInlay.position.y = 0.52;
  const drawnTip = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.028, 0.17, 4)), silverMat));
  drawnTip.scale.set(0.9, 1.0, 0.28);
  drawnTip.rotation.y = Math.PI / 4;
  drawnTip.position.y = 1.27;

  const bladeOilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38d86c,
      emissive: 0x26ba54,
      emissiveIntensity: 1.95,
      transparent: true,
      opacity: 0.78,
      roughness: 0.14,
      depthWrite: false,
    }),
  );
  const oilBladeOverlay = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.04, 1.08, 4)), bladeOilMat);
  oilBladeOverlay.scale.set(1.18, 1.0, 0.42);
  oilBladeOverlay.rotation.y = Math.PI / 4;
  oilBladeOverlay.position.y = 0.68;
  oilBladeOverlay.visible = false;

  const guardRuby = withShadows(new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), medallionMat));
  guardRuby.position.set(0, 0.14, 0.026);
  drawnSwordGroup.add(
    drawnGrip,
    gripRing1,
    gripRing2,
    drawnPommel,
    pommelRing,
    drawnGuard,
    guardLanget,
    rainGuard,
    guardWingL,
    guardWingR,
    guardRuby,
    drawnBlade,
    bladeFuller,
    bladeRuneInlay,
    drawnTip,
    oilBladeOverlay,
  );
  drawnSwordGroup.visible = false;
  handJoints[1].add(drawnSwordGroup);

  // Svarog Flame Stream (Left Hand)
  const svarogGroup = new THREE.Group();
  svarogGroup.position.set(0, -0.05, 0.04);
  svarogGroup.rotation.x = Math.PI;
  const palmBurstMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const palmBurst = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), palmBurstMat);
  palmBurst.position.y = 0.04;

  const flamePlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.05, 3.1)), svarogFlameMat);
  flamePlane.position.y = 1.55;
  const flamePlane2 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.05, 3.1)), svarogFlameMat);
  flamePlane2.position.y = 1.55;
  flamePlane2.rotation.y = Math.PI / 2;
  const flamePlane3 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.85, 2.75)), svarogFlameMat);
  flamePlane3.position.y = 1.38;
  flamePlane3.rotation.y = Math.PI / 4;
  const flameCore = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.34, 2.35, 8, 1, true)), svarogCoreMat);
  flameCore.position.y = 1.25;
  flameCore.rotation.x = Math.PI;

  const svarogSparkGeo = trackGeo(new THREE.SphereGeometry(0.042, 5, 5));
  const svarogSparkMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  for (let s = 0; s < 12; s++) {
    const sp = new THREE.Mesh(svarogSparkGeo, svarogSparkMat);
    const t = 0.25 + (s / 11) * 2.55;
    sp.position.set(Math.sin(s * 2.1) * (0.1 + t * 0.14), t, Math.cos(s * 1.7) * (0.1 + t * 0.14));
    svarogGroup.add(sp);
  }
  svarogGroup.add(palmBurst, flameCore, flamePlane, flamePlane2, flamePlane3);
  svarogGroup.visible = false;
  handJoints[0].add(svarogGroup);

  // =========================================================================
  // 5. Chiseled Head, Pivotable Eyes, Blinking Lids, Expressive Jaw & Hood
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.6, 0.01);

  const neck = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.086, 0.145, 14)), skinMat));
  neck.position.set(0, 0.04, -0.01);
  for (const sx of [-1, 1]) {
    const tendon = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.016, 0.12, 6)), skinMat));
    tendon.position.set(sx * 0.032, 0.04, 0.036);
    tendon.rotation.z = sx * -0.22;
    tendon.rotation.x = 0.18;
    headGroup.add(tendon);
  }

  const cranium = withShadows(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.128, 28, 22)), skinMat));
  cranium.position.set(0, 0.162, -0.006);
  cranium.scale.set(0.84, 1.05, 0.98);

  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, 0.112, 0.01);

  const jaw = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.096, 0.06, 0.112, 16)), skinMat));
  jaw.scale.set(0.86, 1.04, 1.04);
  jaw.position.set(0, -0.022, 0.022);
  jaw.rotation.x = 0.22;

  const beardJaw = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.098, 0.062, 0.084, 16)), stubbleMat));
  beardJaw.scale.set(0.87, 1.02, 1.05);
  beardJaw.position.set(0, -0.03, 0.025);
  beardJaw.rotation.x = 0.22;

  const chin = withShadows(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 12, 10)), stubbleMat));
  chin.scale.set(0.92, 0.82, 1.04);
  chin.position.set(0, -0.057, 0.079);
  const chinCleft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.007, 0.016, 0.008)), socketMat);
  chinCleft.position.set(0, -0.058, 0.115);

  const cheekGeo = trackGeo(new THREE.SphereGeometry(0.032, 12, 10));
  const cheekL = withShadows(new THREE.Mesh(cheekGeo, skinMat));
  cheekL.scale.set(0.92, 0.72, 0.96);
  cheekL.position.set(-0.052, 0.136, 0.092);
  const cheekR = withShadows(cheekL.clone());
  cheekR.position.x = 0.052;

  // Sculpted TubeGeometry Cupid's bow upper lip, lower lip & expressive mouth corners
  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.023, 0.092, 0.101),
    new THREE.Vector3(-0.008, 0.097, 0.111),
    new THREE.Vector3(0.0, 0.095, 0.112),
    new THREE.Vector3(0.008, 0.097, 0.111),
    new THREE.Vector3(0.023, 0.092, 0.101),
  ]);
  const lipUpper = withShadows(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(upperLipCurve, 12, 0.0052, 6, false)), lipMat));

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, -0.022, 0.092),
    new THREE.Vector3(-0.007, -0.028, 0.1),
    new THREE.Vector3(0.0, -0.029, 0.101),
    new THREE.Vector3(0.007, -0.028, 0.1),
    new THREE.Vector3(0.02, -0.022, 0.092),
  ]);
  const lipLower = withShadows(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(lowerLipCurve, 12, 0.0058, 6, false)), lipMat));

  const commissureGeo = trackGeo(new THREE.SphereGeometry(0.0055, 6, 5));
  const commissureL = new THREE.Mesh(commissureGeo, socketMat);
  commissureL.position.set(-0.022, 0.091, 0.101);
  const commissureR = commissureL.clone();
  commissureR.position.x = 0.022;
  jawGroup.add(jaw, beardJaw, chin, chinCleft, lipLower);

  // Recessed dark mouth cavity + subtle upper teeth strip visible during open-mouth speech/exertion
  const mouthInterior = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 10, 8)), socketMat);
  mouthInterior.scale.set(1.25, 0.65, 0.72);
  mouthInterior.position.set(0, 0.086, 0.095);
  const teethUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.0055, 0.008)), toothMat);
  teethUpper.position.set(0, 0.089, 0.104);

  const philtrum = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0036, 0.0044, 0.015, 6)), skinMat));
  philtrum.position.set(0, 0.106, 0.113);

  const browRidge = withShadows(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 14, 10)), skinMat));
  browRidge.scale.set(1.24, 0.25, 0.8);
  browRidge.position.set(0, 0.184, 0.096);

  const noseBridge = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.017, 0.064, 10)), skinMat));
  noseBridge.position.set(0, 0.148, 0.121);
  noseBridge.rotation.x = -0.35;
  const noseTip = withShadows(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.014, 10, 8)), skinMat));
  noseTip.position.set(0, 0.122, 0.133);
  const noseWingGeo = trackGeo(new THREE.SphereGeometry(0.01, 8, 6));
  const noseWingL = withShadows(new THREE.Mesh(noseWingGeo, skinMat));
  noseWingL.position.set(-0.013, 0.121, 0.124);
  const noseWingR = withShadows(noseWingL.clone());
  noseWingR.position.x = 0.013;
  const nostrilGeo = trackGeo(new THREE.SphereGeometry(0.0052, 6, 5));
  const nostrilL = new THREE.Mesh(nostrilGeo, socketMat);
  nostrilL.position.set(-0.0085, 0.115, 0.126);
  const nostrilR = nostrilL.clone();
  nostrilR.position.x = 0.0085;

  // Signature jagged witcher scar sculpted as curved ridge across left brow & cheek
  const scarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.034, 0.2, 0.111),
    new THREE.Vector3(-0.048, 0.168, 0.118),
    new THREE.Vector3(-0.056, 0.142, 0.116),
    new THREE.Vector3(-0.068, 0.106, 0.106),
  ]);
  const scar = withShadows(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(scarCurve, 12, 0.0042, 6, false)), scarMat));

  const earGeo = trackGeo(new THREE.TorusGeometry(0.022, 0.008, 6, 12, Math.PI * 1.45));
  const earL = withShadows(new THREE.Mesh(earGeo, skinMat));
  earL.position.set(-0.114, 0.15, -0.002);
  earL.rotation.set(0.15, -1.25, 0.45);
  const earR = withShadows(earL.clone());
  earR.position.x = 0.114;
  earR.rotation.set(0.15, 1.25, -0.45);

  headGroup.add(
    neck,
    cranium,
    jawGroup,
    cheekL,
    cheekR,
    mouthInterior,
    teethUpper,
    lipUpper,
    commissureL,
    commissureR,
    philtrum,
    browRidge,
    noseBridge,
    noseTip,
    noseWingL,
    noseWingR,
    nostrilL,
    nostrilR,
    scar,
    earL,
    earR,
  );

  // Pivotable Eye Globes (Sclera + Textured Iris + Slit Pupil + Cornea) & Spherical Eyelid Pivots
  const eyeGlobes: THREE.Group[] = [];
  const slitPupils: THREE.Mesh[] = [];
  const eyelidTopPivots: THREE.Group[] = [];
  const eyelidBotPivots: THREE.Group[] = [];
  const eyebrows: THREE.Mesh[] = [];
  const browCurveGeo = trackGeo(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.022, -0.002, 0),
        new THREE.Vector3(0, 0.003, 0.004),
        new THREE.Vector3(0.022, -0.003, -0.002),
      ]),
      8,
      0.0052,
      6,
      false,
    ),
    false,
  );
  const upperLidShellGeo = trackGeo(
    new THREE.SphereGeometry(0.0168, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
  );
  const lowerLidShellGeo = trackGeo(
    new THREE.SphereGeometry(0.0164, 12, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.36),
  );

  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 10, 8), false), socketMat);
    socket.scale.set(1.12, 0.78, 0.72);
    socket.position.set(side * 0.042, 0.165, 0.102);

    const eyeGlobe = new THREE.Group();
    eyeGlobe.position.set(side * 0.042, 0.165, 0.106);

    const sclera = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0148, 12, 10), false), scleraMat);
    const iris = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0095, 12, 10), false), irisAmberMat);
    iris.position.set(0, 0, 0.0074);

    const slitPupil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.0135, 6), false), pupilMat);
    slitPupil.scale.set(1.0, 1.0, 0.35);
    slitPupil.position.set(0, 0, 0.0162);
    slitPupils.push(slitPupil);

    const cornea = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0156, 12, 10), false), corneaMat);
    const catchlight = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0022, 6, 5), false), catchlightMat);
    catchlight.position.set(0.0038, 0.0038, 0.0168);

    eyeGlobe.add(sclera, iris, slitPupil, cornea, catchlight);
    eyeGlobes.push(eyeGlobe);

    // Anatomical spherical-cap eyelid pivots seated at exact eyeball center
    const eyelidTopPivot = new THREE.Group();
    eyelidTopPivot.position.set(side * 0.042, 0.165, 0.106);
    const upperCap = withShadows(new THREE.Mesh(upperLidShellGeo, skinMat));
    upperCap.scale.set(1.12, 1.0, 1.04);
    upperCap.rotation.z = side * -0.06;
    eyelidTopPivot.add(upperCap);
    eyelidTopPivots.push(eyelidTopPivot);

    const eyelidBotPivot = new THREE.Group();
    eyelidBotPivot.position.set(side * 0.042, 0.165, 0.106);
    const lowerCap = withShadows(new THREE.Mesh(lowerLidShellGeo, skinMat));
    lowerCap.scale.set(1.1, 1.0, 1.02);
    eyelidBotPivot.add(lowerCap);
    eyelidBotPivots.push(eyelidBotPivot);

    const eyebrow = withShadows(new THREE.Mesh(browCurveGeo, hairMat));
    eyebrow.position.set(side * 0.043, 0.187, 0.12);
    eyebrow.rotation.z = side * -0.14;
    eyebrows.push(eyebrow);

    headGroup.add(socket, eyeGlobe, eyelidTopPivot, eyelidBotPivot, eyebrow);
  }

  // Layered Sleek Silver-Ash Witcher Hair + Temple Locks + Windswept Sideburns + Articulated Ponytail
  const hairCap = withShadows(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.135, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62)), hairMat));
  hairCap.position.set(0, 0.172, -0.012);
  hairCap.scale.set(0.91, 1.02, 1.02);
  hairCap.rotation.x = -0.24;
  headGroup.add(hairCap);

  const strandGeo = trackGeo(new THREE.ConeGeometry(0.028, 0.21, 6));
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (-1.0 + (i / 10) * 2.0);
    const strand = withShadows(new THREE.Mesh(strandGeo, hairMat));
    strand.position.set(Math.sin(a) * 0.098, 0.085, Math.cos(a) * 0.102 - 0.012);
    strand.rotation.x = Math.PI - 0.12;
    strand.rotation.z = -Math.sin(a) * 0.18;
    headGroup.add(strand);
  }
  for (const side of [-1, 1]) {
    const bang = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.165, 6)), hairMat));
    bang.position.set(side * 0.094, 0.115, 0.052);
    bang.rotation.x = Math.PI - 0.1;
    bang.rotation.z = side * 0.16;
    const templeLock = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.015, 0.125, 5)), hairMat));
    templeLock.position.set(side * 0.086, 0.142, 0.078);
    templeLock.rotation.x = Math.PI - 0.06;
    templeLock.rotation.z = side * 0.22;
    headGroup.add(bang, templeLock);
  }

  // Dark Travelling Witcher Hood / Cowl Pulled Slightly Back for Clear Front & 3/4 Facial Readability
  const hoodGroup = new THREE.Group();
  const hoodCrown = withShadows(
    new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.166, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      cloakMat,
    ),
  );
  hoodCrown.position.set(0, 0.172, -0.032);
  hoodCrown.scale.set(0.98, 1.07, 1.12);
  hoodCrown.rotation.x = -0.38;

  const hoodPeak = withShadows(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.15, 0.168, 0.124, 16, 1, true, -Math.PI * 0.62, Math.PI * 1.24)),
      cloakMat,
    ),
  );
  hoodPeak.position.set(0, 0.205, 0.044);
  hoodPeak.rotation.x = 0.44;

  const cowlShadowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x080b0a,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const browShadowVeil = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.118, 0.126, 0.058, 14, 1, true, -Math.PI * 0.46, Math.PI * 0.92)),
    cowlShadowMat,
  );
  browShadowVeil.position.set(0, 0.184, 0.038);
  browShadowVeil.rotation.x = 0.14;

  const hoodLeatherTrim = withShadows(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.158, 0.014, 6, 20, Math.PI * 1.26)), darkStrapMat),
  );
  hoodLeatherTrim.position.set(0, 0.164, 0.052);
  hoodLeatherTrim.rotation.set(0.28, 0, -Math.PI * 0.13);
  const hoodEmbroidery = withShadows(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.151, 0.0085, 5, 20, Math.PI * 1.18)), embroideryTrimMat),
  );
  hoodEmbroidery.position.set(0, 0.165, 0.062);
  hoodEmbroidery.rotation.set(0.3, 0, -Math.PI * 0.09);
  const cowlCollarFold = withShadows(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.132, 0.024, 8, 18, Math.PI * 1.38)), cloakMat),
  );
  cowlCollarFold.rotation.x = Math.PI / 2 + 0.14;
  cowlCollarFold.rotation.z = Math.PI * 0.81;
  cowlCollarFold.position.set(0, 0.015, -0.01);
  for (const gx of [-0.115, 0.115]) {
    const grommet = withShadows(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.012, 0.004, 5, 8)), brassMat));
    grommet.position.set(gx, 0.166, 0.092);
    grommet.rotation.y = gx < 0 ? -0.45 : 0.45;
    const cowlPin = withShadows(new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.011, 0)), brassMat));
    cowlPin.position.set(gx * 0.92, 0.03, 0.115);
    hoodGroup.add(grommet, cowlPin);
  }
  for (const side of [-1, 1]) {
    const cheekFold = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.058, 0.25, 8)), cloakMat));
    cheekFold.position.set(side * 0.126, 0.082, 0.01);
    cheekFold.rotation.x = Math.PI + 0.16;
    cheekFold.rotation.z = side * 0.15;
    hoodGroup.add(cheekFold);
  }
  const hoodTail = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.085, 0.27, 8)), cloakMat));
  hoodTail.position.set(0, 0.165, -0.18);
  hoodTail.rotation.x = -Math.PI * 0.62;
  hoodGroup.add(hoodCrown, hoodPeak, browShadowVeil, hoodLeatherTrim, hoodEmbroidery, cowlCollarFold, hoodTail);
  headGroup.add(hoodGroup);

  const ponytailGroup = new THREE.Group();
  ponytailGroup.position.set(0, 0.135, -0.128);
  const hairTie = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.026, 0.024, 8)), darkStrapMat));
  hairTie.rotation.x = Math.PI / 2 - 0.35;
  const upperBraidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, -0.08, -0.055),
    new THREE.Vector3(0, -0.18, -0.08),
  ]);
  const upperBraidTube = withShadows(
    new THREE.Mesh(trackGeo(new THREE.TubeGeometry(upperBraidCurve, 8, 0.024, 7, false)), hairMat),
  );

  const ponytailTipGroup = new THREE.Group();
  ponytailTipGroup.position.set(0, -0.18, -0.08);
  const hairTie2 = withShadows(hairTie.clone());
  const lowerBraidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, -0.06, -0.008),
    new THREE.Vector3(0, -0.12, 0.002),
  ]);
  const lowerBraidTube = withShadows(
    new THREE.Mesh(trackGeo(new THREE.TubeGeometry(lowerBraidCurve, 7, 0.019, 7, false)), hairMat),
  );
  const braidTip = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.021, 0.12, 6)), hairMat));
  braidTip.position.set(0, -0.16, 0.006);
  braidTip.rotation.x = Math.PI;
  ponytailTipGroup.add(hairTie2, lowerBraidTube, braidTip);

  ponytailGroup.add(hairTie, upperBraidTube, ponytailTipGroup);
  headGroup.add(ponytailGroup);

  upperTorso.add(headGroup);

  // =========================================================================
  // 6. High-Resolution Dynamic Cloak (10x14 Cloth + Brass Cloak Chain)
  // =========================================================================
  const cloakGeo = trackGeo(new THREE.PlaneGeometry(0.74, 1.22, 10, 14));
  const cPos = cloakGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const py = cPos.getY(i);
    const px = cPos.getX(i);
    const t = Math.max(0, 0.61 - py);
    const u = t / 1.22;
    cPos.setX(i, px * (0.6 + u * 0.58));
    cPos.setZ(i, -0.04 - u * 0.22 + Math.abs(px) * 0.12);
    if (u > 0.85) {
      cPos.setY(i, py - Math.abs(Math.sin(px * 13.0)) * 0.085 * ((u - 0.85) / 0.15));
    }
  }
  cloakGeo.computeVertexNormals();
  const cloakRestPositions = new Float32Array(cPos.array);
  const cloakSim = new CloakVerletSim(cloakRestPositions, {
    cols: 11,
    rows: 15,
    gravity: 9.2,
    damping: 0.905,
    constraintIterations: 3,
  });

  const cloak = withShadows(new THREE.Mesh(cloakGeo, cloakMat));
  cloak.position.set(0, 0.0, -0.18);
  upperTorso.add(cloak);

  // Shoulder Cloak Brooches + Connecting Brass Mantle Chain
  for (const side of [-1, 1]) {
    const clasp = withShadows(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 10)), brassMat));
    clasp.rotation.x = Math.PI / 2 - 0.25;
    clasp.position.set(side * 0.175, 0.525, 0.142);
    upperTorso.add(clasp);
  }
  const cloakChainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, 0.52, 0.155),
    new THREE.Vector3(-0.08, 0.465, 0.225),
    new THREE.Vector3(0.0, 0.45, 0.24),
    new THREE.Vector3(0.08, 0.465, 0.225),
    new THREE.Vector3(0.17, 0.52, 0.155),
  ]);
  const cloakChain = withShadows(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cloakChainCurve, 14, 0.0055, 5, false)), brassMat));
  upperTorso.add(cloakChain);

  // =========================================================================
  // 7. Crossed Steel & Silver Witcher Scabbards on Back
  // =========================================================================
  const scabbardGeo = trackGeo(new THREE.BoxGeometry(0.058, 1.1, 0.032));
  const hiltGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.024, 0.26, 10));
  const guardGeo = trackGeo(new THREE.BoxGeometry(0.25, 0.03, 0.042));
  const pommelGeo = trackGeo(new THREE.OctahedronGeometry(0.034, 0));
  const scabbardBandGeo = trackGeo(new THREE.BoxGeometry(0.066, 0.038, 0.04));

  const buildBladeOnBack = (angleZ: number, offsetX: number, bladeMat: THREE.Material) => {
    const grp = new THREE.Group();
    grp.position.set(offsetX, 0.28, -0.285);
    grp.rotation.z = angleZ;
    grp.rotation.y = 0.08;
    const scabbard = withShadows(new THREE.Mesh(scabbardGeo, leatherMat));
    const throat = withShadows(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.072, 0.044)), brassMat));
    throat.position.y = 0.5;
    const midBand = withShadows(new THREE.Mesh(scabbardBandGeo, brassMat));
    midBand.position.y = 0.14;
    const chape = withShadows(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.115, 4)), brassMat));
    chape.position.y = -0.57;
    chape.rotation.x = Math.PI;
    const hiltGroup = new THREE.Group();
    const hilt = withShadows(new THREE.Mesh(hiltGeo, darkStrapMat));
    hilt.position.y = 0.66;
    const guard = withShadows(new THREE.Mesh(guardGeo, bladeMat));
    guard.position.y = 0.54;
    const pommel = withShadows(new THREE.Mesh(pommelGeo, bladeMat));
    pommel.position.y = 0.81;
    hiltGroup.add(hilt, guard, pommel);
    grp.add(scabbard, throat, midBand, chape, hiltGroup);
    return { grp, hiltGroup };
  };
  const steelBack = buildBladeOnBack(0.42, -0.05, steelMat);
  const silverBack = buildBladeOnBack(-0.34, 0.07, silverMat);
  upperTorso.add(steelBack.grp, silverBack.grp);

  // =========================================================================
  // 8. State & Zero-GC Biomechanical Full-Body + Facial Animation Loop
  // =========================================================================
  let smoothLean = 0;
  let smoothBank = 0;
  let smoothHeadYaw = 0;
  let smoothKneeSquat = 0;
  let smoothChestTwist = 0;
  let smoothLumbarTwist = 0;
  let smoothEyeYaw = 0;
  let smoothJawOpen = 0;
  let smoothSwim = 0;
  let smoothFlight = 0;
  let smoothSlopeDip = 0;
  let smoothSwordGrip = 0.34;
  let smoothLeftSignBlend = 0;
  let prevActorYaw = Math.PI;
  let smoothTurnRate = 0;
  let prevRootX = 0;
  let prevRootZ = 4.5;
  let rootInit = false;
  let animClock = 0;
  let currentStance: HeroStance = 'idle';
  let currentBlade: BladeKind = 'silver';
  let bladeDrawn = false;
  let currentOil: OilKind = 'none';
  let cloakFrameCounter = 0;
  let lastMedallionMode = -1;

  const _motionOut: FullBodyMotionOutput = {
    lumbarPitch: 0,
    lumbarYaw: 0,
    lumbarRoll: 0,
    chestPitch: 0,
    chestYaw: 0,
    clavicleRaiseL: 0,
    clavicleRaiseR: 0,
    clavicleProtractL: 0,
    clavicleProtractR: 0,
    toeBendL: 0,
    toeBendR: 0,
    flightFactor: 0,
    flightWingSpread: 0,
    flightPitch: 0,
    swimFactor: 0,
    swimStroke: 0,
    swimKick: 0,
    fencingFactor: 0,
    wristTwistR: 0,
    rangedAimFactor: 0,
    rangedTriggerCurl: 0,
  };
  const _bioOut: GaitBiomechanics = {
    runBlend: 0,
    turnBank: 0,
    strideBounce: 0,
    pelvisTwist: 0,
    chestTwist: 0,
    anklePush: 0,
  };
  const _faceOut: FacialExpressionOutput = {
    topLidDrop: 0,
    botLidLift: 0,
    eyeSquint: 0,
    browFurrow: 0,
    browRaise: 0,
    jawOpen: 0,
    lipSpread: 0,
    lipCornerPull: 0,
    lipPucker: 0,
    irisDilation: 0,
  };
  const _bioIn: Parameters<typeof computeGaitBiomechanics>[0] = {
    speed: 0,
    walkSpeed: 5.8,
    isMoving: false,
    isDashing: false,
    isGrounded: true,
    gaitPhase: 0,
    turnRateRadPerSec: 0,
    breath: 0,
  };
  const _motionIn: FullBodyMotionInput = {
    elapsed: 0,
    runBlend: 0,
    gaitPhase: 0,
    isMoving: false,
    isDashing: false,
    isGrounded: true,
    vy: 0,
    waterDepth: 0,
    breath: 0,
    turnBank: 0,
    attackPhase: 'idle',
    attackHeavy: false,
    comboIndex: 0,
    castingSign: null,
    activeAbility: null,
    currentStance: 'idle',
    hurtFlash: false,
  };
  const _faceIn: FacialExpressionInput = {
    elapsed: 0,
    seedOffset: 0.7,
    isTalking: false,
    attackPhase: 'idle',
    attackHeavy: false,
    castingSign: null,
    activeAbility: null,
    hurtFlash: false,
    senseActive: false,
    isDashing: false,
    isGrounded: true,
    waterDepth: 0,
  };
  const _cloakIn: CloakStepInput = {
    dt: 0.016,
    elapsed: 0,
    moveSpeed: 0,
    walkSpeed: 5.8,
    runBlend: 0,
    isDashing: false,
    isGrounded: true,
    vy: 0,
    waterDepth: 0,
    turnRate: 0,
    leanAngle: 0,
    windScale: 1.0,
    swingImpulse: 0,
    gustPhase: 0,
  };

  const applyOilAppearance = (oil: OilKind) => {
    currentOil = oil;
    if (oil === 'necrophage') {
      oilBladeOverlay.visible = true;
      bladeOilMat.color.setHex(0x44e67a);
      bladeOilMat.emissive.setHex(0x28ba56);
    } else if (oil === 'relict') {
      oilBladeOverlay.visible = true;
      bladeOilMat.color.setHex(0xf7c24e);
      bladeOilMat.emissive.setHex(0xd4851c);
    } else {
      oilBladeOverlay.visible = false;
    }
  };

  const syncBackScabbardHilts = () => {
    const isDrawn = drawnSwordGroup.visible;
    steelBack.hiltGroup.visible = !(isDrawn && currentBlade === 'steel');
    silverBack.hiltGroup.visible = !(isDrawn && currentBlade === 'silver');
  };

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    cloak,
    medallion,
    setStance(stance) {
      currentStance = stance;
      drawnSwordGroup.visible =
        bladeDrawn || stance === 'silver_ready' || stance === 'svarog' || stance === 'steel_ready';
      svarogGroup.visible = stance === 'svarog';
      syncBackScabbardHilts();
    },
    setBlade(blade, tier, drawn, activeOil) {
      currentBlade = blade;
      bladeDrawn = drawn;
      drawnSwordGroup.visible = drawn || currentStance !== 'idle';
      const activeMat = blade === 'silver' ? silverMat : steelMat;
      drawnBlade.material = activeMat;
      drawnTip.material = activeMat;
      silverMat.emissiveIntensity = 0.72 + (tier - 1) * 0.42;
      if (blade === 'silver') {
        bladeRuneMat.color.setHex(0x8be4ff);
        bladeRuneMat.emissive.setHex(0x52c4eb);
        bladeRuneMat.emissiveIntensity = 1.25 + (tier - 1) * 0.35;
      } else {
        bladeRuneMat.color.setHex(0xf2a858);
        bladeRuneMat.emissive.setHex(0xd46a1c);
        bladeRuneMat.emissiveIntensity = 0.8 + (tier - 1) * 0.3;
      }
      if (activeOil !== undefined) {
        applyOilAppearance(activeOil);
      }
      syncBackScabbardHilts();
    },
    update({
      x,
      y,
      z,
      yaw,
      gaitPhase,
      isMoving,
      isDashing,
      moveSpeed = isDashing ? 11.5 : isMoving ? 5.6 : 0,
      walkSpeed = 5.8,
      isGrounded = true,
      vy = 0,
      waterDepth = 0,
      slopeDip = 0,
      squashY = 1,
      attackPhase = 'idle',
      comboIndex = 0,
      attackHeavy = false,
      castingSign = null,
      activeAbility = null,
      abilityProgress = 0,
      hurtFlash = false,
      senseActive = false,
      lookYaw = 0,
      nearCampfire = false,
      isTalking = false,
      activeOil,
      tod = 'dawn',
      dt,
    }) {
      root.position.set(x, y, z);
      const safeDt = Math.max(0.005, dt);
      const dxRoot = x - prevRootX;
      const dzRoot = z - prevRootZ;
      const jumpDistSq = rootInit ? dxRoot * dxRoot + dzRoot * dzRoot : 9999;
      prevRootX = x;
      prevRootZ = z;
      rootInit = true;
      const yawAlpha = jumpDistSq > 6.25 ? 1 : Math.min(1, 1 - Math.exp(-22 * safeDt));
      slerpActorYaw(root.quaternion, yaw, yawAlpha);
      animClock += Math.max(0.001, dt);

      if (activeOil !== undefined && activeOil !== currentOil) {
        applyOilAppearance(activeOil);
      }
      if (oilBladeOverlay.visible) {
        bladeOilMat.emissiveIntensity = 1.35 + Math.sin(animClock * 5.2) * 0.35;
      }

      const invSquash = 1 / Math.sqrt(Math.max(0.68, squashY));
      bodyPivot.scale.set(invSquash, squashY, invSquash);
      shadowDisc.scale.setScalar(isGrounded ? 1.0 : 0.7);

      const t = animClock * 2.0;
      const breath = Math.sin(t * 1.18);
      const weightShift = isMoving || !isGrounded ? 0 : Math.sin(t * 0.44);

      const instantTurnRate = wrapAngleRad(yaw - prevActorYaw) / safeDt;
      prevActorYaw = yaw;
      smoothTurnRate = expDamp(smoothTurnRate, instantTurnRate, 10, dt);

      _bioIn.speed = moveSpeed;
      _bioIn.walkSpeed = walkSpeed;
      _bioIn.isMoving = isMoving;
      _bioIn.isDashing = isDashing;
      _bioIn.isGrounded = isGrounded;
      _bioIn.gaitPhase = gaitPhase;
      _bioIn.turnRateRadPerSec = smoothTurnRate;
      _bioIn.breath = breath;
      const bio = computeGaitBiomechanics(_bioIn, _bioOut);

      _motionIn.elapsed = animClock;
      _motionIn.runBlend = bio.runBlend;
      _motionIn.gaitPhase = gaitPhase;
      _motionIn.isMoving = isMoving;
      _motionIn.isDashing = isDashing;
      _motionIn.isGrounded = isGrounded;
      _motionIn.vy = vy;
      _motionIn.waterDepth = waterDepth;
      _motionIn.breath = breath;
      _motionIn.turnBank = bio.turnBank;
      _motionIn.attackPhase = attackPhase;
      _motionIn.attackHeavy = attackHeavy;
      _motionIn.comboIndex = comboIndex;
      _motionIn.castingSign = castingSign;
      _motionIn.activeAbility = activeAbility;
      _motionIn.currentStance = currentStance;
      _motionIn.hurtFlash = hurtFlash;
      const fullBio = computeFullBodyMotion(_motionIn, _motionOut);

      smoothSwim = expDamp(smoothSwim, fullBio.swimFactor, 8, dt);
      smoothFlight = expDamp(smoothFlight, fullBio.flightFactor, 12, dt);
      smoothSlopeDip = expDamp(smoothSlopeDip, isGrounded ? slopeDip : 0, 14, dt);

      const stride = !isGrounded ? 0.55 : isMoving ? Math.sin(gaitPhase) : 0;
      bodyPivot.position.y =
        bio.strideBounce - smoothSlopeDip - smoothSwim * 0.08 + smoothSwim * Math.abs(fullBio.swimStroke) * 0.04;
      bodyPivot.position.x = weightShift * 0.022;

      pelvisGroup.rotation.y = bio.pelvisTwist;
      pelvisGroup.rotation.z = weightShift * 0.032 - bio.turnBank * 0.35;

      upperTorso.scale.set(1 + breath * 0.015, 1 + breath * 0.012, 1 + breath * 0.022);
      furCollar.position.y = 0.525 + (breath * 0.5 + 0.5) * 0.009;

      const heatLean = nearCampfire && !isMoving && isGrounded && !bladeDrawn ? 0.09 : 0;
      const targetLean = isDashing
        ? 0.42
        : !isGrounded
          ? 0.1 + fullBio.flightPitch
          : isMoving
            ? 0.08 + bio.runBlend * 0.14 + smoothSwim * 0.16
            : currentStance !== 'idle'
              ? 0.16
              : 0.02 + breath * 0.012 + heatLean;
      smoothLean = expDamp(smoothLean, targetLean, 12, dt);
      smoothBank = expDamp(smoothBank, bio.turnBank, 11, dt);
      upperBodyGroup.rotation.x = smoothLean;
      upperBodyGroup.rotation.z = smoothBank;

      // Lumbar -> Thoracic spine articulation + Clavicles
      smoothLumbarTwist = expDamp(smoothLumbarTwist, fullBio.lumbarYaw, 14, dt);
      lumbarGroup.rotation.x = fullBio.lumbarPitch * 0.4;
      lumbarGroup.rotation.y = smoothLumbarTwist;
      lumbarGroup.rotation.z = fullBio.lumbarRoll * 0.5;

      chestGroup.rotation.x = fullBio.chestPitch;
      clavicleJoints[0].rotation.z = -fullBio.clavicleRaiseL;
      clavicleJoints[0].rotation.y = fullBio.clavicleProtractL;
      clavicleJoints[1].rotation.z = fullBio.clavicleRaiseR;
      clavicleJoints[1].rotation.y = -fullBio.clavicleProtractR;

      // Head Look-At + Counter-Balance Pitch + Saccadic Cat-Eye Tracking + Spherical Eyelids + Sculpted Lips
      const clampedHeadTarget = Math.max(-0.62, Math.min(0.62, lookYaw));
      smoothHeadYaw = expDamp(smoothHeadYaw, clampedHeadTarget, 8.5, dt);
      const swimBreatheTilt = smoothSwim > 0.25 && isMoving ? Math.sin(animClock * 4.4) * 0.14 * smoothSwim : 0;
      headGroup.rotation.y = smoothHeadYaw + swimBreatheTilt;
      headGroup.rotation.x = !isGrounded ? -0.14 - fullBio.flightPitch * 0.4 : heatLean * 0.4 + breath * 0.025 - smoothLean * 0.45 - smoothSwim * 0.12;
      headGroup.rotation.z = -smoothBank * 0.45 + swimBreatheTilt * 0.55;

      _faceIn.elapsed = animClock;
      _faceIn.seedOffset = 0.7;
      _faceIn.isTalking = isTalking;
      _faceIn.attackPhase = attackPhase;
      _faceIn.attackHeavy = attackHeavy;
      _faceIn.castingSign = castingSign;
      _faceIn.activeAbility = activeAbility;
      _faceIn.hurtFlash = hurtFlash;
      _faceIn.senseActive = senseActive;
      _faceIn.isDashing = isDashing;
      _faceIn.isGrounded = isGrounded;
      _faceIn.waterDepth = waterDepth;
      const face = evaluateFacialExpression(_faceIn, _faceOut);

      const saccade = isMoving || attackPhase !== 'idle' ? 0 : Math.sin(animClock * 1.45) * 0.055;
      const targetEyeYaw = Math.max(-0.34, Math.min(0.34, lookYaw * 0.42 + saccade));
      smoothEyeYaw = expDamp(smoothEyeYaw, targetEyeYaw, 15, dt);

      const pupilScaleX = 1.0 + (face.irisDilation ?? 0) * 1.45;
      for (let ei = 0; ei < 2; ei++) {
        const s = ei === 0 ? -1 : 1;
        eyeGlobes[ei].rotation.y = smoothEyeYaw;
        eyeGlobes[ei].rotation.x = !isGrounded ? -0.08 : 0;
        slitPupils[ei].scale.x = pupilScaleX;
        // Spherical rotation around eyeball center wraps eyelid naturally over cornea
        eyelidTopPivots[ei].rotation.x = -0.32 + face.topLidDrop * 1.05;
        eyelidBotPivots[ei].rotation.x = 0.24 - face.botLidLift * 0.55;
        eyebrows[ei].rotation.z = s * (-0.08 - face.browFurrow * 0.22 + face.browRaise * 0.14);
        eyebrows[ei].position.y = 0.187 - face.browFurrow * 0.004 + face.browRaise * 0.006;
      }

      const targetJaw =
        isTalking
          ? face.jawOpen * 0.24
          : face.jawOpen * 0.22 + Math.max(0, breath * 0.02);
      smoothJawOpen = expDamp(smoothJawOpen, targetJaw, 18, dt);
      jawGroup.rotation.x = smoothJawOpen;
      lipUpper.position.y = face.lipSpread * 0.0025;
      lipUpper.scale.x = 1 + face.lipSpread * 0.1 - face.lipPucker * 0.12;
      lipLower.scale.x = 1 + face.lipSpread * 0.12 - face.lipPucker * 0.1;
      commissureL.position.set(-0.022 - face.lipSpread * 0.002, 0.091 + face.lipCornerPull * 0.004, 0.101 - face.lipCornerPull * 0.002);
      commissureR.position.set(0.022 + face.lipSpread * 0.002, 0.091 + face.lipCornerPull * 0.004, 0.101 - face.lipCornerPull * 0.002);

      ponytailGroup.rotation.x =
        (isMoving ? 0.22 + bio.runBlend * 0.18 + Math.abs(stride) * 0.16 : 0.06) +
        smoothFlight * 0.42 +
        Math.sin(t * 1.9) * 0.06;
      ponytailGroup.rotation.z =
        (isMoving ? Math.sin(gaitPhase) * 0.08 : Math.sin(t * 1.2) * 0.04) - smoothHeadYaw * 0.15 - smoothBank * 0.5;
      ponytailTipGroup.rotation.x =
        (isMoving ? 0.14 + bio.runBlend * 0.22 + Math.cos(gaitPhase * 2) * 0.1 : 0.04) +
        smoothFlight * 0.34 +
        Math.sin(t * 2.4 - 0.65) * 0.08;
      ponytailTipGroup.rotation.z =
        (isMoving ? Math.cos(gaitPhase) * 0.1 : Math.sin(t * 1.5 - 0.8) * 0.05) - smoothBank * 0.45;
      steelBack.grp.rotation.x = isMoving ? bio.runBlend * 0.06 + Math.abs(stride) * 0.03 : 0;
      silverBack.grp.rotation.x = isMoving ? bio.runBlend * 0.06 + Math.abs(stride) * 0.03 : 0;

      waistLantern.rotation.z = (isMoving ? Math.sin(gaitPhase) * 0.18 : Math.sin(t * 1.3) * 0.07) + 0.09 - smoothBank * 0.4;
      waistLantern.rotation.x = isMoving ? 0.16 : 0.03;
      const lanternPulse = 1 + Math.sin(t * 5.8) * 0.14 + Math.cos(t * 9.3) * 0.08;
      const lanternBase = tod === 'night' ? 2.5 : tod === 'dusk' ? 1.85 : 1.05;
      waistLanternMat.emissiveIntensity = lanternBase * lanternPulse;
      lanternHaloMat.opacity = (tod === 'night' ? 0.34 : tod === 'dusk' ? 0.26 : 0.16) * lanternPulse;
      lanternHalo.scale.setScalar(0.95 + lanternPulse * 0.08);
      if (heroTorchLight) {
        heroTorchLight.intensity = (tod === 'night' ? 1.55 : tod === 'dusk' ? 1.05 : 0.45) * lanternPulse;
      }
      if (drawnSwordGroup.visible) {
        const runePulse = 1.0 + Math.sin(t * 2.8) * 0.22 + (senseActive ? 0.65 : 0);
        bladeRuneMat.emissiveIntensity = (currentBlade === 'silver' ? 1.35 : 0.85) * runePulse;
        drawnSwordGroup.rotation.z = attackPhase === 'idle' ? Math.sin(t * 1.1) * 0.025 : 0;
      }

      // Full 4-Joint Leg Kinematics (Hip -> Knee -> Ankle -> Forefoot/Toe Roll + Swim/Flight)
      const crouchFactor = Math.max(0, (1 - squashY) * 3.2);
      smoothKneeSquat = expDamp(smoothKneeSquat, crouchFactor, 18, dt);
      const airTuck = smoothFlight * (vy > 0 ? 0.52 : 0.34);
      const swimKick = fullBio.swimKick * 0.42;
      const hipArc = (0.44 + Math.min(0.24, bio.runBlend * 0.22)) * (1 - smoothSwim * 0.25);

      leftLeg.rotation.x = stride * hipArc - smoothKneeSquat * 0.42 - airTuck * 0.58 - smoothSwim * 0.28 + swimKick;
      rightLeg.rotation.x = -stride * hipArc - smoothKneeSquat * 0.42 + airTuck * 0.22 - smoothSwim * 0.28 - swimKick;
      kneeJoints[0].rotation.x =
        Math.max(0, -stride * (0.58 + bio.runBlend * 0.25)) + smoothKneeSquat * 0.85 + airTuck * 0.92 + smoothSwim * 0.45;
      kneeJoints[1].rotation.x =
        Math.max(0, stride * (0.58 + bio.runBlend * 0.25)) + smoothKneeSquat * 0.85 + airTuck * 0.48 + smoothSwim * 0.45;
      ankleJoints[0].rotation.x = !isGrounded ? 0.28 : isMoving ? -bio.anklePush - Math.max(0, -stride) * 0.14 : -smoothKneeSquat * 0.22;
      ankleJoints[1].rotation.x = !isGrounded ? 0.15 : isMoving ? bio.anklePush - Math.max(0, stride) * 0.14 : -smoothKneeSquat * 0.22;
      toeJoints[0].rotation.x = fullBio.toeBendL;
      toeJoints[1].rotation.x = fullBio.toeBendR;

      svarogGroup.visible = currentStance === 'svarog' || castingSign === 'svarog';

      let targetChestTwist = fullBio.chestYaw;
      let swordGripSqueeze = bladeDrawn || currentStance !== 'idle' ? 0.96 : 0.34;
      let leftHandMode: 'calm' | 'svarog' | 'sign' | 'campfire' | 'swim' | 'glide' = 'calm';

      if (activeAbility === 'whirlwind') {
        bodyPivot.rotation.y = abilityProgress * Math.PI * 4.0;
        rightArm.rotation.x = -0.35;
        rightArm.rotation.z = 1.48;
        elbowJoints[1].rotation.x = -0.15;
        handJoints[1].rotation.y = 0.25;
        leftArm.rotation.x = -0.4;
        leftArm.rotation.z = -1.15;
        elbowJoints[0].rotation.x = -0.35;
        swordGripSqueeze = 1.15;
      } else if (activeAbility === 'lunge') {
        targetChestTwist = -0.22;
        rightArm.rotation.x = -1.52;
        rightArm.rotation.z = 0.08;
        elbowJoints[1].rotation.x = -0.08;
        handJoints[1].rotation.y = 0.28;
        leftArm.rotation.x = 0.35;
        leftArm.rotation.z = -0.55;
        elbowJoints[0].rotation.x = -0.45;
        swordGripSqueeze = 1.15;
      } else if (activeAbility === 'perun' || activeAbility === 'nav_ritual') {
        targetChestTwist = -0.18;
        const aimRecoil = Math.sin(abilityProgress * Math.PI) * 0.14;
        leftArm.rotation.x = -1.72 + aimRecoil;
        leftArm.rotation.z = -0.24;
        elbowJoints[0].rotation.x = -0.16;
        handJoints[0].rotation.x = -0.38;
        rightArm.rotation.x = activeAbility === 'nav_ritual' ? -1.65 : -0.52;
        rightArm.rotation.z = 0.48;
        elbowJoints[1].rotation.x = -0.32;
        leftHandMode = 'sign';
      } else if (attackPhase !== 'idle') {
        const signDir = comboIndex % 2 === 0 ? 1 : -1;
        bodyPivot.rotation.y = 0;
        if (attackPhase === 'startup') {
          rightArm.rotation.x = -1.62;
          rightArm.rotation.z = attackHeavy ? 0.92 : 0.72 * signDir;
          elbowJoints[1].rotation.x = -0.78;
          handJoints[1].rotation.z = fullBio.wristTwistR;
          handJoints[1].rotation.y = -0.18 * signDir;
          targetChestTwist = -0.35 * signDir;
          swordGripSqueeze = 1.12;
        } else if (attackPhase === 'active') {
          rightArm.rotation.x = -0.52;
          rightArm.rotation.z = -0.82 * signDir;
          elbowJoints[1].rotation.x = -0.22;
          handJoints[1].rotation.z = fullBio.wristTwistR;
          handJoints[1].rotation.y = 0.26 * signDir;
          targetChestTwist = 0.42 * signDir;
          swordGripSqueeze = 1.18;
        } else {
          rightArm.rotation.x = -0.35;
          rightArm.rotation.z = -0.38 * signDir;
          elbowJoints[1].rotation.x = -0.45;
          handJoints[1].rotation.z = fullBio.wristTwistR;
          handJoints[1].rotation.y = 0;
          targetChestTwist *= 0.6;
        }
        leftArm.rotation.x = -0.48;
        leftArm.rotation.z = -0.36;
        elbowJoints[0].rotation.x = -0.68;
      } else if (castingSign === 'svarog' || currentStance === 'svarog') {
        bodyPivot.rotation.y = 0;
        targetChestTwist = -0.14;
        leftArm.rotation.x = -1.48 + Math.sin(t * 4) * 0.03;
        leftArm.rotation.z = -0.12;
        elbowJoints[0].rotation.x = -0.18;
        handJoints[0].rotation.x = -0.24;
        rightArm.rotation.x = 0.42;
        rightArm.rotation.z = 0.36;
        elbowJoints[1].rotation.x = -0.42;
        flamePlane.scale.set(1 + Math.sin(t * 9) * 0.16, 1 + Math.cos(t * 11) * 0.14, 1);
        flamePlane2.scale.copy(flamePlane.scale);
        flamePlane3.scale.copy(flamePlane.scale);
        leftHandMode = 'svarog';
      } else if (castingSign) {
        bodyPivot.rotation.y = 0;
        targetChestTwist = -0.1;
        leftArm.rotation.x = -1.25;
        leftArm.rotation.z = -0.42;
        elbowJoints[0].rotation.x = -0.45;
        handJoints[0].rotation.x = -0.22;
        rightArm.rotation.x = -0.42;
        rightArm.rotation.z = 0.62;
        elbowJoints[1].rotation.x = -0.55;
        leftHandMode = 'sign';
      } else if (currentStance === 'silver_ready' && !isMoving) {
        bodyPivot.rotation.y = 0;
        targetChestTwist = 0.12;
        rightArm.rotation.x = -0.34;
        rightArm.rotation.z = 0.72;
        elbowJoints[1].rotation.x = -0.52;
        handJoints[1].rotation.y = 0.14;
        leftArm.rotation.x = -0.46;
        leftArm.rotation.z = -0.25;
        elbowJoints[0].rotation.x = -0.72;
        swordGripSqueeze = 1.05;
      } else if (!isGrounded) {
        // Aerial jump/flight wing-spread poise
        bodyPivot.rotation.y = 0;
        leftArm.rotation.x = -0.52;
        leftArm.rotation.z = -0.48 - fullBio.flightWingSpread * 0.45;
        elbowJoints[0].rotation.x = -0.44;
        rightArm.rotation.x = bladeDrawn ? -0.48 : -0.42;
        rightArm.rotation.z = 0.48 + fullBio.flightWingSpread * 0.42;
        elbowJoints[1].rotation.x = -0.42;
        leftHandMode = 'glide';
      } else if (smoothSwim > 0.35 && isMoving && !bladeDrawn) {
        // Deep creek wading / breaststroke arm-sweep choreography
        bodyPivot.rotation.y = 0;
        const sweep = (fullBio.swimStroke * 0.5 + 0.5);
        leftArm.rotation.x = -0.95 + sweep * 0.55;
        leftArm.rotation.z = -0.25 - sweep * 0.62;
        elbowJoints[0].rotation.x = -0.45 - (1 - sweep) * 0.35;
        rightArm.rotation.x = -0.95 + sweep * 0.55;
        rightArm.rotation.z = 0.25 + sweep * 0.62;
        elbowJoints[1].rotation.x = -0.45 - (1 - sweep) * 0.35;
        leftHandMode = 'swim';
      } else if (nearCampfire && !isMoving && isGrounded && !bladeDrawn) {
        bodyPivot.rotation.y = 0;
        targetChestTwist = 0;
        leftArm.rotation.x = -0.7 + Math.sin(t * 1.9) * 0.04;
        leftArm.rotation.z = 0.16;
        elbowJoints[0].rotation.x = -0.48;
        rightArm.rotation.x = -0.66 + Math.cos(t * 1.7) * 0.04;
        rightArm.rotation.z = -0.16;
        elbowJoints[1].rotation.x = -0.52;
        leftHandMode = 'campfire';
        swordGripSqueeze = 0.24;
      } else {
        const gripAdjust = isMoving ? 0 : Math.sin(t * 0.68) * 0.045;
        const armSwingAmp = 0.36 + Math.min(0.28, bio.runBlend * 0.26);
        bodyPivot.rotation.y = 0;
        leftArm.rotation.x = -stride * armSwingAmp + (isMoving ? 0 : breath * 0.025 + gripAdjust * 0.4);
        leftArm.rotation.z = -0.08 - (isMoving ? 0 : Math.abs(breath) * 0.02) - smoothSwim * 0.22;
        elbowJoints[0].rotation.x = isMoving ? -0.28 - bio.runBlend * 0.36 : -0.24 - Math.sin(t * 0.9) * 0.04;
        handJoints[0].rotation.x = 0;
        handJoints[0].rotation.z = isMoving ? 0 : Math.sin(t * 0.8) * 0.05;

        rightArm.rotation.x = bladeDrawn
          ? -0.36 + stride * (0.2 + bio.runBlend * 0.14) + gripAdjust
          : stride * armSwingAmp + (isMoving ? 0 : breath * 0.025);
        rightArm.rotation.z = (bladeDrawn ? 0.36 : 0.08 + (isMoving ? 0 : Math.abs(breath) * 0.02)) + smoothSwim * 0.22;
        elbowJoints[1].rotation.x = bladeDrawn
          ? -0.46 - gripAdjust * 0.6
          : isMoving
            ? -0.28 - bio.runBlend * 0.36
            : -0.22;
        handJoints[1].rotation.y = 0;
        handJoints[1].rotation.z = isMoving ? 0 : Math.sin(t * 0.75) * 0.06;
      }

      smoothChestTwist = expDamp(smoothChestTwist, targetChestTwist, 14, dt);
      chestGroup.rotation.y = smoothChestTwist;

      // 3-Phalanx Finger & 2-Joint Thumb Choreography (Both Hands, Smoothed Transitions)
      smoothSwordGrip = expDamp(smoothSwordGrip, swordGripSqueeze, 20, dt);
      const targetLeftSign = leftHandMode === 'svarog' || leftHandMode === 'sign' ? 1 : 0;
      smoothLeftSignBlend = expDamp(smoothLeftSignBlend, targetLeftSign, 18, dt);

      const leftMeta = handsMeta[0];
      const rightMeta = handsMeta[1];
      for (let f = 0; f < 4; f++) {
        const rCascade = f * 0.07;
        const rProx = smoothSwordGrip + rCascade + (bladeDrawn ? 0 : Math.sin(t * 1.1 + f * 0.5) * 0.06);
        const rMid = rProx * 0.84;
        const rDist = rProx * 0.68;
        rightMeta.fingerProx[f].rotation.x = rProx;
        rightMeta.fingerMid[f].rotation.x = rMid;
        rightMeta.fingerDist[f].rotation.x = rDist;
        rightMeta.fingerProx[f].rotation.z = bladeDrawn ? 0 : (f - 1.5) * 0.03;

        let lBaseProx = 0.32 + f * 0.08 + Math.sin(t * 1.2 + f * 0.45) * 0.07;
        let lBaseSplay = (f - 1.5) * 0.035;
        if (leftHandMode === 'swim' || leftHandMode === 'glide') {
          lBaseProx = 0.12 + f * 0.03;
          lBaseSplay = (f - 1.5) * 0.05;
        } else if (leftHandMode === 'campfire') {
          lBaseProx = 0.18 + Math.sin(t * 1.8 + f * 0.55) * 0.15;
          lBaseSplay = (f - 1.5) * 0.08;
        }
        const lSignProx = f === 0 ? fullBio.rangedTriggerCurl : -0.14 + Math.sin(t * 3.6 + f * 0.75) * 0.24;
        const lSignSplay = (f - 1.5) * 0.14;
        const lProx = lBaseProx + (lSignProx - lBaseProx) * smoothLeftSignBlend;
        const lSplay = lBaseSplay + (lSignSplay - lBaseSplay) * smoothLeftSignBlend;
        leftMeta.fingerProx[f].rotation.x = lProx;
        leftMeta.fingerMid[f].rotation.x = Math.max(0.04, lProx * 0.82);
        leftMeta.fingerDist[f].rotation.x = Math.max(0.04, lProx * 0.66);
        leftMeta.fingerProx[f].rotation.z = lSplay;
      }
      const rGripNorm = Math.min(1, Math.max(0, (smoothSwordGrip - 0.34) / 0.65));
      rightMeta.thumbJoint.rotation.x = 0.42 + (0.85 - 0.42) * rGripNorm;
      rightMeta.thumbJoint.rotation.z = -0.26 + (-0.58 + 0.26) * rGripNorm;
      rightMeta.thumbDist.rotation.x = 0.24 + (0.62 - 0.24) * rGripNorm;

      leftMeta.thumbJoint.rotation.x = 0.45 + (0.25 - 0.45) * smoothLeftSignBlend;
      leftMeta.thumbJoint.rotation.z = 0.25 + (0.46 - 0.25) * smoothLeftSignBlend;
      leftMeta.thumbDist.rotation.x = 0.35 + (0.15 - 0.35) * smoothLeftSignBlend;

      cloakFrameCounter++;
      if (cloakFrameCounter % (isSoftwareGl ? 2 : 1) === 0) {
        const simDt = isSoftwareGl ? Math.min(0.04, dt * 2) : Math.min(0.035, dt);
        const swingImp =
          attackPhase === 'active'
            ? (comboIndex % 2 === 0 ? 1 : -1) * (attackHeavy ? 1.35 : 0.95)
            : activeAbility === 'whirlwind'
              ? 1.45
              : 0;
        _cloakIn.dt = simDt;
        _cloakIn.elapsed = animClock;
        _cloakIn.moveSpeed = moveSpeed;
        _cloakIn.walkSpeed = walkSpeed;
        _cloakIn.runBlend = bio.runBlend;
        _cloakIn.isDashing = isDashing;
        _cloakIn.isGrounded = isGrounded;
        _cloakIn.vy = vy;
        _cloakIn.waterDepth = waterDepth;
        _cloakIn.turnRate = smoothTurnRate;
        _cloakIn.leanAngle = smoothLean;
        _cloakIn.windScale = tod === 'night' ? 1.42 : tod === 'dusk' ? 1.24 : 1.0;
        _cloakIn.swingImpulse = swingImp;
        _cloakIn.gustPhase = animClock * 0.85;
        cloakSim.step(_cloakIn, cPos.array as Float32Array);
        cPos.needsUpdate = true;
        if (!isSoftwareGl && cloakFrameCounter % 2 === 0) {
          cloakGeo.computeVertexNormals();
        }
      }
      cloak.rotation.x = smoothLean * 0.22 + smoothFlight * 0.1 + smoothSwim * 0.14;
      medallion.rotation.z = smoothBank * 0.45 + Math.sin(t * 2.1) * 0.04;

      const medallionMode = hurtFlash ? 1 : nearCampfire ? 2 : 0;
      if (medallionMode !== lastMedallionMode) {
        lastMedallionMode = medallionMode;
        medallionMat.emissive.setHex(
          medallionMode === 1 ? 0xff3b3b : medallionMode === 2 ? 0xf2b44c : 0x76c2dc,
        );
      }
      medallionMat.emissiveIntensity = hurtFlash ? 3.2 : (senseActive ? 2.15 : 1.25) + Math.sin(t * 2.6) * 0.25;
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
