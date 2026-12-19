import { DEFAULT_KEYBINDS, type BindableAction, type KeybindMap } from './settings';

export type InputAction = BindableAction | 'start';

export class InputHub {
  private readonly heldActions = new Set<InputAction>();
  private readonly justPressedBuffer = new Map<InputAction, number>();
  private readonly codesDown = new Set<string>();
  private keybinds: KeybindMap = DEFAULT_KEYBINDS;
  private codeLookup = new Map<string, InputAction[]>();
  private canvasEl: HTMLElement | null = null;
  private rebindListener: ((code: string) => void) | null = null;
  private gameplayMouseEnabled = true;
  private modalSuspended = false;
  private wheelHandledByOrbitControls = false;
  private inputMode: 'touch' | 'keyboard' | 'gamepad' = 'keyboard';

  // Virtual touch & gamepad controls state (-1..1 axes)
  private virtualX = 0;
  private virtualY = 0;
  private gamepadX = 0;
  private gamepadY = 0;
  private readonly prevGamepadButtons = new Set<number>();
  private readonly virtualHeld = new Set<InputAction>();

  // WoW-style dual-mouse controls: LMB free camera orbit + RMB orbit/hero steering + LMB+RMB dual auto-run
  private lmbDown = false;
  private lmbStartX = 0;
  private lmbStartY = 0;
  private lmbLastX = 0;
  private lmbLastY = 0;
  private lmbDragDist = 0;
  private lmbDownTime = 0;
  private lmbOrbiting = false;

  private rmbDown = false;
  private rmbLastX = 0;
  private rmbLastY = 0;
  private mmbDown = false;
  private mmbStartX = 0;
  private mmbStartY = 0;
  private mmbLastX = 0;
  private mmbLastY = 0;
  private mmbDragDist = 0;
  private mmbDownTime = 0;
  private mmbPanning = false;
  private shiftLmbPanning = false;
  private orbitDeltaX = 0;
  private orbitDeltaY = 0;
  private panDeltaX = 0;
  private panDeltaY = 0;
  private wheelDelta = 0;
  private targetLockPressed = false;
  private pointerClientX = 0;
  private pointerClientY = 0;
  private hasPointerPos = false;
  private dualChordUsed = false;
  private readonly _stickScratch = { x: 0, y: 0 };

  private hadWindowFocus =
    typeof document !== 'undefined' && typeof document.hasFocus === 'function' ? document.hasFocus() : true;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onChordMouseDownBound: (e: MouseEvent) => void;
  private readonly onChordMouseUpBound: (e: MouseEvent) => void;
  private readonly onWheelBound: (e: WheelEvent) => void;
  private readonly onContextMenuBound: (e: MouseEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onVisibilityBound: () => void;
  private readonly onMouseOutBound: (e: MouseEvent) => void;

  constructor(private readonly bufferWindow = 0.14) {
    this.rebuildLookup();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onChordMouseDownBound = (e) => this.handleChordMouseDown(e);
    this.onChordMouseUpBound = (e) => this.handleChordMouseUp(e);
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onContextMenuBound = (e) => {
      if (this.gameplayMouseEnabled && !this.modalSuspended) {
        const t = e.target as HTMLElement | null;
        const inField = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
        if (!inField) {
          e.preventDefault();
          return;
        }
      }
      this.lmbDown = false;
      this.lmbOrbiting = false;
      this.rmbDown = false;
      this.mmbDown = false;
      this.mmbPanning = false;
      this.shiftLmbPanning = false;
      this.dualChordUsed = false;
    };
    this.onBlurBound = () => this.clear();
    this.onVisibilityBound = () => {
      if (document.visibilityState !== 'visible') this.clear();
    };
    this.onMouseOutBound = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        this.lmbDown = false;
        this.lmbOrbiting = false;
        this.rmbDown = false;
        this.mmbDown = false;
        this.mmbPanning = false;
        this.shiftLmbPanning = false;
        this.dualChordUsed = false;
      }
    };
  }

  setKeybinds(map: KeybindMap): void {
    this.keybinds = map;
    this.rebuildLookup();
    this.clear();
  }

  setCanvasTarget(el: HTMLElement | null): void {
    this.canvasEl = el;
  }

  setWheelHandledByControls(handled: boolean): void {
    this.wheelHandledByOrbitControls = handled;
  }

  setInputMode(mode: 'touch' | 'keyboard' | 'gamepad'): void {
    if (this.inputMode === mode) return;
    this.inputMode = mode;
    this.virtualX = 0;
    this.virtualY = 0;
    this.gamepadX = 0;
    this.gamepadY = 0;
    this.virtualHeld.clear();
    this.lmbDown = false;
    this.lmbOrbiting = false;
    this.rmbDown = false;
    this.mmbDown = false;
    this.mmbPanning = false;
    this.shiftLmbPanning = false;
  }

  getInputMode(): 'touch' | 'keyboard' | 'gamepad' {
    return this.inputMode;
  }

  setGameplayMouseEnabled(enabled: boolean): void {
    this.gameplayMouseEnabled = enabled;
    if (!enabled) {
      this.lmbDown = false;
      this.lmbOrbiting = false;
      this.rmbDown = false;
      this.mmbDown = false;
      this.mmbPanning = false;
      this.shiftLmbPanning = false;
    }
  }

  setModalSuspended(suspended: boolean): void {
    this.modalSuspended = suspended;
    if (suspended) {
      this.clear();
    }
  }

  startRebindCapture(cb: (code: string) => void): void {
    this.rebindListener = cb;
    this.clear();
  }

  cancelRebindCapture(): void {
    this.rebindListener = null;
  }

  private rebuildLookup(): void {
    const map = new Map<string, InputAction[]>();
    const add = (code: string | undefined, action: InputAction) => {
      if (!code) return;
      const list = map.get(code);
      if (list) {
        if (!list.includes(action)) list.push(action);
      } else {
        map.set(code, [action]);
      }
    };
    for (const action of Object.keys(this.keybinds) as BindableAction[]) {
      const pair = this.keybinds[action];
      add(pair.primary, action);
      add(pair.secondary, action);
    }
    add('Enter', 'start');
    add('Space', 'start');
    this.codeLookup = map;
  }

  attach(target: Window = window): void {
    target.addEventListener('keydown', this.onKeyDownBound);
    target.addEventListener('keyup', this.onKeyUpBound, true);
    target.addEventListener('pointerdown', this.onPointerDownBound);
    target.addEventListener('pointermove', this.onPointerMoveBound);
    target.addEventListener('pointerup', this.onPointerUpBound, true);
    target.addEventListener('mousedown', this.onChordMouseDownBound);
    target.addEventListener('mouseup', this.onChordMouseUpBound, true);
    target.addEventListener('wheel', this.onWheelBound, { passive: false });
    target.addEventListener('contextmenu', this.onContextMenuBound);
    target.addEventListener('blur', this.onBlurBound);
    target.addEventListener('pagehide', this.onBlurBound);
    target.addEventListener('mouseout', this.onMouseOutBound);
    target.addEventListener('pointercancel', this.onBlurBound, true);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityBound);
      document.addEventListener('mouseleave', this.onBlurBound);
    }
  }

  detach(target: Window = window): void {
    target.removeEventListener('keydown', this.onKeyDownBound);
    target.removeEventListener('keyup', this.onKeyUpBound, true);
    target.removeEventListener('pointerdown', this.onPointerDownBound);
    target.removeEventListener('pointermove', this.onPointerMoveBound);
    target.removeEventListener('pointerup', this.onPointerUpBound, true);
    target.removeEventListener('mousedown', this.onChordMouseDownBound);
    target.removeEventListener('mouseup', this.onChordMouseUpBound, true);
    target.removeEventListener('wheel', this.onWheelBound);
    target.removeEventListener('contextmenu', this.onContextMenuBound);
    target.removeEventListener('blur', this.onBlurBound);
    target.removeEventListener('pagehide', this.onBlurBound);
    target.removeEventListener('mouseout', this.onMouseOutBound);
    target.removeEventListener('pointercancel', this.onBlurBound, true);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityBound);
      document.removeEventListener('mouseleave', this.onBlurBound);
    }
  }

  clear(): void {
    this.heldActions.clear();
    this.justPressedBuffer.clear();
    this.codesDown.clear();
    this.virtualHeld.clear();
    this.virtualX = 0;
    this.virtualY = 0;
    this.lmbDown = false;
    this.lmbDragDist = 0;
    this.lmbOrbiting = false;
    this.rmbDown = false;
    this.mmbDown = false;
    this.mmbDragDist = 0;
    this.mmbPanning = false;
    this.shiftLmbPanning = false;
    this.dualChordUsed = false;
    this.orbitDeltaX = 0;
    this.orbitDeltaY = 0;
    this.panDeltaX = 0;
    this.panDeltaY = 0;
    this.wheelDelta = 0;
    this.targetLockPressed = false;
  }

  setVirtualStick(x: number, y: number): void {
    this.virtualX = Math.max(-1, Math.min(1, x));
    this.virtualY = Math.max(-1, Math.min(1, y));
  }

  getVirtualStick(out: { x: number; y: number } = this._stickScratch): { x: number; y: number } {
    if (this.gamepadX * this.gamepadX + this.gamepadY * this.gamepadY > 0.0225) {
      out.x = this.gamepadX;
      out.y = this.gamepadY;
      return out;
    }
    out.x = this.virtualX;
    out.y = this.virtualY;
    return out;
  }

  pollGamepad(dt: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let pad: Gamepad | null = null;
    try {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        if (pads[i]?.connected) {
          pad = pads[i];
          break;
        }
      }
    } catch {
      return;
    }

    if (!pad) {
      this.gamepadX = 0;
      this.gamepadY = 0;
      this.prevGamepadButtons.clear();
      return;
    }

    const dead = 0.2;
    const lx = pad.axes[0] ?? 0;
    const ly = pad.axes[1] ?? 0;
    this.gamepadX = Math.abs(lx) > dead ? lx : 0;
    this.gamepadY = Math.abs(ly) > dead ? ly : 0;

    const rx = pad.axes[2] ?? 0;
    const ry = pad.axes[3] ?? 0;
    if (Math.abs(rx) > dead || Math.abs(ry) > dead) {
      this.orbitDeltaX += (Math.abs(rx) > dead ? rx : 0) * 640 * dt;
      this.orbitDeltaY += (Math.abs(ry) > dead ? ry : 0) * 420 * dt;
    }

    if (this.modalSuspended) {
      this.prevGamepadButtons.clear();
      return;
    }

    const buttonActionMap: [number, InputAction][] = [
      [0, 'jump'], // A / Cross
      [1, 'dash'], // B / Circle
      [2, 'attack_light'], // X / Square
      [3, 'attack_heavy'], // Y / Triangle
      [4, 'switch_blade'], // LB
      [5, 'sense'], // RB
      [6, 'ability_whirl'], // LT
      [7, 'cast_sign'], // RT
      [8, 'notebook'], // Select / View -> Tale Notebook
      [9, 'pause'], // Start
      [12, 'sign_1'], // D-Pad Up
      [13, 'sign_3'], // D-Pad Down
      [14, 'sign_2'], // D-Pad Left
      [15, 'sign_4'], // D-Pad Right
    ];

    for (const [btnIdx, action] of buttonActionMap) {
      const pressed = Boolean(pad.buttons[btnIdx]?.pressed);
      const wasPressed = this.prevGamepadButtons.has(btnIdx);
      if (pressed && !wasPressed) {
        this.justPressedBuffer.set(action, this.bufferWindow);
        this.heldActions.add(action);
        this.prevGamepadButtons.add(btnIdx);
      } else if (!pressed && wasPressed) {
        this.heldActions.delete(action);
        this.prevGamepadButtons.delete(btnIdx);
      }
    }
  }

  addOrbitDelta(dx: number, dy: number): void {
    this.orbitDeltaX += dx;
    this.orbitDeltaY += dy;
  }

  addPanDelta(dx: number, dy: number): void {
    this.panDeltaX += dx;
    this.panDeltaY += dy;
  }

  consumeOrbitDelta(): { dx: number; dy: number } {
    const dx = this.orbitDeltaX;
    const dy = this.orbitDeltaY;
    this.orbitDeltaX = 0;
    this.orbitDeltaY = 0;
    return { dx, dy };
  }

  consumePanDelta(): { dx: number; dy: number } {
    const dx = this.panDeltaX;
    const dy = this.panDeltaY;
    this.panDeltaX = 0;
    this.panDeltaY = 0;
    return { dx, dy };
  }

  addWheelDelta(deltaY: number): void {
    this.wheelDelta += deltaY;
  }

  consumeWheelDelta(): number {
    const w = this.wheelDelta;
    this.wheelDelta = 0;
    return w;
  }

  consumeTargetLock(): boolean {
    if (!this.targetLockPressed) return false;
    this.targetLockPressed = false;
    return true;
  }

  isLeftMouseDown(): boolean {
    return this.lmbDown && this.gameplayMouseEnabled && !this.modalSuspended;
  }

  isRightMouseDown(): boolean {
    return this.rmbDown && this.gameplayMouseEnabled && !this.modalSuspended;
  }

  isCameraSteering(): boolean {
    return this.rmbDown && this.gameplayMouseEnabled && !this.modalSuspended;
  }

  isCameraFreeLook(): boolean {
    return (
      this.lmbDown &&
      this.lmbOrbiting &&
      !this.shiftLmbPanning &&
      !this.rmbDown &&
      this.gameplayMouseEnabled &&
      !this.modalSuspended
    );
  }

  isCameraPanning(): boolean {
    return (this.mmbPanning || this.shiftLmbPanning) && this.gameplayMouseEnabled && !this.modalSuspended;
  }

  isDualMouseForward(): boolean {
    return this.lmbDown && this.rmbDown && !this.shiftLmbPanning && this.gameplayMouseEnabled && !this.modalSuspended;
  }

  getPointerNdc(out: { x: number; y: number }): boolean {
    if (!this.hasPointerPos || !this.canvasEl) return false;
    const rect = this.canvasEl.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    out.x = ((this.pointerClientX - rect.left) / rect.width) * 2 - 1;
    out.y = -((this.pointerClientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  setInputState(keys: Partial<Record<InputAction, boolean>>): void {
    for (const [action, pressed] of Object.entries(keys) as [InputAction, boolean | undefined][]) {
      if (pressed === undefined) continue;
      if (pressed) {
        if (!this.heldActions.has(action)) {
          this.justPressedBuffer.set(action, this.bufferWindow);
        }
        this.heldActions.add(action);
        this.virtualHeld.add(action);
      } else {
        this.heldActions.delete(action);
        this.virtualHeld.delete(action);
      }
    }
  }

  triggerVirtualAction(action: InputAction, pressed: boolean): void {
    if (pressed) {
      if (!this.virtualHeld.has(action)) {
        this.justPressedBuffer.set(action, this.bufferWindow);
      }
      this.virtualHeld.add(action);
      this.heldActions.add(action);
    } else {
      this.virtualHeld.delete(action);
      this.heldActions.delete(action);
    }
  }

  tick(dt: number): void {
    if (typeof document !== 'undefined' && typeof document.hasFocus === 'function') {
      const focused = document.hasFocus();
      if (this.hadWindowFocus && !focused) {
        this.clear();
      }
      this.hadWindowFocus = focused;
    }
    for (const [action, remaining] of this.justPressedBuffer.entries()) {
      const next = remaining - dt;
      if (next <= 0) {
        this.justPressedBuffer.delete(action);
      } else {
        this.justPressedBuffer.set(action, next);
      }
    }
  }

  isHeld(action: InputAction): boolean {
    return this.heldActions.has(action) || this.virtualHeld.has(action);
  }

  consume(action: InputAction): boolean {
    if (!this.justPressedBuffer.has(action)) return false;
    this.justPressedBuffer.delete(action);
    return true;
  }

  private activateCode(code: string): void {
    const actions = this.codeLookup.get(code);
    if (!actions) return;
    const isFresh = !this.codesDown.has(code);
    this.codesDown.add(code);
    for (const action of actions) {
      if (isFresh) {
        this.justPressedBuffer.set(action, this.bufferWindow);
      }
      this.heldActions.add(action);
    }
  }

  private releaseCode(code: string): void {
    this.codesDown.delete(code);
    const actions = this.codeLookup.get(code);
    if (!actions) return;
    for (const action of actions) {
      let stillHeld = this.virtualHeld.has(action);
      if (!stillHeld) {
        for (const heldCode of this.codesDown) {
          const list = this.codeLookup.get(heldCode);
          if (list?.includes(action)) {
            stillHeld = true;
            break;
          }
        }
      }
      if (!stillHeld) {
        this.heldActions.delete(action);
      }
    }
  }

  private isCanvasEvent(target: EventTarget | null): boolean {
    return (
      this.canvasEl !== null &&
      target !== null &&
      (target === this.canvasEl || this.canvasEl.contains(target as Node))
    );
  }

  private resolveEventCode(e: KeyboardEvent): string {
    if (e.code && e.code !== 'Unidentified') return e.code;
    if (e.key >= '0' && e.key <= '9') return `Digit${e.key}`;
    if (e.key.length === 1 && /[a-z]/i.test(e.key)) return `Key${e.key.toUpperCase()}`;
    const ruMap: Record<string, string> = {
      ц: 'KeyW', ы: 'KeyS', ф: 'KeyA', в: 'KeyD',
      у: 'KeyE', й: 'KeyQ', а: 'KeyF', к: 'KeyR',
      ч: 'KeyX', м: 'KeyV', с: 'KeyC', и: 'KeyB',
      е: 'KeyT', н: 'KeyY', т: 'KeyN', з: 'KeyP', о: 'KeyJ',
    };
    const lower = e.key.toLowerCase();
    if (ruMap[lower]) return ruMap[lower];
    return e.key;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = this.resolveEventCode(e);
    if (this.rebindListener) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }
      const listener = this.rebindListener;
      this.rebindListener = null;
      if (code && code !== 'Escape') {
        listener(code);
      }
      return;
    }

    if (this.modalSuspended) {
      return;
    }

    if (e.metaKey) {
      this.clear();
      return;
    }

    if (code === 'Tab' && this.gameplayMouseEnabled) {
      e.preventDefault();
      if (!e.repeat) {
        this.targetLockPressed = true;
      }
      return;
    }

    if (code.startsWith('Arrow') || code === 'Space') {
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      const inInput =
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement;
      if (!inInput) {
        e.preventDefault();
      }
    }
    this.activateCode(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const resolved = this.resolveEventCode(e);
    this.releaseCode(resolved);
    if (e.code && e.code !== 'Unidentified' && e.code !== resolved) {
      this.releaseCode(e.code);
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    const code = `Mouse${e.button}`;
    if (this.rebindListener) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }
      const listener = this.rebindListener;
      this.rebindListener = null;
      listener(code);
      return;
    }

    if (this.modalSuspended || !this.gameplayMouseEnabled || this.inputMode === 'touch') return;
    if (!this.isCanvasEvent(e.target)) return;

    this.pointerClientX = e.clientX;
    this.pointerClientY = e.clientY;
    this.hasPointerPos = true;

    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }

    if (e.button === 0) {
      this.lmbDown = true;
      this.lmbStartX = e.clientX;
      this.lmbStartY = e.clientY;
      this.lmbLastX = e.clientX;
      this.lmbLastY = e.clientY;
      this.lmbDragDist = 0;
      this.lmbDownTime = performance.now();
      this.lmbOrbiting = false;
      this.shiftLmbPanning = Boolean(e.shiftKey) && !this.rmbDown;
      this.dualChordUsed = this.rmbDown;
      return;
    }

    if (e.button === 2) {
      e.preventDefault();
      this.rmbDown = true;
      this.rmbLastX = e.clientX;
      this.rmbLastY = e.clientY;
      this.shiftLmbPanning = false;
      if (this.lmbDown) this.dualChordUsed = true;
      return;
    }

    if (e.button === 1) {
      e.preventDefault();
      this.mmbDown = true;
      this.mmbStartX = e.clientX;
      this.mmbStartY = e.clientY;
      this.mmbLastX = e.clientX;
      this.mmbLastY = e.clientY;
      this.mmbDragDist = 0;
      this.mmbDownTime = performance.now();
      this.mmbPanning = false;
      return;
    }
    this.activateCode(code);
  }

  /**
   * W3C PointerEvents only emit pointerdown for the first pressed button on a mouse;
   * subsequent simultaneous buttons (LMB+RMB chord) arrive as mousedown/mouseup with updated e.buttons.
   */
  private handleChordMouseDown(e: MouseEvent): void {
    if (this.modalSuspended || !this.gameplayMouseEnabled || this.inputMode === 'touch') return;
    if (!this.isCanvasEvent(e.target)) return;
    this.pointerClientX = e.clientX;
    this.pointerClientY = e.clientY;
    this.hasPointerPos = true;

    if (e.button === 2 && this.lmbDown && !this.rmbDown) {
      e.preventDefault();
      this.rmbDown = true;
      this.rmbLastX = e.clientX;
      this.rmbLastY = e.clientY;
      this.shiftLmbPanning = false;
      this.dualChordUsed = true;
    } else if (e.button === 0 && this.rmbDown && !this.lmbDown) {
      this.lmbDown = true;
      this.lmbStartX = e.clientX;
      this.lmbStartY = e.clientY;
      this.lmbLastX = e.clientX;
      this.lmbLastY = e.clientY;
      this.lmbDragDist = 0;
      this.lmbDownTime = performance.now();
      this.lmbOrbiting = false;
      this.shiftLmbPanning = false;
      this.dualChordUsed = true;
    }
  }

  private handleChordMouseUp(e: MouseEvent): void {
    if (this.inputMode === 'touch') return;
    if (e.button === 2 && this.rmbDown && (e.buttons & 1) !== 0) {
      this.rmbDown = false;
    } else if (e.button === 0 && this.lmbDown && (e.buttons & 2) !== 0) {
      this.lmbDown = false;
      this.lmbOrbiting = false;
      this.shiftLmbPanning = false;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    if (this.isCanvasEvent(e.target) || this.lmbDown || this.rmbDown || this.mmbDown) {
      this.pointerClientX = e.clientX;
      this.pointerClientY = e.clientY;
      this.hasPointerPos = true;
    }
    if (!this.gameplayMouseEnabled || this.inputMode === 'touch') return;

    if (typeof e.buttons === 'number') {
      if ((e.buttons & 2) !== 0 && !this.rmbDown && this.lmbDown) {
        this.rmbDown = true;
        this.rmbLastX = e.clientX;
        this.rmbLastY = e.clientY;
        this.shiftLmbPanning = false;
        this.dualChordUsed = true;
      } else if ((e.buttons & 1) !== 0 && !this.lmbDown && this.rmbDown) {
        this.lmbDown = true;
        this.lmbStartX = e.clientX;
        this.lmbStartY = e.clientY;
        this.lmbLastX = e.clientX;
        this.lmbLastY = e.clientY;
        this.dualChordUsed = true;
      }
      if (this.rmbDown && (e.buttons & 2) === 0) {
        this.rmbDown = false;
      }
      if (this.lmbDown && (e.buttons & 1) === 0) {
        this.lmbDown = false;
        this.lmbOrbiting = false;
        this.shiftLmbPanning = false;
      }
      if (this.mmbDown && (e.buttons & 4) === 0) {
        this.mmbDown = false;
        this.mmbPanning = false;
      }
    }

    if (this.mmbDown) {
      const dx = e.clientX - this.mmbLastX;
      const dy = e.clientY - this.mmbLastY;
      this.mmbLastX = e.clientX;
      this.mmbLastY = e.clientY;
      this.mmbDragDist += Math.hypot(dx, dy);
      if (this.mmbDragDist >= 4) {
        this.mmbPanning = true;
        this.panDeltaX += dx;
        this.panDeltaY += dy;
      }
      return;
    }

    if (!this.rmbDown && !this.lmbDown) return;

    if (this.rmbDown) {
      const dx = e.clientX - this.rmbLastX;
      const dy = e.clientY - this.rmbLastY;
      this.rmbLastX = e.clientX;
      this.rmbLastY = e.clientY;
      this.orbitDeltaX += dx;
      this.orbitDeltaY += dy;
      if (this.lmbDown) {
        this.lmbLastX = e.clientX;
        this.lmbLastY = e.clientY;
      }
      return;
    }

    if (this.lmbDown) {
      const dx = e.clientX - this.lmbLastX;
      const dy = e.clientY - this.lmbLastY;
      this.lmbLastX = e.clientX;
      this.lmbLastY = e.clientY;
      this.lmbDragDist += Math.hypot(dx, dy);
      if (e.shiftKey) {
        this.shiftLmbPanning = true;
      }
      if (this.lmbDragDist >= 4) {
        if (this.shiftLmbPanning) {
          this.panDeltaX += dx;
          this.panDeltaY += dy;
        } else {
          this.lmbOrbiting = true;
          this.orbitDeltaX += dx;
          this.orbitDeltaY += dy;
        }
      }
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (e.pointerType === 'touch' || this.inputMode === 'touch') return;
    if (e.button === 0 && this.lmbDown) {
      const wasTap =
        !this.dualChordUsed &&
        !this.rmbDown &&
        !this.lmbOrbiting &&
        !this.shiftLmbPanning &&
        this.lmbDragDist < 4 &&
        performance.now() - this.lmbDownTime < 230 &&
        Math.hypot(e.clientX - this.lmbStartX, e.clientY - this.lmbStartY) < 4;
      this.lmbDown = false;
      this.lmbOrbiting = false;
      this.shiftLmbPanning = false;
      if (!this.rmbDown) this.dualChordUsed = false;
      if (wasTap && this.gameplayMouseEnabled) {
        const actions = this.codeLookup.get('Mouse0');
        if (actions) {
          for (const action of actions) {
            this.justPressedBuffer.set(action, this.bufferWindow);
          }
        }
      }
      return;
    }

    if (e.button === 2 && this.rmbDown) {
      // RMB strictly handles camera orbit & hero facing — never jump or forward motion
      this.rmbDown = false;
      if (!this.lmbDown) this.dualChordUsed = false;
      return;
    }

    if (e.button === 1 && this.mmbDown) {
      const wasTap =
        !this.mmbPanning &&
        this.mmbDragDist < 4 &&
        performance.now() - this.mmbDownTime < 230 &&
        Math.hypot(e.clientX - this.mmbStartX, e.clientY - this.mmbStartY) < 4;
      this.mmbDown = false;
      this.mmbPanning = false;
      if (wasTap && this.gameplayMouseEnabled) {
        const actions = this.codeLookup.get('Mouse1');
        if (actions) {
          for (const action of actions) {
            this.justPressedBuffer.set(action, this.bufferWindow);
          }
        }
      }
      return;
    }
    this.releaseCode(`Mouse${e.button}`);
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.gameplayMouseEnabled) return;
    if (!this.isCanvasEvent(e.target)) return;
    e.preventDefault();
    if (!this.wheelHandledByOrbitControls) {
      this.wheelDelta += e.deltaY;
    }
  }
}
