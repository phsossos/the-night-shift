import type { GameData, Language, Settings, TouchControlId } from "../game/GameState";
import type { MissionView } from "../missions/MissionManager";
import { Category, itemDef } from "../story/Items";
import { CHAPTER1_ONLY, CHAPTER2_ONLY, MobileControls } from "./MobileControls";
import { RotateGate } from "./RotateGate";
import { defaultTouchControls } from "../game/GameState";
import { translateText, translateTree } from "../i18n/Localization";
import type { ChatMessage } from "../net/protocol";
import type { VoiceChat } from "../net/VoiceChat";
import { VoiceDock, isTouchScreen } from "./VoiceDock";

const QUICK_MESSAGES = {
  en: ["Follow me!", "Help me!", "Run!", "It's coming!", "Over here", "OK"],
  vi: ["Theo tôi!", "Cứu tôi!", "Chạy đi!", "Nó tới rồi!", "Ở đây nè", "OK"],
};

export function el(tag: string, cls = "", html = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}
export function button(label: string, onClick: () => void, cls = "btn") {
  const b = el("button", cls) as HTMLButtonElement;
  b.textContent = label;
  b.onclick = onClick;
  return b;
}

/** DOM layer: HUD plus a single modal slot so two screens can never overlap. */
export class UI {
  root: HTMLElement;
  private hud = el("div", "hud hidden");
  private obj = el("div", "objective");
  private cross = el("div", "cross");
  private prompt = el("div", "prompt");
  private bat = el("div", "battery");
  private stam = el("div", "stamina", "<i></i>");
  private toasts = el("div", "toasts");
  private sub = el("div", "subtitle");
  private locator = el("div", "quest-locator hidden");
  private fadeEl = el("div", "fade");
  private chatRoot = el("div", "mp-chat-root hidden");
  private chatToggle = button("CHAT · ENTER", () => this.toggleChat(), "chat-toggle");
  private chatPanel = el("section", "mp-chat-panel hidden");
  private chatLog = el("div", "mp-chat-log");
  private chatInput = el("input", "chat-input") as HTMLInputElement;
  private chatEnabled = false;
  private chatTitle = el("strong", "", "TEAM COMMS");
  private chatSend = button("SEND", () => {}, "chat-send");
  private hudVisible = false;
  private chatOpenState = false;
  private unreadChat = 0;
  onChatSend: (text: string) => void = () => {};
  onChatOpen: () => void = () => {};
  onChatClose: () => void = () => {};
  private voiceDock = new VoiceDock();
  private chatFeed = el("div", "chat-feed");
  private chatQuick = el("div", "chat-quick");
  modal = el("div", "modal hidden");
  readonly mobileControls = new MobileControls(defaultTouchControls);
  private rotateGate = new RotateGate();
  private subT = 0;
  private lastPrompt = "";
  private lastBat = "";
  language: Language = "en";

  constructor(parent: HTMLElement) {
    this.root = parent;
    this.hud.append(this.obj, this.cross, this.prompt, this.bat, this.stam, this.locator);

    const heading = el("div", "chat-heading");
    heading.append(this.chatTitle, button("×", () => this.closeChat(), "chat-close"));
    this.chatLog.setAttribute("aria-live", "polite");
    this.chatInput.type = "text";
    this.chatInput.maxLength = 220;
    this.chatInput.autocomplete = "off";
    this.chatInput.placeholder = "Message your team…";
    const submitChat = () => {
      const text = this.chatInput.value.trim();
      if (!text) return;
      this.onChatSend(text);
      this.chatInput.value = "";
    };
    const form = el("form", "chat-form");
    const send = this.chatSend;
    send.onclick = submitChat;
    send.type = "button";
    // keep the phone keyboard open while sending
    send.addEventListener("pointerdown", (event) => event.preventDefault());
    this.chatInput.enterKeyHint = "send";
    this.chatInput.addEventListener("focus", () => this.setTyping(true));
    this.chatInput.addEventListener("blur", () => this.setTyping(false));
    form.append(this.chatInput, send);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      event.stopPropagation();
      submitChat();
    });
    this.chatInput.addEventListener("keydown", (event) => {
      event.stopPropagation();
      // Vietnamese and other IMEs use Enter to finish a word first
      if (event.isComposing) return;
      if (event.key === "Enter") {
        event.preventDefault();
        if (this.chatInput.value.trim()) submitChat();
        else if (!isTouchScreen()) this.closeChat();
      } else if (event.key === "Escape") {
        event.preventDefault();
        this.closeChat();
      }
    });
    this.renderQuickMessages();
    this.chatPanel.append(heading, this.chatLog, this.chatQuick, form);
    this.chatToggle.addEventListener("mousedown", (event) => event.preventDefault());
    const bar = el("div", "comms-bar");
    bar.append(this.chatToggle, this.voiceDock.buttons);
    const dock = el("div", "comms-dock");
    dock.append(bar, this.voiceDock.list, this.chatFeed);
    this.chatRoot.append(dock, this.chatPanel);
    this.chatToggle.textContent = this.chatLabel();

    parent.append(this.hud, this.fadeEl, this.toasts, this.sub, this.modal, this.chatRoot);
    this.mobileControls.mount(parent);
    parent.append(this.rotateGate.root);
  }

  setLanguage(language: Language) {
    this.language = language;
    this.rotateGate.setLanguage(language);
    this.lastPrompt = "";
    this.lastBat = "";
    document.documentElement.lang = language === "vi" ? "vi" : "en";
    this.chatTitle.textContent = this.tr("TEAM COMMS");
    this.chatSend.textContent = this.tr("SEND");
    this.chatInput.placeholder = this.tr("Message your team…");
    this.chatToggle.textContent = this.chatLabel();
    this.renderQuickMessages();
    this.voiceDock.setLanguage(language);
    this.mobileControls.setLanguage(language);
  }

  tr(value: string) {
    return translateText(value, this.language);
  }

  showHud(v: boolean) {
    this.hudVisible = v;
    this.hud.classList.toggle("hidden", !v);
    if (!v) this.closeChat(false);
    this.syncChatVisibility();
  }

  get isChatOpen() {
    return this.chatOpenState;
  }

  setChatAvailable(available: boolean) {
    this.chatEnabled = available;
    if (!available) {
      this.closeChat(false);
      this.voiceDock.bind(null);
    }
    this.syncChatVisibility();
  }

  setVoice(voice: VoiceChat | null, nameOf: (id: string) => string) {
    this.voiceDock.bind(voice, nameOf);
  }

  pressVoice() {
    this.voiceDock.press();
  }

  private renderQuickMessages() {
    this.chatQuick.replaceChildren(...QUICK_MESSAGES[this.language === "vi" ? "vi" : "en"].map((text) => {
      const b = button(text, () => this.onChatSend(text), "chat-quick-button");
      b.addEventListener("pointerdown", (event) => event.preventDefault());
      return b;
    }));
  }

  /** While the on-screen keyboard is up, fit the chat into the part of the screen it leaves free. */
  private setTyping(typing: boolean) {
    const viewport = window.visualViewport;
    if (!viewport || !isTouchScreen()) return;
    viewport.removeEventListener("resize", this.fitKeyboard);
    viewport.removeEventListener("scroll", this.fitKeyboard);
    this.chatPanel.classList.toggle("typing", typing);
    if (typing) {
      viewport.addEventListener("resize", this.fitKeyboard);
      viewport.addEventListener("scroll", this.fitKeyboard);
      this.fitKeyboard();
    } else {
      this.chatPanel.style.top = this.chatPanel.style.height = "";
      window.scrollTo(0, 0);
    }
  }

  private fitKeyboard = () => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    this.chatPanel.style.top = `${viewport.offsetTop}px`;
    this.chatPanel.style.height = `${viewport.height}px`;
    this.chatLog.scrollTop = this.chatLog.scrollHeight;
  };

  private syncChatVisibility() {
    this.chatRoot.classList.toggle("hidden", !this.chatEnabled || !this.hudVisible);
  }

  toggleChat() {
    if (!this.chatEnabled) return;
    if (this.chatOpenState) this.closeChat();
    else this.openChat();
  }

  private chatLabel() {
    const base = isTouchScreen() ? "💬 CHAT" : this.tr("CHAT · ENTER");
    return this.unreadChat > 0 ? `${base} · ${this.unreadChat}` : base;
  }

  openChat() {
    if (!this.chatEnabled || this.chatOpenState) return;
    this.chatOpenState = true;
    this.unreadChat = 0;
    this.chatToggle.textContent = this.chatLabel();
    this.chatPanel.classList.remove("hidden");
    this.chatRoot.classList.add("chat-open");
    this.chatFeed.replaceChildren();
    this.chatLog.scrollTop = this.chatLog.scrollHeight;
    // on phones the keyboard only comes up when the text box is tapped
    if (!isTouchScreen()) this.chatInput.focus();
    this.onChatOpen();
  }

  closeChat(notify = true) {
    if (!this.chatOpenState) return;
    this.chatOpenState = false;
    this.chatPanel.classList.add("hidden");
    this.chatRoot.classList.remove("chat-open");
    this.chatInput.blur();
    if (notify) this.onChatClose();
  }

  clearChat() {
    this.chatLog.replaceChildren();
    this.chatFeed.replaceChildren();
    this.unreadChat = 0;
    this.chatToggle.textContent = this.chatLabel();
  }

  showChatHistory(messages: ChatMessage[]) {
    this.clearChat();
    for (const message of messages) this.appendChatMessage(message, false);
  }

  appendChatMessage(message: ChatMessage, live = true) {
    const line = el("div", message.senderId ? (message.name ? "chat-line" : "chat-line system") : "chat-line system");
    if (message.name) {
      const author = el("span", "chat-author");
      author.textContent = message.name + ": ";
      line.append(author);
    }
    const body = el("span", "chat-message-text");
    body.textContent = message.text;
    line.append(body);
    this.chatLog.append(line);
    while (this.chatLog.children.length > 40) this.chatLog.firstElementChild?.remove();
    this.chatLog.scrollTop = this.chatLog.scrollHeight;
    if (live && !this.chatOpenState) {
      this.unreadChat++;
      this.chatToggle.textContent = this.chatLabel();
      // show new messages over the game for a few seconds, no need to open the chat
      const preview = line.cloneNode(true) as HTMLElement;
      this.chatFeed.append(preview);
      while (this.chatFeed.children.length > 3) this.chatFeed.firstElementChild?.remove();
      setTimeout(() => preview.remove(), 7000);
    }
  }

  open(cls: string, ...children: (Node | string)[]) {
    this.modal.className = "modal " + cls;
    const nodes = children.map((child) => typeof child === "string" ? document.createTextNode(child) : child);
    this.modal.replaceChildren(...nodes);
    for (const node of nodes) translateTree(node, this.language);
  }
  close() {
    this.modal.className = "modal hidden";
    this.modal.replaceChildren();
  }

  objective(v: MissionView, flash = false) {
    this.obj.innerHTML = `<h4>${this.tr("OBJECTIVE")}</h4><h3>${this.tr(v.title)}</h3><p>${this.tr(v.desc)}</p>` +
      v.groups.map((g) => (g.label ? `<h5>${this.tr(g.label)}</h5>` : "") + "<ul>" + g.items.map((i) => `<li class="${i.done ? "done" : ""}">${this.tr(i.text)}</li>`).join("") + "</ul>").join("");
    if (flash) {
      this.obj.classList.remove("flash");
      void this.obj.offsetWidth;
      this.obj.classList.add("flash");
    }
  }

  setPrompt(name: string, text: string) {
    const key = name + "|" + text;
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    this.cross.classList.toggle("on", !!name);
    this.prompt.innerHTML = name ? `<b>${this.tr(name)}</b><span>${this.tr(text)}</span>` : "";
  }

  questLocator(label: string, distance: number, x: number, y: number, edge: boolean, angle: number) {
    this.locator.classList.remove("hidden");
    this.locator.classList.toggle("edge", edge);
    this.locator.style.left = `${Math.max(5, Math.min(95, x))}%`;
    this.locator.style.top = `${Math.max(9, Math.min(91, y))}%`;
    this.locator.style.setProperty("--locator-angle", `${angle}deg`);
    const name = this.tr(label);
    const dist = distance < 10 ? distance.toFixed(1) : Math.round(distance).toString();
    const content = `<span class="quest-locator-arrow">▲</span><span class="quest-locator-copy"><b>${this.tr("QUEST TARGET")}</b><strong>${name}</strong><small>${dist} m</small></span>`;
    if (this.locator.innerHTML !== content) this.locator.innerHTML = content;
  }

  hideQuestLocator() {
    this.locator.classList.add("hidden");
  }

  battery(level: number, spares: number, on: boolean, stamina: number) {
    const key = `${Math.ceil(level)}|${spares}|${on}`;
    if (key !== this.lastBat) {
      this.lastBat = key;
      this.bat.innerHTML = `<span>${this.tr("FLASHLIGHT")} ${on ? "" : "· " + this.tr("OFF")}</span><div class="bar ${level < 20 ? "low" : ""}"><i style="width:${level}%"></i></div><span>${this.tr("SPARES")} ${spares} ${spares && level < 60 ? "· [R] " + this.tr("RELOAD") : ""}</span>`;
    }
    this.stam.style.opacity = stamina < 0.98 ? "1" : "0";
    (this.stam.firstChild as HTMLElement).style.width = stamina * 100 + "%";
  }

  toast(msg: string) {
    const t = el("div", "toast");
    t.textContent = this.tr(msg);
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstChild!.remove();
    setTimeout(() => t.remove(), 4800);
  }

  subtitle(text: string, sec = 4) {
    this.sub.textContent = this.tr(text);
    this.subT = sec;
  }

  tick(dt: number) {
    if (this.subT > 0 && (this.subT -= dt) <= 0) this.sub.textContent = "";
  }

  clearText() {
    this.toasts.replaceChildren();
    this.sub.textContent = "";
    this.lastPrompt = "x";
    this.setPrompt("", "");
  }

  fade(opacity: number, color = "#000") {
    this.fadeEl.style.background = color;
    this.fadeEl.style.opacity = String(opacity);
  }

  loading(p: number, label: string) {
    this.open("loading", el("div", "panel center", `<h1 class="logo">THE LAST SHIFT</h1><div class="bar"><i style="width:${Math.round(p * 100)}%"></i></div><p>${this.tr(label)}</p>`));
  }

  // ---------- menus ----------
  mainMenu(o: { phoneTip?(): void; chapters?(): void; hasSave: boolean; endings: string[]; newGame(): void; cont(): void; multiplayer(): void; settings(): void; credits(): void; exit(): void }) {
    const box = el("div", "menu-col");
    box.append(el("h1", "logo", "THE LAST SHIFT"), el("h2", "chapter", "Chapter 1: The Abandoned Hospital"));
    const cont = button("Continue", o.cont);
    (cont as HTMLButtonElement).disabled = !o.hasSave;
    box.append(button("New Game", o.newGame), cont, button("Multiplayer", o.multiplayer), ...(o.chapters ? [button("Chapter Selection", o.chapters)] : []), button("Settings", o.settings), button("Credits", o.credits), button("Exit", o.exit));
    const names: Record<string, string> = { bad: "Eternal Convergence", good: "The Way Out" };
    box.append(el("p", "dim", `Endings unlocked: ${o.endings.length}/2 ${o.endings.map((e) => "· " + names[e]).join(" ")}`));
    box.append(el("p", "dim", "WASD move · Mouse look · Shift run · Ctrl/C crouch · Space jump<br>E interact · F flashlight · R reload · Tab/I inventory · Esc pause<br>Headphones recommended."));
    if (o.phoneTip)
      box.append(button(this.language === "vi" ? "Máy yếu? Dùng chế độ Điện thoại" : "Slower phone? Use Mobile mode", o.phoneTip));
    this.open("mainmenu", box);
  }

  multiplayer(o: { join(name: string, code: string): Promise<void>; back(): void }) {
    const p = el("div", "panel settings");
    p.append(el("h2", "", this.tr("MULTIPLAYER")));
    const field = (label: string, key: string, value: string, max: number, remember = true) => {
      const i = el("input") as HTMLInputElement;
      i.type = "text";
      i.maxLength = max;
      i.value = (remember ? localStorage.getItem("tls.mp." + key) : null) ?? value;
      // typing a name must not trigger game keys
      i.addEventListener("keydown", (e) => e.stopPropagation());
      const r = el("label", "row");
      r.append(el("span", "", this.tr(label)), i);
      p.append(r);
      return () => {
        const v = i.value.trim();
        if (remember) localStorage.setItem("tls.mp." + key, v);
        return v;
      };
    };
    const name = field("Player name", "name", "", 16);
    const code = field("Room code", "code", "", 24, false);
    const status = el("p", "dim");
    const go = button("Join", async () => {
      (go as HTMLButtonElement).disabled = true;
      status.textContent = this.tr("Connecting…");
      try {
        await o.join(name(), code() || "night");
      } catch (err) {
        console.warn(err);
        status.textContent = this.tr("Could not join. Check your connection and that the room is not full.");
        (go as HTMLButtonElement).disabled = false;
      }
    });
    p.append(el("p", "dim", this.tr("Up to 4 players. Shared objectives, collected items and doors sync for the room. Keep the same room code to play together.")), status, go, button("Back", o.back));
    this.open("dim-bg", p);
  }

  pause(o: { resume(): void; restart(): void; settings(): void; menu(): void }) {
    const p = el("div", "panel center");
    p.append(el("h2", "", "PAUSED"), button("Resume", o.resume), button("Restart Checkpoint", o.restart), button("Settings", o.settings), button("Main Menu", o.menu));
    this.open("dim-bg", p);
  }

  settings(
    s: Settings, change: () => void, back: () => void, reset: () => void,
    customizeTouch: () => void, refresh: () => void = () => {},
    secret: { disabled: boolean; canControl: boolean; onToggle(enabled: boolean): void } = { disabled: false, canControl: true, onToggle: () => {} },
  ) {
    const p = el("div", "panel settings");
    p.append(el("h2", "", this.tr("SETTINGS")));
    const reopen = () => this.settings(s, change, back, reset, customizeTouch, refresh, secret);
    const row = (label: string, input: HTMLElement) => {
      const r = el("label", "row");
      r.append(el("span", "", this.tr(label)), input);
      p.append(r);
    };
    const language = el("select") as HTMLSelectElement;
    language.add(new Option("English", "en"));
    language.add(new Option("Tiếng Việt", "vi"));
    language.value = s.language;
    language.onchange = () => { s.language = language.value as Language; change(); refresh(); };
    row("Language", language);

    const sel = el("select") as HTMLSelectElement;
    sel.add(new Option(this.language === "vi" ? "Điện thoại / Siêu thấp" : "Mobile / Ultra Low", "mobile"));
    for (const q of ["low", "medium", "high"]) sel.add(new Option(this.tr(q.toUpperCase()), q));
    sel.value = s.quality;
    sel.onchange = () => { s.quality = sel.value as Settings["quality"]; change(); };
    row("Graphics quality", sel);
    p.append(el("p", "dim quality-note", this.language === "vi"
      ? "Điện thoại / Siêu thấp: dành cho điện thoại, ưu tiên hiệu năng và pin (độ phân giải thấp hơn, 30 khung hình/giây, không đổ bóng)."
      : "Mobile / Ultra Low: phone mode that puts performance and battery life first (lower resolution, 30 FPS, no shadows)."));

    const resolution = el("select") as HTMLSelectElement;
    for (const [label, value] of [["4K · 2160p", "4k"], ["2K · 1440p", "2k"], ["1080p", "1080p"], ["720p", "720p"]] as const) {
      resolution.add(new Option(label, value));
    }
    resolution.value = s.resolution;
    resolution.onchange = () => { s.resolution = resolution.value as Settings["resolution"]; change(); };
    row("Resolution", resolution);
    p.append(el("p", "dim", this.tr("Resolution sets the target render height. GPU limits and automatic performance scaling may reduce the actual render size.")));

    const range = (label: string, key: "master" | "music" | "sfx" | "sensitivity" | "fov" | "brightness", min: number, max: number, step: number) => {
      const i = el("input") as HTMLInputElement;
      Object.assign(i, { type: "range", min: String(min), max: String(max), step: String(step), value: String(s[key]) });
      i.oninput = () => { s[key] = +i.value; change(); };
      row(label, i);
    };
    range("Master volume", "master", 0, 1, 0.05);
    range("Music volume", "music", 0, 1, 0.05);
    range("SFX volume", "sfx", 0, 1, 0.05);
    range("Mouse sensitivity", "sensitivity", 0.3, 2.5, 0.05);
    range("Field of view", "fov", 60, 95, 1);
    range("Brightness", "brightness", 0.6, 1.8, 0.05);
    const scale = el("input") as HTMLInputElement;
    Object.assign(scale, { type: "range", min: "0.6", max: "1.2", step: "0.05", value: String(s.uiScale) });
    // Applied on release: resizing this panel mid-drag would move the slider under the finger.
    scale.onchange = () => { s.uiScale = +scale.value; change(); };
    row("Interface size", scale);
    const hints = el("input") as HTMLInputElement;
    hints.type = "checkbox";
    hints.checked = s.questHints;
    hints.onchange = () => { s.questHints = hints.checked; change(); };
    row("Quest target locator", hints);
    p.append(el("p", "dim", this.tr("Show the current objective target after 2 minutes of active play.")));

    const cb = el("input") as HTMLInputElement;
    cb.type = "checkbox";
    cb.checked = s.reduceFx;
    cb.onchange = () => { s.reduceFx = cb.checked; change(); };
    row("Accessibility: reduce camera shake, bob & distortion", cb);

    const mobile = el("input") as HTMLInputElement;
    mobile.type = "checkbox";
    mobile.checked = s.mobileControls.enabled;
    mobile.onchange = () => { s.mobileControls.enabled = mobile.checked; change(); };
    row("Enable mobile touch controls", mobile);
    p.append(el("p", "dim", this.tr("For phones and tablets: a virtual joystick, touch camera control and action buttons.")));
    p.append(button(this.tr("Customize mobile buttons"), customizeTouch, "btn small"));
    p.append(button("Secret settings", () => this.secretSettings(secret, reopen), "btn small"));
    p.append(button(this.tr("Reset save data"), () => { reset(); this.toast("Save data erased."); }, "btn small"), button(this.tr("Back"), back));
    this.open("dim-bg", p);
  }

  private secretSettings(
    secret: { disabled: boolean; canControl: boolean; onToggle(enabled: boolean): void },
    back: () => void,
  ) {
    const p = el("div", "panel settings secret-panel");
    p.append(el("h2", "", "SECRET SETTINGS"));
    p.append(el("p", "dim", "Developer test controls. Enter the access code to unlock this section."));
    const gate = el("div", "secret-gate");
    const password = el("input") as HTMLInputElement;
    password.type = "password";
    password.inputMode = "numeric";
    password.maxLength = 4;
    password.placeholder = "4-digit password";
    password.autocomplete = "off";
    password.addEventListener("keydown", (event) => event.stopPropagation());
    const status = el("p", "secret-status");
    const unlock = button("UNLOCK", () => {
      if (password.value === "1836") {
        gate.classList.add("hidden");
        controls.classList.remove("hidden");
        status.textContent = "";
      } else {
        status.textContent = "Incorrect password.";
        password.value = "";
        password.focus();
      }
    }, "btn small");
    gate.append(password, unlock, status);

    const controls = el("div", "secret-controls hidden");
    const toggle = el("input") as HTMLInputElement;
    toggle.type = "checkbox";
    toggle.checked = secret.disabled;
    toggle.disabled = !secret.canControl;
    toggle.id = "disable-entity-spawning";
    toggle.onchange = () => secret.onToggle(toggle.checked);
    const settingRow = el("label", "row") as HTMLLabelElement;
    settingRow.htmlFor = toggle.id;
    settingRow.append(el("span", "", "Disable regular entity spawning"), toggle);
    controls.append(settingRow);
    controls.append(el("p", "dim", "Stops normal monster encounters and patrol spawns so you can test routes and endings. Scripted appearances inside ending cinematics remain enabled."));
    if (!secret.canControl) controls.append(el("p", "secret-status", "Only the room's current host can change this in multiplayer."));
    p.append(gate, controls, button("Back to Settings", back, "btn small"));
    this.open("dim-bg", p);
    password.focus();
  }

  touchEditor(s: Settings, change: () => void, back: () => void, resetLayout: () => void) {
    const p = el("div", "panel touch-editor");
    p.append(el("h2", "", this.tr("CUSTOMIZE TOUCH CONTROLS")));
    p.append(el("p", "dim", this.tr("Drag each control to move it. The preview represents your phone screen. Changes are saved automatically.")));
    p.append(el("p", "dim", this.language === "vi"
      ? "Joystick trái để di chuyển; vuốt vùng bên phải để xoay camera và đổi hướng khi đang chạy. Chạm AUTO để tự chạy, STOP để tắt."
      : "Use the left joystick to move and swipe the right side to turn while running. Tap AUTO to keep moving forward; tap STOP to turn it off."));
    const stage = el("div", "touch-editor-stage");
    stage.append(el("div", "touch-editor-look", this.tr("DRAG HERE TO LOOK")));
    const ids: TouchControlId[] = ["move", "interact", "flashlight", "crouch", "sprint", "jump", "inventory", "reload", "pause", "camera", "shutter", "block"];
    const hide = new Set<TouchControlId>(this.root.classList.contains("chapter2") ? CHAPTER1_ONLY : CHAPTER2_ONLY);
    const labels: Record<TouchControlId, string> = {
      move: this.tr("MOVE"), interact: this.tr("USE"), flashlight: this.tr("LIGHT"), crouch: this.tr("CROUCH"), sprint: this.language === "vi" ? "CHẠY" : "AUTO",
      jump: this.tr("JUMP"), inventory: this.tr("BAG"), reload: this.tr("RELOAD"), pause: "Ⅱ",
      camera: this.language === "vi" ? "M.ẢNH" : "CAM", shutter: this.language === "vi" ? "CHỤP/ĐÁNH" : "SNAP/HIT", block: this.tr("BLOCK"),
    };
    const preview = new Map<TouchControlId, HTMLElement>();
    const place = (id: TouchControlId) => {
      const target = preview.get(id);
      if (!target) return;
      const pos = s.mobileControls.layout[id];
      target.style.left = `${pos.x}%`;
      target.style.top = `${pos.y}%`;
    };
    for (const id of ids.filter((i) => !hide.has(i))) {
      const item = el("div", id === "move" ? "touch-editor-stick" : "touch-editor-button", labels[id]);
      item.dataset.control = id;
      stage.append(item);
      preview.set(id, item);
      place(id);
      let dragging = false;
      item.addEventListener("pointerdown", (e) => {
        e.preventDefault(); e.stopPropagation();
        dragging = true;
        try { item.setPointerCapture(e.pointerId); } catch {}
      });
      item.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const r = stage.getBoundingClientRect();
        s.mobileControls.layout[id] = {
          x: Math.max(3, Math.min(97, ((e.clientX - r.left) / r.width) * 100)),
          y: Math.max(5, Math.min(95, ((e.clientY - r.top) / r.height) * 100)),
        };
        place(id);
        change();
      });
      const stop = () => { dragging = false; };
      item.addEventListener("pointerup", stop);
      item.addEventListener("pointercancel", stop);
      item.addEventListener("lostpointercapture", stop);
    }
    p.append(stage);
    const addSlider = (label: string, key: "size" | "opacity", min: number, max: number, step: number) => {
      const r = el("label", "row");
      const i = el("input") as HTMLInputElement;
      Object.assign(i, { type: "range", min: String(min), max: String(max), step: String(step), value: String(s.mobileControls[key]) });
      i.oninput = () => { s.mobileControls[key] = +i.value; stage.style.setProperty("--touch-size", String(s.mobileControls.size)); stage.style.setProperty("--touch-opacity", String(s.mobileControls.opacity)); change(); };
      r.append(el("span", "", label), i);
      p.append(r);
    };
    stage.style.setProperty("--touch-size", String(s.mobileControls.size));
    stage.style.setProperty("--touch-opacity", String(s.mobileControls.opacity));
    addSlider(this.tr("Button size"), "size", 0.72, 1.35, 0.05);
    addSlider(this.tr("Button opacity"), "opacity", 0.35, 1, 0.05);
    p.append(button(this.tr("Reset layout"), resetLayout, "btn small"), button(this.tr("Back to Settings"), back, "btn small"));
    this.open("dim-bg", p);
  }

  credits(back: () => void) {
    const p = el("div", "panel center", `<h2>CREDITS</h2>${CREDITS}`);
    p.append(button("Back", back));
    this.open("dim-bg", p);
  }

  gameOver(retry: () => void, menu: () => void) {
    const p = el("div", "panel center dead", "<h1 class='logo'>IT FOUND YOU</h1><p>Walk when it is near. Break its line of sight. A locker only works if it does not watch you climb in.</p>");
    p.append(button("Restart Checkpoint", retry), button("Main Menu", menu));
    this.open("gameover", p);
  }

  ending(kind: "bad" | "good", o: { replay(): void; menu(): void; next?(): void }) {
    const p = el("div", "panel center ending-" + kind);
    p.append(el("h1", "logo", kind === "bad" ? "BAD ENDING – ETERNAL CONVERGENCE" : "GOOD ENDING – THE WAY OUT"));
    p.append(el("p", "", kind === "bad"
      ? "The machine never could unmake it. You gave it the last breath it needed, and now the night shift begins again. Somewhere, someone is about to open the gate."
      : "You left the lungs of the thing dark and crawled out under an open sky. The hospital keeps its silence. Something at an upper window keeps watching."));
    p.append(el("div", "credits", CREDITS));
    if (o.next) p.append(button(this.language === "vi" ? "Tiếp tục: Chương 2" : "Continue to Chapter 2", o.next));
    p.append(button("Replay Chapter", o.replay), button("Main Menu", o.menu));
    this.open("ending " + kind, p);
  }

  // ---------- inventory & documents ----------
  inventory(data: GameData, onClose: () => void, onTape: (id: string) => void) {
    const cats: Category[] = ["Keys", "Keycards", "Batteries", "Fuses", "Quest Items", "Documents", "Audio Logs"];
    const panel = el("div", "folder");
    const list = el("div", "inv-list");
    const view = el("div", "inv-view", `<p class='dim'>${this.tr("Select an item from your case file.")}</p>`);
    for (const c of cats) {
      const ids = data.inv.filter((i) => itemDef(i).cat === c);
      list.append(el("h4", "", `${this.tr(c)} <em>${ids.length}</em>`));
      for (const id of ids) {
        const d = itemDef(id);
        list.append(button(this.tr(d.name), () => {
          const body = this.language === "vi" ? (d.textVi ?? d.text ?? d.desc) : (d.text ?? d.desc);
          view.innerHTML = `<h3>${this.tr(d.name)}</h3><p>${this.tr(d.desc)}</p>` + (body ? `<pre>${body}</pre>` : "");
          if (c === "Audio Logs") view.append(button("▶ " + this.tr("Play recording"), () => onTape(id)));
        }, "inv-item"));
      }
    }
    panel.append(el("h2", "", this.tr("CASE FILE")), list, view, button(this.tr("Close [Tab / Esc]"), onClose, "btn small close"));
    this.open("dim-bg", panel);
  }

  document(id: string, onClose: () => void) {
    const d = itemDef(id);
    const body = this.language === "vi" ? (d.textVi ?? d.text ?? d.desc) : (d.text ?? d.desc);
    const p = el("div", "paper", `<h3>${this.tr(d.name)}</h3><pre>${body}</pre>`);
    p.append(button(this.tr("Close [E / Esc]"), onClose, "btn small"));
    this.open("dim-bg", p);
  }
}

const CREDITS = `<p><b>THE LAST SHIFT</b> — Chapter 1: The Abandoned Hospital</p>
<p>Design, code, procedural models & audio: built with Three.js and WebAudio.<br>
Hand meshes: WebXR Input Profiles "generic-hand" © 2019 Amazon (MIT).<br>
Surface textures: AI-generated for this project.</p>`;
