import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MUSIC_TRACKS, MusicCarouselPlayer } from '../src/audio/musicCarousel';
import { InputHub } from '../src/core/input';
import { createDefaultSettings, DEFAULT_KEYBINDS } from '../src/core/settings';
import helloTuning from '../src/data/helloTuning.json';
import { CloakVerletSim } from '../src/systems/clothVerlet';
import {
  createHeroLocomotionState,
  resolvePositionOutsideObstacles,
  stepHeroLocomotion,
} from '../src/systems/movement';
import { CameraController } from '../src/view/cameraController';
import { createAAATextureSuiteAsync } from '../src/view/textures';
import {
  buildWorldObstacles,
  CLEARING_OBSTACLES,
  generateMossRockPlacements,
  groundHeightAt,
} from '../src/world/terrain';
import { generateWorldNests, WORLD_ANCHORS } from '../src/world/worldGen';

function createFakeWindowTarget() {
  const listeners = new Map<string, { fn: (ev: unknown) => void; capture: boolean }[]>();
  const target = {
    addEventListener: (type: string, fn: (ev: unknown) => void, options?: boolean | AddEventListenerOptions) => {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      const list = listeners.get(type) ?? [];
      list.push({ fn, capture });
      listeners.set(type, list);
    },
    removeEventListener: (type: string, fn: (ev: unknown) => void, options?: boolean | EventListenerOptions) => {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      const list = listeners.get(type) ?? [];
      listeners.set(
        type,
        list.filter((entry) => entry.fn !== fn || entry.capture !== capture),
      );
    },
  } as unknown as Window;

  const emit = (type: string, ev: Record<string, unknown>) => {
    for (const entry of listeners.get(type) ?? []) {
      entry.fn(ev);
    }
  };
  return { target, listeners, emit };
}

describe('InputHub anti-stuck, anti-spin locomotion, damped CameraController & async textures', () => {
  it('registers capture-phase release listeners and clears stuck walk on Meta chord, layout switch, or focus loss', () => {
    const { target, listeners, emit } = createFakeWindowTarget();
    const hub = new InputHub();
    hub.attach(target);

    // keyup/pointerup/mouseup/pointercancel are bound in capture phase (true)
    expect(listeners.get('keyup')?.some((l) => l.capture)).toBe(true);
    expect(listeners.get('pointerup')?.some((l) => l.capture)).toBe(true);
    expect(listeners.get('mouseup')?.some((l) => l.capture)).toBe(true);
    expect(listeners.get('pointercancel')?.some((l) => l.capture)).toBe(true);

    // 1. KeyW -> Meta+Tab chord clears held movement immediately
    emit('keydown', { code: 'KeyW', key: 'w', metaKey: false, repeat: false, preventDefault: () => {} });
    expect(hub.isHeld('move_forward')).toBe(true);
    emit('keydown', { code: 'Tab', key: 'Tab', metaKey: true, repeat: false, preventDefault: () => {} });
    expect(hub.isHeld('move_forward')).toBe(false);

    // 2. Layout switch during keyup (Unidentified or mismatched key still clears physical e.code)
    emit('keydown', { code: 'KeyW', key: 'w', metaKey: false, repeat: false, preventDefault: () => {} });
    expect(hub.isHeld('move_forward')).toBe(true);
    emit('keyup', { code: 'KeyW', key: 'ц' });
    expect(hub.isHeld('move_forward')).toBe(false);

    // 3. document.hasFocus() transition true -> false clears stuck keys cleanly
    const prevDoc = (globalThis as { document?: unknown }).document;
    let focused = true;
    (globalThis as { document?: unknown }).document = {
      hasFocus: () => focused,
      visibilityState: 'visible',
      activeElement: null,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    try {
      const focusHub = new InputHub();
      focusHub.attach(target);
      emit('keydown', { code: 'KeyW', key: 'w', metaKey: false, repeat: false, preventDefault: () => {} });
      expect(focusHub.isHeld('move_forward')).toBe(true);
      focusHub.tick(0.016);
      expect(focusHub.isHeld('move_forward')).toBe(true);
      focused = false;
      focusHub.tick(0.016);
      expect(focusHub.isHeld('move_forward')).toBe(false);
      focusHub.detach(target);
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }

    hub.detach(target);
  });

  it('supports MMB drag pan vs MMB tap heavy attack and Shift+LMB drag pan without accidental light strike', () => {
    const { target, emit } = createFakeWindowTarget();
    const fakeCanvas = {
      contains: () => false,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    } as unknown as HTMLElement;

    const hub = new InputHub();
    hub.setCanvasTarget(fakeCanvas);
    hub.attach(target);

    // Quick MMB tap triggers Mouse1 (attack_heavy) without panning
    emit('pointerdown', { button: 1, pointerType: 'mouse', target: fakeCanvas, clientX: 200, clientY: 200, preventDefault: () => {} });
    emit('pointerup', { button: 1, pointerType: 'mouse', target: fakeCanvas, clientX: 201, clientY: 201 });
    expect(hub.consume('attack_heavy')).toBe(true);
    expect(hub.consumePanDelta()).toEqual({ dx: 0, dy: 0 });

    // MMB drag >= 4px pans camera without triggering attack_heavy
    emit('pointerdown', { button: 1, pointerType: 'mouse', target: fakeCanvas, clientX: 200, clientY: 200, preventDefault: () => {} });
    emit('pointermove', { buttons: 4, pointerType: 'mouse', target: fakeCanvas, clientX: 230, clientY: 215 });
    expect(hub.isCameraPanning()).toBe(true);
    expect(hub.consumePanDelta()).toEqual({ dx: 30, dy: 15 });
    emit('pointerup', { button: 1, pointerType: 'mouse', target: fakeCanvas, clientX: 230, clientY: 215 });
    expect(hub.isCameraPanning()).toBe(false);
    expect(hub.consume('attack_heavy')).toBe(false);

    // Shift + LMB drag >= 4px pans camera cleanly instead of orbiting or firing attack_light
    emit('pointerdown', {
      button: 0,
      shiftKey: true,
      pointerType: 'mouse',
      target: fakeCanvas,
      clientX: 300,
      clientY: 300,
      preventDefault: () => {},
    });
    emit('pointermove', { buttons: 1, shiftKey: true, pointerType: 'mouse', target: fakeCanvas, clientX: 325, clientY: 280 });
    expect(hub.isCameraPanning()).toBe(true);
    expect(hub.isCameraFreeLook()).toBe(false);
    expect(hub.consumeOrbitDelta()).toEqual({ dx: 0, dy: 0 });
    expect(hub.consumePanDelta()).toEqual({ dx: 25, dy: -20 });
    emit('pointerup', { button: 0, shiftKey: true, pointerType: 'mouse', target: fakeCanvas, clientX: 325, clientY: 280 });
    expect(hub.consume('attack_light')).toBe(false);

    hub.detach(target);
  });

  it('prevents hero spin-in-place when walking into circular obstacle or releasing keys while coasting', () => {
    const idol = CLEARING_OBSTACLES[0];
    const hero = createHeroLocomotionState(100, groundHeightAt, idol.x + 0.12, idol.z + idol.radius + 0.8);
    hero.yaw = Math.PI;

    for (let i = 0; i < 45; i++) {
      stepHeroLocomotion(
        hero,
        { forward: 1, right: 0, cameraYaw: Math.PI, steerWithCamera: false, dashPressed: false },
        1 / 60,
        helloTuning,
        groundHeightAt,
        CLEARING_OBSTACLES,
      );
      // Hero must never whip backward (~0 rad) while pressing forward against obstacle
      expect(Math.cos(hero.yaw)).toBeLessThan(-0.7);
    }

    // Releasing movement while still sliding slightly must not spin hero yaw
    const yawBeforeStop = hero.yaw;
    for (let i = 0; i < 15; i++) {
      stepHeroLocomotion(
        hero,
        { forward: 0, right: 0, cameraYaw: Math.PI, steerWithCamera: false, dashPressed: false },
        1 / 60,
        helloTuning,
        groundHeightAt,
        CLEARING_OBSTACLES,
      );
    }
    expect(hero.yaw).toBeCloseTo(yawBeforeStop, 5);
  });

  it('CameraController damps orbit/zoom/pan, checks mid-arm terrain ridge, and resets behind hero', () => {
    const cam = new CameraController({ initialYaw: Math.PI, initialPitch: 0.34, initialDistance: 6.4 });
    expect(cam.enableDamping).toBe(true);

    cam.applyOrbitDelta(100, 0);
    cam.applyWheelDelta(500);
    cam.applyPanDelta(120, 80);

    // Targets updated immediately, damped values glide over time
    const beforeDamp = cam.getDampedState();
    expect(beforeDamp.yaw).toBeCloseTo(Math.PI, 5);
    cam.stepDamping(0.016);
    const midDamp = cam.getDampedState();
    expect(Math.abs(midDamp.yaw - Math.PI)).toBeGreaterThan(0.02);
    expect(Math.abs(midDamp.yaw - cam.orbitYaw)).toBeGreaterThan(0.02);
    expect(midDamp.distance).toBeGreaterThan(6.4);
    expect(midDamp.distance).toBeLessThan(cam.orbitDistance);
    expect(Math.abs(midDamp.panRight)).toBeGreaterThan(0.02);

    // Run damping until settled
    for (let i = 0; i < 60; i++) {
      cam.stepDamping(0.016);
    }
    const settled = cam.getDampedState();
    expect(settled.yaw).toBeCloseTo(cam.orbitYaw, 3);
    expect(settled.distance).toBeCloseTo(cam.orbitDistance, 3);

    // Mid-arm terrain hill ridge safety prevents clipping through ground mounds between hero & camera
    const camDesired = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    cam.computeFollowDesired(
      0,
      0,
      0,
      1.6,
      (x, z) => (Math.hypot(x, z) > 1.5 && Math.hypot(x, z) < 5.5 ? 6.0 : 0),
      camDesired,
      lookTarget,
    );
    expect(camDesired.y).toBeGreaterThanOrEqual(6.95 - 1e-4);

    // resetBehindHero smoothly converges toward heroYaw and zeros pan/pitch/distance
    cam.resetBehindHero(Math.PI * 0.5);
    for (let i = 0; i < 80; i++) {
      cam.stepDamping(0.016);
    }
    const afterReset = cam.getDampedState();
    expect(Math.sin(afterReset.yaw)).toBeCloseTo(1, 2);
    expect(afterReset.pitch).toBeCloseTo(0.34, 2);
    expect(afterReset.distance).toBeCloseTo(6.4, 2);
    expect(afterReset.panRight).toBeCloseTo(0, 2);
    expect(afterReset.panUp).toBeCloseTo(0, 2);

    // Keybind settings include camera_reset on KeyZ / Backquote
    const def = createDefaultSettings();
    expect(def.keybinds.camera_reset).toEqual(DEFAULT_KEYBINDS.camera_reset);
    expect(def.keybinds.camera_reset.primary).toBe('KeyZ');
  });

  it('createAAATextureSuiteAsync yields across 3 batches, reports progress, and respects cancellation', async () => {
    const prevOffscreen = (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas;
    const makeCtx = (w: number, h: number) => ({
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      fillRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      ellipse: () => {},
      bezierCurveTo: () => {},
      save: () => {},
      restore: () => {},
      translate: () => {},
      scale: () => {},
      stroke: () => {},
      fill: () => {},
      createImageData: (iw: number, ih: number) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }),
      putImageData: () => {},
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
      width: w,
      height: h,
    });
    (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = class {
      width: number;
      height: number;
      constructor(w: number, h: number) {
        this.width = w;
        this.height = h;
      }
      getContext() {
        return makeCtx(this.width, this.height);
      }
    };

    try {
      let yields = 0;
      const progress: number[] = [];
      const suite = await createAAATextureSuiteAsync(
        4,
        74129,
        async () => {
          yields++;
        },
        (f) => progress.push(f),
      );
      expect(suite).not.toBeNull();
      expect(yields).toBeGreaterThanOrEqual(5);
      expect(progress[0]).toBe(0.05);
      expect(progress[progress.length - 1]).toBe(1.0);
      for (let i = 1; i < progress.length; i++) {
        expect(progress[i]).toBeGreaterThan(progress[i - 1]);
      }
      suite?.dispose();

      // Early cancellation stops after first batch without completing remaining batches
      let cancelledYields = 0;
      const cancelled = await createAAATextureSuiteAsync(
        4,
        74129,
        async () => {
          cancelledYields++;
        },
        undefined,
        () => true,
      );
      expect(cancelled).toBeNull();
      expect(cancelledYields).toBe(0);
    } finally {
      (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = prevOffscreen;
    }
  });

  it('enforces mouse 2.txt OrbitControls zoom-only setup, RMB standing turn, target-lock priority & setInputState', () => {
    const cam = new CameraController({ initialYaw: Math.PI, initialPitch: 0.34, initialDistance: 6.4 });
    const perspective = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    const fakeDom = {
      style: {},
      ownerDocument: {
        addEventListener: () => {},
        removeEventListener: () => {},
        pointerLockElement: null,
      },
      addEventListener: () => {},
      removeEventListener: () => {},
      setPointerCapture: () => {},
      releasePointerCapture: () => {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
      clientWidth: 800,
      clientHeight: 600,
    } as unknown as HTMLElement;

    const controls = cam.attachOrbitControls(perspective, fakeDom);
    expect(controls.enableRotate).toBe(false);
    expect(controls.enablePan).toBe(false);
    expect(controls.enableZoom).toBe(true);
    expect(controls.enabled).toBe(true);

    cam.setControlsActive(false);
    expect(controls.enabled).toBe(false);
    cam.setControlsActive(true);
    expect(controls.enabled).toBe(true);

    // forwardXZ (y = 0) & rightXZ perpendicular via crossVectors(forward, up)
    const fwd = cam.getForwardXZ();
    const right = cam.getRightXZ();
    expect(fwd.y).toBe(0);
    expect(right.y).toBe(0);
    expect(fwd.dot(right)).toBeCloseTo(0, 5);
    expect(fwd.length()).toBeCloseTo(1, 5);
    expect(right.length()).toBeCloseTo(1, 5);

    const camPos = new THREE.Vector3(0, 3, 6);
    const camLook = new THREE.Vector3(0, 1.5, 0);
    cam.applyToCamera({
      camera: perspective,
      camPos,
      camLook,
      desiredPos: new THREE.Vector3(0, 3, 6.4),
      desiredLook: new THREE.Vector3(1, 1.6, -2),
      isPresetActive: false,
      isSteeringOrFreeLook: false,
      trauma: 0,
      elapsed: 1,
      playing: true,
      dt: 0.016,
    });
    expect(controls.target.distanceTo(camLook)).toBeLessThan(1e-4);

    // Wheel zoom through OrbitControls scales orbitDistance proportionally without resetting
    const baseSyncedDist = perspective.position.distanceTo(controls.target);
    const prevOrbitDist = cam.orbitDistance;
    perspective.position.sub(controls.target).multiplyScalar(0.85).add(controls.target);
    controls.dispatchEvent({ type: 'change' });
    expect(cam.consumeControlsZoomChanged()).toBe(true);
    expect(cam.consumeControlsZoomChanged()).toBe(false);
    expect(cam.orbitDistance).toBeCloseTo(prevOrbitDist * 0.85, 2);
    expect(perspective.position.distanceTo(controls.target)).toBeCloseTo(baseSyncedDist * 0.85, 2);

    cam.disposeOrbitControls();
    expect(cam.getOrbitControls()).toBeNull();

    // RMB-only standing turns hero smoothly toward cameraYaw when no target locked
    const hero = createHeroLocomotionState(100, groundHeightAt, 0, 4.5);
    const startYaw = hero.yaw;
    for (let i = 0; i < 20; i++) {
      stepHeroLocomotion(
        hero,
        {
          forward: 0,
          right: 0,
          cameraYaw: startYaw + 1.2,
          steerWithCamera: true,
          faceCameraOnRightMouse: true,
          dashPressed: false,
        },
        0.05,
        helloTuning,
        groundHeightAt,
        [],
      );
    }
    expect(hero.totalDistance).toBe(0);
    expect(hero.yaw).toBeGreaterThan(startYaw + 0.8);

    // A/D without RMB turns hero on Y axis without lateral drift
    const turnHero = createHeroLocomotionState(100, groundHeightAt, 0, 4.5);
    const yaw0 = turnHero.yaw;
    stepHeroLocomotion(
      turnHero,
      {
        forward: 0,
        right: 0,
        turnInput: -1,
        cameraYaw: Math.PI,
        steerWithCamera: false,
        dashPressed: false,
      },
      0.1,
      helloTuning,
      groundHeightAt,
      [],
    );
    expect(turnHero.yaw).toBeLessThan(yaw0);
    expect(turnHero.totalDistance).toBe(0);

    // Locked target overrides RMB camera facing so hero keeps eye contact with enemy while orbiting A/D
    const heroLocked = createHeroLocomotionState(100, groundHeightAt, 0, 10);
    heroLocked.yaw = 0;
    for (let i = 0; i < 25; i++) {
      stepHeroLocomotion(
        heroLocked,
        {
          forward: 0,
          right: 1,
          lockedTargetPos: { x: 0, z: 0 },
          cameraYaw: 0.2,
          steerWithCamera: true,
          faceCameraOnRightMouse: true,
          dashPressed: false,
        },
        0.05,
        helloTuning,
        groundHeightAt,
        [],
      );
    }
    expect(Math.cos(heroLocked.yaw)).toBeLessThan(-0.7);
    expect(heroLocked.x).toBeGreaterThan(0.5);

    // InputHub LMB/RMB/LMB+RMB chord, setInputState & setWheelHandledByControls
    const { target, emit } = createFakeWindowTarget();
    const fakeCanvas = {
      contains: () => false,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    } as unknown as HTMLElement;
    const hub = new InputHub();
    hub.setCanvasTarget(fakeCanvas);
    hub.attach(target);
    hub.setWheelHandledByControls(true);
    emit('wheel', { target: fakeCanvas, deltaY: 200, preventDefault: () => {} });
    expect(hub.consumeWheelDelta()).toBe(0);
    hub.addWheelDelta(120);
    expect(hub.consumeWheelDelta()).toBe(120);

    // LMB drag triggers free look, RMB chord enables dual mouse forward
    emit('pointerdown', { button: 0, pointerType: 'mouse', target: fakeCanvas, clientX: 200, clientY: 200, preventDefault: () => {} });
    emit('pointermove', { buttons: 1, pointerType: 'mouse', target: fakeCanvas, clientX: 240, clientY: 205 });
    expect(hub.isLeftMouseDown()).toBe(true);
    expect(hub.isRightMouseDown()).toBe(false);
    expect(hub.isCameraFreeLook()).toBe(true);
    expect(hub.isDualMouseForward()).toBe(false);
    expect(hub.consumeOrbitDelta()).toEqual({ dx: 40, dy: 5 });

    emit('mousedown', { button: 2, buttons: 3, target: fakeCanvas, clientX: 240, clientY: 205, preventDefault: () => {} });
    expect(hub.isRightMouseDown()).toBe(true);
    expect(hub.isDualMouseForward()).toBe(true);
    emit('pointerup', { button: 0, pointerType: 'mouse', target: fakeCanvas, clientX: 240, clientY: 205 });
    emit('pointerup', { button: 2, pointerType: 'mouse', target: fakeCanvas, clientX: 240, clientY: 205 });
    expect(hub.isLeftMouseDown()).toBe(false);
    expect(hub.isRightMouseDown()).toBe(false);

    hub.setInputState({ move_forward: true });
    expect(hub.isHeld('move_forward')).toBe(true);
    hub.setInputState({ move_forward: false });
    expect(hub.isHeld('move_forward')).toBe(false);
    hub.detach(target);
  });

  it('blocks hero from clipping into moss boulders, birches, haystacks, or nests', () => {
    const nests = generateWorldNests(74129 ^ 0x51a7, WORLD_ANCHORS, 18);
    const obstacles = buildWorldObstacles(74129, nests);
    const rocks = generateMossRockPlacements(74129).filter((r) => r.colliderRadius > 0);
    expect(rocks.length).toBeGreaterThan(70);

    // Pick a solid boulder near the clearing and drive Voymir straight into it
    const rock = rocks[0];
    const startX = rock.x;
    const startZ = rock.z + rock.colliderRadius + 1.8;
    const hero = createHeroLocomotionState(100, groundHeightAt, startX, startZ);
    hero.yaw = Math.PI;
    for (let i = 0; i < 40; i++) {
      stepHeroLocomotion(
        hero,
        { forward: 1, right: 0, cameraYaw: Math.PI, dashPressed: false },
        0.04,
        helloTuning,
        groundHeightAt,
        obstacles,
      );
    }
    const dist = Math.hypot(hero.x - rock.x, hero.z - rock.z);
    expect(dist).toBeGreaterThanOrEqual(rock.colliderRadius + 0.54);

    // Two overlapping boulders in a cluster still keep hero cleanly outside BOTH after resolution
    const clusterObs = [
      { x: 10, z: 10, radius: 0.7 },
      { x: 10.6, z: 10, radius: 0.7 },
    ];
    const clusterHero = createHeroLocomotionState(100, groundHeightAt, 10.3, 12.2);
    for (let i = 0; i < 30; i++) {
      stepHeroLocomotion(
        clusterHero,
        { forward: 1, right: 0, cameraYaw: Math.PI, dashPressed: false },
        0.04,
        helloTuning,
        groundHeightAt,
        clusterObs,
      );
    }
    expect(Math.hypot(clusterHero.x - 10, clusterHero.z - 10)).toBeGreaterThanOrEqual(1.24);
    expect(Math.hypot(clusterHero.x - 10.6, clusterHero.z - 10)).toBeGreaterThanOrEqual(1.24);
  });

  it('keeps generated moss boulders clear of spawn, campfire awaken, bridge & landmarks and resolves edge overlaps cleanly', () => {
    const rocks = generateMossRockPlacements(74129);
    let solidCount = 0;
    for (const rp of rocks) {
      if (rp.colliderRadius > 0) {
        solidCount++;
        expect(rp.colliderRadius).toBeGreaterThanOrEqual(0.26);
      }
      expect(Math.hypot(rp.x - 0, rp.z - 4.5)).toBeGreaterThanOrEqual(2.55);
      expect(Math.hypot(rp.x - 3.2, rp.z - 1.4)).toBeGreaterThanOrEqual(2.25);
      expect(Math.hypot(rp.x - 2.3, rp.z - 3.8)).toBeGreaterThanOrEqual(2.65);
      for (const obs of CLEARING_OBSTACLES) {
        expect(Math.hypot(rp.x - obs.x, rp.z - obs.z)).toBeGreaterThanOrEqual(obs.radius + 1.14);
      }
    }
    expect(solidCount).toBeGreaterThan(70);

    // Exact center-on-collider and outer boundary clamping
    const edgePos = { x: 219.8, z: 0 };
    const edgeObs = [{ x: 219.2, z: 0, radius: 1.0 }];
    resolvePositionOutsideObstacles(edgePos, edgeObs, 0.55, 220);
    expect(Math.hypot(edgePos.x, edgePos.z)).toBeLessThanOrEqual(220 - 0.55 + 1e-4);
    expect(Number.isFinite(edgePos.x) && Number.isFinite(edgePos.z)).toBe(true);

    const exactPos = { x: 10, z: -12 };
    resolvePositionOutsideObstacles(exactPos, [{ x: 10, z: -12, radius: 0.9 }], 0.55, 220);
    expect(Math.hypot(exactPos.x - 10, exactPos.z + 12)).toBeGreaterThanOrEqual(1.44);
  });

  it('randomizes MusicCarouselPlayer startup track and visits every track once before reshuffling', () => {
    const seededRandom = (seedVal: number) => {
      let s = seedVal >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    };

    const startIndices = new Set<number>();
    for (let s = 1; s <= 12; s++) {
      const p = new MusicCarouselPlayer({ shuffle: true, randomFn: seededRandom(s * 977) });
      startIndices.add(p.getSnapshot().currentIndex);
      p.dispose();
    }
    expect(startIndices.size).toBeGreaterThan(2);

    const player = new MusicCarouselPlayer({ shuffle: true, randomFn: seededRandom(424242) });
    const seen = new Set<number>();
    seen.add(player.getSnapshot().currentIndex);
    for (let i = 1; i < MUSIC_TRACKS.length; i++) {
      player.next();
      seen.add(player.getSnapshot().currentIndex);
    }
    expect(seen.size).toBe(MUSIC_TRACKS.length);
    player.dispose();
  });

  it('keeps CloakVerletSim finite and pinned on shoulders across gust/water/turn simulation', () => {
    const cols = 7;
    const rows = 8;
    const rest = new Float32Array(cols * rows * 3);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 3;
        rest[idx] = (c - (cols - 1) * 0.5) * 0.11;
        rest[idx + 1] = 1.4 - r * 0.14;
        rest[idx + 2] = -0.18 - r * 0.025;
      }
    }
    const sim = new CloakVerletSim(rest, { cols, rows });
    for (let f = 0; f < 120; f++) {
      sim.step({
        dt: 1 / 60,
        elapsed: f / 60,
        moveSpeed: 4.8,
        walkSpeed: 3.2,
        runBlend: 0.75,
        isDashing: f % 30 < 6,
        isGrounded: true,
        vy: 0,
        waterDepth: 0.12,
        turnRate: Math.sin(f * 0.1) * 2.2,
        leanAngle: 0.15,
        windScale: 1.2,
        swingImpulse: f === 20 ? 1.0 : 0,
        gustPhase: f * 0.05,
      });
    }
    // Top row remains anchored
    for (let c = 0; c < cols; c++) {
      expect(sim.pos[c * 3]).toBeCloseTo(rest[c * 3], 4);
      expect(sim.pos[c * 3 + 1]).toBeCloseTo(rest[c * 3 + 1], 4);
    }
    // All vertices remain finite and bounded
    for (let i = 0; i < sim.pos.length; i++) {
      expect(Number.isFinite(sim.pos[i])).toBe(true);
      expect(Math.abs(sim.pos[i])).toBeLessThan(4);
    }
  });

  it('reuses scratch vectors in InputHub.getVirtualStick and CameraController.getRightXZ without resetting live zoom controls', () => {
    const { target, emit } = createFakeWindowTarget();
    const fakeCanvas = {
      contains: () => false,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    } as unknown as HTMLElement;

    const hub = new InputHub();
    hub.setCanvasTarget(fakeCanvas);
    hub.attach(target);

    // Custom out-vector and default internal scratch identity check
    const customStick = { x: 99, y: 99 };
    const returnedCustom = hub.getVirtualStick(customStick);
    expect(returnedCustom).toBe(customStick);
    expect(customStick).toEqual({ x: 0, y: 0 });

    const scratchA = hub.getVirtualStick();
    const scratchB = hub.getVirtualStick();
    expect(scratchA).toBe(scratchB);

    // Controls deactivation clears accumulated wheel/pan deltas cleanly
    hub.addWheelDelta(180);
    emit('pointerdown', { button: 1, pointerType: 'mouse', target: fakeCanvas, clientX: 100, clientY: 100, preventDefault: () => {} });
    emit('pointermove', { buttons: 4, pointerType: 'mouse', target: fakeCanvas, clientX: 140, clientY: 120 });
    expect(hub.isCameraPanning()).toBe(true);
    emit('blur', {});
    expect(hub.isCameraPanning()).toBe(false);
    expect(hub.consumeWheelDelta()).toBe(0);
    expect(hub.consumePanDelta()).toEqual({ dx: 0, dy: 0 });

    hub.detach(target);

    // CameraController.getRightXZ populates provided out vector with zero new allocation
    const cam = new CameraController({ initialYaw: 0.75, initialPitch: 0.34, initialDistance: 6.4 });
    const outRight = new THREE.Vector3(12, 34, 56);
    const resRight = cam.getRightXZ(outRight);
    expect(resRight).toBe(outRight);
    expect(outRight.y).toBe(0);
    expect(outRight.length()).toBeCloseTo(1, 5);
    expect(outRight.dot(cam.getForwardXZ())).toBeCloseTo(0, 5);
  });
});


