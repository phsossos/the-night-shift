import { gameStorage } from "../qa/storage";
import { defaultSettings, defaultTouchControls, GameData, newGameData, SAVE_VERSION, Settings, TouchControlId } from "../game/GameState";

const K_SAVE = "tls.save";
const K_SET = "tls.settings";
const K_END = "tls.endings";

function read(key: string): any {
  try {
    const raw = gameStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    gameStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage unavailable: play without saving */
  }
}

export const SaveManager = {
  loadGame(): GameData | null {
    const d = read(K_SAVE);
    if (!d || typeof d !== "object" || d.version !== SAVE_VERSION) return null;
    const valid =
      d.flags && typeof d.flags === "object" && Array.isArray(d.inv) &&
      ["surface", "basement", "sewer"].includes(d.zone) &&
      Array.isArray(d.pos) && d.pos.every((n: unknown) => Number.isFinite(n));
    return valid ? { ...newGameData(), ...d } : null;
  },
  saveGame(d: GameData) {
    write(K_SAVE, d);
  },
  clearGame() {
    try { gameStorage.removeItem(K_SAVE); } catch { /* ignore */ }
  },
  loadSettings(): Settings {
    const s = read(K_SET) ?? {};
    const out: any = { ...defaultSettings };
    for (const k of Object.keys(defaultSettings)) {
      if (k === "mobileControls") continue;
      if (typeof s[k] === typeof out[k]) out[k] = s[k];
    }
    if (!["mobile", "low", "medium", "high"].includes(out.quality)) out.quality = "medium";
    if (!["4k", "2k", "1080p", "720p"].includes(out.resolution)) out.resolution = "1080p";
    out.uiScale = Math.max(0.6, Math.min(1.2, Number(out.uiScale) || 1));
    const rawTouch = s.mobileControls;
    const touch = { ...defaultTouchControls, ...(rawTouch && typeof rawTouch === "object" ? rawTouch : {}) };
    touch.layout = { ...defaultTouchControls.layout };
    const ids: TouchControlId[] = ["move", "interact", "flashlight", "crouch", "sprint", "jump", "inventory", "reload", "pause", "camera", "shutter", "block"];
    for (const id of ids) {
      const p = rawTouch?.layout?.[id];
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        touch.layout[id] = { x: Math.max(3, Math.min(97, p.x)), y: Math.max(5, Math.min(95, p.y)) };
      }
    }
    touch.enabled = typeof rawTouch?.enabled === "boolean" ? rawTouch.enabled : ((typeof navigator !== "undefined" && navigator.maxTouchPoints > 0) || (typeof window !== "undefined" && "ontouchstart" in window));
    touch.size = Math.max(0.72, Math.min(1.35, Number(touch.size) || 1));
    touch.opacity = Math.max(0.35, Math.min(1, Number(touch.opacity) || 0.78));
    out.mobileControls = touch;
    return out;
  },
  saveSettings(s: Settings) {
    write(K_SET, s);
  },
  endings(): string[] {
    const e = read(K_END);
    return Array.isArray(e) ? e : [];
  },
  unlockEnding(id: string) {
    const e = new Set(this.endings());
    e.add(id);
    write(K_END, [...e]);
  },
  resetAll() {
    try { [K_SAVE, K_SET, K_END].forEach((k) => gameStorage.removeItem(k)); } catch { /* ignore */ }
  },
};
