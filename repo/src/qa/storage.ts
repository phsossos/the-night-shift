/**
 * Every persisted value goes through here. While a QA test session is active, all `tls.*` keys are
 * redirected to a `qa:` namespace, so the player's real saves cannot be read-modified-written by a test.
 */
export const QA_PREFIX = "qa:";
export const SESSION_KEY = "tls.qa.session";
export const BASELINE_KEY = "tls.qa.baseline";
export const SESSION_EVENT = "tls-qa-session";

/** the keys a test session copies from the real save */
export const GAME_KEYS = [
  "tls.save", "tls.settings", "tls.endings",
  "tls.ch2.save", "tls.ch2.endings",
  "tls.ch3.save", "tls.ch3.done",
] as const;

let frozen = false;

const local = (): Storage | null => {
  try { return localStorage; } catch { return null; }
};
/** the session flag is per tab: another tab playing normally keeps using the real save */
const tab = (): Storage | null => {
  try { return sessionStorage; } catch { return null; }
};
const changed = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EVENT)); };

export function qaActive(): boolean {
  return tab()?.getItem(SESSION_KEY) === "1";
}
const real = (key: string) => (qaActive() ? QA_PREFIX + key : key);

export const gameStorage = {
  getItem(key: string): string | null {
    return local()?.getItem(real(key)) ?? null;
  },
  /** throws like localStorage does, so callers keep their quota fallbacks */
  setItem(key: string, value: string) {
    if (frozen) return;
    const s = local();
    if (!s) throw new Error("storage unavailable");
    s.setItem(real(key), value);
  },
  removeItem(key: string) {
    if (!frozen) local()?.removeItem(real(key));
  },
};

function snapshot(prefix: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of GAME_KEYS) {
    const v = local()?.getItem(prefix + k);
    if (v !== null && v !== undefined) out[k] = v;
  }
  return out;
}
function restore(values: Record<string, string>) {
  const s = local();
  if (!s) return;
  for (const k of GAME_KEYS) {
    if (k in values) s.setItem(QA_PREFIX + k, values[k]);
    else s.removeItem(QA_PREFIX + k);
  }
}

export const qaSession = {
  /** `copy` starts from the player's progress, `empty` from a fresh install (settings are always copied) */
  start(seed: "copy" | "empty") {
    const s = local();
    if (!s) throw new Error("storage unavailable");
    const source = snapshot("");
    const values: Record<string, string> = seed === "copy" ? source : source["tls.settings"] ? { "tls.settings": source["tls.settings"] } : {};
    restore(values);
    s.setItem(BASELINE_KEY, JSON.stringify(values));
    const t = tab();
    if (!t) throw new Error("storage unavailable");
    t.setItem(SESSION_KEY, "1");
    changed();
  },
  /** back to the values the session started with */
  reset() {
    if (!qaActive()) return;
    let base: Record<string, string> = {};
    try { base = JSON.parse(local()?.getItem(BASELINE_KEY) ?? "{}"); } catch { /* corrupt baseline: empty */ }
    restore(base);
  },
  /** deletes all test data. `freeze` blocks late writes from the running game until the page reloads. */
  end(freeze = true) {
    if (!qaActive()) return;
    if (freeze) frozen = true;
    restore({});
    local()?.removeItem(BASELINE_KEY);
    tab()?.removeItem(SESSION_KEY);
    changed();
  },
  export(): string {
    const data = snapshot(qaActive() ? QA_PREFIX : "");
    const parsed = Object.fromEntries(Object.entries(data).map(([k, v]) => {
      try { return [k, JSON.parse(v)]; } catch { return [k, v]; }
    }));
    return JSON.stringify({ qa: qaActive(), data: parsed }, null, 2);
  },
};
