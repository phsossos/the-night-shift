/**
 * Co-op survival on the client, shared by both chapters: what the player sees and asks for.
 * The room decides HP, downed state, revive and drag (src/server/coop.ts).
 */
import * as THREE from "three";
import "./coop.css";
import type { Multiplayer } from "../net/Multiplayer";
import type { NetPlayer } from "../net/protocol";
import { SLOT_BADGES, SLOT_COLORS } from "../net/protocol";
import { resolveCircle, type PlayerController } from "../player/PlayerController";
import { lineOfSight } from "../enemy/Perception";
import type { Collider } from "../world/Builder";
import type { AudioManager } from "../audio/AudioManager";
import type { Language } from "../game/GameState";
import { DRAG_GAP, DRAG_NOISE_RADIUS, PING_KINDS, PING_MS, REVIVE_RANGE, SHOUT_COOLDOWN_MS, type CoopEvent, type Ping, type PingKind } from "./rules";

export interface CoopHost {
  mp(): Multiplayer | null;
  container: HTMLElement;
  camera: THREE.PerspectiveCamera;
  player: PlayerController;
  audio(): AudioManager;
  language(): Language;
  touch(): boolean;
  zone(): string;
  colliders(): Collider[];
  /** free to act: walking around, no menu, no cutscene */
  playing(): boolean;
  chatOpen(): boolean;
  flashlightOn(): boolean;
  /** the pursuer as this client sees it */
  threatPos(): THREE.Vector3 | null;
  /** set when this client simulates the pursuer: light in its face holds it back */
  stagger: ((sec: number) => void) | null;
  /** let a pursuer simulated here hear something */
  noise(pos: THREE.Vector3, radius: number): void;
  onDown(): void;
  onRise(): void;
  onDeath(): void;
  toast(msg: string): void;
}

const T = {
  en: {
    downed: "YOU ARE DOWN", bleed: "Bleeding out", waiting: "Your team has been alerted. Hold on.", beingRevived: "is reviving you", beingDragged: "is dragging you",
    cry: "Call for help", revive: "Hold E — Revive", reviveTouch: "Hold REVIVE —", drag: "X — Drag", release: "X — Release", reviving: "Reviving", dragging: "Dragging",
    busy: "is already being helped", safe: "SAFE AREA", danger: "IN DANGER", elsewhere: "another area", isDown: "is down!", reviveStart: "is being revived", cancel: "Rescue interrupted",
    revived: "was rescued by", dragStart: "is pulling", dragged: "was dragged to safety", died: "has died", back: "is back", shout: "shouts to draw it away!", stagger: "Your light holds it back!",
    pingBtn: "PING", reviveBtn: "REVIVE", dragBtn: "DRAG", releaseBtn: "LET GO", shoutBtn: "SHOUT", helpBtn: "HELP!", pingHint: "Z ping · H shout to distract",
    enemy: "Enemy spotted", help: "Need help", safeP: "Safe place", item: "Important item", objective: "Objective", you: "you",
  },
  vi: {
    downed: "BẠN ĐÃ GỤC", bleed: "Đang mất máu", waiting: "Đồng đội đã được báo. Cố lên.", beingRevived: "đang cứu bạn", beingDragged: "đang kéo bạn",
    cry: "Kêu cứu", revive: "Giữ E — Cứu", reviveTouch: "Giữ CỨU —", drag: "X — Kéo", release: "X — Thả", reviving: "Đang cứu", dragging: "Đang kéo",
    busy: "đã có người cứu", safe: "KHU AN TOÀN", danger: "NGUY HIỂM", elsewhere: "khu vực khác", isDown: "đã gục!", reviveStart: "đang được cứu", cancel: "Cứu hộ bị gián đoạn",
    revived: "được cứu bởi", dragStart: "đang kéo", dragged: "đã được kéo đến nơi an toàn", died: "đã chết", back: "đã trở lại", shout: "hét lên để dụ nó đi!", stagger: "Ánh đèn cầm chân nó!",
    pingBtn: "ĐÁNH DẤU", reviveBtn: "CỨU", dragBtn: "KÉO", releaseBtn: "THẢ", shoutBtn: "HÉT", helpBtn: "CỨU TÔI", pingHint: "Z đánh dấu · H hét để dụ",
    enemy: "Thấy quái", help: "Cần giúp", safeP: "Nơi an toàn", item: "Vật quan trọng", objective: "Mục tiêu", you: "bạn",
  },
};
const PING_ICON: Record<PingKind, string> = { enemy: "⚠", help: "✚", safe: "⌂", item: "◈", objective: "★" };

const div = (cls: string, parent?: HTMLElement) => {
  const d = document.createElement("div");
  d.className = cls;
  parent?.append(d);
  return d;
};

export class CoopClient {
  private root = div("coop-root hidden");
  private markers = div("coop-markers", this.root);
  private team = div("coop-team", this.root);
  private down = div("coop-down hidden", this.root);
  private downText = div("coop-down-text", this.down);
  private bar = div("coop-bar hidden", this.root);
  private barLabel = div("coop-bar-label", this.bar);
  private barFill = div("coop-bar-fill", div("coop-bar-track", this.bar));
  private prompt = div("coop-prompt hidden", this.root);
  private menu = div("coop-ping-menu hidden", this.root);
  private buttons = {} as Record<"revive" | "drag" | "ping" | "shout", HTMLButtonElement>;
  private markerEls = new Map<string, HTMLDivElement>();
  private pings: (Ping & { until: number })[] = [];
  private abort = new AbortController();
  private cond: NetPlayer["cond"] = "up";
  private holding = false;
  private asked = "";
  private askedAt = 0;
  private trail: THREE.Vector3[] = [];
  private body: THREE.Vector3 | null = null;
  private bodyClock = 0;
  private uiClock = 0;
  private staggerCd = 0;
  private shoutReadyAt = 0;
  private candidate: { id: string; player: NetPlayer } | null = null;
  private bound: Multiplayer | null = null;

  constructor(private host: CoopHost) {
    host.container.append(this.root);
    this.buildButtons();
    for (const [i, kind] of PING_KINDS.entries()) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.ping = kind;
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); this.sendPing(kind); });
      b.textContent = String(i + 1);
      this.menu.append(b);
    }
    const signal = this.abort.signal;
    addEventListener("keydown", (e) => this.keydown(e), { signal });
    addEventListener("keyup", (e) => { if (e.code === "KeyE") this.holding = false; }, { signal });
    addEventListener("blur", () => (this.holding = false), { signal });
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.holding = false; }, { signal });
  }

  private t(key: keyof typeof T.en) {
    return T[this.host.language()][key];
  }

  private buildButtons() {
    for (const id of ["revive", "drag", "ping", "shout"] as const) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "coop-btn coop-btn-" + id;
      b.dataset.coop = id;
      this.buttons[id] = b;
      this.root.append(b);
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        try { b.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
        if (id === "revive") {
          if (this.cond === "downed") this.sendPing("help");
          else this.holding = true;
        } else if (id === "drag") this.toggleDrag();
        else if (id === "ping") this.menu.classList.toggle("hidden");
        else this.shout();
      });
      if (id === "revive") {
        const release = () => (this.holding = false);
        b.addEventListener("pointerup", release);
        b.addEventListener("pointercancel", release);
        b.addEventListener("lostpointercapture", release);
      }
      b.addEventListener("contextmenu", (e) => e.preventDefault());
    }
  }

  private keydown(e: KeyboardEvent) {
    if (!this.bound?.active || this.host.chatOpen() || (e.target as HTMLElement)?.tagName === "INPUT") return;
    if (e.code === "KeyE" && !e.repeat) {
      if (this.cond === "downed") this.sendPing("help");
      else this.holding = true;
    }
    if (e.repeat || !this.host.playing()) return;
    if (e.code === "KeyX") this.toggleDrag();
    else if (e.code === "KeyZ") this.menu.classList.toggle("hidden");
    else if (e.code === "KeyH") this.shout();
    else if (!this.menu.classList.contains("hidden") && /^Digit[1-5]$/.test(e.code)) this.sendPing(PING_KINDS[+e.code.slice(5) - 1]);
  }

  // ---------------- what the game asks ----------------
  get isDown() { return this.cond === "downed"; }
  get isDragging() { return !!this.bound?.self?.dragging; }
  get isReviving() { return !!this.asked; }
  /** a teammate is in reach: E belongs to the rescue, and hands are busy */
  get blocksInteract() { return !!this.candidate || this.isDown || this.isDragging; }
  get danger() {
    const at = this.host.threatPos();
    return !!at && Math.hypot(at.x - this.host.player.pos.x, at.z - this.host.player.pos.z) < 9;
  }
  hurt(amount: number) {
    this.bound?.send("coop:hurt", { amount });
  }
  respawn() {
    this.bound?.send("coop:respawn");
  }

  private toggleDrag() {
    const mp = this.bound;
    if (!mp) return;
    if (mp.self?.dragging) return mp.send("coop:drag:stop");
    if (this.candidate && this.host.playing() && !this.asked) {
      mp.send("coop:drag", { target: this.candidate.id });
      this.host.audio().beep(220);
    }
  }

  private shout() {
    const now = performance.now();
    if (!this.bound || this.cond !== "up" || now < this.shoutReadyAt) return;
    this.shoutReadyAt = now + SHOUT_COOLDOWN_MS;
    this.bound.send("coop:shout");
    this.host.noise(this.host.player.pos.clone(), 30);
    this.host.audio().beep(760);
  }

  private sendPing(kind: PingKind) {
    const mp = this.bound;
    if (!mp) return;
    this.menu.classList.add("hidden");
    const p = this.host.player.pos;
    let x = p.x, z = p.z;
    // "need help" marks yourself; everything else marks what you are looking at
    if (kind !== "help") {
      const origin = this.host.camera.position;
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.host.camera.quaternion);
      const ray = new THREE.Ray(origin, dir), box = new THREE.Box3(), hit = new THREE.Vector3();
      let reach = dir.y < -0.05 ? origin.y / -dir.y : 14;
      for (const c of this.host.colliders()) {
        if (c.off) continue;
        box.min.set(c.minX, c.minY, c.minZ);
        box.max.set(c.maxX, c.maxY, c.maxZ);
        if (!box.containsPoint(origin) && ray.intersectBox(box, hit)) reach = Math.min(reach, hit.distanceTo(origin));
      }
      reach = Math.min(reach, 14);
      x = origin.x + dir.x * reach;
      z = origin.z + dir.z * reach;
    }
    mp.send("coop:ping", { kind, x, z });
  }

  private bind(mp: Multiplayer) {
    this.bound = mp;
    mp.onCoopEvent = (e) => this.onEvent(e);
    mp.onPing = (p) => {
      this.pings = [...this.pings.filter((o) => o.from !== p.from), { ...p, until: performance.now() + PING_MS }];
      this.host.audio().beep(p.kind === "enemy" || p.kind === "help" ? 520 : 880);
    };
    mp.onCoopNoise = (n) => {
      // includes our own drag noise: in Chapter 2 each client simulates its own pursuer
      if (n.zone !== this.host.zone()) return;
      const at = new THREE.Vector3(n.x, 0, n.z);
      // the dragging that draws the pursuer is audible to the team as well
      if (n.radius === DRAG_NOISE_RADIUS) this.host.audio().scrape(at.clone().setY(0.2));
      this.host.noise(at, n.radius);
    };
  }

  private onEvent(e: CoopEvent) {
    const mp = this.bound!;
    const me = mp.sessionId;
    const name = (id: string) => (id === me ? this.t("you") : mp.playerName(id) || "?");
    const audio = this.host.audio();
    const say = (s: string) => this.host.toast(s);
    switch (e.kind) {
      case "downed": if (e.who !== me) { say(`${name(e.who)} ${this.t("isDown")}`); audio.stinger(); } break;
      case "revive_start": say(`${name(e.who)} ${this.t("reviveStart")}`); audio.beep(330); break;
      case "revive_cancel":
        // the control has to be pressed again after an interruption
        if (e.by === me) { this.holding = false; this.asked = ""; }
        say(`${this.t("cancel")} — ${name(e.who)}`); audio.denied(); break;
      case "revived": say(`${name(e.who)} ${this.t("revived")} ${name(e.by)}`); audio.confirm(); break;
      case "drag_start": say(`${name(e.by)} ${this.t("dragStart")} ${name(e.who)}`); audio.cloth(); break;
      case "dragged_safe": say(`${name(e.who)} ${this.t("dragged")}`); audio.confirm(); break;
      case "died": say(`${name(e.who)} ${this.t("died")}`); audio.stinger(); break;
      case "respawned": if (e.who !== me) say(`${name(e.who)} ${this.t("back")}`); break;
      case "shout": if (e.who !== me) { say(`${name(e.who)} ${this.t("shout")}`); audio.beep(760); } break;
    }
  }

  update(dt: number) {
    const mp = this.host.mp();
    const me = mp?.active ? mp.self : null;
    if (!mp || !me) return this.reset();
    if (this.bound !== mp) this.bind(mp);
    this.root.classList.remove("hidden");
    const player = this.host.player;

    if (me.cond !== this.cond) {
      const was = this.cond;
      this.cond = me.cond;
      this.holding = false;
      player.downed = me.cond === "downed";
      if (me.cond === "downed") { this.host.onDown(); this.host.audio().stinger(); }
      else if (me.cond === "dead") this.host.onDeath();
      else if (was === "downed") this.host.onRise();
    }
    if (this.cond === "downed") {
      // the room owns where the body is; follow it smoothly while being dragged
      const k = 1 - Math.exp(-12 * dt);
      player.pos.x += (me.x - player.pos.x) * k;
      player.pos.z += (me.z - player.pos.z) * k;
      player.vel.set(0, 0, 0);
    }

    const rows = mp.teamPlayers.filter((r) => r.id !== mp.sessionId);
    this.stepDrag(dt, me, rows);
    this.stepRevive(me, rows, mp);
    this.stepCover(dt, rows, mp.sessionId);
    this.pings = this.pings.filter((p) => p.until > performance.now());
    this.drawMarkers(rows);
    this.uiClock -= dt;
    if (this.uiClock <= 0) {
      this.uiClock = 0.1;
      this.drawHud(me, rows);
    }
  }

  /** the body follows the path the rescuer actually walked, so it never cuts through a wall */
  private stepDrag(dt: number, me: NetPlayer, rows: { id: string; player: NetPlayer }[]) {
    const player = this.host.player;
    const target = me.dragging ? rows.find((r) => r.id === me.dragging)?.player : undefined;
    player.dragging = !!target;
    if (!target) {
      this.body = null;
      this.trail = [];
      return;
    }
    if (!this.body) {
      this.body = new THREE.Vector3(target.x, 0, target.z);
      this.trail = [];
    }
    const here = player.pos.clone().setY(0);
    const last = this.trail[this.trail.length - 1];
    if (!last || last.distanceTo(here) > 0.08) this.trail.push(here);
    let length = 0, from = this.body;
    for (const p of this.trail) { length += from.distanceTo(p); from = p; }
    length += from.distanceTo(here);
    let excess = length - DRAG_GAP;
    while (excess > 1e-4) {
      const next = this.trail[0] ?? here;
      const d = this.body.distanceTo(next);
      if (d <= excess && this.trail.length) {
        this.body.copy(next);
        this.trail.shift();
        excess -= d;
      } else {
        this.body.lerp(next, Math.min(1, excess / Math.max(d, 1e-4)));
        break;
      }
    }
    resolveCircle(this.body, 0.28, this.host.colliders());
    // snagged on furniture: the rescuer cannot walk away from the body
    const gap = Math.hypot(player.pos.x - this.body.x, player.pos.z - this.body.z);
    if (gap > 1.7) {
      player.pos.x = this.body.x + ((player.pos.x - this.body.x) / gap) * 1.7;
      player.pos.z = this.body.z + ((player.pos.z - this.body.z) / gap) * 1.7;
    }
    this.bodyClock += dt;
    if (this.bodyClock >= 0.05) {
      this.bodyClock = 0;
      this.bound!.send("coop:body", { x: this.body.x, z: this.body.z });
    }
  }

  private stepRevive(me: NetPlayer, rows: { id: string; player: NetPlayer }[], mp: Multiplayer) {
    const p = this.host.player.pos, zone = this.host.zone();
    const cols = this.host.colliders().filter((c) => !c.off && !c.clear && c.door !== "leaf");
    this.candidate = null;
    if (me.cond === "up" && !me.dragging && this.host.playing()) {
      let best = REVIVE_RANGE - 0.05;
      for (const r of rows) {
        const q = r.player;
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        if (q.cond !== "downed" || q.zone !== zone || q.dragger || d > best) continue;
        if (!lineOfSight(new THREE.Vector3(p.x, 1.3, p.z), new THREE.Vector3(q.x, 1.3, q.z), cols)) continue;
        best = d;
        this.candidate = r;
      }
    }
    const c = this.candidate;
    const free = c && (!c.player.reviver || c.player.reviver === mp.sessionId);
    if (this.holding && c && free) {
      const now = performance.now();
      if (this.asked !== c.id || (!c.player.reviver && now - this.askedAt > 800)) {
        this.asked = c.id;
        this.askedAt = now;
        mp.send("coop:revive", { target: c.id });
      }
    } else if (this.asked) {
      this.asked = "";
      mp.send("coop:revive:stop");
    }
  }

  /** While somebody is being revived, another player's torch in its face buys time. */
  private stepCover(dt: number, rows: { id: string; player: NetPlayer }[], self: string) {
    this.staggerCd = Math.max(0, this.staggerCd - dt);
    const at = this.host.threatPos();
    if (!this.host.stagger || !at || this.staggerCd > 0) return;
    const rescuers = new Set([...rows.map((r) => r.player), this.bound!.self!].filter((q) => q.cond === "downed" && q.reviver).map((q) => q.reviver));
    if (!rescuers.size) return;
    const lit = (x: number, z: number, yaw: number, on: boolean) => {
      const dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz);
      return on && d < 9 && d > 0.1 && (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > 0.94;
    };
    const p = this.host.player;
    const covered = (!rescuers.has(self) && this.cond === "up" && lit(p.pos.x, p.pos.z, p.yaw, this.host.flashlightOn())) ||
      rows.some((r) => !rescuers.has(r.id) && r.player.cond === "up" && r.player.zone === this.host.zone() && lit(r.player.x, r.player.z, r.player.yaw, r.player.flashlight));
    if (!covered) return;
    this.staggerCd = 12;
    this.host.stagger(2);
    this.host.toast(this.t("stagger"));
  }

  private drawMarkers(rows: { id: string; player: NetPlayer }[]) {
    const seen = new Set<string>();
    const place = (key: string, cls: string, x: number, y: number, z: number, text: string) => {
      seen.add(key);
      let el = this.markerEls.get(key);
      if (!el) this.markerEls.set(key, (el = div("", this.markers)));
      el.className = "coop-marker " + cls;
      if (el.textContent !== text) el.textContent = text;
      const v = new THREE.Vector3(x, y, z).project(this.host.camera);
      const behind = v.z > 1;
      let sx = (v.x * 0.5 + 0.5) * 100, sy = (-v.y * 0.5 + 0.5) * 100;
      if (behind) { sx = v.x > 0 ? 8 : 92; sy = 78; }
      el.style.left = Math.max(9, Math.min(91, sx)) + "%";
      el.style.top = Math.max(16, Math.min(78, sy)) + "%";
    };
    const p = this.host.player.pos, zone = this.host.zone();
    const dist = (x: number, z: number) => `${Math.round(Math.hypot(x - p.x, z - p.z))} m`;
    for (const { id, player: q } of rows) {
      if (q.cond !== "downed") continue;
      const tag = `✚ ${q.name} · ${Math.ceil(q.bleed)}s`;
      if (q.zone !== zone) place(id, "down", p.x, 1.6, p.z - 0.01, `${tag} · ${this.t("elsewhere")} (${q.zone})`);
      else place(id, "down" + (q.danger ? " danger" : ""), q.x, 0.6, q.z, `${tag} · ${dist(q.x, q.z)}${q.danger ? " · " + this.t("danger") : ""}`);
    }
    for (const g of this.pings) {
      if (g.zone !== zone || g.from === this.bound!.sessionId) continue;
      const label = g.kind === "safe" ? this.t("safeP") : this.t(g.kind);
      place("ping" + g.id, "ping " + g.kind, g.x, 1, g.z, `${PING_ICON[g.kind]} ${label} · ${dist(g.x, g.z)}`);
    }
    for (const [key, el] of this.markerEls)
      if (!seen.has(key)) {
        el.remove();
        this.markerEls.delete(key);
      }
  }

  private drawHud(me: NetPlayer, rows: { id: string; player: NetPlayer }[]) {
    const mp = this.bound!;
    const touch = this.host.touch();
    const name = (id: string) => mp.playerName(id) || "?";
    this.root.classList.toggle("touch", touch);

    this.team.replaceChildren(...[{ id: mp.sessionId, player: me }, ...rows].map(({ id, player: q }) => {
      const row = div("coop-mate " + q.cond);
      const label = div("", row);
      label.style.color = SLOT_COLORS[q.slot % 4];
      label.textContent = `${SLOT_BADGES[q.slot % 4]} ${id === mp.sessionId ? this.t("you") : q.name}${q.connected ? "" : " …"}`;
      div("coop-hp", row).style.setProperty("--hp", `${q.cond === "up" ? q.hp : q.cond === "downed" ? (q.bleed / 45) * 100 : 0}%`);
      return row;
    }));

    const down = me.cond === "downed";
    this.down.classList.toggle("hidden", !down);
    if (down) {
      const lines = [this.t("downed"), `${this.t("bleed")}: ${Math.ceil(me.bleed)}s`];
      if (me.reviver) lines.push(`${name(me.reviver)} ${this.t("beingRevived")}`);
      else if (me.dragger) lines.push(`${name(me.dragger)} ${this.t("beingDragged")}`);
      else lines.push(this.t("waiting"));
      if (me.safe) lines.push(this.t("safe"));
      this.downText.replaceChildren(...lines.map((s, i) => Object.assign(div(i ? "" : "coop-title"), { textContent: s })));
    }

    const c = this.candidate;
    const progress = down ? me.revive : this.asked ? rows.find((r) => r.id === this.asked)?.player.revive ?? 0 : 0;
    const showBar = progress > 0 || (!down && !!this.asked);
    this.bar.classList.toggle("hidden", !showBar);
    if (showBar) {
      this.barLabel.textContent = `${this.t("reviving")} ${Math.round(progress * 100)}%`;
      this.barFill.style.width = `${progress * 100}%`;
    }

    let text = "";
    if (me.dragging) text = `${this.t("dragging")} ${name(me.dragging)}${me.safe ? " · " + this.t("safe") : ""}${touch ? "" : " · " + this.t("release")}`;
    else if (c && !this.asked) {
      text = c.player.reviver ? `${c.player.name} ${this.t("busy")}` : touch ? `${this.t("reviveTouch")} ${c.player.name}` : `${this.t("revive")} ${c.player.name} · ${this.t("drag")}`;
    } else if (down && !touch) text = `E — ${this.t("cry")} · Z`;
    this.prompt.classList.toggle("hidden", !text);
    this.prompt.textContent = text;

    const b = this.buttons, playing = this.host.playing();
    b.revive.hidden = !touch || !playing || !(down || c || this.asked);
    b.revive.textContent = down ? this.t("helpBtn") : this.t("reviveBtn");
    b.drag.hidden = !touch || !playing || down || !(me.dragging || c);
    b.drag.textContent = me.dragging ? this.t("releaseBtn") : this.t("dragBtn");
    b.ping.hidden = !touch || !playing;
    b.ping.textContent = this.t("pingBtn");
    b.shout.hidden = !touch || !playing || down;
    b.shout.textContent = this.t("shoutBtn");
    b.shout.disabled = performance.now() < this.shoutReadyAt;

    if (!playing) this.menu.classList.add("hidden");
    [...this.menu.children].forEach((el, i) => {
      const kind = PING_KINDS[i];
      el.textContent = `${touch ? "" : i + 1 + " · "}${PING_ICON[kind]} ${kind === "safe" ? this.t("safeP") : this.t(kind)}`;
    });
  }

  /** not in a room: leave single player exactly as it was */
  private reset() {
    if (!this.bound) return;
    this.bound = null;
    this.cond = "up";
    this.holding = false;
    this.asked = "";
    this.candidate = null;
    this.body = null;
    this.trail = [];
    this.pings = [];
    this.host.player.downed = this.host.player.dragging = false;
    this.markers.replaceChildren();
    this.markerEls.clear();
    this.root.classList.add("hidden");
  }

  dispose() {
    this.reset();
    this.abort.abort();
    this.root.remove();
  }
}
