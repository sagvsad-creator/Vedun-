import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface CameraControllerConfig {
  initialYaw?: number;
  initialPitch?: number;
  initialDistance?: number;
  minPitch?: number;
  maxPitch?: number;
  minDistance?: number;
  maxDistance?: number;
  yawSensitivity?: number;
  pitchSensitivity?: number;
  zoomSensitivity?: number;
}

export interface TargetFollowContext {
  id: string | null;
  position: THREE.Vector3;
}

const _tmpAxisY = new THREE.Vector3(0, 1, 0);
const _tmpForwardScratch = new THREE.Vector3();
const _tmpTargetQuat = new THREE.Quaternion();

function normalizeYawDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * WoW-style Camera & Steering Controller:
 * - Spherical orbit with polar & zoom clamping
 * - Smooth damped inertia across orbit, zoom & pan (enableDamping = true)
 * - XZ-plane forward vector projection (y = 0)
 * - Active target tracking without jerking camera on hero auto-face
 * - Modal suspension (setControlsActive)
 * - Smooth return behind/above hero (resetBehindHero)
 * - Damped positional & rotational cameraShake
 */
export class CameraController {
  orbitYaw: number;
  orbitPitch: number;
  orbitDistance: number;
  enableDamping = true;

  private dampedYaw: number;
  private dampedPitch: number;
  private dampedDistance: number;
  private panRight = 0;
  private panUp = 0;
  private targetPanRight = 0;
  private targetPanUp = 0;
  private dampedThisFrame = false;

  private readonly defaultPitch: number;
  private readonly defaultDistance: number;
  private readonly minPitch: number;
  private readonly maxPitch: number;
  private readonly minDistance: number;
  private readonly maxDistance: number;
  private readonly yawSensitivity: number;
  private readonly pitchSensitivity: number;
  private readonly zoomSensitivity: number;

  private controlsActive = true;
  private orbitControls: OrbitControls | null = null;
  private lastSyncedControlsDist = 0;
  private controlsZoomChanged = false;
  private suppressOrbitChange = false;
  private readonly onOrbitControlsChangeBound = () => this.handleOrbitControlsChange();
  private currentTarget: THREE.Object3D | null = null;
  private currentTargetId: string | null = null;
  private followDamp = 13.0;
  private shakeTrauma = 0;
  private impulseX = 0;
  private impulseZ = 0;
  private fovKick = 0;

  private readonly forwardXZ = new THREE.Vector3(0, 0, -1);
  private readonly rightXZ = new THREE.Vector3(1, 0, 0);

  constructor(config: CameraControllerConfig = {}) {
    this.orbitYaw = config.initialYaw ?? Math.PI;
    this.defaultPitch = config.initialPitch ?? 0.34;
    this.defaultDistance = config.initialDistance ?? 6.4;
    this.orbitPitch = this.defaultPitch;
    this.orbitDistance = this.defaultDistance;
    this.dampedYaw = this.orbitYaw;
    this.dampedPitch = this.orbitPitch;
    this.dampedDistance = this.orbitDistance;
    this.minPitch = config.minPitch ?? 0.14;
    this.maxPitch = config.maxPitch ?? 1.06;
    this.minDistance = config.minDistance ?? 3.8;
    this.maxDistance = config.maxDistance ?? 12.5;
    this.yawSensitivity = config.yawSensitivity ?? 0.0055;
    this.pitchSensitivity = config.pitchSensitivity ?? 0.0042;
    this.zoomSensitivity = config.zoomSensitivity ?? 0.004;
  }

  /**
   * Attaches Three.js OrbitControls strictly for wheel zoom & target binding
   * (`enableRotate = false`, `enablePan = false`, `enableZoom = true`) so LMB/RMB
   * WoW mouse steering and panning never conflict with OrbitControls.
   */
  attachOrbitControls(camera: THREE.PerspectiveCamera, domElement: HTMLElement): OrbitControls {
    this.disposeOrbitControls();
    const controls = new OrbitControls(camera, domElement);
    controls.enableRotate = false;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.enableDamping = false;
    controls.minDistance = this.minDistance;
    controls.maxDistance = this.maxDistance;
    controls.enabled = this.controlsActive;
    controls.target.set(0, 1.5, 0);
    controls.addEventListener('change', this.onOrbitControlsChangeBound);
    this.orbitControls = controls;
    this.lastSyncedControlsDist = Math.max(0.1, camera.position.distanceTo(controls.target));
    this.controlsZoomChanged = false;
    return controls;
  }

  getOrbitControls(): OrbitControls | null {
    return this.orbitControls;
  }

  consumeControlsZoomChanged(): boolean {
    if (!this.controlsZoomChanged) return false;
    this.controlsZoomChanged = false;
    return true;
  }

  private handleOrbitControlsChange(): void {
    if (this.suppressOrbitChange || !this.controlsActive || !this.orbitControls) return;
    const nextDist = this.orbitControls.object.position.distanceTo(this.orbitControls.target);
    if (nextDist > 0.1 && this.lastSyncedControlsDist > 0.1) {
      const scale = nextDist / this.lastSyncedControlsDist;
      if (Math.abs(scale - 1) > 1e-4) {
        this.orbitDistance = THREE.MathUtils.clamp(
          this.orbitDistance * scale,
          this.minDistance,
          this.maxDistance,
        );
        if (!this.enableDamping) {
          this.dampedDistance = this.orbitDistance;
        }
        this.lastSyncedControlsDist = nextDist;
        this.controlsZoomChanged = true;
      }
    }
  }

  disposeOrbitControls(): void {
    if (this.orbitControls) {
      this.orbitControls.removeEventListener('change', this.onOrbitControlsChangeBound);
      this.orbitControls.dispose();
      this.orbitControls = null;
    }
    this.lastSyncedControlsDist = 0;
    this.controlsZoomChanged = false;
  }

  setControlsActive(active: boolean): void {
    this.controlsActive = active;
    if (!active) {
      this.targetPanRight = 0;
      this.targetPanUp = 0;
      this.impulseX = 0;
      this.impulseZ = 0;
    }
    if (this.orbitControls) {
      this.orbitControls.enabled = active;
    }
  }

  isControlsActive(): boolean {
    return this.controlsActive;
  }

  setTarget(targetObject: THREE.Object3D | null, targetId: string | null = null): void {
    this.currentTarget = targetObject;
    this.currentTargetId = targetId;
  }

  getTargetObject(): THREE.Object3D | null {
    return this.currentTarget;
  }

  getTargetId(): string | null {
    return this.currentTargetId;
  }

  reset(yaw = Math.PI, pitch = 0.34, distance = 6.4): void {
    this.orbitYaw = yaw;
    this.orbitPitch = THREE.MathUtils.clamp(pitch, this.minPitch, this.maxPitch);
    this.orbitDistance = THREE.MathUtils.clamp(distance, this.minDistance, this.maxDistance);
    this.dampedYaw = this.orbitYaw;
    this.dampedPitch = this.orbitPitch;
    this.dampedDistance = this.orbitDistance;
    this.panRight = 0;
    this.panUp = 0;
    this.targetPanRight = 0;
    this.targetPanUp = 0;
    this.shakeTrauma = 0;
    this.impulseX = 0;
    this.impulseZ = 0;
    this.fovKick = 0;
  }

  resetBehindHero(heroYaw: number): void {
    this.orbitYaw = this.dampedYaw + normalizeYawDelta(this.dampedYaw, heroYaw);
    this.orbitPitch = THREE.MathUtils.clamp(this.defaultPitch, this.minPitch, this.maxPitch);
    this.orbitDistance = THREE.MathUtils.clamp(this.defaultDistance, this.minDistance, this.maxDistance);
    this.targetPanRight = 0;
    this.targetPanUp = 0;
  }

  applyOrbitDelta(dx: number, dy: number): void {
    if (!this.controlsActive) return;
    if (dx === 0 && dy === 0) return;
    this.orbitYaw -= dx * this.yawSensitivity;
    this.orbitPitch = THREE.MathUtils.clamp(
      this.orbitPitch + dy * this.pitchSensitivity,
      this.minPitch,
      this.maxPitch,
    );
    if (!this.enableDamping) {
      this.dampedYaw = this.orbitYaw;
      this.dampedPitch = this.orbitPitch;
    }
  }

  applyWheelDelta(deltaY: number): void {
    if (!this.controlsActive || deltaY === 0) return;
    this.orbitDistance = THREE.MathUtils.clamp(
      this.orbitDistance + deltaY * this.zoomSensitivity,
      this.minDistance,
      this.maxDistance,
    );
    if (!this.enableDamping) {
      this.dampedDistance = this.orbitDistance;
    }
  }

  applyPanDelta(dx: number, dy: number): void {
    if (!this.controlsActive) return;
    if (dx === 0 && dy === 0) return;
    this.targetPanRight = THREE.MathUtils.clamp(this.targetPanRight - dx * 0.0085, -4.0, 4.0);
    this.targetPanUp = THREE.MathUtils.clamp(this.targetPanUp + dy * 0.0065, -0.75, 2.1);
    if (!this.enableDamping) {
      this.panRight = this.targetPanRight;
      this.panUp = this.targetPanUp;
    }
  }

  decayPan(dt: number, rate = 5.5): void {
    if (dt <= 0) return;
    const decay = Math.exp(-rate * dt);
    this.targetPanRight *= decay;
    this.targetPanUp *= decay;
    if (Math.abs(this.targetPanRight) < 1e-3) this.targetPanRight = 0;
    if (Math.abs(this.targetPanUp) < 1e-3) this.targetPanUp = 0;
  }

  getPanOffset(): { right: number; up: number } {
    return { right: this.panRight, up: this.panUp };
  }

  getDampedState(): { yaw: number; pitch: number; distance: number; panRight: number; panUp: number } {
    return {
      yaw: this.dampedYaw,
      pitch: this.dampedPitch,
      distance: this.dampedDistance,
      panRight: this.panRight,
      panUp: this.panUp,
    };
  }

  stepDamping(dt: number): void {
    this.dampedThisFrame = true;
    if (!this.enableDamping || dt <= 0) {
      this.dampedYaw = this.orbitYaw;
      this.dampedPitch = this.orbitPitch;
      this.dampedDistance = this.orbitDistance;
      this.panRight = this.targetPanRight;
      this.panUp = this.targetPanUp;
      return;
    }
    const alpha = 1 - Math.exp(-18 * dt);
    const zoomAlpha = 1 - Math.exp(-14 * dt);
    const panAlpha = 1 - Math.exp(-15 * dt);
    this.dampedYaw += normalizeYawDelta(this.dampedYaw, this.orbitYaw) * alpha;
    this.dampedPitch += (this.orbitPitch - this.dampedPitch) * alpha;
    this.dampedDistance += (this.orbitDistance - this.dampedDistance) * zoomAlpha;
    this.panRight += (this.targetPanRight - this.panRight) * panAlpha;
    this.panUp += (this.targetPanUp - this.panUp) * panAlpha;
  }

  syncZoomDistance(distance: number): void {
    this.orbitDistance = THREE.MathUtils.clamp(distance, this.minDistance, this.maxDistance);
    this.dampedDistance = this.orbitDistance;
  }

  /**
   * Returns unit forward vector of camera projected onto XZ plane (cameraDirection.y = 0).
   */
  getForwardXZ(out: THREE.Vector3 = this.forwardXZ): THREE.Vector3 {
    out.set(Math.sin(this.dampedYaw), 0, Math.cos(this.dampedYaw));
    if (out.lengthSq() > 1e-6) {
      out.normalize();
    } else {
      out.set(0, 0, -1);
    }
    return out;
  }

  /**
   * Returns unit right vector perpendicular to camera forward on XZ plane via crossVectors(forward, up).
   */
  getRightXZ(out: THREE.Vector3 = this.rightXZ): THREE.Vector3 {
    const fwd = this.getForwardXZ(_tmpForwardScratch);
    out.crossVectors(fwd, _tmpAxisY);
    if (out.lengthSq() > 1e-6) {
      out.normalize();
      out.y = 0;
    } else {
      out.set(1, 0, 0);
    }
    return out;
  }

  computeFollowDesired(
    heroX: number,
    heroY: number,
    heroZ: number,
    targetHeightY: number,
    groundHeightAt: (x: number, z: number) => number,
    outCamDesired: THREE.Vector3,
    outLookTarget: THREE.Vector3,
  ): void {
    const horizDist = Math.cos(this.dampedPitch) * this.dampedDistance;
    const vertOffset = Math.sin(this.dampedPitch) * this.dampedDistance + 1.35 + this.panUp;
    const sinY = Math.sin(this.dampedYaw);
    const cosY = Math.cos(this.dampedYaw);
    const rightX = -cosY;
    const rightZ = sinY;
    const baseHeroX = heroX + rightX * this.panRight;
    const baseHeroZ = heroZ + rightZ * this.panRight;
    const desiredX = baseHeroX - sinY * horizDist;
    const desiredZ = baseHeroZ - cosY * horizDist;
    const midGround1 = groundHeightAt(
      heroX + (desiredX - heroX) * 0.38,
      heroZ + (desiredZ - heroZ) * 0.38,
    );
    const midGround2 = groundHeightAt(
      heroX + (desiredX - heroX) * 0.72,
      heroZ + (desiredZ - heroZ) * 0.72,
    );
    const groundAtCam = groundHeightAt(desiredX, desiredZ);
    const minArmGround = Math.max(midGround1, midGround2, groundAtCam);
    const desiredY = Math.max(minArmGround + 0.95, heroY + vertOffset);
    outCamDesired.set(desiredX, desiredY, desiredZ);
    outLookTarget.set(
      baseHeroX + sinY * 0.85,
      heroY + targetHeightY + this.panUp,
      baseHeroZ + cosY * 0.85,
    );
  }

  addShakeTrauma(amount: number): void {
    this.shakeTrauma = THREE.MathUtils.clamp(this.shakeTrauma + amount, 0, 1);
  }

  addDirectionalImpulse(dirX: number, dirZ: number, strength = 0.16): void {
    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-5 || strength <= 0) return;
    const clamped = Math.min(0.45, strength);
    this.impulseX = THREE.MathUtils.clamp(this.impulseX + (dirX / len) * clamped, -0.5, 0.5);
    this.impulseZ = THREE.MathUtils.clamp(this.impulseZ + (dirZ / len) * clamped, -0.5, 0.5);
  }

  addFovPunch(degrees: number): void {
    if (degrees <= 0) return;
    this.fovKick = THREE.MathUtils.clamp(this.fovKick + degrees, 0, 6.5);
  }

  getFovKick(): number {
    return this.fovKick;
  }

  getImpulseOffset(): { x: number; z: number } {
    return { x: this.impulseX, z: this.impulseZ };
  }

  stepShake(dt: number, externalTrauma = 0): number {
    this.shakeTrauma = Math.max(this.shakeTrauma, THREE.MathUtils.clamp(externalTrauma, 0, 1));
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.45);
    if (dt > 0) {
      const decay = Math.exp(-16 * dt);
      this.impulseX *= decay;
      this.impulseZ *= decay;
      if (Math.abs(this.impulseX) < 1e-4) this.impulseX = 0;
      if (Math.abs(this.impulseZ) < 1e-4) this.impulseZ = 0;
    }
    return this.shakeTrauma;
  }

  applyToCamera(params: {
    camera: THREE.PerspectiveCamera;
    camPos: THREE.Vector3;
    camLook: THREE.Vector3;
    desiredPos: THREE.Vector3;
    desiredLook: THREE.Vector3;
    isPresetActive: boolean;
    isSteeringOrFreeLook: boolean;
    trauma: number;
    elapsed: number;
    playing: boolean;
    dt: number;
    baseFov?: number;
  }): void {
    if (!this.dampedThisFrame) {
      this.stepDamping(params.dt);
    }
    this.dampedThisFrame = false;
    const targetDamp = params.isSteeringOrFreeLook ? 19.0 : 13.0;
    this.followDamp += (targetDamp - this.followDamp) * (1 - Math.exp(-10 * params.dt));
    const damp = params.isPresetActive ? 0.25 : 1 - Math.exp(-this.followDamp * params.dt);

    params.camPos.lerp(params.desiredPos, damp);
    params.camLook.lerp(params.desiredLook, damp);
    params.camera.position.copy(params.camPos);

    if (this.fovKick > 0 && params.dt > 0) {
      this.fovKick *= Math.exp(-8.5 * params.dt);
      if (this.fovKick < 0.02) this.fovKick = 0;
    }
    const desiredFov = (params.baseFov ?? params.camera.fov) + (params.playing ? this.fovKick : 0);
    if (Math.abs(params.camera.fov - desiredFov) > 0.02) {
      params.camera.fov = desiredFov;
      params.camera.updateProjectionMatrix();
    }

    const effTrauma = Math.max(this.shakeTrauma, params.trauma);
    let rollZ = 0;
    let pitchKick = 0;
    if (params.playing && (Math.abs(this.impulseX) > 1e-4 || Math.abs(this.impulseZ) > 1e-4)) {
      params.camera.position.x += this.impulseX;
      params.camera.position.z += this.impulseZ;
    }
    if (effTrauma > 0.01 && params.playing) {
      const sq = effTrauma * effTrauma;
      const posAmp = sq * 0.22;
      params.camera.position.x += Math.sin(params.elapsed * 47) * posAmp;
      params.camera.position.y += Math.cos(params.elapsed * 53) * posAmp;
      params.camera.position.z += Math.sin(params.elapsed * 41) * posAmp * 0.55;
      rollZ = Math.sin(params.elapsed * 59) * sq * 0.032;
      pitchKick = Math.cos(params.elapsed * 51) * sq * 0.018;
    }

    params.camera.lookAt(params.camLook);
    if (this.orbitControls && this.orbitControls.object === params.camera) {
      this.suppressOrbitChange = true;
      this.orbitControls.enabled = this.controlsActive;
      this.orbitControls.target.copy(params.camLook);
      this.lastSyncedControlsDist = Math.max(0.1, params.camera.position.distanceTo(params.camLook));
      this.suppressOrbitChange = false;
    }
    if (rollZ !== 0 || pitchKick !== 0) {
      params.camera.rotateZ(rollZ);
      params.camera.rotateX(pitchKick);
    }
  }
}

/**
 * Smoothly aligns an actor's quaternion toward target yaw using Quaternion.slerp
 * to eliminate Euler +/- PI wrap-around spin glitches.
 */
export function slerpActorYaw(
  targetQuat: THREE.Quaternion,
  yaw: number,
  alpha = 1,
): THREE.Quaternion {
  _tmpTargetQuat.setFromAxisAngle(_tmpAxisY, yaw);
  if (alpha >= 0.999) {
    targetQuat.copy(_tmpTargetQuat);
  } else {
    targetQuat.slerp(_tmpTargetQuat, THREE.MathUtils.clamp(alpha, 0, 1));
  }
  return targetQuat;
}
