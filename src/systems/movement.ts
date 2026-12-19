import type { CircleCollider } from '../world/terrain';

export interface MovementTuning {
  walkSpeed: number;
  dashSpeed: number;
  dashDuration: number;
  dashCooldown: number;
  dashCost: number;
  jumpVelocity?: number;
  gravity?: number;
  coyoteTime?: number;
  jumpBuffer?: number;
  jumpCost?: number;
  maxStamina: number;
  staminaRegen: number;
  turnSpeed: number;
  arenaRadius: number;
}

export interface HeroMoveInput {
  forward: number; // +1 forward, -1 back
  right: number; // +1 strafe right along camera, -1 left
  turnInput?: number; // +1 turn left (A), -1 turn right (D) when NOT RMB-steering & NOT target-locked
  lockedTargetPos?: { x: number; z: number } | null; // active target lock: slerp face target, never turn back
  cameraYaw?: number; // camera facing yaw (default Math.PI = north -Z)
  steerWithCamera?: boolean; // WoW-style RMB steering: face cameraYaw while strafing/backpedaling
  faceCameraOnRightMouse?: boolean; // RMB held: rotate hero toward camera horizontal facing even when idle
  moveTowardDir?: { x: number; z: number } | null; // LMB+RMB run toward cursor XZ vector
  dashPressed: boolean;
  jumpPressed?: boolean;
  jumpHeld?: boolean;
  lungeSpeed?: number;
  lungeDirX?: number;
  lungeDirZ?: number;
}

export interface HeroLocomotionState {
  x: number;
  y: number;
  z: number;
  groundY: number;
  airY: number;
  vy: number;
  vx: number;
  vz: number;
  yaw: number;
  stamina: number;
  dashTimer: number;
  dashCooldownTimer: number;
  dashDirX: number;
  dashDirZ: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  isGrounded: boolean;
  squashY: number;
  gaitPhase: number;
  totalDistance: number;
  isMoving: boolean;
  isDashing: boolean;
}

export function createHeroLocomotionState(
  maxStamina: number,
  heightAt: (x: number, z: number) => number,
  startX = 0,
  startZ = 4.5,
): HeroLocomotionState {
  const gy = heightAt(startX, startZ);
  return {
    x: startX,
    y: gy,
    z: startZ,
    groundY: gy,
    airY: 0,
    vy: 0,
    vx: 0,
    vz: 0,
    yaw: Math.PI, // Facing north (-Z) toward the Slavic idol and campfire
    stamina: maxStamina,
    dashTimer: 0,
    dashCooldownTimer: 0,
    dashDirX: 0,
    dashDirZ: -1,
    coyoteTimer: 0.11,
    jumpBufferTimer: 0,
    isGrounded: true,
    squashY: 1,
    gaitPhase: 0,
    totalDistance: 0,
    isMoving: false,
    isDashing: false,
  };
}

function normalizeAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function resolvePositionOutsideObstacles(
  pos: { x: number; z: number },
  obstacles: readonly CircleCollider[],
  heroRadius = 0.55,
  arenaRadius = 220,
): void {
  const maxR = Math.max(2, arenaRadius - heroRadius);
  const maxRSq = maxR * maxR;
  for (let pass = 0; pass < 3; pass++) {
    let adjusted = false;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const dx = pos.x - obs.x;
      const dz = pos.z - obs.z;
      const minDist = obs.radius + heroRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        adjusted = true;
        if (distSq > 1e-10) {
          const dist = Math.sqrt(distSq);
          const push = (minDist - dist) / dist;
          pos.x += dx * push;
          pos.z += dz * push;
        } else {
          pos.z += minDist;
        }
      }
    }
    const rSq = pos.x * pos.x + pos.z * pos.z;
    if (rSq > maxRSq) {
      const scale = maxR / Math.sqrt(rSq);
      pos.x *= scale;
      pos.z *= scale;
      adjusted = true;
    }
    if (!adjusted) break;
  }
}

export function stepHeroLocomotion(
  state: HeroLocomotionState,
  input: HeroMoveInput,
  dt: number,
  tuning: MovementTuning,
  heightAt: (x: number, z: number) => number,
  obstacles: readonly CircleCollider[],
  heroRadius = 0.55,
): { dashed: boolean; jumped: boolean; landed: boolean; impactSpeed: number; moved: number } {
  const camYaw = input.cameraYaw ?? Math.PI;
  const turnInput = input.turnInput ?? 0;
  if (!input.lockedTargetPos && !input.steerWithCamera && Math.abs(turnInput) > 1e-4) {
    // Classic WoW A/D character turn around Y axis when neither RMB nor target lock is active
    state.yaw += turnInput * 2.75 * dt;
    if (state.yaw > Math.PI * 4) state.yaw -= Math.PI * 2;
    else if (state.yaw < -Math.PI * 4) state.yaw += Math.PI * 2;
  }

  // Compute locomotion basis:
  // - If target-locked: basis is anchored to targetYaw so A/D orbits enemy cleanly even during free-look LMB
  // - If LMB+RMB dual run toward cursor: move directly along moveTowardDir unless WASD overrides laterally
  let targetYaw: number | null = null;
  if (input.lockedTargetPos) {
    const tdx = input.lockedTargetPos.x - state.x;
    const tdz = input.lockedTargetPos.z - state.z;
    if (tdx * tdx + tdz * tdz > 0.01) {
      targetYaw = Math.atan2(tdx, tdz);
    }
  }

  const moveYaw =
    targetYaw !== null
      ? targetYaw
      : input.steerWithCamera || Math.abs(input.right) > 1e-4
        ? camYaw
        : state.yaw;
  const fwdX = Math.sin(moveYaw);
  const fwdZ = Math.cos(moveYaw);
  const rightX = -Math.cos(moveYaw);
  const rightZ = Math.sin(moveYaw);

  let ix = 0;
  let iz = 0;
  if (input.moveTowardDir && Math.abs(input.right) < 1e-4 && input.forward >= 0) {
    ix = input.moveTowardDir.x;
    iz = input.moveTowardDir.z;
  } else {
    ix = fwdX * input.forward + rightX * input.right;
    iz = fwdZ * input.forward + rightZ * input.right;
  }
  const len = Math.hypot(ix, iz);
  if (len > 1e-4) {
    ix /= len;
    iz /= len;
  } else {
    ix = 0;
    iz = 0;
  }

  const jumpVel = tuning.jumpVelocity ?? 8.6;
  const gravity = tuning.gravity ?? 22.5;
  const coyoteMax = tuning.coyoteTime ?? 0.11;
  const jumpBufMax = tuning.jumpBuffer ?? 0.12;
  const jumpCost = tuning.jumpCost ?? 10;

  state.dashCooldownTimer = Math.max(0, state.dashCooldownTimer - dt);
  if (state.isGrounded) {
    state.coyoteTimer = coyoteMax;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    state.jumpBufferTimer = jumpBufMax;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  let jumped = false;
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0 && state.stamina >= jumpCost * 0.5) {
    state.vy = jumpVel;
    state.isGrounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.stamina = Math.max(0, state.stamina - jumpCost);
    state.squashY = 1.2;
    jumped = true;
  }

  // Variable jump height cut when released early
  if (!input.jumpHeld && state.vy > jumpVel * 0.35) {
    state.vy *= 0.84;
  }

  let dashed = false;
  if (
    input.dashPressed &&
    state.dashTimer <= 0 &&
    state.dashCooldownTimer <= 0 &&
    state.stamina >= tuning.dashCost
  ) {
    state.stamina -= tuning.dashCost;
    state.dashTimer = tuning.dashDuration;
    state.dashCooldownTimer = tuning.dashCooldown;
    if (len > 1e-4) {
      state.dashDirX = ix;
      state.dashDirZ = iz;
    } else {
      state.dashDirX = Math.sin(state.yaw);
      state.dashDirZ = Math.cos(state.yaw);
    }
    dashed = true;
  }

  const prevX = state.x;
  const prevZ = state.z;

  if (state.dashTimer > 0) {
    state.dashTimer = Math.max(0, state.dashTimer - dt);
    state.vx = state.dashDirX * tuning.dashSpeed;
    state.vz = state.dashDirZ * tuning.dashSpeed;
    state.isDashing = true;
  } else if ((input.lungeSpeed ?? 0) > 0.01) {
    state.isDashing = false;
    const lx = input.lungeDirX ?? Math.sin(state.yaw);
    const lz = input.lungeDirZ ?? Math.cos(state.yaw);
    const lSpeed = input.lungeSpeed ?? 0;
    if (len > 1e-4) {
      // Blend player WASD input with attack lunge so strafing or retreating never feels jammed
      const dot = ix * lx + iz * lz;
      const lungeScale = dot < -0.2 ? 0.15 : 0.45;
      state.vx = ix * tuning.walkSpeed * 0.72 + lx * lSpeed * lungeScale;
      state.vz = iz * tuning.walkSpeed * 0.72 + lz * lSpeed * lungeScale;
    } else {
      state.vx = lx * lSpeed;
      state.vz = lz * lSpeed;
    }
    state.stamina = Math.min(tuning.maxStamina, state.stamina + tuning.staminaRegen * 0.5 * dt);
  } else {
    state.isDashing = false;
    const airFactor = state.isGrounded ? 1.0 : 0.88;
    const backpedalScale = input.steerWithCamera && input.forward < -0.1 && Math.abs(input.right) < 0.2 ? 0.84 : 1.0;
    const targetVx = ix * tuning.walkSpeed * airFactor * backpedalScale;
    const targetVz = iz * tuning.walkSpeed * airFactor * backpedalScale;
    const accelRate = len > 1e-4 ? (state.isGrounded ? 22 : 13) : state.isGrounded ? 18 : 7;
    const blend = 1 - Math.exp(-accelRate * dt);
    state.vx += (targetVx - state.vx) * blend;
    state.vz += (targetVz - state.vz) * blend;
    if (len <= 1e-4 && state.vx * state.vx + state.vz * state.vz < 0.0004) {
      state.vx = 0;
      state.vz = 0;
    }
    state.stamina = Math.min(tuning.maxStamina, state.stamina + tuning.staminaRegen * dt);
  }

  state.x += state.vx * dt;
  state.z += state.vz * dt;

  resolvePositionOutsideObstacles(state, obstacles, heroRadius, tuning.arenaRadius);

  state.groundY = heightAt(state.x, state.z);

  let landed = false;
  let impactSpeed = 0;
  if (!state.isGrounded || state.airY > 0 || state.vy > 0) {
    // Apex hang-time gives readable arc & aerial poise before fast gravity drop
    const effGravity = Math.abs(state.vy) < 1.9 ? gravity * 0.58 : gravity;
    state.vy -= effGravity * dt;
    state.airY += state.vy * dt;
    if (state.airY <= 0) {
      impactSpeed = Math.abs(state.vy);
      state.airY = 0;
      state.vy = 0;
      state.isGrounded = true;
      state.squashY = Math.max(0.72, 1 - Math.min(0.28, impactSpeed * 0.03));
      landed = true;
    }
  } else {
    state.airY = 0;
    state.vy = 0;
    state.isGrounded = true;
  }

  state.squashY += (1 - state.squashY) * (1 - Math.exp(-14 * dt));
  state.y = state.groundY + state.airY;

  const moved = Math.hypot(state.x - prevX, state.z - prevZ);
  state.totalDistance += moved;
  state.isMoving = moved > 1e-4;
  if (input.lockedTargetPos && (input.lungeSpeed ?? 0) <= 0.01) {
    // Target-locked combat stance: hero smoothly faces locked enemy on XZ, never turning back while orbiting
    const tdx = input.lockedTargetPos.x - state.x;
    const tdz = input.lockedTargetPos.z - state.z;
    if (tdx * tdx + tdz * tdz > 0.01) {
      const faceYaw = Math.atan2(tdx, tdz);
      const delta = normalizeAngleDelta(state.yaw, faceYaw);
      state.yaw += delta * (1 - Math.exp(-tuning.turnSpeed * 1.45 * dt));
    }
    if (state.isMoving && state.isGrounded) {
      state.gaitPhase += moved * 2.4;
    }
  } else if (input.moveTowardDir && len > 1e-4 && (input.lungeSpeed ?? 0) <= 0.01) {
    // LMB+RMB cursor-directed run: hero turns cleanly toward cursor XZ direction
    const cursorYaw = Math.atan2(ix, iz);
    const delta = normalizeAngleDelta(state.yaw, cursorYaw);
    state.yaw += delta * (1 - Math.exp(-tuning.turnSpeed * 1.45 * dt));
    if (state.isMoving && state.isGrounded) {
      state.gaitPhase += moved * 2.4;
    }
  } else if (
    (input.faceCameraOnRightMouse || (input.steerWithCamera && len > 1e-4)) &&
    (input.lungeSpeed ?? 0) <= 0.01
  ) {
    // WoW-style RMB steering: Voymir turns smoothly to camera horizontal heading (even standing on RMB-only)
    const delta = normalizeAngleDelta(state.yaw, camYaw);
    state.yaw += delta * (1 - Math.exp(-tuning.turnSpeed * 1.45 * dt));
    if (state.isMoving && state.isGrounded) {
      state.gaitPhase += moved * 2.4;
    }
  } else if (state.isMoving && (input.lungeSpeed ?? 0) <= 0.01) {
    if (state.isGrounded) {
      state.gaitPhase += moved * 2.4;
    }
    // Only face intended movement vector when active intent exists; never let obstacle pushouts spin hero yaw
    if (len > 1e-4 && Math.abs(turnInput) <= 1e-4 && input.forward >= -0.05) {
      const desiredYaw = Math.atan2(ix, iz);
      const delta = normalizeAngleDelta(state.yaw, desiredYaw);
      state.yaw += delta * (1 - Math.exp(-tuning.turnSpeed * dt));
    }
  }

  return { dashed, jumped, landed, impactSpeed, moved };
}
