import { gameStorage } from "../qa/storage";
import { ENDING_IDS, sanitize, type Ch2Data, type EndingId } from "./story";

// Separate keys: Chapter 1 saves (tls.save / tls.endings) are never touched.
export const K_SAVE = "tls.ch2.save";
export const K_END = "tls.ch2.endings";

function read(key: string): unknown {
  try {
    return JSON.parse(gameStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    gameStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

export const Store = {
  load: (): Ch2Data | null => sanitize(read(K_SAVE)),
  save(d: Ch2Data) {
    // thumbnails are the only large field: drop them rather than lose progress
    if (!write(K_SAVE, d)) write(K_SAVE, { ...d, photos: {} });
  },
  clear() {
    try { gameStorage.removeItem(K_SAVE); } catch { /* storage unavailable */ }
  },
  endings(): EndingId[] {
    const e = read(K_END);
    return Array.isArray(e) ? ENDING_IDS.filter((id) => e.includes(id)) : [];
  },
  unlock(id: EndingId) {
    write(K_END, [...new Set([...this.endings(), id])]);
  },
};
