/** Voice chat buttons and the "who is talking" list. Text nodes only: player names are untrusted. */
import type { Language } from "../game/GameState";
import type { VoiceChat } from "../net/VoiceChat";

export const isTouchScreen = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

const TEXT = {
  en: {
    join: "🎧 Voice", joining: "Connecting…", micOn: "🎙 Mic on", micOff: "🔇 Mic off",
    speaker: "Team voices on/off", leave: "Leave voice", you: "You", connecting: "connecting…", failed: "can't connect",
    listening: "No microphone access — listening only", invite: "in voice chat", noSupport: "This browser has no voice chat",
  },
  vi: {
    join: "🎧 Voice", joining: "Đang nối…", micOn: "🎙 Mic bật", micOff: "🔇 Mic tắt",
    speaker: "Bật/tắt tiếng đồng đội", leave: "Rời voice", you: "Bạn", connecting: "đang nối…", failed: "không nối được",
    listening: "Chưa có quyền micro — chỉ nghe", invite: "người đang trong voice", noSupport: "Trình duyệt này không hỗ trợ voice chat",
  },
};

function control(className: string, onClick: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "comms-button " + className;
  // never take focus, or Space/Enter would press the button again during play
  b.addEventListener("mousedown", (e) => e.preventDefault());
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

export class VoiceDock {
  readonly buttons = document.createElement("div");
  readonly list = document.createElement("div");
  private main = control("voice-main", () => this.press());
  private speaker = control("voice-speaker", () => this.voice?.toggleSpeaker());
  private hangup = control("voice-leave", () => this.voice?.leave());
  private voice: VoiceChat | null = null;
  private nameOf: (id: string) => string = () => "";
  private language: Language = "en";

  constructor() {
    this.buttons.className = "voice-buttons";
    this.list.className = "voice-roster";
    this.buttons.append(this.main, this.speaker, this.hangup);
    this.render();
  }

  bind(voice: VoiceChat | null, nameOf: (id: string) => string = () => "") {
    if (this.voice) this.voice.onChange = () => {};
    this.voice = voice;
    this.nameOf = nameOf;
    if (voice) voice.onChange = () => this.render();
    this.render();
  }

  setLanguage(language: Language) {
    this.language = language;
    this.render();
  }

  /** Voice button / M key: join first, afterwards open and close the microphone. */
  press() {
    if (!this.voice) return;
    if (this.voice.joined) void this.voice.toggleMic();
    else void this.voice.join();
  }

  private render() {
    const v = this.voice;
    const t = TEXT[this.language];
    this.buttons.hidden = !v;
    this.list.replaceChildren();
    if (!v) return;
    const supported = (v.constructor as typeof VoiceChat).supported;
    const key = isTouchScreen() ? "" : " · M";
    this.main.textContent = (v.joining ? t.joining : !v.joined ? t.join : v.micOn ? t.micOn : t.micOff) + key;
    this.main.disabled = v.joining || !supported;
    this.main.title = supported ? "" : t.noSupport;
    this.main.classList.toggle("live", v.joined && v.micOn);
    this.speaker.hidden = this.hangup.hidden = !v.joined;
    this.speaker.textContent = v.speakerOn ? "🔊" : "🔈✕";
    this.speaker.title = t.speaker;
    this.speaker.setAttribute("aria-label", t.speaker);
    this.speaker.setAttribute("aria-pressed", String(!v.speakerOn));
    this.hangup.textContent = "✕";
    this.hangup.title = t.leave;
    this.hangup.setAttribute("aria-label", t.leave);

    const line = (text: string, className: string) => {
      const row = document.createElement("div");
      row.className = className;
      row.textContent = text;
      this.list.append(row);
    };
    if (!v.joined) {
      if (v.count > 0) line(`🎙 ${v.count} ${t.invite}`, "voice-note");
      return;
    }
    for (const m of v.members) {
      const name = m.self ? t.you : this.nameOf(m.id) || "…";
      const state = m.status === "connecting" ? ` — ${t.connecting}` : m.status === "failed" ? ` — ${t.failed}` : "";
      line(`${m.mic ? "🎙" : "🔇"} ${name}${state}`, `voice-member${m.speaking ? " speaking" : ""}${m.status === "failed" ? " failed" : ""}`);
    }
    if (!v.micAvailable) line(t.listening, "voice-note");
  }
}
