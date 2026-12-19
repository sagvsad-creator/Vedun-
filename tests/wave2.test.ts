import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CloakVerletSim } from '../src/systems/clothVerlet';
import {
  computeFullBodyMotion,
  evaluateFacialExpression,
  type FullBodyMotionInput,
} from '../src/systems/kinematics';
import { CameraController } from '../src/view/cameraController';
import { CLEARING_OBSTACLES, isWoodSurfaceAt } from '../src/world/terrain';
import { ROAD_PATHS } from '../src/world/worldGen';
import {
  countCompletedOuterRites,
  createSenseState,
  findNearestInteractable,
  tryActivateOuterRite,
} from '../src/systems/senseAndAlchemy';
import { createCombatState } from '../src/systems/combat';
import { createDefaultSave, migrateSave } from '../src/core/save';
import {
  clearTextureCacheForTests,
  disposeIdleCachedTextures,
  getTextureCacheSize,
} from '../src/view/textureCache';

describe('Wave 2 craft, kinematics, world expansion & optimization invariants', () => {
  it('CloakVerletSim responds asymmetrically to sword swingImpulse and gustPhase with zero NaNs', () => {
    const cols = 5;
    const rows = 6;
    const rest = new Float32Array(cols * rows * 3);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 3;
        rest[idx] = (c - (cols - 1) / 2) * 0.16;
        rest[idx + 1] = 0.5 - r * 0.22;
        rest[idx + 2] = -0.04 - r * 0.03;
      }
    }

    const simPos = new CloakVerletSim(rest, { cols, rows, constraintIterations: 3 });
    const simNeg = new CloakVerletSim(rest, { cols, rows, constraintIterations: 3 });
    const outPos = new Float32Array(rest);
    const outNeg = new Float32Array(rest);

    for (let step = 0; step < 30; step++) {
      const base = {
        dt: 1 / 60,
        elapsed: step * (1 / 60),
        moveSpeed: 5.5,
        walkSpeed: 5.8,
        runBlend: 0.75,
        isDashing: false,
        isGrounded: true,
        vy: 0,
        waterDepth: 0,
        turnRate: 0,
        leanAngle: 0.15,
        windScale: 1.15,
        gustPhase: 0.9,
      };
      simPos.step({ ...base, swingImpulse: 2.2 }, outPos);
      simNeg.step({ ...base, swingImpulse: -2.2 }, outNeg);
    }

    for (let c = 0; c < cols * 3; c++) {
      expect(outPos[c]).toBeCloseTo(rest[c], 6);
      expect(outNeg[c]).toBeCloseTo(rest[c], 6);
    }
    for (let i = 0; i < outPos.length; i++) {
      expect(Number.isFinite(outPos[i])).toBe(true);
      expect(Number.isFinite(outNeg[i])).toBe(true);
    }
    const hemIdxX = ((rows - 1) * cols + 2) * 3;
    expect(outPos[hemIdxX]).toBeGreaterThan(outNeg[hemIdxX] + 0.03);
  });

  it('kinematics computeFullBodyMotion 3-step combo corkscrew & evaluateFacialExpression senseActive irisDilation', () => {
    const baseInput: FullBodyMotionInput = {
      elapsed: 1.2,
      runBlend: 0.2,
      gaitPhase: 0,
      isMoving: false,
      isDashing: false,
      isGrounded: true,
      vy: 0,
      waterDepth: 0,
      breath: 0.2,
      turnBank: 0,
      attackPhase: 'active',
      attackHeavy: false,
      comboIndex: 0,
      castingSign: null,
      activeAbility: null,
      currentStance: 'silver_ready',
      hurtFlash: false,
    };

    const step0 = computeFullBodyMotion({ ...baseInput, comboIndex: 0 });
    const step1 = computeFullBodyMotion({ ...baseInput, comboIndex: 1 });
    const step2 = computeFullBodyMotion({ ...baseInput, comboIndex: 2 });

    expect(step0.chestYaw).toBeGreaterThan(0);
    expect(step1.chestYaw).toBeLessThan(0);
    expect(step2.chestYaw).toBeGreaterThan(step0.chestYaw);
    expect(step0.wristTwistR).toBeGreaterThan(0);
    expect(step1.wristTwistR).toBeLessThan(0);
    expect(step2.wristTwistR).toBeGreaterThan(step0.wristTwistR);

    const idleExpr = evaluateFacialExpression({
      elapsed: 2.0,
      seedOffset: 0,
      isTalking: false,
      attackPhase: 'idle',
      attackHeavy: false,
      castingSign: null,
      activeAbility: null,
      hurtFlash: false,
      isDashing: false,
      isGrounded: true,
      waterDepth: 0,
      senseActive: false,
    });
    const senseExpr = evaluateFacialExpression({
      elapsed: 2.0,
      seedOffset: 0,
      isTalking: false,
      attackPhase: 'idle',
      attackHeavy: false,
      castingSign: null,
      activeAbility: null,
      hurtFlash: false,
      isDashing: false,
      isGrounded: true,
      waterDepth: 0,
      senseActive: true,
    });

    expect(idleExpr.irisDilation).toBe(0);
    expect(senseExpr.irisDilation).toBeCloseTo(0.85, 5);
    expect(senseExpr.browFurrow).toBeGreaterThan(idleExpr.browFurrow);
  });

  it('CameraController clamps addFovPunch <= 6.5, applies damped FOV decay, and clears on reset()', () => {
    const camCtrl = new CameraController();
    camCtrl.addFovPunch(4.2);
    expect(camCtrl.getFovKick()).toBeCloseTo(4.2, 5);
    camCtrl.addFovPunch(5.0);
    expect(camCtrl.getFovKick()).toBeCloseTo(6.5, 5);

    const persp = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 200);
    const camPos = new THREE.Vector3(0, 3, 6);
    const camLook = new THREE.Vector3(0, 1, 0);
    const desiredPos = new THREE.Vector3(0, 3, 6);
    const desiredLook = new THREE.Vector3(0, 1, 0);

    camCtrl.applyToCamera({
      camera: persp,
      camPos,
      camLook,
      desiredPos,
      desiredLook,
      isPresetActive: false,
      isSteeringOrFreeLook: false,
      trauma: 0,
      elapsed: 1.0,
      playing: true,
      dt: 0.05,
      baseFov: 58,
    });
    expect(persp.fov).toBeGreaterThan(58);
    expect(camCtrl.getFovKick()).toBeLessThan(6.5);

    for (let i = 0; i < 40; i++) {
      camCtrl.applyToCamera({
        camera: persp,
        camPos,
        camLook,
        desiredPos,
        desiredLook,
        isPresetActive: false,
        isSteeringOrFreeLook: false,
        trauma: 0,
        elapsed: 1.0 + i * 0.05,
        playing: true,
        dt: 0.05,
        baseFov: 58,
      });
    }
    expect(camCtrl.getFovKick()).toBe(0);
    expect(persp.fov).toBeCloseTo(58, 2);

    camCtrl.addFovPunch(3.5);
    expect(camCtrl.getFovKick()).toBeCloseTo(3.5, 5);
    camCtrl.reset();
    expect(camCtrl.getFovKick()).toBe(0);
  });

  it('terrain & worldGen preserve inner obstacles [0..11], append outer landmarks [17..19], wood decks, and road spurs', () => {
    expect(CLEARING_OBSTACLES[0]).toEqual({ x: 0, z: -7.5, radius: 1.45 });
    expect(CLEARING_OBSTACLES[11]).toEqual({ x: 32.0, z: 22.0, radius: 1.65 });
    expect(CLEARING_OBSTACLES[17]).toEqual({ x: 5.4, z: 58.0, radius: 3.1 });
    expect(CLEARING_OBSTACLES[18]).toEqual({ x: -66.0, z: 68.0, radius: 3.1 });
    expect(CLEARING_OBSTACLES[19]).toEqual({ x: -62.0, z: -52.0, radius: 2.8 });

    expect(isWoodSurfaceAt(5.4, 58.0)).toBe(true);
    expect(isWoodSurfaceAt(-66.0, 68.0)).toBe(true);

    const endpoints = ROAD_PATHS.map((p) => p[p.length - 1]);
    expect(endpoints).toContainEqual([5.4, 58]);
    expect(endpoints).toContainEqual([-66, 68]);
    expect(endpoints).toContainEqual([-62, -52]);
  });

  it('senseAndAlchemy outerRites & save migration preserve invariants, rewards, completion bonus, and idempotency', () => {
    const sense = createSenseState();
    expect(sense.herbs.length).toBe(8);
    expect(sense.loreNotes.length).toBe(5);
    expect(sense.outerRites.length).toBe(3);
    expect(countCompletedOuterRites(sense)).toBe(0);

    const nearMill = findNearestInteractable(sense, 5.4, 55.2);
    expect(nearMill?.kind).toBe('outer_rite');
    if (nearMill?.kind === 'outer_rite') {
      expect(nearMill.rite.id).toBe('mill_sluice');
    }

    const combat = createCombatState();
    const startSilver = combat.silver;
    const startMaxHp = combat.maxHp;

    const r1 = tryActivateOuterRite(sense, combat, 'mill_sluice');
    expect(r1).toEqual({ activated: true, allCompleted: false, completedCount: 1, silverReward: 40 });
    expect(combat.silver).toBe(startSilver + 40);

    // Repeating same rite is idempotent
    const r1Dup = tryActivateOuterRite(sense, combat, 'mill_sluice');
    expect(r1Dup).toEqual({ activated: false, allCompleted: false, completedCount: 1, silverReward: 0 });

    const r2 = tryActivateOuterRite(sense, combat, 'sunken_bell');
    expect(r2).toEqual({ activated: true, allCompleted: false, completedCount: 2, silverReward: 45 });
    expect(combat.shieldHp).toBeGreaterThanOrEqual(30);

    const r3 = tryActivateOuterRite(sense, combat, 'karachun_beacon');
    expect(r3).toEqual({ activated: true, allCompleted: true, completedCount: 3, silverReward: 95 });
    expect(combat.silver).toBe(startSilver + 40 + 45 + 35 + 60);
    expect(combat.maxHp).toBe(startMaxHp + 15);
    expect(sense.resonanceStacks).toBe(1);

    // Hydrate from save and verify migrateSave preserves completedRites cleanly
    const def = createDefaultSave();
    expect(def.completedRites).toEqual([]);
    const migrated = migrateSave({ completedRites: ['mill_sluice', 42, 'karachun_beacon'] });
    expect(migrated.completedRites).toEqual(['mill_sluice', 'karachun_beacon']);

    const hydratedSense = createSenseState([], { completedRites: migrated.completedRites });
    expect(countCompletedOuterRites(hydratedSense)).toBe(2);
    expect(hydratedSense.outerRites.find((r) => r.id === 'sunken_bell')?.completed).toBe(false);
  });

  it('textureCache disposeIdleCachedTextures and clearTextureCacheForTests maintain zero leaks', () => {
    clearTextureCacheForTests();
    expect(getTextureCacheSize()).toBe(0);
    expect(disposeIdleCachedTextures()).toBe(0);
    expect(getTextureCacheSize()).toBe(0);
  });
});
