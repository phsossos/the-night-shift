import type { Language, TouchControlId, TouchControlsSettings } from "../game/GameState";

export type TouchAction = "interact" | "flashlight" | "jump" | "inventory" | "reload" | "pause" | "camera" | "shutter";

/** Buttons only Chapter 2 uses, and Chapter 1 buttons it has no use for. */
export const CHAPTER2_ONLY: TouchControlId[] = ["camera", "shutter", "block"];
export const CHAPTER1_ONLY: TouchControlId[] = ["jump", "reload"];

const LABELS: Record<Exclude<TouchControlId, "move">, string> = {
  interact: "USE",
  flashlight: "LIGHT",
  crouch: "CROUCH",
  sprint: "AUTO",
  jump: "JUMP",
  inventory: "BAG",
  reload: "RELOAD",
  pause: "Ⅱ",
  camera: "CAM",
  shutter: "SNAP/HIT",
  block: "BLOCK",
};

const LABELS_VI: Record<Exclude<TouchControlId, "move">, string> = {
  interact: "DÙNG",
  flashlight: "ĐÈN",
  crouch: "CÚI",
  sprint: "CHẠY",
  jump: "NHẢY",
  inventory: "TÚI",
  reload: "THAY PIN",
  pause: "Ⅱ",
  camera: "M.ẢNH",
  shutter: "CHỤP/ĐÁNH",
  block: "ĐỠ",
};

/** Touch overlay: left virtual stick, right drag-to-look area and configurable action buttons. */
export class MobileControls {
  readonly root = document.createElement("div");
  private lookZone = document.createElement("div");
  private stick = document.createElement("div");
  private stickThumb = document.createElement("div");
  private buttons = new Map<string, HTMLButtonElement>();
  private config: TouchControlsSettings;
  private visible = false;
  private stickPointer: number | null = null;
  private lookPointer: number | null = null;
  private lastLook = { x: 0, y: 0 };
  private joyCenter = { x: 0, y: 0 };
  private autoRunActive = false;
  onAction: (action: TouchAction) => void = () => {};
  onHold: (code: string, down: boolean) => void = () => {};
  onAutoRun: (enabled: boolean) => void = () => {};
  onMove: (x: number, y: number) => void = () => {};
  onLook: (dx: number, dy: number) => void = () => {};

  constructor(config: TouchControlsSettings) {
    this.config = structuredClone(config);
    this.root.className = "mobile-controls hidden";
    this.root.setAttribute("aria-label", "Touch game controls");
    this.lookZone.className = "touch-look-zone";
    this.root.append(this.lookZone);

    this.stick.className = "touch-stick";
    this.stick.setAttribute("aria-label", "Movement joystick");
    this.stickThumb.className = "touch-stick-thumb";
    this.stick.append(this.stickThumb);
    this.root.append(this.stick);

    for (const id of Object.keys(LABELS) as Exclude<TouchControlId, "move">[]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `touch-button touch-${id}`;
      b.textContent = LABELS[id];
      b.dataset.control = id;
      b.setAttribute("aria-label", LABELS[id]);
      this.buttons.set(id, b);
      this.root.append(b);
      if (id === "sprint") this.bindAutoRunButton(b);
      else if (id === "crouch") this.bindHoldButton(b, "KeyC");
      else if (id === "block") this.bindHoldButton(b, "KeyQ");
      else this.bindTapButton(b, id as TouchAction);
    }
    this.setChapter2(false);
    this.bindJoystick();
    this.bindLook();
    this.applyConfig();
  }

  private language: Language = "en";

  private label(id: Exclude<TouchControlId, "move">) {
    return this.language === "vi" ? LABELS_VI[id] : LABELS[id];
  }

  setLanguage(language: Language) {
    this.language = language;
    for (const [id, b] of this.buttons) {
      const text = this.label(id as Exclude<TouchControlId, "move">);
      b.textContent = id === "sprint" && this.autoRunActive ? (language === "vi" ? "DỪNG" : "STOP") : text;
      b.setAttribute("aria-label", text);
    }
  }

  setChapter2(on: boolean) {
    for (const id of CHAPTER2_ONLY) this.buttons.get(id)!.hidden = !on;
    for (const id of CHAPTER1_ONLY) this.buttons.get(id)!.hidden = on;
  }

  mount(parent: HTMLElement) { parent.append(this.root); }

  setConfig(config: TouchControlsSettings) {
    this.config = structuredClone(config);
    this.applyConfig();
  }

  setVisible(show: boolean) {
    const next = show && this.config.enabled;
    if (next === this.visible) return;
    this.visible = next;
    this.root.classList.toggle("hidden", !this.visible);
    if (!this.visible) this.releaseAll();
  }

  getConfig() { return structuredClone(this.config); }

  /** Keep the AUTO button and the player controller in sync when play mode changes. */
  setAutoRun(active: boolean) {
    if (this.autoRunActive === active) return;
    this.autoRunActive = active;
    const button = this.buttons.get("sprint");
    if (button) {
      button.textContent = active ? (this.language === "vi" ? "DỪNG" : "STOP") : this.label("sprint");
      button.classList.toggle("active", active);
    }
    this.onAutoRun(active);
  }

  private applyConfig() {
    this.root.style.setProperty("--touch-size", String(this.config.size));
    this.root.style.setProperty("--touch-opacity", String(this.config.opacity));
    this.stick.style.left = `${this.config.layout.move.x}%`;
    this.stick.style.top = `${this.config.layout.move.y}%`;
    for (const [id, b] of this.buttons) {
      const p = this.config.layout[id as Exclude<TouchControlId, "move">];
      b.style.left = `${p.x}%`;
      b.style.top = `${p.y}%`;
    }
  }

  private bindTapButton(b: HTMLButtonElement, action: TouchAction) {
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      b.classList.add("pressed");
      try { b.setPointerCapture(e.pointerId); } catch {}
      this.onAction(action);
    });
    const release = (e: PointerEvent) => { e.preventDefault(); b.classList.remove("pressed"); };
    b.addEventListener("pointerup", release);
    b.addEventListener("pointercancel", release);
    b.addEventListener("lostpointercapture", () => b.classList.remove("pressed"));
  }

  private bindAutoRunButton(b: HTMLButtonElement) {
    let activePointer: number | null = null;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      if (activePointer !== null) return;
      activePointer = e.pointerId;
      try { b.setPointerCapture(e.pointerId); } catch {}
      b.classList.add("pressed");
      this.setAutoRun(!this.autoRunActive);
    });
    const release = (e: PointerEvent) => {
      if (activePointer !== e.pointerId) return;
      activePointer = null;
      b.classList.remove("pressed");
    };
    b.addEventListener("pointerup", release);
    b.addEventListener("pointercancel", release);
    b.addEventListener("lostpointercapture", release);
  }

  private bindHoldButton(b: HTMLButtonElement, code: string) {
    let activePointer: number | null = null;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      if (activePointer !== null) return;
      activePointer = e.pointerId;
      b.classList.add("pressed");
      try { b.setPointerCapture(e.pointerId); } catch {}
      this.onHold(code, true);
    });
    const release = (e: PointerEvent) => {
      if (activePointer !== e.pointerId) return;
      activePointer = null;
      b.classList.remove("pressed");
      this.onHold(code, false);
    };
    b.addEventListener("pointerup", release);
    b.addEventListener("pointercancel", release);
    b.addEventListener("lostpointercapture", (e) => release(e as PointerEvent));
  }

  private bindJoystick() {
    this.stick.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      if (this.stickPointer !== null) return;
      this.stickPointer = e.pointerId;
      try { this.stick.setPointerCapture(e.pointerId); } catch {}
      const r = this.stick.getBoundingClientRect();
      this.joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      this.updateJoystick(e.clientX, e.clientY);
    });
    this.stick.addEventListener("pointermove", (e) => {
      if (e.pointerId !== this.stickPointer) return;
      e.preventDefault(); this.updateJoystick(e.clientX, e.clientY);
    });
    const stop = (e: PointerEvent) => {
      if (e.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      this.stickThumb.style.transform = "translate(0,0)";
      this.onMove(0, 0);
    };
    this.stick.addEventListener("pointerup", stop);
    this.stick.addEventListener("pointercancel", stop);
    this.stick.addEventListener("lostpointercapture", stop);
  }

  private updateJoystick(x: number, y: number) {
    let dx = x - this.joyCenter.x, dy = y - this.joyCenter.y;
    const d = Math.hypot(dx, dy);
    // Travel follows the rendered stick, which shrinks on short screens.
    const max = this.stick.offsetWidth * 0.364;
    if (d > max) { dx *= max / d; dy *= max / d; }
    this.stickThumb.style.transform = `translate(${dx}px,${dy}px)`;
    const nx = dx / max, ny = dy / max;
    // Rescale outside the dead zone so small thumb movements still produce
    // precise slow movement, while a full deflection reaches full speed.
    const dead = 0.22;
    const axis = (value: number) => {
      const magnitude = Math.abs(value);
      return magnitude < dead ? 0 : Math.sign(value) * (magnitude - dead) / (1 - dead);
    };
    this.onMove(axis(nx), axis(ny));
  }

  private bindLook() {
    this.lookZone.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      e.preventDefault();
      if (this.lookPointer !== null) return;
      this.lookPointer = e.pointerId;
      this.lookZone.classList.add("looking");
      this.lastLook = { x: e.clientX, y: e.clientY };
      try { this.lookZone.setPointerCapture(e.pointerId); } catch {}
    });
    this.lookZone.addEventListener("pointermove", (e) => {
      if (e.pointerId !== this.lookPointer) return;
      e.preventDefault();
      const dx = e.clientX - this.lastLook.x, dy = e.clientY - this.lastLook.y;
      this.lastLook = { x: e.clientX, y: e.clientY };
      this.onLook(dx, dy);
    });
    const stop = (e: PointerEvent) => {
      if (e.pointerId !== this.lookPointer) return;
      this.lookPointer = null;
      this.lookZone.classList.remove("looking");
    };
    this.lookZone.addEventListener("pointerup", stop);
    this.lookZone.addEventListener("pointercancel", stop);
    this.lookZone.addEventListener("lostpointercapture", stop);
  }

  private releaseAll() {
    this.stickPointer = null;
    this.lookPointer = null;
    this.lookZone.classList.remove("looking");
    this.onMove(0, 0);
    this.setAutoRun(false);
    this.onHold("ShiftLeft", false);
    this.onHold("KeyC", false);
    for (const b of this.buttons.values()) b.classList.remove("pressed");
  }
}
