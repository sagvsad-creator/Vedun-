import type { LanguageCode } from '../core/i18n';
import type { AudioSettings } from '../core/settings';

export interface MusicTrackMeta {
  id: string;
  file: string;
  titleEn: string;
  titleRu: string;
  situationEn: string;
  situationRu: string;
}

export const MUSIC_TRACKS: readonly MusicTrackMeta[] = [
  {
    id: 'witcher',
    file: 'Witcher.ogg',
    titleEn: 'Path of the Vedun',
    titleRu: 'Путь Ведуна',
    situationEn: 'Mire Exploration',
    situationRu: 'Скитания по топям',
  },
  {
    id: 'nightfall_silver',
    file: 'Nightfall of the Silver Sword.ogg',
    titleEn: 'Nightfall of the Silver Blade',
    titleRu: 'Сумерки серебряного клинка',
    situationEn: 'Blood Dusk Hunt',
    situationRu: 'Охота в багровых сумерках',
  },
  {
    id: 'witchers_grimoire',
    file: 'Witcher’s Grimoire.ogg',
    titleEn: 'Grimoire of the Nav Mist',
    titleRu: 'Тайнопись Гримуара Нави',
    situationEn: 'Zbruch Sanctuary & Signs',
    situationRu: 'Святилище и знаки',
  },
  {
    id: 'hunt_is_coming',
    file: 'The Hunt Is Coming.ogg',
    titleEn: 'The Wild Hunt Draws Near',
    titleRu: 'Гон Дикой Охоты',
    situationEn: 'Dead of Nav Ambush',
    situationRu: 'Приближение стужи Нави',
  },
  {
    id: 'battle_witchers',
    file: 'The Battle Against the Witchers.ogg',
    titleEn: 'Clash at the Wolf Shrine',
    titleRu: 'Сеча у Волчьего Капища',
    situationEn: 'Skirmish & Steel',
    situationRu: 'Бой с мародёрами и нечистью',
  },
  {
    id: 'dance_of_death',
    file: 'The Dance of Death.ogg',
    titleEn: 'Danse Macabre of Likholesye',
    titleRu: 'Пляска Смерти и Нави',
    situationEn: 'Ancient Leshy Trial',
    situationRu: 'Схватка с Древним Лешим',
  },
  {
    id: 'kate_kazi',
    file: 'Kate and Kazi’s Dance Battle.ogg',
    titleEn: 'Shadow Market Duel',
    titleRu: 'Пляс теней на торжище',
    situationEn: 'Nimble Blade Tempo',
    situationRu: 'Лихая схватка у околицы',
  },
  {
    id: 'intergalactic_groovedown',
    file: 'Intergalactic Groovedown.ogg',
    titleEn: 'Distant Stars Campfire Reel',
    titleRu: 'Огни далёких звёзд (Бал у костра)',
    situationEn: 'Hearthside Respite',
    situationRu: 'Привал под ночным небом',
  },
];

export interface MusicCarouselState {
  currentIndex: number;
  isPlaying: boolean;
  availableFiles: Record<string, boolean>;
  availableCount: number;
}

export function getTrackDisplayTitle(track: MusicTrackMeta, lang: LanguageCode): string {
  return lang === 'ru' || lang === 'uk' ? track.titleRu : track.titleEn;
}

export function getTrackDisplaySituation(track: MusicTrackMeta, lang: LanguageCode): string {
  return lang === 'ru' || lang === 'uk' ? track.situationRu : track.situationEn;
}

/** Soft multiplier so OGG music stays hushed/background-friendly beneath SFX & dialogue. */
const HUSHED_MUSIC_SCALE = 0.45;
const CROSSFADE_DURATION_MS = 2500;

export interface MusicCarouselOptions {
  shuffle?: boolean;
  randomFn?: () => number;
}

function buildTrackOrder(count: number, shuffle: boolean, randomFn: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  if (!shuffle || count <= 1) return order;
  for (let i = count - 1; i > 0; i--) {
    const raw = randomFn();
    const clamped = Number.isFinite(raw) ? Math.min(0.9999999, Math.max(0, raw)) : 0;
    const j = Math.floor(clamped * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

export class MusicCarouselPlayer {
  private deckA: HTMLAudioElement | null = null;
  private deckB: HTMLAudioElement | null = null;
  private activeDeckSlot: 'A' | 'B' = 'A';
  private fadeOutGain = 0;
  private fadeInGain = 1;
  private crossfadeTimer: number | null = null;
  private autoCrossfading = false;
  private playOrder: number[] = [];
  private orderCursor = 0;
  private currentIndex = 0;
  private isPlaying = false;
  private wantAutoStart = true;
  private paused = false;
  private settings: AudioSettings = { muted: false, master: 0.78, music: 0.28, sfx: 0.86 };
  private availableFiles: Record<string, boolean> = {};
  private availableCount = 0;
  private listeners = new Set<(state: MusicCarouselState) => void>();
  private manifestLoaded = false;

  constructor(options: MusicCarouselOptions = {}) {
    const shuffle = options.shuffle ?? true;
    const randomFn = options.randomFn ?? Math.random;
    this.playOrder = buildTrackOrder(MUSIC_TRACKS.length, shuffle, randomFn);
    this.orderCursor = 0;
    this.currentIndex = this.playOrder[0] ?? 0;

    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      const makeDeck = (slot: 'A' | 'B') => {
        const el = new Audio();
        el.preload = 'none';
        el.loop = false;
        el.addEventListener('timeupdate', () => {
          if (this.activeDeckSlot !== slot || this.autoCrossfading || this.paused) return;
          if (Number.isFinite(el.duration) && el.duration > 6 && el.duration - el.currentTime <= 2.5) {
            this.autoCrossfading = true;
            this.next();
          }
        });
        el.addEventListener('ended', () => {
          if (this.activeDeckSlot === slot && !this.autoCrossfading) {
            this.next();
          }
        });
        el.addEventListener('play', () => {
          if (this.activeDeckSlot === slot) {
            this.isPlaying = true;
            this.emit();
          }
        });
        el.addEventListener('pause', () => {
          if (this.activeDeckSlot === slot && !el.ended && !this.crossfadeTimer) {
            this.isPlaying = false;
            this.emit();
          }
        });
        return el;
      };
      this.deckA = makeDeck('A');
      this.deckB = makeDeck('B');
    }
  }

  getPlayOrder(): readonly number[] {
    return this.playOrder;
  }

  private getActiveDeck(): HTMLAudioElement | null {
    return this.activeDeckSlot === 'A' ? this.deckA : this.deckB;
  }

  private getStandbyDeck(): HTMLAudioElement | null {
    return this.activeDeckSlot === 'A' ? this.deckB : this.deckA;
  }

  async initManifest(): Promise<void> {
    if (this.manifestLoaded || typeof fetch === 'undefined') return;
    this.manifestLoaded = true;
    try {
      const res = await fetch('/music/manifest.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as Record<string, boolean>;
      const avail: Record<string, boolean> = {};
      let count = 0;
      for (const track of MUSIC_TRACKS) {
        const asciiAlt = track.file.replace(/’/g, "'");
        const ok = Boolean(data[track.file] || data[asciiAlt]);
        avail[track.file] = ok;
        if (ok) count++;
      }
      this.availableFiles = avail;
      this.availableCount = count;
      if (count > 0 && !avail[MUSIC_TRACKS[this.currentIndex].file]) {
        this.orderCursor = this.findFirstAvailableSlot(this.orderCursor, 1);
        this.currentIndex = this.playOrder[this.orderCursor] ?? this.currentIndex;
      }
      this.emit();
      if (this.wantAutoStart && count > 0) {
        this.tryStartCurrent(false);
      }
    } catch {
      // Safe offline / test fallback
    }
  }

  getSnapshot(): MusicCarouselState {
    return {
      currentIndex: this.currentIndex,
      isPlaying: this.isPlaying,
      availableFiles: this.availableFiles,
      availableCount: this.availableCount,
    };
  }

  subscribe(cb: (state: MusicCarouselState) => void): () => void {
    this.listeners.add(cb);
    cb(this.getSnapshot());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }

  updateSettings(audio: AudioSettings): void {
    this.settings = { ...audio };
    this.applyVolume();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyVolume();
  }

  private getTargetVolume(): number {
    const muteFactor = this.settings.muted ? 0 : 1;
    const duckFactor = this.paused ? 0.58 : 1;
    return Math.max(0, Math.min(1, this.settings.master * this.settings.music * HUSHED_MUSIC_SCALE * muteFactor * duckFactor));
  }

  private applyVolume(): void {
    const active = this.getActiveDeck();
    const standby = this.getStandbyDeck();
    const target = this.getTargetVolume();
    if (active) {
      active.volume = Math.max(0, Math.min(1, target * this.fadeInGain));
      active.muted = this.settings.muted;
    }
    if (standby) {
      standby.volume = Math.max(0, Math.min(1, target * this.fadeOutGain));
      standby.muted = this.settings.muted;
    }
  }

  private clearCrossfade(): void {
    if (this.crossfadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.crossfadeTimer);
    }
    this.crossfadeTimer = null;
    this.autoCrossfading = false;
  }

  unlockAndAutoStart(): void {
    if (!this.manifestLoaded) {
      void this.initManifest();
    }
    if (this.wantAutoStart && !this.isPlaying) {
      this.tryStartCurrent(false);
    }
  }

  private findFirstAvailableSlot(startCursor: number, step = 1): number {
    const len = this.playOrder.length || MUSIC_TRACKS.length;
    for (let i = 0; i < len; i++) {
      const slot = (((startCursor + i * step) % len) + len) % len;
      const trackIdx = this.playOrder[slot] ?? slot;
      if (this.availableFiles[MUSIC_TRACKS[trackIdx].file]) {
        return slot;
      }
    }
    return ((startCursor % len) + len) % len;
  }

  private tryStartCurrent(crossfade = true): void {
    const curActive = this.getActiveDeck();
    if (!curActive || this.availableCount === 0) return;

    if (!this.availableFiles[MUSIC_TRACKS[this.currentIndex].file]) {
      this.orderCursor = this.findFirstAvailableSlot(this.orderCursor, 1);
      this.currentIndex = this.playOrder[this.orderCursor] ?? this.currentIndex;
    }
    const track = MUSIC_TRACKS[this.currentIndex];
    const src = `/music/${encodeURIComponent(track.file)}`;

    // Same track already loaded/resuming
    if (curActive.src.endsWith(src) && (!crossfade || curActive.paused)) {
      this.fadeInGain = 1;
      this.fadeOutGain = 0;
      this.applyVolume();
      const p = curActive.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return;
    }

    const shouldCrossfade = crossfade && !curActive.paused && curActive.currentTime > 0.1;
    if (shouldCrossfade && this.deckB) {
      this.clearCrossfade();
      // Swap active deck so old track fades out smoothly over 2.5s while new track fades in
      const outgoing = curActive;
      this.activeDeckSlot = this.activeDeckSlot === 'A' ? 'B' : 'A';
      const incoming = this.getActiveDeck()!;
      if (!incoming.src.endsWith(src)) {
        incoming.src = src;
      }
      incoming.currentTime = 0;
      this.fadeInGain = 0.02;
      this.fadeOutGain = 1;
      this.applyVolume();
      const p = incoming.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});

      if (typeof window !== 'undefined') {
        const startedAt = performance.now();
        this.crossfadeTimer = window.setInterval(() => {
          const t = Math.min(1, (performance.now() - startedAt) / CROSSFADE_DURATION_MS);
          const smooth = t * t * (3 - 2 * t);
          this.fadeInGain = smooth;
          this.fadeOutGain = 1 - smooth;
          this.applyVolume();
          if (t >= 1) {
            outgoing.pause();
            outgoing.currentTime = 0;
            this.fadeOutGain = 0;
            this.fadeInGain = 1;
            this.clearCrossfade();
            this.applyVolume();
          }
        }, 60);
      }
      return;
    }

    this.clearCrossfade();
    if (!curActive.src.endsWith(src)) {
      curActive.src = src;
    }
    this.fadeInGain = 1;
    this.fadeOutGain = 0;
    this.applyVolume();
    const p = curActive.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Autoplay blocked until first gesture; unlockAndAutoStart() retries on pointerdown/keydown
      });
    }
  }

  selectTrack(index: number): void {
    const len = MUSIC_TRACKS.length;
    const normalized = ((index % len) + len) % len;
    this.currentIndex = normalized;
    const slot = this.playOrder.indexOf(normalized);
    if (slot >= 0) {
      this.orderCursor = slot;
    }
    this.wantAutoStart = true;
    this.emit();
    if (this.availableCount > 0 && this.availableFiles[MUSIC_TRACKS[this.currentIndex].file]) {
      this.tryStartCurrent(true);
    }
  }

  next(): void {
    const len = this.playOrder.length || MUSIC_TRACKS.length;
    const nextSlot = (this.orderCursor + 1) % len;
    this.orderCursor = this.availableCount > 0 ? this.findFirstAvailableSlot(nextSlot, 1) : nextSlot;
    this.currentIndex = this.playOrder[this.orderCursor] ?? 0;
    this.wantAutoStart = true;
    this.emit();
    if (this.availableCount > 0) {
      this.tryStartCurrent(true);
    }
  }

  prev(): void {
    const len = this.playOrder.length || MUSIC_TRACKS.length;
    const prevSlot = (this.orderCursor - 1 + len) % len;
    this.orderCursor = this.availableCount > 0 ? this.findFirstAvailableSlot(prevSlot, -1) : prevSlot;
    this.currentIndex = this.playOrder[this.orderCursor] ?? 0;
    this.wantAutoStart = true;
    this.emit();
    if (this.availableCount > 0) {
      this.tryStartCurrent(true);
    }
  }

  togglePlay(): void {
    const active = this.getActiveDeck();
    if (!active) return;
    if (this.availableCount === 0) {
      this.wantAutoStart = !this.wantAutoStart;
      this.emit();
      return;
    }
    if (this.isPlaying && !active.paused) {
      this.wantAutoStart = false;
      this.clearCrossfade();
      active.pause();
      this.getStandbyDeck()?.pause();
    } else {
      this.wantAutoStart = true;
      this.tryStartCurrent(false);
    }
  }

  dispose(): void {
    this.clearCrossfade();
    for (const d of [this.deckA, this.deckB]) {
      if (d) {
        d.pause();
        d.src = '';
      }
    }
    this.deckA = null;
    this.deckB = null;
    this.listeners.clear();
  }
}
