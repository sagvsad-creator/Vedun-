import type { AbilityId } from '../core/events';
import signsTuning from '../data/signsTuning.json';
import { computeBladeDamage, type CombatState, type EnemyGenus } from './combat';
import type { EnemyEntity, EnemyKind } from './enemies';
import { getSignPowerMultiplier, type SignsState } from './signs';

export type AbilityCooldownMap = Record<AbilityId, number>;

export interface AbilitiesState {
  cooldowns: AbilityCooldownMap;
  activeAbility: AbilityId | null;
  activeTimer: number;
  activeDuration: number;
}

export interface AbilityCastResult {
  cast: boolean;
  onCooldown: boolean;
  insufficientStamina: boolean;
  ability: AbilityId;
  staminaCost: number;
}

export interface AbilityImpactHit {
  id: string;
  x: number;
  z: number;
  damage: number;
  crit: boolean;
  genus: EnemyGenus;
}

export interface AbilityImpactKill {
  id: string;
  kind: EnemyKind;
  x: number;
  z: number;
  silver: number;
  isBoss: boolean;
}

export interface AbilityImpactResult {
  hits: AbilityImpactHit[];
  kills: AbilityImpactKill[];
  chainPoints: [number, number, number][];
  healedAmount: number;
  navPurged: number;
}

export const ABILITY_ORDER: readonly AbilityId[] = ['whirlwind', 'lunge', 'perun', 'nav_ritual'];

export function createAbilitiesState(): AbilitiesState {
  return {
    cooldowns: { whirlwind: 0, lunge: 0, perun: 0, nav_ritual: 0 },
    activeAbility: null,
    activeTimer: 0,
    activeDuration: 0,
  };
}

export function stepAbilities(state: AbilitiesState, dt: number): void {
  state.cooldowns.whirlwind = Math.max(0, state.cooldowns.whirlwind - dt);
  state.cooldowns.lunge = Math.max(0, state.cooldowns.lunge - dt);
  state.cooldowns.perun = Math.max(0, state.cooldowns.perun - dt);
  state.cooldowns.nav_ritual = Math.max(0, state.cooldowns.nav_ritual - dt);

  if (state.activeTimer > 0) {
    state.activeTimer = Math.max(0, state.activeTimer - dt);
    if (state.activeTimer <= 0) {
      state.activeAbility = null;
      state.activeDuration = 0;
    }
  }
}

export function reduceCooldownsOnRiposte(
  abilities: AbilitiesState,
  signs: SignsState,
  combat: CombatState,
  refundSec = 1.2,
): void {
  for (const id of ABILITY_ORDER) {
    abilities.cooldowns[id] = Math.max(0, abilities.cooldowns[id] - refundSec);
  }
  signs.cooldowns.svarog = Math.max(0, signs.cooldowns.svarog - refundSec * 0.65);
  signs.cooldowns.veles = Math.max(0, signs.cooldowns.veles - refundSec * 0.65);
  signs.cooldowns.makosh = Math.max(0, signs.cooldowns.makosh - refundSec * 0.65);
  signs.cooldowns.mara = Math.max(0, signs.cooldowns.mara - refundSec * 0.65);
  combat.heavyCooldown = Math.max(0, combat.heavyCooldown - refundSec * 0.75);
}

export function tryCastAbility(
  abilities: AbilitiesState,
  combat: CombatState,
  stamina: number,
  ability: AbilityId,
): AbilityCastResult {
  const cfg = signsTuning.abilities[ability];
  if (abilities.cooldowns[ability] > 0) {
    return { cast: false, onCooldown: true, insufficientStamina: false, ability, staminaCost: 0 };
  }
  if (stamina < cfg.cost) {
    return { cast: false, onCooldown: false, insufficientStamina: true, ability, staminaCost: 0 };
  }

  abilities.cooldowns[ability] = cfg.cooldown;
  abilities.activeAbility = ability;
  abilities.activeTimer = cfg.duration;
  abilities.activeDuration = cfg.duration;

  if (ability === 'lunge') {
    combat.invulnTimer = Math.max(combat.invulnTimer, 0.28);
  } else if (ability === 'perun' || ability === 'nav_ritual') {
    combat.trauma = Math.min(1, combat.trauma + 0.28);
  } else {
    combat.trauma = Math.min(1, combat.trauma + 0.22);
  }

  return { cast: true, onCooldown: false, insufficientStamina: false, ability, staminaCost: cfg.cost };
}

export function resolveAbilityImpact(opts: {
  ability: AbilityId;
  enemies: EnemyEntity[];
  combat: CombatState;
  heroX: number;
  heroY: number;
  heroZ: number;
  heroYaw: number;
  shrineBuffTimer: number;
  leshyWardActive: boolean;
}): AbilityImpactResult {
  const { ability, enemies, combat, heroX, heroY, heroZ, heroYaw, shrineBuffTimer, leshyWardActive } = opts;
  const hits: AbilityImpactHit[] = [];
  const kills: AbilityImpactKill[] = [];
  const chainPoints: [number, number, number][] = [];
  let healedAmount = 0;
  let navPurged = 0;

  const hx = Math.sin(heroYaw);
  const hz = Math.cos(heroYaw);
  const powerMult = getSignPowerMultiplier(combat.navMark, shrineBuffTimer);

  if (ability === 'whirlwind') {
    const cfg = signsTuning.abilities.whirlwind;
    const radiusSq = cfg.radius * cfg.radius;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      const dx = e.x - heroX;
      const dz = e.z - heroZ;
      const distSq = dx * dx + dz * dz;
      if (distSq > radiusSq) continue;
      const dist = Math.sqrt(distSq);

      const dmgRes = computeBladeDamage(
        cfg.baseDamage,
        combat.blade,
        combat.bladeTier,
        e.genus,
        combat.activeOil,
        e.vulnerableTimer > 0,
        combat.counterBuffTimer > 0,
      );
      const wardMult = e.isBoss && leshyWardActive ? 0.72 : 1.0;
      const dmg = Math.max(1, Math.round(dmgRes.damage * wardMult));
      e.hp = Math.max(0, e.hp - dmg);
      e.nonHostile = false;
      e.hasBlockedFront = false;
      e.hitFlashTimer = 0.14;
      e.phase = 'staggered';
      e.phaseTimer = 0.55;
      e.telegraphProgress = 0;
      const nx = dist > 1e-4 ? dx / dist : hx;
      const nz = dist > 1e-4 ? dz / dist : hz;
      e.vx = nx * 6.2;
      e.vz = nz * 6.2;
      hits.push({ id: e.id, x: e.x, z: e.z, damage: dmg, crit: true, genus: e.genus });
      if (e.hp <= 0) {
        kills.push({ id: e.id, kind: e.kind, x: e.x, z: e.z, silver: e.silverDrop, isBoss: e.isBoss });
      }
    }
  } else if (ability === 'lunge') {
    const cfg = signsTuning.abilities.lunge;
    const reachSq = cfg.reach * cfg.reach;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      const dx = e.x - heroX;
      const dz = e.z - heroZ;
      const distSq = dx * dx + dz * dz;
      if (distSq > reachSq) continue;
      const dist = Math.sqrt(distSq);
      const dot = dist > 1e-4 ? (dx / dist) * hx + (dz / dist) * hz : 1;
      if (dot < 0.25 && dist > 1.2) continue;

      const dmgRes = computeBladeDamage(
        cfg.baseDamage,
        combat.blade,
        combat.bladeTier,
        e.genus,
        combat.activeOil,
        true,
        combat.counterBuffTimer > 0,
      );
      const wardMult = e.isBoss && leshyWardActive ? 0.72 : 1.0;
      const dmg = Math.max(1, Math.round(dmgRes.damage * wardMult));
      e.hp = Math.max(0, e.hp - dmg);
      e.nonHostile = false;
      e.hasBlockedFront = false;
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 1.4);
      e.hitFlashTimer = 0.14;
      e.phase = 'staggered';
      e.phaseTimer = 0.48;
      e.telegraphProgress = 0;
      e.vx = hx * 5.6;
      e.vz = hz * 5.6;
      hits.push({ id: e.id, x: e.x, z: e.z, damage: dmg, crit: true, genus: e.genus });
      if (e.hp <= 0) {
        kills.push({ id: e.id, kind: e.kind, x: e.x, z: e.z, silver: e.silverDrop, isBoss: e.isBoss });
      }
    }
  } else if (ability === 'perun') {
    const cfg = signsTuning.abilities.perun;
    const rangeSq = cfg.range * cfg.range;
    const candidates: { enemy: EnemyEntity; dist: number; dot: number }[] = [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      const dx = e.x - heroX;
      const dz = e.z - heroZ;
      const distSq = dx * dx + dz * dz;
      if (distSq > rangeSq) continue;
      const dist = Math.sqrt(distSq);
      const dot = dist > 1e-4 ? (dx / dist) * hx + (dz / dist) * hz : 1;
      if (dot >= 0.2 || dist <= 2.4) {
        candidates.push({ enemy: e, dist, dot });
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);

    if (candidates.length > 0) {
      chainPoints.push([heroX + hx * 0.45, heroY + 1.25, heroZ + hz * 0.45]);
      const chosen: EnemyEntity[] = [candidates[0].enemy];
      while (chosen.length < cfg.maxTargets) {
        const last = chosen[chosen.length - 1];
        let bestNext: EnemyEntity | null = null;
        let bestDSq = cfg.chainRadius * cfg.chainRadius;
        for (let i = 0; i < enemies.length; i++) {
          const cand = enemies[i];
          if (cand.hp <= 0 || chosen.includes(cand)) continue;
          const cdx = cand.x - last.x;
          const cdz = cand.z - last.z;
          const dSq = cdx * cdx + cdz * cdz;
          if (dSq <= bestDSq) {
            bestDSq = dSq;
            bestNext = cand;
          }
        }
        if (!bestNext) break;
        chosen.push(bestNext);
      }

      for (let idx = 0; idx < chosen.length; idx++) {
        const e = chosen[idx];
        chainPoints.push([e.x, e.y + 1.1, e.z]);
        const chainScale = idx === 0 ? 1.0 : idx === 1 ? 0.72 : 0.52;
        const wardMult = e.isBoss && leshyWardActive ? 0.72 : 1.0;
        const wetBonus = e.kind === 'drowner' ? 1.25 : 1.0;
        const dmg = Math.max(1, Math.round(cfg.damage * powerMult * chainScale * wetBonus * wardMult));
        e.hp = Math.max(0, e.hp - dmg);
        e.nonHostile = false;
        e.phase = 'staggered';
        e.phaseTimer = 1.1;
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 1.5);
        e.hitFlashTimer = 0.16;
        hits.push({ id: e.id, x: e.x, z: e.z, damage: dmg, crit: idx === 0, genus: e.genus });
        if (e.hp <= 0) {
          kills.push({ id: e.id, kind: e.kind, x: e.x, z: e.z, silver: e.silverDrop, isBoss: e.isBoss });
        }
      }
    } else {
      chainPoints.push(
        [heroX + hx * 0.45, heroY + 1.25, heroZ + hz * 0.45],
        [heroX + hx * 4.5, heroY + 1.45, heroZ + hz * 4.5],
        [heroX + hx * 8.5, heroY + 0.6, heroZ + hz * 8.5],
      );
    }
  } else if (ability === 'nav_ritual') {
    const cfg = signsTuning.abilities.nav_ritual;
    const radiusSq = cfg.radius * cfg.radius;
    let totalDamage = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      const dx = e.x - heroX;
      const dz = e.z - heroZ;
      if (dx * dx + dz * dz > radiusSq) continue;
      const wardMult = e.isBoss && leshyWardActive ? 0.72 : 1.0;
      const dmg = Math.max(1, Math.round(cfg.damage * powerMult * wardMult));
      e.hp = Math.max(0, e.hp - dmg);
      e.nonHostile = false;
      e.hitFlashTimer = 0.15;
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 1.8);
      totalDamage += dmg;
      hits.push({ id: e.id, x: e.x, z: e.z, damage: dmg, crit: true, genus: e.genus });
      if (e.hp <= 0) {
        kills.push({ id: e.id, kind: e.kind, x: e.x, z: e.z, silver: e.silverDrop, isBoss: e.isBoss });
      }
    }
    const baseHeal = Math.max(totalDamage > 0 ? 10 : 6, Math.round(totalDamage * cfg.healRatio));
    const beforeHp = combat.hp;
    combat.hp = Math.min(combat.maxHp, combat.hp + baseHeal);
    healedAmount = Math.round(combat.hp - beforeHp);
    const beforeNav = combat.navMark;
    combat.navMark = Math.max(10, combat.navMark - cfg.navPurge);
    navPurged = Math.round(beforeNav - combat.navMark);
  }

  return { hits, kills, chainPoints, healedAmount, navPurged };
}
