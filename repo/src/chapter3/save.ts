import { gameStorage } from "../qa/storage";
import { sanitize, type Ch3Data } from "./story";

// Chapter 3 owns its keys; Chapter 1 (tls.save) and Chapter 2 (tls.ch2.*) are only ever read.
export const K_SAVE = "tls.ch3.save";
export const K_DONE = "tls.ch3.done";

export const Store3 = {
  load(): Ch3Data | null {
    try { return sanitize(JSON.parse(gameStorage.getItem(K_SAVE) ?? "null")); } catch { return null; }
  },
  save(d: Ch3Data) {
    try { gameStorage.setItem(K_SAVE, JSON.stringify(d)); return true; } catch { return false; }
  },
  clear() {
    try { gameStorage.removeItem(K_SAVE); } catch { /* storage unavailable */ }
  },
  completed() {
    try { return gameStorage.getItem(K_DONE) === "1"; } catch { return false; }
  },
  complete() {
    try { gameStorage.setItem(K_DONE, "1"); } catch { /* storage unavailable */ }
  },
};
