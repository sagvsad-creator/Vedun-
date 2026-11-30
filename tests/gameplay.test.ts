import { describe, expect, it } from 'vitest';
import { getT, LANGUAGE_OPTIONS } from '../src/core/i18n';
import { InputHub } from '../src/core/input';
import { createDefaultSettings, formatBindingCode, migrateSettings } from '../src/core/settings';
import helloTuning from '../src/data/helloTuning.json';
import {
  applyDamageToHero,
  computeBladeDamage,
  createCombatState,
  stepCombatTimers,
  tryApplyOil,
  tryDrinkSwallow,
  tryForgeSilverBlade,
  tryStartAttack,
} from '../src/systems/combat';
import { ContractNarrativeEngine } from '../src/systems/contracts';
import {
  createInitialEnemies,
  detectPerfectEvade,
  resolveHeroMeleeHits,
  resolveSignImpactOnEnemies,
  revealWeaknessesInRadius,
  spawnNightStalker,
  stepEnemies,
} from '../src/systems/enemies';
import { createHeroLocomotionState, stepHeroLocomotion } from '../src/systems/movement';
import { createSenseState, triggerVedunSensePulse } from '../src/systems/senseAndAlchemy';
import {
  createAbilitiesState,
  reduceCooldownsOnRiposte,
  resolveAbilityImpact,
  stepAbilities,
  tryCastAbility,
} from '../src/systems/abilities';
import { createSignsState, tryCastSign } from '../src/systems/signs';
import { CLEARING_OBSTACLES, groundHeightAt } from '../src/world/terrain';

describe('Phase 6 core gameplay systems', () => {
  it('test_jump_physics_lifts_and_lands_hero_with_coyote_time', () => {
    const state = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 0, 4.5);
    const startY = state.groundY;
    const jRes = stepHeroLocomotion(
      state,
      { forward: 0, right: 0, dashPressed: false, jumpPressed: true, jumpHeld: true },
      1 / 60,
      helloTuning,
      groundHeightAt,
      CLEARING_OBSTACLES,
    );
    expect(jRes.jumped).toBe(true);
    expect(state.isGrounded).toBe(false);
    expect(state.airY).toBeGreaterThan(0);

    let landed = false;
    for (let i = 0; i < 65; i++) {
      const step = stepHeroLocomotion(
        state,
        { forward: 0, right: 0, dashPressed: false, jumpPressed: false, jumpHeld: true },
        1 / 60,
        helloTuning,
        groundHeightAt,
        CLEARING_OBSTACLES,
      );
      if (step.landed) landed = true;
    }
    expect(landed).toBe(true);
    expect(state.isGrounded).toBe(true);
    expect(state.y).toBeCloseTo(startY, 4);
  });

  it('test_blade_duality_and_forging_rewards_matched_steel_silver_and_oils', () => {
    const silverVsMonster = computeBladeDamage(20, 'silver', 1, 'monster', 'necrophage', false);
    const steelVsMonster = computeBladeDamage(20, 'steel', 1, 'monster', 'none', false);
    expect(silverVsMonster.damage).toBeGreaterThan(steelVsMonster.damage * 2);

    const combat = createCombatState();
    combat.herbs = 1;
    expect(tryApplyOil(combat, 'relict')).toBe(true);
    expect(combat.activeOil).toBe('relict');

    combat.trophies = 1;
    combat.silver = 100;
    expect(tryForgeSilverBlade(combat)).toBe(true);
    expect(combat.bladeTier).toBe(2);
    expect(combat.silver).toBe(20);

    const atk = tryStartAttack(combat, false, 100);
    expect(atk.started).toBe(true);
  });

  it('test_signs_and_makosh_ward_absorb_incoming_damage', () => {
    const combat = createCombatState();
    const signs = createSignsState();
    signs.selected = 'makosh';
    const cast = tryCastSign(signs, combat, 100, 0, 0);
    expect(cast.cast).toBe(true);
    expect(combat.shieldHp).toBeGreaterThan(0);

    const dmg = applyDamageToHero(combat, 20);
    expect(dmg.shieldAbsorbed).toBe(true);
    expect(dmg.appliedDamage).toBe(0);

    combat.invulnTimer = 0;
    combat.shieldHp = 0;
    combat.hp = 60;
    expect(tryDrinkSwallow(combat)).toBe(true);
    expect(combat.hp).toBeGreaterThan(100);
  });

  it('test_enemies_difficulty_scaling_and_melee_svarog_combat', () => {
    const normalEnemies = createInitialEnemies('normal', groundHeightAt);
    const deathEnemies = createInitialEnemies('death_march', groundHeightAt);
    expect(deathEnemies[0].maxHp).toBeGreaterThan(normalEnemies[0].maxHp);

    const combat = createCombatState();
    const signs = createSignsState();
    const leshy = normalEnemies.find((e) => e.isBoss)!;
    const beforeHp = leshy.hp;

    const signRes = resolveSignImpactOnEnemies(
      normalEnemies,
      'svarog',
      leshy.x,
      leshy.z + 2.2,
      Math.PI,
      1.2,
    );
    expect(signRes.hits.length).toBeGreaterThan(0);
    expect(leshy.hp).toBeLessThan(beforeHp);

    const meleeRes = resolveHeroMeleeHits(
      normalEnemies,
      leshy.x,
      leshy.z + 1.5,
      Math.PI,
      combat,
      3.0,
      34,
      true,
    );
    expect(meleeRes.hits.some((h) => h.id === leshy.id)).toBe(true);

    const ev = stepEnemies(normalEnemies, 0, 0, 4.5, 'normal', 1 / 60, groundHeightAt, combat, signs, 0, 30, false);
    expect(Array.isArray(ev.hitsOnHero)).toBe(true);
  });

  it('test_inkjs_contracts_and_vedun_sense_discoveries', () => {
    const engine = new ContractNarrativeEngine();
    const dlg = engine.startNpcDialogue('zoryana', 'en');
    expect(dlg.line.length).toBeGreaterThan(10);
    expect(dlg.choices.length).toBe(3);

    const after = engine.chooseOption('zoryana', 0, 'en');
    expect(after.rewardHerbs).toBe(2);
    expect(engine.progress.zoryanaHelped).toBe(true);

    const sense = createSenseState();
    const pulse = triggerVedunSensePulse(sense, 0.5, -1.0);
    expect(pulse.discoveries).toBeGreaterThanOrEqual(1);
  });

  it('test_settings_default_english_16_languages_and_mouse_right_jump', () => {
    const def = createDefaultSettings();
    expect(def.language).toBe('en');
    expect(def.keybinds.jump.primary).toBe('Mouse2');
    expect(def.keybinds.attack_light.primary).toBe('Mouse0');
    expect(LANGUAGE_OPTIONS.length).toBe(16);

    for (const opt of LANGUAGE_OPTIONS) {
      const tr = getT(opt.code);
      expect(tr.enterWilds.length).toBeGreaterThan(0);
      expect(tr.fullscreen.length).toBeGreaterThan(0);
    }

    const migrated = migrateSettings({ language: 'elv', difficulty: 'death_march', graphics: 'ultra' });
    expect(migrated.language).toBe('elv');
    expect(migrated.difficulty).toBe('death_march');
    expect(migrated.graphics).toBe('ultra');
  });

  it('test_wow_camera_relative_strafing_backpedal_and_facing_steering', () => {
    const state = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 0, 4.5);
    const camYaw = Math.PI / 2; // camera facing +X

    // Strafe right (D -> right = +1) while holding RMB (steerWithCamera: true)
    // Facing camYaw = +PI/2 (+X), right vector is (-cos(PI/2), sin(PI/2)) = (0, +1) -> moves +Z
    const startX = state.x;
    const startZ = state.z;
    for (let i = 0; i < 15; i++) {
      stepHeroLocomotion(
        state,
        { forward: 0, right: 1, cameraYaw: camYaw, steerWithCamera: true, dashPressed: false },
        1 / 60,
        helloTuning,
        groundHeightAt,
        CLEARING_OBSTACLES,
      );
    }
    expect(state.z).toBeGreaterThan(startZ + 0.5);
    expect(Math.abs(state.x - startX)).toBeLessThan(0.05);
    expect(Math.abs(state.yaw - camYaw)).toBeLessThan(0.25);

    // Backpedal (S -> forward = -1) while holding RMB: moves -X at 0.84x speed while still facing +X
    const preBackX = state.x;
    for (let i = 0; i < 15; i++) {
      stepHeroLocomotion(
        state,
        { forward: -1, right: 0, cameraYaw: camYaw, steerWithCamera: true, dashPressed: false },
        1 / 60,
        helloTuning,
        groundHeightAt,
        CLEARING_OBSTACLES,
      );
    }
    expect(state.x).toBeLessThan(preBackX - 0.5);
    expect(Math.abs(state.yaw - camYaw)).toBeLessThan(0.15);
  });

  it('test_perfect_evade_triggers_counter_riposte_crit', () => {
    const enemies = createInitialEnemies('normal', groundHeightAt);
    const drowner = enemies.find((e) => e.kind === 'drowner')!;
    drowner.phase = 'windup';
    drowner.telegraphX = drowner.x;
    drowner.telegraphZ = drowner.z;

    expect(detectPerfectEvade(enemies, drowner.x + 1.5, drowner.z)).toBe(true);
    expect(detectPerfectEvade(enemies, drowner.x + 15, drowner.z)).toBe(false);

    const normalHit = computeBladeDamage(24, 'silver', 1, 'monster', 'none', false, false);
    const riposteHit = computeBladeDamage(24, 'silver', 1, 'monster', 'none', false, true);
    expect(riposteHit.crit).toBe(true);
    expect(riposteHit.damage).toBeGreaterThan(Math.round(normalHit.damage * 1.5));
  });

  it('test_numeric_and_numpad_keybindings_format_and_persist', () => {
    expect(formatBindingCode('Digit0')).toBe('0');
    expect(formatBindingCode('Digit7')).toBe('7');
    expect(formatBindingCode('Numpad3')).toBe('Num3');
    expect(formatBindingCode('Backquote')).toBe('`');

    const migrated = migrateSettings({
      keybinds: {
        dash: { primary: 'Digit5', secondary: 'Numpad2' },
        sign_1: { primary: 'Digit8', secondary: '' },
      },
    });
    expect(migrated.keybinds.dash.primary).toBe('Digit5');
    expect(migrated.keybinds.dash.secondary).toBe('Numpad2');
    expect(migrated.keybinds.sign_1.primary).toBe('Digit8');
    expect(migrated.keybinds.sign_1.secondary).toBeUndefined();
  });

  it('test_prey_habits_finisher_and_night_stalker_escalation', () => {
    const enemies = createInitialEnemies('normal', groundHeightAt);
    const bandit = enemies.find((e) => e.kind === 'bandit')!;
    expect(bandit.hasBlockedFront).toBe(true);

    const exposed = revealWeaknessesInRadius(enemies, bandit.x + 1.0, bandit.z, 7.5);
    expect(exposed).toBeGreaterThanOrEqual(1);
    expect(bandit.hasBlockedFront).toBe(false);
    expect(bandit.vulnerableTimer).toBeGreaterThan(3);

    const combat = createCombatState();
    combat.comboIndex = 2;
    const drowner = enemies.find((e) => e.kind === 'drowner')!;
    const hitRes = resolveHeroMeleeHits(enemies, drowner.x, drowner.z + 1.2, Math.PI, combat, 2.4, 24, false);
    expect(hitRes.hits[0].finisher).toBe(true);
    expect(hitRes.hits[0].damage).toBeGreaterThan(35);

    expect(spawnNightStalker(enemies, 0, 4.5, 'normal', groundHeightAt)).toBe(true);
    expect(enemies.some((e) => e.id.startsWith('stalker_'))).toBe(true);
    expect(spawnNightStalker(enemies, 0, 4.5, 'normal', groundHeightAt)).toBe(false);
  });

  it('test_input_hub_captures_digits_and_suspends_gameplay_under_modals', () => {
    const hub = new InputHub();
    const def = createDefaultSettings();
    hub.setKeybinds(def.keybinds);

    // While modal is suspended, gameplay actions are ignored, but rebind capture still captures digits/numpad
    hub.setModalSuspended(true);
    let captured = '';
    hub.startRebindCapture((code) => {
      captured = code;
    });

    const makeKeyEvent = (code: string, key = '') =>
      ({
        code,
        key,
        repeat: false,
        preventDefault() {},
        stopPropagation() {},
        stopImmediatePropagation() {},
      }) as unknown as KeyboardEvent;

    (hub as unknown as { handleKeyDown: (e: KeyboardEvent) => void }).handleKeyDown(makeKeyEvent('Digit5', '5'));
    expect(captured).toBe('Digit5');

    // Gameplay Escape/KeyW while modal is suspended should not buffer gameplay actions
    (hub as unknown as { handleKeyDown: (e: KeyboardEvent) => void }).handleKeyDown(makeKeyEvent('Escape', 'Escape'));
    expect(hub.consume('pause')).toBe(false);

    // Resuming from modal allows bound Digit5 for dash & Digit8 for sign_2
    hub.setModalSuspended(false);
    def.keybinds.dash = { primary: 'Digit5' };
    def.keybinds.sign_2 = { primary: 'Digit8', secondary: 'Numpad8' };
    hub.setKeybinds(def.keybinds);

    (hub as unknown as { handleKeyDown: (e: KeyboardEvent) => void }).handleKeyDown(makeKeyEvent('Unidentified', '5'));
    expect(hub.consume('dash')).toBe(true);

    (hub as unknown as { handleKeyDown: (e: KeyboardEvent) => void }).handleKeyDown(makeKeyEvent('Numpad8', '8'));
    expect(hub.consume('sign_2')).toBe(true);
  });

  it('test_music_carousel_tracks_and_hushed_wrap_around', async () => {
    const { MUSIC_TRACKS, MusicCarouselPlayer, getTrackDisplayTitle } = await import('../src/audio/musicCarousel');
    expect(MUSIC_TRACKS.length).toBe(8);
    const files = MUSIC_TRACKS.map((m) => m.file);
    expect(files).toContain('Intergalactic Groovedown.ogg');
    expect(files).toContain('Nightfall of the Silver Sword.ogg');
    expect(files).toContain('The Hunt Is Coming.ogg');
    expect(files).toContain('Witcher.ogg');
    expect(getTrackDisplayTitle(MUSIC_TRACKS[0], 'ru')).toBe('Путь Ведуна');
    expect(getTrackDisplayTitle(MUSIC_TRACKS[0], 'en')).toBe('Path of the Vedun');

    const player = new MusicCarouselPlayer();
    expect(player.getSnapshot().currentIndex).toBe(0);
    player.prev();
    expect(player.getSnapshot().currentIndex).toBe(7);
    player.next();
    expect(player.getSnapshot().currentIndex).toBe(0);
    player.selectTrack(4);
    expect(player.getSnapshot().currentIndex).toBe(4);
    player.dispose();
  });

  it('test_cursed_totems_purge_and_leshy_dark_bark_ward', async () => {
    const { countActiveTotems, tryPurgeNearbyTotems } = await import('../src/systems/senseAndAlchemy');
    const sense = createSenseState();
    const combat = createCombatState();
    expect(countActiveTotems(sense)).toBe(3);

    const wardedEnemies = createInitialEnemies('normal', groundHeightAt);
    const unwardedEnemies = createInitialEnemies('normal', groundHeightAt);
    const wLeshy = wardedEnemies.find((e) => e.isBoss)!;
    const uLeshy = unwardedEnemies.find((e) => e.isBoss)!;

    const wardRes = resolveHeroMeleeHits(wardedEnemies, wLeshy.x, wLeshy.z + 1.5, Math.PI, createCombatState(), 3.0, 40, true, true);
    const freeRes = resolveHeroMeleeHits(unwardedEnemies, uLeshy.x, uLeshy.z + 1.5, Math.PI, createCombatState(), 3.0, 40, true, false);
    expect(wardRes.hits[0].damage).toBeLessThan(freeRes.hits[0].damage);

    const t1 = sense.cursedTotems[0];
    const p1 = tryPurgeNearbyTotems(sense, combat, t1.x, t1.z, 3.5);
    expect(p1.purged.length).toBe(1);
    expect(p1.allShattered).toBe(false);
    expect(combat.silver).toBe(85);
    expect(countActiveTotems(sense)).toBe(2);

    const t2 = sense.cursedTotems[1];
    tryPurgeNearbyTotems(sense, combat, t2.x, t2.z, 3.5);
    const t3 = sense.cursedTotems[2];
    const p3 = tryPurgeNearbyTotems(sense, combat, t3.x, t3.z, 3.5);
    expect(p3.allShattered).toBe(true);
    expect(countActiveTotems(sense)).toBe(0);
  });

  it('test_movement_lunge_retreat_and_input_hub_rmb_cyrillic_guards', () => {
    // 1. Hero holding back (S) while swinging does not get dragged forward against input
    const state = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 0, 4.5);
    const startZ = state.z;
    for (let i = 0; i < 10; i++) {
      stepHeroLocomotion(
        state,
        {
          forward: -1,
          right: 0,
          cameraYaw: Math.PI,
          dashPressed: false,
          lungeSpeed: 4.5,
          lungeDirX: 0,
          lungeDirZ: -1,
        },
        1 / 60,
        helloTuning,
        groundHeightAt,
        CLEARING_OBSTACLES,
      );
    }
    expect(state.z).toBeGreaterThan(startZ + 0.3);

    // 2. InputHub Cyrillic fallback when e.code is Unidentified + RMB auto-release when e.buttons lacks bit 2
    const hub = new InputHub();
    const canvasMock = { contains: () => false } as unknown as HTMLElement;
    hub.setCanvasTarget(canvasMock);
    hub.setGameplayMouseEnabled(true);

    (hub as unknown as { handleKeyDown: (e: KeyboardEvent) => void }).handleKeyDown({
      code: 'Unidentified',
      key: 'ц',
      repeat: false,
      preventDefault() {},
      stopPropagation() {},
      stopImmediatePropagation() {},
    } as unknown as KeyboardEvent);
    expect(hub.isHeld('move_forward')).toBe(true);

    (hub as unknown as { handleMouseDown: (e: MouseEvent) => void }).handleMouseDown({
      button: 2,
      target: canvasMock,
      clientX: 100,
      clientY: 100,
      preventDefault() {},
    } as unknown as MouseEvent);
    expect(hub.isCameraSteering()).toBe(true);

    // Simulate mousemove after RMB was released outside window/iframe (buttons === 0)
    (hub as unknown as { handleMouseMove: (e: MouseEvent) => void }).handleMouseMove({
      buttons: 0,
      clientX: 140,
      clientY: 110,
    } as unknown as MouseEvent);
    expect(hub.isCameraSteering()).toBe(false);
  });

  it('test_dual_mouse_lmb_free_orbit_tap_attack_and_lmb_rmb_autorun', () => {
    const hub = new InputHub();
    const canvasMock = { contains: () => false } as unknown as HTMLElement;
    hub.setCanvasTarget(canvasMock);
    hub.setKeybinds(createDefaultSettings().keybinds);
    hub.setGameplayMouseEnabled(true);

    const down = (hub as unknown as { handleMouseDown: (e: MouseEvent) => void }).handleMouseDown.bind(hub);
    const move = (hub as unknown as { handleMouseMove: (e: MouseEvent) => void }).handleMouseMove.bind(hub);
    const up = (hub as unknown as { handleMouseUp: (e: MouseEvent) => void }).handleMouseUp.bind(hub);

    // 1. LMB drag >= 5px enters free camera orbit WITHOUT steering hero and does NOT trigger attack on release
    down({ button: 0, target: canvasMock, clientX: 200, clientY: 200, preventDefault() {} } as unknown as MouseEvent);
    move({ buttons: 1, clientX: 230, clientY: 205 } as unknown as MouseEvent);
    expect(hub.isCameraFreeLook()).toBe(true);
    expect(hub.isCameraSteering()).toBe(false);
    const orb = hub.consumeOrbitDelta();
    expect(orb.dx).toBe(30);
    up({ button: 0, clientX: 230, clientY: 205 } as unknown as MouseEvent);
    expect(hub.isCameraFreeLook()).toBe(false);
    expect(hub.consume('attack_light')).toBe(false);

    // 2. Quick crisp LMB tap triggers Mouse0 attack_light
    down({ button: 0, target: canvasMock, clientX: 200, clientY: 200, preventDefault() {} } as unknown as MouseEvent);
    up({ button: 0, clientX: 201, clientY: 200 } as unknown as MouseEvent);
    expect(hub.consume('attack_light')).toBe(true);

    // 3. Holding LMB + RMB triggers dual-button auto-run + camera steering
    down({ button: 0, target: canvasMock, clientX: 200, clientY: 200, preventDefault() {} } as unknown as MouseEvent);
    down({ button: 2, target: canvasMock, clientX: 200, clientY: 200, preventDefault() {} } as unknown as MouseEvent);
    expect(hub.isDualMouseForward()).toBe(true);
    expect(hub.isCameraSteering()).toBe(true);
    up({ button: 0, clientX: 200, clientY: 200 } as unknown as MouseEvent);
    up({ button: 2, clientX: 200, clientY: 200 } as unknown as MouseEvent);
    expect(hub.isDualMouseForward()).toBe(false);
  });

  it('test_enemy_stride_sync_inertia_and_spirit_echo_pact', () => {
    const enemies = createInitialEnemies('normal', groundHeightAt);
    const combat = createCombatState();
    const signs = createSignsState();
    const drowner = enemies.find((e) => e.kind === 'drowner')!;
    drowner.yaw = 0; // facing opposite to hero direction
    const startStride = drowner.stridePhase;

    for (let i = 0; i < 12; i++) {
      stepEnemies(enemies, 0, 0, -2, 'normal', 1 / 60, groundHeightAt, combat, signs, 0, 30, false);
    }
    expect(drowner.stridePhase).toBeGreaterThanOrEqual(startStride);
    expect(drowner.moveSpeed).toBeGreaterThanOrEqual(0);

    // Echo whispers & Shrine Spirit Pact moral choice
    const sense = createSenseState();
    const pulse = triggerVedunSensePulse(sense, 0.5, -1.0);
    expect(pulse.revealedTracks.length).toBeGreaterThanOrEqual(2);
    expect(pulse.revealedTracks[0].echoRu.length).toBeGreaterThan(10);

    const engine = new ContractNarrativeEngine();
    const shrineDlg = engine.startNpcDialogue('shrine', 'ru');
    expect(shrineDlg.choices.length).toBe(3);
    const pactRes = engine.chooseOption('shrine', 0, 'ru');
    expect(pactRes.spiritPactChoice).toBe('allied');
    expect(engine.progress.spiritPact).toBe('allied');
  });

  it('test_bestiary_codex_tracks_encounters_weaknesses_and_kills', async () => {
    const {
      createBestiaryState,
      getBestiarySnapshot,
      recordBestiaryEncounter,
      recordBestiaryKill,
      recordBestiaryWeakness,
    } = await import('../src/systems/bestiary');

    const state = createBestiaryState();
    let snap = getBestiarySnapshot(state);
    expect(snap.discoveredCount).toBe(0);
    expect(snap.totalCount).toBe(4);

    expect(recordBestiaryEncounter(state, 'drowner')).toBe(true);
    expect(recordBestiaryEncounter(state, 'drowner')).toBe(false);
    expect(recordBestiaryWeakness(state, 'drowner')).toBe(true);
    expect(recordBestiaryWeakness(state, 'drowner')).toBe(false);
    expect(recordBestiaryKill(state, 'leshy')).toBe(1);

    snap = getBestiarySnapshot(state);
    expect(snap.discoveredCount).toBe(2);
    const leshyEntry = snap.entries.find((e) => e.kind === 'leshy')!;
    expect(leshyEntry.encountered).toBe(true);
    expect(leshyEntry.weaknessKnown).toBe(true);
    expect(leshyEntry.slainCount).toBe(1);
    expect(leshyEntry.weakSign).toBe('svarog');
  });

  it('test_elemental_sign_weaknesses_svarog_veles_and_mara', () => {
    const enemies = createInitialEnemies('normal', groundHeightAt);
    const leshy = enemies.find((e) => e.kind === 'leshy')!;
    const drowner = enemies.find((e) => e.kind === 'drowner')!;
    const bandit = enemies.find((e) => e.kind === 'bandit')!;

    // 1. Svarog deals 1.5x dry-bark burn damage + extended burn duration to Leshy vs non-relict
    const drownerHpBefore = drowner.hp;
    const leshyHpBefore = leshy.hp;
    resolveSignImpactOnEnemies(enemies, 'svarog', drowner.x, drowner.z + 1.5, Math.PI, 1.0);
    resolveSignImpactOnEnemies(enemies, 'svarog', leshy.x, leshy.z + 1.5, Math.PI, 1.0);
    expect(leshyHpBefore - leshy.hp).toBeGreaterThan(drownerHpBefore - drowner.hp);
    expect(leshy.burnTimer).toBeGreaterThan(4.2);

    // 2. Veles shockwave breaks bandit front shield and exposes longer vulnerableTimer
    expect(bandit.hasBlockedFront).toBe(true);
    resolveSignImpactOnEnemies(enemies, 'veles', bandit.x, bandit.z + 1.5, Math.PI, 1.0);
    expect(bandit.hasBlockedFront).toBe(false);
    expect(bandit.vulnerableTimer).toBeGreaterThanOrEqual(1.7);

    // 3. Mara glyph deals 1.35x tick DPS to monster genus vs human
    const combat = createCombatState();
    const signs = createSignsState();
    signs.traps.push({
      x: drowner.x,
      z: drowner.z,
      radius: 3.5,
      remaining: 3.0,
      tickAcc: 0,
    });
    const drownerBeforeMara = drowner.hp;
    stepEnemies(enemies, 0, drowner.x + 8, drowner.z + 8, 'normal', 0.5, groundHeightAt, combat, signs, 0, 30, false);
    const drownerMaraDmg = drownerBeforeMara - drowner.hp;

    signs.traps[0].x = bandit.x;
    signs.traps[0].z = bandit.z;
    const banditBeforeMara = bandit.hp;
    stepEnemies(enemies, 0, bandit.x + 8, bandit.z + 8, 'normal', 0.5, groundHeightAt, combat, signs, 0, 30, false);
    const banditMaraDmg = banditBeforeMara - bandit.hp;
    expect(drownerMaraDmg).toBeGreaterThan(banditMaraDmg);
  });

  it('test_strike_cooldowns_gate_rapid_attacks_and_recover_with_time', () => {
    const combat = createCombatState();
    const firstLight = tryStartAttack(combat, false, 100);
    expect(firstLight.started).toBe(true);
    expect(combat.lightCooldown).toBeGreaterThan(0.2);

    // Advance 0.34s in 20ms steps: recovery cancel window opens (attackTimer <= 0.08),
    // but lightCooldown (0.36s) still gates instant re-swing!
    for (let i = 0; i < 17; i++) stepCombatTimers(combat, 0.02);
    const tooSoon = tryStartAttack(combat, false, 100);
    expect(tooSoon.started).toBe(false);
    expect(tooSoon.onCooldown).toBe(true);

    // Finish remaining light cooldown & swing recovery
    for (let i = 0; i < 6; i++) stepCombatTimers(combat, 0.02);
    expect(combat.lightCooldown).toBe(0);
    const secondLight = tryStartAttack(combat, false, 100);
    expect(secondLight.started).toBe(true);

    // Let second strike finish completely, then trigger Heavy Cleave (cooldown 1.6s)
    for (let i = 0; i < 25; i++) stepCombatTimers(combat, 0.02);
    const heavy = tryStartAttack(combat, true, 100);
    expect(heavy.started).toBe(true);
    expect(combat.heavyCooldown).toBeGreaterThan(1.0);
    for (let i = 0; i < 38; i++) stepCombatTimers(combat, 0.02);
    const heavyBlocked = tryStartAttack(combat, true, 100);
    expect(heavyBlocked.started).toBe(false);
    expect(heavyBlocked.onCooldown).toBe(true);
  });

  it('test_abilities_spells_cooldowns_chain_lightning_and_riposte_refund', () => {
    const combat = createCombatState();
    const signs = createSignsState();
    const abilities = createAbilitiesState();
    const enemies = createInitialEnemies('normal', groundHeightAt);
    const targets = enemies.filter((e) => !e.isBoss).slice(0, 3);
    expect(targets.length).toBe(3);
    targets[0].x = 2;
    targets[0].z = 0;
    targets[1].x = 4.2;
    targets[1].z = 0.5;
    targets[2].x = 6.0;
    targets[2].z = -0.5;

    // Cast Perun's Bolt aiming along +X (heroYaw = Math.PI / 2)
    const castPerun = tryCastAbility(abilities, combat, 100, 'perun');
    expect(castPerun.cast).toBe(true);
    expect(abilities.cooldowns.perun).toBeGreaterThan(5.0);

    // Immediate recast is gated by cooldown
    const blockedPerun = tryCastAbility(abilities, combat, 100, 'perun');
    expect(blockedPerun.cast).toBe(false);
    expect(blockedPerun.onCooldown).toBe(true);

    const perunImpact = resolveAbilityImpact({
      ability: 'perun',
      enemies: targets,
      combat,
      heroX: 0,
      heroY: groundHeightAt(0, 0),
      heroZ: 0,
      heroYaw: Math.PI / 2,
      shrineBuffTimer: 0,
      leshyWardActive: false,
    });
    expect(perunImpact.hits.length).toBeGreaterThanOrEqual(2);
    expect(perunImpact.chainPoints.length).toBeGreaterThanOrEqual(3);

    // Nav Ritual heals hero and purges Nav curse
    combat.hp = 60;
    combat.navMark = 55;
    const castNav = tryCastAbility(abilities, combat, 100, 'nav_ritual');
    expect(castNav.cast).toBe(true);
    const navImpact = resolveAbilityImpact({
      ability: 'nav_ritual',
      enemies: targets,
      combat,
      heroX: 2,
      heroY: groundHeightAt(2, 0),
      heroZ: 0,
      heroYaw: 0,
      shrineBuffTimer: 0,
      leshyWardActive: false,
    });
    expect(navImpact.healedAmount).toBeGreaterThan(0);
    expect(navImpact.navPurged).toBeGreaterThan(0);

    // Perfect evade riposte reduces active ability and sign cooldowns
    const prevPerunCd = abilities.cooldowns.perun;
    reduceCooldownsOnRiposte(abilities, signs, combat, 1.2);
    expect(abilities.cooldowns.perun).toBeLessThan(prevPerunCd);

    stepAbilities(abilities, 10.0);
    expect(abilities.cooldowns.perun).toBe(0);
  });

  it('test_personal_motivation_quest_graph_and_zbruch_braziers', async () => {
    const { evaluateQuestGraph } = await import('../src/systems/questGraph');
    const { countLitBraziers, tryLightNearbyBraziers } = await import('../src/systems/senseAndAlchemy');
    const { createDefaultSave, migrateSave } = await import('../src/core/save');
    const { isWoodSurfaceAt } = await import('../src/world/terrain');
    const { SoundEngine } = await import('../src/audio/soundEngine');

    // 1. Save migration preserves motivation & lore IDs
    const defSave = createDefaultSave(9911);
    expect(defSave.motivation).toBe('break_curse');
    const migrated = migrateSave({
      seed: 1234,
      tod: 'night',
      motivation: 'find_sister',
      discoveredLoreIds: ['lore_zbruch', 42],
    });
    expect(migrated.motivation).toBe('find_sister');
    expect(migrated.discoveredLoreIds).toEqual(['lore_zbruch']);

    // 2. Contract narrative reflects hero motivation
    const sisterEngine = new ContractNarrativeEngine('find_sister');
    const zoryanaSister = sisterEngine.startNpcDialogue('zoryana', 'en');
    const debtEngine = new ContractNarrativeEngine('pay_debt');
    const miroslavDebt = debtEngine.startNpcDialogue('miroslav', 'ru');
    expect(zoryanaSister.line).not.toBe(new ContractNarrativeEngine('break_curse').startNpcDialogue('zoryana', 'en').line);
    expect(miroslavDebt.line.length).toBeGreaterThan(15);

    // 3. Zbruch Altar Braziers lighting grants shield, silver, and calms Nav Mark
    const sense = createSenseState(['lore_zbruch']);
    expect(sense.loreNotes.find((n) => n.id === 'lore_zbruch')?.discovered).toBe(true);
    expect(countLitBraziers(sense)).toBe(0);
    const combat = createCombatState();
    combat.navMark = 50;
    for (const brazier of sense.altarBraziers) {
      const res = tryLightNearbyBraziers(sense, combat, brazier.x, brazier.z, 2.5);
      expect(res.litNow.length).toBe(1);
    }
    expect(countLitBraziers(sense)).toBe(3);
    expect(combat.shieldHp).toBeGreaterThanOrEqual(30);
    expect(combat.silver).toBeGreaterThan(60);
    expect(combat.navMark).toBeLessThan(50);

    // 4. Quest Graph evaluates through stages cleanly
    const q1 = evaluateQuestGraph(
      {
        motivation: 'find_sister',
        contract: sisterEngine.progress,
        braziersLit: 0,
        braziersTotal: 3,
        totemsPurged: 0,
        totemsTotal: 3,
        loreFound: 0,
      },
      'en',
    );
    expect(q1.activeNodeId).toBe('awakening_oath');

    sisterEngine.progress.zoryanaHelped = true;
    const q2 = evaluateQuestGraph(
      {
        motivation: 'find_sister',
        contract: sisterEngine.progress,
        braziersLit: 1,
        braziersTotal: 3,
        totemsPurged: 0,
        totemsTotal: 3,
        loreFound: 1,
      },
      'en',
    );
    expect(q2.activeNodeId).toBe('zbruch_braziers');

    sisterEngine.progress.shrineExamined = true;
    sisterEngine.progress.spiritPact = 'allied';
    const q3 = evaluateQuestGraph(
      {
        motivation: 'find_sister',
        contract: sisterEngine.progress,
        braziersLit: 3,
        braziersTotal: 3,
        totemsPurged: 0,
        totemsTotal: 3,
        loreFound: 2,
      },
      'en',
    );
    expect(q3.activeNodeId).toBe('shatter_totems');

    sisterEngine.progress.leshySlain = true;
    const qEnd = evaluateQuestGraph(
      {
        motivation: 'find_sister',
        contract: sisterEngine.progress,
        braziersLit: 3,
        braziersTotal: 3,
        totemsPurged: 3,
        totemsTotal: 3,
        loreFound: 3,
      },
      'ru',
    );
    expect(qEnd.activeNodeId).toBe('flooded_barrow');
    expect(qEnd.completedCount).toBe(6);

    // 5. Terrain wood surface & SoundEngine footstep surface calls are safe
    expect(isWoodSurfaceAt(2.3, 3.8)).toBe(true);
    expect(isWoodSurfaceAt(0, 4.5)).toBe(false);
    const snd = new SoundEngine();
    expect(() => snd.playFootstep('wood')).not.toThrow();
    expect(() => snd.playFootstep('water')).not.toThrow();
    expect(() => snd.playFootstep('earth')).not.toThrow();
    snd.dispose();
  });

  it('test_adaptive_device_detection_and_input_mode_switching', async () => {
    const { detectIsMobileDevice } = await import('../src/hooks/useDeviceType');

    expect(detectIsMobileDevice(844, true)).toBe(true);
    expect(detectIsMobileDevice(390, true)).toBe(true);
    expect(detectIsMobileDevice(1023, true)).toBe(true);
    expect(detectIsMobileDevice(1024, true)).toBe(false);
    expect(detectIsMobileDevice(1440, true)).toBe(false);
    expect(detectIsMobileDevice(800, false)).toBe(false);

    const hub = new InputHub();
    expect(hub.getInputMode()).toBe('keyboard');

    hub.setInputMode('touch');
    hub.setVirtualStick(0.8, -0.5);
    hub.triggerVirtualAction('attack_light', true);
    expect(hub.getInputMode()).toBe('touch');
    expect(hub.isHeld('attack_light')).toBe(true);

    const stickTouch = hub.getVirtualStick();
    expect(stickTouch.x).toBeCloseTo(0.8, 4);
    expect(stickTouch.y).toBeCloseTo(-0.5, 4);

    // Switching back to keyboard clears residual virtual thumbstick vector cleanly
    hub.setInputMode('keyboard');
    expect(hub.getInputMode()).toBe('keyboard');
    const stickKeyboard = hub.getVirtualStick();
    expect(stickKeyboard.x).toBe(0);
    expect(stickKeyboard.y).toBe(0);
  });

  it('test_ui_scale_clamping_and_high_contrast_persistence', () => {
    const def = createDefaultSettings();
    expect(def.uiScale).toBe(1);
    expect(def.highContrast).toBe(false);

    const tooLow = migrateSettings({ uiScale: 0.2, highContrast: true });
    expect(tooLow.uiScale).toBe(0.8);
    expect(tooLow.highContrast).toBe(true);

    const tooHigh = migrateSettings({ uiScale: 2.5, highContrast: false });
    expect(tooHigh.uiScale).toBe(1.35);
    expect(tooHigh.highContrast).toBe(false);

    const inRange = migrateSettings({ uiScale: 1.15, highContrast: true });
    expect(inRange.uiScale).toBeCloseTo(1.15, 4);
    expect(inRange.highContrast).toBe(true);
  });

  it('test_motivation_context_options_and_quest_divergence', async () => {
    const { MOTIVATION_OPTIONS } = await import('../src/core/motivationContext');
    const { evaluateQuestGraph } = await import('../src/systems/questGraph');

    expect(MOTIVATION_OPTIONS).toEqual(['break_curse', 'find_sister', 'pay_debt']);

    const descs = MOTIVATION_OPTIONS.map((motivation) => {
      const engine = new ContractNarrativeEngine(motivation);
      return evaluateQuestGraph(
        {
          motivation,
          contract: engine.progress,
          braziersLit: 0,
          braziersTotal: 3,
          totemsPurged: 0,
          totemsTotal: 3,
          loreFound: 0,
        },
        'en',
      ).activeDescription;
    });

    expect(new Set(descs).size).toBe(3);
  });

  it('test_cross_platform_input_mode_and_dialogue_pagination', async () => {
    const { resolveInputMode } = await import('../src/hooks/useInputMode');
    const { paginateDialogueText } = await import('../src/utils/dialoguePagination');

    // Dynamic auto-switching across touch, desktop (keyboard/mouse), and gamepad
    expect(resolveInputMode('touch', 'mouse_or_key', 'auto')).toBe('desktop');
    expect(resolveInputMode('desktop', 'gamepad', 'auto')).toBe('gamepad');
    expect(resolveInputMode('gamepad', 'touch', 'auto')).toBe('touch');
    expect(resolveInputMode('desktop', 'touch', 'off')).toBe('desktop');
    expect(resolveInputMode('desktop', 'mouse_or_key', 'on')).toBe('touch');

    // Synthetic post-touch mousemove and pure coarse touch devices must never revert Touch Mode
    const { shouldSwitchToDesktopOnMouseMove } = await import('../src/hooks/useInputMode');
    expect(
      shouldSwitchToDesktopOnMouseMove({
        nowMs: 2500,
        lastTouchMs: 1800,
        firesTouchEvents: false,
        pureCoarseTouch: false,
        movementX: 12,
        movementY: 4,
        buttons: 0,
      }),
    ).toBe(false);
    expect(
      shouldSwitchToDesktopOnMouseMove({
        nowMs: 5000,
        lastTouchMs: 100,
        firesTouchEvents: true,
        pureCoarseTouch: false,
        movementX: 15,
        movementY: 5,
        buttons: 0,
      }),
    ).toBe(false);
    expect(
      shouldSwitchToDesktopOnMouseMove({
        nowMs: 5000,
        lastTouchMs: 100,
        firesTouchEvents: false,
        pureCoarseTouch: true,
        movementX: 15,
        movementY: 5,
        buttons: 0,
      }),
    ).toBe(false);
    expect(
      shouldSwitchToDesktopOnMouseMove({
        nowMs: 5000,
        lastTouchMs: 100,
        firesTouchEvents: false,
        pureCoarseTouch: false,
        movementX: 10,
        movementY: 0,
        buttons: 0,
      }),
    ).toBe(true);

    // Dedicated MobileHUD vs DesktopHUD routing (<=768px media query + touch overrides)
    const { shouldRenderMobileHud } = await import('../src/hooks/useMediaQuery');
    expect(shouldRenderMobileHud({ touchMode: 'auto', isMobileViewport: true, activeInputMode: 'desktop' })).toBe(true);
    expect(shouldRenderMobileHud({ touchMode: 'auto', isMobileViewport: false, activeInputMode: 'touch' })).toBe(true);
    expect(shouldRenderMobileHud({ touchMode: 'auto', isMobileViewport: false, activeInputMode: 'desktop' })).toBe(false);
    expect(shouldRenderMobileHud({ touchMode: 'off', isMobileViewport: true, activeInputMode: 'touch' })).toBe(false);
    expect(shouldRenderMobileHud({ touchMode: 'on', isMobileViewport: false, activeInputMode: 'desktop' })).toBe(true);

    // Dialogue pagination keeps short strings intact and splits long lines by sentences
    expect(paginateDialogueText('Short line.', 155)).toEqual(['Short line.']);
    const longLine =
      'The mist crawls up from the Zbruch stones tonight. Elder Miroslav swore an oath beneath the willow, yet silver alone cannot silence what wakes in the flooded barrow. Keep your fire ready, Vedun.';
    const pages = paginateDialogueText(longLine, 120);
    expect(pages.length).toBeGreaterThanOrEqual(2);
    expect(pages.every((p) => p.length <= 120)).toBe(true);
    expect(pages.join(' ')).toContain('flooded barrow.');
  });

  it('test_waystone_lore_markers_and_miroslav_reactive_trophy_bounties', () => {
    const sense = createSenseState();
    expect(sense.loreNotes.length).toBe(5);
    const waystones = sense.loreNotes.filter((n) => n.kind === 'waystone');
    expect(waystones.map((w) => w.id)).toEqual(['lore_waystone_mire', 'lore_waystone_barrow']);

    const engine = new ContractNarrativeEngine();
    engine.progress.shrineExamined = true;
    engine.progress.spiritPact = 'allied';
    const alliedConfront = engine.startNpcDialogue('miroslav', 'en');
    expect(alliedConfront.line).toContain('Zbruch spirit');

    engine.progress.spiritPact = 'banished';
    const banishedConfront = engine.startNpcDialogue('miroslav', 'ru');
    expect(banishedConfront.line).toContain('рассёк тень Збруча');

    engine.progress.leshySlain = true;
    const zoryanaPostBanished = engine.startNpcDialogue('zoryana', 'en');
    expect(zoryanaPostBanished.line).toContain('severed the shrine Echo');
    expect(zoryanaPostBanished.choices.length).toBe(2);
    const zoryanaBrew = engine.chooseOption('zoryana', 0, 'en');
    expect(zoryanaBrew.rewardHerbs).toBe(1);

    // Without trophies, Miroslav hides trophy turn-in choice
    const noTrophyVictory = engine.startNpcDialogue('miroslav', 'en', 0);
    expect(noTrophyVictory.choices.length).toBe(1);

    // With trophies > 0, Miroslav offers repeatable trophy bounty trade
    const withTrophyVictory = engine.startNpcDialogue('miroslav', 'en', 2);
    expect(withTrophyVictory.choices.length).toBe(2);
    const paid = engine.chooseOption('miroslav', 0, 'en');
    expect(paid.consumeTrophy).toBe(true);
    expect(paid.rewardSilver).toBe(45);
    expect(paid.rewardHerbs).toBe(1);
  });

  it('test_kinematics_gait_blink_speech_and_timed_blade_oil_expiry', async () => {
    const {
      computeGaitBiomechanics,
      evaluateEyelidBlink,
      evaluateLipSpeech,
      wrapAngleRad,
    } = await import('../src/systems/kinematics');

    expect(wrapAngleRad(Math.PI * 3)).toBeCloseTo(Math.PI, 4);
    expect(wrapAngleRad(-Math.PI * 1.5)).toBeCloseTo(Math.PI * 0.5, 4);

    // Turning right (+turnRate) while running leans torso into turn and twists pelvis opposite chest
    const runRightTurn = computeGaitBiomechanics({
      speed: 7.5,
      walkSpeed: 5.5,
      isMoving: true,
      isDashing: false,
      isGrounded: true,
      gaitPhase: Math.PI / 2,
      turnRateRadPerSec: 2.8,
      breath: 0.4,
    });
    expect(runRightTurn.runBlend).toBeGreaterThan(0.8);
    expect(runRightTurn.turnBank).toBeGreaterThan(0.05);
    expect(runRightTurn.pelvisTwist).toBeGreaterThan(0);
    expect(runRightTurn.chestTwist).toBeLessThan(0);

    // Eyelid blink stays bounded [0..1] across full cycle and combat squint raises baseline closure
    let maxTop = 0;
    for (let t = 0; t < 5.5; t += 0.02) {
      const b = evaluateEyelidBlink(t, 0.7, 0);
      expect(b.topDrop).toBeGreaterThanOrEqual(0);
      expect(b.topDrop).toBeLessThanOrEqual(1);
      if (b.topDrop > maxTop) maxTop = b.topDrop;
    }
    expect(maxTop).toBeGreaterThan(0.5);
    expect(evaluateEyelidBlink(2.5, 0.7, 0.4).topDrop).toBeGreaterThan(0.2);

    // Lip speech is completely shut when silent and opens dynamically when talking
    expect(evaluateLipSpeech(1.2, false).jawOpen).toBe(0);
    let maxJaw = 0;
    for (let t = 0; t < 2.0; t += 0.05) {
      const s = evaluateLipSpeech(t, true);
      if (s.jawOpen > maxJaw) maxJaw = s.jawOpen;
    }
    expect(maxJaw).toBeGreaterThan(0.4);

    // Timed Blade Oil (45s) decrements with stepCombatTimers and resets when expired
    const combat = createCombatState();
    combat.herbs = 2;
    expect(tryApplyOil(combat, 'necrophage')).toBe(true);
    expect(combat.oilCharges).toBe(12);
    expect(combat.oilTimer).toBe(45);

    stepCombatTimers(combat, 20);
    expect(combat.activeOil).toBe('necrophage');
    expect(combat.oilTimer).toBeCloseTo(25, 4);

    stepCombatTimers(combat, 26);
    expect(combat.oilTimer).toBe(0);
    expect(combat.activeOil).toBe('none');
    expect(combat.oilCharges).toBe(0);
  });

  it('test_act2_dam_drain_barrow_runes_echo_assembly_and_cursed_chest', async () => {
    const {
      BARROW_RELIC_SPOT,
      checkEchoAssembly,
      countLitBarrowRunes,
      CURSED_CHEST_SPOT,
      DAM_SPOT,
      findNearestInteractable,
      tryActivateBarrowRune,
      tryClaimBarrowRelic,
      tryDrainDam,
      tryOpenCursedChest,
    } = await import('../src/systems/senseAndAlchemy');
    const { getSignPowerMultiplier } = await import('../src/systems/signs');
    const { startCutscene, sampleCutscene } = await import('../src/systems/cutscenes');
    const { isWaterAt, WATER_LEVEL } = await import('../src/world/terrain');

    const sense = createSenseState();
    const combat = createCombatState();

    // 1. Water channel exists at normal WATER_LEVEL and drains when dam is pulled (-0.56)
    expect(isWaterAt(DAM_SPOT.x, DAM_SPOT.z, WATER_LEVEL)).toBe(true);
    expect(isWaterAt(DAM_SPOT.x, DAM_SPOT.z, -0.56)).toBe(false);

    const nearDam = findNearestInteractable(sense, DAM_SPOT.x + 0.3, DAM_SPOT.z);
    expect(nearDam?.kind).toBe('dam');
    expect(tryDrainDam(sense, combat)).toBe(true);
    expect(tryDrainDam(sense, combat)).toBe(false);
    expect(sense.damDrained).toBe(true);
    expect(combat.silver).toBe(80);

    // CS04 framing starts and completes with captionKey 'cutscene4'
    const cs04 = startCutscene('CS04');
    const frame0 = sampleCutscene(cs04, 0.2);
    expect(frame0.captionKey).toBe('cutscene4');
    expect(frame0.done).toBe(false);

    // 2. Sequential Barrow Runes 1 -> 2 -> 3 (wrong order resets)
    const wrongFirst = tryActivateBarrowRune(sense, 'rune_2');
    expect(wrongFirst.ok).toBe(false);
    expect(wrongFirst.reset).toBe(true);
    expect(countLitBarrowRunes(sense)).toBe(0);

    expect(tryActivateBarrowRune(sense, 'rune_1').ok).toBe(true);
    const wrongThird = tryActivateBarrowRune(sense, 'rune_3');
    expect(wrongThird.reset).toBe(true);
    expect(countLitBarrowRunes(sense)).toBe(0);

    expect(tryActivateBarrowRune(sense, 'rune_1').ok).toBe(true);
    expect(tryActivateBarrowRune(sense, 'rune_2').ok).toBe(true);
    const solved = tryActivateBarrowRune(sense, 'rune_3');
    expect(solved.ok).toBe(true);
    expect(solved.solved).toBe(true);
    expect(sense.barrowRunesSolved).toBe(true);

    // 3. Echo Assembly after 3/3 inspected tracks unseals Cursed Chest & boosts Sign Power
    const baseSignMult = getSignPowerMultiplier(20, 0, 0);
    expect(tryOpenCursedChest(sense, combat)).toEqual({ opened: false, locked: true });
    const sealedPrompt = findNearestInteractable(sense, CURSED_CHEST_SPOT.x, CURSED_CHEST_SPOT.z);
    expect(sealedPrompt?.kind).toBe('cursed_chest');
    if (sealedPrompt?.kind === 'cursed_chest') {
      expect(sealedPrompt.unlocked).toBe(false);
    }

    sense.tracks.forEach((tr) => {
      tr.inspected = true;
    });
    sense.tracksInspected = 3;
    combat.navMark = 40;
    expect(checkEchoAssembly(sense, combat)).toBe(true);
    expect(checkEchoAssembly(sense, combat)).toBe(false);
    expect(sense.echoAssemblyDone).toBe(true);
    expect(sense.resonanceStacks).toBe(1);
    expect(combat.navMark).toBe(20);
    expect(getSignPowerMultiplier(20, 0, sense.resonanceStacks)).toBeGreaterThan(baseSignMult);

    const openChest = tryOpenCursedChest(sense, combat);
    expect(openChest).toEqual({ opened: true, locked: false });
    expect(combat.silver).toBe(155);
    expect(combat.herbs).toBe(4);
    expect(combat.shieldHp).toBeGreaterThanOrEqual(25);

    // 4. Motivation Oath Barrow Relic rewards per motivation
    const nearRelic = findNearestInteractable(sense, BARROW_RELIC_SPOT.x, BARROW_RELIC_SPOT.z);
    expect(nearRelic?.kind).toBe('barrow_relic');

    const sSister = createSenseState();
    sSister.damDrained = true;
    sSister.barrowRunesSolved = true;
    const cSister = createCombatState();
    cSister.navMark = 40;
    expect(tryClaimBarrowRelic(sSister, cSister, 'find_sister')).toEqual({ claimed: true, trophyBonus: 0 });
    expect(cSister.shieldHp).toBeGreaterThanOrEqual(35);
    expect(cSister.navMark).toBe(15);

    const sDebt = createSenseState();
    sDebt.damDrained = true;
    sDebt.barrowRunesSolved = true;
    const cDebt = createCombatState();
    expect(tryClaimBarrowRelic(sDebt, cDebt, 'pay_debt')).toEqual({ claimed: true, trophyBonus: 1 });
    expect(cDebt.silver).toBe(180);

    const sCurse = createSenseState();
    sCurse.damDrained = true;
    sCurse.barrowRunesSolved = true;
    const cCurse = createCombatState();
    cCurse.navMark = 70;
    cCurse.hp = 80;
    expect(tryClaimBarrowRelic(sCurse, cCurse, 'break_curse')).toEqual({ claimed: true, trophyBonus: 0 });
    expect(cCurse.navMark).toBe(0);
    expect(cCurse.maxHp).toBe(140);
    expect(cCurse.hp).toBe(125);
  });

  it('test_act2_leshy_parley_barrow_guardian_quest_7of7_and_16_lang_i18n', async () => {
    const { findNearestInteractable } = await import('../src/systems/senseAndAlchemy');
    const { spawnBarrowGuardian } = await import('../src/systems/enemies');
    const { evaluateQuestGraph } = await import('../src/systems/questGraph');
    const { migrateSave } = await import('../src/core/save');
    const {
      getLocalizedBestiaryEntry,
      getLocalizedLoreNote,
      getLocalizedQuestNode,
      getLocalizedTrackEcho,
    } = await import('../src/core/narrativeI18n');
    const { createBestiaryState, getBestiarySnapshot } = await import('../src/systems/bestiary');

    // 1. Leshy non-hostile parley truce via resonance / silver vs provoke
    const enemies = createInitialEnemies('normal', groundHeightAt);
    const leshy = enemies.find((e) => e.id === 'leshy_boss')!;
    leshy.nonHostile = true;

    const sense = createSenseState();
    const nearLeshy = findNearestInteractable(sense, leshy.x + 1.2, leshy.z, leshy);
    expect(nearLeshy?.kind).toBe('leshy_parley');

    const engineTruce = new ContractNarrativeEngine('find_sister');
    const parleyStart = engineTruce.startNpcDialogue('leshy', 'en', 0, { resonanceStacks: 1, silver: 20 });
    expect(parleyStart.choices.length).toBe(3);
    const truceOutcome = engineTruce.chooseOption('leshy', 0, 'en');
    expect(truceOutcome.truceSealed).toBe(true);
    expect(truceOutcome.costSilver).toBe(0);
    expect(engineTruce.progress.leshyPacified).toBe(true);
    expect(engineTruce.progress.leshySlain).toBe(true);

    // Without resonance but with >=50 silver, truce costs 50 silver
    const engineSilver = new ContractNarrativeEngine('break_curse');
    engineSilver.startNpcDialogue('leshy', 'ru', 0, { resonanceStacks: 0, silver: 60 });
    const paidTruce = engineSilver.chooseOption('leshy', 0, 'ru');
    expect(paidTruce.truceSealed).toBe(true);
    expect(paidTruce.costSilver).toBe(50);

    // Direct attack breaks Leshy nonHostile stance
    leshy.nonHostile = true;
    resolveHeroMeleeHits(enemies, leshy.x, leshy.z + 1.2, Math.PI, createCombatState(), 3.0, 25, true);
    expect(leshy.nonHostile).toBe(false);

    // 2. Barrow Guardian boss spawn & 7/7 Quest Graph completion + save migration
    const barrowBoss = spawnBarrowGuardian('hard', groundHeightAt);
    expect(barrowBoss.id).toBe('barrow_guardian');
    expect(barrowBoss.isBoss).toBe(true);
    expect(barrowBoss.isBarrowBoss).toBe(true);
    expect(barrowBoss.maxHp).toBeGreaterThan(200);

    engineTruce.progress.zoryanaHelped = true;
    engineTruce.progress.shrineExamined = true;
    engineTruce.progress.spiritPact = 'allied';
    engineTruce.progress.barrowCleared = true;
    const qComplete = evaluateQuestGraph(
      {
        motivation: 'find_sister',
        contract: engineTruce.progress,
        braziersLit: 3,
        braziersTotal: 3,
        totemsPurged: 3,
        totemsTotal: 3,
        loreFound: 5,
      },
      'en',
    );
    expect(qComplete.completedCount).toBe(7);
    expect(qComplete.totalCount).toBe(7);

    const saved = migrateSave({
      seed: 42,
      damDrained: true,
      barrowCleared: true,
      resonanceStacks: 2,
      leshyPacified: true,
    });
    expect(saved.damDrained).toBe(true);
    expect(saved.barrowCleared).toBe(true);
    expect(saved.resonanceStacks).toBe(2);
    expect(saved.leshyPacified).toBe(true);

    // 3. All 16 languages return localized Act 2 UI, Quests, Echoes, Lore, and Bestiary text
    const bestiaryEntries = getBestiarySnapshot(createBestiaryState()).entries;
    for (const opt of LANGUAGE_OPTIONS) {
      const tr = getT(opt.code);
      expect(tr.damPrompt.length).toBeGreaterThan(0);
      expect(tr.barrowRunePrompt.length).toBeGreaterThan(0);
      expect(tr.cursedChestPrompt.length).toBeGreaterThan(0);
      expect(tr.barrowRelicPrompt.length).toBeGreaterThan(0);
      expect(tr.leshyParleyPrompt.length).toBeGreaterThan(0);
      expect(tr.barrowBossName.length).toBeGreaterThan(0);
      expect(tr.cutscene4.length).toBeGreaterThan(0);
      expect(tr.herbsLabel.length).toBeGreaterThan(0);

      const qNode = getLocalizedQuestNode('flooded_barrow', 'break_curse', opt.code);
      expect(qNode.title.length).toBeGreaterThan(0);
      expect(qNode.description.length).toBeGreaterThan(0);

      const echo = getLocalizedTrackEcho('trk_1', 'a', 'b', 'c', 'd', opt.code);
      expect(echo.title.length).toBeGreaterThan(0);
      expect(echo.line.length).toBeGreaterThan(0);

      const lore = getLocalizedLoreNote('lore_barrow', 'a', 'b', 'c', 'd', opt.code);
      expect(lore.title.length).toBeGreaterThan(0);
      expect(lore.body.length).toBeGreaterThan(0);

      const beast = getLocalizedBestiaryEntry(bestiaryEntries[0], opt.code);
      expect(beast.name.length).toBeGreaterThan(0);
      expect(beast.tactic.length).toBeGreaterThan(0);
    }
  });
});
