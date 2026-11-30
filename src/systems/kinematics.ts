export function wrapAngleRad(angle: number): number {
  let d = angle % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export interface GaitBiomechanics {
  runBlend: number;       // 0 = idle, ~0.5 = walk, 1.0 = sprint/dash
  turnBank: number;       // lateral torso roll (rad) proportional to angular turn rate
  strideBounce: number;   // vertical pelvis bounce
  pelvisTwist: number;    // yaw counter-rotation of hips vs chest
  chestTwist: number;     // yaw counter-rotation of ribcage
  anklePush: number;      // plantar/dorsiflexion offset for lead/trail feet
}

export function computeGaitBiomechanics(opts: {
  speed: number;
  walkSpeed: number;
  isMoving: boolean;
  isDashing: boolean;
  isGrounded: boolean;
  gaitPhase: number;
  turnRateRadPerSec: number;
  breath: number;
}): GaitBiomechanics {
  const normSpeed = opts.isMoving ? Math.min(1.35, opts.speed / Math.max(0.5, opts.walkSpeed)) : 0;
  const runBlend = opts.isDashing ? 1.25 : opts.isMoving ? Math.min(1, normSpeed) : 0;
  const groundedWeight = opts.isGrounded ? 1 : 0.2;

  const strideSin = Math.sin(opts.gaitPhase);
  const strideCos = Math.abs(Math.cos(opts.gaitPhase));

  const clampedTurn = Math.max(-5.5, Math.min(5.5, opts.turnRateRadPerSec));
  const turnBank = clampedTurn * 0.036 * (0.35 + 0.65 * Math.min(1, runBlend));

  const strideBounce = !opts.isGrounded
    ? 0
    : opts.isMoving
      ? (strideCos * 0.056 - 0.014) * Math.min(1.1, runBlend)
      : opts.breath * 0.012;

  const pelvisTwist = opts.isMoving ? strideSin * 0.11 * Math.min(1.1, runBlend) * groundedWeight : 0;
  const chestTwist = -pelvisTwist * 0.85;
  const anklePush = opts.isMoving && opts.isGrounded ? Math.cos(opts.gaitPhase) * 0.28 * Math.min(1, runBlend) : 0;

  return {
    runBlend,
    turnBank,
    strideBounce,
    pelvisTwist,
    chestTwist,
    anklePush,
  };
}

/**
 * Returns 0 (open) .. 1 (fully closed) periodic natural blink curve.
 * Period varies smoothly per actor seed so NPCs and Hero never blink in lockstep.
 */
export function evaluateEyelidBlink(elapsed: number, seedOffset = 0, combatSquint = 0): {
  topDrop: number;
  bottomLift: number;
} {
  const period = 3.8 + (Math.abs(Math.sin(seedOffset * 7.13)) * 1.4);
  const localT = (elapsed + seedOffset * 1.9) % period;
  let blink = 0;
  if (localT < 0.16) {
    // Asymmetric close (fast) -> open (slightly slower)
    const u = localT / 0.16;
    blink = u < 0.42 ? u / 0.42 : 1 - (u - 0.42) / 0.58;
  }
  const squint = Math.max(0, Math.min(0.45, combatSquint));
  return {
    topDrop: Math.min(1, blink * 0.92 + squint * 0.72),
    bottomLift: Math.min(0.8, blink * 0.52 + squint * 0.48),
  };
}

/**
 * Natural syllabic jaw/lip articulation factor (0..1) when an NPC or Hero speaks.
 */
export function evaluateLipSpeech(elapsed: number, isSpeaking: boolean, phaseOffset = 0): {
  jawOpen: number;
  lipSpread: number;
} {
  if (!isSpeaking) {
    return { jawOpen: 0, lipSpread: 0 };
  }
  const t = elapsed + phaseOffset;
  const syllable = Math.max(0, Math.sin(t * 11.4) * 0.6 + Math.sin(t * 17.8) * 0.4);
  const cadence = 0.45 + 0.55 * Math.max(0, Math.sin(t * 2.7 + 0.4));
  const jawOpen = Math.min(1, syllable * cadence);
  const lipSpread = 0.2 + 0.8 * Math.abs(Math.cos(t * 6.9));
  return { jawOpen, lipSpread };
}
