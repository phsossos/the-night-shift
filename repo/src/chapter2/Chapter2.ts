import { cheats, registerHost, takeLaunch, type QaHost } from "../qa/host";
import { openSecretSettings } from "../qa/open";
import type { Scenario } from "../qa/catalog";
import { Tension } from "../horror/Tension";
import { playCue } from "../horror/cues";
import { journalView } from "../journal/view";
import { stepProps, type Pusher } from "./physics";
import * as THREE from "three";
import "./chapter2.css";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { defaultTouchControls, type Settings } from "../game/GameState";
import { SaveManager } from "../save/SaveManager";
import { Timeline } from "../game/Timeline";
import { loadMaterials } from "../world/Materials";
import { PORTRAIT_PHONE_QUERY } from "../ui/RotateGate";
import { HandRig } from "../player/HandRig";
import { PlayerController } from "../player/PlayerController";
import { NavGrid } from "../enemy/Navigation";
import { lineOfSight } from "../enemy/Perception";
import { disposeCharacterAsset, loadCharacter, type CharacterTemplate } from "../character/CharacterAsset";
import { UI, el, button } from "../ui/UI";
import { addMaterials, loadModels, type Act, type Level } from "./kit";
import { buildLevels } from "./levels";
import { Human } from "./actors";
import { loadPeople, makeKiller, Person } from "./npc";
import { Killer } from "./killer";
import { Viewmodel } from "./viewmodel";
import { addTraces, TRACE_IDS } from "./traces";
import { equipState } from "../player/equipment";
import { Sound } from "./sound";
import * as cine from "./cinematics";
import { Hunt } from "./creatures";
import { disturb, waterUniforms } from "./water";
import { tr } from "./strings";
import {
  DEADLINE, ENDING_IDS, KILLER_CLUES, MISSIONS, REQUIRED_EVIDENCE, SECRETS, confrontStep, currentMission, evidenceComplete,
  ZONES, gateEnding, newData, simpReady, speakerLabel, trueReady, type Ch2Data, type ConfrontChoice, type EndingId, type Zone2,
} from "./story";
import { Store } from "./save";
import { Multiplayer } from "../net/Multiplayer";
import { CoopClient } from "../coop/CoopClient";
import { MOBILE, applyMaterialBudget, cullSmall, mobilePixelRatio, perf, renderDirect } from "../graphics/quality";
import { emptyCh2Shared, mergeCh2Shared, type Ch2Shared, type PlayerUpdate } from "../net/protocol";

export type Mode = "LOADING" | "MENU" | "PLAY" | "HIDE" | "CINE" | "MODAL" | "PAUSE" | "DEAD" | "ENDING";

const KILLER_ZONES: Zone2[] = ["f7", "f12", "lobby", "parking"];
/** floors he ambushes her on if she goes there before the seventh */
const WRONG_FLOORS: Zone2[] = ["f12", "parking", "roof"];
const SAFE_SAVE: Zone2[] = ["office", "flat", "court", "lobby", "f7", "f12", "stairs", "roof", "parking"];

export class Chapter2 {
  data: Ch2Data = newData();
  settings: Settings = SaveManager.loadSettings();
  mode: Mode = "LOADING";
  ui: UI;
  sound: Sound;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 420);
  player = new PlayerController();
  hands = new HandRig();
  vm!: Viewmodel;
  renderer!: THREE.WebGLRenderer;
  levels!: Record<Zone2, Level>;
  level!: Level;
  character!: CharacterTemplate;
  killer: Killer;
  killerBody!: Person;
  private knockT = 0;
  cine: Timeline | null = null;
  /** extra per-frame visuals owned by the running cinematic */
  cineActors: (Human | Person)[] = [];
  cineProps: THREE.Object3D[] = [];
  hunt!: Hunt;
  private keyLight = new THREE.PointLight(0xffe4c8, 0, 7, 1.4);
  private rimLight = new THREE.PointLight(0x8fb4ff, 0, 7, 1.4);
  private rippleT = 0;
  focus: Act | null = null;
  camOn = false;
  blocking = false;
  guard = 100;
  hurtT = 0;
  time = 0;
  manual = false;
  private skipping = false;
  handsVisible = true;
  readonly debug = new URLSearchParams(location.search).has("debug");
  private container: HTMLElement;
  private composer!: EffectComposer;
  private handPass!: RenderPass;
  private bloom!: UnrealBloomPass;
  private ao: GTAOPass | null = null;
  private hemi = new THREE.HemisphereLight();
  private sun = new THREE.DirectionalLight(0x9fb4e0, 0.5);
  private pool: THREE.PointLight[] = [];
  private flashLamp = new THREE.PointLight(0xffffff, 0, 16, 1.4);
  private navs = {} as Record<Zone2, NavGrid>;
  private clock = new THREE.Clock();
  private raf = 0;
  private abort = new AbortController();
  private disposed = false;
  private rubble: THREE.Object3D[] = [];
  private hiding: { id: string; t: number } | null = null;
  private killerDelay = -1;
  private attackT = -1;
  private attackCd = 0;
  private stunGlow = 0;
  private pendingShot: string | null = null;
  private timers: { t: number; fn: () => void }[] = [];
  chase: { z: number; t: number; hits: number; next: number } | null = null;
  private overlay = el("div", "c2-overlay");
  private viewfinder = el("div", "c2-viewfinder hidden");
  private counter = el("div", "c2-counter hidden");
  private damageEl = el("div", "c2-damage");
  private flashEl = el("div", "c2-flash");
  private skipBtn: HTMLButtonElement;
  private hudKey = "";
  private onExit: () => void;

  /** co-op session carried over from Chapter 1; null when playing alone */
  private mp: Multiplayer | null;
  private mpCheckpoint: Ch2Data | null = null;
  private mpReady = false;
  private mpClock = 0;
  private remoteDoors: Record<string, string> = {};
  private coop: CoopClient;

  constructor(container: HTMLElement, onExit: () => void, mp: Multiplayer | null = null) {
    this.mp = mp;
    this.container = container;
    this.onExit = onExit;
    container.classList.add("chapter2");
    this.ui = new UI(container);
    this.ui.setLanguage(this.settings.language);
    this.ui.mobileControls.setChapter2(true);
    this.ui.mobileControls.setConfig(this.settings.mobileControls);
    this.sound = new Sound(this.settings);
    this.skipBtn = button("", () => this.skip(), "btn small c2-skip hidden");
    this.overlay.append(this.viewfinder, this.counter, this.damageEl, this.flashEl);
    container.insertBefore(this.overlay, container.firstChild);
    container.append(this.skipBtn);
    this.killer = new Killer({
      doorState: (id) => this.doorState(id),
      breach: (id) => {
        const lv = this.level;
        this.data.doors[id] = lv.doors[id]?.brace ? "broken" : "open";
        this.sound.bang(lv.doors[id]?.pos, 1);
        this.syncDoors(false);
      },
      doorBang: (id) => this.sound.bang(this.level.doors[id]?.pos, 0.8),
      spotted: () => { this.sound.audio.stinger(); this.sound.audio.shriek(this.killer.pos.clone().setY(1.8)); this.say("seen", 2); },
      lost: () => this.say("lostYou", 3),
      windup: () => this.sound.windup(this.killer.pos),
      strike: () => this.struck(),
      footstep: (run) => this.sound.audio.monsterStep(this.killer.pos.clone(), run),
    });
    this.coop = new CoopClient({
      mp: () => (this.mpReady ? this.mp : null),
      container,
      camera: this.camera,
      player: this.player,
      audio: () => this.sound.audio,
      language: () => this.settings.language,
      touch: () => navigator.maxTouchPoints > 0,
      zone: () => this.data.zone,
      colliders: () => this.level?.colliders ?? [],
      playing: () => this.mode === "PLAY",
      chatOpen: () => this.ui.isChatOpen,
      flashlightOn: () => this.hands.flashlight.on && this.data.inv.includes("torch"),
      threatPos: () => (this.killer.active ? this.killer.pos : null),
      stagger: (sec) => this.killer.stun(sec, this.player.pos),
      noise: (pos, radius) => this.noise(pos, radius),
      onDown: () => this.coopDown(),
      onRise: () => { this.handsVisible = true; },
      onDeath: () => this.die(),
      toast: (msg) => this.ui.toast(msg),
    });
  }

  t(key: string) {
    return tr(key, this.settings.language);
  }
  say(key: string, sec = 4) {
    if (this.settings.subtitles && !this.skipping) this.ui.subtitle(speakerLabel(this.t(key), this.data.flags), sec);
  }
  toast(key: string) {
    this.ui.toast(this.t(key));
  }

  // ------------------------------------------------------------ boot
  async init() {
    this.ui.loading(0, this.t("loading"));
    this.renderer = new THREE.WebGLRenderer({ antialias: this.settings.quality !== "low" && this.settings.quality !== "mobile", powerPreference: "high-performance" });
    const r = this.renderer;
    r.domElement.className = "view";
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.prepend(r.domElement);
    await loadMaterials((p) => this.ui.loading(p * 0.3, this.t("loading")));
    if (this.disposed) return;
    addMaterials();
    await loadModels((p) => this.ui.loading(0.3 + p * 0.3, this.t("loading")));
    // the chapter must still start if the protagonist model cannot be fetched
    const character = await loadCharacter().catch((err) => { console.error("Protagonist model failed to load", err); return null; });
    if (character) this.character = character;
    await loadPeople((p) => this.ui.loading(0.6 + p * 0.1, this.t("loading")));
    try {
      await this.hands.load();
    } catch (err) {
      console.error("Hand model failed to load", err);
    }
    if (this.disposed) return;
    this.ui.loading(0.7, this.t("loading"));
    await new Promise((res) => setTimeout(res, 20));
    this.levels = buildLevels(this.settings.quality === "high");
    for (const l of Object.values(this.levels)) {
      this.scene.add(l.group);
      this.navs[l.id] = new NavGrid(l.colliders, ...l.bounds);
      // furniture braces must never be baked into the nav grid as solid walls
      for (const d of Object.values(l.doors)) if (d.brace) d.brace.col.door = "brace";
      if (Object.values(l.doors).some((d) => d.brace)) this.navs[l.id] = new NavGrid(l.colliders, ...l.bounds);
    }
    addTraces(this.levels);
    this.killerBody = makeKiller();
    this.killerBody.root.visible = false;
    this.scene.add(this.killerBody.root);
    this.hunt = new Hunt();
    for (const c of this.hunt.all) {
      c.root.visible = false;
      this.scene.add(c.root);
    }
    this.vm = new Viewmodel(this.hands);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.hands.scene.environment = this.scene.environment;
    this.hands.scene.environmentIntensity = 0.15;
    pm.dispose();
    this.scene.fog = new THREE.FogExp2(0x000000, 0.02);
    this.scene.background = new THREE.Color();
    this.scene.add(this.hemi, this.sun, this.sun.target, this.flashLamp, this.keyLight, this.rimLight);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 90 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    // all lamps exist; applySettings shows as many as the preset allows
    for (let i = 0; i < 10; i++) {
      const p = new THREE.PointLight(0xffffff, 0, 10, 1.5);
      this.pool.push(p);
      this.scene.add(p);
    }
    const f = this.hands.flashlight;
    this.scene.add(f.light, f.target, f.cone);
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.handPass = new RenderPass(this.hands.scene, this.camera);
    this.handPass.clear = false;
    this.handPass.clearDepth = true;
    this.composer.addPass(this.handPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), 0.35, 0.4, 0.95);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.bindInput();
    this.applySettings();
    if (this.mp) await this.startCoop();
    else this.showMenu();
    if (this.disposed) return;
    (window as any).__ch2 = this;
    this.unregisterQa = registerHost(this.qaHost());
    const scenario = this.mp ? null : takeLaunch(2);
    if (scenario) this.qaRun(scenario);
    if (new URLSearchParams(location.search).has("debug")) (window as any).__cine = cine;
    this.clock.getDelta();
    this.loop();
  }

  dispose() {
    this.unregisterQa?.();
    this.disposed = true;
    this.coop.dispose();
    this.mp?.detach();
    this.mp?.leave();
    this.mp = null;
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.sound.dispose();
    disposeCharacterAsset();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.container.classList.remove("chapter2");
    this.container.replaceChildren();
    delete (window as any).__ch2;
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
    this.camera.fov = s.fov;
    this.renderer.toneMappingExposure = 1.15 * s.brightness;
    const mobile = s.quality === "mobile";
    perf.mobile = mobile;
    this.bloom.enabled = s.quality !== "low" && !mobile;
    waterUniforms.uDetail.value = s.quality === "low" || mobile ? 0 : s.quality === "medium" ? 1 : 2;
    const shadows = s.quality !== "low" && !mobile;
    const recompile = this.renderer.shadowMap.enabled !== shadows;
    this.renderer.shadowMap.enabled = shadows;
    const lamps = mobile ? MOBILE.lamps.ch2 : s.quality === "low" ? 6 : this.pool.length;
    this.pool.forEach((l, i) => (l.visible = i < lamps));
    this.camera.far = mobile ? MOBILE.far.ch2 : 420;
    this.camera.updateProjectionMatrix();
    applyMaterialBudget([this.scene, this.hands.scene], mobile, recompile);
    this.cullT = 0;
    if (!mobile) for (const l of Object.values(this.levels ?? {})) cullSmall(l.group, this.camera.position, false);
    // the planar mirror costs a second render pass: High only
    const mirror = this.levels?.court.group.getObjectByName("pool_mirror");
    const still = this.levels?.court.group.getObjectByName("pool_flat");
    if (mirror && still) {
      mirror.visible = s.quality === "high";
      still.visible = !mirror.visible;
    }
    // thin out the drizzle
    this.scene.traverse((o) => {
      if (o.name === "drizzle") (o as THREE.LineSegments).geometry.setDrawRange(0, mobile ? Math.floor((o as THREE.LineSegments).geometry.getAttribute("position").count / 8) * 2 : Infinity);
    });
    // created on first use, so switching up to High mid-game looks the same as starting there
    if (s.quality === "high" && !this.ao && this.composer) {
      try {
        this.ao = new GTAOPass(this.scene, this.camera, 640, 360);
        this.ao.blendIntensity = 0.7;
        this.composer.insertPass(this.ao, 1);
      } catch (err) {
        console.warn("Ambient occlusion unavailable", err);
      }
    }
    if (this.ao) this.ao.enabled = s.quality === "high";
    this.resize();
  }

  private resize() {
    const w = this.container.clientWidth || innerWidth, h = this.container.clientHeight || innerHeight;
    const target = { "4k": 2160, "2k": 1440, "1080p": 1080, "720p": 720 }[this.settings.resolution];
    let ratio = Math.min(devicePixelRatio || 1, Math.max(1, target / h), target / h < 1 ? target / h : 2);
    if (this.settings.quality === "mobile") ratio = mobilePixelRatio();
    else if (this.settings.quality === "low") ratio = Math.min(ratio, 0.75);
    else if (this.settings.quality === "medium") ratio = Math.min(ratio, 1.25);
    const floor = this.settings.quality === "mobile" ? MOBILE.minRenderScale : 0.5;
    this.renderer.setPixelRatio(Math.max(floor, ratio));
    this.composer.setPixelRatio(Math.max(floor, ratio));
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
    // the rotate prompt covers the screen, so the game must not keep running behind it
    matchMedia(PORTRAIT_PHONE_QUERY).addEventListener("change", (e) => { if (e.matches) this.pause(); }, { signal });
    addEventListener("keydown", (e) => this.keydown(e), { signal });
    addEventListener("keyup", (e) => {
      this.player.keys.delete(e.code);
      if (e.code === "KeyQ") this.blocking = false;
    }, { signal });
    addEventListener("blur", () => { this.player.keys.clear(); this.blocking = false; }, { signal });
    addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === this.renderer.domElement) this.look(e.movementX, e.movementY);
    }, { signal });
    this.renderer.domElement.addEventListener("mousedown", (e) => {
      this.sound.init();
      if (this.mode !== "PLAY") return;
      if (!touch() && !this.debug && !document.pointerLockElement) return this.lock();
      if (e.button === 2) this.toggleCamera();
      else if (e.button === 0) this.primary();
    }, { signal });
    this.container.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
    this.container.addEventListener("pointerdown", () => this.sound.init(), { signal });
    document.addEventListener("pointerlockchange", () => {
      if (!touch() && !this.debug && !document.pointerLockElement && !this.ui.isChatOpen && (this.mode === "PLAY" || this.mode === "HIDE")) this.pause();
    }, { signal });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && (this.mode === "PLAY" || this.mode === "HIDE")) this.pause();
    }, { signal });
    const mc = this.ui.mobileControls;
    mc.onMove = (x, y) => this.player.touchMove.set(this.mode === "PLAY" ? x : 0, this.mode === "PLAY" ? y : 0);
    mc.onAutoRun = (on) => (this.player.autoRun = on && this.mode === "PLAY");
    mc.onLook = (dx, dy) => this.look(dx, dy);
    mc.onHold = (code, down) => {
      if (code === "KeyQ") this.blocking = down && this.mode === "PLAY";
      else if (down && this.mode === "PLAY") this.player.keys.add(code);
      else this.player.keys.delete(code);
    };
    mc.onAction = (a) => {
      this.sound.init();
      if (a === "pause" && (this.mode === "PLAY" || this.mode === "HIDE")) this.pause();
      else if (a === "interact" && this.mode === "HIDE") this.leaveHide();
      else if (this.mode !== "PLAY") return;
      else if (a === "interact") this.interact();
      else if (a === "flashlight") this.toggleLight();
      else if (a === "inventory") this.openJournal();
      else if (a === "camera") this.toggleCamera();
      else if (a === "shutter") this.primary();
    };
  }

  look(dx: number, dy: number) {
    const sens = this.settings.sensitivity * (this.camOn ? 0.55 * this.settings.camSens : 1);
    if (this.mode === "PLAY") this.player.look(dx, dy, sens);
    else if (this.mode === "HIDE" && this.hiding) {
      const h = this.level.hides[this.hiding.id];
      const off = THREE.MathUtils.clamp(this.player.yaw - h.yaw - dx * 0.0016 * sens, -0.55, 0.55);
      this.player.yaw = h.yaw + off;
      this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - dy * 0.0016 * sens, -0.35, 0.35);
    }
  }

  private lock() {
    if (this.debug || navigator.maxTouchPoints > 0 || document.pointerLockElement) return;
    try {
      (this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {});
    } catch { /* needs a gesture */ }
  }
  private unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private keydown(e: KeyboardEvent) {
    const c = e.code;
    if (["Tab", "Space"].includes(c)) e.preventDefault();
    if (e.repeat) return;
    if (this.mp && c === "KeyM" && !e.repeat && !this.ui.isChatOpen && ["PLAY", "HIDE", "PAUSE"].includes(this.mode)) {
      this.ui.pressVoice();
      return;
    }
    if (this.mp && c === "Enter" && ["PLAY", "HIDE", "PAUSE"].includes(this.mode)) {
      e.preventDefault();
      this.player.keys.clear();
      if (this.ui.isChatOpen) this.ui.closeChat();
      else this.ui.openChat();
      return;
    }
    if (this.mode === "PLAY") {
      this.player.keys.add(c);
      if (c === "KeyE") this.interact();
      else if (c === "KeyF") this.toggleLight();
      else if (c === "KeyV") this.toggleCamera();
      else if (c === "KeyQ") this.blocking = true;
      else if (c === "Tab" || c === "KeyI") this.openJournal();
      else if (c === "Escape" || c === "KeyP") this.pause();
    } else if (this.mode === "HIDE") {
      if (c === "KeyE" || c === "KeyW") this.leaveHide();
      else if (c === "KeyF") this.toggleLight();
      else if (c === "Escape" || c === "KeyP") this.pause();
    } else if (this.mode === "PAUSE" && (c === "Escape" || c === "KeyP")) this.resume();
    else if (this.mode === "MODAL" && (c === "Tab" || c === "Escape") && this.ui.modal.querySelector(".c2-journal")) this.resume();
    else if (this.mode === "CINE" && (c === "Escape" || c === "Enter")) this.skip();
  }

  // ------------------------------------------------------------ co-op
  private async startCoop() {
    const mp = this.mp!;
    this.ui.loading(0.9, this.t("loading"));
    await mp.attach();
    if (this.disposed) return;
    this.scene.add(mp.group);
    this.data = newData();
    this.sound.init();

    mp.onWorldState = mp.onEntityState = () => {};
    mp.onEntityOwner = () => {};
    mp.onEntityEvent = () => {};
    mp.onEntityNoise = () => {};
    mp.onEntitySpawningDisabled = () => {};
    mp.onChapterAdvance = () => {};
    mp.onLost = () => {
      this.ui.toast(this.ui.tr("Connection to the server was lost."));
      this.leaveCoop();
    };
    mp.onConnectionStatus = (status) => this.ui.toast(status === "reconnecting" ? "Connection interrupted — reconnecting…" : "Connection restored.");
    mp.onChatHistory = (messages) => {
      this.ui.showChatHistory(messages);
    };
    mp.onChatMessage = (m) => this.ui.appendChatMessage(m);
    this.ui.onChatSend = (text) => mp.sendChat(text);
    this.ui.onChatOpen = () => { this.player.keys.clear(); this.blocking = false; this.unlock(); };
    this.ui.onChatClose = () => { if (this.mode === "PLAY" || this.mode === "HIDE") this.lock(); };
    this.ui.setChatAvailable(true);
    this.ui.setVoice(mp.voice, (id) => mp.playerName(id));

    // late joiners need the team's progress before choosing where to start
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 2500);
      mp.onCh2State = () => { clearTimeout(timer); resolve(); };
      mp.requestCh2();
    });
    if (this.disposed || !this.mp) return;
    mp.onCh2State = (state) => this.applyShared(state);
    this.ui.close();
    this.resetRun();
    this.mpReady = true;
    this.remoteDoors = {};
    this.applyShared(mp.ch2State);
    if (this.data.flags.left_flat) {
      this.mode = "PLAY";
      this.enter("court", "start", false);
      this.ui.showHud(true);
    } else cine.office(this);
    this.mpCheckpoint = structuredClone(this.data);
    if (this.data.zone === "court") {
      this.mpCheckpoint.pos = [this.player.pos.x, this.player.pos.z];
      this.mpCheckpoint.yaw = this.player.yaw;
    }
    this.toast("coopStart");
  }

  private leaveCoop() {
    const mp = this.mp;
    if (!mp) return;
    this.mp = null;
    this.mpReady = false;
    this.mpCheckpoint = null;
    this.ui.setChatAvailable(false);
    this.ui.clearChat();
    mp.detach();
    mp.leave();
  }

  /** Fold the team's progress into ours without touching our position, health or weapon. */
  private applyShared(shared: Ch2Shared) {
    if (!this.mpReady) return;
    const d = this.data;
    const had = d.inv.includes("torch");
    const mine: Ch2Shared = { ...emptyCh2Shared(), flags: d.flags, inv: d.inv, evidence: d.evidence, clues: d.clues, secrets: d.secrets };
    let changed = mergeCh2Shared(mine, { ...shared, doors: {} });
    for (const [id, state] of Object.entries(shared.doors)) {
      if (this.remoteDoors[id] === state) continue;
      this.remoteDoors[id] = state;
      if (d.doors[id] !== state) { d.doors[id] = state; changed = true; }
    }
    if (!had && d.inv.includes("torch")) this.hands.flashlight.on = true;
    if (!changed || !this.level) return;
    this.syncDoors(false);
    this.syncProps();
    this.hudKey = "";
  }

  private coopUpdate(dt: number) {
    const mp = this.mp;
    if (!mp || !this.mpReady || !this.level) return;
    // cutscenes show one character only
    const cinematic = this.mode === "CINE" || this.mode === "ENDING" || !!this.cine;
    mp.cinematic = cinematic;
    const p = this.player;
    mp.update(dt, this.camera, this.data.zone, (): PlayerUpdate => ({
      x: p.pos.x, z: p.pos.z, y: p.height, yaw: p.yaw, pitch: p.pitch, zone: this.data.zone,
      crouch: p.crouching, running: p.running, flashlight: this.hands.flashlight.on && this.data.inv.includes("torch"),
      action: this.coop.isReviving ? "kneel" : "", downed: this.mode === "DEAD", hidden: this.mode === "HIDE" || cinematic, danger: this.coop.danger,
    }));
    if ((this.mpClock += dt) < 0.25) return;
    this.mpClock = 0;
    const d = this.data;
    mp.publishCh2({ flags: d.flags, inv: d.inv, evidence: d.evidence, clues: d.clues, secrets: d.secrets, doors: d.doors });
  }

  // ------------------------------------------------------------ menus
  showMenu() {
    this.leaveCoop();
    this.unlock();
    this.mode = "MENU";
    this.cine = null;
    this.chase = null;
    this.clearCine();
    this.timers = [];
    this.data = newData();
    this.data.zone = "court";
    this.enter("court", [0, 20, 0], false);
    this.ui.showHud(false);
    this.ui.fade(0);
    this.ui.clearText();
    const p = el("div", "panel menu c2-menu");
    p.append(el("h1", "", "THE LAST SHIFT"), el("h3", "", this.t("chapter")), el("p", "dim", this.t("menuTag")));
    const saved = Store.load();
    if (saved) p.append(button(this.t("cont"), () => this.continueGame()));
    p.append(
      button(this.t("newGame"), () => this.newGame()),
      button(this.t("endings"), () => this.showEndings(() => this.showMenu())),
      button(this.t("settings"), () => this.openSettings(() => this.showMenu())),
      button(this.t("credits"), () => this.ui.credits(() => this.showMenu())),
      button(this.t("chapters"), () => this.onExit()),
    );
    this.ui.open("menu-bg c2-menu-bg", p);
  }

  showEndings(back: () => void) {
    const found = Store.endings();
    const p = el("div", "panel c2-endings");
    p.append(el("h2", "", `${this.t("endings")} · ${found.length}/4`));
    for (const id of ENDING_IDS) {
      const open = found.includes(id);
      const card = el("div", "c2-ending" + (open ? " open" : ""));
      card.dataset.ending = id;
      card.append(el("strong", "", open ? this.t("e_" + id) : this.t("unknown")), el("span", "", open ? this.t(`e_${id}_d`) : "—"));
      p.append(card);
    }
    p.append(button(this.t("back"), back, "btn small"));
    this.ui.open("menu-bg c2-menu-bg", p);
  }

  openSettings(back: () => void) {
    const s = this.settings;
    const p = el("div", "panel c2-settings");
    p.append(el("h2", "", this.t("settings")));
    const row = (label: string, input: HTMLElement) => {
      const r = el("label", "row");
      r.append(el("span", "", this.t(label)), input);
      p.append(r);
    };
    const range = (label: string, key: keyof Settings, min: number, max: number, step: number) => {
      const i = el("input") as HTMLInputElement;
      Object.assign(i, { type: "range", min: String(min), max: String(max), step: String(step), value: String(s[key]) });
      i.oninput = () => { (s as any)[key] = +i.value; this.applySettings(); };
      row(label, i);
    };
    const select = (label: string, key: "quality" | "language" | "resolution", opts: [string, string][]) => {
      const i = el("select") as HTMLSelectElement;
      for (const [v, text] of opts) i.add(new Option(text, v));
      i.value = s[key];
      i.onchange = () => { (s as any)[key] = i.value; this.applySettings(); this.openSettings(back); };
      row(label, i);
    };
    const check = (label: string, get: boolean, set: (v: boolean) => void) => {
      const i = el("input") as HTMLInputElement;
      i.type = "checkbox";
      i.checked = get;
      i.onchange = () => { set(i.checked); this.applySettings(); };
      row(label, i);
    };
    select("language", "language", [["en", "English"], ["vi", "Tiếng Việt"]]);
    select("quality", "quality", [["mobile", this.settings.language === "vi" ? "Điện thoại / Siêu thấp" : "Mobile / Ultra Low"], ["low", this.t("low")], ["medium", this.t("medium")], ["high", this.t("high")]]);
    select("resolution", "resolution", [["720p", "720p"], ["1080p", "1080p"], ["2k", "1440p"], ["4k", "2160p"]]);
    p.append(el("p", "dim quality-note", s.language === "vi" ? "Chế độ Điện thoại ưu tiên hiệu năng và pin." : "Mobile mode puts performance and battery life first."));
    range("brightness", "brightness", 0.6, 1.8, 0.05);
    range("flashPower", "flashPower", 0.4, 1.8, 0.1);
    range("master", "master", 0, 1, 0.05);
    range("music", "music", 0, 1, 0.05);
    range("sfx", "sfx", 0, 1, 0.05);
    range("ambient", "ambient", 0, 1, 0.05);
    range("sens", "sensitivity", 0.3, 2.5, 0.05);
    range("camSens", "camSens", 0.3, 2, 0.05);
    range("fov", "fov", 60, 95, 1);
    range("bob", "bob", 0, 1.5, 0.1);
    range("shake", "shake", 0, 1.5, 0.1);
    check("subtitles", s.subtitles, (v) => (s.subtitles = v));
    check("touch", s.mobileControls.enabled, (v) => (s.mobileControls.enabled = v));
    const edit = () => this.ui.touchEditor(s, () => this.applySettings(), () => this.openSettings(back), () => {
      s.mobileControls = structuredClone({ ...defaultTouchControls, enabled: true });
      this.applySettings();
      edit();
    });
    p.append(button(this.settings.language === "vi" ? "Cài đặt bí mật" : "Secret settings", openSecretSettings, "btn small"));
    p.append(button(this.t("customize"), edit, "btn small"), button(this.t("back"), back, "btn small"));
    this.ui.open("dim-bg", p);
  }

  pause() {
    if (this.mode !== "PLAY" && this.mode !== "HIDE") return;
    this.mode = "PAUSE";
    this.blocking = false;
    this.player.keys.clear();
    this.unlock();
    const show = () => {
      const p = el("div", "panel menu");
      p.append(
        el("h2", "", this.t("paused")),
        button(this.t("resume"), () => this.resume()),
        button(this.t("restartCp"), () => this.continueGame()),
        button(this.t("settings"), () => this.openSettings(show)),
        button(this.t("mainMenu"), () => this.showMenu()),
        el("p", "dim", this.t("keys")),
      );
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

  /** a modal that suspends play; `buttons` close it unless they open another */
  modal(title: string, body: string, buttons: [string, () => void][] = [], cls = "") {
    this.mode = "MODAL";
    this.player.keys.clear();
    this.blocking = false;
    this.unlock();
    const p = el("div", "panel c2-doc " + cls);
    const h = el("h2");
    h.textContent = title;
    const b = el("p", "c2-body");
    b.textContent = body;
    p.append(h, b);
    const list: [string, () => void][] = buttons.length ? buttons : [[this.t("close"), () => this.resume()]];
    for (const [label, fn] of list) p.append(button(label, fn, "btn small"));
    this.ui.open("dim-bg", p);
    return p;
  }

  // ------------------------------------------------------------ game flow
  newGame() {
    this.leaveCoop();
    this.sound.init();
    Store.clear();
    this.data = newData();
    this.resetRun();
    cine.office(this);
  }

  continueGame() {
    if (this.mp && this.coop.isDown) return this.resume();
    if (this.mp) this.coop.respawn();
    this.sound.init();
    // in co-op the checkpoint lives in memory and never overwrites the solo save
    const d = this.mp ? structuredClone(this.mpCheckpoint) : Store.load();
    if (!d) return this.newGame();
    this.data = d;
    this.resetRun();
    if (this.mp) {
      this.remoteDoors = {};
      this.applyShared(this.mp.ch2State);
    }
    // already playing when we arrive, so the area's people and threats are set up again
    this.mode = "PLAY";
    this.enter(d.zone, [d.pos[0], d.pos[1], d.yaw], false);
    this.ui.showHud(true);
    this.lock();
    // the payment confirmation is a step of the story, not an optional screen
    if (d.zone === "office" && !d.flags.paid) cine.payment(this);
  }

  private resetRun() {
    this.tension.reset();
    this.hands.stop();
    this.clearCarry();
    this.hands.torch = equipState(this.data.inv.includes("torch"), false);
    this.hands.snapTorch();
    this.hands.flashlight.on = true;
    this.ui.close();
    this.ui.fade(0);
    this.ui.clearText();
    this.clearCine();
    this.cine = null;
    this.chase = null;
    this.hiding = null;
    this.camOn = this.blocking = false;
    this.guard = 100;
    this.hurtT = 0;
    this.attackT = -1;
    this.timers = [];
    this.player.keys.clear();
    this.handsVisible = true;
    for (const l of Object.values(this.levels)) {
      for (const lamp of l.lamps) lamp.off = false;
      for (const prop of l.props) prop.reset();
    }
  }

  save(label = this.data.checkpoint, notify = true) {
    if (!SAFE_SAVE.includes(this.data.zone)) return;
    this.data.checkpoint = label;
    this.data.pos = [this.player.pos.x, this.player.pos.z];
    this.data.yaw = this.player.yaw;
    if (this.mp) this.mpCheckpoint = structuredClone(this.data);
    else Store.save(this.data);
    if (notify) this.toast("saved");
  }

  flag(name: string) {
    if (this.data.flags[name]) return false;
    this.data.flags[name] = true;
    return true;
  }

  after(sec: number, fn: () => void) {
    this.timers.push({ t: sec, fn });
  }

  doorState(id: string) {
    return this.data.doors[id] ?? this.level.doors[id]?.initial ?? "open";
  }

  syncDoors(snap: boolean) {
    for (const d of Object.values(this.level.doors)) {
      const s = this.doorState(d.id), open = s === "open" || s === "broken";
      d.collider.off = open;
      if (snap) d.open = open ? 1 : 0;
      if (d.brace) {
        const on = !!this.data.flags["braced_" + d.id] && s === "closed";
        if (snap) d.brace.k = on ? 1 : 0;
        if (s === "broken") d.brace.col.off = true;
        else d.brace.col.off = false;
      }
    }
  }

  /** show one level, place the player, and apply its atmosphere */
  enter(zone: Zone2, at: string | [number, number, number], autosave = true) {
    const followed = this.killer.active && this.killer.state === "CHASE";
    this.killer.despawn();
    this.killerBody.root.visible = false;
    this.killerDelay = -1;
    this.clearCine(); // cinematic actors never follow the player into the next area
    for (const l of Object.values(this.levels)) l.group.visible = l.id === zone;
    for (const c of this.hunt.all) c.root.visible = zone === "depths";
    if (zone === "depths") this.hunt.reset(this.levels.depths.colliders);
    this.level = this.levels[zone];
    this.data.zone = zone;
    const sp = typeof at === "string" ? this.level.spawn[at] ?? this.level.spawn.start : at;
    this.player.pos.set(sp[0], 0, sp[1]);
    this.player.yaw = sp[2];
    this.player.pitch = 0;
    this.player.vel.set(0, 0, 0);
    this.hiding = null;
    this.syncDoors(true);
    this.syncProps();
    const k = this.level.look;
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.set(k.fog);
    fog.density = this.qaNoFog ? 0 : k.density;
    (this.scene.background as THREE.Color).set(k.bg);
    this.hemi.color.set(k.sky);
    this.hemi.groundColor.set(k.ground);
    this.hemi.intensity = k.amb * 1.5;
    this.sun.intensity = k.sun * 1.6;
    this.sun.position.set(sp[0] - 16, 30, sp[1] + 24);
    this.sun.castShadow = k.sun > 0.3;
    this.sun.target.position.set(sp[0], 0, sp[1]);
    this.scene.environmentIntensity = zone === "lobby" || zone === "office" ? 0.34 : 0.2;
    this.camera.position.set(sp[0], 1.66, sp[1]);
    this.camera.rotation.set(0, sp[2], 0, "YXZ");
    this.hudKey = "";
    if (this.mode === "MENU") return;
    this.onArrive(zone, followed);
    if (autosave) this.save(zone, false);
  }

  private onArrive(zone: Zone2, followed: boolean) {
    const d = this.data;
    this.sound.zone(zone);
    if (zone === "office") cine.executive(this);
    if (zone === "lobby") cine.residents(this);
    if (zone === "court" && this.flag("seen_court")) this.after(1.2, () => this.say("courtIn", 5));
    if (zone === "lobby") { this.flag("at_lobby"); if (this.flag("ding")) this.sound.ding(); }
    if (zone === "parking" && this.flag("at_parking")) this.after(2, () => {
      // she cannot know "he" is moving again before ever learning of him
      this.say(this.data.flags.saw_cctv || this.data.flags.first_contact ? "hunt" : "huntUnknown", 5);
      this.sound.pa();
    });
    if (zone === "f7") {
      this.flag("at_f7");
      if (!d.flags.saw_cctv && this.flag("glimpse")) {
        // a silhouette at the far end that is gone a moment later
        this.after(1.5, () => {
          if (this.data.zone !== "f7") return;
          this.killerBody.place(13, 0, Math.PI / 2);
          this.killerBody.root.visible = true;
          this.sound.scrape(new THREE.Vector3(13, 1, 0));
          this.after(1.4, () => { if (!this.killer.active) this.killerBody.root.visible = false; });
        });
      }
      if (this.flag("slam_704")) {
        d.doors.door_704 = "open";
        this.syncDoors(true);
        this.after(5, () => {
          if (this.data.zone !== "f7") return;
          this.data.doors.door_704 = "closed";
          this.syncDoors(false);
          this.sound.audio.doorCreak(this.level.doors.door_704.pos, true);
        });
      }
    }
    if (zone === "f12" && this.flag("lights_f12")) {
      const lamps = this.level.lamps.filter((l) => Math.abs(l.pos.z) < 0.5).sort((a, b) => a.pos.x - b.pos.x);
      lamps.forEach((l, i) => this.after(5 + i * 0.7, () => { l.off = true; this.sound.audio.click(); }));
      this.after(12, () => lamps.forEach((l) => (l.off = false)));
    }
    if (!d.flags.at_f7 && this.floorsOpen() && WRONG_FLOORS.includes(zone)) {
      // the wrong floor: he is already there
      this.killerDelay = -1;
      if (this.spawnKiller(undefined, true)) {
        this.killer.hear(this.player.pos.clone(), 200);
        this.sound.audio.stinger();
        this.after(0.6, () => this.say("wrongFloor", 4));
      }
    } else if (d.flags.saw_cctv && KILLER_ZONES.includes(zone)) {
      if (zone === "f7" && !d.flags.first_contact) {
        this.spawnKiller([12, 0]);
        this.flag("first_contact");
        this.after(0.8, () => this.say("contact", 3));
        this.after(4.5, () => this.say("contact2", 5));
      } else this.killerDelay = followed ? 5 : d.flags.at_parking ? 9 : 16;
    }
  }

  /** the lift and stairs open once the story sends her up to the seventh floor */
  floorsOpen() {
    const f = this.data.flags;
    return !!(f.at_f7 || (f.saw_map && f.read_guard));
  }

  /** he only ever arrives somewhere far from the player and out of her sight */
  private spawnKiller(at?: [number, number], force = false) {
    const l = this.level;
    const eye = new THREE.Vector3(this.player.pos.x, 1.6, this.player.pos.z);
    const spot = at ?? [...l.patrol]
      .map((p) => ({ p, d: Math.hypot(p[0] - eye.x, p[1] - eye.z) }))
      .filter((o) => o.d > 9 && !lineOfSight(new THREE.Vector3(o.p[0], 1.8, o.p[1]), eye, l.colliders.filter((c) => !c.clear && !c.off)))
      .sort((a, b) => b.d - a.d)[0]?.p
      // an ambush must happen even without a hidden corner: take the farthest point
      ?? (force ? [...l.patrol].sort((a, b) => Math.hypot(b[0] - eye.x, b[1] - eye.z) - Math.hypot(a[0] - eye.x, a[1] - eye.z))[0] : undefined);
    if (!spot) return false;
    this.killer.spawn(l, this.navs[l.id], spot[0], spot[1]);
    this.killer.aggressive = !!this.data.flags.at_parking || evidenceComplete(this.data);
    this.killerBody.root.visible = true;
    this.killerBody.place(spot[0], spot[1], 0);
    return true;
  }

  syncProps() {
    for (const a of this.level.acts) {
      if (!a.mesh) continue;
      if (a.id === "take_camera") a.mesh.visible = !this.data.inv.includes("camera");
      else if (a.id === "take_torch") a.mesh.visible = !this.data.inv.includes("torch");
      else a.mesh.visible = this.data.weapon !== a.id && !this.data.flags["broke_" + a.id];
    }
    this.vm.setWeapon(this.data.weapon, this.level.acts);
  }

  isActive(a: Act) {
    const d = this.data;
    if (a.mesh && !a.mesh.visible) return false;
    if (a.id.startsWith("brace_")) {
      const id = a.id.slice(6);
      return this.doorState(id) === "closed" && !d.flags["braced_" + id];
    }
    if (this.level.doors[a.id]) return this.doorState(a.id) !== "broken";
    return true;
  }

  findFocus(): Act | null {
    const eye = this.camera.position, fwd = this.forward();
    let best: Act | null = null, score = 0;
    for (const a of this.level.acts) {
      const flat = Math.hypot(a.pos.x - eye.x, a.pos.z - eye.z);
      if (flat > a.reach || !this.isActive(a)) continue;
      const to = a.pos.clone().sub(eye);
      const dot = to.clone().normalize().dot(fwd);
      if (dot < (flat < 1.1 ? 0.6 : 0.82)) continue;
      const s = dot * 2 - to.length() * 0.25;
      if (s <= score && best) continue;
      if (!this.sees(a.pos, a.id)) continue;
      best = a;
      score = s;
    }
    return best;
  }

  /** line of sight that ignores the furniture the target itself sits on or in */
  sees(p: THREE.Vector3, ownDoor = "", margin = 0.45) {
    const cols = this.level.colliders.filter((c) =>
      !c.clear && !c.off && c.door !== "leaf" && c.door !== ownDoor && !(ownDoor === "brace_" + c.door) &&
      !(p.x > c.minX - margin && p.x < c.maxX + margin && p.z > c.minZ - margin && p.z < c.maxZ + margin));
    return lineOfSight(this.camera.position, p, cols);
  }

  forward() {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
  }

  interact() {
    const a = this.focus;
    if (!a || this.camOn || this.coop.blocksInteract || !this.isActive(a)) return;
    const pickup = !!a.mesh && (a.id.startsWith("w_") || (a.id.startsWith("take_") && !!this.data.flags.read_notice));
    if (pickup) {
      // nothing changes hands until the fingers reach the object
      if (this.hands.busy) return;
      const zone = this.data.zone;
      return this.hands.play("reach", {
        target: a.pos.clone(),
        onContact: () => {
          if (this.data.zone !== zone || this.mode !== "PLAY" || !this.isActive(a)) return;
          this.carry(a.mesh!);
          this.use(a.id);
        },
      });
    }
    this.hands.play(this.level.doors[a.id] ? "door" : "reach", { target: a.pos.clone() });
    this.use(a.id);
  }

  readonly tension = new Tension();
  private stepTension(dt: number) {
    const k = this.killer;
    const danger = k.active ? Math.max(0, 1 - k.pos.distanceTo(this.player.pos) / 20) : 0;
    const zone = this.data.zone;
    const hit = this.tension.update(dt, {
      moving: this.player.speed > 0.2, running: this.player.running,
      litInDark: this.hands.flashlight.on && this.data.inv.includes("torch") && (zone === "f7" || zone === "f12" || zone === "parking" || zone === "depths"),
      danger, chased: this.hunted() || !!this.chase, quiet: zone === "office" || zone === "flat" || zone === "drain",
    });
    if (!hit) return;
    playCue(this.sound.audio, hit.cue, hit.variant, this.player.pos, this.forward());
    // long light in one dark place: the nearest lamp gives out for a moment
    if (hit.cue === "light") {
      const lamp = [...this.level.lamps].filter((l) => !l.off).sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos))[0];
      if (lamp) { lamp.off = true; this.after(1.6, () => (lamp.off = false)); }
    }
  }

  // ------------------------------------------------------------ QA test session (see src/qa)
  private unregisterQa?: () => void;
  private qaNoFog = false;

  private qaRun(s: Extract<Scenario, { chapter: 2 }>) {
    const d = s.data();
    this.sound.init();
    Store.save(d);
    this.data = d;
    this.resetRun();
    this.killer.despawn();
    this.mode = "PLAY";
    this.enter(d.zone, [d.pos[0], d.pos[1], d.yaw], false);
    this.ui.showHud(true);
    const action = s.action ?? "";
    if (action === "office") cine.office(this);
    else if (action === "payment" || (!action && d.zone === "office" && !d.flags.paid)) cine.payment(this);
    else if (action === "homecoming") cine.homecoming(this);
    else if (action === "notice") cine.notice(this);
    else if (action === "resident") cine.residentTalk(this);
    else if (action === "confront") this.startConfrontation();
    else if (action === "confrontTape" || action.startsWith("choice:")) {
      const [, step = "1", choice = ""] = action.split(":");
      this.startConfrontation();
      this.skip();
      if (action === "confrontTape") this.answer(0, "tape");
      else if (step === "0") this.answer(0, choice as ConfrontChoice);
      else {
        this.answer(0, "tape");
        this.skip();
        this.answer(1, choice as ConfrontChoice);
      }
    } else if (action === "collapse") { this.flag("chase_started"); cine.collapse(this); }
    else if (action === "wake") cine.wake(this);
    else if (action === "gate" || action === "hatch") this.use(action);
    else if (action === "deepFile") this.use("deep_file");
    else if (action === "end_true") cine.trueEnding(this);
    else if (action.startsWith("end_")) this.finish(action.slice(4) as EndingId);
    // asked for only now: a late pointer lock must not land on top of a dialog (choices lock in answer())
    if ((this.mode as string) === "PLAY" && !action.startsWith("choice:")) this.lock();
  }

  private qaHost(): QaHost {
    return {
      chapter: 2,
      inRoom: () => !!this.mp,
      language: () => this.settings.language,
      setLanguage: (l) => { this.settings.language = l; this.applySettings(); this.hudKey = ""; },
      data: () => this.mode === "MENU" || !this.level ? Store.load() : { ...this.data, pos: [this.player.pos.x, this.player.pos.z], yaw: this.player.yaw },
      info: () => [["mode", this.mode], ["zone", this.data.zone], ["pos", `${this.player.pos.x.toFixed(1)}, ${this.player.pos.z.toFixed(1)}`], ["mission", currentMission(this.data).id], ["killer", this.killer.active ? this.killer.state : "-"], ["torch", this.hands.torch]],
      waypoints: () => ZONES.map((zone) => ({ id: zone, go: () => {
        if (this.mode === "MENU") return;
        this.resetRun();
        this.chase = null;
        this.mode = "PLAY";
        this.enter(zone, "start", false);
        this.ui.showHud(true);
      } })),
      say: (key) => this.say(key, 6),
      tool: (name) => {
        if (this.mode === "MENU") return false;
        if (name === "skip") { if (this.mode !== "CINE") return false; this.skip(); return true; }
        if (name === "heal") { this.hurtT = 0; this.damageEl.style.opacity = "0"; this.guard = 100; this.player.stamina = 1; }
        else if (name === "hurt" || name === "critical") { this.hurtT = name === "hurt" ? 20 : 40; this.damageEl.style.opacity = name === "hurt" ? "0.6" : "1"; this.player.shake = 1; }
        else if (name === "die") this.die();
        else if (name === "torch") {
          const has = this.data.inv.includes("torch");
          this.data.inv = has ? this.data.inv.filter((i) => i !== "torch") : [...this.data.inv, "torch"];
          this.hands.flashlight.on = !has;
          this.syncProps();
        } else if (name === "reset") {
          this.ui.close();
          this.resetRun();
          this.mode = "PLAY";
          this.enter(this.data.zone, "start", false);
          this.damageEl.style.opacity = "0";
        } else return false; // this chapter's torch has no battery
        return true;
      },
      fx: (name, on) => {
        if (name === "overlay") this.container.classList.toggle("qa-no-overlay", !on);
        else if (name === "bloom") this.bloom.enabled = on;
        else {
          this.qaNoFog = !on;
          (this.scene.fog as THREE.FogExp2).density = on ? this.level?.look.density ?? 0.02 : 0;
        }
      },
    };
  }

  private carried: { o: THREE.Object3D; from: THREE.Vector3; t: number }[] = [];
  /** a short-lived copy of a picked up object, flying from where it lay to her hand */
  private carry(mesh: THREE.Object3D) {
    const o = mesh.clone();
    mesh.getWorldPosition(o.position);
    mesh.getWorldQuaternion(o.quaternion);
    mesh.getWorldScale(o.scale);
    this.scene.add(o);
    this.carried.push({ o, from: o.position.clone(), t: 0 });
  }
  private stepCarry(dt: number) {
    for (const c of [...this.carried]) {
      c.t += dt / 0.38;
      const k = THREE.MathUtils.smoothstep(Math.min(1, c.t), 0, 1);
      c.o.position.lerpVectors(c.from, this.camera.localToWorld(new THREE.Vector3(-0.2, -0.36, -0.42)), k);
      if (c.t >= 1) {
        c.o.removeFromParent();
        this.carried.splice(this.carried.indexOf(c), 1);
      }
    }
  }
  private clearCarry() {
    for (const c of this.carried.splice(0)) c.o.removeFromParent();
  }

  /** every interaction in the chapter, by object id */
  use(id: string) {
    const d = this.data;
    const doc = (title: string, text: string, done?: () => void) => {
      this.sound.paper();
      this.modal(this.t(title), this.t(text), [[this.t("close"), () => { this.resume(); done?.(); }]]);
    };
    const note = (list: string[], key: string, title: string, text: string) => {
      const fresh = !list.includes(key);
      if (fresh) list.push(key);
      doc(title, text, () => {
        if (!fresh) return;
        this.save();
        if (KILLER_CLUES.includes(key) && simpReady(d) && this.flag("roof_hint")) this.say("roofHint", 6);
      });
    };
    const packing = (key: string) => {
      this.flag("seen_" + key);
      const n = ["boxes", "laptop", "suitcase"].filter((k) => d.flags["seen_" + k]).length;
      doc(key, key + "Text", () => {
        if (n >= 2 && this.flag("packed")) this.after(2, () => { this.sound.buzz(); this.toast("buzz"); });
      });
    };
    const take = (item: string) => {
      if (!d.flags.read_notice) return this.say(d.flags.packed ? "checkPhone" : "notYet");
      if (d.inv.includes(item)) return;
      d.inv.push(item);
      this.sound.audio.pickup();
      this.toast(item === "camera" ? "camItem" : "torchItem");
      if (item === "torch") this.hands.flashlight.on = true;
      this.syncProps();
    };
    const sp = (zone: Zone2, from: string) => () => this.travel(zone, from);
    if ((id === "elevator" || id === "stairs") && d.zone === "lobby" && !this.floorsOpen()) {
      this.sound.audio.denied();
      return this.say(!d.flags.read_guard ? "liftNeedNote" : "liftNeedMap", 4);
    }
    if (this.level.doors[id] && !["office_exit", "flat_exit", "lobby_exit"].includes(id)) return this.useDoor(id);
    if (id.startsWith("hide_")) return this.enterHide(id);
    if (id.startsWith("brace_")) {
      this.flag("braced_" + id.slice(6));
      this.sound.scrape(this.level.doors[id.slice(6)].pos);
      this.noise(this.player.pos.clone(), 10);
      this.syncDoors(false);
      return this.toast("barricaded");
    }
    if (id.startsWith("w_")) {
      d.weapon = id;
      d.weaponUses = id === "w_extinguisher" ? 1 : id === "w_bat" ? 4 : 6;
      this.flag("had_weapon");
      this.sound.audio.pickup();
      this.ui.toast(`${this.t(this.focusLabel(id))} — ${this.t("weaponTaken")}`);
      this.syncProps();
      return this.save();
    }
    if ((TRACE_IDS as readonly string[]).includes(id)) {
      this.flag(id);
      return this.say(id + "_t", 7);
    }
    switch (id) {
      case "payment": return d.flags.paid ? doc("payTitle", "payBody") : cine.payment(this);
      case "office_exit":
        if (!d.flags.paid) return;
        this.flag("left_office");
        return this.travel("flat", "start", () => cine.homecoming(this));
      case "boxes": case "laptop": case "suitcase": return packing(id);
      case "phone":
        if (this.hunted()) return this.say("notNow");
        if (!d.flags.packed) return this.say("notYet");
        this.sound.paper();
        this.modal(this.t("noticeTitle"), this.t("notice"), [[this.t("close"), () => {
          this.resume();
          if (this.flag("read_notice")) {
            this.save("notice");
            cine.notice(this);
          }
        }]], "c2-notice");
        return;
      case "take_camera": return take("camera");
      case "take_torch": return take("torch");
      case "flat_exit":
        if (!d.inv.includes("camera") || !d.inv.includes("torch")) return this.say("needGear");
        this.flag("left_flat");
        return this.travel("court", "start");
      case "to_lobby": return this.travel("lobby", "fromCourt");
      case "lobby_exit": return this.travel("court", "fromLobby");
      case "guard_note": this.flag("read_guard"); return doc("guardNote", "guardText");
      case "directory": this.flag("saw_map"); return doc("directory", "mapText");
      case "elevator": {
        const floors: [string, Zone2][] = [["f12", "f12"], ["f7", "f7"], ["fLobby", "lobby"], ["fB1", "parking"]];
        this.modal(this.t("elevator"), this.t("floorPick"), [
          ...floors.filter(([, z]) => z !== d.zone).map(([k, z]) => [this.t(k), () => { this.sound.ding(); sp(z, "fromElevator")(); }] as [string, () => void]),
          [this.t("close"), () => this.resume()],
        ]);
        return;
      }
      case "stairs": return this.travel("stairs", "start");
      case "go_lobby": return this.travel("lobby", "fromStairs");
      case "go_b1": return this.travel("parking", "fromStairs");
      case "go_f7": return this.travel("f7", "fromStairs");
      case "go_f12": return this.travel("f12", "fromStairs");
      case "go_roof": return this.travel("roof", "fromStairs");
      case "cctv":
        this.flag("saw_cctv");
        return doc("cctv", "cctvText", () => this.save("cctv"));
      case "console": return this.useConsole();
      case "drawer": return note(d.secrets, "sc_blueprint", "blueprint", "blueprintText");
      case "mgmt_log": return doc("ev_log", "ev_log_d");
      case "tape": {
        return note(d.clues, "kc_tape", "tape", "tapeText");
      }
      case "van": return doc("ev_van", "ev_van_d");
      case "sc_symbol": return note(d.secrets, "sc_symbol", "symbol", "symbolText");
      case "sc_recording": return note(d.secrets, "sc_recording", "recording", "recordingText");
      case "kc_photo": return note(d.clues, "kc_photo", "photo", "photoText");
      case "kc_drawing": return note(d.clues, "kc_drawing", "drawing", "drawingText");
      case "kc_letter": return note(d.clues, "kc_letter", "letter", "letterText");
      case "family_note": return doc("family", "familyText");
      case "ringing": this.sound.audio.phone(new THREE.Vector3(-9.4, 1, 3.6)); return doc("radio", "radioText");
      case "bags": return doc("bags", "bagsText");
      case "relay":
        this.flag("relay_on");
        this.sound.audio.power();
        this.say("relayDone", 5);
        this.noise(this.player.pos.clone(), 20);
        return this.save("relay");
      case "gate": return this.useGate();
      case "resident":
        if (this.hunted()) return this.say("notNow");
        if (d.flags.met_resident) return this.say("residentAgain", 5);
        return cine.residentTalk(this);
      case "hatch":
        if (!trueReady(d)) return this.say("hatchLocked");
        this.save("hatch", false);
        this.modal(this.t("hatch"), this.t("hatchAsk"), [[this.t("hatchGo"), () => this.startChase()], [this.t("stay"), () => this.resume()]]);
        return;
      case "deep_file":
        this.modal(this.t("deepFile"), this.t("deepFileText"), [[this.t("close"), () => { this.ui.close(); cine.trueEnding(this); }]]);
        return;
    }
  }

  /** he is on her: no conversations or phone calls */
  hunted() {
    return this.killer.active && (this.killer.state === "CHASE" || this.killer.state === "ATTACK");
  }

  private focusLabel(id: string) {
    return this.level.acts.find((a) => a.id === id)?.label ?? id;
  }

  private useDoor(id: string) {
    const s = this.doorState(id);
    const door = this.level.doors[id];
    if (s === "locked") {
      if (id !== "security_door") { this.sound.audio.denied(); return this.toast("locked"); }
      return this.keypad();
    }
    this.data.doors[id] = s === "open" ? "closed" : "open";
    if (this.data.doors[id] === "open") delete this.data.flags["braced_" + id];
    this.sound.audio.doorCreak(door.pos, this.player.running);
    this.noise(door.pos.clone(), this.player.crouching ? 2 : 7);
    this.syncDoors(false);
  }

  keypad() {
    let code = "";
    const p = this.modal(this.t("keypadTitle"), "----", [[this.t("close"), () => this.resume()]], "c2-keypad");
    const out = p.querySelector(".c2-body")!;
    const pad = el("div", "c2-keys");
    for (const k of "1234567890") {
      pad.append(button(k, () => {
        code += k;
        this.sound.audio.beep(700 + +k * 40);
        out.textContent = code.padEnd(4, "-");
        if (code.length < 4) return;
        if (code === "0917") {
          this.data.doors.security_door = "closed";
          this.flag("security_open");
          this.sound.audio.confirm();
          this.toast("secOpen");
          this.resume();
          this.save("security");
        } else {
          this.sound.audio.denied();
          this.toast("wrongCode");
          code = "";
          out.textContent = "----";
        }
      }, "btn small"));
    }
    out.after(pad);
  }

  private useConsole() {
    const d = this.data;
    const key = d.flags.transmitted ? "already" : !d.flags.relay_on ? "consoleNoRelay" : !evidenceComplete(d) ? "consoleNoEv" : null;
    if (key) { this.sound.audio.denied(); return void this.modal(this.t("console"), this.t(key)); }
    d.flags.transmitted = true;
    if (d.elapsed > DEADLINE) d.flags.transmitted_late = true;
    this.sound.audio.confirm();
    this.modal(this.t("console"), this.t(d.flags.transmitted_late ? "sentLate" : "sent"), [[this.t("close"), () => { this.resume(); this.save("sent"); }]]);
  }

  private useGate() {
    if (!this.data.flags.at_lobby) return this.say("gateNotYet");
    this.save("gate", false);
    this.modal(this.t("gateTitle"), this.t(this.data.flags.transmitted ? "gateSent" : "gateUnsent"), [
      [this.t("leave"), () => this.finish(gateEnding(this.data))],
      [this.t("stay"), () => this.resume()],
    ]);
  }

  /** fade through black into another level */
  travel(zone: Zone2, from: string, done?: () => void) {
    this.ui.close();
    this.mode = "CINE";
    const t = new Timeline(0.7, () => {
      this.cine = null;
      this.mode = "PLAY";
      this.enter(zone, from);
      this.ui.fade(0);
      this.lock();
      done?.();
    });
    this.ui.fade(1);
    this.camOn = false;
    this.cine = t;
  }

  // ------------------------------------------------------------ camera
  toggleCamera() {
    if (this.coop.isDown || this.coop.isDragging) return;
    if (this.mode !== "PLAY") return;
    if (!this.data.inv.includes("camera")) return this.toast("needCamera");
    this.camOn = !this.camOn;
    this.sound.audio.cloth();
    if (this.camOn && this.flag("cam_hint")) this.toast("camHint");
  }

  /** left click / SHOOT button: photograph while the camera is up, otherwise swing */
  primary() {
    if (this.coop.isDown || this.coop.isDragging) return;
    if (this.camOn) this.capture();
    else this.attack();
  }

  /** the evidence currently framed well enough to count, if any */
  framed(): string | null {
    const eye = this.camera.position, fwd = this.forward();
    let best: string | null = null, bd = 0.9;
    const test = (id: string, p: THREE.Vector3, range: number) => {
      if (this.data.evidence.includes(id)) return;
      const to = p.clone().sub(eye), dist = to.length(), dot = to.normalize().dot(fwd);
      if (dist > range || dot <= bd || !this.sees(p, "door_702", 0.25)) return;
      best = id;
      bd = dot;
    };
    for (const s of this.level.shots) test(s.id, s.pos, 7.5);
    if (this.killer.active && this.killerBody.root.visible) test("ev_intruder", new THREE.Vector3(this.killer.pos.x, 1.45, this.killer.pos.z), 17);
    return best;
  }

  capture() {
    if (this.attackCd > 0) return;
    this.attackCd = 0.9;
    const hit = this.framed();
    this.sound.shutter();
    this.flashLamp.intensity = 60;
    this.flashEl.classList.remove("go");
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add("go");
    // the flash gives her away
    this.noise(this.player.pos.clone(), 16);
    if (!hit) return this.toast("notEvidence");
    this.data.evidence.push(hit);
    this.pendingShot = hit;
    this.sound.audio.confirm();
    this.ui.toast(`${this.t("captured")} — ${this.t(hit)}`);
    if (evidenceComplete(this.data) && this.killer.active) this.killer.aggressive = true;
    this.save("evidence", false);
  }

  private grabThumb() {
    const id = this.pendingShot!;
    this.pendingShot = null;
    try {
      const c = document.createElement("canvas");
      c.width = 240;
      c.height = 135;
      c.getContext("2d")!.drawImage(this.renderer.domElement, 0, 0, 240, 135);
      this.data.photos[id] = c.toDataURL("image/jpeg", 0.6);
      this.save("evidence", false);
    } catch (err) {
      console.warn("Could not keep the photo thumbnail", err);
    }
  }

  openJournal() {
    if (this.coop.isDown || this.coop.isDragging) return;
    if (this.mode !== "PLAY") return;
    const d = this.data;
    const gear = [...d.inv.map((i) => (i === "camera" ? "camItem" : "torchItem")), ...(d.weapon ? [d.weapon === "w_bat" ? "bat" : d.weapon === "w_wrench" ? "wrench" : "extinguisher"] : [])];
    const have = REQUIRED_EVIDENCE.filter((e) => d.evidence.includes(e)).length;
    const header: Node[] = [
      el("h3", "", this.t("inventory")),
      el("p", "c2-gear", gear.map((g) => this.t(g)).join(" · ") || this.t("none")),
      el("p", "dim", `${this.t("evidenceTab")} · ${have}/${REQUIRED_EVIDENCE.length} ${this.t("required")}`),
    ];
    const p = journalView({
      source: { chapter: 2, data: d }, lang: this.settings.language, header, cls: "c2-journal",
      close: () => this.resume(),
      onFlag: (flag) => {
        d.flags[flag] = true;
        // keep the note even if she dies before the next checkpoint, without moving the checkpoint
        const saved = this.mp ? null : Store.load();
        if (saved) { saved.flags[flag] = true; Store.save(saved); }
      },
    });
    this.mode = "MODAL";
    this.player.keys.clear();
    this.unlock();
    this.ui.open("dim-bg", p);
  }

  toggleLight() {
    if (!this.data.inv.includes("torch")) return;
    this.hands.flashlight.on = !this.hands.flashlight.on;
    this.hands.clickTorch();
    this.sound.audio.click();
  }

  noise(pos: THREE.Vector3, radius: number) {
    this.killer.hear(pos, radius);
  }

  // ------------------------------------------------------------ defence
  attack() {
    if (!this.data.weapon || this.attackCd > 0) return;
    this.attackCd = 1.2;
    this.attackT = 0;
    this.sound.swing(this.data.weapon === "w_extinguisher");
  }

  private landBlow() {
    const d = this.data, w = d.weapon!;
    const k = this.killer;
    this.noise(this.player.pos.clone(), 8);
    const dx = k.pos.x - this.player.pos.x, dz = k.pos.z - this.player.pos.z, dist = Math.hypot(dx, dz);
    const f = this.forward();
    const range = w === "w_extinguisher" ? 3.2 : 2;
    const hit = k.active && dist < range && (f.x * dx + f.z * dz) / (dist * Math.hypot(f.x, f.z) || 1) > 0.6 && this.sees(new THREE.Vector3(k.pos.x, 1.3, k.pos.z));
    if (w === "w_extinguisher") this.stunGlow = 0.8;
    else if (!hit) return;
    if (hit) {
      k.stun(w === "w_extinguisher" ? 5 : w === "w_bat" ? 3 : 2.6, this.player.pos);
      // a cloud of powder blinds him; only real blows count against trust
      if (w !== "w_extinguisher") d.strikes++;
      this.sound.impact(k.pos);
    }
    if (--d.weaponUses <= 0) {
      this.toast(w === "w_extinguisher" ? "extEmpty" : "weaponBroke");
      this.flag("broke_" + w);
      d.weapon = null;
      this.syncProps();
    }
  }

  private coopDown() {
    if (this.hiding) this.leaveHide();
    if (this.mode === "MODAL" || this.mode === "PAUSE") this.resume();
    this.camOn = this.blocking = false;
    this.handsVisible = false;
    this.player.keys.clear();
    this.player.shake = 1.2;
    this.sound.audio.stinger();
    // he moves on: the team gets a window to reach her
    this.killer.despawn();
    this.killerBody.root.visible = false;
    this.killerDelay = 14;
  }

  private struck() {
    const p = this.player;
    if (this.coop.isDown || cheats.god) return;
    if (this.blocking && this.guard > 0 && !this.hiding) {
      this.guard = Math.max(0, this.guard - (this.data.weapon ? 45 : 70));
      this.killer.stun(this.data.weapon ? 2.6 : 1.3, p.pos);
      this.sound.impact(p.pos);
      p.shake = 0.7;
      return this.toast(this.guard > 0 ? "blocked" : "guardLow");
    }
    this.tension.scare();
    this.sound.impact(p.pos);
    p.shake = 1.2;
    this.damageEl.style.opacity = "1";
    if (this.hiding) this.leaveHide();
    if (this.mp) {
      // co-op: the room keeps HP and decides when she goes down
      this.coop.hurt(60);
      this.hurtT = 1.5;
      this.killer.stun(1.4, p.pos);
      return this.toast("hurt");
    }
    if (this.hurtT > 0) return this.die();
    this.hurtT = 40;
    this.killer.stun(1.4, p.pos);
    this.toast("hurt");
  }

  die() {
    this.mode = "DEAD";
    this.unlock();
    this.blocking = this.camOn = false;
    this.sound.audio.stinger();
    this.killer.despawn();
    const p = el("div", "panel menu");
    p.append(el("h2", "", this.t("dead")), button(this.t("retry"), () => this.continueGame()), button(this.t("mainMenu"), () => this.showMenu()));
    this.ui.open("dim-bg c2-dead", p);
  }

  private enterHide(id: string) {
    const h = this.level.hides[id];
    this.killer.sawHide = this.killer.active && this.killer.canSee({ pos: this.player.pos, eye: 1.6, crouching: this.player.crouching, flashlight: this.hands.flashlight.on && this.data.inv.includes("torch"), hidden: false });
    this.hiding = { id, t: 0 };
    this.mode = "HIDE";
    this.camOn = this.blocking = false;
    this.player.pos.copy(h.inside);
    this.player.yaw = h.yaw;
    this.player.pitch = 0;
    this.sound.audio.doorCreak(h.inside.clone().setY(1), false);
  }

  leaveHide() {
    if (!this.hiding) return;
    const h = this.level.hides[this.hiding.id];
    this.player.pos.copy(h.outside);
    this.hiding = null;
    this.mode = "PLAY";
    this.sound.audio.doorCreak(h.outside.clone().setY(1), false);
  }

  // ------------------------------------------------------------ rooftop confrontation
  private startConfrontation() {
    this.save("confront", false);
    this.flag("confronted");
    this.camOn = false;
    this.killer.spawn(this.level, this.navs.roof, -2.4, -2.4, "SCRIPTED");
    this.killerBody.root.visible = true;
    const p = this.player;
    this.killer.yaw = Math.atan2(-(p.pos.x + 2.4), -(p.pos.z + 2.4));
    this.sound.bang(new THREE.Vector3(-11, 1, -6), 1);
    cine.confront(this);
  }

  choose(step: number) {
    const options: [string, ConfrontChoice][] = step === 0
      ? [["c_tape", "tape"], ["c_strike", "strike"], ["c_flee", "flee"]]
      : [["c_coop", "cooperate"], ["c_police", "flee"]];
    // the cassette can only be offered if she actually found it
    const usable = options.filter(([, c]) => c !== "tape" || this.data.clues.includes("kc_tape"));
    this.modal(this.t("confrontTitle"), "", usable.map(([label, c]) => [this.t(label), () => this.answer(step, c)]), "c2-choice");
  }

  answer(step: number, choice: ConfrontChoice) {
    this.ui.close();
    if (choice === "strike") this.data.strikes += 2;
    const result = confrontStep(this.data, step, choice);
    if (result === "simp") return this.finish("simp");
    this.mode = "CINE";
    if (result === "continue") {
      return cine.confrontTape(this);
    }
    this.clearCine();
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    this.say("hostile", 3);
    this.mode = "PLAY";
    this.killer.state = "CHASE";
    this.killer.aggressive = true;
    this.killer.stun(1.8, this.player.pos);
    this.lock();
  }

  // ------------------------------------------------------------ the drain chase
  startChase() {
    this.ui.close();
    this.flag("chase_started");
    this.enter("drain", "start", false);
    this.player.pos.set(0, 0, 2.6);
    this.hands.flashlight.on = this.data.inv.includes("torch");
    for (const r of this.rubble.splice(0)) r.removeFromParent();
    this.killer.despawn();
    this.chase = { z: 12, t: 0, hits: 0, next: 0 };
    this.mode = "PLAY";
    this.say("chaseIn", 3);
    this.after(3, () => this.say("chaseRun", 4));
    this.lock();
  }

  private stepChase(dt: number) {
    const c = this.chase!, p = this.player.pos;
    c.t += dt;
    this.player.stamina = 1; // adrenaline: she cannot tire out mid-chase
    for (const col of this.level.colliders) if (col.door === "lowpipe") col.off = this.player.crouching;
    // a head start, then he comes on at a little under her running speed
    if (c.t > 2.5) {
      const gap = c.z - p.z;
      // he has to duck under the same pipes she does
      const ducking = [-35, -68].some((z) => Math.abs(c.z - z) < 1.2);
      c.z -= dt * (ducking ? 1.5 : gap > 6.5 ? 5.4 : 3.3);
    }
    this.killerBody.root.visible = c.z < 5;
    this.killerBody.place(p.x * 0.6, Math.min(4.5, c.z), 0);
    this.killerBody.speed = 3.5;
    if (cheats.god) c.z = Math.max(c.z, p.z + 3);
    if (c.z - p.z < 1) {
      this.sound.impact(p);
      this.damageEl.style.opacity = "1";
      this.toast("chaseCaught");
      this.startChase();
      return;
    }
    const marks = [-10, -20, -40, -52, -72, -82];
    if (c.next < marks.length && p.z < marks[c.next]) {
      const z = marks[c.next++] - 7;
      const rock = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.6), new THREE.MeshStandardMaterial({ color: 0x45403a }));
      this.rubble.push(rock);
      rock.position.set((c.next % 2 ? 1 : -1) * 0.9, 3, z);
      this.level.group.add(rock);
      let vy = 0;
      const fall = (_: number, h: number) => {
        if (rock.position.y <= 0.2) return;
        vy += 9 * h;
        rock.position.y = Math.max(0.2, rock.position.y - vy * h);
        rock.rotation.x += h * 4;
        if (rock.position.y <= 0.2) { this.sound.bang(rock.position, 0.9); this.player.shake = 0.8; }
      };
      this.level.anim.push(fall);
      this.sound.audio.shriek(new THREE.Vector3(0, 1.6, Math.min(4, c.z)));
    }
    if (p.z < -91) {
      this.chase = null;
      cine.collapse(this);
    }
  }

  // ------------------------------------------------------------ endings
  finish(id: EndingId) {
    this.ui.close();
    this.unlock();
    // recorded before the cinematic so closing the tab cannot lose it
    Store.unlock(id);
    this.flag("ending_" + id);
    this.camOn = this.blocking = false;
    this.killer.despawn();
    this.chase = null;
    this.timers = [];
    if (id === "true") return this.endCard(id);
    cine.ending(this, id);
  }

  endCard(id: EndingId) {
    this.cine = null;
    this.mode = "ENDING";
    this.ui.showHud(false);
    this.ui.clearText();
    this.ui.fade(0.55);
    const p = el("div", "panel menu c2-endcard");
    p.dataset.ending = id;
    p.append(el("h1", "", this.t("e_" + id)), el("p", "", this.t(`e_${id}_d`)));
    if (id === "true") p.append(el("h2", "c2-tbc", this.t("tbc")), el("h3", "", this.t("roster")));
    p.append(
      button(this.t("replay"), () => this.newGame()),
      button(this.t("endings"), () => this.showEndings(() => this.endCard(id))),
      button(this.t("mainMenu"), () => this.showMenu()),
    );
    this.ui.open("dim-bg", p);
  }

  skip() {
    const c = this.cine;
    if (!c || this.mode !== "CINE") return;
    this.ui.clearText();
    // lines queued in the scene are dropped; anything said afterwards still shows
    this.skipping = true;
    c.skip();
    this.skipping = false;
    this.ui.clearText();
  }

  clearCine() {
    for (const a of this.cineActors) a.root.removeFromParent();
    for (const o of this.cineProps) o.removeFromParent();
    this.cineActors = [];
    this.cineProps = [];
  }

  // ------------------------------------------------------------ frame
  private lastFrameAt = 0;
  private cullT = 0;
  private loop = (timestamp = 0) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (perf.mobile && timestamp - this.lastFrameAt < MOBILE.frameMs - 4) return;
    this.lastFrameAt = timestamp;
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.manual) return;
    this.step(dt);
    this.render();
  };

  step(dt: number) {
    const mode = this.mode;
    this.ui.mobileControls.setVisible(this.settings.mobileControls.enabled && (mode === "PLAY" || mode === "HIDE"));
    this.ui.tick(dt);
    this.coop.update(dt);
    this.coopUpdate(dt);
    this.skipBtn.classList.toggle("hidden", mode !== "CINE" || (this.cine?.duration ?? 0) < 2);
    if (mode === "PAUSE" || mode === "MODAL" || mode === "LOADING") return;
    this.time += dt;
    if (cheats.stamina) this.player.stamina = 1;
    const live = mode === "PLAY" || mode === "HIDE";
    const l = this.level;

    if (live) {
      for (const t of [...this.timers]) {
        t.t -= dt;
        if (t.t <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); }
      }
      if (this.data.flags.left_flat && !this.chase && this.data.zone !== "depths") this.clockTick(dt);
    }

    if (mode === "MENU") {
      const a = Math.sin(this.time * 0.05) * 0.5;
      this.camera.position.set(Math.sin(a) * 34, 5 + Math.sin(this.time * 0.09), Math.cos(a) * 34);
      this.camera.lookAt(0, 13, -16);
    } else if (this.cine) {
      const c = this.cine;
      c.update(dt);
      if (c.done && this.cine === c) this.cine = null;
    } else if (mode === "PLAY") {
      this.player.update(dt, l.colliders, true, l.id === "depths");
      this.player.applyCamera(this.camera, this.time, false);
      // head bob and shake strength are player settings
      this.camera.position.y += (this.player.eye + this.player.height - this.camera.position.y) * (1 - Math.min(1, this.settings.bob));
      this.player.shake = Math.max(0, this.player.shake - dt * 1.8);
      if (this.settings.shake <= 0) this.player.shake = 0;
      if (this.chase) this.stepChase(dt);
      this.triggers();
    } else if (mode === "HIDE" && this.hiding) {
      this.hiding.t += dt;
      const h = l.hides[this.hiding.id];
      this.camera.position.set(h.inside.x, 1.5 + Math.sin(this.time * 3) * 0.006, h.inside.z);
      this.camera.rotation.set(this.player.pitch, this.player.yaw, 0, "YXZ");
    }
    this.camera.updateMatrixWorld(true);
    this.player.onStep = (run, crouch) => {
      const wet = l.id === "drain" || l.id === "depths";
      this.sound.step(l.id, run, wet, crouch);
      this.noise(this.player.pos.clone(), (crouch ? 1 : run ? 13 : 3.8) * (wet ? 1.4 : 1));
    };

    // the man in the raincoat
    if (live) {
      if (this.killerDelay > 0 && !this.killer.active) {
        this.killerDelay -= dt;
        if (this.killerDelay <= 0 && this.spawnKiller()) this.sound.audio.doorCreak(this.killer.pos.clone().setY(1), true);
        else if (this.killerDelay <= 0) this.killerDelay = 3;
      }
      this.killer.update(dt, { pos: this.player.pos, eye: this.player.eye, crouching: this.player.crouching, flashlight: this.hands.flashlight.on && this.data.inv.includes("torch"), hidden: !!this.hiding || this.coop.isDown });
    }
    if (this.killer.active) {
      const k = this.killer;
      this.killerBody.place(k.pos.x, k.pos.z, k.yaw);
      this.killerBody.speed = k.speed;
      this.killerBody.action = k.state === "ATTACK" || k.state === "DOOR" ? "interact" : "";
      this.killerBody.body.rotation.x = k.state === "STUNNED" ? -0.3 : k.state === "ATTACK" ? 0.25 : k.state === "SEARCH" ? Math.sin(this.time * 2) * 0.08 : 0;
    }
    if (this.killerBody.root.visible) this.killerBody.update(dt);
    for (const a of this.cineActors) a.update(dt);
    this.stepClutter(dt);
    this.stepCarry(dt);
    if (mode === "PLAY") this.stepTension(dt);

    // defence timers
    this.attackCd = Math.max(0, this.attackCd - dt);
    if (this.attackT >= 0) {
      const before = this.attackT;
      this.attackT += dt;
      if (before < 0.22 && this.attackT >= 0.22 && this.data.weapon) this.landBlow();
      if (this.attackT > 0.55) this.attackT = -1;
    }
    if (this.blocking && live) this.guard = Math.max(0, this.guard - dt * 14);
    else this.guard = Math.min(100, this.guard + dt * 11);
    if (this.guard <= 0) this.blocking = false;
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.damageEl.style.opacity = String(Math.max(this.hurtT > 0 ? 0.25 + this.hurtT / 120 : 0, +this.damageEl.style.opacity - dt * 0.8 || 0));

    // doors & braces glide
    for (const d of Object.values(l.doors)) {
      const s = this.doorState(d.id);
      d.open += ((s === "open" || s === "broken" ? 1 : 0) - d.open) * Math.min(1, dt * 6);
      const sign = d.axis === "x" ? (d.pos.z < 0 ? 1 : -1) : 1;
      d.pivot.rotation.y = d.open * 1.55 * sign;
      if (d.brace) {
        d.brace.k += ((this.data.flags["braced_" + d.id] ? 1 : 0) - d.brace.k) * Math.min(1, dt * 3);
        d.brace.mesh.position.lerpVectors(d.brace.from, d.brace.to, d.brace.k);
        const c = d.brace.col, w = c.maxX - c.minX, z = c.maxZ - c.minZ, at = d.brace.mesh.position;
        Object.assign(c, { minX: at.x - w / 2, maxX: at.x + w / 2, minZ: at.z - z / 2, maxZ: at.z + z / 2 });
        d.brace.mesh.visible = s !== "broken";
      }
    }
    for (const f of l.anim) f(this.time, dt);
    waterUniforms.uTime.value = this.time;
    if (l.id === "depths" && mode === "PLAY")
      this.hunt.update(dt, this.time, { pos: this.player.pos, forward: this.forward(), speed: this.player.speed, crouching: this.player.crouching, light: this.hands.flashlight.on && this.data.inv.includes("torch") },
        { audio: this.sound.audio, startle: (from) => this.startle(from) });
    else if (l.id === "depths" && mode === "HIDE") for (const c of this.hunt.all) c.update(dt, this.time);
    this.wade(dt);
    this.updateLights(dt);
    if (perf.mobile && (this.cullT -= dt) <= 0) {
      this.cullT = 0.5;
      cullSmall(l.group, this.camera.position, true);
    }
    this.updateView(dt);
  }

  /** loose objects react to the player, the man in the raincoat and cutscene actors */
  private stepClutter(dt: number) {
    const mode = this.mode;
    if (mode !== "PLAY" && mode !== "HIDE" && mode !== "CINE") return;
    const pushers: Pusher[] = [];
    if (mode === "PLAY") pushers.push({ pos: this.player.pos, radius: 0.3, solid: true });
    if (this.killer.active) pushers.push({ pos: this.killer.pos, radius: 0.32 });
    for (const a of this.cineActors) if (a.root.visible && Math.abs(a.root.position.y) < 0.3) pushers.push({ pos: a.root.position, radius: 0.28 });
    const hit = stepProps(this.level.props, this.level.colliders, pushers, dt);
    this.knockT -= dt;
    if (hit && this.knockT <= 0) {
      this.knockT = 0.22;
      this.sound.knock(Math.min(1, hit / 4));
    }
  }

  /** a creature got to her: a jolt and a shove, no damage */
  private startle(from: THREE.Vector3) {
    this.player.shake = 1;
    this.hurtT = 1.2;
    const away = this.player.pos.clone().sub(from).setY(0).setLength(6);
    this.player.vel.copy(away);
  }

  /** ripples where she, and the man with her, touch water */
  private wade(dt: number) {
    if ((this.rippleT -= dt) > 0 || this.mode !== "PLAY") return;
    this.rippleT = 0.22;
    const p = this.player.pos, z = this.level.id;
    const wet = z === "drain" || z === "depths" || this.level.group.children.some((o) => o.userData.puddle && Math.hypot(o.position.x - p.x, o.position.z - p.z) < 1.4);
    if (wet && this.player.speed > 0.4) disturb(p.x, p.z);
    if (this.killer.active && (z === "drain" || z === "depths") && this.killer.speed > 0.4) disturb(this.killer.pos.x, this.killer.pos.z);
  }

  private clockTick(dt: number) {
    const d = this.data, before = d.elapsed;
    d.elapsed += dt;
    if (d.flags.transmitted && !d.flags.transmitted_late) {
      // help is on its way: the sirens creep closer
      if (Math.floor(before / 90) !== Math.floor(d.elapsed / 90)) this.sound.siren(0.015);
      return;
    }
    const marks: [number, string][] = [[DEADLINE * 0.4, "warn1"], [DEADLINE * 0.7, "warn2"], [DEADLINE, "warn3"]];
    for (const [at, key] of marks)
      if (before < at && d.elapsed >= at) {
        this.say(key, 6);
        if (key === "warn1") this.sound.siren(0.02);
        else this.sound.audio.collapse();
      }
  }

  private triggers() {
    const p = this.player.pos, d = this.data;
    if (d.zone === "roof" && !d.flags.confronted && d.flags.saw_cctv && simpReady(d) && Math.hypot(p.x, p.z - 1.5) < 6) this.startConfrontation();
  }

  private updateLights(dt: number) {
    const cam = this.camera.position;
    const expired = this.data.elapsed > DEADLINE;
    const near = this.level.lamps
      .filter((l) => !l.off)
      .map((l) => ({ l, d: l.pos.distanceToSquared(cam) - l.power * 4 }))
      .sort((a, b) => a.d - b.d);
    this.pool.forEach((light, i) => {
      const n = near[i]?.l;
      if (!n) return void (light.intensity = 0);
      light.position.copy(n.pos);
      light.color.set(n.color);
      light.distance = n.range;
      let power = n.power * (expired && this.level.id !== "court" ? 0.7 : 1);
      if (n.flicker && Math.sin(this.time * 17 + n.pos.x) + Math.sin(this.time * 7.3 + n.pos.z) > 1.2) power *= 0.12;
      light.intensity = power;
    });
    this.stunGlow = Math.max(0, this.stunGlow - dt);
    if (this.stunGlow > 0) {
      this.flashLamp.position.copy(cam).addScaledVector(this.forward(), 1.6);
      this.flashLamp.intensity = this.stunGlow * 9;
    } else {
      this.flashLamp.position.copy(cam);
      this.flashLamp.intensity *= Math.exp(-14 * dt);
    }
  }

  private cineLight() {
    const on = this.mode === "CINE" && !this.chase;
    const dim = this.data.zone === "office" || this.data.zone === "flat" || this.data.zone === "lobby" ? 0.45 : 1;
    this.keyLight.intensity = on ? 2.6 * dim : 0;
    this.rimLight.intensity = on ? 4 * dim : 0;
    if (!on) return;
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0), f = this.forward();
    this.keyLight.position.copy(this.camera.position).addScaledVector(right, 0.9).setY(this.camera.position.y + 0.6);
    this.rimLight.position.copy(this.camera.position).addScaledVector(f, 3).addScaledVector(right, -1.4).setY(this.camera.position.y + 1);
  }

  private updateView(dt: number) {
    const live = this.mode === "PLAY" || this.mode === "HIDE";
    const torch = this.data.inv.includes("torch");
    const f = this.hands.flashlight;
    const showHands = this.handsVisible && this.mode === "PLAY" && this.data.zone !== "office";
    this.vm.raise = THREE.MathUtils.clamp(this.vm.raise + (this.camOn ? dt : -dt) * 4.5, 0, 1);
    const inFinder = this.camOn && this.vm.raise > 0.85 && this.mode === "PLAY";
    const fov = inFinder ? 46 : this.settings.fov;
    if (this.mode !== "CINE" && Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 14);
      this.camera.updateProjectionMatrix();
    }
    this.viewfinder.classList.toggle("hidden", !inFinder);
    if (inFinder) {
      const hit = this.framed();
      this.viewfinder.classList.toggle("lock", !!hit);
      this.viewfinder.dataset.text = hit ? this.t("nearEvidence") : "";
    }
    this.handPass.enabled = showHands && !inFinder;
    // the camera needs both hands: the torch is put away while she frames a shot
    this.hands.torch = equipState(torch, this.vm.raise > 0.05);
    this.hands.update(dt, this.camera, { speed: this.player.speed, running: this.player.running, stepPhase: this.player.stepPhase, lampColor: this.hemi.color, lampLevel: 0.4, reduce: this.settings.bob < 0.5 });
    this.vm.update(dt, this.camera, { swing: this.attackT, blocking: this.blocking });
    f.distance = Math.min(this.beamReach(), this.focus ? 1.8 : 7);
    f.update(dt, this.camera, 100);
    // a lamp on the lens would blow out every close-up, so cinematics have their own key and rim
    const lit = torch && f.on && (live || (this.mode === "CINE" && !!this.chase)) && this.data.zone !== "office";
    this.cineLight();
    f.light.visible = lit;
    f.cone.visible = lit && !inFinder;
    f.light.intensity *= this.settings.flashPower * 0.55;

    // HUD
    this.focus = this.mode === "PLAY" && !this.camOn && !this.coop.blocksInteract ? this.findFocus() : null;
    if (this.mode === "HIDE") this.ui.setPrompt("", this.t("leaveHide"));
    else if (this.focus) {
      const a = this.focus, door = this.level.doors[a.id];
      let verb = a.verb;
      if (door && !["office_exit", "flat_exit", "lobby_exit"].includes(a.id)) verb = this.doorState(a.id) === "open" ? "shut" : this.doorState(a.id) === "locked" ? "locked" : "open";
      const label = /^a\d+$/.test(a.label) ? a.label.slice(1) : this.t(a.label);
      this.ui.setPrompt(label, this.t(verb));
    } else this.ui.setPrompt("", "");

    const show = live || (this.mode === "CINE" && !!this.chase);
    this.counter.classList.toggle("hidden", !show || !this.data.inv.includes("camera"));
    if (show) {
      const m = currentMission(this.data);
      const done = m.done(this.data);
      const have = REQUIRED_EVIDENCE.filter((e) => this.data.evidence.includes(e)).length;
      const under = this.data.zone === "drain" || this.data.zone === "depths";
      const key = `${under ? this.data.zone : m.id}|${done.join()}|${have}|${this.settings.language}`;
      if (key !== this.hudKey) {
        this.hudKey = key;
        const n = MISSIONS.indexOf(m) + 1;
        const items = under ? [{ text: this.t(this.data.zone === "drain" ? "chaseRun" : "depthsGoal"), done: false }] : m.items.map((i, j) => ({ text: this.t(i), done: done[j] }));
        this.ui.objective({ id: m.id, title: under ? this.t("e_unknown_below") : `${n}. ${this.t(m.id)}`, desc: "", groups: [{ items }] }, true);
        this.counter.textContent = `📷 ${have}/${REQUIRED_EVIDENCE.length}`;
      }
      this.ui.battery(100, 0, f.on, this.player.stamina, torch);
    }
    this.ui.showHud(show);

    // audio mix follows danger
    const k = this.killer;
    const danger = k.active ? Math.max(0, 1 - k.pos.distanceTo(this.player.pos) / 16) : this.chase ? 0.9 : 0;
    this.sound.update(dt, this.camera, { zone: this.data.zone, danger, chase: k.state === "CHASE" || k.state === "ATTACK" || !!this.chase, hidden: !!this.hiding, playing: live, tired: this.tension.winded * 0.9 + 1 - this.player.stamina });
  }

  /** distance to whatever the torch is pointing at, so close walls do not burn out */
  private beamReach() {
    const ray = new THREE.Ray(this.camera.position, this.forward()), box = new THREE.Box3(), hit = new THREE.Vector3();
    let reach = ray.direction.y < -0.05 ? this.camera.position.y / -ray.direction.y : 12;
    for (const c of this.level.colliders) {
      if (c.off || c.clear) continue;
      box.min.set(c.minX, c.minY, c.minZ);
      box.max.set(c.maxX, c.maxY, c.maxZ);
      if (!box.containsPoint(ray.origin) && ray.intersectBox(box, hit)) reach = Math.min(reach, hit.distanceTo(ray.origin));
    }
    return Math.max(0.6, reach);
  }

  render() {
    if (!this.composer || !this.level) return;
    if (this.settings.quality === "mobile") renderDirect(this.renderer, this.scene, this.camera, this.handPass.enabled ? this.hands.scene : null);
    else this.composer.render();
    if (this.pendingShot) this.grabThumb();
  }

  /** state read by automated tests */
  snapshot() {
    return {
      mode: this.mode, zone: this.data.zone, flags: this.data.flags, evidence: this.data.evidence, clues: this.data.clues, secrets: this.data.secrets,
      mission: currentMission(this.data).id, killer: this.killer.active ? this.killer.state : null, focus: this.focus?.id ?? null,
    };
  }
}
