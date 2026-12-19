import { describe, expect, it } from 'vitest';
import { createDefaultSave, migrateSave, SAVE_SCHEMA_VERSION } from '../src/core/save';
import { createRng } from '../src/core/rng';
import helloTuning from '../src/data/helloTuning.json';
import { createHeroLocomotionState, stepHeroLocomotion } from '../src/systems/movement';
import { CLEARING_OBSTACLES, groundHeightAt } from '../src/world/terrain';

describe('core & movement pure logic', () => {
  it('test_rng_same_seed_produces_identical_sequence', () => {
    const a = createRng(74129);
    const b = createRng(74129);
    const seqA = [a.next(), a.next(), a.range(1, 5), a.int(0, 10)];
    const seqB = [b.next(), b.next(), b.range(1, 5), b.int(0, 10)];
    expect(seqA).toEqual(seqB);
  });

  it('test_movement_step_advances_and_clamps_to_ground', () => {
    const state = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 0, 4.5);
    const startZ = state.z;
    for (let i = 0; i < 30; i++) {
      stepHeroLocomotion(
        state,
        { forward: 1, right: 0, dashPressed: false },
        1 / 60,
        helloTuning,
        groundHeightAt,
        CLEARING_OBSTACLES,
      );
    }
    expect(state.z).toBeLessThan(startZ - 2);
    expect(state.y).toBeCloseTo(groundHeightAt(state.x, state.z), 5);
    expect(state.totalDistance).toBeGreaterThan(2);
  });

  it('test_dash_spends_stamina_and_respects_obstacle_collision', () => {
    const state = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 0, -5.8);
    const res = stepHeroLocomotion(
      state,
      { forward: 1, right: 0, dashPressed: true },
      1 / 60,
      helloTuning,
      groundHeightAt,
      CLEARING_OBSTACLES,
    );
    expect(res.dashed).toBe(true);
    expect(state.stamina).toBe(helloTuning.maxStamina - helloTuning.dashCost);

    // Drive straight into the ancient Slavic idol at (0, -7.5)
    for (let i = 0; i < 60; i++) {
      stepHeroLocomotion(
        state,
        { forward: 1, right: 0, dashPressed: false },
        1 / 60,
        helloTuning,
        groundHeightAt,
        CLEARING_OBSTACLES,
      );
    }
    const idol = CLEARING_OBSTACLES[0];
    const distToIdol = Math.hypot(state.x - idol.x, state.z - idol.z);
    expect(distToIdol).toBeGreaterThanOrEqual(idol.radius + 0.55 - 1e-4);
  });

  it('test_save_migration_handles_corrupt_or_old_payload', () => {
    const fallback = migrateSave(null);
    expect(fallback.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(fallback.tod).toBe('dawn');

    const upgraded = migrateSave({ seed: 123, tod: 'night', trophies: 4 });
    expect(upgraded).toEqual({
      ...createDefaultSave(123),
      tod: 'night',
      trophies: 4,
    });
  });

  it('test_gait_biomechanics_out_buffer_matches_fresh_allocation', async () => {
    const { computeGaitBiomechanics } = await import('../src/systems/kinematics');
    const params = {
      speed: 5.6,
      walkSpeed: 5.8,
      isMoving: true,
      isDashing: false,
      isGrounded: true,
      gaitPhase: 1.75,
      turnRateRadPerSec: 2.4,
      breath: 0.42,
    };
    const fresh = computeGaitBiomechanics(params);
    const buf = {
      runBlend: 99,
      turnBank: 99,
      strideBounce: 99,
      pelvisTwist: 99,
      chestTwist: 99,
      anklePush: 99,
    };
    const reused = computeGaitBiomechanics(params, buf);
    expect(reused).toBe(buf);
    expect(reused).toEqual(fresh);
  });

  it('test_slope_dip_grounds_on_inclines_and_stays_zero_on_flat', async () => {
    const { computeTerrainSlopeDip } = await import('../src/systems/kinematics');
    const flatDip = computeTerrainSlopeDip(() => 1.5, 0, 0, 0);
    expect(flatDip).toBe(0);

    const steepDip = computeTerrainSlopeDip((_x, z) => (z > 0 ? 1.0 : 0.4), 0, 0.05, 0, 0.42);
    expect(steepDip).toBeGreaterThan(0.05);
    expect(steepDip).toBeLessThanOrEqual(0.14);
  });

  it('test_camera_directional_impulse_applies_and_decays', async () => {
    const { CameraController } = await import('../src/view/cameraController');
    const cam = new CameraController();
    cam.addDirectionalImpulse(1, 0, 0.25);
    const initial = cam.getImpulseOffset();
    expect(initial.x).toBeCloseTo(0.25, 5);
    expect(initial.z).toBeCloseTo(0, 5);

    cam.stepShake(0.12);
    const decayed = cam.getImpulseOffset();
    expect(decayed.x).toBeGreaterThan(0);
    expect(decayed.x).toBeLessThan(0.1);

    for (let i = 0; i < 20; i++) cam.stepShake(0.05);
    expect(cam.getImpulseOffset()).toEqual({ x: 0, z: 0 });
  });

  it('test_offscreen_texture_cache_capability_check', async () => {
    const { supportsOffscreenTextureCache } = await import('../src/view/textureCache');
    expect(typeof supportsOffscreenTextureCache()).toBe('boolean');
  });

  it('test_cloak_verlet_pins_shoulder_and_responds_to_sprint_wind_without_nan', async () => {
    const { CloakVerletSim } = await import('../src/systems/clothVerlet');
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
    const sim = new CloakVerletSim(rest, { cols, rows, constraintIterations: 3 });
    const out = new Float32Array(rest);

    for (let step = 0; step < 25; step++) {
      sim.step(
        {
          dt: 1 / 60,
          elapsed: step * (1 / 60),
          moveSpeed: 10.5,
          walkSpeed: 5.8,
          runBlend: 1,
          isDashing: true,
          isGrounded: true,
          vy: 0,
          waterDepth: 0,
          turnRate: 2.8,
          leanAngle: 0.35,
          windScale: 1.42,
        },
        out,
      );
    }

    // Top shoulder row (row 0) remains strictly pinned to rest positions
    for (let c = 0; c < cols * 3; c++) {
      expect(out[c]).toBeCloseTo(rest[c], 6);
    }
    // Lower hem flows backward (more negative Z) and has zero NaNs
    const bottomCenterZ = out[((rows - 1) * cols + 2) * 3 + 2];
    expect(bottomCenterZ).toBeLessThan(rest[((rows - 1) * cols + 2) * 3 + 2]);
    for (let i = 0; i < out.length; i++) {
      expect(Number.isFinite(out[i])).toBe(true);
    }
  });

  it('test_leshy_and_ghoul_articulated_rigs_update_and_dispose_safely', async () => {
    const THREE = await import('three');
    const { createLeshyVisual, createGhoulVisual } = await import('../src/view/creaturesMesh');
    const dummyTex = new THREE.Texture();
    const texSuite = new Proxy({ dispose: () => {} } as Record<string, unknown>, {
      get(target, prop) {
        if (prop in target) return target[prop as string];
        return dummyTex;
      },
    });

    const leshy = createLeshyVisual(dummyTex, texSuite as never);
    const ghoul = createGhoulVisual(dummyTex, 0.5, texSuite as never);

    leshy.update(1.2, { moveSpeed: 3.4, stridePhase: 2.1, windup: true, slopeDip: 0.05 });
    leshy.update(2.4, { hitFlash: true, burning: true, lodFar: true });
    ghoul.update(1.5, { moveSpeed: 5.2, stridePhase: 1.8, windup: true, slopeDip: 0.04 });
    ghoul.update(2.8, { hitFlash: true, lodFar: true });

    expect(leshy.root.children.length).toBeGreaterThan(1);
    expect(ghoul.root.children.length).toBeGreaterThan(1);

    leshy.dispose();
    ghoul.dispose();
    dummyTex.dispose();
  });
});
