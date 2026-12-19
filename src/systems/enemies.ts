import type { DifficultyId } from '../core/events';
import type { SeededRng } from '../core/rng';
import enemiesTuning from '../data/enemiesTuning.json';
import signsTuning from '../data/signsTuning.json';
import { computeBladeDamage, type CombatState, type EnemyGenus } from './combat';
import type { ProceduralContract, SlavicBeastKind } from './contractGen';
import type { SignsState } from './signs';

export type EnemyKind = 'drowner' | 'upyr' | 'bandit' | 'leshy';
export type EnemyAiPhase = 'idle' | 'chase' | 'flank' | 'windup' | 'active' | 'recovery' | 'staggered' | 'dying';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  genus: EnemyGenus;
  isBoss: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  phase: EnemyAiPhase;
  phaseTimer: number;
  burnTimer: number;
  burnDps: number;
  slowTimer: number;
  vulnerableTimer: number;
  hitFlashTimer: number;
  telegraphX: number;
  telegraphZ: number;
  telegraphRadius: number;
  telegraphProgress: number;
  flankSign: number;
  hasBlockedFront: boolean;
  guardStrain?: number;
  bossPhase2: boolean;
  koFade: number;
  respawnTimer: number;
  silverDrop: number;
  homeX: number;
  homeZ: number;
  stridePhase: number;
  moveSpeed: number;
  turnDelta: number;
  isTurningInPlace: boolean;
  nonHostile?: boolean;
  pacified?: boolean;
  isBarrowBoss?: boolean;
  contractId?: string;
  contractBeastKind?: SlavicBeastKind;
  immuneToMelee?: boolean;
}

export interface EnemyStepEvents {
  telegraphed: { kind: EnemyKind; x: number; z: number }[];
  hitsOnHero: { damage: number; x: number; z: number; heavy: boolean }[];
  killed: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[];
  bossPhase2Triggered: { x: number; z: number } | null;
}

export function createEnemyStepEvents(): EnemyStepEvents {
  return { telegraphed: [], hitsOnHero: [], killed: [], bossPhase2Triggered: null };
}

function makeEnemy(
  id: string,
  kind: EnemyKind,
  x: number,
  z: number,
  yaw: number,
  difficulty: DifficultyId,
  heightAt: (x: number, z: number) => number,
): EnemyEntity {
  const cfg = enemiesTuning.archetypes[kind];
  const d = enemiesTuning.difficulty[difficulty];
  const maxHp = Math.round(cfg.maxHp * d.hpMult);
  return {
    id,
    kind,
    genus: cfg.genus as EnemyGenus,
    isBoss: kind === 'leshy',
    x,
    y: heightAt(x, z),
    z,
    vx: 0,
    vz: 0,
    yaw,
    hp: maxHp,
    maxHp,
    phase: 'idle',
    phaseTimer: 0,
    burnTimer: 0,
    burnDps: 0,
    slowTimer: 0,
    vulnerableTimer: 0,
    hitFlashTimer: 0,
    telegraphX: x,
    telegraphZ: z,
    telegraphRadius: cfg.telegraphRadius,
    telegraphProgress: 0,
    flankSign: id.endsWith('1') ? -1 : 1,
    hasBlockedFront: kind === 'bandit',
    guardStrain: 0,
    bossPhase2: false,
    koFade: 1,
    respawnTimer: 0,
    silverDrop: cfg.silverDrop,
    homeX: x,
    homeZ: z,
    stridePhase: 0,
    moveSpeed: 0,
    turnDelta: 0,
    isTurningInPlace: false,
  };
}

export function createInitialEnemies(
  difficulty: DifficultyId,
  heightAt: (x: number, z: number) => number,
): EnemyEntity[] {
  return [
    makeEnemy('upyr_1', 'upyr', -2.4, -11.4, 0.45, difficulty, heightAt),
    makeEnemy('upyr_2', 'upyr', -0.9, -12.8, 0.18, difficulty, heightAt),
    makeEnemy('upyr_3', 'upyr', -3.9, -13.1, 0.65, difficulty, heightAt),
    makeEnemy('drowner_1', 'drowner', 6.8, 1.8, -1.9, difficulty, heightAt),
    makeEnemy('drowner_2', 'drowner', 7.9, -6.5, -2.1, difficulty, heightAt),
    makeEnemy('bandit_1', 'bandit', -8.6, 5.2, 1.1, difficulty, heightAt),
    makeEnemy('leshy_boss', 'leshy', 5.4, -13.5, -0.42, difficulty, heightAt),
    makeEnemy('drowner_outer_e', 'drowner', 24.5, -8.5, -1.7, difficulty, heightAt),
    makeEnemy('upyr_outer_w', 'upyr', -25.0, 10.5, 1.3, difficulty, heightAt),
    makeEnemy('bandit_outer_n', 'bandit', -15.5, -31.5, 0.5, difficulty, heightAt),
    makeEnemy('drowner_outer_se', 'drowner', 30.0, 18.0, -2.4, difficulty, heightAt),
  ];
}

export function spawnEndlessWave(
  difficulty: DifficultyId,
  waveIndex: number,
  rng: SeededRng,
  heightAt: (x: number, z: number) => number,
): EnemyEntity[] {
  const list: EnemyEntity[] = [];
  const count = Math.min(6, 3 + waveIndex);
  for (let i = 0; i < count; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const rad = rng.range(14, 30);
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad - 4;
    const roll = rng.next();
    const kind: EnemyKind = roll < 0.35 ? 'drowner' : roll < 0.72 ? 'upyr' : 'bandit';
    list.push(makeEnemy(`wave_${waveIndex}_${i}`, kind, x, z, angle + Math.PI, difficulty, heightAt));
  }
  if (waveIndex % 2 === 0) {
    list.push(makeEnemy(`leshy_w${waveIndex}`, 'leshy', 5.4, -14.2, -0.4, difficulty, heightAt));
  }
  return list;
}

export function spawnBarrowGuardian(
  difficulty: DifficultyId,
  heightAt: (x: number, z: number) => number,
): EnemyEntity {
  const e = makeEnemy('barrow_guardian', 'upyr', -6.8, -12.4, 0.35, difficulty, heightAt);
  const diff = enemiesTuning.difficulty[difficulty];
  const cfg = enemiesTuning.archetypes.upyr;
  const maxHp = Math.round(cfg.maxHp * 3.1 * diff.hpMult);
  e.isBoss = true;
  e.isBarrowBoss = true;
  e.hp = maxHp;
  e.maxHp = maxHp;
  e.silverDrop = 160;
  e.telegraphRadius = 2.6;
  e.phase = 'chase';
  return e;
}

export function spawnContractLairBeasts(
  contract: ProceduralContract,
  difficulty: DifficultyId,
  heightAt: (x: number, z: number) => number,
): EnemyEntity[] {
  const tierScale = 1 + Math.max(0, contract.tier - 1) * 0.28;
  const kind = contract.beastKind;
  const lx = contract.lairX;
  const lz = contract.lairZ;
  const out: EnemyEntity[] = [];

  const makeBeast = (suffix: string, baseKind: EnemyKind, ox: number, oz: number, hpMult: number, silverBonus: number): EnemyEntity => {
    const e = makeEnemy(`ct_${contract.id}_${suffix}`, baseKind, lx + ox, lz + oz, Math.atan2(-ox, -oz), difficulty, heightAt);
    e.maxHp = Math.round(e.maxHp * hpMult * tierScale);
    e.hp = e.maxHp;
    e.silverDrop = Math.round((e.silverDrop + silverBonus) * tierScale);
    e.contractId = contract.id;
    e.contractBeastKind = kind;
    e.phase = 'chase';
    return e;
  };

  if (kind === 'upyr') {
    out.push(makeBeast('alpha', 'upyr', 0, 0, 1.45, 25));
  } else if (kind === 'forest_wolf') {
    out.push(makeBeast('alpha', 'upyr', -1.8, 0.8, 1.25, 20));
    out.push(makeBeast('mate', 'upyr', 2.0, -1.2, 0.9, 12));
  } else if (kind === 'vodyanoy') {
    out.push(makeBeast('sire', 'drowner', 0, 0, 1.6, 30));
  } else if (kind === 'mavka') {
    const m = makeBeast('veil', 'drowner', 0.4, -0.5, 1.35, 24);
    m.hasBlockedFront = true;
    out.push(m);
  } else if (kind === 'feather_flock') {
    out.push(makeBeast('g1', 'upyr', -2.1, -1.0, 0.85, 15));
    out.push(makeBeast('g2', 'drowner', 2.1, 1.0, 0.85, 15));
  } else {
    // fox_law bailiff / guard
    const f = makeBeast('bailiff', 'bandit', 0, 0, 1.4, 28);
    f.hasBlockedFront = true;
    out.push(f);
  }
  return out;
}

export function spawnBarrowEchoGuardian(
  difficulty: DifficultyId,
  heightAt: (x: number, z: number) => number,
): EnemyEntity {
  const e = makeEnemy('barrow_echo_guard', 'upyr', -85.5, -108.8, 0.55, difficulty, heightAt);
  const diff = enemiesTuning.difficulty[difficulty];
  const cfg = enemiesTuning.archetypes.upyr;
  const maxHp = Math.round(cfg.maxHp * 2.1 * diff.hpMult);
  e.isBoss = true;
  e.isBarrowBoss = true;
  e.immuneToMelee = true;
  e.hp = maxHp;
  e.maxHp = maxHp;
  e.silverDrop = 140;
  e.telegraphRadius = 2.8;
  e.phase = 'idle';
  return e;
}

export function stepEnemies(
  enemies: EnemyEntity[],
  heroX: number,
  heroY: number,
  heroZ: number,
  difficulty: DifficultyId,
  dt: number,
  heightAt: (x: number, z: number) => number,
  combat: CombatState,
  signs: SignsState,
  _shrineBuffTimer: number,
  arenaRadius: number,
  endlessMode: boolean,
  outEvents?: EnemyStepEvents,
): EnemyStepEvents {
  const events: EnemyStepEvents = outEvents ?? createEnemyStepEvents();
  if (outEvents) {
    outEvents.telegraphed.length = 0;
    outEvents.hitsOnHero.length = 0;
    outEvents.killed.length = 0;
    outEvents.bossPhase2Triggered = null;
  }
  const diff = enemiesTuning.difficulty[difficulty];
  const invDt = 1 / Math.max(1e-4, dt);
  const maxArenaR = arenaRadius - 1.2;
  const maxArenaRSq = maxArenaR * maxArenaR;
  const exp8 = Math.exp(-8 * dt);
  const calmTurnBlend = 1 - Math.exp(-4.0 * dt);
  const exp7 = Math.exp(-7 * dt);
  const exp9 = Math.exp(-9 * dt);
  const patrolTurnBlend = 1 - Math.exp(-5.5 * dt);
  const patrolVelBlend = 1 - Math.exp(-6 * dt);
  const decelBoss = Math.exp(-4.5 * dt);
  const decelNorm = Math.exp(-8.5 * dt);
  const turnBlendBoss = 1 - Math.exp(-4.8 * dt);
  const turnBlendNorm = 1 - Math.exp(-7.8 * dt);
  const inertiaBlendBoss = 1 - Math.exp(-4.2 * dt);
  const inertiaBlendNorm = 1 - Math.exp(-9.5 * dt);
  const navAggroBonus = combat.navMark > 60 ? 2.5 : 0;
  const trapCount = signs.traps.length;
  let cachedHeroGroundY: number | null = null;

  // Count currently committed attackers against token budget
  let activeTokens = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp > 0 && (e.phase === 'windup' || e.phase === 'active')) {
      activeTokens++;
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);

    if (e.pacified) {
      e.phase = 'idle';
      e.koFade = Math.max(0, e.koFade - dt * 1.4);
      e.vx *= exp8;
      e.vz *= exp8;
      e.moveSpeed = 0;
      continue;
    }

    if (e.hp <= 0) {
      e.phase = 'dying';
      e.koFade = Math.max(0, e.koFade - dt * 2.4);
      if (endlessMode && !e.isBoss && e.koFade <= 0) {
        e.respawnTimer += dt;
        if (e.respawnTimer >= 16) {
          const maxHp = Math.round(enemiesTuning.archetypes[e.kind].maxHp * diff.hpMult);
          e.hp = maxHp;
          e.maxHp = maxHp;
          e.x = e.homeX;
          e.z = e.homeZ;
          e.y = heightAt(e.x, e.z);
          e.koFade = 1;
          e.respawnTimer = 0;
          e.phase = 'idle';
        }
      }
      continue;
    }

    if (e.nonHostile) {
      e.phase = 'idle';
      e.vx *= exp8;
      e.vz *= exp8;
      e.moveSpeed = 0;
      const dxCalm = heroX - e.x;
      const dzCalm = heroZ - e.z;
      if (dxCalm * dxCalm + dzCalm * dzCalm <= 64.0) {
        const calmYaw = Math.atan2(dxCalm, dzCalm);
        let yDiff = (calmYaw - e.yaw) % (Math.PI * 2);
        if (yDiff > Math.PI) yDiff -= Math.PI * 2;
        if (yDiff < -Math.PI) yDiff += Math.PI * 2;
        e.yaw += yDiff * calmTurnBlend;
      }
      continue;
    }

    // Burn DoT from Svarog
    if (e.burnTimer > 0) {
      e.burnTimer -= dt;
      e.hp -= e.burnDps * dt;
      if (e.hp <= 0) {
        e.hp = 0;
        events.killed.push({
          id: e.id,
          kind: e.kind,
          x: e.x,
          z: e.z,
          silver: e.silverDrop,
          isBoss: e.isBoss,
        });
        continue;
      }
    }

    // Mara frost traps
    let trapped = false;
    for (let tIdx = 0; tIdx < trapCount; tIdx++) {
      const trap = signs.traps[tIdx];
      const tdx = e.x - trap.x;
      const tdz = e.z - trap.z;
      if (tdx * tdx + tdz * tdz <= trap.radius * trap.radius) {
        trapped = true;
        e.slowTimer = Math.max(e.slowTimer, 0.35);
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 0.35);
        const maraMult = e.genus === 'monster' ? 1.35 : 1.0;
        e.hp -= signsTuning.mara.tickDamage * maraMult * dt;
        if (e.hp <= 0) {
          e.hp = 0;
          events.killed.push({
            id: e.id,
            kind: e.kind,
            x: e.x,
            z: e.z,
            silver: e.silverDrop,
            isBoss: e.isBoss,
          });
          break;
        }
      }
    }
    if (e.hp <= 0) continue;

    e.slowTimer = Math.max(0, e.slowTimer - dt);
    const slowMult = e.slowTimer > 0 || trapped ? signsTuning.mara.slowFactor : 1.0;

    if (e.isBoss && !e.bossPhase2 && e.hp <= e.maxHp * 0.52) {
      e.bossPhase2 = true;
      e.vulnerableTimer = 1.4;
      events.bossPhase2Triggered = { x: e.x, z: e.z };
    }

    if (e.phase === 'staggered') {
      e.phaseTimer -= dt;
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.vx *= exp7;
      e.vz *= exp7;
      e.y = heightAt(e.x, e.z);
      if (e.phaseTimer <= 0) {
        e.phase = 'chase';
      }
      continue;
    }

    const cfg = enemiesTuning.archetypes[e.kind];

    if (e.phase === 'windup') {
      const dx = heroX - e.x;
      const dz = heroZ - e.z;
      const targetYaw = Math.atan2(dx, dz);
      e.phaseTimer -= dt;
      const totalWindup = cfg.windup * diff.telegraphScale * (e.bossPhase2 ? 0.85 : 1);
      e.telegraphProgress = Math.min(1, 1 - e.phaseTimer / Math.max(0.1, totalWindup));
      e.yaw = targetYaw;
      if (e.phaseTimer <= 0) {
        e.phase = 'active';
        e.phaseTimer = cfg.active;
        // Lunging enemies commit forward toward the telegraph point
        const distSq = dx * dx + dz * dz;
        if (distSq > 0.0625) {
          const dist = Math.sqrt(distSq);
          const lungeDist = e.kind === 'upyr' ? 1.85 : e.kind === 'leshy' ? 1.25 : 0.95;
          const lungeInvActive = lungeDist / Math.max(0.08, cfg.active);
          e.vx = (dx / dist) * lungeInvActive;
          e.vz = (dz / dist) * lungeInvActive;
        }
        // Check hit on hero against telegraph circle (and vertical jump height!)
        const hdx = heroX - e.telegraphX;
        const hdz = heroZ - e.telegraphZ;
        const hitReach = e.telegraphRadius + 0.45;
        if (hdx * hdx + hdz * hdz <= hitReach * hitReach) {
          if (cachedHeroGroundY === null) {
            cachedHeroGroundY = heightAt(heroX, heroZ);
          }
          const heroAirClears = heroY - cachedHeroGroundY > (e.isBoss ? 1.15 : 0.72);
          if (!heroAirClears) {
            const dmg = Math.round(cfg.damage * diff.dmgMult * (e.bossPhase2 ? 1.2 : 1));
            events.hitsOnHero.push({ damage: dmg, x: e.x, z: e.z, heavy: e.isBoss });
          }
        }
      }
      continue;
    }

    if (e.phase === 'active') {
      e.phaseTimer -= dt;
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.vx *= exp9;
      e.vz *= exp9;
      e.y = heightAt(e.x, e.z);
      if (e.phaseTimer <= 0) {
        e.phase = 'recovery';
        e.phaseTimer = cfg.recovery;
        e.vulnerableTimer = Math.max(e.vulnerableTimer, e.isBoss ? 1.1 : 0.65);
        e.telegraphProgress = 0;
      }
      continue;
    }

    if (e.phase === 'recovery') {
      e.phaseTimer -= dt;
      if (e.phaseTimer <= 0) {
        e.phase = 'chase';
      }
      continue;
    }

    // Idle vs Aggro / Archetype movement policies with smooth inertia, turn-in-place & stride-sync
    const prevEx = e.x;
    const prevEz = e.z;
    const dx = heroX - e.x;
    const dz = heroZ - e.z;
    const distSq = dx * dx + dz * dz;
    const aggroR = cfg.aggroRange + navAggroBonus;
    if (distSq > aggroR * aggroR) {
      e.phase = 'idle';
      const hx = e.homeX - e.x;
      const hz = e.homeZ - e.z;
      const hdSq = hx * hx + hz * hz;
      if (hdSq > 3.24) {
        const hd = Math.sqrt(hdSq);
        const patrolYaw = Math.atan2(hx, hz);
        let yDiff = (patrolYaw - e.yaw) % (Math.PI * 2);
        if (yDiff > Math.PI) yDiff -= Math.PI * 2;
        if (yDiff < -Math.PI) yDiff += Math.PI * 2;
        e.turnDelta = yDiff;
        e.isTurningInPlace = Math.abs(yDiff) > Math.PI * 0.48;
        e.yaw += yDiff * patrolTurnBlend;
        const patrolSpd = e.isTurningInPlace ? 0.35 : 1.1;
        e.vx += ((hx / hd) * patrolSpd - e.vx) * patrolVelBlend;
        e.vz += ((hz / hd) * patrolSpd - e.vz) * patrolVelBlend;
      } else {
        e.turnDelta = 0;
        e.isTurningInPlace = false;
        const decel = e.isBoss ? decelBoss : decelNorm;
        e.vx *= decel;
        e.vz *= decel;
      }
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.y = heightAt(e.x, e.z);
      const smx = e.x - prevEx;
      const smz = e.z - prevEz;
      const stepDist = smx === 0 && smz === 0 ? 0 : Math.sqrt(smx * smx + smz * smz);
      e.moveSpeed = stepDist * invDt;
      e.stridePhase += stepDist * (e.isBoss ? 1.5 : 2.6) + (e.isTurningInPlace ? dt * 4.5 : 0);
      continue;
    }

    const dist = Math.sqrt(distSq);
    const targetYaw = Math.atan2(dx, dz);

    // Distinct policies per archetype with turn-in-place & momentum easing
    const waterSpeedBonus = e.contractBeastKind === 'vodyanoy' && e.y <= -0.15 ? 1.28 : 1.0;
    const panicSlow = e.contractBeastKind === 'forest_wolf' && e.burnTimer > 0 ? 0.62 : 1.0;
    const maxMoveSpeed = cfg.speed * diff.speedMult * slowMult * waterSpeedBonus * panicSlow;
    let yawDiff = (targetYaw - e.yaw) % (Math.PI * 2);
    if (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    e.turnDelta = yawDiff;
    e.isTurningInPlace = Math.abs(yawDiff) > Math.PI * 0.5;
    e.yaw += yawDiff * (e.isBoss ? turnBlendBoss : turnBlendNorm);

    let desiredVx = 0;
    let desiredVz = 0;
    if (dist > cfg.attackRange * 0.92) {
      const invSafeDist = 1 / Math.max(0.01, dist);
      let dirX = dx * invSafeDist;
      let dirZ = dz * invSafeDist;
      if (e.kind === 'drowner' && dist < 5.6) {
        e.phase = 'flank';
        const perpX = -dirZ * e.flankSign;
        const perpZ = dirX * e.flankSign;
        dirX = dirX * 0.55 + perpX * 0.82;
        dirZ = dirZ * 0.55 + perpZ * 0.82;
      } else {
        e.phase = 'chase';
      }
      const turnBrake = e.isTurningInPlace ? 0.28 : 1.0;
      desiredVx = dirX * maxMoveSpeed * turnBrake;
      desiredVz = dirZ * maxMoveSpeed * turnBrake;
    } else if (activeTokens < enemiesTuning.maxAttackTokens || e.isBoss) {
      // Commit to telegraphed attack
      activeTokens++;
      e.phase = 'windup';
      e.phaseTimer = cfg.windup * diff.telegraphScale * (e.bossPhase2 ? 0.85 : 1);
      const tStep = Math.min(1.8, dist * 0.75);
      e.telegraphX = e.x + Math.sin(targetYaw) * tStep;
      e.telegraphZ = e.z + Math.cos(targetYaw) * tStep;
      e.telegraphProgress = 0;
      e.vx *= 0.4;
      e.vz *= 0.4;
      e.moveSpeed = 0;
      events.telegraphed.push({ kind: e.kind, x: e.telegraphX, z: e.telegraphZ });
    } else {
      // Orbit calmly while waiting for attack token
      e.phase = 'flank';
      const invSafeDist = 1 / Math.max(0.01, dist);
      const perpX = -(dz * invSafeDist) * e.flankSign;
      const perpZ = (dx * invSafeDist) * e.flankSign;
      desiredVx = perpX * maxMoveSpeed * 0.65;
      desiredVz = perpZ * maxMoveSpeed * 0.65;
    }

    const blend = e.isBoss ? inertiaBlendBoss : inertiaBlendNorm;
    e.vx += (desiredVx - e.vx) * blend;
    e.vz += (desiredVz - e.vz) * blend;
    e.x += e.vx * dt;
    e.z += e.vz * dt;

    const rSq = e.x * e.x + e.z * e.z;
    if (rSq > maxArenaRSq) {
      const s = maxArenaR / Math.sqrt(rSq);
      e.x *= s;
      e.z *= s;
    }
    e.y = heightAt(e.x, e.z);
    const smx = e.x - prevEx;
    const smz = e.z - prevEz;
    const stepMoved = smx === 0 && smz === 0 ? 0 : Math.sqrt(smx * smx + smz * smz);
    e.moveSpeed = stepMoved * invDt;
    e.stridePhase += stepMoved * (e.isBoss ? 1.45 : 2.75) + (e.isTurningInPlace ? dt * 4.8 : 0);
  }

  return events;
}

export function resolveHeroMeleeHits(
  enemies: EnemyEntity[],
  heroX: number,
  heroZ: number,
  heroYaw: number,
  combat: CombatState,
  reach: number,
  baseDamage: number,
  heavy: boolean,
  leshyWardActive = false,
): {
  hits: {
    id: string;
    x: number;
    z: number;
    damage: number;
    crit: boolean;
    genus: EnemyGenus;
    blocked: boolean;
    guardBroken?: boolean;
    finisher: boolean;
    immuneMelee?: boolean;
  }[];
  kills: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[];
} {
  const hits: {
    id: string;
    x: number;
    z: number;
    damage: number;
    crit: boolean;
    genus: EnemyGenus;
    blocked: boolean;
    guardBroken?: boolean;
    finisher: boolean;
    immuneMelee?: boolean;
  }[] = [];
  const kills: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[] = [];

  const hx = Math.sin(heroYaw);
  const hz = Math.cos(heroYaw);
  const isFinisher = !heavy && combat.comboIndex === 2;
  const effectiveReach = isFinisher ? reach + 0.45 : reach;
  const effectiveBase = isFinisher ? Math.round(baseDamage * 1.35) : baseDamage;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0 || combat.swingHitIds.has(e.id)) continue;

    const dx = e.x - heroX;
    const dz = e.z - heroZ;
    const distSq = dx * dx + dz * dz;
    const maxReach = effectiveReach + (e.isBoss ? 0.95 : 0.45);
    if (distSq > maxReach * maxReach) continue;

    const dist = Math.sqrt(distSq);
    const dot = dist > 1e-4 ? (dx / dist) * hx + (dz / dist) * hz : 1;
    if (dot < (heavy || isFinisher ? -0.15 : 0.12) && dist > 1.25) continue;

    combat.swingHitIds.add(e.id);

    // Barrow Bottom / Stove spirit echoes deflect steel & silver until Signs break the seal
    if (e.immuneToMelee) {
      e.hitFlashTimer = 0.08;
      e.nonHostile = false;
      hits.push({
        id: e.id,
        x: e.x,
        z: e.z,
        damage: 0,
        crit: false,
        genus: e.genus,
        blocked: true,
        finisher: false,
        immuneMelee: true,
      });
      continue;
    }

    // Marauder or veiled Mavka blocks frontal light hits unless strained, heavy, finisher, or exposed
    let brokeGuardNow = false;
    if ((e.kind === 'bandit' || e.contractBeastKind === 'mavka') && e.hasBlockedFront && !heavy && !isFinisher && e.vulnerableTimer <= 0 && e.phase !== 'staggered') {
      e.guardStrain = (e.guardStrain ?? 0) + 1;
      if (e.guardStrain < 2) {
        e.hitFlashTimer = 0.08;
        e.vx = (dx / Math.max(0.1, dist)) * 2.2;
        e.vz = (dz / Math.max(0.1, dist)) * 2.2;
        hits.push({ id: e.id, x: e.x, z: e.z, damage: 0, crit: false, genus: e.genus, blocked: true, finisher: false });
        continue;
      }
      brokeGuardNow = true;
      e.guardStrain = 0;
      e.hasBlockedFront = false;
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 2.8);
    }

    const isVuln = e.vulnerableTimer > 0 || e.phase === 'windup' || e.phase === 'recovery';
    const counterReady = combat.counterBuffTimer > 0;
    const res = computeBladeDamage(
      brokeGuardNow ? Math.round(effectiveBase * 0.7) : effectiveBase,
      combat.blade,
      combat.bladeTier,
      e.genus,
      combat.activeOil,
      isVuln,
      counterReady,
    );
    const wardMult = e.isBoss && leshyWardActive ? 0.72 : 1.0;
    const dryVodyanoyMult = e.contractBeastKind === 'vodyanoy' && e.y > -0.15 ? 1.35 : 1.0;
    const finalDmg = Math.max(1, Math.round(res.damage * wardMult * dryVodyanoyMult));
    if (counterReady) {
      combat.counterBuffTimer = 0;
    }
    if (combat.oilCharges > 0) {
      combat.oilCharges--;
      if (combat.oilCharges <= 0) {
        combat.activeOil = 'none';
        combat.oilTimer = 0;
      }
    }

    e.hp = Math.max(0, e.hp - finalDmg);
    e.nonHostile = false;
    e.hitFlashTimer = 0.11;
    const push = heavy || counterReady || isFinisher || brokeGuardNow ? 6.4 : 3.2;
    e.vx = (dx / Math.max(0.1, dist)) * push;
    e.vz = (dz / Math.max(0.1, dist)) * push;
    if (heavy || counterReady || isFinisher || brokeGuardNow || !e.isBoss) {
      if (heavy || counterReady || isFinisher) {
        if (e.hasBlockedFront) brokeGuardNow = true;
        e.hasBlockedFront = false;
        e.guardStrain = 0;
      }
      e.phase = 'staggered';
      e.phaseTimer = brokeGuardNow ? 0.72 : heavy || counterReady ? 0.45 : isFinisher ? 0.34 : 0.22;
      e.telegraphProgress = 0;
    }

    hits.push({
      id: e.id,
      x: e.x,
      z: e.z,
      damage: finalDmg,
      crit: res.crit || isFinisher,
      genus: e.genus,
      blocked: false,
      guardBroken: brokeGuardNow || undefined,
      finisher: isFinisher,
    });
    if (e.hp <= 0) {
      kills.push({ id: e.id, kind: e.kind, x: e.x, z: e.z, silver: e.silverDrop, isBoss: e.isBoss });
    }
  }

  return { hits, kills };
}

export function triggerParryShockwave(
  enemies: EnemyEntity[],
  heroX: number,
  heroZ: number,
  radius = 4.6,
  baseDamage = 18,
): {
  hits: { id: string; x: number; z: number; damage: number; guardBroken: boolean }[];
  kills: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[];
} {
  const hits: { id: string; x: number; z: number; damage: number; guardBroken: boolean }[] = [];
  const kills: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[] = [];
  const radiusSq = radius * radius;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0 || e.nonHostile) continue;
    const dx = e.x - heroX;
    const dz = e.z - heroZ;
    const distSq = dx * dx + dz * dz;
    if (distSq > radiusSq) continue;
    const dist = Math.sqrt(distSq);

    const brokeGuard = e.hasBlockedFront;
    e.hasBlockedFront = false;
    e.guardStrain = 0;
    e.vulnerableTimer = Math.max(e.vulnerableTimer, 2.0);
    e.hitFlashTimer = 0.14;
    if (!e.isBoss || e.phase === 'windup') {
      e.phase = 'staggered';
      e.phaseTimer = Math.max(e.phaseTimer, e.isBoss ? 0.55 : 0.85);
      e.telegraphProgress = 0;
    }
    const push = e.isBoss ? 3.2 : 6.8;
    e.vx = (dx / Math.max(0.1, dist)) * push;
    e.vz = (dz / Math.max(0.1, dist)) * push;
    const dmg = Math.max(1, Math.round(baseDamage * (brokeGuard ? 1.25 : 1.0)));
    e.hp = Math.max(0, e.hp - dmg);
    hits.push({ id: e.id, x: e.x, z: e.z, damage: dmg, guardBroken: brokeGuard });
    if (e.hp <= 0) {
      kills.push({ id: e.id, kind: e.kind, x: e.x, z: e.z, silver: e.silverDrop, isBoss: e.isBoss });
    }
  }
  return { hits, kills };
}

export function revealWeaknessesInRadius(
  enemies: EnemyEntity[],
  heroX: number,
  heroZ: number,
  radius = 7.5,
): number {
  let exposed = 0;
  const radiusSq = radius * radius;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    const dx = e.x - heroX;
    const dz = e.z - heroZ;
    if (dx * dx + dz * dz <= radiusSq) {
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.5);
      e.hasBlockedFront = false;
      exposed++;
    }
  }
  return exposed;
}

export function spawnNightStalker(
  enemies: EnemyEntity[],
  heroX: number,
  heroZ: number,
  difficulty: DifficultyId,
  heightAt: (x: number, z: number) => number,
): boolean {
  if (enemies.some((e) => e.id.startsWith('stalker_') && e.hp > 0)) return false;
  const sx = Math.max(-58, Math.min(58, heroX - 6.5));
  const sz = Math.max(-58, Math.min(58, heroZ - 7.5));
  const stalker = makeEnemy(`stalker_${Date.now() % 10000}`, 'upyr', sx, sz, Math.atan2(heroX - sx, heroZ - sz), difficulty, heightAt);
  stalker.maxHp = Math.round(stalker.maxHp * 1.25);
  stalker.hp = stalker.maxHp;
  stalker.silverDrop = 35;
  stalker.phase = 'chase';
  enemies.push(stalker);
  return true;
}

export function detectPerfectEvade(
  enemies: EnemyEntity[],
  heroX: number,
  heroZ: number,
): boolean {
  const bodySq = 4.2 * 4.2;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0 || e.phase !== 'windup') continue;
    const dx = e.x - heroX;
    const dz = e.z - heroZ;
    if (dx * dx + dz * dz <= bodySq) return true;
    const tdx = e.telegraphX - heroX;
    const tdz = e.telegraphZ - heroZ;
    const teleReach = e.telegraphRadius + 1.1;
    if (tdx * tdx + tdz * tdz <= teleReach * teleReach) {
      return true;
    }
  }
  return false;
}

export function spawnPhase2Minions(
  enemies: EnemyEntity[],
  bossX: number,
  bossZ: number,
  difficulty: DifficultyId,
  heightAt: (x: number, z: number) => number,
): void {
  const m1 = makeEnemy('phase2_drowner_a', 'drowner', bossX - 2.8, bossZ + 1.8, 0, difficulty, heightAt);
  const m2 = makeEnemy('phase2_drowner_b', 'drowner', bossX + 2.8, bossZ + 1.8, 0, difficulty, heightAt);
  m1.phase = 'chase';
  m2.phase = 'chase';
  enemies.push(m1, m2);
}

export function pickNextTargetEnemy(
  enemies: EnemyEntity[],
  heroX: number,
  heroZ: number,
  currentId: string | null,
  cycle = false,
): EnemyEntity | null {
  const maxDistSq = 18 * 18;
  if (!cycle || !currentId) {
    let bestEnemy: EnemyEntity | null = null;
    let bestDistSq = maxDistSq;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      const dx = e.x - heroX;
      const dz = e.z - heroZ;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        bestEnemy = e;
      }
    }
    return bestEnemy;
  }

  const alive: { e: EnemyEntity; d: number }[] = [];
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    const dx = e.x - heroX;
    const dz = e.z - heroZ;
    const dSq = dx * dx + dz * dz;
    if (dSq <= maxDistSq) alive.push({ e, d: dSq });
  }
  if (alive.length === 0) return null;
  alive.sort((a, b) => a.d - b.d);
  const idx = alive.findIndex((item) => item.e.id === currentId);
  if (idx === -1) return alive[0].e;
  return alive[(idx + 1) % alive.length].e;
}

export function resolveSignImpactOnEnemies(
  enemies: EnemyEntity[],
  sign: 'svarog' | 'veles' | 'makosh' | 'mara',
  heroX: number,
  heroZ: number,
  heroYaw: number,
  powerMult: number,
  leshyWardActive = false,
): {
  hits: { id: string; x: number; z: number; damage: number; crit: boolean; genus: EnemyGenus }[];
  kills: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[];
} {
  const hits: { id: string; x: number; z: number; damage: number; crit: boolean; genus: EnemyGenus }[] = [];
  const kills: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[] = [];
  const hx = Math.sin(heroYaw);
  const hz = Math.cos(heroYaw);
  const svarogRangeSq = signsTuning.svarog.range * signsTuning.svarog.range;
  const velesRadiusSq = signsTuning.veles.radius * signsTuning.veles.radius;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    const dx = e.x - heroX;
    const dz = e.z - heroZ;
    const distSq = dx * dx + dz * dz;

    if (sign === 'svarog') {
      if (distSq <= svarogRangeSq) {
        const dist = Math.sqrt(distSq);
        const dot = dist > 1e-4 ? (dx / dist) * hx + (dz / dist) * hz : 1;
        if (dot >= signsTuning.svarog.arcCos) {
        const wardMult = e.isBoss && leshyWardActive ? 0.72 : 1.0;
        const beastFireMult =
          e.kind === 'leshy' || e.contractBeastKind === 'upyr' || e.contractBeastKind === 'mavka' ? 1.5 : 1.0;
        const dmg = Math.max(1, Math.round(signsTuning.svarog.damage * powerMult * beastFireMult * wardMult));
        e.hp = Math.max(0, e.hp - dmg);
        e.nonHostile = false;
        e.hasBlockedFront = false;
        e.burnTimer = signsTuning.svarog.burnDuration * (e.kind === 'leshy' || e.contractBeastKind === 'upyr' ? 1.35 : 1.0);
        e.burnDps = signsTuning.svarog.burnDps * powerMult * wardMult;
        if (e.contractBeastKind === 'forest_wolf') {
          e.slowTimer = Math.max(e.slowTimer, 2.5);
        }
        e.vulnerableTimer = Math.max(e.vulnerableTimer, e.contractBeastKind === 'mavka' ? 3.5 : 2.2);
        e.hitFlashTimer = 0.14;
        hits.push({ id: e.id, x: e.x, z: e.z, damage: dmg, crit: e.isBoss || beastFireMult > 1, genus: e.genus });
        }
      }
    } else if (sign === 'veles') {
      if (distSq <= velesRadiusSq) {
        const dist = Math.sqrt(distSq);
        const wardMult = e.isBoss && leshyWardActive ? 0.72 : 1.0;
        const flockMult = e.contractBeastKind === 'feather_flock' ? 1.55 : 1.0;
        const dmg = Math.max(1, Math.round(signsTuning.veles.damage * powerMult * flockMult * wardMult));
        e.hp = Math.max(0, e.hp - dmg);
        e.nonHostile = false;
        e.phase = 'staggered';
        e.phaseTimer = signsTuning.veles.staggerDuration;
        e.hasBlockedFront = false;
        e.vulnerableTimer = Math.max(
          e.vulnerableTimer,
          e.kind === 'bandit' || e.contractBeastKind === 'mavka' ? 2.4 : 0.85,
        );
        e.telegraphProgress = 0;
        e.vx = (dx / Math.max(0.1, dist)) * signsTuning.veles.knockback;
        e.vz = (dz / Math.max(0.1, dist)) * signsTuning.veles.knockback;
        e.hitFlashTimer = 0.12;
        hits.push({ id: e.id, x: e.x, z: e.z, damage: dmg, crit: flockMult > 1, genus: e.genus });
      }
    }

    if (e.hp <= 0) {
      kills.push({ id: e.id, kind: e.kind, x: e.x, z: e.z, silver: e.silverDrop, isBoss: e.isBoss });
    }
  }

  return { hits, kills };
}
