import type { AbilityId, BladeKind, SignId, TodPhase } from '../core/events';
import type { AudioSettings } from '../core/settings';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: AudioSettings = { muted: false, master: 0.78, music: 0.28, sfx: 0.86 };
  private paused = false;
  private ambientAcc = 0;
  private ambientContext = { tod: 'dawn' as TodPhase, nearCampfire: false };
  private unlocked = false;
  private activeVoices = 0;
  private lastHitAtMs = 0;
  private static readonly MAX_VOICES = 20;

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      const sfx = ctx.createGain();
      master.connect(ctx.destination);
      sfx.connect(master);

      this.masterGain = master;
      this.sfxGain = sfx;

      // Pre-compute white noise buffer for wind, splashes, fire crackle, leather/armor foley, blade whoosh
      const len = ctx.sampleRate * 1.5;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      this.unlocked = true;
      this.applyVolumes();
    } catch {
      // Ignore blocked audio contexts in restricted headless environments
    }
  }

  updateSettings(settings: AudioSettings): void {
    if (
      settings.muted === this.settings.muted &&
      settings.master === this.settings.master &&
      settings.music === this.settings.music &&
      settings.sfx === this.settings.sfx
    ) {
      return;
    }
    this.settings = { ...settings };
    this.applyVolumes();
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    this.applyVolumes();
  }

  setAmbientContext(tod: TodPhase, nearCampfire: boolean): void {
    if (this.ambientContext.tod === tod && this.ambientContext.nearCampfire === nearCampfire) return;
    this.ambientContext.tod = tod;
    this.ambientContext.nearCampfire = nearCampfire;
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const muteFactor = this.settings.muted ? 0 : 1;
    this.masterGain.gain.setTargetAtTime(this.settings.master * muteFactor, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.04);
  }

  /** Pure environmental Foley SFX tick (campfire log crackle & pine-crown wind sigh — zero synthesized music). */
  tick(dt: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.settings.muted || this.paused) return;
    if (this.ctx.state !== 'running') return;

    this.ambientAcc += dt;
    if (this.ambientContext.nearCampfire && this.ambientAcc >= 0.42) {
      this.ambientAcc = 0;
      // Subtle log ember crackle burst
      this.playNoiseBurst(0.032, 2600 + Math.random() * 1400, 'highpass', 0.045);
      if (Math.random() < 0.35) {
        this.playNoiseBurst(0.11, 420, 'lowpass', 0.04);
      }
    } else if (this.ambientAcc >= 1.85) {
      this.ambientAcc = 0;
      // Soft wind rustling pine crowns
      const windVol = this.ambientContext.tod === 'night' ? 0.045 : 0.03;
      this.playNoiseBurst(0.65, 520 + Math.random() * 180, 'bandpass', windVol);
    }
  }

  playFootstep(surface: 'earth' | 'water' | 'wood' | boolean): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const resolved = typeof surface === 'boolean' ? (surface ? 'water' : 'earth') : surface;
    if (resolved === 'water') {
      this.playNoiseBurst(0.15, 860, 'bandpass', 0.13);
    } else if (resolved === 'wood') {
      // Hollow weathered timber plank knock + faint creak
      this.playTone(175, 92, 0.055, 'triangle', 0.11);
      this.playNoiseBurst(0.05, 580, 'bandpass', 0.075);
      this.playNoiseBurst(0.035, 3100, 'highpass', 0.02);
    } else {
      // Muffled heavy boot thud on earth + faint chainmail rustle
      this.playNoiseBurst(0.065, 310, 'lowpass', 0.085);
      this.playNoiseBurst(0.04, 3400, 'highpass', 0.025);
    }
  }

  /** Grounded warrior jump Foley: leather/chainmail shift + upward air cut (no arcade boing). */
  playJump(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    // Leather creak + chainmail clink + wind rush
    this.playNoiseBurst(0.09, 440, 'lowpass', 0.11);
    this.playNoiseBurst(0.14, 1050, 'bandpass', 0.095);
    this.playTone(135, 92, 0.085, 'triangle', 0.075);
    this.playNoiseBurst(0.045, 3600, 'highpass', 0.045);
  }

  /** Heavy landing Foley: deep earth thud + mail clatter + stone grit scatter. */
  playLand(impact: number): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const weight = Math.min(1.4, Math.max(0.5, impact / 8));
    this.playTone(92, 36, 0.13, 'sine', 0.19 * weight);
    this.playNoiseBurst(0.14, 210, 'lowpass', Math.min(0.26, 0.1 + impact * 0.022));
    this.playNoiseBurst(0.07, 2900, 'highpass', 0.055 * weight);
  }

  playDash(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    this.playNoiseBurst(0.18, 980, 'bandpass', 0.16);
    this.playNoiseBurst(0.08, 3200, 'highpass', 0.045);
  }

  playSwing(blade: BladeKind, heavy: boolean): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const pitch = blade === 'silver' ? (heavy ? 740 : 1240) : (heavy ? 520 : 880);
    this.playNoiseBurst(heavy ? 0.24 : 0.14, pitch, 'bandpass', heavy ? 0.24 : 0.17);
  }

  playHit(blade: BladeKind, crit: boolean): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    if (this.activeVoices >= SoundEngine.MAX_VOICES) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastHitAtMs < 32) return;
    this.lastHitAtMs = nowMs;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = blade === 'silver' ? 'triangle' : 'sawtooth';
    const base = blade === 'silver' ? (crit ? 620 : 460) : (crit ? 260 : 185);
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, t + 0.12);
    g.gain.setValueAtTime(crit ? 0.26 : 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      g.disconnect();
    };
    osc.start(t);
    osc.stop(t + 0.15);
    this.playNoiseBurst(0.08, 1600, 'highpass', crit ? 0.2 : 0.12);
  }

  playSign(sign: SignId): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    if (sign === 'svarog') {
      this.playNoiseBurst(0.45, 520, 'lowpass', 0.3);
      this.playTone(130, 62, 0.35, 'sawtooth', 0.18);
    } else if (sign === 'veles') {
      this.playTone(220, 48, 0.32, 'sine', 0.3);
      this.playNoiseBurst(0.22, 820, 'bandpass', 0.22);
    } else if (sign === 'makosh') {
      this.playTone(440, 660, 0.36, 'triangle', 0.16);
      this.playTone(554, 880, 0.36, 'sine', 0.12);
    } else {
      this.playTone(310, 145, 0.4, 'sawtooth', 0.15);
      this.playNoiseBurst(0.28, 1900, 'highpass', 0.14);
    }
  }

  playAbility(ability: AbilityId): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    if (ability === 'whirlwind') {
      this.playNoiseBurst(0.36, 1180, 'bandpass', 0.24);
      this.playNoiseBurst(0.24, 2400, 'highpass', 0.14);
      this.playTone(190, 340, 0.28, 'triangle', 0.14);
    } else if (ability === 'lunge') {
      this.playNoiseBurst(0.2, 1450, 'bandpass', 0.22);
      this.playTone(360, 150, 0.18, 'sawtooth', 0.14);
    } else if (ability === 'perun') {
      this.playNoiseBurst(0.28, 2800, 'highpass', 0.26);
      this.playTone(620, 95, 0.26, 'sawtooth', 0.22);
      this.playTone(120, 42, 0.34, 'sine', 0.24);
    } else {
      this.playTone(110, 58, 0.45, 'sawtooth', 0.2);
      this.playTone(220, 330, 0.38, 'triangle', 0.14);
      this.playNoiseBurst(0.34, 620, 'lowpass', 0.18);
    }
  }

  playTotemPurge(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    this.playTone(180, 46, 0.42, 'sawtooth', 0.22);
    this.playNoiseBurst(0.38, 680, 'bandpass', 0.24);
  }

  playSense(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    this.playTone(196, 392, 0.48, 'sine', 0.16);
    this.playTone(98, 74, 0.55, 'triangle', 0.15);
  }

  playHurt(blocked: boolean): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    if (blocked) {
      this.playTone(580, 290, 0.2, 'triangle', 0.24);
    } else {
      this.playTone(135, 52, 0.25, 'sawtooth', 0.28);
    }
  }

  playTelegraph(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    this.playTone(165, 290, 0.22, 'sawtooth', 0.11);
  }

  playUiClick(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    // Organic wood/water droplet chime + subtle leaf rustle (no harsh digital beep)
    this.playTone(430, 310, 0.055, 'sine', 0.065);
    this.playNoiseBurst(0.035, 1950, 'bandpass', 0.035);
  }

  playUiRustle(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    this.playNoiseBurst(0.05, 1650, 'bandpass', 0.032);
    this.playTone(340, 260, 0.045, 'sine', 0.045);
  }

  playUiStartBreath(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    this.playNoiseBurst(0.52, 460, 'bandpass', 0.14);
    this.playTone(148, 74, 0.42, 'triangle', 0.11);
  }

  playWheelOpen(opening = true): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    // Carved wooden mechanism click + taut bowstring harmonic pluck
    this.playTone(opening ? 250 : 340, opening ? 390 : 210, 0.085, 'triangle', 0.065);
    this.playNoiseBurst(0.05, 1480, 'bandpass', 0.038);
  }

  playParchmentOpen(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    // Organic birchbark / parchment turn rustle
    this.playNoiseBurst(0.075, 1780, 'bandpass', 0.045);
    this.playTone(310, 220, 0.05, 'sine', 0.04);
  }

  private lastSliderTick = 0;
  playSliderRustle(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastSliderTick < 65) return;
    this.lastSliderTick = now;
    this.playNoiseBurst(0.028, 2200, 'bandpass', 0.025);
  }

  private playTone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    if (this.activeVoices >= SoundEngine.MAX_VOICES) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      g.disconnect();
    };
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playNoiseBurst(dur: number, freq: number, filterType: BiquadFilterType, vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.settings.muted) return;
    if (this.activeVoices >= SoundEngine.MAX_VOICES) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    const v = vol * (0.92 + Math.random() * 0.16);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    this.activeVoices++;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  dispose(): void {
    try {
      this.sfxGain?.disconnect();
      this.masterGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // noop
    } finally {
      this.sfxGain = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.ctx = null;
      this.unlocked = false;
      this.activeVoices = 0;
    }
  }
}
