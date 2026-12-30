import type { Language } from "../game/GameState";

/** Phones held upright. Keep in sync with the .rotate-gate media query in app/globals.css. */
export const PORTRAIT_PHONE_QUERY = "(orientation: portrait) and (pointer: coarse) and (max-width: 600px)";

const TEXT = {
  en: { title: "Rotate your phone", body: "This game is played in landscape. If the screen does not turn, switch off rotation lock.", button: "Play fullscreen" },
  vi: { title: "Xoay ngang điện thoại", body: "Trò chơi này chơi ở màn hình ngang. Nếu màn hình không xoay, hãy tắt khóa xoay.", button: "Chơi toàn màn hình" },
};

/** Full-screen prompt shown over the game while a phone is in portrait. */
export class RotateGate {
  readonly root = document.createElement("div");
  private title = document.createElement("h2");
  private body = document.createElement("p");
  private button = document.createElement("button");

  constructor() {
    this.root.className = "rotate-gate";
    this.root.setAttribute("role", "alertdialog");
    this.button.type = "button";
    this.button.className = "btn";
    this.button.addEventListener("click", () => void this.enterLandscape());
    // iPhone Safari has no element fullscreen; there the player rotates by hand.
    this.button.hidden = !document.documentElement.requestFullscreen;
    this.root.append(this.title, this.body, this.button);
    this.setLanguage("en");
  }

  setLanguage(language: Language) {
    const t = TEXT[language];
    this.title.textContent = t.title;
    this.body.textContent = t.body;
    this.button.textContent = t.button;
  }

  private async enterLandscape() {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      await orientation.lock?.("landscape");
    } catch {
      // Browser refused: the on-screen instruction still applies.
    }
  }
}
