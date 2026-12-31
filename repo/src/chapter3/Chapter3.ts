import { cheats, registerHost, takeLaunch, type QaHost } from "../qa/host";
import { openSecretSettings } from "../qa/open";
import { WALKTHROUGH, type Scenario } from "../qa/catalog";
import { Tension } from "../horror/Tension";
import { playCue } from "../horror/cues";
import { journalView } from "../journal/view";
/** Chapter 3 — Below the Silence: runtime, input, interaction, survival, co-op and epilogue. */
import { districtAt, HOLLOW, isOutdoor, placeOf, type Body } from "./hollow";
import { disposeFoliage } from "./nature";
import { MOON_DIR, nightEnvironment } from "./atmosphere";
import * as THREE from "three";
import "./chapter3.css";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { defaultTouchControls, type Settings } from "../game/GameState";
import { SaveManager } from "../save/SaveManager";
import { PlayerController } from "../player/PlayerController";
import { NavGrid } from "../enemy/Navigation";
import { lineOfSight } from "../enemy/Perception";
import { UI, el, button } from "../ui/UI";
import { PORTRAIT_PHONE_QUERY } from "../ui/RotateGate";
import { Sound } from "../chapter2/sound";
import { Store } from "../chapter2/save";
import type { Zone2 } from "../chapter2/story";
import { MOBILE, isLowPowerTouchDevice, mobilePixelRatio, perf, renderDirect } from "../graphics/quality";
import { Multiplayer } from "../net/Multiplayer";
import { CoopClient } from "../coop/CoopClient";
import { MAX_HP } from "../coop/rules";
import { Actor, V, loadCast, unloadCast } from "./actor";
import { Creature, type Kind } from "./creatures";
import { Companion, Director, Enemy, type CompanionCommand, type Target, type World } from "./ai";
import { Cinema, type CastKey, type Mark } from "./cinema";
import { BARKS, SCENES, type Who } from "./script";
import { DOCS } from "./docs";
import { ZoneManager, disposeAllMaterials, loadedModels, textureSize, type Act3, type Zone } from "./kit";
import { UNDER_ZONES } from "./zones-under";
import { HOME_ZONES } from "./zones-home";
import { Store3 } from "./save";
import {
  ACTS, CODE_ANSWER, OBJECTIVES, USES, VALVE_LABELS, VALVE_ORDER, VOICE_CHOICES, ZONE_NAMES3, apply, badOnly, check, currentAct,
  currentObjective, newData, personalFlag, premisesFor, sanitize, spent, type Ch3Data, type L, type Premise, type Zone3,
} from "./story";

export type Mode3 = "LOADING" | "MENU" | "PLAY" | "HIDE" | "CINE" | "MODAL" | "PAUSE" | "DEAD" | "END";

const BED: Record<Zone3, Zone2> = {
  town: "court", residential: "court", gas: "roof", school: "lobby", water: "drain", service: "parking", laba: "f7", labb: "parking",
  isolation: "stairs", flooded: "drain", core: "depths", escape: "depths", mansion: "flat", room: "flat",
};
const NAMES: Record<Who, L> = { me: ["BẠN", "YOU"], an: ["AN", "AN"], linh: ["LINH", "LINH"], lam: ["LÂM", "LÂM"], fake: ["???", "???"], radio: ["RADIO", "RADIO"], none: ["", ""] };
const UI_TEXT = {
  title: ["DƯỚI SỰ IM LẶNG", "BELOW THE SILENCE"], chapter: ["Chương 3 — chương cuối", "Chapter 3 — the final chapter"],
  premise: ["Bắt đầu từ kết thúc Chương 2", "Start from your Chapter 2 ending"], normal: ["Giải cứu", "Rescue"], simp: ["Liên minh", "Alliance"], true: ["Vực sâu", "The Depths"],
  cont: ["Tiếp tục", "Continue"], settings: ["Cài đặt", "Settings"], back: ["Chọn chương", "Chapter selection"], coop: ["Chơi chung", "Co-op"],
  locked: ["Chương 3 mở khi bạn đạt một kết thúc tốt ở Chương 2 (Giải cứu, Liên minh hoặc Vực sâu).", "Chapter 3 unlocks with a good Chapter 2 ending (Rescue, Alliance or Depths)."],
  badRoom: ["Căn phòng của bạn (hậu truyện kết xấu)", "Your room (bad ending aftermath)"], paused: ["Tạm dừng", "Paused"], resume: ["Tiếp tục", "Resume"],
  restart: ["Về điểm lưu", "Restart from checkpoint"], menu: ["Menu chương", "Chapter menu"], close: ["Đóng", "Close"], skip: ["Bỏ qua ▸▸", "Skip ▸▸"],
  journal: ["Nhật ký", "Journal"], items: ["Vật phẩm", "Items"], docs: ["Tài liệu", "Documents"], hint: ["Gợi ý", "Hint"], hintAvail: ["Bí quá? Mở nhật ký (Tab) để xem gợi ý.", "Stuck? Open the journal (Tab) for a hint."],
  hide: ["Trốn", "Hide"], unhide: ["Ra ngoài", "Leave hiding"], saved: ["Đã lưu điểm", "Checkpoint saved"], dead: ["Bạn đã gục", "You went down"], retry: ["Thử lại từ điểm lưu", "Retry from checkpoint"],
  wrong: ["Sai rồi. Có gì đó đã nghe thấy.", "Wrong. Something heard that."], code: ["Nhập mã", "Enter the code"], valves: ["Chọn van theo trình tự", "Pick the valves in order"], voice: ["Phát câu nào vào khóa giọng nói?", "Which line do you play into the voice lock?"],
  crouch: ["Đi KHOM (C) để không gây tiếng động. Chạy sẽ bị nghe thấy.", "CROUCH (C) to stay quiet. Running will be heard."],
  through: ["Qua bên kia cửa chắn trước đã.", "Get through the shutter first."], broke: ["Nó đã phá cửa!", "It broke through!"],
  companions: ["ĐỒNG ĐỘI · K", "COMPANIONS · K"], companionTitle: ["LỆNH ĐỒNG ĐỘI", "COMPANION ORDERS"],
  companionHelp: ["Gọi họ khi cần. Họ sẽ không tự bám theo bạn.", "Call them when needed. They will not follow automatically."],
  follow: ["Đi theo tôi", "Follow me"], wait: ["Đứng chờ ở đây", "Wait here"], hiddenCompanion: ["Ẩn đi", "Stay out of sight"],
  anLabel: ["AN · Sát nhân", "AN · The killer"], linhLabel: ["LINH · Em gái", "LINH · Sister"],
  notRescued: ["Chưa được giải cứu", "Not rescued yet"], commandSent: ["Đã cập nhật lệnh đồng đội.", "Companion order updated."],
  keys: ["WASD đi · Shift chạy · C khom · E tương tác · F đèn · K đồng đội · Tab nhật ký · Esc tạm dừng · Enter chat · M mic", "WASD move · Shift run · C crouch · E use · F light · K companions · Tab journal · Esc pause · Enter chat · M mic"],
  theEnd: ["THE LAST SHIFT\nTHE END", "THE LAST SHIFT\nTHE END"], walk: ["Tiếp tục ở lại trong nhà", "Stay in the house"],
  lowTip: ["Máy yếu? Chọn chất lượng “Điện thoại” trong Cài đặt.", "Slow device? Pick “Mobile” quality in Settings."],
  loading: ["Đang tải Hollow Creek…", "Loading Hollow Creek…"], disconnected: ["Mất kết nối máy chủ. Tiếp tục một mình.", "Connection lost. Continuing alone."],
} satisfies Record<string, L>;

export class Chapter3 {
  data: Ch3Data = newData();
  settings: Settings = SaveManager.loadSettings();
  mode: Mode3 = "LOADING";
  ui: UI;
  sound: Sound;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.08, 400);
  player = new PlayerController();
  renderer!: THREE.WebGLRenderer;
  zones!: ZoneManager;
  zone: Zone | null = null;
  private photoMesh: THREE.Mesh | null = null;
  private roomEnv: THREE.Texture | null = null;
  private nightEnv: THREE.WebGLRenderTarget | null = null;
  private lastAt = new Map<string, THREE.Vector3>();
  private stride = new Map<string, number>();
  private pebble: { mesh: THREE.Mesh; v: THREE.Vector3 } | null = null;
  private pebbleGeo = new THREE.DodecahedronGeometry(0.05);
  private pebbleMat = new THREE.MeshStandardMaterial({ color: 0x6a665c, roughness: 0.9 });
  an!: Companion;
  linh!: Companion;
  me!: Actor;
  enemies = new Map<Kind, Enemy>();
  director = new Director();
  cine: Cinema | null = null;
  hp = MAX_HP;
  time = 0;
  readonly debug = new URLSearchParams(location.search).has("debug");
  stats = { fps: 0, frameMs: 0, aiMs: 0, calls: 0, triangles: 0, geometries: 0, textures: 0, loadMs: 0 };
  private container: HTMLElement;
  private onExit: () => void;
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private ao: GTAOPass | null = null;
  private hemi = new THREE.HemisphereLight();
  private sun = new THREE.DirectionalLight(0xffffff, 0);
  private torch = new THREE.SpotLight(0xfff1d8, 60, 24, 0.5, 0.55, 1.5);
  private lantern = new THREE.PointLight(0xaab8cc, 0.7, 5, 1.6);
  private key = new THREE.PointLight(0xffe4c8, 0, 6, 1.4);
  private rim = new THREE.PointLight(0x8fb4ff, 0, 6, 1.4);
  private pool: THREE.PointLight[] = [];
  private nav!: NavGrid;
  private navSig = -1;
  private clock = new THREE.Clock();
  private raf = 0;
  private abort = new AbortController();
  private disposed = false;
  private torchOn = true;
  private hurtT = 99;
  private lampT = 0;
  private hintT = 0;
  private hintLevel = 0;
  private act = 0;
  private toastT = 0;
  private barkT = 0;
  private travelling = false;
  private hiding: { exit: THREE.Vector3 } | null = null;
  private focus: Act3 | "hide" | null = null;
  private shutterT = 0;
  private scheduleT = 0;
  private spot = 0;
  private sceneQueue: string[] = [];
  private hud = el("div", "c3-hud");
  private objEl = el("div", "objective c3-obj");
  private hpEl = el("div", "c3-hp");
  private vignette = el("div", "c3-vignette");
  private cardEl = el("div", "c3-card hidden");
  private bars = el("div", "c3-bars hidden");
  private statsEl = el("pre", "c3-stats hidden");
  private skipBtn: HTMLButtonElement;
  private companionToggle: HTMLButtonElement;
  private companionPanel = el("section", "c3-companion-panel hidden");
  private companionCommands: Record<"an" | "linh", CompanionCommand> = { an: "hidden", linh: "hidden" };
  private companionZone: Zone3 | null = null;
  private companionPanelOpen = false;
  private hudKey = "";
  // co-op
  private mp: Multiplayer | null = null;
  private coop: CoopClient;
  private netT = 0;
  private sent = new Set<string>();
  private netActors: Record<string, number[]> = {};

  constructor(container: HTMLElement, onExit: () => void) {
    this.container = container;
    this.onExit = onExit;
    container.classList.add("chapter3");
    this.ui = new UI(container);
    this.ui.setLanguage(this.settings.language);
    this.ui.mobileControls.setConfig(this.settings.mobileControls);
    this.sound = new Sound(this.settings);
    this.hud.append(this.objEl, this.hpEl);
    this.skipBtn = button("", () => this.cine?.skip(), "btn small c3-skip hidden");
    this.companionToggle = button(this.t("companions"), () => this.toggleCompanionPanel(), "c3-companion-toggle hidden");
    this.companionToggle.type = "button";
    this.companionToggle.setAttribute("aria-expanded", "false");
    this.companionToggle.setAttribute("aria-controls", "c3-companion-panel");
    this.companionPanel.id = "c3-companion-panel";
    this.buildCompanionPanel();
    const overlay = el("div", "c3-overlay");
    overlay.append(this.vignette, this.bars, this.hud, this.statsEl);
    container.insertBefore(overlay, container.firstChild);
    container.append(this.cardEl, this.skipBtn, this.companionToggle, this.companionPanel);
    this.coop = new CoopClient({
      mp: () => this.mp, container, camera: this.camera, player: this.player, audio: () => this.sound.audio,
      language: () => this.settings.language, touch: () => navigator.maxTouchPoints > 0, zone: () => placeOf(this.data.zone),
      colliders: () => this.zone?.colliders ?? [], playing: () => this.mode === "PLAY", chatOpen: () => this.ui.isChatOpen,
      flashlightOn: () => this.torchOn, threatPos: () => this.threats().find((e) => e.hunting)?.pos ?? null,
      stagger: null, noise: (p, r) => this.noise(p, r), onDown: () => {}, onRise: () => {},
      onDeath: () => this.die(), toast: (m) => this.ui.toast(m),
    });
  }

  private get lang(): "vi" | "en" { return this.settings.language === "vi" ? "vi" : "en"; }
  tr(l: L) { return l[this.lang === "vi" ? 0 : 1]; }
  t(k: keyof typeof UI_TEXT) { return this.tr(UI_TEXT[k] as L); }

  // ------------------------------------------------------------ boot
  async init() {
    this.ui.loading(0, this.t("loading"));
    const q = this.settings.quality;
    this.renderer = new THREE.WebGLRenderer({ antialias: q === "high" || q === "medium", powerPreference: "high-performance" });
    const r = this.renderer;
    r.domElement.className = "view";
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.prepend(r.domElement);
    textureSize.mobile = q === "mobile";
    textureSize.density = q === "mobile" ? 0.25 : q === "low" ? 0.5 : 1;
    await loadCast((p) => this.ui.loading(p * 0.8, this.t("loading")));
    if (this.disposed) return;
    this.me = new Actor("mai");
    this.an = new Companion("an", new Actor("an"));
    this.linh = new Companion("linh", new Actor("linh"));
    for (const a of [this.me, this.an.actor, this.linh.actor]) {
      a.root.visible = false;
      this.scene.add(a.root);
    }
    this.zones = new ZoneManager({ town: HOLLOW, ...UNDER_ZONES, ...HOME_ZONES }, this.scene);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = this.roomEnv = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pm.dispose();
    this.scene.fog = new THREE.FogExp2(0x000000, 0.02);
    this.scene.background = new THREE.Color();
    this.sun.position.set(-18, 26, 22);
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.torch.shadow.mapSize.set(1024, 1024);
    this.torch.shadow.bias = -0.0008;
    this.torch.position.set(0.22, -0.18, 0.05);
    this.torch.target.position.set(0, -0.05, -5);
    this.camera.add(this.torch, this.torch.target, this.lantern);
    this.scene.add(this.camera, this.hemi, this.sun, this.sun.target, this.key, this.rim);
    for (let i = 0; i < 10; i++) {
      const p = new THREE.PointLight(0xffffff, 0, 10, 1.5);
      this.pool.push(p);
      this.scene.add(p);
    }
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), 0.32, 0.4, 0.96);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.bindInput();
    this.applySettings();
    await this.showMenu();
    if (this.disposed) return;
    (window as any).__ch3 = this;
    this.unregisterQa = registerHost(this.qaHost());
    const scenario = takeLaunch(3);
    if (scenario) await this.qaRun(scenario);
    if (this.disposed) return;
    this.clock.getDelta();
    this.loop();
  }

  dispose() {
    this.unregisterQa?.();
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.leaveCoop();
    this.coop.dispose();
    this.sound.dispose();
    this.clearEnemies();
    this.zones?.dispose();
    for (const a of [this.me, this.an?.actor, this.linh?.actor]) a?.dispose();
    unloadCast();
    disposeAllMaterials();
    this.roomEnv?.dispose();
    this.nightEnv?.dispose();
    this.pebbleGeo.dispose();
    this.pebbleMat.dispose();
    disposeFoliage();
    this.composer?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.container.classList.remove("chapter3");
    this.container.replaceChildren();
    delete (window as any).__ch3;
  }

  applySettings() {
    const s = this.settings;
    SaveManager.saveSettings(s);
    this.ui.setLanguage(s.language);
    this.ui.mobileControls.setConfig(s.mobileControls);
    document.documentElement.style.setProperty("--ui-scale", String(s.uiScale));
    this.sound.apply();
    this.skipBtn.textContent = this.t("skip");
    this.hudKey = "";
    if (!this.renderer) return;
    const mobile = s.quality === "mobile", low = s.quality === "low";
    perf.mobile = mobile;
    textureSize.mobile = mobile;
    // applies to areas built from now on
    textureSize.density = mobile ? 0.25 : low ? 0.5 : 1;
    this.camera.fov = s.fov;
    this.camera.far = mobile ? 120 : 400;
    this.bloom.enabled = !mobile && !low;
    const shadows = !mobile && !low;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true;
      });
    }
    this.sun.castShadow = shadows;
    this.torch.castShadow = shadows && s.quality === "high";
    const lamps = mobile ? 4 : low ? 5 : s.quality === "medium" ? 8 : 10;
    this.pool.forEach((l, i) => (l.visible = i < lamps));
    if (s.quality === "high" && !this.ao) {
      try {
        this.ao = new GTAOPass(this.scene, this.camera, 640, 360);
        this.ao.blendIntensity = 0.75;
        this.composer.insertPass(this.ao, 1);
      } catch (err) {
        console.warn("Ambient occlusion unavailable", err);
      }
    }
    if (this.ao) this.ao.enabled = s.quality === "high";
    this.lampT = 0;
    this.resize();
  }

  private resize() {
    const w = this.container.clientWidth || innerWidth, h = this.container.clientHeight || innerHeight;
    const target = { "4k": 2160, "2k": 1440, "1080p": 1080, "720p": 720 }[this.settings.resolution];
    let ratio = Math.min(devicePixelRatio || 1, Math.max(1, target / h), target / h < 1 ? target / h : 2);
    if (this.settings.quality === "mobile") ratio = mobilePixelRatio();
    else if (this.settings.quality === "low") ratio = Math.min(ratio, 0.75);
    else if (this.settings.quality === "medium") ratio = Math.min(ratio, 1.25);
    ratio = Math.max(0.5, ratio);
    this.renderer.setPixelRatio(ratio);
    this.composer.setPixelRatio(ratio);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
  }

  // ------------------------------------------------------------ input
  private bindInput() {
    const signal = this.abort.signal;
    const touch = () => navigator.maxTouchPoints > 0;
    addEventListener("resize", () => this.resize(), { signal });
    matchMedia(PORTRAIT_PHONE_QUERY).addEventListener("change", (e) => { if (e.matches) this.pause(); }, { signal });
    addEventListener("keydown", (e) => this.keydown(e), { signal });
    addEventListener("keyup", (e) => this.player.keys.delete(e.code), { signal });
    addEventListener("blur", () => this.player.keys.clear(), { signal });
    addEventListener("mousemove", (e) => { if (document.pointerLockElement === this.renderer.domElement) this.look(e.movementX, e.movementY); }, { signal });
    this.renderer.domElement.addEventListener("mousedown", () => { this.sound.init(); if (this.mode === "PLAY" || this.mode === "HIDE") this.lock(); }, { signal });
    this.container.addEventListener("pointerdown", () => this.sound.init(), { signal });
    this.container.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
    document.addEventListener("pointerlockchange", () => {
      if (!touch() && !this.debug && !document.pointerLockElement && !this.ui.isChatOpen && !this.companionPanelOpen && (this.mode === "PLAY" || this.mode === "HIDE")) this.pause();
    }, { signal });
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.pause(); }, { signal });
    const mc = this.ui.mobileControls;
    mc.onMove = (x, y) => this.player.touchMove.set(this.mode === "PLAY" ? x : 0, this.mode === "PLAY" ? y : 0);
    mc.onAutoRun = (on) => (this.player.autoRun = on && this.mode === "PLAY");
    mc.onLook = (dx, dy) => this.look(dx, dy);
    mc.onHold = (code, down) => { if (down && this.mode === "PLAY") this.player.keys.add(code); else this.player.keys.delete(code); };
    mc.onAction = (a) => {
      this.sound.init();
      if (a === "pause") this.pause();
      else if (a === "interact") this.interact();
      else if (this.mode !== "PLAY") return;
      else if (a === "flashlight") this.toggleLight();
      else if (a === "inventory") this.journal();
    };
  }
  look(dx: number, dy: number) {
    if (this.mode === "PLAY" || this.mode === "HIDE") this.player.look(dx, dy, this.settings.sensitivity);
  }
  private lock() {
    if (this.debug || navigator.maxTouchPoints > 0 || document.pointerLockElement) return;
    try { (this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* needs a gesture */ }
  }
  private unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
  private keydown(e: KeyboardEvent) {
    const c = e.code;
    if (c === "Tab" || c === "Space") e.preventDefault();
    if (e.repeat) return;
    const live = this.mode === "PLAY" || this.mode === "HIDE";
    if (live && c === "KeyK" && !this.ui.isChatOpen) { e.preventDefault(); this.toggleCompanionPanel(); return; }
    if (this.companionPanelOpen && c === "Escape") { e.preventDefault(); this.closeCompanionPanel(); return; }
    if (this.mp && c === "KeyM" && !this.ui.isChatOpen && (live || this.mode === "PAUSE")) return this.ui.pressVoice();
    if (this.mp && c === "Enter" && (live || this.mode === "PAUSE")) {
      e.preventDefault();
      this.player.keys.clear();
      return this.ui.toggleChat();
    }
    if (this.mode === "PLAY") {
      this.player.keys.add(c);
      if (c === "KeyE") this.interact();
      else if (c === "KeyF") this.toggleLight();
      else if (c === "KeyG") this.toss();
      else if (c === "Tab" || c === "KeyI") this.journal();
      else if (c === "Escape") this.pause();
    } else if (this.mode === "HIDE" && (c === "KeyE" || c === "Escape")) this.interact();
    else if (this.mode === "PAUSE" && c === "Escape") this.resume();
    else if (this.mode === "CINE" && (c === "Space" || c === "Escape")) this.cine?.skip();
  }
  private toggleLight() {
    this.torchOn = !this.torchOn;
    this.sound.audio.click();
  }

  // ------------------------------------------------------------ menus
  async showMenu() {
    this.leaveCoop();
    this.mode = "LOADING";
    this.cine = null;
    this.ui.fade(0);
    this.ui.showHud(false);
    this.companionPanelOpen = false;
    this.companionPanel.classList.add("hidden");
    this.companionToggle.classList.add("hidden");
    this.companionToggle.setAttribute("aria-expanded", "false");
    this.card("");
    this.unlock();
    // a living backdrop behind the menu
    if (this.zone?.id !== "town") await this.loadZone("town");
    if (this.disposed) return;
    this.clearEnemies();
    this.an.actor.root.visible = this.linh.actor.root.visible = this.me.root.visible = false;
    this.mode = "MENU";
    const ch2 = Store.endings();
    // ?unlock3 opens every premise for review without a Chapter 2 save (never stored)
    const premises = new URLSearchParams(location.search).has("unlock3") ? premisesFor(["normal", "simp", "true"]) : premisesFor(ch2);
    const p = el("div", "panel menu c3-menu");
    p.append(el("small", "", this.t("chapter")), el("h1", "", this.t("title")));
    const saved = Store3.load();
    if (saved && premises.length) p.append(button(`${this.t("cont")} — ${this.tr(ZONE_NAMES3[saved.zone])}`, () => void this.start(saved)));
    if (premises.length) {
      p.append(el("p", "dim", this.t("premise")));
      for (const id of premises) p.append(button(this.t(id as Premise), () => { Store3.clear(); void this.start(newData(id)); }));
      p.append(button(this.t("coop"), () => this.coopMenu(), "btn small"));
    } else p.append(el("p", "c3-locked", this.t("locked")));
    if (badOnly(ch2)) p.append(button(this.t("badRoom"), () => void this.badRoom()));
    p.append(button(this.t("settings"), () => this.openSettings(() => void this.showMenu()), "btn small"), button(this.t("back"), this.onExit, "btn small"));
    if (isLowPowerTouchDevice() && this.settings.quality !== "mobile") p.append(el("p", "dim", this.t("lowTip")));
    this.ui.open("dim-bg", p);
  }

  private openSettings(back: () => void) {
    const s = this.settings, vi = this.lang === "vi";
    const p = el("div", "panel c2-settings");
    p.append(el("h2", "", this.t("settings")));
    const row = (label: string, input: HTMLElement) => {
      const r = el("label", "row");
      r.append(el("span", "", label), input);
      p.append(r);
    };
    const select = (label: string, key: "quality" | "language" | "resolution", opts: [string, string][]) => {
      const i = el("select") as HTMLSelectElement;
      for (const [v, text] of opts) i.add(new Option(text, v));
      i.value = s[key];
      i.onchange = () => { (s as any)[key] = i.value; this.applySettings(); this.openSettings(back); };
      row(label, i);
    };
    const range = (label: string, key: keyof Settings, min: number, max: number, step: number) => {
      const i = el("input") as HTMLInputElement;
      Object.assign(i, { type: "range", min: String(min), max: String(max), step: String(step), value: String(s[key]) });
      i.oninput = () => { (s as any)[key] = +i.value; this.applySettings(); };
      row(label, i);
    };
    const tick = (label: string, get: boolean, set: (v: boolean) => void) => {
      const i = el("input") as HTMLInputElement;
      i.type = "checkbox";
      i.checked = get;
      i.onchange = () => { set(i.checked); this.applySettings(); };
      row(label, i);
    };
    select(vi ? "Ngôn ngữ" : "Language", "language", [["vi", "Tiếng Việt"], ["en", "English"]]);
    select(vi ? "Đồ họa" : "Graphics", "quality", [["mobile", vi ? "Điện thoại" : "Mobile"], ["low", vi ? "Thấp" : "Low"], ["medium", vi ? "Vừa" : "Medium"], ["high", vi ? "Cao" : "High"]]);
    select(vi ? "Độ phân giải" : "Resolution", "resolution", [["720p", "720p"], ["1080p", "1080p"], ["2k", "1440p"], ["4k", "2160p"]]);
    range(vi ? "Độ sáng" : "Brightness", "brightness", 0.6, 1.8, 0.05);
    range(vi ? "Độ nhạy" : "Sensitivity", "sensitivity", 0.3, 2.5, 0.05);
    range("FOV", "fov", 60, 95, 1);
    range(vi ? "Âm lượng" : "Volume", "master", 0, 1, 0.05);
    range(vi ? "Hiệu ứng" : "Effects", "sfx", 0, 1, 0.05);
    range(vi ? "Môi trường" : "Ambience", "ambient", 0, 1, 0.05);
    range(vi ? "Rung đầu" : "Head bob", "bob", 0, 1.5, 0.1);
    range(vi ? "Rung màn hình" : "Screen shake", "shake", 0, 1.5, 0.1);
    tick(vi ? "Phụ đề" : "Subtitles", s.subtitles, (v) => (s.subtitles = v));
    tick(vi ? "Điều khiển cảm ứng" : "Touch controls", s.mobileControls.enabled, (v) => (s.mobileControls.enabled = v));
    const edit = () => this.ui.touchEditor(s, () => this.applySettings(), () => this.openSettings(back), () => {
      s.mobileControls = structuredClone({ ...defaultTouchControls, enabled: true });
      this.applySettings();
      edit();
    });
    p.append(button(vi ? "Cài đặt bí mật" : "Secret settings", openSecretSettings, "btn small"));
    p.append(button(vi ? "Sắp xếp nút" : "Edit touch layout", edit, "btn small"), button(this.t("close"), back, "btn small"));
    this.ui.open("dim-bg", p);
  }

  pause() {
    if (this.mode !== "PLAY" && this.mode !== "HIDE") return;
    this.companionPanelOpen = false;
    this.companionPanel.classList.add("hidden");
    this.companionToggle.setAttribute("aria-expanded", "false");
    this.mode = "PAUSE";
    this.player.keys.clear();
    this.unlock();
    const show = () => {
      const p = el("div", "panel menu");
      p.append(el("h2", "", this.t("paused")), button(this.t("resume"), () => this.resume()), button(this.t("restart"), () => this.retry()),
        button(this.t("settings"), () => this.openSettings(show)), button(this.t("menu"), () => void this.showMenu()), el("p", "dim", this.t("keys")));
      this.ui.open("dim-bg", p);
    };
    show();
  }
  resume() {
    this.ui.close();
    this.mode = this.hiding ? "HIDE" : "PLAY";
    this.clock.getDelta();
    this.lock();
  }
  private modal(title: string, body: string, buttons: [string, () => void][] = []) {
    this.mode = "MODAL";
    this.player.keys.clear();
    this.unlock();
    const p = el("div", "panel c2-doc c3-doc");
    const h = el("h2"), b = el("p", "c2-body");
    h.textContent = title;
    b.textContent = body;
    p.append(h, b);
    for (const [label, fn] of buttons.length ? buttons : [[this.t("close"), () => this.resume()] as [string, () => void]]) p.append(button(label, fn, "btn small"));
    this.ui.open("dim-bg", p);
    return p;
  }

  private investigation() {
    const d = this.data;
    this.mode = "MODAL";
    this.ui.open("dim-bg", journalView({
      source: { chapter: 3, data: d }, lang: this.lang, close: () => this.journal(),
      onFlag: (flag) => { d.flags[flag] = true; this.save(); },
    }));
  }

  // ------------------------------------------------------------ QA test session (see src/qa)
  private unregisterQa?: () => void;

  private async qaRun(s: Extract<Scenario, { chapter: 3 }>) {
    const data = s.data();
    this.sound.init();
    Store3.save(data);
    this.cine = null;
    await this.start(data, s.at, false);
    if (this.disposed) return;
    for (const who of ["an", "linh"] as const)
      if (this.companionAvailable(who)) this.applyCompanionCommand(who, "follow");
    const [kind, id] = (s.action ?? "").split(":");
    if (kind === "scene") {
      if (!this.cine) this.data.seen = this.data.seen.filter((x) => x !== id);
      this.play(id);
    } else if (kind === "use") this.use(id);
    if ((this.mode as string) === "PLAY") this.lock();
  }

  private qaHost(): QaHost {
    return {
      chapter: 3,
      inRoom: () => !!this.mp,
      language: () => this.settings.language,
      setLanguage: (l) => { this.settings.language = l; this.applySettings(); this.hudKey = ""; },
      data: () => this.mode === "MENU" ? Store3.load() : { ...this.data, pos: [this.player.pos.x, this.player.pos.z], yaw: this.player.yaw },
      info: () => [["mode", this.mode], ["zone", this.data.zone], ["pos", `${this.player.pos.x.toFixed(1)}, ${this.player.pos.z.toFixed(1)}`], ["hp", String(Math.round(this.hp))], ["premise", this.data.premise]],
      waypoints: () => [...new Map(WALKTHROUGH.map(([, zone, at]) => [zone, at]))].map(([zone, at]) => ({ id: zone, go: () => {
        if (this.mode === "MENU") return;
        this.ui.close();
        this.cine = null;
        void this.enter(zone, at);
      } })),
      say: (key) => { this.barkT = 0; this.bark(key); },
      tool: (name) => {
        if (this.mode === "MENU") return false;
        if (name === "skip") { if (!this.cine) return false; this.cine.skip(); return true; }
        if (name === "heal") this.hp = MAX_HP;
        else if (name === "hurt" || name === "critical") { this.hp = MAX_HP * (name === "hurt" ? 0.5 : 0.15); this.hurtT = 0; this.player.shake = 1; }
        else if (name === "die") { this.ui.close(); this.die(); }
        else if (name === "torch") this.toggleLight();
        else if (name === "reset") this.retry();
        else return false;
        return true;
      },
      fx: (name, on) => {
        if (name === "overlay") this.container.classList.toggle("qa-no-overlay", !on);
        else if (name === "bloom") this.bloom.enabled = on;
        else (this.scene.fog as THREE.FogExp2).density = on ? this.zone?.look.density ?? 0.02 : 0;
      },
    };
  }

  readonly tension = new Tension();
  journal() {
    const d = this.data, ob = currentObjective(d);
    const p = el("div", "panel c2-doc c3-doc");
    this.mode = "MODAL";
    this.player.keys.clear();
    this.unlock();
    p.append(el("h2", "", this.t("journal")));
    if (ob) {
      p.append(el("h4", "", this.tr(ACTS[ob.act - 1].title)), el("p", "", this.tr(ob.text)));
      const hint = el("p", "c3-hint");
      hint.textContent = ob.hints.slice(0, this.hintLevel).map((h) => this.tr(h)).join(" ");
      p.append(hint);
      if (this.hintLevel < ob.hints.length) p.append(button(this.t("hint"), () => { this.hintLevel++; this.journal(); }, "btn small"));
    }
    const items: Record<string, L> = { fuse: ["Cầu chì", "Fuse"], fuel: ["Can xăng", "Fuel"], water_card: ["Thẻ trạm nước", "Water card"], handle_a: ["Cần cầu dao A", "Handle A"], handle_b: ["Cần cầu dao B", "Handle B"], archive_card: ["Thẻ kho lưu trữ", "Archive card"] };
    if (d.inv.length) p.append(el("h4", "", this.t("items")), el("p", "", d.inv.map((i) => this.tr(items[i] ?? [i, i])).join(" · ")));
    if (d.docs.length) {
      p.append(el("h4", "", this.t("docs")));
      const list = el("div", "c3-doclist");
      for (const id of d.docs) if (DOCS[id]) list.append(button(this.tr(DOCS[id][0]), () => this.modal(this.tr(DOCS[id][0]), this.tr(DOCS[id][1]), [[this.t("back"), () => this.journal()], [this.t("close"), () => this.resume()]]), "btn small"));
      p.append(list);
    }
    p.append(button(this.lang === "vi" ? "Sổ tay điều tra" : "Investigation journal", () => this.investigation(), "btn small"));
    p.append(button(this.t("close"), () => this.resume(), "btn small"));
    this.ui.open("dim-bg", p);
  }

  // ------------------------------------------------------------ flow
  async start(data: Ch3Data, at?: string, lock = true) {
    this.sound.init();
    this.ui.close();
    this.data = sanitize(data) ?? newData();
    this.director.reset();
    this.tension.reset();
    this.hp = MAX_HP;
    this.hintLevel = 0;
    this.act = 0;
    this.sceneQueue = [];
    this.sent.clear();
    // closed during the last cutscene: the blast door is already behind them
    if (this.data.zone === "escape" && this.data.flags.escaped) {
      this.data.zone = "mansion";
      this.data.pos = [1.4, -1];
      this.data.yaw = Math.PI / 2;
      this.data.seen = this.data.seen.filter((s) => s !== "home_arrive");
    }
    const fresh = !this.data.seen.length;
    if (fresh && !this.mp) {
      // A new solo playthrough must not inherit companion orders from a previous run.
      this.companionCommands = { an: "hidden", linh: "hidden" };
      this.companionZone = null;
      this.an.setCommand("hidden");
      this.linh.setCommand("hidden");
    }
    await this.enter(this.data.zone, at ?? (fresh ? "start" : [this.data.pos[0], this.data.pos[1], this.data.yaw]));
    if (lock) this.lock();
  }

  private async badRoom() {
    this.sound.init();
    this.ui.close();
    this.data = newData();
    this.data.zone = "room";
    await this.enter("room", "start");
  }

  private async loadZone(id: Zone3) {
    const t0 = performance.now();
    const z = await this.zones.load(isOutdoor(id) ? "town" : id);
    if (!z || this.disposed) return null;
    this.zone = z;
    this.clearEnemies();
    this.director.reset();
    this.rebuildNav(true);
    this.sound.zone(BED[id]);
    const L = z.look;
    (this.scene.background as THREE.Color).set(L.sky);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.set(L.fog);
    fog.density = L.density;
    this.hemi.color.set(L.hemiSky);
    this.hemi.groundColor.set(L.hemiGround);
    this.hemi.intensity = L.hemi;
    this.sun.color.set(L.sunColor);
    this.sun.intensity = L.sun;
    this.scene.environment = z.hollow ? (this.nightEnv ??= nightEnvironment(this.renderer)).texture : this.roomEnv;
    this.scene.environmentIntensity = z.hollow ? 0.55 : L.outdoor && L.sun > 1 ? 0.45 : 0.25;
    this.lampT = 0;
    this.stats.loadMs = performance.now() - t0;
    return z;
  }

  async enter(id: Zone3, at: string | [number, number, number]) {
    if (this.travelling) return;
    this.travelling = true;
    this.mode = "LOADING";
    this.hiding = null;
    this.ui.fade(1);
    const worldId = isOutdoor(id) ? "town" : id;
    if (this.zone?.id !== worldId) await this.loadZone(id);
    this.travelling = false;
    const z = this.zone;
    if (!z || this.disposed || z.id !== worldId) return;
    const d = this.data;
    const from = d.zone;
    d.zone = id;
    const district = z.hollow && isOutdoor(id) ? z.hollow.districts[id] : null;
    if (district) z.routes = district.routes;
    const spawns = district?.spawns ?? z.spawns;
    // saves made before the world was joined hold per-area coordinates: use that district's entrance
    const stale = !!district && typeof at !== "string" && !d.w;
    const key = at === "start" && district && d.premise === "true" ? "drain" : at;
    const [x, zz, yaw] = typeof key === "string" ? spawns[key] ?? Object.values(spawns)[0] : stale ? Object.values(spawns)[0] : key;
    d.w = true;
    if (district) this.torchOn = true;
    this.player.pos.set(x, 0, zz);
    this.player.yaw = yaw;
    this.player.pitch = 0;
    this.player.keys.clear();
    this.me.root.visible = false;
    this.placeCompanions();
    z.tick.forEach((fn) => fn(5, this.time, d.flags));
    this.ui.fade(0);
    this.ui.showHud(true);
    this.mode = "PLAY";
    this.companionToggle.classList.toggle("hidden", id === "mansion" || id === "room" || this.data.flags.escaped);
    this.companionPanel.classList.add("hidden");
    this.companionPanelOpen = false;
    this.companionToggle.setAttribute("aria-expanded", "false");
    this.refreshCompanionPanel();
    this.hudKey = "";
    this.save(from !== id);
    this.toast(this.tr(ZONE_NAMES3[id]));
    if (id === "town" && !d.seen.length) this.play("opening_" + d.premise);
    else if (id === "laba") this.play("enter_laba");
    else if (id === "flooded") this.play("enter_flooded");
    else if (id === "mansion") this.play("home_arrive");
    else if (id === "room") this.play("bad_room");
    if (id === "school") this.after(() => this.ui.toast(this.t("crouch")), 2500);
  }

  private after(fn: () => void, ms: number) {
    const zone = this.zone;
    setTimeout(() => { if (!this.disposed && this.zone === zone) fn(); }, ms);
  }

  private placeCompanions() {
    const d = this.data, lead = this.localTarget();
    const world = this.world([lead]);
    const changedZone = this.companionZone !== null && this.companionZone !== d.zone;
    if (changedZone) {
      // A companion told to wait stays in the previous area; do not silently teleport them.
      for (const who of ["an", "linh"] as const) {
        if (this.companionCommands[who] === "wait") {
          this.companionCommands[who] = "hidden";
          if (this.mp?.isEntityOwner) this.mpSend("ch3:companion", { who, command: "hidden" });
        }
      }
    }
    this.companionZone = d.zone;
    const inField = d.zone !== "mansion" && d.zone !== "room" && !d.flags.escaped;
    const available: Record<"an" | "linh", boolean> = {
      an: inField,
      linh: inField && !!d.flags.linh_freed,
    };
    for (const c of [this.an, this.linh]) {
      c.actor.releaseAll();
      c.holding = false;
      c.actor.idle = c.who === "linh" ? "f_idle_neutral_01" : "m_idle_neutral_01";
      const command = this.companionCommands[c.who];
      const showInHouse = d.zone === "mansion" && c.who === "linh";
      const wasVisible = c.actor.root.visible;
      // Reposition while hidden, then reveal; this avoids a one-frame pop at a stale location.
      if (!showInHouse && available[c.who] && command !== "hidden" && (changedZone || !wasVisible)) c.rejoin(lead, world, true);
      c.actor.root.visible = showInHouse || (available[c.who] && command !== "hidden");
      if (!showInHouse) c.setCommand(command);
    }
    if (d.zone === "mansion") {
      this.linh.actor.root.visible = true;
      this.linh.state = "idle";
      this.linh.actor.place(10.6, -3.2, Math.PI);
      this.scheduleT = 25;
      this.spot = 0;
    }
    this.companionToggle.classList.toggle("hidden", d.zone === "mansion" || d.zone === "room" || !inField);
    this.refreshCompanionPanel();
  }

  private companionAvailable(who: "an" | "linh") {
    if (this.data.zone === "mansion" || this.data.zone === "room" || this.data.flags.escaped) return false;
    return who === "an" || !!this.data.flags.linh_freed;
  }

  private buildCompanionPanel() {
    const heading = el("div", "c3-companion-heading");
    const title = el("strong", "", this.t("companionTitle"));
    const close = button("×", () => this.closeCompanionPanel(), "c3-companion-close");
    close.type = "button";
    close.setAttribute("aria-label", this.t("close"));
    heading.append(title, close);
    const help = el("p", "c3-companion-help", this.t("companionHelp"));
    this.companionPanel.replaceChildren(heading, help);
    for (const who of ["an", "linh"] as const) {
      const row = el("div", "c3-companion-row");
      row.dataset.who = who;
      const name = el("strong", "c3-companion-name", this.t(who === "an" ? "anLabel" : "linhLabel"));
      const actions = el("div", "c3-companion-actions");
      const commands: [CompanionCommand, keyof typeof UI_TEXT][] = [
        ["follow", "follow"], ["wait", "wait"], ["hidden", "hiddenCompanion"],
      ];
      for (const [command, label] of commands) {
        const b = button(this.t(label), () => this.orderCompanion(who, command), "c3-command");
        b.type = "button";
        b.dataset.command = command;
        b.dataset.who = who;
        actions.append(b);
      }
      const status = el("small", "c3-companion-status");
      status.dataset.status = who;
      row.append(name, actions, status);
      this.companionPanel.append(row);
    }
    this.refreshCompanionPanel();
  }

  private refreshCompanionPanel() {
    for (const who of ["an", "linh"] as const) {
      const available = this.companionAvailable(who);
      const row = this.companionPanel.querySelector<HTMLElement>(`.c3-companion-row[data-who="${who}"]`);
      if (!row) continue;
      row.classList.toggle("unavailable", !available);
      const status = row.querySelector<HTMLElement>(".c3-companion-status");
      if (status) status.textContent = available
        ? this.tr(this.companionCommands[who] === "follow" ? ["Đang đi theo", "Following"] : this.companionCommands[who] === "wait" ? ["Đang đứng chờ", "Waiting here"] : ["Đang ẩn", "Hidden"])
        : this.t("notRescued");
      for (const b of row.querySelectorAll<HTMLButtonElement>("button[data-command]")) {
        const active = available && b.dataset.command === this.companionCommands[who];
        b.disabled = !available;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      }
    }
  }

  private toggleCompanionPanel() {
    if (this.mode !== "PLAY" && this.mode !== "HIDE") return;
    if (this.data.zone === "mansion" || this.data.zone === "room" || this.data.flags.escaped) return;
    if (this.companionPanelOpen) return this.closeCompanionPanel();
    this.companionPanelOpen = true;
    this.companionPanel.classList.remove("hidden");
    this.companionToggle.setAttribute("aria-expanded", "true");
    this.player.keys.clear();
    this.refreshCompanionPanel();
    this.unlock();
  }

  private closeCompanionPanel() {
    this.companionPanelOpen = false;
    this.companionPanel.classList.add("hidden");
    this.companionToggle.setAttribute("aria-expanded", "false");
    if (this.mode === "PLAY" || this.mode === "HIDE") this.lock();
  }

  private orderCompanion(who: "an" | "linh", command: CompanionCommand) {
    if (!this.companionAvailable(who)) return;
    if (this.mp) {
      this.mpSend("ch3:companion", { who, command });
    } else {
      this.applyCompanionCommand(who, command);
    }
    this.refreshCompanionPanel();
    this.ui.toast(this.t("commandSent"));
  }

  private applyCompanionCommand(who: "an" | "linh", command: CompanionCommand, rejoin = true) {
    const companion = who === "an" ? this.an : this.linh;
    this.companionCommands[who] = command;
    if (command !== "hidden" && rejoin && !companion.actor.root.visible) {
      const lead = this.localTarget();
      companion.rejoin(lead, this.world([lead]), true);
    }
    companion.setCommand(command);
    this.refreshCompanionPanel();
  }

  save(notify = false) {
    const d = this.data;
    d.pos = [this.player.pos.x, this.player.pos.z];
    d.yaw = this.player.yaw;
    // co-op progress never overwrites the solo save
    if (this.mp || d.zone === "room") return;
    if (Store3.save(d) && notify) this.ui.toast(this.t("saved"));
  }
  private retry() {
    this.ui.close();
    const saved = this.mp ? null : Store3.load();
    this.hp = MAX_HP;
    this.director.reset();
    for (const e of this.enemies.values()) e.despawn();
    if (saved) { this.zone = null; void this.start(saved); }
    else {
      if (this.mp) this.coop.respawn();
      const spawn = Object.values(this.zone!.spawns)[0];
      this.mode = "PLAY";
      this.player.pos.set(spawn[0], 0, spawn[1]);
      this.player.yaw = spawn[2];
      this.placeCompanions();
    }
  }
  private die() {
    if (this.mode === "DEAD") return;
    this.mode = "DEAD";
    this.data.deaths++;
    this.unlock();
    const p = el("div", "panel menu");
    p.append(el("h2", "", this.t("dead")), button(this.t("retry"), () => this.retry()), button(this.t("menu"), () => void this.showMenu()));
    this.ui.open("dim-bg", p);
  }

  private toast(msg: string) {
    this.ui.toast(msg);
  }
  private say(line: L, sec = 4) {
    if (this.settings.subtitles) this.ui.subtitle(this.tr(line), sec);
  }
  bark(id: string) {
    const b = BARKS[id];
    if (!b || this.barkT > 0 || this.mode !== "PLAY" && this.mode !== "HIDE") return;
    const [who, vi, en] = b;
    const text = this.tr([vi, en]);
    const duration = Math.min(6.2, Math.max(3.8, text.trim().length / 15));
    this.barkT = Math.max(3.2, duration - 0.25);
    this.say([`${NAMES[who][0]}: ${vi}`, `${NAMES[who][1]}: ${en}`], duration);
    const actor = who === "an" ? this.an.actor : who === "linh" ? this.linh.actor : null;
    actor?.face.speak(text);
  }
  private card(text: string) {
    this.cardEl.textContent = text;
    this.cardEl.classList.toggle("hidden", !text);
  }

  // ------------------------------------------------------------ cinematics
  private freeDirection(from: THREE.Vector3, length: number, prefer: number) {
    for (const off of [0, 0.7, -0.7, 1.5, -1.5, 2.3, -2.3, Math.PI]) {
      const a = prefer + off, dir = V(Math.sin(a), 0, Math.cos(a));
      const clear = [0.4, 0.8, 1.2].every((k) => {
        const n = this.nav.cellOf(from.x + dir.x * length * k, from.z + dir.z * length * k);
        return n >= 0 && this.sees(V(from.x, 0.9, from.z), V(from.x + dir.x * length * k, 0.9, from.z + dir.z * length * k));
      });
      if (clear) return dir;
    }
    return V(Math.sin(prefer), 0, Math.cos(prefer));
  }

  private marks(id: string, gap: number): Partial<Record<CastKey, Mark>> {
    if (id === "opening_true") return { me: { x: -11.4, z: 71.6, face: [-10.6, 70.4] }, an: { x: -10.5, z: 70.4, face: [-11.4, 71.6] } };
    if (id === "opening_simp") return { me: { x: -0.65, z: 56, face: [-0.65, 0] }, an: { x: 0.65, z: 55.8, face: [0.65, 0] } };
    if (id === "opening_normal") return { me: { x: 0.4, z: 54.2, face: [-1.6, 52.6] }, an: { x: -1.6, z: 52.6, face: [0.4, 54.2] } };
    if (id === "reunion") return { me: { x: 1.0, z: -7.9 }, an: { x: -0.4, z: -8.7 }, linh: { x: 0.1, z: -11.3 } };
    if (id === "sacrifice") return { me: { x: -0.8, z: -56.6 }, an: { x: 1.8, z: -58.6, face: [-0.5, -57] }, linh: { x: 0.2, z: -57.9, face: [1.8, -58.6] } };
    if (id === "finale") return { me: { x: 3.6, z: 7.2, face: [4.2, 20] }, linh: { x: 4.7, z: 7.2, face: [4.1, 20] } };
    if (id === "memorial") return { me: { x: -6.2, z: -2.2, face: [-5.4, -3] }, linh: { x: -6.2, z: -3.3, face: [-5.4, -3] } };
    const p = this.player.pos;
    const look = Math.atan2(-Math.sin(this.player.yaw), -Math.cos(this.player.yaw));
    const f = this.freeDirection(p, gap + 0.3, look), r = V(f.z, 0, -f.x);
    const me: Mark = { x: p.x, z: p.z };
    const an: Mark = { x: p.x + f.x * gap, z: p.z + f.z * gap };
    const withAn = SCENES[id].cast.includes("an");
    const linh: Mark = withAn ? { x: p.x + f.x * gap * 0.75 + r.x * 0.95, z: p.z + f.z * gap * 0.75 + r.z * 0.95 } : { x: p.x + f.x * gap, z: p.z + f.z * gap };
    return { me, an, linh };
  }

  /** the one photograph of An and Linh as children */
  private photoProp(a: Actor | null) {
    if (this.photoMesh) { this.scene.remove(this.photoMesh); this.photoMesh.geometry.dispose(); const m = this.photoMesh.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); this.photoMesh = null; }
    if (!a) return null;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 192;
    const g = c.getContext("2d")!;
    g.fillStyle = "#d9cfb8"; g.fillRect(0, 0, 256, 192);
    const sky = g.createLinearGradient(0, 12, 0, 160);
    sky.addColorStop(0, "#a98f6a"); sky.addColorStop(1, "#5d4b36");
    g.fillStyle = sky; g.fillRect(12, 12, 232, 148);
    for (const [x, h, hair] of [[96, 1, "#1d140e"], [158, 0.78, "#2a1a10"]] as [number, number, string][]) {
      g.fillStyle = "#3b2b20"; g.beginPath(); g.ellipse(x, 160, 34 * h, 62 * h, 0, Math.PI, 0); g.fill();
      g.fillStyle = "#8a5f42"; g.beginPath(); g.arc(x, 160 - 78 * h, 22 * h, 0, 7); g.fill();
      g.fillStyle = "#24160e"; for (const e of [-7, 7]) { g.beginPath(); g.arc(x + e * h, 160 - 79 * h, 2.4 * h, 0, 7); g.fill(); }
      g.strokeStyle = "#4a2a20"; g.lineWidth = 2; g.beginPath(); g.arc(x, 160 - 74 * h, 9 * h, 0.3, 2.8); g.stroke();
      g.fillStyle = hair; g.beginPath(); g.arc(x, 156 - 84 * h, 23 * h, Math.PI * 0.9, Math.PI * 2.1); g.fill();
    }
    g.strokeStyle = "rgba(255,250,230,.35)"; g.beginPath(); g.moveTo(40, 12); g.lineTo(70, 70); g.lineTo(60, 160); g.stroke();
    g.fillStyle = "#4a3a28"; g.font = "italic 17px serif"; g.fillText("An & Linh — mùa hè", 62, 181);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.135), new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.18, side: THREE.DoubleSide }));
    const f = a.forward();
    mesh.position.copy(a.head()).addScaledVector(f, 0.34).add(new THREE.Vector3(0, -0.26, 0));
    mesh.lookAt(a.head().addScaledVector(f, -0.2));
    mesh.rotateY(Math.PI);
    mesh.lookAt(mesh.position.clone().add(f.multiplyScalar(0.5)).add(new THREE.Vector3(0.25, 0.2, 0)));
    this.scene.add(mesh);
    return (this.photoMesh = mesh);
  }

  play(id: string) {
    const scene = SCENES[id];
    if (!scene) return;
    const repeatable = this.data.zone === "mansion" && id !== "home_arrive";
    if (this.data.seen.includes(id) && !repeatable) return;
    if (this.cine || this.mode === "MODAL") { if (!this.sceneQueue.includes(id)) this.sceneQueue.push(id); return; }
    if (!this.data.seen.includes(id)) this.data.seen.push(id);
    this.mode = "CINE";
    this.companionPanelOpen = false;
    this.companionPanel.classList.add("hidden");
    this.companionToggle.setAttribute("aria-expanded", "false");
    this.unlock();
    this.player.keys.clear();
    this.ui.clearText();
    this.ui.setPrompt("", "");
    this.hiding = null;
    if (this.mp) this.mp.cinematic = true;
    for (const e of this.enemies.values()) if (!(id === "warden_wakes" && e.kind === "warden")) e.body.visible = false;
    if (id === "warden_wakes") {
      const w = this.enemy("warden");
      w.spawn([0, -9], this.zone!.routes[0]);
      w.body.root.rotation.y = 0;
    }
    const actors = { me: this.me, an: this.an.actor, linh: this.linh.actor };
    for (const k of ["me", "an", "linh"] as const) actors[k].root.visible = scene.cast.includes(k);
    const sitting = id === "eat";
    if (sitting) { this.me.idle = "f_sit_table_idle_neutral_01"; this.linh.actor.idle = "f_sit_chair_breathe_01"; }
    this.an.state = this.linh.state = "scripted";
    this.cine = new Cinema(scene, actors, {
      camera: this.camera,
      cols: () => this.zone?.colliders ?? [],
      clear: (a, b) => this.sees(a, b),
      lang: () => this.lang,
      card: (t) => this.card(t),
      subtitle: (who, text, sec) => { if (this.settings.subtitles || who === "none") this.ui.subtitle(`${NAMES[who][this.lang === "vi" ? 0 : 1]}: ${text}`, sec); },
      light: (at, from) => {
        const toward = from.clone().sub(at).setY(0).normalize();
        this.key.position.copy(at).addScaledVector(toward, 0.9).add(V(toward.z * 0.6, 0.35, -toward.x * 0.6));
        this.rim.position.copy(at).addScaledVector(toward, -0.8).add(V(0, 0.45, 0));
        this.key.intensity = this.zone?.hollow ? 3 : 1.5;
        this.rim.intensity = this.zone?.hollow ? 3 : 2.2;
      },
      focus: (who) => (who === "lam" && this.enemies.get("warden")?.active ? this.enemies.get("warden")!.body.actor.head() : null),
      landmark: () => (this.zone?.hollow ? new THREE.Vector3(-19, 8, -11) : null),
      photo: (a) => this.photoProp(a),
    }, () => this.sceneDone(id));
    this.cine.stage(sitting ? { me: { x: 3.7, z: -1, face: [5.6, -1] }, linh: { x: 5.5, z: -1, face: [3.6, -1] } } : this.marks(id, scene.gap ?? 1.7));
    for (const k of scene.cast) {
      actors[k].pose.kneel = scene.start?.[k] === "kneel" ? 1 : 0;
      actors[k].pose.lean = scene.start?.[k] === "kneel" ? 0.3 : 0;
      actors[k].snapPose();
    }
    this.sound.audio.cloth();
  }

  private sceneDone(id: string) {
    this.cine = null;
    this.ui.clearText();
    this.key.intensity = this.rim.intensity = 0;
    if (this.mp) this.mp.cinematic = false;
    this.me.root.visible = false;
    this.me.idle = "f_idle_neutral_01";
    this.linh.actor.idle = "f_idle_neutral_01";
    this.mode = "PLAY";
    if (id === "sacrifice") return void this.enter("mansion", "start");
    const d = this.data;
    if (id === "reunion") {
      // Linh remains at the safe reunion point until the player explicitly calls her.
      // Persist the scripted order through the room so late joiners receive the same state.
      if (this.mp?.isEntityOwner) this.mpSend("ch3:companion", { who: "linh", command: "wait" });
      this.applyCompanionCommand("linh", "wait", false);
      this.save(true);
    }
    for (const who of ["an", "linh"] as const) {
      const c = who === "an" ? this.an : this.linh;
      const available = this.companionAvailable(who);
      const showInHouse = d.zone === "mansion" && who === "linh";
      c.actor.root.visible = showInHouse || (available && this.companionCommands[who] !== "hidden");
      if (!showInHouse) c.setCommand(this.companionCommands[who]);
    }
    this.refreshCompanionPanel();
    for (const e of this.enemies.values()) if (e.active) e.body.visible = true;
    if (id === "warden_wakes") { const w = this.enemy("warden"); w.pos.set(0, 0, -11); }
    if (id === "finale" && !d.flags.ended) this.ending();
    const next = this.sceneQueue.shift();
    if (next) this.play(next);
    else this.save();
  }

  private ending() {
    this.data.flags.ended = true;
    if (!this.mp) { this.save(); Store3.complete(); }
    this.mode = "END";
    this.unlock();
    const mins = Math.round(this.data.elapsed / 60);
    const p = el("div", "panel menu c3-end");
    const h = el("h1");
    h.textContent = this.t("theEnd");
    p.append(h, el("p", "dim", this.lang === "vi" ? `Thời gian chơi: ${mins} phút · Tài liệu: ${this.data.docs.length}` : `Play time: ${mins} min · Documents: ${this.data.docs.length}`),
      button(this.t("walk"), () => this.resume()), button(this.t("menu"), () => void this.showMenu()));
    this.ui.open("c3-endbg", p);
  }

  // ------------------------------------------------------------ interaction
  private localTarget(): Target {
    const p = this.player;
    return { id: this.mp?.sessionId || "local", pos: p.pos, yaw: p.yaw, speed: p.speed, crouch: p.crouching, light: this.torchOn, hidden: !!this.hiding, downed: this.coop.isDown };
  }
  private targets(): Target[] {
    const list = [this.localTarget()];
    for (const { id, player: p } of this.mp?.teamPlayers ?? []) {
      if (id === this.mp!.sessionId || placeOf(p.zone as Zone3) !== placeOf(this.data.zone) || !p.connected) continue;
      list.push({ id, pos: V(p.x, 0, p.z), yaw: p.yaw, speed: p.running ? 3.6 : 1.2, crouch: p.crouch, light: p.flashlight, hidden: p.hidden, downed: p.cond !== "up" });
    }
    return list;
  }
  private sees(a: THREE.Vector3, b: THREE.Vector3) {
    return lineOfSight(a, b, this.zone?.colliders ?? []);
  }

  private findFocus(): Act3 | "hide" | null {
    const z = this.zone;
    if (!z) return null;
    const p = this.player.pos;
    const fx = -Math.sin(this.player.yaw), fz = -Math.cos(this.player.yaw);
    let best: Act3 | "hide" | null = null, score = 1e9;
    for (const a of z.acts) {
      const use = USES[a.id];
      if (!use || spent(this.data, a.id)) continue;
      const dx = a.pos.x - p.x, dz = a.pos.z - p.z, d = Math.hypot(dx, dz);
      if (d > a.radius) continue;
      const dot = d < 0.4 ? 1 : (dx * fx + dz * fz) / d;
      if (dot < 0.35) continue;
      if (d - dot < score) { score = d - dot; best = a; }
    }
    if (!best && z.hides.some((h) => h.pos.distanceTo(p) < 1.9 || h.exit.distanceTo(p) < 0.8)) best = "hide";
    return best;
  }

  interact() {
    if (this.mode === "HIDE" && this.hiding) {
      this.player.pos.copy(this.hiding.exit);
      this.hiding = null;
      this.mode = "PLAY";
      return;
    }
    if (this.mode !== "PLAY" || this.coop.isDown) return;
    const f = this.findFocus();
    if (f === "hide") {
      const h = this.zone!.hides.slice().sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos))[0];
      this.hiding = { exit: h.exit.clone() };
      this.player.pos.copy(h.pos);
      this.player.yaw = h.yaw;
      this.player.pitch = 0;
      this.player.keys.clear();
      this.mode = "HIDE";
      this.sound.audio.cloth();
    } else if (f) this.use(f.id);
  }

  use(id: string) {
    const r = check(this.data, id);
    if (!r.ok) {
      if (r.say) this.say(r.say);
      this.sound.audio.denied();
      return;
    }
    if (id.startsWith("x_lever") && this.player.pos.z > (id.endsWith("1") ? -12 : -42)) return this.say(UI_TEXT.through as L);
    const puzzle = r.use.puzzle;
    if (puzzle && !r.use.sets?.every((f) => this.data.flags[f])) return this.puzzle(id, puzzle.kind);
    this.complete(id);
  }

  private complete(id: string) {
    const use = USES[id];
    const before = currentAct(this.data);
    const fresh = apply(this.data, id);
    const a = this.sound.audio;
    const sfx = { pickup: () => a.pickup(), power: () => a.power(), metal: () => a.metal(this.player.pos, 0.7), click: () => a.click(), tape: () => a.tape(), splash: () => a.splash(this.player.pos), alarm: () => a.alarm() };
    if (use.sfx) sfx[use.sfx]();
    if (use.noise) this.noise(this.player.pos.clone(), use.noise);
    if (use.say) this.say(use.say);
    if (fresh.length) {
      this.hintLevel = 0;
      this.hintT = 0;
      this.pushShared(fresh);
    }
    if (id.startsWith("x_lever")) for (const c of [this.an, this.linh]) if (c.actor.root.visible) c.rejoin(this.localTarget(), this.world([this.localTarget()]), true);
    if (use.to) return this.travel(use.to.zone, use.to.at);
    if (use.doc && DOCS[use.doc]) {
      this.modal(this.tr(DOCS[use.doc][0]), this.tr(DOCS[use.doc][1]), [[this.t("close"), () => {
        this.resume();
        // a queued scene must not swallow the one this document triggers: play() queues the second
        const next = this.sceneQueue.shift();
        if (next) this.play(next);
        if (use.scene) this.play(use.scene);
      }]]);
    } else if (use.scene) this.play(use.scene);
    if (fresh.length) {
      this.save(currentAct(this.data) !== before);
      this.hudKey = "";
    }
  }

  private travel(zone: Zone3, at: string) {
    this.sound.audio.doorCreak(this.player.pos);
    this.mpSend("ch3:travel", { zone, at });
    void this.enter(zone, at);
  }

  private puzzle(id: string, kind: "code" | "sequence" | "choice") {
    const wrong = () => {
      this.sound.audio.denied();
      this.noise(this.player.pos.clone(), 18);
      this.toast(this.t("wrong"));
    };
    const solve = () => { this.resume(); this.sound.audio.confirm(); this.complete(id); };
    if (kind === "choice") {
      const p = this.modal(this.tr(USES[id].label), this.t("voice"), [[this.t("close"), () => this.resume()]]);
      for (const c of VOICE_CHOICES) p.insertBefore(button(this.tr(c.text), () => { if (c.right) solve(); else { wrong(); this.resume(); this.bark("fake_1"); } }, "btn c3-choice"), p.lastChild);
    } else if (kind === "code") {
      let entry = "";
      const p = this.modal(this.tr(USES[id].label), "_ _ _ _", [[this.t("close"), () => this.resume()]]);
      const out = p.querySelector(".c2-body")!;
      const grid = el("div", "c3-keypad");
      for (const n of "1234567890") grid.append(button(n, () => {
        entry += n;
        this.sound.audio.beep(600 + +n * 60);
        out.textContent = entry.padEnd(4, "_").split("").join(" ");
        if (entry.length < 4) return;
        if (entry === CODE_ANSWER) solve();
        else { wrong(); entry = ""; out.textContent = "_ _ _ _"; }
      }, "btn"));
      p.insertBefore(grid, p.lastChild);
    } else {
      const order: string[] = [];
      const p = this.modal(this.tr(USES[id].label), this.t("valves"), [[this.t("close"), () => this.resume()]]);
      const out = el("p", "c3-hint");
      const grid = el("div", "c3-keypad");
      for (const v of Object.keys(VALVE_LABELS)) grid.append(button(this.tr(VALVE_LABELS[v]), () => {
        order.push(v);
        this.sound.audio.metal(undefined, 0.3);
        out.textContent = order.map((x) => this.tr(VALVE_LABELS[x])).join(" → ");
        if (order[order.length - 1] !== VALVE_ORDER[order.length - 1]) { wrong(); order.length = 0; out.textContent = ""; }
        else if (order.length === VALVE_ORDER.length) solve();
      }, "btn"));
      p.insertBefore(out, p.lastChild);
      p.insertBefore(grid, p.lastChild);
    }
  }

  // ------------------------------------------------------------ creatures
  enemy(kind: Kind) {
    let e = this.enemies.get(kind);
    if (!e) {
      const body = new Creature(kind);
      body.addTo(this.scene);
      body.visible = false;
      const enemy = new Enemy(body);
      enemy.onSpot = () => {
        this.sound.audio.stinger();
        this.sound.audio.growl(enemy.pos.clone().setY(1.5), 1);
        if (kind === "warden") this.bark("lam_close");
      };
      enemy.onStrike = (target, damage) => this.strike(target, damage);
      body.onStep = () => {
        const d = enemy.pos.distanceTo(this.player.pos);
        if (d > 22) return;
        this.sound.audio.monsterStep(enemy.pos, enemy.hunting);
        if (kind === "warden" && d < 14) this.player.shake = Math.max(this.player.shake, (1 - d / 14) * 0.5);
      };
      this.enemies.set(kind, (e = enemy));
    }
    return e;
  }
  private clearEnemies() {
    for (const e of this.enemies.values()) e.body.dispose();
    this.enemies.clear();
  }
  private threats() {
    return [...this.enemies.values()].filter((e) => e.active);
  }
  noise(pos: THREE.Vector3, radius: number) {
    for (const e of this.enemies.values()) e.hear(pos, radius);
    if (this.mp && !this.mp.isEntityOwner) this.mpSend("ch3:noise", { x: pos.x, z: pos.z, radius });
  }
  private strike(target: string, damage: number) {
    if (this.mp && target !== this.mp.sessionId) return this.mpSend("ch3:strike", { target, damage });
    this.hurt(damage);
  }
  private hurt(damage: number) {
    if (cheats.god) return;
    if (this.mode !== "PLAY" && this.mode !== "HIDE" && this.mode !== "MODAL") return;
    // a short grace after each blow, so nothing can chain her down unfairly
    if (this.hurtT < 1.8) return;
    this.hurtT = 0;
    this.tension.scare();
    this.player.shake = 1;
    this.sound.audio.bang(this.player.pos, 0.6);
    if (this.mp) return this.coop.hurt(damage);
    this.hp -= damage;
    // once in a while he drags her clear instead of letting the next blow land
    if (this.hp > 0 && this.hp <= 30 && this.an.actor.root.visible) {
      for (const e of this.threats()) if (e.hunting) e.stagger(3);
      this.bark("an_pull");
    }
    if (this.hp <= 0) this.die();
  }

  private rebuildNav(force = false) {
    const z = this.zone!;
    const sig = z.colliders.reduce((n, c, i) => (c.off ? n + i + 1 : n), 0);
    if (!force && sig === this.navSig) return;
    this.navSig = sig;
    this.nav = new NavGrid(z.colliders.filter((c) => !c.off), ...z.bounds);
  }
  private world(players: Target[]): World {
    const z = this.zone!;
    return {
      nav: this.nav, cols: z.colliders, hides: z.hides, players,
      sees: (a, b) => this.sees(a, b),
      inWater: (p) => z.water.some((w) => p.x > w.minX && p.x < w.maxX && p.z > w.minZ && p.z < w.maxZ && w.mesh.position.y > 0.1),
      bark: (id) => this.bark(id),
    };
  }

  private simulate(dt: number) {
    const z = this.zone!, d = this.data;
    const t0 = performance.now();
    const players = this.targets();
    const world = this.world(players);
    const owner = !this.mp || this.mp.isEntityOwner;
    if (owner) {
      this.director.update(dt, z.id, d.flags, world, (k) => this.enemy(k), this.threats(), z.routes);
      const threats = this.threats();
      for (const e of threats) e.update(dt, world);
      if (this.an.actor.root.visible) this.an.update(dt, world, players[0], threats, this.linh.actor.root.visible ? this.linh : null);
      if (this.linh.actor.root.visible && d.zone !== "mansion") this.linh.update(dt, world, players[0], threats, this.an);
      this.shutters(dt);
    } else this.interpolate(dt);
    // the Imitator appears, speaks and is gone when approached
    const im = this.enemies.get("imitator");
    if (im?.active && owner) {
      const near = im.pos.distanceTo(this.player.pos);
      if (near < 20 && Math.random() < dt * 0.06) this.bark(Math.random() > 0.5 ? "fake_1" : "fake_2");
      if (near < 4.5 && !im.hunting) { im.despawn(); this.sound.audio.stinger(); }
    }
    const w = this.enemies.get("warden");
    if (w?.active && Math.random() < dt * 0.08) this.bark("lam_hunt");
    this.stats.aiMs = performance.now() - t0;
    for (const e of this.enemies.values()) if (e.active) e.body.update(dt);
    for (const c of [this.an, this.linh]) if (c.actor.root.visible) c.actor.update(dt);
    if (d.zone === "mansion") this.household(dt, world);
  }

  /** The Warden tears through a closed shutter after a while: it buys time, not safety. */
  private shutters(dt: number) {
    if (this.data.zone !== "escape") return;
    const w = this.enemies.get("warden");
    if (!w?.active) return;
    for (const [flag, z] of [["shutter_1", -12], ["shutter_2", -42]] as const) {
      if (!this.data.flags[flag] || this.data.flags[flag + "_broken"] || w.pos.z < z || w.pos.z > z + 3) continue;
      if ((this.shutterT += dt) > 1 && Math.random() < dt * 1.2) { this.sound.audio.bang(w.pos, 1); w.body.attack(); }
      // the last one holds long enough for what has to happen
      if (this.shutterT > 7 && flag === "shutter_1") {
        this.shutterT = 0;
        this.data.flags[flag + "_broken"] = true;
        this.pushShared([flag + "_broken"]);
        this.toast(this.t("broke"));
      }
    }
  }

  /** Linh keeps her own day in the new house. */
  private household(dt: number, world: World) {
    const c = this.linh;
    if (c.state === "scripted") return;
    const spots: [number, number, number, number, string][] = [
      [10.6, -3.3, 10.4, -4.5, "f_idle_neutral_01"], [-6, 12.6, -7, 10, "f_idle_breathe_01"], [-9, 1.6, -10, -4, "f_gestic_listen_sad_01"],
      [-2, -6.6, -1, -7, "f_idle_breathe_01"], [4.4, 7.2, 4.4, 20, "f_idle_neutral_01"], [6.4, -1.4, 4.6, -1, "f_drink_drinking"],
    ];
    const [x, z, lx, lz, idle] = spots[this.spot % spots.length];
    const to = V(x, 0, z);
    if (c.actor.root.position.distanceTo(to) > 0.5) {
      c.actor.idle = "f_idle_neutral_01";
      c.actor.speed = this.walker.step(c.actor.root.position, to, 0.85, dt, world);
      const v = to.clone().sub(c.actor.root.position);
      c.actor.turnTo(c.actor.root.position.x + v.x, c.actor.root.position.z + v.z, dt * 5);
      // a route that never arrives must not strand her
      if ((this.scheduleT -= dt) < -40) { c.actor.root.position.copy(to); this.scheduleT = 30; }
    } else {
      c.actor.speed = 0;
      c.actor.idle = idle;
      c.actor.turnTo(lx, lz, dt * 3);
      if ((this.scheduleT -= dt) <= 0) { this.scheduleT = 35 + Math.random() * 25; this.spot++; }
    }
    const near = c.actor.root.position.distanceTo(this.player.pos) < 3;
    c.actor.lookTarget = near ? () => this.player.pos.clone().setY(1.55) : null;
    c.actor.face.set(near ? "gentle" : "neutral", 0.7);
  }
  private walker = {
    path: [] as THREE.Vector3[], t: 0, game: this,
    step(pos: THREE.Vector3, to: THREE.Vector3, speed: number, dt: number, world: World) {
      if ((this.t -= dt) <= 0 || !this.path.length) { this.t = 1; this.path = world.nav.path(pos, to) ?? [to]; }
      while (this.path.length > 1 && this.path[0].distanceTo(pos) < 0.35) this.path.shift();
      const next = this.path[0], dx = next.x - pos.x, dz = next.z - pos.z, d = Math.hypot(dx, dz);
      if (d < 0.05) return 0;
      const s = Math.min(d, speed * dt);
      pos.x += (dx / d) * s;
      pos.z += (dz / d) * s;
      return speed;
    },
  };

  // ------------------------------------------------------------ co-op
  private coopMenu() {
    this.ui.multiplayer({
      back: () => void this.showMenu(),
      join: async (name, code) => {
        this.sound.init();
        const mp = new Multiplayer();
        // Chapter 3 rooms are separate from Chapter 1/2 rooms with the same code
        await mp.join(name, ("c3-" + code).slice(0, 24));
        if (this.disposed) return mp.leave();
        this.mp = mp;
        await this.attachCoop(mp);
      },
    });
  }
  private async attachCoop(mp: Multiplayer) {
    await mp.attach();
    this.scene.add(mp.group);
    mp.onWorldState = mp.onEntityState = () => {};
    mp.onEntityOwner = () => {};
    mp.onEntityEvent = () => {};
    mp.onEntityNoise = () => {};
    mp.onEntitySpawningDisabled = () => {};
    mp.onChapterAdvance = () => {};
    mp.onLost = () => { this.toast(this.t("disconnected")); this.leaveCoop(); };
    mp.onConnectionStatus = (s) => this.toast(s === "reconnecting" ? "Connection interrupted — reconnecting…" : "Connection restored.");
    mp.onChatHistory = (m) => this.ui.showChatHistory(m);
    mp.onChatMessage = (m) => this.ui.appendChatMessage(m);
    mp.onCh3 = (type, payload) => this.onNet(type, payload);
    this.ui.onChatSend = (text) => mp.sendChat(text);
    this.ui.onChatOpen = () => {
      this.companionPanelOpen = false;
      this.companionPanel.classList.add("hidden");
      this.companionToggle.setAttribute("aria-expanded", "false");
      this.player.keys.clear();
      this.unlock();
    };
    this.ui.onChatClose = () => { if (this.mode === "PLAY" || this.mode === "HIDE") this.lock(); };
    this.ui.setChatAvailable(true);
    this.ui.setVoice(mp.voice, (id) => mp.playerName(id));
    this.data = newData(premisesFor(Store.endings())[0] ?? "normal");
    this.sent.clear();
    // LOADING lets the room's answer decide which area we arrive in
    this.mode = "LOADING";
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 6000);
      mp.onCh3 = (type, payload) => {
        this.onNet(type, payload);
        if (type !== "ch3:state") return;
        clearTimeout(timer);
        mp.onCh3 = (t, p) => this.onNet(t, p);
        resolve();
      };
      mp.send("ch3:request", { premise: this.data.premise });
    });
    if (this.mp !== mp) return;
    this.ui.close();
    // late joiners arrive at the area's first entrance
    await this.enter(this.data.zone, "start");
  }
  private leaveCoop() {
    const mp = this.mp;
    if (!mp) return;
    this.mp = null;
    this.ui.setChatAvailable(false);
    this.ui.setVoice(null, () => "");
    mp.group.removeFromParent();
    mp.detach();
    mp.leave();
  }
  private mpSend(type: string, payload: unknown) {
    this.mp?.send(type, payload);
  }
  private pushShared(flags: string[]) {
    if (!this.mp) return;
    this.mpSend("ch3:patch", {
      flags: Object.fromEntries(flags.filter((f) => !personalFlag(f)).map((f) => [f, true])),
      inv: this.data.inv, evidence: this.data.docs, companions: this.companionCommands,
    });
  }
  private onNet(type: string, raw: unknown) {
    const m = raw as any;
    const d = this.data;
    if (type === "ch3:state") {
      if (m.premise && !d.seen.length) d.premise = m.premise;
      if (m.companions && typeof m.companions === "object") {
        for (const who of ["an", "linh"] as const) {
          const command = m.companions[who];
          if (command === "follow" || command === "wait" || command === "hidden") {
            const changed = this.companionCommands[who] !== command;
            this.companionCommands[who] = command;
            if (changed && this.mp?.isEntityOwner && this.zone && this.mode !== "LOADING" && this.companionAvailable(who)) this.applyCompanionCommand(who, command);
          }
        }
        this.refreshCompanionPanel();
      }
      const fresh = Object.keys(m.flags ?? {}).filter((f) => !d.flags[f]);
      for (const f of fresh) d.flags[f] = true;
      for (const i of m.inv ?? []) if (!d.inv.includes(i) && !(i === "fuse" && d.flags.power_town)) d.inv.push(i);
      for (const i of m.evidence ?? []) if (!d.docs.includes(i)) d.docs.push(i);
      if (m.zone && this.mode === "LOADING") d.zone = m.zone;
      if (!fresh.length || this.mode === "LOADING" || this.mode === "MENU") return;
      this.hudKey = "";
      // the same flag starts the same scene on every screen
      for (const use of Object.values(USES)) if (use.scene && use.sets?.some((f) => fresh.includes(f)) && !(use.to)) this.play(use.scene);
    } else if (type === "ch3:travel") {
      if (placeOf(m.zone) !== placeOf(d.zone)) void this.enter(m.zone, m.at);
    } else if (type === "ch3:world") {
      if (!this.mp?.isEntityOwner && placeOf(m.zone) === placeOf(d.zone)) this.netActors = m.a;
    } else if (type === "ch3:companion") {
      // Treat network payload fields as untrusted data and narrow them before
      // indexing the strongly typed companion command record.
      const who: unknown = m.who;
      const command: unknown = m.command;
      if (
        (who === "an" || who === "linh") &&
        (command === "follow" || command === "wait" || command === "hidden")
      ) {
        const companionWho: "an" | "linh" = who;
        const companionCommand: CompanionCommand = command;
        const changed = this.companionCommands[companionWho] !== companionCommand;
        this.companionCommands[companionWho] = companionCommand;
        if (changed && this.mp?.isEntityOwner && this.companionAvailable(companionWho)) {
          this.applyCompanionCommand(companionWho, companionCommand);
        }
        this.refreshCompanionPanel();
      }
    } else if (type === "ch3:noise") {
      if (this.mp?.isEntityOwner) for (const e of this.enemies.values()) e.hear(V(m.x, 0, m.z), m.radius);
    } else if (type === "ch3:strike") {
      if (m.target === this.mp?.sessionId) this.hurt(m.damage);
    }
  }
  private publish(dt: number) {
    if (!this.mp?.isEntityOwner || (this.netT += dt) < 0.12 || this.mode === "CINE") return;
    this.netT = 0;
    const row = (o: THREE.Object3D, speed: number, visible: boolean, mood = 0) => [o.position.x, o.position.y, o.position.z, o.rotation.y, speed, visible ? 1 : 0, mood].map((n) => Math.round(n * 100) / 100);
    const a: Record<string, number[]> = {
      an: row(this.an.actor.root, this.an.actor.speed, this.an.actor.root.visible),
      linh: row(this.linh.actor.root, this.linh.actor.speed, this.linh.actor.root.visible),
    };
    for (const e of this.enemies.values()) a[e.kind] = row(e.body.root, e.body.speed, e.active, e.body.mood);
    this.mpSend("ch3:world", { zone: this.data.zone, a });
  }
  private interpolate(dt: number) {
    const k = Math.min(1, dt * 10);
    for (const [id, [x, y, z, ry, speed, vis, mood]] of Object.entries(this.netActors)) {
      const isC = id === "an" || id === "linh";
      if (!isC && !vis && !this.enemies.has(id as Kind)) continue;
      const enemy = isC ? null : this.enemy(id as Kind);
      const actor = id === "an" ? this.an.actor : id === "linh" ? this.linh.actor : null;
      const o = actor?.root ?? enemy!.body.root;
      if (o.position.distanceTo(V(x, y, z)) > 4) o.position.set(x, y, z);
      else o.position.lerp(V(x, y, z), k);
      o.rotation.y += Math.atan2(Math.sin(ry - o.rotation.y), Math.cos(ry - o.rotation.y)) * k;
      if (actor) { actor.speed = speed; actor.root.visible = !!vis; }
      else {
        enemy!.body.speed = speed;
        enemy!.body.mood = mood;
        enemy!.body.visible = !!vis;
        enemy!.state = vis ? (mood ? "chase" : "patrol") : "dormant";
      }
    }
  }

  // ------------------------------------------------------------ loop
  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (this.manual) return;
    const mobile = this.settings.quality === "mobile";
    if (mobile && performance.now() - this.lastFrame < MOBILE.frameMs - 2) return;
    this.lastFrame = performance.now();
    const raw = this.clock.getDelta();
    this.stats.frameMs += (raw * 1000 - this.stats.frameMs) * 0.08;
    this.stats.fps = 1000 / Math.max(1, this.stats.frameMs);
    this.step(Math.min(0.05, raw));
    this.render();
  };
  private lastFrame = 0;
  /** tests drive the simulation with step() themselves */
  manual = false;

  step(dt: number) {
    const mode = this.mode, z = this.zone, d = this.data;
    this.ui.mobileControls.setVisible(this.settings.mobileControls.enabled && (mode === "PLAY" || mode === "HIDE"));
    this.ui.tick(dt);
    this.coop.update(dt);
    this.skipBtn.classList.toggle("hidden", mode !== "CINE");
    this.bars.classList.toggle("hidden", mode !== "CINE");
    this.hud.classList.toggle("hidden", mode !== "PLAY" && mode !== "HIDE");
    if (!z || mode === "LOADING") return;
    this.publish(dt);
    // a shared world cannot be paused
    const frozen = (mode === "PAUSE" || mode === "MODAL" || mode === "DEAD") && !this.mp;
    if (frozen) return;
    this.time += dt;
    if (cheats.stamina) this.player.stamina = 1;
    z.tick.forEach((fn) => fn(dt, this.time, d.flags));
    this.rebuildNav();
    this.barkT -= dt;
    this.toastT -= dt;

    if (mode === "MENU") {
      const a = Math.sin(this.time * 0.05) * 0.7;
      this.camera.position.set(Math.sin(a) * 16, 3.2 + Math.sin(this.time * 0.11) * 0.4, 9 + Math.cos(a) * 14);
      this.camera.lookAt(-6, 2, 0);
    } else if (this.cine) {
      this.cine.update(dt);
      for (const e of this.enemies.values()) if (e.active && e.body.visible) e.body.update(dt);
    } else {
      const playing = mode === "PLAY" || mode === "HIDE" || !!this.mp;
      if (playing) d.elapsed += dt;
      const water = z.water.some((w) => this.player.pos.x > w.minX && this.player.pos.x < w.maxX && this.player.pos.z > w.minZ && this.player.pos.z < w.maxZ && w.mesh.position.y > 0.1);
      if (mode === "PLAY") {
        const before = this.player.pos.clone();
        this.player.update(dt, z.colliders, true, water);
        const moved = before.distanceTo(this.player.pos) / Math.max(dt, 1e-4);
        if (moved > 2.6 || (water && moved > 0.4)) this.noise(this.player.pos.clone(), water ? 9 : 12);
      }
      this.player.applyCamera(this.camera, this.time, false);
      if (mode === "HIDE") this.camera.position.y = 1.05;
      this.camera.position.y += (this.player.eye + this.player.height - this.camera.position.y) * (mode === "HIDE" ? 0 : 1 - Math.min(1, this.settings.bob));
      this.player.shake = this.settings.shake > 0 ? Math.max(0, this.player.shake - dt * 1.8) : 0;
      if (playing) { this.simulate(dt); this.district(); }
      if (mode === "PLAY") {
        const near = this.threats().reduce((m, e) => Math.max(m, 1 - e.pos.distanceTo(this.player.pos) / 20), 0);
        const hit = this.tension.update(dt, {
          moving: this.player.speed > 0.2, running: this.player.running, litInDark: this.torchOn && !!z.hollow,
          danger: near, chased: this.threats().some((e) => e.hunting), quiet: d.zone === "mansion" || d.zone === "room",
        });
        if (hit) playCue(this.sound.audio, hit.cue, hit.variant, this.player.pos, new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion));
      }
      // health returns after a quiet spell
      if ((this.hurtT += dt) > 12 && this.hp < MAX_HP && !this.mp) this.hp = Math.min(MAX_HP, this.hp + dt * 6);
      if (mode === "PLAY") {
        this.updateHud(dt);
        if (!this.mp && (this.sceneQueue.length)) this.play(this.sceneQueue.shift()!);
      }
    }
    this.mp?.update(dt, this.camera, placeOf(d.zone) as any, () => ({
      x: this.player.pos.x, z: this.player.pos.z, y: this.player.height, yaw: this.player.yaw, pitch: this.player.pitch, zone: placeOf(d.zone) as any,
      crouch: this.player.crouching, running: this.player.running, flashlight: this.torchOn, action: "", downed: this.coop.isDown, hidden: !!this.hiding,
    }));
    this.lights(dt);
    this.outdoors(dt);
    this.sound.audio.listener(this.camera);
    this.sound.audio.update(dt, { zone: "surface", danger: this.threats().some((e) => e.hunting) ? 1 : 0, chase: d.zone === "escape" && !d.flags.escaped, hidden: mode === "HIDE", playing: mode === "PLAY", tired: 1 - this.player.stamina });
    const hurt = this.mp ? 0 : 1 - this.hp / MAX_HP;
    this.vignette.style.opacity = String(Math.min(0.9, hurt * 0.9 + (this.hurtT < 0.5 ? 0.5 - this.hurtT : 0)));
  }

  private updateHud(dt: number) {
    const d = this.data;
    this.focus = this.findFocus();
    const label = this.focus === "hide" ? this.t("hide") : this.focus ? this.tr(USES[this.focus.id].label) : "";
    this.ui.setPrompt(label ? (navigator.maxTouchPoints > 0 ? "USE" : "E") : "", label);
    const act = currentAct(d);
    if (act !== this.act && d.zone !== "room") {
      this.act = act;
      this.toast(this.tr(ACTS[act - 1].title));
    }
    const ob = currentObjective(d);
    const key = `${ob?.id}|${this.lang}|${d.zone}`;
    if (key !== this.hudKey) {
      this.hudKey = key;
      this.objEl.innerHTML = "";
      if (ob && d.zone !== "room") this.objEl.append(el("h4", "", this.tr(ACTS[ob.act - 1].title)), el("h3", "", this.tr(ZONE_NAMES3[d.zone])), el("p", "", this.tr(ob.text) + (ob.zone !== d.zone ? ` — ${this.tr(ZONE_NAMES3[ob.zone])}` : "")));
    }
    this.hpEl.style.setProperty("--hp", String(this.hp / MAX_HP));
    this.hpEl.classList.toggle("hidden", !!this.mp || this.hp >= MAX_HP);
    if ((this.hintT += dt) > 150 && OBJECTIVES.length) {
      this.hintT = 0;
      this.toast(this.t("hintAvail"));
    }
  }

  private lights(dt: number) {
    const z = this.zone!;
    const inPlay = this.mode !== "CINE" && this.mode !== "MENU";
    this.torch.intensity = inPlay && this.torchOn && !(z.look.sun > 1) ? (z.hollow ? 70 : 48) * this.settings.flashPower : 0;
    this.lantern.intensity = inPlay && !(z.look.sun > 1) ? 0.6 : 0;
    this.renderer.toneMappingExposure = z.look.exposure * this.settings.brightness;
    if ((this.lampT -= dt) <= 0) {
      this.lampT = 0.3;
      const at = this.camera.position;
      const near = z.lamps.slice().sort((a, b) => a.pos.distanceToSquared(at) - b.pos.distanceToSquared(at));
      this.pool.forEach((l, i) => {
        const s = near[i];
        l.userData.lamp = s;
        if (!s) { l.intensity = 0; return; }
        l.position.copy(s.pos);
        l.color.set(s.color);
        l.distance = s.range;
      });
    }
    for (const l of this.pool) {
      const s = l.userData.lamp as Zone["lamps"][number] | undefined;
      if (!s) continue;
      const powered = s.needs && !this.data.flags[s.needs] ? 0 : 1;
      const flick = s.flicker && Math.sin(this.time * 11 + s.pos.x) * Math.sin(this.time * 2.7 + s.pos.z) > 0.55 ? 0.25 : 1;
      l.intensity = s.power * flick * powered;
    }
  }

  /** walking between districts: no load, no fade, the world is already there */
  private district() {
    const d = this.data;
    if (!this.zone?.hollow || !isOutdoor(d.zone)) return;
    const next = districtAt(this.player.pos.x, this.player.pos.z);
    if (next === d.zone) return;
    d.zone = next;
    this.zone.routes = this.zone.hollow.districts[next].routes;
    if (!this.threats().some((e) => e.hunting)) { this.clearEnemies(); this.director.reset(); }
    this.sound.zone(BED[next]);
    this.hudKey = "";
    this.toast(this.tr(ZONE_NAMES3[next]));
    if (next === "school") this.ui.toast(this.t("crouch"));
    this.save();
  }

  /** plants bend, puddles ripple, mist and sky follow, the moon's shadow box stays on her */
  private outdoors(dt: number) {
    const h = this.zone?.hollow;
    if (!h) { this.sun.position.set(-18, 26, 22); this.sun.target.position.set(0, 0, 0); this.sun.target.updateMatrixWorld(); return; }
    const p = this.player.pos;
    this.sun.position.set(p.x + MOON_DIR.x * 40, MOON_DIR.y * 40, p.z + MOON_DIR.z * 40);
    this.sun.target.position.set(p.x, 0, p.z);
    this.sun.target.updateMatrixWorld();
    const pipe = this.an.actor.root.getObjectByName("killer_pipe");
    if (pipe) pipe.visible = this.mode !== "CINE";
    if (this.photoMesh && this.mode !== "CINE") this.photoProp(null);
    const bodies: (Body & { key: string })[] = [];
    const add = (key: string, v: THREE.Vector3, size = 1) => {
      const last = this.lastAt.get(key) ?? this.lastAt.set(key, v.clone()).get(key)!;
      const moved = Math.hypot(v.x - last.x, v.z - last.z);
      bodies.push({ key, x: v.x, z: v.z, moving: moved > dt * 0.3, size });
      const step = (this.stride.get(key) ?? 0) + Math.min(moved, 1);
      if (step > 0.7) { if (h.puddles.impact(v.x, v.z, 0.9 * size) && key === "me") this.sound.audio.splash(v); this.stride.set(key, 0); }
      else this.stride.set(key, step);
      last.copy(v);
    };
    add("me", p);
    if (this.an.actor.root.visible) add("an", this.an.actor.root.position);
    if (this.linh.actor.root.visible) add("linh", this.linh.actor.root.position);
    for (const [key, e] of this.enemies) if (e.active) add(key, e.pos, key === "warden" ? 2 : 1);
    if (this.pebble) {
      const s = this.pebble;
      s.v.y -= 9.8 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      if (s.mesh.position.y <= 0.04) {
        h.puddles.impact(s.mesh.position.x, s.mesh.position.z, 2.2);
        this.noise(s.mesh.position.clone().setY(0), 16);
        this.scene.remove(s.mesh);
        this.pebble = null;
      }
    }
    h.update(this.time, dt, this.camera.position, bodies, this.settings.quality === "mobile" ? 0.6 : this.settings.quality === "low" ? 0.75 : 1);
  }

  /** G: toss a stone to draw attention away, outdoors */
  private toss() {
    if (this.mode !== "PLAY" || !this.zone?.hollow || this.pebble) return;
    const mesh = new THREE.Mesh(this.pebbleGeo, this.pebbleMat);
    mesh.position.copy(this.camera.position);
    const v = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).multiplyScalar(9);
    v.y += 2.5;
    this.pebble = { mesh, v };
    this.scene.add(mesh);
  }

  render() {
    if (!this.zone) return;
    const r = this.renderer;
    r.info.autoReset = false;
    r.info.reset();
    if (this.settings.quality === "mobile" || this.settings.quality === "low") renderDirect(r, this.scene, this.camera, null);
    else this.composer.render();
    Object.assign(this.stats, { calls: r.info.render.calls, triangles: r.info.render.triangles, geometries: r.info.memory.geometries, textures: r.info.memory.textures });
    if (this.debug) {
      this.statsEl.classList.remove("hidden");
      const s = this.stats;
      this.statsEl.textContent = `${s.fps.toFixed(0)} fps  ${s.frameMs.toFixed(1)} ms\ncalls ${s.calls}  tris ${(s.triangles / 1000).toFixed(0)}k\ngeo ${s.geometries}  tex ${s.textures}  models ${loadedModels()}\nAI ${s.aiMs.toFixed(2)} ms  load ${s.loadMs.toFixed(0)} ms`;
    }
  }
}
