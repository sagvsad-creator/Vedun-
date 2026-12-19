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

  it('test_settings_default_english_16_languages_and_space_jump', () => {
    const def = createDefaultSettings();
    expect(def.language).toBe('en');
    expect(def.keybinds.jump.primary).toBe('Space');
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

    const ordered = new MusicCarouselPlayer({ shuffle: false });
    expect(ordered.getSnapshot().currentIndex).toBe(0);
    ordered.prev();
    expect(ordered.getSnapshot().currentIndex).toBe(7);
    ordered.next();
    expect(ordered.getSnapshot().currentIndex).toBe(0);
    ordered.selectTrack(4);
    expect(ordered.getSnapshot().currentIndex).toBe(4);
    ordered.dispose();

    const shuffled = new MusicCarouselPlayer({ randomFn: () => 0.37 });
    const playOrder = shuffled.getPlayOrder();
    expect(playOrder.length).toBe(8);
    expect(new Set(playOrder).size).toBe(8);
    expect(shuffled.getSnapshot().currentIndex).toBe(playOrder[0]);
    const visited = new Set<number>([shuffled.getSnapshot().currentIndex]);
    for (let i = 1; i < 8; i++) {
      shuffled.next();
      visited.add(shuffled.getSnapshot().currentIndex);
    }
    expect(visited.size).toBe(8);
    shuffled.next();
    expect(shuffled.getSnapshot().currentIndex).toBe(playOrder[0]);
    shuffled.prev();
    expect(shuffled.getSnapshot().currentIndex).toBe(playOrder[7]);
    shuffled.dispose();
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

    (hub as unknown as { handlePointerDown: (e: PointerEvent) => void }).handlePointerDown({
      button: 2,
      pointerType: 'mouse',
      target: canvasMock,
      clientX: 100,
      clientY: 100,
      preventDefault() {},
    } as unknown as PointerEvent);
    expect(hub.isCameraSteering()).toBe(true);

    // Simulate pointermove after RMB was released outside window/iframe (buttons === 0)
    (hub as unknown as { handlePointerMove: (e: PointerEvent) => void }).handlePointerMove({
      pointerType: 'mouse',
      buttons: 0,
      clientX: 140,
      clientY: 110,
    } as unknown as PointerEvent);
    expect(hub.isCameraSteering()).toBe(false);
  });

  it('test_dual_mouse_lmb_free_orbit_tap_attack_and_lmb_rmb_autorun', () => {
    const hub = new InputHub();
    const canvasMock = { contains: () => false } as unknown as HTMLElement;
    hub.setCanvasTarget(canvasMock);
    hub.setKeybinds(createDefaultSettings().keybinds);
    hub.setGameplayMouseEnabled(true);

    const down = (hub as unknown as { handlePointerDown: (e: PointerEvent) => void }).handlePointerDown.bind(hub);
    const move = (hub as unknown as { handlePointerMove: (e: PointerEvent) => void }).handlePointerMove.bind(hub);
    const up = (hub as unknown as { handlePointerUp: (e: PointerEvent) => void }).handlePointerUp.bind(hub);

    // 1. LMB drag >= 4px enters free camera orbit WITHOUT steering hero and does NOT trigger attack on release
    down({ button: 0, pointerType: 'mouse', target: canvasMock, clientX: 200, clientY: 200, preventDefault() {} } as unknown as PointerEvent);
    move({ pointerType: 'mouse', buttons: 1, clientX: 230, clientY: 205 } as unknown as PointerEvent);
    expect(hub.isCameraFreeLook()).toBe(true);
    expect(hub.isCameraSteering()).toBe(false);
    const orb = hub.consumeOrbitDelta();
    expect(orb.dx).toBe(30);
    up({ button: 0, pointerType: 'mouse', clientX: 230, clientY: 205 } as unknown as PointerEvent);
    expect(hub.isCameraFreeLook()).toBe(false);
    expect(hub.consume('attack_light')).toBe(false);

    // 2. Quick crisp LMB tap triggers Mouse0 attack_light
    down({ button: 0, pointerType: 'mouse', target: canvasMock, clientX: 200, clientY: 200, preventDefault() {} } as unknown as PointerEvent);
    up({ button: 0, pointerType: 'mouse', clientX: 201, clientY: 200 } as unknown as PointerEvent);
    expect(hub.consume('attack_light')).toBe(true);

    // 3. Holding LMB + RMB triggers dual-button forward run + camera steering
    down({ button: 0, pointerType: 'mouse', target: canvasMock, clientX: 200, clientY: 200, preventDefault() {} } as unknown as PointerEvent);
    down({ button: 2, pointerType: 'mouse', target: canvasMock, clientX: 200, clientY: 200, preventDefault() {} } as unknown as PointerEvent);
    expect(hub.isDualMouseForward()).toBe(true);
    expect(hub.isCameraSteering()).toBe(true);
    up({ button: 0, pointerType: 'mouse', clientX: 200, clientY: 200 } as unknown as PointerEvent);
    up({ button: 2, pointerType: 'mouse', clientX: 200, clientY: 200 } as unknown as PointerEvent);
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

  it('test_full_body_flight_swim_fencing_ranged_and_facial_expressions', async () => {
    const { computeFullBodyMotion, evaluateFacialExpression } = await import('../src/systems/kinematics');

    // 1. Walk/run spine counter-twist & forefoot toe roll
    const runMotion = computeFullBodyMotion({
      elapsed: 1.2,
      runBlend: 1.0,
      gaitPhase: Math.PI / 2,
      isMoving: true,
      isDashing: false,
      isGrounded: true,
      vy: 0,
      waterDepth: 0,
      breath: 0.2,
      turnBank: 0.1,
      attackPhase: 'idle',
      attackHeavy: false,
      comboIndex: 0,
      castingSign: null,
      activeAbility: null,
      currentStance: 'idle',
      hurtFlash: false,
    });
    expect(runMotion.lumbarYaw).toBeGreaterThan(0);
    expect(runMotion.chestYaw).toBeLessThan(0);
    expect(runMotion.toeBendR).toBeGreaterThan(0.3);
    expect(runMotion.flightFactor).toBe(0);
    expect(runMotion.swimFactor).toBe(0);

    // 2. Aerial jump / flight poise
    const flightMotion = computeFullBodyMotion({
      elapsed: 2.0,
      runBlend: 0.6,
      gaitPhase: 0,
      isMoving: true,
      isDashing: false,
      isGrounded: false,
      vy: 6.0,
      waterDepth: 0,
      breath: 0,
      turnBank: 0,
      attackPhase: 'idle',
      attackHeavy: false,
      comboIndex: 0,
      castingSign: null,
      activeAbility: null,
      currentStance: 'idle',
      hurtFlash: false,
    });
    expect(flightMotion.flightFactor).toBe(1);
    expect(flightMotion.flightWingSpread).toBeGreaterThan(0.4);
    expect(flightMotion.flightPitch).toBeLessThan(0);

    // 3. Creek wading / breaststroke swimming
    const swimMotion = computeFullBodyMotion({
      elapsed: 0.4,
      runBlend: 0.5,
      gaitPhase: 0,
      isMoving: true,
      isDashing: false,
      isGrounded: true,
      vy: 0,
      waterDepth: 0.42,
      breath: 0,
      turnBank: 0,
      attackPhase: 'idle',
      attackHeavy: false,
      comboIndex: 0,
      castingSign: null,
      activeAbility: null,
      currentStance: 'idle',
      hurtFlash: false,
    });
    expect(swimMotion.swimFactor).toBe(1);
    expect(swimMotion.lumbarPitch).toBeGreaterThan(0.15);
    expect(Math.abs(swimMotion.swimStroke)).toBeGreaterThan(0.1);

    // 4. Fencing lunge & Ranged Perun aim clavicles
    const lungeMotion = computeFullBodyMotion({
      elapsed: 1.0,
      runBlend: 0.8,
      gaitPhase: 0,
      isMoving: true,
      isDashing: false,
      isGrounded: true,
      vy: 0,
      waterDepth: 0,
      breath: 0,
      turnBank: 0,
      attackPhase: 'active',
      attackHeavy: true,
      comboIndex: 0,
      castingSign: null,
      activeAbility: 'lunge',
      currentStance: 'silver_ready',
      hurtFlash: false,
    });
    expect(lungeMotion.fencingFactor).toBe(1);
    expect(lungeMotion.clavicleProtractR).toBeGreaterThan(0.2);

    const perunMotion = computeFullBodyMotion({
      elapsed: 1.0,
      runBlend: 0,
      gaitPhase: 0,
      isMoving: false,
      isDashing: false,
      isGrounded: true,
      vy: 0,
      waterDepth: 0,
      breath: 0,
      turnBank: 0,
      attackPhase: 'idle',
      attackHeavy: false,
      comboIndex: 0,
      castingSign: null,
      activeAbility: 'perun',
      currentStance: 'svarog',
      hurtFlash: false,
    });
    expect(perunMotion.rangedAimFactor).toBe(1);
    expect(perunMotion.clavicleRaiseL).toBeGreaterThan(0.1);
    expect(perunMotion.clavicleProtractL).toBeGreaterThan(0.15);

    // 5. Facial expressions: talking, hurt wince, exertion, neutral idle
    const talkFace = evaluateFacialExpression({
      elapsed: 0.28,
      seedOffset: 0.5,
      isTalking: true,
      attackPhase: 'idle',
      attackHeavy: false,
      castingSign: null,
      activeAbility: null,
      hurtFlash: false,
      isDashing: false,
      isGrounded: true,
      waterDepth: 0,
    });
    expect(talkFace.jawOpen).toBeGreaterThan(0);
    expect(talkFace.lipCornerPull).toBeGreaterThan(0.2);

    const hurtFace = evaluateFacialExpression({
      elapsed: 1.1,
      seedOffset: 0.2,
      isTalking: false,
      attackPhase: 'idle',
      attackHeavy: false,
      castingSign: null,
      activeAbility: null,
      hurtFlash: true,
      isDashing: false,
      isGrounded: true,
      waterDepth: 0,
    });
    expect(hurtFace.browFurrow).toBeGreaterThan(0.7);
    expect(hurtFace.jawOpen).toBeGreaterThan(0.6);
    expect(hurtFace.lipCornerPull).toBeLessThan(0);

    const idleFace = evaluateFacialExpression({
      elapsed: 1.1,
      seedOffset: 0.2,
      isTalking: false,
      attackPhase: 'idle',
      attackHeavy: false,
      castingSign: null,
      activeAbility: null,
      hurtFlash: false,
      isDashing: false,
      isGrounded: true,
      waterDepth: 0,
    });
    expect(idleFace.jawOpen).toBe(0);
    expect(idleFace.browFurrow).toBeLessThan(0.2);

    expect(lungeMotion.wristTwistR).toBeGreaterThan(0.3);
    expect(perunMotion.rangedTriggerCurl).toBeGreaterThan(0.5);
    expect(Math.abs(swimMotion.swimKick)).toBeGreaterThan(0.1);
  });

  it('expands playable world to 68m with outer landmarks, herbs, and patrols while preserving inner clearing', async () => {
    const { CLEARING_OBSTACLES, groundHeightAt } = await import('../src/world/terrain');
    const { createInitialEnemies } = await import('../src/systems/enemies');
    const { createSenseState } = await import('../src/systems/senseAndAlchemy');
    const { createHeroLocomotionState, stepHeroLocomotion } = await import('../src/systems/movement');
    const tuning = (await import('../src/data/helloTuning.json')).default;

    expect(tuning.arenaRadius).toBe(220);
    expect(CLEARING_OBSTACLES.length).toBeGreaterThanOrEqual(12);
    expect(CLEARING_OBSTACLES[7]).toMatchObject({ x: 28.0, z: -6.0 });
    expect(CLEARING_OBSTACLES[8]).toMatchObject({ x: -29.0, z: 8.0 });
    expect(CLEARING_OBSTACLES[10]).toMatchObject({ x: -18.0, z: -36.0 });
    expect(CLEARING_OBSTACLES[11]).toMatchObject({ x: 32.0, z: 22.0 });

    const hero = createHeroLocomotionState(100, groundHeightAt, 56, 0);
    const moveRes = stepHeroLocomotion(
      hero,
      { forward: 1, right: 0, cameraYaw: Math.PI / 2, dashPressed: false },
      0.016,
      tuning,
      groundHeightAt,
      CLEARING_OBSTACLES,
    );
    expect(moveRes.moved).toBeGreaterThan(0);
    expect(Math.hypot(hero.x, hero.z)).toBeGreaterThan(55);

    const enemies = createInitialEnemies('story', groundHeightAt);
    expect(enemies.some((e) => e.id === 'drowner_outer_e')).toBe(true);
    expect(enemies.some((e) => e.id === 'upyr_outer_w')).toBe(true);
    expect(enemies.some((e) => e.id === 'bandit_outer_n')).toBe(true);
    expect(enemies.some((e) => e.id === 'drowner_outer_se')).toBe(true);

    const sense = createSenseState();
    expect(sense.herbs.length).toBe(8);
    expect(sense.loreNotes.length).toBe(5);
  });

  it('breaks bandit guard on 2nd consecutive blocked light hit and staggers foes via triggerParryShockwave', async () => {
    const { createCombatState } = await import('../src/systems/combat');
    const { createInitialEnemies, resolveHeroMeleeHits, triggerParryShockwave } = await import('../src/systems/enemies');
    const { groundHeightAt } = await import('../src/world/terrain');

    const enemies = createInitialEnemies('story', groundHeightAt);
    const bandit = enemies.find((e) => e.id === 'bandit_1')!;
    const combat = createCombatState();
    combat.blade = 'steel';

    // First frontal light hit is blocked and builds guardStrain
    const hit1 = resolveHeroMeleeHits(enemies, bandit.x, bandit.z + 1.4, Math.PI, combat, 2.8, 22, false);
    expect(hit1.hits[0].blocked).toBe(true);
    expect(bandit.guardStrain).toBe(1);
    expect(bandit.hasBlockedFront).toBe(true);

    // Second frontal light hit shatters guard cleanly
    combat.swingHitIds.clear();
    const hit2 = resolveHeroMeleeHits(enemies, bandit.x, bandit.z + 1.4, Math.PI, combat, 2.8, 22, false);
    expect(hit2.hits[0].blocked).toBe(false);
    expect(hit2.hits[0].guardBroken).toBe(true);
    expect(bandit.hasBlockedFront).toBe(false);
    expect(bandit.phase).toBe('staggered');

    // Parry shockwave breaks fresh bandit guard & staggers nearby monsters
    const enemies2 = createInitialEnemies('story', groundHeightAt);
    const bandit2 = enemies2.find((e) => e.id === 'bandit_1')!;
    const sw = triggerParryShockwave(enemies2, bandit2.x, bandit2.z + 2.0, 4.6, 18);
    expect(sw.hits.some((h) => h.id === 'bandit_1' && h.guardBroken)).toBe(true);
    expect(bandit2.hasBlockedFront).toBe(false);
    expect(bandit2.phase).toBe('staggered');
  });

  it('provides localized campfire chronicles, wisp whispers, and lazy InkJS dialogue initialization', async () => {
    const { getLocalizedCampfireChronicle, getLocalizedWispWhisper } = await import('../src/core/narrativeI18n');
    const { ContractNarrativeEngine } = await import('../src/systems/contracts');

    const dawnRu = getLocalizedCampfireChronicle('dawn', 'ru');
    const duskEn = getLocalizedCampfireChronicle('dusk', 'en');
    expect(dawnRu.title).toContain('РАССВЕТ');
    expect(duskEn.line.length).toBeGreaterThan(20);

    const wispDam = getLocalizedWispWhisper('dam', 'ru');
    const wispCircle = getLocalizedWispWhisper('perun_circle', 'en');
    expect(wispDam.title).toContain('ЗАПРУДА');
    expect(wispCircle.line).toContain('Perun');

    const engine = new ContractNarrativeEngine('find_sister');
    const dlg = engine.startNpcDialogue('zoryana', 'ru');
    expect(dlg.speaker.length).toBeGreaterThan(0);
    expect(dlg.choices.length).toBeGreaterThan(0);
  });

  it('simulates hero cloak with Verlet integration, pinned collar, run drag, and back collision clamp', async () => {
    const { CloakVerletSim } = await import('../src/systems/clothVerlet');
    const cols = 11;
    const rows = 15;
    const rest = new Float32Array(cols * rows * 3);
    for (let r = 0; r < rows; r++) {
      const u = r / (rows - 1);
      const y = 0.61 - u * 1.22;
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 3;
        const x = ((c / (cols - 1)) - 0.5) * 0.74 * (0.6 + u * 0.58);
        rest[i] = x;
        rest[i + 1] = y;
        rest[i + 2] = -0.04 - u * 0.22;
      }
    }

    const sim = new CloakVerletSim(rest, { cols, rows });
    const out = new Float32Array(rest);

    for (let step = 0; step < 25; step++) {
      sim.step(
        {
          dt: 0.016,
          elapsed: step * 0.016,
          moveSpeed: 9.5,
          walkSpeed: 5.8,
          runBlend: 1,
          isDashing: false,
          isGrounded: true,
          vy: 0,
          waterDepth: 0,
          turnRate: 2.5,
          leanAngle: 0.22,
        },
        out,
      );
    }

    // Top shoulder collar (row 0) stays strictly pinned
    for (let c = 0; c < cols; c++) {
      expect(out[c * 3]).toBeCloseTo(rest[c * 3], 5);
      expect(out[c * 3 + 1]).toBeCloseTo(rest[c * 3 + 1], 5);
      expect(out[c * 3 + 2]).toBeCloseTo(rest[c * 3 + 2], 5);
    }

    // Bottom hem streams backward behind torso without clipping forward
    const hemCenterIdx = ((rows - 1) * cols + 5) * 3;
    expect(out[hemCenterIdx + 2]).toBeLessThan(rest[hemCenterIdx + 2] - 0.03);
    expect(out[hemCenterIdx + 2]).toBeLessThanOrEqual(-0.02 - 0.09 + 1e-4);
    expect(Number.isFinite(out[hemCenterIdx])).toBe(true);
  });

  it('clamps CameraController orbit, projects XZ forward, suspends controls on modal lock, and slerps yaw across PI', async () => {
    const THREE = await import('three');
    const { CameraController, slerpActorYaw } = await import('../src/view/cameraController');

    const ctrl = new CameraController({ initialYaw: 0, initialPitch: 0.4, initialDistance: 6.4 });
    const fwd = ctrl.getForwardXZ();
    expect(fwd.y).toBe(0);
    expect(Math.hypot(fwd.x, fwd.z)).toBeCloseTo(1, 4);

    // Polar pitch and zoom distance clamp safely
    ctrl.applyOrbitDelta(0, 9999);
    expect(ctrl.orbitPitch).toBeCloseTo(1.06, 4);
    ctrl.applyOrbitDelta(0, -9999);
    expect(ctrl.orbitPitch).toBeCloseTo(0.14, 4);
    ctrl.applyWheelDelta(99999);
    expect(ctrl.orbitDistance).toBeCloseTo(12.5, 4);

    // Modal lock blocks camera orbit/wheel deltas
    const yawBeforeLock = ctrl.orbitYaw;
    ctrl.setControlsActive(false);
    ctrl.applyOrbitDelta(120, 40);
    ctrl.applyWheelDelta(-500);
    expect(ctrl.orbitYaw).toBe(yawBeforeLock);
    expect(ctrl.orbitDistance).toBeCloseTo(12.5, 4);

    // Target assignment preserves independent camera orbit
    const dummyTarget = new THREE.Object3D();
    dummyTarget.position.set(10, 0, -5);
    ctrl.setTarget(dummyTarget, 'bandit_1');
    expect(ctrl.getTargetObject()).toBe(dummyTarget);
    expect(ctrl.getTargetId()).toBe('bandit_1');

    // Quaternion.slerp interpolates cleanly across +/- PI seam
    const q = new THREE.Quaternion();
    slerpActorYaw(q, Math.PI - 0.1, 1);
    slerpActorYaw(q, -Math.PI + 0.1, 0.5);
    const forwardVec = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    expect(forwardVec.z).toBeLessThan(-0.98);
  });

  it('generates deterministic multi-biome worldGen chunks, split seeds, and valid nest spacing', async () => {
    const {
      ChunkCellPersistence,
      createSplitSeeds,
      generateChunkFlora,
      generateWorldNests,
      getBiomeAt,
      WORLD_ANCHORS,
    } = await import('../src/world/worldGen');

    const seedsA = createSplitSeeds(74129);
    const seedsB = createSplitSeeds(74129);
    expect(seedsA).toEqual(seedsB);
    expect(new Set(Object.values(seedsA)).size).toBe(6);

    expect(getBiomeAt(0, 0)).toBe('okolitsa');
    expect(getBiomeAt(-95, -80)).toBe('barrow_mire');
    expect(getBiomeAt(95, -45)).toBe('dense_forest');
    expect(getBiomeAt(74, -84)).toBe('field_road');

    const flora1 = generateChunkFlora(1, -1, seedsA.floraSeed);
    const flora2 = generateChunkFlora(1, -1, seedsB.floraSeed);
    expect(flora1.length).toBeGreaterThanOrEqual(5);
    expect(flora1.length).toBe(flora2.length);
    expect(flora1[0]).toEqual(flora2[0]);

    const cache = new ChunkCellPersistence();
    cache.markFelled('0,0', 3);
    expect(cache.get('0,0')?.felledIndices).toEqual([3]);

    const nests = generateWorldNests(seedsA.nestSeed);
    expect(nests.length).toBeGreaterThanOrEqual(7);
    const occupiedCount = nests.filter((n) => n.hostType !== 'none').length;
    expect(occupiedCount / nests.length).toBeGreaterThanOrEqual(1 / 6);

    for (const nest of nests) {
      for (const anchor of WORLD_ANCHORS) {
        expect(Math.hypot(nest.x - anchor.x, nest.z - anchor.z)).toBeGreaterThanOrEqual(49.5);
      }
    }
    for (let i = 0; i < nests.length; i++) {
      for (let j = i + 1; j < nests.length; j++) {
        expect(Math.hypot(nests[i].x - nests[j].x, nests[i].z - nests[j].z)).toBeGreaterThanOrEqual(79.5);
      }
    }
  });

  it('tracks Tale Notebook truth, auto-verified clues, hidden Rightness tiers, trade pricing, and rumors', async () => {
    const {
      applyRightness,
      arcSet,
      createInitialNotebook,
      getRightnessTier,
      getRightnessTitle,
      getTradePriceMultiplier,
      hydrateNotebook,
      markTruthChecked,
      notebookAdd,
      notebookAddClue,
      pickRumor,
    } = await import('../src/systems/notebook');

    const nb = createInitialNotebook();
    expect(nb.rightness).toBe(20);
    expect(getRightnessTier(nb)).toBe('stranger');
    expect(getTradePriceMultiplier(nb)).toBe(1.0);

    // Clue auto-verifies once clueCount reaches clueMax
    const c1 = notebookAddClue(nb, 'clue_dough', 'След теста', 'Крошка у межи', 2, 'kolobok');
    expect(c1.verifiedNow).toBe(false);
    expect(c1.entry.truth).toBe('halftruth');
    const c2 = notebookAddClue(nb, 'clue_dough', 'След теста', 'Зола у печи', 2, 'kolobok');
    expect(c2.verifiedNow).toBe(true);
    expect(c2.entry.truth).toBe('verified');

    // False entry starts unchecked until lived/checked
    notebookAdd(nb, {
      id: 'lie_1',
      title: 'Ложный слух',
      kind: 'rumor',
      body: 'Лиса берёт только медь.',
      truth: 'false',
      truthChecked: false,
      rightnessDelta: 0,
    });
    expect(markTruthChecked(nb, 'lie_1')).toBe(true);
    expect(nb.entries.find((e) => e.id === 'lie_1')?.truthChecked).toBe(true);

    // Deterministic rumor selection
    const r1 = pickRumor(nb, 74129, 2);
    expect(r1).not.toBeNull();
    expect(nb.rumorsSeen.includes(r1!.id)).toBe(true);

    // Rightness bounds & world tiers (meat / stranger / known / legend)
    applyRightness(nb, -100);
    expect(nb.rightness).toBe(0);
    expect(getRightnessTier(nb)).toBe('meat');
    expect(getTradePriceMultiplier(nb)).toBe(1.2);

    applyRightness(nb, 70);
    expect(getRightnessTier(nb)).toBe('known');
    expect(getTradePriceMultiplier(nb)).toBe(0.9);
    expect(getRightnessTitle(nb, 'ru')).toBe('Свой по приметам');

    applyRightness(nb, 50);
    expect(nb.rightness).toBe(100);
    expect(getRightnessTier(nb)).toBe('legend');
    expect(getTradePriceMultiplier(nb)).toBe(0.85);

    arcSet(nb, 'kolobok', 'resolved', 'Колобок остался сторожем.');
    const roundTrip = hydrateNotebook(JSON.parse(JSON.stringify(nb)));
    expect(roundTrip.arcs.kolobok.status).toBe('resolved');
    expect(roundTrip.rightness).toBe(100);
  });

  it('manages procedural contracts (max 2 active, failure mutation), 2x night echoes, and density alerts', async () => {
    const {
      acceptContract,
      completeContract,
      failAndMutateContract,
      generateContractsBoard,
    } = await import('../src/systems/contractGen');
    const { createEchoEvent, RuntimeDensityValidator, tickEchoEvents } = await import('../src/systems/echoAndDensity');
    const { generateWorldNests } = await import('../src/world/worldGen');

    const nests = generateWorldNests(74129);
    const board = generateContractsBoard(9988, nests, 1, 4);
    expect(board.length).toBe(4);
    expect(acceptContract(board, board[0].id)).toBe(true);
    expect(acceptContract(board, board[1].id)).toBe(true);
    // Max 2 active enforced
    expect(acceptContract(board, board[2].id)).toBe(false);

    const prevTier = board[0].tier;
    const prevReward = board[0].silverReward;
    const prevPts = board[0].routePoints.length;
    failAndMutateContract(board[0]);
    expect(board[0].tier).toBe(prevTier + 1);
    expect(board[0].silverReward).toBeGreaterThan(prevReward);
    expect(board[0].routePoints.length).toBe(prevPts - 1);
    expect(board[0].status).toBe('mutated');

    const done = completeContract(board[0]);
    expect(done.silver).toBe(board[0].silverReward);

    // Night accelerates echo maturation 2x faster than dawn
    const dayEcho = [createEchoEvent('day_k', 'kolobok_ded', 1.2)];
    const nightEcho = [createEchoEvent('night_k', 'kolobok_ded', 1.2)];
    const maturedDay = tickEchoEvents(dayEcho, 0.7, 'dawn');
    const maturedNight = tickEchoEvents(nightEcho, 0.7, 'night');
    expect(maturedDay.length).toBe(0);
    expect(maturedNight.length).toBe(1);
    expect(nightEcho[0].progressDays).toBeCloseTo(1.4, 4);
    expect(dayEcho[0].progressDays).toBeCloseTo(0.7, 4);

    // Runtime density validator fires [density] warnings after >30s walk without sightings, >200m POI, >70% uniformity
    const validator = new RuntimeDensityValidator();
    const res = validator.evaluate({
      walkSeconds: 32,
      heroX: 0,
      heroZ: 0,
      lastLivingSightingWalkSec: 0,
      nests: [],
      nearbyAnchorDistances: [220],
      dominantFloraRatio: 0.85,
    });
    expect(res.checked).toBe(true);
    expect(res.needLivingSpawn).toBe(true);
    expect(res.needPoiSpawn).toBe(true);
    expect(res.needFloraDiversity).toBe(true);
    expect(res.warnings.some((w) => w.includes('[density]'))).toBe(true);
  });

  it('executes full Skazka InkJS narrative arcs, Rightness gating, Echo queue, and conditional Rewrite ending', async () => {
    const { createInitialNotebook } = await import('../src/systems/notebook');
    const nb = createInitialNotebook();
    const engine = new ContractNarrativeEngine('break_curse');
    engine.attachNotebook(nb, 74129, 2);

    // 1. Wanderer shares rumor & increments Notebook via InkJS external function
    const wandDlg = engine.startNpcDialogue('wanderer', 'ru');
    expect(wandDlg.choices.length).toBeGreaterThanOrEqual(2);
    const wandOut = engine.chooseOption('wanderer', 0, 'ru');
    expect(wandOut.notebookChanged).toBe(true);
    expect(nb.rumorsSeen.length).toBe(1);

    // Low Rightness (<20) triggers meat-tier refusal from Wanderer
    nb.rightness = 12;
    const wandRefusal = engine.startNpcDialogue('wanderer', 'ru');
    expect(wandRefusal.line).toContain('бродяга');
    nb.rightness = 35;

    // 2. Act I Kolobok guardian ending unlocks Kolobok-Ded flag + adds Echo event + resolves arc
    engine.startNpcDialogue('kolobok', 'ru');
    const kOut = engine.chooseOption('kolobok', 0, 'ru');
    expect(kOut.emittedEchoes.length).toBeGreaterThanOrEqual(1);
    expect(nb.arcs.kolobok.status).toBe('resolved');
    expect(engine.progress.act1KolobokOutcome).toBe('ded');

    // 3. Act II Baba Yaga return child vs Malaja Yaga (once shrine_examined is true)
    engine.progress.shrineExamined = true;
    const yagaStart = engine.startNpcDialogue('yaga', 'ru');
    expect(yagaStart.choices.length).toBe(3);
    engine.chooseOption('yaga', 1, 'ru');
    expect(engine.progress.act2BrotherOutcome).toBe('malaja_yaga');

    // 4. Act III Flooded Barrow Inverted Stove has 3 endings + Leave when Kolobok-Ded survived
    const bottomDlg = engine.startNpcDialogue('barrow_bottom', 'ru');
    expect(bottomDlg.choices.length).toBe(4);
    const rewriteOut = engine.chooseOption('barrow_bottom', 2, 'ru');
    expect(rewriteOut.chosenOutcome).toBe('rewrite');
    expect(engine.progress.act3Ending).toBe('rewrite');
    expect(nb.arcs.own_story.status).toBe('resolved');
  });

  it('supports WoW A/D Y-turn without RMB vs target-lock slerp facing while strafing', async () => {
    const { createHeroLocomotionState, stepHeroLocomotion } = await import('../src/systems/movement');
    const { groundHeightAt } = await import('../src/world/terrain');
    const tuning = (await import('../src/data/helloTuning.json')).default;

    // A/D without RMB turns hero yaw smoothly
    const hero = createHeroLocomotionState(100, groundHeightAt, 0, 4.5);
    const initialYaw = hero.yaw;
    stepHeroLocomotion(
      hero,
      { forward: 0, right: 0, turnInput: 1, cameraYaw: Math.PI, steerWithCamera: false, dashPressed: false },
      0.2,
      tuning,
      groundHeightAt,
      [],
    );
    expect(hero.yaw).toBeGreaterThan(initialYaw + 0.3);

    // Locked target forces hero to face target while orbiting/strafing on A/D
    const heroLocked = createHeroLocomotionState(100, groundHeightAt, 0, 10);
    heroLocked.yaw = 0; // initially facing away (+Z)
    for (let i = 0; i < 20; i++) {
      stepHeroLocomotion(
        heroLocked,
        {
          forward: 0,
          right: 1,
          turnInput: 0,
          lockedTargetPos: { x: 0, z: 0 },
          cameraYaw: Math.PI,
          steerWithCamera: false,
          dashPressed: false,
        },
        0.05,
        tuning,
        groundHeightAt,
        [],
      );
    }
    const facingZ = Math.cos(heroLocked.yaw);
    expect(facingZ).toBeLessThan(-0.7);

    // Target-lock A/D strafe vector MUST stay perpendicular to target regardless of LMB free-look cameraYaw
    const heroOrb1 = createHeroLocomotionState(100, groundHeightAt, 0, 10);
    const heroOrb2 = createHeroLocomotionState(100, groundHeightAt, 0, 10);
    stepHeroLocomotion(
      heroOrb1,
      { forward: 0, right: 1, turnInput: 0, lockedTargetPos: { x: 0, z: 0 }, cameraYaw: 0, dashPressed: false },
      0.05,
      tuning,
      groundHeightAt,
      [],
    );
    stepHeroLocomotion(
      heroOrb2,
      { forward: 0, right: 1, turnInput: 0, lockedTargetPos: { x: 0, z: 0 }, cameraYaw: Math.PI, dashPressed: false },
      0.05,
      tuning,
      groundHeightAt,
      [],
    );
    expect(heroOrb1.x).toBeCloseTo(heroOrb2.x, 4);
    expect(heroOrb1.z).toBeCloseTo(heroOrb2.z, 4);

    // LMB+RMB cursor-directed run moves directly toward moveTowardDir vector
    const heroCursor = createHeroLocomotionState(100, groundHeightAt, 0, 4.5);
    for (let i = 0; i < 12; i++) {
      stepHeroLocomotion(
        heroCursor,
        {
          forward: 1,
          right: 0,
          moveTowardDir: { x: Math.SQRT1_2, z: -Math.SQRT1_2 },
          cameraYaw: Math.PI,
          steerWithCamera: false,
          dashPressed: false,
        },
        0.05,
        tuning,
        groundHeightAt,
        [],
      );
    }
    expect(heroCursor.x).toBeGreaterThan(0.8);
    expect(heroCursor.z).toBeLessThan(3.7);
  });

  it('enforces pointer-event WoW mouse contract (no RMB jump, LMB+RMB dual forward, afterDraw cancel)', async () => {
    const { InputHub } = await import('../src/core/input');
    const { migrateSettings } = await import('../src/core/settings');
    const { afterDraw } = await import('../src/view/softwareGl');

    // Legacy Mouse2 jump binding migrates cleanly to Space
    const migrated = migrateSettings({
      keybinds: { jump: { primary: 'Mouse2', secondary: 'Space' } },
    });
    expect(migrated.keybinds.jump.primary).toBe('Space');

    // PointerEvent simulation on canvas stub
    const listeners = new Map<string, ((ev: any) => void)[]>();
    const fakeTarget = {
      addEventListener: (type: string, fn: (ev: any) => void) => {
        const list = listeners.get(type) ?? [];
        list.push(fn);
        listeners.set(type, list);
      },
      removeEventListener: (type: string, fn: (ev: any) => void) => {
        const list = listeners.get(type) ?? [];
        listeners.set(
          type,
          list.filter((f) => f !== fn),
        );
      },
    } as unknown as Window;

    const fakeCanvas = {
      contains: () => false,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    } as unknown as HTMLElement;

    const emit = (type: string, ev: any) => {
      for (const fn of listeners.get(type) ?? []) fn(ev);
    };

    const hub = new InputHub();
    hub.setCanvasTarget(fakeCanvas);
    hub.attach(fakeTarget);

    // RMB tap & release NEVER fires jump
    emit('pointerdown', { button: 2, pointerType: 'mouse', target: fakeCanvas, clientX: 400, clientY: 300, preventDefault: () => {} });
    expect(hub.isRightMouseDown()).toBe(true);
    expect(hub.isDualMouseForward()).toBe(false);
    emit('pointerup', { button: 2, pointerType: 'mouse', target: fakeCanvas, clientX: 400, clientY: 300 });
    expect(hub.consume('jump')).toBe(false);

    // LMB + RMB held together activates dual forward + tracks cursor NDC (including mousedown chord path in Chromium)
    emit('pointerdown', { button: 0, pointerType: 'mouse', target: fakeCanvas, clientX: 600, clientY: 150, preventDefault: () => {} });
    emit('mousedown', { button: 2, buttons: 3, target: fakeCanvas, clientX: 600, clientY: 150, preventDefault: () => {} });
    expect(hub.isDualMouseForward()).toBe(true);
    const ndc = { x: 0, y: 0 };
    expect(hub.getPointerNdc(ndc)).toBe(true);
    expect(ndc.x).toBeCloseTo(0.5, 4);
    expect(ndc.y).toBeCloseTo(0.5, 4);

    // Releasing RMB then LMB after dual-chord must not trigger accidental attack_light tap
    emit('mouseup', { button: 2, buttons: 1, target: fakeCanvas, clientX: 600, clientY: 150 });
    expect(hub.isDualMouseForward()).toBe(false);
    expect(hub.isLeftMouseDown()).toBe(true);
    emit('pointerup', { button: 0, pointerType: 'mouse', target: fakeCanvas, clientX: 600, clientY: 150 });
    expect(hub.consume('attack_light')).toBe(false);

    // Clear resets held mouse flags cleanly
    hub.clear();
    expect(hub.isLeftMouseDown()).toBe(false);
    expect(hub.isRightMouseDown()).toBe(false);
    expect(hub.isDualMouseForward()).toBe(false);
    hub.detach(fakeTarget);

    // afterDraw returns cancel handle that cleans up pending timers
    let fired = false;
    const prevWin = (globalThis as any).window;
    (globalThis as any).window = globalThis;
    try {
      const fakeRenderer = {
        getContext: () => ({}),
      } as any;
      const cancel = afterDraw(fakeRenderer, () => {
        fired = true;
      });
      cancel();
      await new Promise((r) => setTimeout(r, 28));
      expect(fired).toBe(false);
    } finally {
      (globalThis as any).window = prevWin;
    }
  });

  it('keeps hero stationary and unrotated during idle RMB camera orbit, while steering toward camera when moving', () => {
    const hero = createHeroLocomotionState(100, groundHeightAt, 0, 4.5);
    const startYaw = hero.yaw;
    for (let i = 0; i < 20; i++) {
      stepHeroLocomotion(
        hero,
        {
          forward: 0,
          right: 0,
          turnInput: 0,
          cameraYaw: startYaw + 1.4,
          steerWithCamera: true,
          dashPressed: false,
        },
        0.05,
        helloTuning,
        groundHeightAt,
        [],
      );
    }
    expect(hero.yaw).toBeCloseTo(startYaw, 5);
    expect(hero.totalDistance).toBe(0);

    stepHeroLocomotion(
      hero,
      {
        forward: 1,
        right: 0,
        turnInput: 0,
        cameraYaw: startYaw + 1.4,
        steerWithCamera: true,
        dashPressed: false,
      },
      0.2,
      helloTuning,
      groundHeightAt,
      [],
    );
    expect(hero.totalDistance).toBeGreaterThan(0);
    expect(Math.abs(hero.yaw - startYaw)).toBeGreaterThan(0.2);
  });

  it('supports deterministic M5 folklore decks across flora generation, terrain tints, and contract boards', async () => {
    const { generateChunkFlora, generateWorldNests, getDeckTerrainTint } = await import('../src/world/worldGen');
    const { generateContractsBoard } = await import('../src/systems/contractGen');

    const slavicA = generateChunkFlora(1, 0, 12345, 'slavic');
    const slavicB = generateChunkFlora(1, 0, 12345, 'slavic');
    const norse = generateChunkFlora(1, 0, 12345, 'norse');
    expect(slavicA.length).toBe(slavicB.length);
    expect(slavicA[0]?.species).toBe(slavicB[0]?.species);
    expect(getDeckTerrainTint('okolitsa', 'slavic')).not.toBe(getDeckTerrainTint('okolitsa', 'norse'));
    expect(norse.length).toBeGreaterThan(0);

    const nests = generateWorldNests(777);
    const cSlavic = generateContractsBoard(999, nests, 1, 4, 'slavic');
    const cFinnish = generateContractsBoard(999, nests, 1, 4, 'finnish');
    const cTurkic = generateContractsBoard(999, nests, 1, 4, 'turkic');
    expect(cSlavic[0]?.deck).toBe('slavic');
    expect(cFinnish[0]?.deck).toBe('finnish');
    expect(cTurkic[0]?.deck).toBe('turkic');
    expect(cSlavic[0]?.titleEn).not.toBe(cFinnish[0]?.titleEn);
    expect(cTurkic[0]?.titleRu).not.toBe(cSlavic[0]?.titleRu);
  });

  it('spawns all 6 contract archetype squads and enforces Barrow Bottom Sign-duel melee immunity', async () => {
    const { spawnBarrowEchoGuardian, spawnContractLairBeasts } = await import('../src/systems/enemies');
    const { advanceBarrowSignDuel, tryInspectDobrynyaMarker, tryInspectDoughClue, tryInspectVasilisaDoll } = await import(
      '../src/systems/senseAndAlchemy'
    );
    const { migrateSave } = await import('../src/core/save');
    const { generateWorldNests } = await import('../src/world/worldGen');
    const { generateContractsBoard } = await import('../src/systems/contractGen');

    const nests = generateWorldNests(1234);
    const baseBoard = generateContractsBoard(5678, nests, 1, 4, 'slavic');
    const archetypes = ['upyr', 'forest_wolf', 'vodyanoy', 'mavka', 'feather_flock', 'fox_law'] as const;
    for (const arch of archetypes) {
      const sample = { ...baseBoard[0], id: `test_${arch}`, beastKind: arch, lairX: 12, lairZ: -12, tier: 1 };
      const squad = spawnContractLairBeasts(sample, 'normal', groundHeightAt);
      expect(squad.length).toBeGreaterThanOrEqual(1);
      expect(squad.every((e) => e.contractId === sample.id && e.contractBeastKind === arch)).toBe(true);
    }

    // Barrow Echo Guardian is immune to melee until 3 Signs are cast near (-85.5, -108.8)
    const guardian = spawnBarrowEchoGuardian('normal', groundHeightAt);
    expect(guardian.immuneToMelee).toBe(true);
    const combat = createCombatState();
    const meleeHit = resolveHeroMeleeHits(
      [guardian],
      guardian.x - 1.2,
      guardian.z,
      Math.PI / 2,
      combat,
      2.8,
      28,
      false,
      false,
    );
    expect(meleeHit.hits[0]?.blocked).toBe(true);
    expect(meleeHit.hits[0]?.immuneMelee).toBe(true);
    expect(meleeHit.hits[0]?.damage).toBe(0);

    const signHit = resolveSignImpactOnEnemies([guardian], 'svarog', guardian.x, guardian.z, 0, 1.0);
    expect(signHit.hits.length).toBe(1);
    expect(signHit.hits[0]!.damage).toBeGreaterThan(0);

    // Sense progression: 3 dough clues, Vasilisa doll, Dobrynya cairn, Barrow Sign duel 0->3
    const sense = createSenseState();
    expect(sense.doughClues.length).toBe(3);
    for (const d of sense.doughClues) {
      const res = tryInspectDoughClue(sense, d.id);
      expect(res.count).toBeGreaterThan(0);
      expect(res.newlyFound).toBe(true);
    }
    expect(sense.doughClues.every((d) => d.found)).toBe(true);
    expect(tryInspectVasilisaDoll(sense)).toBe(true);
    expect(tryInspectVasilisaDoll(sense)).toBe(false);
    expect(tryInspectDobrynyaMarker(sense)).toBe(true);
    expect(advanceBarrowSignDuel(sense).stage).toBe(1);
    expect(advanceBarrowSignDuel(sense).stage).toBe(2);
    expect(advanceBarrowSignDuel(sense).completedNow).toBe(true);

    const migrated = migrateSave({
      folkloreDeck: 'norse',
      barrowDuelStage: 2,
      doughCluesFound: ['dough_barn', 'dough_well'],
      dollInspected: true,
      dobrynyaWarned: true,
    });
    expect(migrated.folkloreDeck).toBe('norse');
    expect(migrated.barrowDuelStage).toBe(2);
    expect(migrated.doughCluesFound).toEqual(['dough_barn', 'dough_well']);
    expect(migrated.dollInspected).toBe(true);
    expect(migrated.dobrynyaWarned).toBe(true);
  });

  it('executes extended Skazka Ink branches (WAN_NO_MORE, Miroslav Dusk/Night & hush-money, Fox-Law Kolobok toll, Zoryana night vigil, Yaga Zbruch lore)', async () => {
    const { createInitialNotebook } = await import('../src/systems/notebook');
    const {
      clearTextureCacheForTests,
      getTextureCacheSize,
      supportsOffscreenTextureCache,
    } = await import('../src/view/textureCache');

    const nb = createInitialNotebook();
    nb.rightness = 45;
    nb.rumorsSeen = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];
    const engine = new ContractNarrativeEngine('break_curse');
    engine.attachNotebook(nb, 74129, 2);

    // 1. Wanderer emits WAN_NO_MORE when all 6 rumors are already recorded
    const wanExhausted = engine.startNpcDialogue('wanderer', 'ru');
    expect(wanExhausted.line).toContain('Все слухи этой округи');
    expect(wanExhausted.choices.length).toBe(2);

    // 2. Miroslav Dusk & Night rule greetings
    const mirDusk = engine.startNpcDialogue('miroslav', 'ru', 0, { tod: 'dusk' });
    expect(mirDusk.line).toContain('запирай ставни');
    const mirNight = engine.startNpcDialogue('miroslav', 'ru', 0, { tod: 'night' });
    expect(mirNight.line).toContain('мёртвый час');

    // 3. Miroslav blood-dough extortion works both before & after shrine_examined, gives +35 silver, -8 rightness, and does not repeat
    engine.progress.doughVatFound = true;
    engine.progress.shrineExamined = true;
    const mirConfront = engine.startNpcDialogue('miroslav', 'ru', 0, { tod: 'dawn' });
    const silenceIdx = mirConfront.choices.findIndex((c) => c.text.includes('серебро за молчание'));
    expect(silenceIdx).toBeGreaterThanOrEqual(2);
    const prevRight = nb.rightness;
    const hushRes = engine.chooseOption('miroslav', silenceIdx, 'ru');
    expect(hushRes.rewardSilver).toBe(35);
    expect(nb.rightness).toBe(prevRight - 8);
    expect(engine.progress.doughExtorted).toBe(true);

    const mirSecond = engine.startNpcDialogue('miroslav', 'ru', 0, { tod: 'dawn' });
    expect(mirSecond.choices.some((c) => c.text.includes('серебро за молчание'))).toBe(false);

    // 4. Fox-Law enforces crossroads toll when Kolobok stayed as Ded or was slain
    engine.progress.act1KolobokOutcome = 'ded';
    const foxDebt = engine.startNpcDialogue('fox_law', 'ru', 0, { silver: 60 });
    expect(foxDebt.line).toContain('дорожного залога');
    const tollIdx = foxDebt.choices.findIndex((c) => c.text.includes('-25 серебра'));
    expect(tollIdx).toBe(0);
    const tollRes = engine.chooseOption('fox_law', tollIdx, 'ru');
    expect(tollRes.costSilver).toBe(25);

    // 5. Zoryana night vigil in post-leshy dialogue + Yaga Zbruch hint keeps 3 choices
    engine.progress.leshySlain = true;
    const zorNight = engine.startNpcDialogue('zoryana', 'ru', 0, { tod: 'night' });
    expect(zorNight.line).toContain('деревянная кукла');
    const yagaWorthy = engine.startNpcDialogue('yaga', 'ru');
    expect(yagaWorthy.line).toContain('Збруч когда-то надколола твоя же рука');
    expect(yagaWorthy.choices.length).toBe(3);

    // 6. Texture cache sanity check (no stale entries)
    expect(typeof supportsOffscreenTextureCache()).toBe('boolean');
    clearTextureCacheForTests();
    expect(getTextureCacheSize()).toBe(0);
  });
});



