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

/**
 * Computes a small vertical pelvis dip (m) so biped feet remain planted on steep slopes
 * instead of hovering on the downhill side.
 */
export function computeTerrainSlopeDip(
  groundHeightAt: (x: number, z: number) => number,
  x: number,
  z: number,
  yaw: number,
  strideSpan = 0.42,
): number {
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const centerH = groundHeightAt(x, z);
  const frontH = groundHeightAt(x + sinY * strideSpan, z + cosY * strideSpan);
  const backH = groundHeightAt(x - sinY * strideSpan, z - cosY * strideSpan);
  const minFootH = Math.min(frontH, backH);
  const drop = centerH - minFootH;
  if (drop <= 0.015) return 0;
  return Math.min(0.14, drop * 0.52);
}

export interface GaitBiomechanics {
  runBlend: number;       // 0 = idle, ~0.5 = walk, 1.0 = sprint/dash
  turnBank: number;       // lateral torso roll (rad) proportional to angular turn rate
  strideBounce: number;   // vertical pelvis bounce
  pelvisTwist: number;    // yaw counter-rotation of hips vs chest
  chestTwist: number;     // yaw counter-rotation of ribcage
  anklePush: number;      // plantar/dorsiflexion offset for lead/trail feet
}

export function computeGaitBiomechanics(
  opts: {
    speed: number;
    walkSpeed: number;
    isMoving: boolean;
    isDashing: boolean;
    isGrounded: boolean;
    gaitPhase: number;
    turnRateRadPerSec: number;
    breath: number;
  },
  out: GaitBiomechanics = {
    runBlend: 0,
    turnBank: 0,
    strideBounce: 0,
    pelvisTwist: 0,
    chestTwist: 0,
    anklePush: 0,
  },
): GaitBiomechanics {
  const normSpeed = opts.isMoving ? Math.min(1.35, opts.speed / Math.max(0.5, opts.walkSpeed)) : 0;
  const runBlend = opts.isDashing ? 1.25 : opts.isMoving ? Math.min(1, normSpeed) : 0;
  const groundedWeight = opts.isGrounded ? 1 : 0.2;

  const strideSin = Math.sin(opts.gaitPhase);
  const rawCos = Math.cos(opts.gaitPhase);
  const strideCos = Math.abs(rawCos);

  const clampedTurn = Math.max(-5.5, Math.min(5.5, opts.turnRateRadPerSec));
  const turnBank = clampedTurn * 0.036 * (0.35 + 0.65 * Math.min(1, runBlend));

  const strideBounce = !opts.isGrounded
    ? 0
    : opts.isMoving
      ? (strideCos * 0.056 - 0.014) * Math.min(1.1, runBlend)
      : opts.breath * 0.012;

  const pelvisTwist = opts.isMoving ? strideSin * 0.11 * Math.min(1.1, runBlend) * groundedWeight : 0;
  const chestTwist = -pelvisTwist * 0.85;
  const anklePush = opts.isMoving && opts.isGrounded ? rawCos * 0.28 * Math.min(1, runBlend) : 0;

  out.runBlend = runBlend;
  out.turnBank = turnBank;
  out.strideBounce = strideBounce;
  out.pelvisTwist = pelvisTwist;
  out.chestTwist = chestTwist;
  out.anklePush = anklePush;
  return out;
}

/**
 * Returns 0 (open) .. 1 (fully closed) periodic natural blink curve.
 * Period varies smoothly per actor seed so NPCs and Hero never blink in lockstep.
 */
export function evaluateEyelidBlink(
  elapsed: number,
  seedOffset = 0,
  combatSquint = 0,
  out: { topDrop: number; bottomLift: number } = { topDrop: 0, bottomLift: 0 },
): {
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
  out.topDrop = Math.min(1, blink * 0.92 + squint * 0.72);
  out.bottomLift = Math.min(0.8, blink * 0.52 + squint * 0.48);
  return out;
}

/**
 * Natural syllabic jaw/lip articulation factor (0..1) when an NPC or Hero speaks.
 */
export function evaluateLipSpeech(
  elapsed: number,
  isSpeaking: boolean,
  phaseOffset = 0,
  out: { jawOpen: number; lipSpread: number } = { jawOpen: 0, lipSpread: 0 },
): {
  jawOpen: number;
  lipSpread: number;
} {
  if (!isSpeaking) {
    out.jawOpen = 0;
    out.lipSpread = 0;
    return out;
  }
  const t = elapsed + phaseOffset;
  const syllable = Math.max(0, Math.sin(t * 11.4) * 0.6 + Math.sin(t * 17.8) * 0.4);
  const cadence = 0.45 + 0.55 * Math.max(0, Math.sin(t * 2.7 + 0.4));
  out.jawOpen = Math.min(1, syllable * cadence);
  out.lipSpread = 0.2 + 0.8 * Math.abs(Math.cos(t * 6.9));
  return out;
}

export interface FullBodyMotionInput {
  elapsed: number;
  runBlend: number;
  gaitPhase: number;
  isMoving: boolean;
  isDashing: boolean;
  isGrounded: boolean;
  vy: number;
  waterDepth: number;
  breath: number;
  turnBank: number;
  attackPhase: 'idle' | 'startup' | 'active' | 'recovery';
  attackHeavy: boolean;
  comboIndex: number;
  castingSign: string | null;
  activeAbility: string | null;
  currentStance: 'idle' | 'svarog' | 'silver_ready' | 'steel_ready';
  hurtFlash: boolean;
}

export interface FullBodyMotionOutput {
  lumbarPitch: number;
  lumbarYaw: number;
  lumbarRoll: number;
  chestPitch: number;
  chestYaw: number;
  clavicleRaiseL: number;
  clavicleRaiseR: number;
  clavicleProtractL: number;
  clavicleProtractR: number;
  toeBendL: number;
  toeBendR: number;
  flightFactor: number;
  flightWingSpread: number;
  flightPitch: number;
  swimFactor: number;
  swimStroke: number;
  swimKick: number;
  fencingFactor: number;
  wristTwistR: number;
  rangedAimFactor: number;
  rangedTriggerCurl: number;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export function computeFullBodyMotion(
  opts: FullBodyMotionInput,
  out: FullBodyMotionOutput = {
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
  },
): FullBodyMotionOutput {
  const strideSin = Math.sin(opts.gaitPhase);
  const strideCos = Math.cos(opts.gaitPhase);

  // Aerial flight/jump poise: vy > 0 rises cleanly; near apex opens arm wing spread; vy < 0 braces for cushion landing
  const flightFactor = opts.isGrounded ? 0 : 1;
  const vyNorm = Math.max(-1, Math.min(1, opts.vy / 8.5));
  const flightWingSpread = flightFactor * (0.42 + (1 - Math.abs(vyNorm)) * 0.36);
  const flightPitch = flightFactor * (-vyNorm * 0.14 + 0.06);

  // Creek wading / swimming blend based on waterDepth (m below WATER_LEVEL)
  const swimFactor = opts.isGrounded ? clamp01((opts.waterDepth - 0.04) / 0.34) : 0;
  const swimSpeedFreq = opts.isMoving ? 4.4 : 2.1;
  const swimStroke = swimFactor > 0.02 ? Math.sin(opts.elapsed * swimSpeedFreq) : 0;
  const swimKick = swimFactor > 0.02 ? Math.sin(opts.elapsed * (swimSpeedFreq * 1.45)) * swimFactor : 0;

  // Fencing vs Ranged casting classification
  const isFencingAction =
    opts.attackPhase !== 'idle' ||
    opts.activeAbility === 'lunge' ||
    opts.activeAbility === 'whirlwind' ||
    opts.currentStance === 'silver_ready' ||
    opts.currentStance === 'steel_ready';
  const isRangedAction =
    Boolean(opts.castingSign) ||
    opts.currentStance === 'svarog' ||
    opts.activeAbility === 'perun' ||
    opts.activeAbility === 'nav_ritual';

  const fencingFactor = isFencingAction ? 1 : 0;
  const rangedAimFactor = isRangedAction ? 1 : 0;

  // Multi-segment lumbar -> thoracic spine mechanics
  const strideLumbarTwist = opts.isMoving ? strideSin * 0.065 * Math.min(1.1, opts.runBlend) : 0;
  const swimPitch = swimFactor * (opts.isMoving ? 0.24 : 0.07);
  const hurtRecoil = opts.hurtFlash ? -0.18 : 0;

  out.lumbarPitch =
    (opts.isDashing ? 0.2 : opts.isMoving ? 0.04 + opts.runBlend * 0.08 : 0.01) +
    swimPitch * 0.55 +
    flightPitch * 0.45 +
    hurtRecoil * 0.5;
  out.lumbarYaw = strideLumbarTwist;
  out.lumbarRoll = opts.turnBank * 0.45 + (swimFactor > 0.1 && opts.isMoving ? swimStroke * 0.05 : 0);

  out.chestPitch =
    opts.breath * 0.018 +
    (opts.isDashing ? 0.18 : opts.isMoving ? 0.03 + opts.runBlend * 0.05 : 0) +
    swimPitch * 0.45 +
    flightPitch * 0.55 +
    hurtRecoil * 0.5;

  const comboStep = ((opts.comboIndex % 3) + 3) % 3;
  const comboDir = comboStep === 1 ? -1 : 1;
  const comboTorque = comboStep === 2 ? 1.28 : 1.0;
  let combatChestYaw = 0;
  if (opts.attackPhase === 'startup') combatChestYaw = -0.28 * comboDir * comboTorque - (opts.attackHeavy ? 0.14 : 0);
  else if (opts.attackPhase === 'active') combatChestYaw = 0.34 * comboDir * comboTorque + (opts.attackHeavy ? 0.16 : 0);
  else if (opts.activeAbility === 'lunge') combatChestYaw = -0.24;
  out.chestYaw = -strideLumbarTwist * 1.15 + combatChestYaw;

  // Scapula / Clavicle elevation & protraction
  let clavRaiseL = opts.breath * 0.025 + flightWingSpread * 0.16;
  let clavRaiseR = opts.breath * 0.025 + flightWingSpread * 0.16;
  let clavProL = 0;
  let clavProR = 0;

  if (opts.attackPhase === 'startup') {
    clavRaiseR += 0.18 + (opts.attackHeavy ? 0.08 : 0);
    clavProR -= 0.16 * comboDir;
    clavProL += 0.1;
  } else if (opts.attackPhase === 'active') {
    clavRaiseR += 0.08 + (comboStep === 2 ? 0.06 : 0);
    clavProR += 0.22 * comboDir;
    clavProL -= 0.08;
  } else if (opts.activeAbility === 'lunge') {
    clavProR += 0.28;
    clavRaiseR += 0.1;
    clavProL -= 0.18;
  } else if (opts.activeAbility === 'whirlwind') {
    clavRaiseL += 0.18;
    clavRaiseR += 0.18;
  } else if (isRangedAction) {
    clavRaiseL += 0.16;
    clavProL += 0.22;
    clavProR -= 0.1;
  } else if (swimFactor > 0.15) {
    const strokeSpread = (swimStroke * 0.5 + 0.5) * swimFactor;
    clavRaiseL += 0.1 * swimFactor;
    clavRaiseR += 0.1 * swimFactor;
    clavProL += (0.18 - strokeSpread * 0.28) * swimFactor;
    clavProR += (0.18 - strokeSpread * 0.28) * swimFactor;
  }

  out.clavicleRaiseL = clavRaiseL;
  out.clavicleRaiseR = clavRaiseR;
  out.clavicleProtractL = clavProL;
  out.clavicleProtractR = clavProR;

  // Forefoot toe-off push & landing cushion
  const pushL = opts.isMoving && opts.isGrounded ? Math.max(0, -strideSin) * (0.28 + opts.runBlend * 0.34) : 0;
  const pushR = opts.isMoving && opts.isGrounded ? Math.max(0, strideSin) * (0.28 + opts.runBlend * 0.34) : 0;
  const heelStrikeL = opts.isMoving && opts.isGrounded ? Math.max(0, strideCos) * 0.14 : 0;
  const heelStrikeR = opts.isMoving && opts.isGrounded ? Math.max(0, -strideCos) * 0.14 : 0;
  out.toeBendL = !opts.isGrounded ? 0.32 : Math.max(-0.18, pushL - heelStrikeL * 0.45);
  out.toeBendR = !opts.isGrounded ? 0.22 : Math.max(-0.18, pushR - heelStrikeR * 0.45);

  const wristTwistR =
    opts.attackPhase === 'startup'
      ? -0.36 * comboDir * comboTorque
      : opts.attackPhase === 'active'
        ? 0.48 * comboDir * comboTorque
        : opts.activeAbility === 'lunge'
          ? 0.42
          : opts.currentStance === 'silver_ready' || opts.currentStance === 'steel_ready'
            ? 0.14
            : 0;

  const rangedTriggerCurl =
    opts.activeAbility === 'perun' || opts.activeAbility === 'nav_ritual' || opts.castingSign
      ? 0.72 + Math.sin(opts.elapsed * 14) * 0.14
      : opts.currentStance === 'svarog'
        ? 0.22
        : 0;

  out.flightFactor = flightFactor;
  out.flightWingSpread = flightWingSpread;
  out.flightPitch = flightPitch;
  out.swimFactor = swimFactor;
  out.swimStroke = swimStroke;
  out.swimKick = swimKick;
  out.fencingFactor = fencingFactor;
  out.wristTwistR = wristTwistR;
  out.rangedAimFactor = rangedAimFactor;
  out.rangedTriggerCurl = rangedTriggerCurl;
  return out;
}

export interface FacialExpressionInput {
  elapsed: number;
  seedOffset: number;
  isTalking: boolean;
  attackPhase: 'idle' | 'startup' | 'active' | 'recovery';
  attackHeavy: boolean;
  castingSign: string | null;
  activeAbility: string | null;
  hurtFlash: boolean;
  isDashing: boolean;
  isGrounded: boolean;
  waterDepth: number;
  senseActive?: boolean;
}

export interface FacialExpressionOutput {
  topLidDrop: number;
  botLidLift: number;
  eyeSquint: number;
  browFurrow: number;
  browRaise: number;
  jawOpen: number;
  lipSpread: number;
  lipCornerPull: number;
  lipPucker: number;
  irisDilation?: number;
}

const _blinkScratch = { topDrop: 0, bottomLift: 0 };
const _speechScratch = { jawOpen: 0, lipSpread: 0 };

export function evaluateFacialExpression(
  input: FacialExpressionInput,
  out: FacialExpressionOutput = {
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
  },
): FacialExpressionOutput {
  const isFierce =
    input.attackPhase !== 'idle' ||
    Boolean(input.castingSign) ||
    Boolean(input.activeAbility) ||
    input.isDashing;
  const isExerting =
    (input.attackHeavy && input.attackPhase === 'active') ||
    input.activeAbility === 'whirlwind' ||
    input.activeAbility === 'lunge' ||
    input.waterDepth > 0.28;

  const combatSquint = input.hurtFlash ? 0.42 : isFierce ? 0.28 : input.waterDepth > 0.2 ? 0.16 : 0;
  const blink = evaluateEyelidBlink(input.elapsed, input.seedOffset, combatSquint, _blinkScratch);
  const speech = evaluateLipSpeech(input.elapsed, input.isTalking, input.seedOffset * 0.7, _speechScratch);

  const talkBrowPulse = input.isTalking ? Math.max(0, Math.sin(input.elapsed * 3.1 + input.seedOffset)) * 0.42 : 0;
  const airAlert = !input.isGrounded ? 0.35 : 0;

  out.topLidDrop = input.hurtFlash ? Math.min(1, blink.topDrop + 0.35) : !input.isGrounded ? Math.max(0, blink.topDrop * 0.45) : blink.topDrop;
  out.botLidLift = blink.bottomLift;
  out.eyeSquint = combatSquint;
  out.browFurrow = input.hurtFlash ? 0.85 : isFierce ? 0.72 : input.senseActive ? 0.38 : 0.12;
  out.browRaise = Math.min(1, talkBrowPulse + airAlert);
  out.jawOpen = input.isTalking
    ? speech.jawOpen
    : input.hurtFlash
      ? 0.72
      : isExerting
        ? 0.46
        : !input.isGrounded
          ? 0.14
          : 0;
  out.lipSpread = input.isTalking ? speech.lipSpread : input.hurtFlash ? 0.65 : isExerting ? 0.55 : 0;
  out.lipCornerPull = input.isTalking ? 0.3 + speech.lipSpread * 0.35 : isExerting || input.hurtFlash ? -0.42 : 0.08;
  out.lipPucker = input.isTalking ? Math.max(0, 1 - speech.lipSpread) * 0.45 : isFierce && !isExerting ? 0.25 : 0;
  out.irisDilation = input.senseActive ? 0.85 : isFierce || input.hurtFlash ? 0.55 : 0;
  return out;
}

