import { cheats, registerHost, takeLaunch, type QaHost } from "../qa/host";
import { openSecretSettings } from "../qa/open";
import type { Scenario } from "../qa/catalog";
import { Tension } from "../horror/Tension";
import { playCue } from "../horror/cues";
import { journalView } from "../journal/view";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { defaultTouchControls, GameData, Mode, newGameData, Settings, ZoneId } from "./GameState";
import { PORTRAIT_PHONE_QUERY } from "../ui/RotateGate";
import { EventManager } from "./EventManager";
import { Timeline } from "./Timeline";
import { SaveManager } from "../save/SaveManager";
import { AudioManager } from "../audio/AudioManager";
import { loadMaterials } from "../world/Materials";
import { World, Locker } from "../world/World";
import type { Host, Interactable } from "../interactions/Interactable";
import { PlayerController } from "../player/PlayerController";
import { HandRig } from "../player/HandRig";
import { EntityAI } from "../enemy/EntityAI";
import { NavGrid } from "../enemy/Navigation";
import { lineOfSight, type Senses } from "../enemy/Perception";
import { MissionManager } from "../missions/MissionManager";
import { HorrorDirector } from "../horror/HorrorDirector";
import { badEnding, deathSequence, fallSequence, goodEnding, openingSequence } from "../horror/Cinematics";
import { UI, el } from "../ui/UI";
import { cameraPuzzle, codePuzzle, generatorPuzzle } from "../puzzles/Puzzles";
import { itemDef } from "../story/Items";
import { Multiplayer } from "../net/Multiplayer";
import { CoopClient } from "../coop/CoopClient";
import { MOBILE, applyMaterialBudget, cullSmall, isLowPowerTouchDevice, mobilePixelRatio, perf, renderDirect } from "../graphics/quality";
import { disposeCharacterAsset } from "../character/CharacterAsset";
import { ActionName, ENTITY_SYNC_HZ, EntitySnapshot, PlayerUpdate, SharedWorldState } from "../net/protocol";

const ZONE_LOOK: Record<ZoneId, { fog: number; density: number; sky: number; ground: number; amb: number }> = {
  surface: { fog: 0x070b0f, density: 0.033, sky: 0x6c7f92, ground: 0x23201a, amb: 0.42 },
  basement: { fog: 0x050908, density: 0.047, sky: 0x55706a, ground: 0x181412, amb: 0.34 },
  sewer: { fog: 0x030705, density: 0.06, sky: 0x5a7a6a, ground: 0x1c1e18, amb: 0.55 },
};

/** World interactables used by the timed objective locator. Ordered alternatives
 * let the hint point to a drawer before its hidden key becomes visible. */
const QUEST_HINT_TARGETS: Record<string, string[]> = {
  door_gate: ["gate"], at_lobby: ["entrance"], got_closure_report: ["closure_report"], got_floor_plan: ["floor_plan"],
  at_ward: ["ward"], room_101: ["insp_101"], room_102: ["curtain"], room_104: ["insp_104"],
  got_patient07: ["patient07"], saw_scratches: ["scratches"], surf_power: ["fuse_g1", "fuse_g2", "breaker"],
  door_west: ["west"], at_westcorr: ["west", "equip"], tile_lifted: ["tile"], fell: ["tile"], door_fallroom: ["fallroom"],
  at_lab: ["lab"], got_staff_badge: ["staff_badge"], got_evelyn_notes: ["evelyn_notes"], saw_blood: ["bloodtrail"],
  first_reveal: ["body"], got_tape1: ["tape1"], got_access_log: ["access_log"],
  got_maint_key: ["keydrawer", "maint_key"], got_fuse1: ["fuse1"], got_fuse2: ["fuse2"],
  fusebox_open: ["fusebox"], fuses_in: ["fusebox"], power_on: ["drive_belt", "generator"],
  at_security: ["secroom", "terminal"], saw_cameras: ["terminal"], route_released: ["terminal"],
  got_senior_card: ["console", "senior_card"], door_deep: ["deep"], at_reactor: ["processor"],
  got_processor_warning: ["processor_warning"], got_operating_procedure: ["operating_procedure"],
  got_core1: ["core1"], got_core2: ["core2"], got_core3: ["core3"], got_tape2: ["tape2"], processor_started: ["processor"],
  got_sewer_blueprint: ["sewer_blueprint"], got_pump_key: ["secdrawer", "pump_key"],
  got_valve_handle: ["valve_handle"], drained: ["valve"], escaped: ["ladder"],
};

const GRADE = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, distort: { value: 0 }, damage: { value: 0 }, grain: { value: 0.045 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, distort, damage, grain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv, c = uv - .5;
      uv += distort * vec2(sin(uv.y*34.+time*9.)*.012, cos(uv.x*27.+time*7.)*.01);
      uv += c * distort * sin(time*3.) * .09;
      float ab = .0012 + distort*.022;
      vec3 col = vec3(texture2D(tDiffuse, uv + c*ab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - c*ab).b);
      float d = dot(c,c);
      col *= 1. - smoothstep(.18, .62, d) * .72;
      col = mix(col, vec3(col.r*1.1+.09, col.g*.35, col.b*.35), damage * smoothstep(.04,.45,d));
      col += (h(uv*vec2(1731.,977.)+fract(time)) - .5) * grain;
      gl_FragColor = vec4(col, 1.);
    }`,
};

export class Game implements Host {
  data: GameData = newGameData();
  settings: Settings = SaveManager.loadSettings();
  mode: Mode = "LOADING";
  events = new EventManager();
  audio: AudioManager;
  ui: UI;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.04, 120);
  player = new PlayerController();
  hands = new HandRig();
  mp = new Multiplayer();
  /** the whole room moves on: the host swaps in Chapter 2 and keeps this connection */
  onAdvance: ((mp: Multiplayer) => void) | null = null;
  private handedOff = false;
  private coop!: CoopClient;
  private liteFx = el("div", "lite-fx");
  private cullT = 0;
  /** after a player is downed it loses interest for a while, leaving room for a rescue */
  private entityCalm = 0;
  private goodEndingRunning = false;
  private advanceTimer = 0;
  /** co-op progress lives in memory so it never overwrites the single-player save */
  private mpCheckpoint: GameData | null = null;
  private mpWorldReady = false;
  world!: World;
  ai = new EntityAI();
  entitySpawningDisabled = false;
  director: HorrorDirector;
  missions: MissionManager;
  cine: Timeline | null = null;
  distort = 0;
  damage = 0;
  handsVisible = true;
  private navs = {} as Record<ZoneId, NavGrid>;
  /** Entity occupies one zone independently of the authority player's current zone. */
  private entityZone: ZoneId = "surface";
  private lastAuthorityEntityState = "DORMANT";
  renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private ao: GTAOPass | null = null;
  private grade!: ShaderPass;
  private handPass!: RenderPass;
  private hemi = new THREE.HemisphereLight();
  private moon = new THREE.DirectionalLight(0x87a4cc, 0.55);
  private pool: THREE.PointLight[] = [];
  private clock = new THREE.Clock();
  private time = 0;
  private raf = 0;
  private focus: Interactable | null = null;
  private approach: { target: THREE.Vector3; t: number; move: boolean } | null = null;
  private hiding: { locker: Locker; t: number; leaving: number; look: number; lookY: number } | null = null;
  private pendingSave: string | null = null;
  private lastDoc: string | null = null;
  private keypadPress: ((k: string) => void) | null = null;
  private container: HTMLElement;
  private disposed = false;
  private abort = new AbortController();
  private menuT = 0;
  private voiceT = 4;
  private warned = false;
  private questHintElapsed = 0;
  private questHintKey = "";
  private questHintRenderT = 0;
  private questHintNotified = false;
  /** Wall-clock anchor so the two-minute hint works even when FPS is low. */
  private questHintLastWallTime = 0;
  private lampColor = new THREE.Color();
  private lampLevel = 0;
  private basePixelRatio = 1;
  private adaptivePixelScale = 1;
  private frameCostMs = 16.7;
  private adaptiveClock = 0;
  private lastFrameAt = 0;
  readonly debug = new URLSearchParams(location.search).has("debug");
  /** tests drive step() themselves */
  manual = false;
  /** set by the app shell: opens Chapter Selection */
  onChapters?: () => void;
  /** set by the app shell: starts Chapter 2 after the good ending (single player) */
  onNextChapter?: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.ui = new UI(container);
    this.ui.setLanguage(this.settings.language);
    this.ui.mobileControls.setConfig(this.settings.mobileControls);
    this.ui.mobileControls.onMove = (x, y) => {
      if (this.mode !== "PLAYING") {
        this.player.touchMove.set(0, 0);
        return;
      }
      this.player.touchMove.set(x, y);
    };
    this.ui.mobileControls.onAutoRun = (enabled) => {
      this.player.autoRun = enabled && this.mode === "PLAYING";
    };
    this.ui.mobileControls.onHold = (code, down) => {
      if (down && this.mode === "PLAYING") this.player.keys.add(code);
      else this.player.keys.delete(code);
    };
    this.ui.mobileControls.onLook = (dx, dy) => {
      if (this.mode === "PLAYING" && !this.approach) this.player.look(dx, dy, this.settings.sensitivity);
      else if (this.mode === "HIDING" && this.hiding) {
        this.hiding.look = THREE.MathUtils.clamp(this.hiding.look - dx * 0.0016 * this.settings.sensitivity, -0.55, 0.55);
        this.hiding.lookY = THREE.MathUtils.clamp(this.hiding.lookY - dy * 0.0016 * this.settings.sensitivity, -0.35, 0.35);
      }
    };
    this.ui.mobileControls.onAction = (action) => {
      if (action === "interact") { if (this.mode === "HIDING") this.leaveHiding(); else if (this.mode === "PLAYING") this.interact(); }
      else if (action === "flashlight" && (this.mode === "PLAYING" || this.mode === "HIDING")) this.toggleLight();
      else if (action === "jump" && this.mode === "PLAYING") {
        this.player.keys.add("Space");
        window.setTimeout(() => this.player.keys.delete("Space"), 140);
      }
      else if (action === "inventory" && this.mode === "PLAYING") this.openInventory();
      else if (action === "reload" && this.mode === "PLAYING") this.reload();
      else if (action === "pause" && (this.mode === "PLAYING" || this.mode === "HIDING")) this.pause();
    };
    this.mp.onLost = () => {
      this.mpWorldReady = false;
      this.ui.toast("Connection to the server was lost.");
      this.showMenu();
    };
    this.mp.onWorldState = (state) => {
      if (this.mpWorldReady) this.applySharedWorld(state);
    };
    this.mp.onConnectionStatus = (status) => {
      this.ui.toast(status === "reconnecting" ? "Connection interrupted — reconnecting…" : "Connection restored.");
    };
    this.mp.onChapterAdvance = () => this.startTeamEnding();
    const game = this;
    this.coop = new CoopClient({
      mp: () => (game.mpWorldReady ? game.mp : null),
      container,
      camera: this.camera,
      player: this.player,
      audio: () => game.audio,
      language: () => game.settings.language,
      touch: () => game.isTouchDevice(),
      zone: () => game.data.zone,
      colliders: () => game.world.zones[game.data.zone].colliders,
      playing: () => game.mode === "PLAYING",
      chatOpen: () => game.ui.isChatOpen,
      flashlightOn: () => game.flashlight.on && game.data.battery > 0,
      threatPos: () => (game.ai.model.root.visible ? game.ai.pos : null),
      get stagger() {
        return game.mp.entityAuthority ? (sec: number) => game.ai.stun(sec) : null;
      },
      // the room forwards co-op noise to whoever simulates the entity
      noise: () => {},
      onDown: () => game.coopDown(),
      onRise: () => game.coopRise(),
      onDeath: () => game.coopDeath(),
      toast: (msg) => game.ui.toast(msg),
    });
    this.mp.onEntityOwner = () => this.refreshEntityAuthority();
    this.mp.onEntitySpawningDisabled = (disabled) => this.applyEntitySpawningDisabled(disabled);
    this.mp.onChatHistory = (messages) => {
      this.ui.showChatHistory(messages);
    };
    this.mp.onChatMessage = (message) => this.ui.appendChatMessage(message);
    this.ui.onChatSend = (text) => this.mp.sendChat(text);
    this.ui.onChatOpen = () => {
      this.player.keys.clear();
      this.unlock();
    };
    this.ui.onChatClose = () => {
      if (this.mode === "PLAYING" || this.mode === "HIDING") this.lock();
    };
    this.mp.onEntityState = (state) => {
      if (this.mp.active && !this.mp.entityAuthority)
        this.ai.applySnapshot(state, 1 / ENTITY_SYNC_HZ, performance.now() / 1000, this.camera.position);
    };
    this.mp.onEntityEvent = (event) => {
      if (event.event === "spot") {
        this.audio.shriek(this.ai.pos.clone().setY(2));
        this.audio.stinger();
        this.ui.subtitle(event.targetId === this.mp.sessionId ? "It has seen me!" : "It has spotted another player.", 2);
      } else if (event.event === "catch") {
        // the room has already put the victim down; the entity backs off
        if (this.mp.entityAuthority) {
          this.entityCalm = 7;
          this.ai.disengage();
        }
      } else if (event.event === "hide" && this.mp.entityAuthority && typeof event.x === "number" && typeof event.z === "number") {
        this.ai.playerHidAt(new THREE.Vector3(event.x, 0, event.z), event.targetId);
      }
    };
    this.mp.onEntityNoise = (noise) => {
      if (this.mp.entityAuthority && noise.zone === this.entityZone)
        this.ai.hear(new THREE.Vector3(noise.x, 0, noise.z), noise.radius);
    };
    this.audio = new AudioManager(this.settings);
    this.director = new HorrorDirector(this);
    this.missions = new MissionManager(
      () => this.data,
      () => { this.audio.confirm(); this.ui.objective(this.missions.view(), true); },
      (title) => {
        this.audio.confirm();
        this.ui.toast("NEW OBJECTIVE — " + title);
        this.ui.objective(this.missions.view(), true);
        this.requestSave("mission " + title);
      },
    );
  }

  get playerPos() {
    return this.player.pos;
  }
  isRunning() {
    return this.player.running;
  }

  async init() {
    this.ui.loading(0, "Loading textures…");
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: this.settings.quality !== "mobile" && !this.isLowPowerTouchDevice(), powerPreference: "high-performance" });
    } catch {
      this.ui.open("loading", el("div", "panel center", "<h2>WebGL 2 is required</h2><p>Enable hardware acceleration in Chrome and reload.</p>"));
      return;
    }
    const r = this.renderer;
    if (this.disposed) return;
    r.domElement.className = "view";
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.prepend(r.domElement);
    r.domElement.after(this.liteFx);
    await loadMaterials((p) => this.ui.loading(p * 0.6, "Loading textures…"));
    if (this.disposed) return;
    this.ui.loading(0.65, "Rigging hands…");
    try {
      await this.hands.load();
    } catch (err) {
      console.error("Hand model failed to load", err);
      this.ui.toast("Hand model failed to load — continuing without it.");
    }
    this.ui.loading(0.75, "Building the hospital…");
    await new Promise((res) => setTimeout(res, 30));
    if (this.disposed) return;
    this.world = new World(this, this.settings.language);
    this.scene.add(this.world.root);
    this.ui.loading(0.9, "Something is waking up…");
    await new Promise((res) => setTimeout(res, 30));
    this.scene.add(this.ai.model.root);
    this.scene.add(this.mp.group);
    this.ai.model.root.visible = false;
    this.ai.model.onFootfall = () => this.footfall();
    this.ai.onSpot = (targetId) => {
      if (this.mp.active) this.mp.sendEntityEvent("spot", targetId);
      else {
        this.audio.shriek(this.ai.pos.clone().setY(2));
        this.audio.stinger();
        this.ui.subtitle("It has seen me!", 2);
      }
    };
    this.ai.onCatch = (targetId) => {
      if (this.mp.active) this.mp.sendEntityEvent("catch", targetId);
      else this.caught();
    };
    this.navs.surface = new NavGrid(this.world.zones.surface.colliders, -24, 24, -33, 41);
    this.navs.basement = new NavGrid(this.world.zones.basement.colliders, 68, 163, -19, 7);
    this.navs.sewer = new NavGrid(this.world.zones.sewer.colliders, 175, 214, -43, 7);
    for (const n of Object.values(this.navs)) n.doorState = (id) => this.world.doors[id].state;

    this.scene.background = new THREE.Color(0x05080b);
    this.scene.fog = new THREE.FogExp2(0x05080b, 0.04);
    this.scene.add(this.hemi, this.moon, this.moon.target);
    this.moon.position.set(-14, 20, 36);
    this.moon.target.position.set(0, 0, 14);
    for (let i = 0; i < 7; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 9, 1.6);
      this.pool.push(l);
      this.scene.add(l);
    }
    const f = this.hands.flashlight;
    this.scene.add(f.light, f.target, f.cone);

    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.handPass = new RenderPass(this.hands.scene, this.camera);
    this.handPass.clear = false;
    this.handPass.clearDepth = true;
    this.composer.addPass(this.handPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), 0.34, 0.45, 0.92);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GRADE);
    this.composer.addPass(this.grade);

    this.bindInput();
    this.applySettings();
    this.showMenu();
    // handle for the browser tests
    (window as any).__tls = this;
    this.unregisterQa = registerHost(this.qaHost());
    const scenario = takeLaunch(1);
    if (scenario) this.qaRun(scenario);
    document.addEventListener("visibilitychange", () => {
      this.questHintLastWallTime = performance.now();
    }, { signal: this.abort.signal });
    this.loop(performance.now());
  }

  dispose() {
    this.unregisterQa?.();
    this.disposed = true;
    clearTimeout(this.advanceTimer);
    this.coop.dispose();
    this.audio.stopVoice();
    if (this.handedOff) this.mp.detach();
    else this.mp.leave();
    disposeCharacterAsset();
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    delete (window as any).__tls;
    void this.audio.ctx?.close();
    this.container.replaceChildren();
  }

  applySettings() {
    const s = this.settings, r = this.renderer;
    // Keep the horror lighting and material response, but cap expensive render targets on phones.
    const touch = this.isTouchDevice();
    const lowPower = this.isLowPowerTouchDevice();
    const q = lowPower && s.quality === "high" ? "medium" : s.quality;
    const mobile = q === "mobile";
    perf.mobile = mobile;
    this.basePixelRatio = this.resolutionPixelRatio();
    this.adaptivePixelScale = 1;
    this.frameCostMs = 16.7;
    this.adaptiveClock = 0;
    r.setPixelRatio(this.basePixelRatio);

    const shadow = this.hands.flashlight.light.shadow;
    const size = q === "low" ? 512 : q === "medium" ? (touch ? 512 : 1024) : (touch ? 1024 : 2048);
    const shadowsOn = !mobile && !(touch && q === "low");
    const recompile = r.shadowMap.enabled !== shadowsOn;
    r.shadowMap.enabled = shadowsOn;
    this.hands.flashlight.light.castShadow = shadowsOn;
    if (shadow.mapSize.x !== size) {
      shadow.mapSize.set(size, size);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.bloom.enabled = q !== "low" && !mobile;
    this.pool.forEach((l, i) => (l.visible = !mobile || i < MOBILE.lamps.ch1));
    this.camera.far = mobile ? MOBILE.far.ch1 : 120;
    applyMaterialBudget([this.scene, this.hands.scene], mobile, recompile);
    this.liteFx.classList.toggle("on", mobile);
    this.cullT = 0;
    if (!mobile && this.world) for (const z of Object.values(this.world.zones)) cullSmall(z.group, this.camera.position, false);
    if (q === "high" && !this.ao) {
      try {
        this.ao = new GTAOPass(this.scene, this.camera);
        this.ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 0.6, samples: 12 });
        this.ao.blendIntensity = 0.85;
        this.composer.insertPass(this.ao, 1);
      } catch {
        this.ao = null;
      }
    }
    if (this.ao) this.ao.enabled = q === "high";
    r.toneMappingExposure = 1.15 * s.brightness;
    this.camera.fov = s.fov;
    this.resize();
    this.audio.applyVolumes();
    this.ui.setLanguage(s.language);
    this.world?.setLanguage(s.language);
    this.ui.mobileControls.setConfig(s.mobileControls);
    this.container.style.setProperty("--ui-scale", String(s.uiScale));
    if (!s.questHints) this.ui.hideQuestLocator();
    if (this.mode !== "MENU" && this.mode !== "LOADING" && this.mode !== "ENDING") {
      this.ui.objective(this.missions.view());
      this.ui.battery(this.data.battery, this.data.inv.filter((i) => i.startsWith("battery")).length, this.flashlight.on, this.player.stamina);
      this.ui.setPrompt("", "");
    }
    SaveManager.saveSettings(s);
  }

  private resolutionPixelRatio() {
    if (this.settings.quality === "mobile") return mobilePixelRatio();
    const targetHeight: Record<Settings["resolution"], number> = { "4k": 2160, "2k": 1440, "1080p": 1080, "720p": 720 };
    const cssWidth = this.container.clientWidth || window.innerWidth || 1;
    const cssHeight = this.container.clientHeight || window.innerHeight || 1;
    const maxTextureSize = this.renderer.capabilities.maxTextureSize || 4096;
    // Render to the selected output height even when the display DPR is lower.
    // GPU texture limits and the adaptive scaler remain the safety ceilings.
    const requestedRatio = targetHeight[this.settings.resolution] / cssHeight;
    const hardwareRatio = maxTextureSize / Math.max(cssWidth, cssHeight);
    return Math.max(0.5, Math.min(requestedRatio, hardwareRatio));
  }

  private ratioFloor() {
    return this.settings.quality === "mobile" ? MOBILE.minRenderScale * Math.min(devicePixelRatio || 1, 1) : 0.55;
  }

  private resize() {
    const w = this.container.clientWidth || innerWidth, h = this.container.clientHeight || innerHeight;
    this.basePixelRatio = this.resolutionPixelRatio();
    const ratio = Math.max(this.ratioFloor(), this.basePixelRatio * this.adaptivePixelScale);
    this.renderer.setPixelRatio(ratio);
    this.composer.setPixelRatio(ratio);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
  }

  // ---------------- input ----------------
  private bindInput() {
    const signal = this.abort.signal;
    addEventListener("resize", () => this.resize(), { signal });
    matchMedia(PORTRAIT_PHONE_QUERY).addEventListener("change", (e) => {
      if (e.matches) this.pause();
    }, { signal });
    addEventListener("keydown", (e) => this.keydown(e), { signal });
    addEventListener("keyup", (e) => this.player.keys.delete(e.code), { signal });
    addEventListener("blur", () => this.player.keys.clear(), { signal });
    addEventListener("mousemove", (e) => {
      if (document.pointerLockElement !== this.renderer.domElement) return;
      if (this.mode === "PLAYING" && !this.approach) this.player.look(e.movementX, e.movementY, this.settings.sensitivity);
      if (this.mode === "HIDING" && this.hiding) {
        this.hiding.look = THREE.MathUtils.clamp(this.hiding.look - e.movementX * 0.0016 * this.settings.sensitivity, -0.55, 0.55);
        this.hiding.lookY = THREE.MathUtils.clamp(this.hiding.lookY - e.movementY * 0.0016 * this.settings.sensitivity, -0.35, 0.35);
      }
    }, { signal });
    this.renderer.domElement.addEventListener("mousedown", () => {
      if (this.cine && this.data.flags.__intro) return this.cine.skip();
      if (this.mode === "PLAYING" || this.mode === "HIDING") this.lock();
    }, { signal });
    this.renderer.domElement.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" && this.cine && this.data.flags.__intro) this.cine.skip();
    }, { signal });
    document.addEventListener("pointerlockchange", () => {
      if (!this.isTouchDevice() && !document.pointerLockElement && !this.debug && !this.ui.isChatOpen && (this.mode === "PLAYING" || this.mode === "HIDING")) this.pause();
    }, { signal });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && (this.mode === "PLAYING" || this.mode === "HIDING")) this.pause();
    }, { signal });
  }

  private isTouchDevice() {
    return (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0) || (typeof window !== "undefined" && "ontouchstart" in window);
  }

  private isLowPowerTouchDevice() {
    if (!this.isTouchDevice() || typeof navigator === "undefined") return false;
    const device = navigator as Navigator & { deviceMemory?: number };
    const memory = device.deviceMemory ?? 8;
    const cores = navigator.hardwareConcurrency ?? 8;
    return memory <= 4 || cores <= 6 || Math.min(screen.width, screen.height) <= 430;
  }

  private lock() {
    if (this.debug || this.isTouchDevice() || document.pointerLockElement) return;
    try {
      const p = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => this.ui.toast("Click the view to capture the mouse."));
    } catch { /* needs a user gesture */ }
  }
  private unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private keydown(e: KeyboardEvent) {
    const c = e.code;
    if (this.mp.active && c === "KeyM" && !e.repeat && !this.ui.isChatOpen && ["PLAYING", "HIDING", "PAUSED"].includes(this.mode)) {
      this.ui.pressVoice();
      return;
    }
    if (this.mp.active && c === "Enter" && ["PLAYING", "HIDING", "PAUSED"].includes(this.mode)) {
      e.preventDefault();
      this.player.keys.clear();
      if (this.ui.isChatOpen) this.ui.closeChat();
      else this.ui.openChat();
      return;
    }
    if (["Tab", "Space"].includes(c) || (e.ctrlKey && this.mode === "PLAYING")) e.preventDefault();
    if (e.repeat) return;
    if (this.mode === "PLAYING" || this.mode === "HIDING") this.player.keys.add(c);
    switch (this.mode) {
      case "PLAYING":
        if (c === "KeyE") this.interact();
        else if (c === "KeyF") this.toggleLight();
        else if (c === "KeyR") this.reload();
        else if (c === "Tab" || c === "KeyI") this.openInventory();
        else if (c === "Escape" || c === "KeyP") this.pause();
        break;
      case "HIDING":
        if (c === "KeyF") this.toggleLight();
        else if (c === "KeyE" || c === "KeyW") this.leaveHiding();
        else if (c === "Escape" || c === "KeyP") this.pause();
        break;
      case "INVENTORY":
        if (c === "Tab" || c === "KeyI" || c === "Escape" || (c === "KeyE" && this.lastDoc)) this.resume();
        break;
      case "PUZZLE":
        if (c === "Escape") this.resume();
        else if (this.keypadPress && /^(Digit|Numpad)\d$/.test(c)) this.keypadPress(c.slice(-1));
        break;
      case "PAUSED":
        if (c === "Escape" || c === "KeyP") this.resume();
        break;
    }
  }

  // ---------------- menus ----------------
  showMenu() {
    this.goodEndingRunning = false;
    this.mpWorldReady = false;
    this.ui.setChatAvailable(false);
    this.ui.clearChat();
    this.mp.leave();
    this.mpCheckpoint = null;
    this.unlock();
    this.mode = "MENU";
    this.cine = null;
    this.director.reset();
    this.hands.stop();
    this.data = newGameData();
    this.data.zone = "basement"; // a dark corridor as the living menu backdrop
    this.data.flags.power_on = false;
    this.world.sync();
    this.hiding = null;
    this.distort = this.damage = 0;
    this.ui.fade(0);
    this.ui.clearText();
    this.ui.showHud(false);
    this.ui.mainMenu({
      hasSave: !!SaveManager.loadGame(),
      // a suggestion only: nothing changes unless the player taps it
      phoneTip: this.settings.quality !== "mobile" && isLowPowerTouchDevice()
        ? () => { this.settings.quality = "mobile"; this.applySettings(); this.showMenu(); }
        : undefined,
      endings: SaveManager.endings(),
      newGame: () => this.newGame(),
      cont: () => this.loadCheckpoint(),
      chapters: this.onChapters ?? undefined,
      multiplayer: () => this.openMultiplayer(),
      settings: () => this.openSettings(() => this.showMenu()),
      credits: () => this.ui.credits(() => this.showMenu()),
      exit: () => {
        window.close();
        this.ui.open("loading", el("div", "panel center", "<h2>You can close this tab now.</h2><p>The night shift will wait.</p>"));
        this.ui.modal.onclick = () => { this.ui.modal.onclick = null; this.showMenu(); };
      },
    });
  }

  private openSettings(back: () => void) {
    // Closing team chat prevents its overlay from intercepting settings controls.
    this.ui.closeChat(false);
    this.ui.settings(
      this.settings,
      () => this.applySettings(),
      back,
      () => SaveManager.resetAll(),
      () => this.openTouchEditor(() => this.openSettings(back)),
      () => this.openSettings(back),
      openSecretSettings,
    );
  }

  private openTouchEditor(back: () => void) {
    const show = () => this.ui.touchEditor(
      this.settings,
      () => this.applySettings(),
      back,
      () => {
        const enabled = this.settings.mobileControls.enabled;
        this.settings.mobileControls = structuredClone(defaultTouchControls);
        this.settings.mobileControls.enabled = enabled;
        this.applySettings();
        show();
      },
    );
    show();
  }

  private openMultiplayer() {
    this.ui.multiplayer({
      join: (name, code) => this.joinMultiplayer(name, code),
      back: () => {
        this.mp.leave();
        this.showMenu();
      },
    });
  }

  /** Co-op session: progression is shared; new arrivals use the first player as their room spawn anchor. */
  async joinMultiplayer(name: string, code: string) {
    this.audio.init();
    this.mpWorldReady = false;
    this.ui.clearChat();
    const spawn = await this.mp.join(name, code);
    this.goodEndingRunning = false;
    // the room is already past the hospital: go straight to where the others are
    if (this.mp.chapter === 2) return this.handOff();
    this.applyEntitySpawningDisabled(this.mp.entitySpawningDisabled);
    this.ui.setChatAvailable(true);
    this.ui.setVoice(this.mp.voice, (id) => this.mp.playerName(id));
    const data = newGameData();
    data.pos = [spawn.x, spawn.z];
    data.zone = spawn.zone;
    data.yaw = spawn.yaw;
    this.mpCheckpoint = JSON.parse(JSON.stringify(data));
    this.startFrom(data, true);
    this.ai.authority = this.mp.entityAuthority;
    this.prepareEntityAuthority();
    if (!this.mp.entityAuthority)
      this.ai.applySnapshot(this.mp.latestEntityState, 1 / ENTITY_SYNC_HZ, performance.now() / 1000, this.camera.position);
    // Apply the complete server-assigned facing direction after startFrom resets the camera.
    this.player.pitch = spawn.pitch;
    this.player.applyCamera(this.camera, 0, true);
    // Mark ready before applying the cached snapshot so a world:state arriving
    // between join completion and this point cannot be dropped by the callback.
    this.mpWorldReady = true;
    this.applySharedWorld(this.mp.worldState);
    this.flashlight.on = true;
    this.mode = "PLAYING";
    this.ui.showHud(true);
    this.ui.objective(this.missions.view(), true);
    this.lock();
  }

  private entityPatrol(zone: ZoneId): [number, number][] {
    if (zone === "basement") return [[84, -6], [100, -6], [114, -6], [127, -6], [116, -12], [106, -11], [96, -11], [86, -11], [109, 0], [124, 0]];
    if (zone === "sewer") return [[185, -24], [185, -40], [196, -40], [208, -40]];
    return [[-22, -30], [-17, -27], [-10, -23], [-3, -17], [3, -10], [10, -18], [18, -24]];
  }

  private prepareEntityAuthority() {
    if (!this.world || !this.navs.surface) return;
    const snapshot = this.mp.latestEntityState;
    const zone = snapshot.zone ?? this.data.zone;
    this.entityZone = zone;
    this.lastAuthorityEntityState = snapshot.state;
    const doors = Object.values(this.world.doors).filter((door) => door.zone === zone);
    this.ai.prepareAuthority(this.navs[zone], this.world.zones[zone].colliders, doors, this.entityPatrol(zone));
    this.ai.applySnapshot(snapshot, 1 / ENTITY_SYNC_HZ, performance.now() / 1000, this.camera.position);
  }

  private refreshEntityAuthority() {
    const next = !this.mp.active || this.mp.entityAuthority;
    if (this.ai.authority === next) return;
    this.ai.authority = next;
    if (next) this.prepareEntityAuthority();
    else if (this.mp.active)
      this.ai.applySnapshot(this.mp.latestEntityState, 1 / ENTITY_SYNC_HZ, performance.now() / 1000, this.camera.position);
  }

  private entitySenses(): Senses[] {
    const senses: Senses[] = [];
    if (this.data.zone === this.entityZone && !this.coop.isDown && this.mode !== "GAME_OVER") {
      senses.push({
        playerId: this.mp.sessionId || "local",
        playerPos: this.player.pos.clone(),
        eyeHeight: this.player.eye + this.player.height,
        crouching: this.player.crouching,
        running: this.player.running,
        flashlight: this.flashlight.on && this.data.battery > 0,
        aim: this.forward().clone(),
        hidden: !!this.hiding,
      });
    }
    if (this.mp.active) {
      for (const { id, player } of this.mp.teamPlayers) {
        if (id === this.mp.sessionId || !player.connected || player.cond !== "up" || player.zone !== this.entityZone) continue;
        const aim = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.yaw, 0, "YXZ"));
        senses.push({
          playerId: id,
          playerPos: new THREE.Vector3(player.x, player.y, player.z),
          eyeHeight: player.y + (player.crouch ? 1.05 : 1.66),
          crouching: player.crouch,
          running: player.running,
          flashlight: player.flashlight,
          aim,
          hidden: player.hidden,
        });
      }
    }
    if (!senses.length) {
      senses.push({
        playerId: "", playerPos: this.ai.lastSeen.clone(), eyeHeight: 1.6,
        crouching: true, running: false, flashlight: false,
        aim: new THREE.Vector3(0, 0, -1), hidden: true,
      });
    }
    if (this.entityCalm > 0) for (const s of senses) { s.hidden = true; s.flashlight = false; }
    return senses;
  }

  private entitySnapshot(): EntitySnapshot {
    return {
      zone: this.entityZone,
      x: this.ai.pos.x, z: this.ai.pos.z, facing: this.ai.facing, speed: this.ai.speed,
      state: this.ai.state, targetId: this.ai.targetId, seesPlayer: this.ai.seesPlayer,
      lastSeenX: this.ai.lastSeen.x, lastSeenZ: this.ai.lastSeen.z,
    };
  }

  private stepSharedEntity(dt: number) {
    if (!this.mp.active || !this.mp.entityAuthority || this.mode === "MENU" || this.mode === "ENDING") return;
    if (this.ai.state === "SCRIPTED" && this.lastAuthorityEntityState !== "SCRIPTED") this.entityZone = this.data.zone;
    this.lastAuthorityEntityState = this.ai.state;
    this.ai.update(dt, performance.now() / 1000, this.entitySenses(), this.camera.position);
    this.ai.model.root.visible = this.entityZone === this.data.zone && this.ai.state !== "DORMANT";
    this.mp.publishEntityState(this.entitySnapshot());
  }

  private sharedWorldSnapshot(): SharedWorldState {
    return {
      flags: { ...this.data.flags },
      inventory: [...this.data.inv],
      consumed: [],
      doors: { ...this.data.doors },
    };
  }

  /** Apply the room's canonical progression without importing another player's position or save. */
  private applySharedWorld(shared: SharedWorldState) {
    if (!this.mp.active || !this.world) return;
    let changed = false;
    for (const [flag, value] of Object.entries(shared.flags)) {
      if (value === true && !this.data.flags[flag]) {
        this.data.flags[flag] = true;
        changed = true;
      }
    }
    if (shared.consumed.length) {
      const consumed = new Set(shared.consumed);
      const inventory = this.data.inv.filter((id) => !consumed.has(id));
      if (inventory.length !== this.data.inv.length) {
        this.data.inv = inventory;
        changed = true;
      }
    }
    for (const id of shared.inventory) {
      if (!this.data.inv.includes(id)) {
        this.data.inv.push(id);
        changed = true;
      }
    }
    for (const [id, state] of Object.entries(shared.doors)) {
      if (this.data.doors[id] !== state) {
        this.data.doors[id] = state;
        changed = true;
      }
    }
    if (!changed) return;
    // Do not call world.sync() here: it resets local hiding/locker state. Doors
    // animate toward their shared state through World.update(), while item
    // visibility is refreshed independently.
    this.world.syncShared();
    this.missions.refresh();
    this.ui.objective(this.missions.view());
    // A checkpoint in co-op is shared progression, but each player keeps their own position.
    if (this.mpCheckpoint) {
      const copy: GameData = JSON.parse(JSON.stringify(this.data));
      copy.pos = [...this.mpCheckpoint.pos];
      copy.yaw = this.mpCheckpoint.yaw;
      copy.zone = this.mpCheckpoint.zone;
      copy.checkpoint = this.mpCheckpoint.checkpoint;
      this.mpCheckpoint = copy;
    }
  }

  private localUpdate(): PlayerUpdate {
    const h = this.hands.busy ? this.hands.current : "none";
    let action: ActionName = h === "pickup" || h === "drawer" ? "pickup" : h === "valve" || h === "climb" ? "push"
      : h === "door" || h === "keyboard" || h === "reach" ? "interact" : "";
    if (this.mode === "PUZZLE") action = "interact";
    return {
      x: this.player.pos.x, z: this.player.pos.z, y: this.player.height, yaw: this.player.yaw, pitch: this.player.pitch,
      zone: this.data.zone, crouch: this.player.crouching, flashlight: this.flashlight.on && this.data.battery > 0,
      action: this.coop.isReviving ? "kneel" : action, running: this.player.running, downed: this.mode === "GAME_OVER" || h === "death", hidden: this.mode === "HIDING" || (!!this.cine && h !== "death"),
      danger: this.coop.danger,
    };
  }

  newGame() {
    this.goodEndingRunning = false;
    this.mpWorldReady = false;
    this.mp.leave();
    this.mpCheckpoint = null;
    this.audio.init();
    SaveManager.clearGame();
    this.startFrom(newGameData(), false);
    this.questHintElapsed = 0;
    this.questHintKey = "";
    this.questHintRenderT = 0;
    this.questHintNotified = false;
    this.ui.hideQuestLocator();
    this.data.flags.__intro = true;
    this.mode = "CUTSCENE";
    this.cine = openingSequence(this);
    this.ui.showHud(false);
    this.lock();
  }

  private startFrom(data: GameData, snap: boolean) {
    this.ui.close();
    this.ui.fade(0);
    this.ui.clearText();
    this.data = data;
    this.questHintElapsed = 0;
    this.questHintKey = "";
    this.questHintRenderT = 0;
    this.questHintNotified = false;
    this.ui.hideQuestLocator();
    this.cine = null;
    this.director.reset();
    this.tension.reset();
    this.hands.stop();
    this.handsVisible = true;
    this.approach = this.hiding = null;
    this.pendingSave = null;
    this.distort = this.damage = 0;
    this.player.vel.set(0, 0, 0);
    this.player.shake = 0;
    this.player.stamina = 1;
    this.player.keys.clear();
    this.world.sync();
    this.missions.reset();
    this.ai.aggression = 1;
    if (snap) this.teleport(data.zone, data.pos[0], data.pos[1], data.yaw);
  }

  loadCheckpoint() {
    // restarting is not a way out of the downed state
    if (this.mp.active && this.coop.isDown) return this.resume();
    if (this.mp.active) this.coop.respawn();
    this.audio.init();
    let d = SaveManager.loadGame();
    if (this.mp.active && this.mpCheckpoint) {
      // In co-op the checkpoint is the exact room spawn assigned on join.
      // This also preserves a late joiner's zone and avoids resetting them to a lobby slot.
      d = JSON.parse(JSON.stringify(this.mpCheckpoint)) as GameData;
    }
    if (!d) return this.newGame();
    delete d.flags.__intro;
    this.startFrom(d, true);
    this.flashlight.on = true;
    this.mode = "PLAYING";
    this.ui.showHud(true);
    this.ui.objective(this.missions.view());
    this.lock();
  }

  pause() {
    if (this.mode !== "PLAYING" && this.mode !== "HIDING") return;
    this.mode = "PAUSED";
    this.ui.hideQuestLocator();
    this.player.keys.clear();
    this.unlock();
    const show = () => this.ui.pause({
      resume: () => this.resume(),
      restart: () => this.loadCheckpoint(),
      settings: () => this.openSettings(show),
      menu: () => this.showMenu(),
    });
    show();
  }

  resume() {
    this.ui.close();
    this.keypadPress = null;
    this.lastDoc = null;
    this.audio.stopVoice();
    this.mode = this.hiding ? "HIDING" : "PLAYING";
    this.player.keys.clear();
    this.clock.getDelta();
    this.lock();
  }

  private openJournal() {
    const show = () => {
      this.mode = "INVENTORY";
      this.ui.open("dim-bg", journalView({
        source: { chapter: 1, data: this.data }, lang: this.settings.language, close: () => this.resume(),
        onFlag: (flag) => {
          this.data.flags[flag] = true;
          const saved = this.mp.active ? null : SaveManager.loadGame();
          if (saved) { saved.flags[flag] = true; SaveManager.saveGame(saved); }
        },
      }));
    };
    show();
  }

  readonly tension = new Tension();
  // ---------------- QA test session (see src/qa) ----------------
  private unregisterQa?: () => void;

  private qaRun(s: Extract<Scenario, { chapter: 1 }>) {
    if (s.action === "opening") return this.newGame();
    this.audio.init();
    const data = s.data();
    SaveManager.saveGame(data);
    this.startFrom(data, true);
    this.flashlight.on = true;
    this.mode = "PLAYING";
    this.ui.showHud(true);
    this.ui.objective(this.missions.view());
    if (!s.action) this.lock();
    if (s.action === "fall") this.cinematic(fallSequence(this));
    else if (s.action === "death") {
      this.ai.pos.copy(this.player.pos).add(this.forward().setY(0).multiplyScalar(1.6)).setY(0);
      this.cinematic(deathSequence(this));
    } else if (s.action === "badEnding") this.cinematic(badEnding(this));
    else if (s.action === "goodEnding") this.climb();
  }

  private qaHost(): QaHost {
    return {
      chapter: 1,
      inRoom: () => this.mp.active,
      language: () => this.settings.language,
      setLanguage: (l) => { this.settings.language = l; this.applySettings(); },
      data: () => this.mode === "MENU" ? SaveManager.loadGame() : { ...this.data, pos: [this.player.pos.x, this.player.pos.z], yaw: this.player.yaw },
      info: () => [["mode", this.mode], ["zone", this.data.zone], ["pos", `${this.player.pos.x.toFixed(1)}, ${this.player.pos.z.toFixed(1)}`], ["entity", this.ai.state], ["battery", String(Math.round(this.data.battery))]],
      waypoints: () => ([["gate", "surface", 0, 28.5], ["lobby", "surface", 0, 7], ["ward", "surface", 0, -6], ["collapse", "basement", 101, 3.2], ["lab", "basement", 106, -6], ["security", "basement", 92, -6], ["processor", "basement", 141, -6], ["sewer", "sewer", 200, 4.5]] as const)
        .map(([id, zone, x, z]) => ({ id, go: () => {
          if (this.mode === "MENU") return;
          this.ui.close();
          this.cine = null;
          this.hiding = null;
          this.hands.stop();
          this.ai.despawn();
          this.teleport(zone, x, z, 0);
          this.mode = "PLAYING";
          this.ui.showHud(true);
        } })),
      tool: (name) => {
        if (this.mode === "MENU") return false;
        if (name === "skip") { if (!this.cine) return false; this.cine.skip(); return true; }
        if (name === "heal") { this.damage = 0; this.player.stamina = 1; }
        else if (name === "hurt" || name === "critical") { this.damage = name === "hurt" ? 0.5 : 0.95; this.player.shake = 1; }
        else if (name === "die") { const god = cheats.god; cheats.god = false; this.ui.close(); this.caught(); cheats.god = god; }
        else if (name === "battery") this.data.battery = 100;
        else if (name === "lowBattery") this.data.battery = 8;
        else if (name === "reset") this.loadCheckpoint();
        else return false; // the torch is her own gear in this chapter: it cannot be taken away
        return true;
      },
      fx: (name, on) => {
        if (name === "overlay") this.container.classList.toggle("qa-no-overlay", !on);
        else if (name === "bloom") this.bloom.enabled = on;
        else this.qaNoFog = !on;
      },
      entity: {
        disabled: () => this.entitySpawningDisabled,
        canControl: () => !this.mp.active || this.mp.entityAuthority,
        set: (v) => this.setEntitySpawningDisabled(v),
      },
    };
  }

  private qaNoFog = false;

  private openInventory() {
    if (this.hands.busy || this.coop.isDown || this.coop.isDragging) return;
    this.mode = "INVENTORY";
    this.unlock();
    this.ui.inventory(this.data, () => this.resume(), (id) => this.playTape(id));
    const open = el("button", "btn small tlj-open", this.settings.language === "vi" ? "📓 Sổ tay điều tra" : "📓 Investigation journal");
    open.onclick = () => this.openJournal();
    (this.ui.modal.firstElementChild ?? this.ui.modal).append(open);
  }

  read(id: string) {
    this.mode = "INVENTORY";
    this.lastDoc = id;
    this.player.keys.clear();
    this.unlock();
    this.ui.document(id, () => this.resume());
  }

  playTape(id: string) {
    const d = itemDef(id);
    const text = this.settings.language === "vi" ? (d.textVi ?? d.text ?? "") : (d.text ?? "");
    if (!text) return;
    this.audio.tape();
    // Give the player enough time to read a full recording instead of cutting every tape off at 16 seconds.
    const duration = Math.max(12, Math.min(30, text.replace(/\s+/g, " ").length / 13));
    this.ui.subtitle(text, duration);
  }

  gameOver() {
    this.mode = "GAME_OVER";
    this.unlock();
    this.ui.showHud(false);
    this.ui.gameOver(() => this.loadCheckpoint(), () => this.showMenu());
  }

  finishEnding(kind: "bad" | "good") {
    this.mode = "ENDING";
    this.cine = null;
    this.unlock();
    SaveManager.unlockEnding(kind);
    this.ui.fade(0);
    this.ui.clearText();
    this.ui.showHud(false);
    this.distort = this.damage = 0;
    if (this.mp.active && (kind === "good" || this.mp.chapter === 2)) {
      this.mp.advanceChapter();
      this.ui.open("dim-bg", el("div", "panel center", "<h2>GOOD ENDING – THE WAY OUT</h2><p>Your whole team is moving to Chapter 2…</p>"));
      this.advanceTimer = window.setTimeout(() => this.handOff(), 3500);
      return;
    }
    this.ui.ending(kind, {
      replay: () => this.newGame(),
      menu: () => this.showMenu(),
      next: kind === "good" && this.onNextChapter ? () => this.onNextChapter?.() : undefined,
    });
  }

  // ---------------- world services ----------------
  setFlag(flag: string) {
    if (this.data.flags[flag]) return;
    this.data.flags[flag] = true;
    this.events.emit("flag", flag);
    this.missions.refresh();
    this.ui.objective(this.missions.view());
  }

  /** The single path by which anything enters the inventory. */
  collect(id: string) {
    if (this.data.flags["got_" + id]) return;
    const d = itemDef(id);
    this.data.inv.push(id);
    this.audio.pickup();
    this.ui.toast(`Collected: ${d.name}`);
    this.setFlag("got_" + id);
    if (d.cat === "Documents") this.read(id);
    else if (d.cat === "Audio Logs") this.playTape(id);
    if (id === "senior_card") this.ai.aggression = 1.08;
  }

  toast(msg: string) {
    this.ui.toast(msg);
  }

  noise(pos: THREE.Vector3, radius: number) {
    if (this.mp.active) this.mp.sendEntityNoise(radius);
    else this.ai.hear(pos, radius);
  }

  requestSave(label: string, immediate = false) {
    this.pendingSave = label;
    if (immediate) this.flushSave();
  }
  private flushSave() {
    if (!this.pendingSave) return;
    this.data.pos = [this.player.pos.x, this.player.pos.z];
    this.data.yaw = this.player.yaw;
    this.data.checkpoint = this.pendingSave;
    const copy: GameData = JSON.parse(JSON.stringify(this.data));
    delete copy.flags.__intro;
    if (this.mp.active) this.mpCheckpoint = copy;
    else SaveManager.saveGame(copy);
    this.pendingSave = null;
    this.ui.toast("Checkpoint saved");
  }

  puzzle(name: "keypad" | "cameras" | "generator" | "processor") {
    this.mode = "PUZZLE";
    this.ui.subtitle("", 0.1);
    this.player.keys.clear();
    this.unlock();
    const at = this.player.pos.clone().setY(1.2);
    if (name === "keypad" || name === "processor") {
      const deep = name === "keypad";
      this.keypadPress = codePuzzle(
        this.ui,
        deep ? "DEEP RESEARCH — ACCESS CODE" : "PROCESSOR AUTHORIZATION",
        deep ? "Four digits. Dr. Vale's notes and the security report explain it." : "Four digits. Dr. Marsh recorded them in the processor hall.",
        deep ? "0723" : "1986",
        {
          beep: (f) => this.audio.beep(f),
          fail: () => { this.audio.denied(); this.noise(at, 8); },
          ok: () => {
            this.audio.confirm();
            this.resume();
            if (deep) {
              this.setFlag("code_ok");
              this.ui.toast("Code accepted. The security door will open with the senior card.");
            } else {
              this.setFlag("processor_started");
              this.mode = "CUTSCENE";
              this.ui.showHud(false);
              this.cine = badEnding(this);
            }
          },
          close: () => this.resume(),
        },
      );
    } else if (name === "generator") {
      generatorPuzzle(this.ui, {
        valve: () => { this.audio.metal(undefined, 0.3); },
        ok: () => {
          this.resume();
          this.audio.power();
          this.setFlag("power_on");
          this.noise(at, 14);
          this.ui.subtitle("PA: \"Attention. Containment has failed on Sublevel B. All staff, remain where you are and wait for instructions.\"", 6);
          this.audio.voice("Attention. Containment failure on sublevel B. All staff remain at your stations.");
        },
        fail: () => { this.audio.shriek(); this.noise(at, 40); },
        close: () => this.resume(),
      });
    } else this.openCameras();
  }

  private openCameras() {
    const released = !!this.data.flags.route_released;
    // the intruder is on one feed, chosen once per visit
    const views: { label: string; pos: [number, number, number]; to: [number, number, number]; spot: [number, number]; route: string }[] = [
      { label: "CAM 01 · BIO LAB", pos: [91.5, 2.9, -8.6], to: [84, 0.8, -15], spot: [87.5, -12], route: "NORTH WING" },
      { label: "CAM 02 · CORRIDOR", pos: [96, 2.9, -4.4], to: [110, 1, -6.4], spot: [104, -6], route: "MAIN CORRIDOR" },
      { label: "CAM 03 · DATA ARCHIVE", pos: [118.5, 2.9, -3.5], to: [127, 0.8, 4], spot: [123, -1], route: "ARCHIVE WING" },
      { label: "CAM 04 · PROCESSOR HALL", pos: [139, 5.2, -16], to: [152, 1, -4], spot: [146, -10], route: "DEEP WING" },
    ];
    const intruder = this.data.flags.cam_seen_at ? 1 : 0;
    const rt = new THREE.WebGLRenderTarget(384, 216);
    const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 40);
    const buf = new Uint8Array(384 * 216 * 4);
    const flashOn = this.hands.flashlight.light.visible;
    const fog = this.scene.fog as THREE.FogExp2, density = fog.density, hemi = this.hemi.intensity;
    fog.density = 0.02;
    this.hemi.intensity = 5;
    this.hands.flashlight.light.visible = false;
    this.hands.flashlight.cone.visible = false;
    const fill = new THREE.PointLight(0xffffff, 14, 9, 1.4);
    this.scene.add(fill);
    const feeds = views.map((view, i) => {
      cam.position.set(...view.pos);
      cam.lookAt(...view.to);
      if (i === intruder) {
        this.ai.script(view.spot[0], view.spot[1], Math.atan2(view.pos[0] - view.spot[0], view.pos[2] - view.spot[1]));
        this.ai.model.animate(0.5, this.time, 0, "stare", cam.position);
      } else this.ai.model.root.visible = false;
      this.updateLights(0, cam.position);
      fill.position.set((view.pos[0] + view.spot[0]) / 2, 2.6, (view.pos[2] + view.spot[1]) / 2);
      this.renderer.setRenderTarget(rt);
      this.renderer.render(this.scene, cam);
      this.renderer.readRenderTargetPixels(rt, 0, 0, 384, 216, buf);
      const canvas = document.createElement("canvas");
      canvas.width = 384;
      canvas.height = 216;
      const g = canvas.getContext("2d")!;
      const img = g.createImageData(384, 216);
      for (let y = 0; y < 216; y++)
        for (let x = 0; x < 384; x++) {
          const s = ((215 - y) * 384 + x) * 4, d = (y * 384 + x) * 4;
          // linear → night-vision green
          const l = Math.pow((buf[s] * 0.3 + buf[s + 1] * 0.55 + buf[s + 2] * 0.15) / 255, 0.5) * 330;
          const n = (Math.random() - 0.5) * 24 - (y % 3 === 0 ? 14 : 0);
          img.data.set([l * 0.62 + n, l + n, l * 0.68 + n, 255], d);
        }
      g.putImageData(img, 0, 0);
      return { label: view.label, canvas };
    });
    this.renderer.setRenderTarget(null);
    rt.dispose();
    this.scene.remove(fill);
    this.ai.despawn();
    fog.density = density;
    this.hemi.intensity = hemi;
    this.hands.flashlight.light.visible = flashOn;
    this.setFlag("saw_cameras");
    if (!released) this.audio.stinger();
    cameraPuzzle(this.ui, feeds, views.map((v) => v.route), released, {
      choose: (i) => {
        if (i === intruder) {
          this.audio.shriek();
          this.ui.toast("That is the route it is watching. The shutter slams back. It heard.");
          this.setFlag("cam_seen_at");
          this.resume();
        } else {
          this.audio.metal(undefined, 0.6);
          this.resume();
          this.setFlag("route_released");
          this.ui.subtitle("The shutter is open. It's loose on this floor now. Keep your voice down.", 4);
        }
      },
      close: () => this.resume(),
    });
  }

  // ---------------- interaction ----------------
  get flashlight() {
    return this.hands.flashlight;
  }
  forward() {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
  }
  lookingAt(p: THREE.Vector3, dot: number) {
    return this.forward().dot(p.clone().sub(this.camera.position).normalize()) > dot;
  }

  private findFocus(): Interactable | null {
    const origin = this.camera.position, dir = this.forward();
    const ray = new THREE.Ray(origin, dir);
    const hit = new THREE.Vector3();
    const cols = this.world.zones[this.data.zone].colliders;
    let best: Interactable | null = null, bd = 2.2;
    for (const it of this.world.interactables) {
      if (it.zone !== this.data.zone || it.pos.distanceToSquared(origin) > 12) continue;
      if (!it.active() || !ray.intersectBox(it.box, hit)) continue;
      const d = hit.distanceTo(origin);
      if (d >= bd) continue;
      const end = origin.clone().lerp(hit, 0.92);
      const own = this.world.doors[it.id]?.collider;
      if (!lineOfSight(origin, end, cols.filter((c) => c !== own && c.door !== "leaf"))) continue;
      bd = d;
      best = it;
    }
    return best;
  }

  interact() {
    const it = this.focus;
    if (this.coop.blocksInteract || !it || this.hands.busy || this.approach || !it.active()) return;
    if (it.id.startsWith("lk_")) return it.use();
    let anim = it.anim;
    if (it.id === "valve" && !this.data.flags.valve_mounted) anim = "reach";
    if (anim === "climb") return it.use();
    const isDoor = !!this.world.doors[it.id];
    const target = it.pos.clone();
    if (isDoor) {
      // contact point: the handle on the player's side of the door
      const d = this.world.doors[it.id].opts, off = (d.double ? 0.12 : (d.w ?? 1.3) / 2 - 0.18);
      if (d.axis === "x") target.set(d.x + off, 1.05, d.z + Math.sign(this.player.pos.z - d.z) * 0.08);
      else target.set(d.x + Math.sign(this.player.pos.x - d.x) * 0.08, 1.05, d.z + off);
    }
    this.approach = { target, t: 0, move: !isDoor || this.world.doors[it.id].state !== "open" };
    this.hands.play(anim, {
      target,
      onContact: () => {
        if (it.active()) it.use();
      },
      onEnd: () => (this.approach = null),
    });
  }

  private toggleLight() {
    this.flashlight.on = !this.flashlight.on;
    this.hands.clickTorch();
    this.audio.click();
    this.setFlagIfMission("checked_light");
  }
  private setFlagIfMission(f: string) {
    if (this.data.flags.fell) this.setFlag(f);
  }

  private reload() {
    if (this.coop.isDown || this.coop.isDragging) return;
    const i = this.data.inv.findIndex((x) => x.startsWith("battery"));
    if (i < 0) return this.ui.toast("No spare batteries.");
    if (this.hands.busy) return;
    if (this.data.battery > 90) return this.ui.toast("Battery is still charged.");
    this.hands.play("reload", {
      onContact: () => {
        this.data.inv.splice(i, 1);
        this.data.battery = 100;
        this.audio.click();
        this.ui.toast("Battery replaced.");
      },
    });
  }

  hide(id: string) {
    if (this.hiding || this.hands.busy) return;
    const l = this.world.lockers[id];
    l.target = 1;
    this.audio.metal(l.outside.clone().setY(1), 0.12);
    this.hands.play("hide", {
      target: l.inside.clone().lerp(l.outside, 0.6).setY(1.2),
      onContact: () => {
        this.ai.pendingLocker = l;
        if (this.mp.active) this.mp.sendEntityEvent("hide", this.mp.sessionId, { x: l.outside.x, z: l.outside.z });
        if (!this.mp.active || this.mp.entityAuthority) this.ai.playerHid(l);
        this.hiding = { locker: l, t: 0, leaving: 0, look: 0, lookY: 0 };
        this.mode = "HIDING";
        this.player.pos.set(l.inside.x, 0, l.inside.z);
        this.player.yaw = l.yaw;
        this.player.pitch = 0;
        this.player.vel.set(0, 0, 0);
        setTimeout(() => { if (this.hiding?.locker === l) { l.target = 0; this.audio.metal(l.outside.clone().setY(1), 0.08); } }, 350);
      },
    });
  }

  private leaveHiding() {
    const h = this.hiding;
    if (!h || h.t < 0.9 || h.leaving > 0) return;
    h.leaving = 0.001;
    h.locker.target = 1;
    this.audio.metal(h.locker.outside.clone().setY(1), 0.12);
  }

  climb() {
    this.setFlag("escaped");
    this.mode = "CUTSCENE";
    this.ui.showHud(false);
    this.goodEndingRunning = true;
    this.cine = goodEnding(this);
    if (this.mp.active) {
      // make sure the room has the drained flood gate before asking it to move on
      this.mp.publishWorld(this.sharedWorldSnapshot());
      this.mp.advanceChapter();
    }
  }

  /** A team mate got out: everyone watches the same good ending, wherever they were. */
  private startTeamEnding() {
    if (!this.mp.active || this.disposed || this.goodEndingRunning || !this.world) return;
    this.goodEndingRunning = true;
    this.ui.close();
    this.ui.closeChat(false);
    this.ui.fade(0);
    this.ui.clearText();
    this.ui.hideQuestLocator();
    this.audio.stopVoice();
    this.unlock();
    this.keypadPress = null;
    this.lastDoc = null;
    this.hiding = this.approach = null;
    this.director.reset();
    this.hands.stop();
    this.handsVisible = true;
    this.distort = this.damage = 0;
    this.player.keys.clear();
    this.player.shake = 0;
    this.data.flags.escaped = true;
    this.player.downed = this.player.dragging = false;
    this.mode = "CUTSCENE";
    this.ui.showHud(false);
    this.cine = goodEnding(this);
    this.ui.toast("A team mate found the way out!");
  }

  private handOff() {
    if (this.disposed || this.handedOff || !this.onAdvance) return;
    this.handedOff = true;
    this.mp.detach();
    this.onAdvance(this.mp);
  }

  // ---------------- co-op survival ----------------
  private coopDown() {
    if (this.hiding) {
      this.hiding.locker.target = 1;
      this.player.pos.copy(this.hiding.locker.outside);
      this.hiding = null;
    }
    if (this.mode === "INVENTORY" || this.mode === "PUZZLE" || this.mode === "HIDING") {
      this.ui.close();
      this.keypadPress = null;
      this.lastDoc = null;
      this.mode = "PLAYING";
      this.lock();
    }
    this.approach = null;
    this.hands.stop();
    this.handsVisible = false;
    this.player.keys.clear();
    this.player.shake = 1;
  }

  private coopRise() {
    this.handsVisible = true;
    this.hands.stop();
  }

  private coopDeath() {
    this.ui.close();
    this.approach = this.hiding = null;
    this.handsVisible = true;
    this.hands.stop();
    this.gameOver();
  }

  private caught() {
    if (cheats.god) return;
    if (this.mode === "CUTSCENE" || this.mode === "GAME_OVER" || this.mode === "ENDING") return;
    if (this.hiding) this.hiding.locker.target = 1;
    this.hiding = null;
    this.ui.close();
    this.ui.showHud(false);
    this.unlock();
    this.mode = "CUTSCENE";
    this.approach = null;
    this.hands.stop();
    this.tension.scare();
    this.cine = deathSequence(this);
  }

  cinematic(t: Timeline) {
    this.mode = "CUTSCENE";
    this.approach = null;
    this.hands.stop();
    this.player.keys.clear();
    this.ui.showHud(false);
    this.cine = t;
  }

  teleport(zone: ZoneId, x: number, z: number, yaw: number) {
    this.data.zone = zone;
    this.player.pos.set(x, 0, z);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = yaw;
    this.player.pitch = 0;
    this.player.eye = 1.66;
    this.player.applyCamera(this.camera, 0, true);
  }

  setEntitySpawningDisabled(disabled: boolean) {
    if (this.mp.active) {
      if (!this.mp.setEntitySpawningDisabled(disabled)) this.ui.toast("Only the room host can change this setting.");
      return;
    }
    this.applyEntitySpawningDisabled(disabled);
  }

  private applyEntitySpawningDisabled(disabled: boolean) {
    if (this.entitySpawningDisabled === disabled) return;
    this.entitySpawningDisabled = disabled;
    if (disabled) {
      this.ai.despawn();
      this.ai.model.root.visible = false;
      this.director.chaseActive = false;
      this.director.running = null;
    }
    this.ui.toast(disabled ? "Regular entity spawning disabled." : "Regular entity spawning enabled.");
  }

  spawnEntity(x: number, z: number, patrol: [number, number][]) {
    if (this.entitySpawningDisabled) {
      this.ai.despawn();
      this.ai.model.root.visible = false;
      return;
    }
    const zone = this.data.zone;
    const doors = Object.values(this.world.doors).filter((d) => d.zone === zone);
    this.entityZone = zone;
    this.lastAuthorityEntityState = "PATROL";
    this.ai.spawn(x, z, patrol, this.navs[zone], this.world.zones[zone].colliders, doors);
  }

  private footfall() {
    const d = this.ai.pos.distanceTo(this.player.pos);
    this.audio.monsterStep(this.ai.pos.clone().setY(0.2), this.ai.chasing);
    if (d < 7 && this.mode !== "MENU") this.player.shake = Math.max(this.player.shake, (7 - d) * (this.ai.chasing ? 0.05 : 0.015));
  }

  // ---------------- objective locator ----------------
  private resolveQuestHintTarget(): Interactable | null {
    const flags = this.missions.hintCandidates();
    for (const flag of flags) {
      // The generator step has two phases: find the belt, then fit it at the
      // generator. Do not point at the generator before the belt is collected.
      const hasBelt = !!(this.data.flags.got_drive_belt || this.data.flags.belt_fitted || this.data.inv.includes("drive_belt"));
      const ids = flag === "power_on"
        ? (hasBelt ? ["generator"] : ["drive_belt"])
        : QUEST_HINT_TARGETS[flag];
      if (!ids) continue;
      for (const id of ids) {
        const target = this.world.interactables.find((it) => it.id === id && it.zone === this.data.zone && (it.active() || (flag === "fell" && id === "tile" && this.data.flags.tile_lifted)));
        if (target) return target;
      }
    }
    return null;
  }

  private updateQuestLocator(dt: number) {
    const now = performance.now();
    if (!this.settings.questHints || this.mode !== "PLAYING" || document.visibilityState === "hidden") {
      this.questHintLastWallTime = now;
      this.ui.hideQuestLocator();
      return;
    }

    const candidates = this.missions.hintCandidates();
    const key = candidates.length ? `${this.missions.index()}:${candidates.join("|")}` : "";
    if (!key) {
      this.questHintKey = "";
      this.questHintElapsed = 0;
      this.questHintNotified = false;
      this.questHintLastWallTime = now;
      this.ui.hideQuestLocator();
      return;
    }
    if (key !== this.questHintKey) {
      this.questHintKey = key;
      this.questHintElapsed = 0;
      this.questHintNotified = false;
      this.questHintLastWallTime = now;
      this.ui.hideQuestLocator();
    } else if (this.questHintLastWallTime > 0) {
      // Measure actual visible play time. The simulation delta is intentionally
      // clamped for physics, so using dt here makes hints take far longer than
      // two minutes on low-FPS machines.
      this.questHintElapsed += Math.max(0, (now - this.questHintLastWallTime) / 1000);
      this.questHintLastWallTime = now;
    } else {
      this.questHintLastWallTime = now;
    }

    this.questHintRenderT += dt;
    if (this.questHintRenderT < 0.08) return;
    this.questHintRenderT = 0;

    if (this.questHintElapsed < 120) {
      this.ui.hideQuestLocator();
      return;
    }

    const target = this.resolveQuestHintTarget();
    if (!target) {
      // Keep elapsed time if the object is temporarily not registered/accessible;
      // show the marker as soon as the current objective target exists in this zone.
      this.ui.hideQuestLocator();
      return;
    }

    const marker = target.pos.clone().add(new THREE.Vector3(0, 0.72, 0)).project(this.camera);
    let nx = marker.x, ny = marker.y;
    const behind = marker.z > 1;
    if (behind) { nx = -nx; ny = -ny; }
    const x = (nx * 0.5 + 0.5) * 100;
    const y = (-ny * 0.5 + 0.5) * 100;
    const edge = behind || x < 7 || x > 93 || y < 8 || y > 92;
    const angle = Math.atan2(-ny, nx) * 180 / Math.PI + 90;
    const distance = this.player.pos.distanceTo(target.pos);
    this.ui.questLocator(target.name(), distance, x, y, edge, angle);
    if (!this.questHintNotified) {
      this.questHintNotified = true;
      this.ui.toast("Hint activated: " + target.name());
    }
  }

  // ---------------- per-frame ----------------
  private loop = (timestamp: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    // phone mode runs at 30 FPS to save battery and avoid thermal throttling
    if (perf.mobile && timestamp - this.lastFrameAt < MOBILE.frameMs - 4) return;
    const interval = this.lastFrameAt ? Math.min(100, timestamp - this.lastFrameAt) : 16.7;
    this.lastFrameAt = timestamp;
    // Frame interval reflects the complete frame and browser scheduling, not just JS submission time.
    this.frameCostMs += (interval - this.frameCostMs) * 0.1;
    this.adaptiveClock += interval;
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.manual) return;
    this.step(dt);
    this.render();
  };

  step(dt: number) {
    const m = this.mode;
    if (m !== "PLAYING") {
      this.questHintLastWallTime = performance.now();
      this.ui.hideQuestLocator();
      this.player.autoRun = false;
      this.ui.mobileControls.setAutoRun(false);
    }
    this.ui.mobileControls.setVisible(this.settings.mobileControls.enabled && (m === "PLAYING" || m === "HIDING"));
    // the network keeps running while a local menu is open: team mates do not freeze
    // cutscenes show one character only: nobody else may walk into (or block) the shot
    this.mp.cinematic = !!this.cine || this.mode === "CUTSCENE" || this.mode === "ENDING";
    this.entityCalm = Math.max(0, this.entityCalm - dt);
    this.coop.update(dt);
    this.mp.update(dt, this.camera, this.data.zone, () => this.localUpdate(), () => this.sharedWorldSnapshot());
    this.refreshEntityAuthority();
    if (m === "PAUSED" || m === "INVENTORY" || m === "PUZZLE") {
      this.stepSharedEntity(dt);
      if (this.mp.active && !this.mp.entityAuthority) {
        this.ai.updateRemote(dt, performance.now() / 1000, this.camera.position);
        const remote = this.mp.latestEntityState;
        this.ai.model.root.visible = remote.zone === this.data.zone && remote.state !== "DORMANT";
      }
      this.audio.update(dt, { zone: this.data.zone, danger: 0, chase: false, hidden: false, playing: false, tired: 0 });
      this.ui.tick(dt);
      return;
    }
    this.time += dt;
    if (cheats.stamina) this.player.stamina = 1;
    const zone = this.data.zone;
    const cols = this.world.zones[zone].colliders;

    if (m === "MENU") {
      this.menuT += dt;
      this.camera.position.set(101.5 + Math.sin(this.menuT * 0.06) * 1.5, 1.6 + Math.sin(this.menuT * 0.11) * 0.08, -5.6);
      this.camera.lookAt(114, 1.35 + Math.sin(this.menuT * 0.09) * 0.2, -6.3);
      if (this.ai.state === "DORMANT" && !this.entitySpawningDisabled) this.ai.script(112.5, -6, -Math.PI / 2);
      this.ai.model.root.visible = !this.entitySpawningDisabled && Math.sin(this.menuT * 0.23) > -0.2;
      this.flashlight.on = true;
    } else if (this.cine) {
      const c = this.cine;
      c.update(dt);
      if (c.done && this.cine === c) {
        this.cine = null;
        if (this.mode === "CUTSCENE") {
          delete this.data.flags.__intro;
          this.mode = "PLAYING";
          this.clock.getDelta();
          this.ui.showHud(true);
          this.ui.objective(this.missions.view(), true);
          this.lock();
        }
      }
    } else if (m === "PLAYING") {
      if (this.approach) {
        const a = this.approach;
        a.t += dt;
        if (a.t < 0.7) this.player.lookAt(a.target, Math.min(1, dt * 7));
        const dx = a.target.x - this.player.pos.x, dz = a.target.z - this.player.pos.z, d = Math.hypot(dx, dz);
        // step in so the fingers really reach the object
        if (a.move && d > 0.72 && a.t < 0.45) {
          const s = Math.min(d - 0.7, dt * 3.2);
          this.player.pos.x += (dx / d) * s;
          this.player.pos.z += (dz / d) * s;
        }
      }
      this.player.update(dt, cols, !this.approach, zone === "sewer" || (this.player.pos.x < 80 && zone === "basement" && !this.data.flags.drained));
      this.player.applyCamera(this.camera, this.time, this.settings.reduceFx);
      if (zone === "basement" && this.data.flags.drained && this.player.pos.x < 69.7) {
        this.teleport("sewer", 200, 4.5, 0);
        this.ai.despawn();
        this.director.chaseActive = false;
        this.setFlag("entered_sewer");
        this.ui.subtitle("The storm drain. Straight on, then left, right, right.", 5);
        this.requestSave("sewer", true);
      }
    } else if (m === "HIDING" && this.hiding) {
      const h = this.hiding;
      h.t += dt;
      const l = h.locker;
      this.camera.position.set(l.inside.x, 1.55 + Math.sin(this.time * 3.2) * 0.006, l.inside.z);
      this.camera.rotation.set(h.lookY, l.yaw + h.look, 0, "YXZ");
      if (h.leaving > 0) {
        h.leaving += dt;
        const k = THREE.MathUtils.smoothstep(h.leaving, 0.35, 0.95);
        this.camera.position.lerp(l.outside.clone().setY(1.66), k);
        if (h.leaving >= 0.95) {
          this.player.pos.copy(l.outside);
          this.player.pitch = h.lookY;
          this.player.yaw = l.yaw + h.look;
          this.hiding = null;
          this.mode = "PLAYING";
          setTimeout(() => (l.target = 0), 500);
        }
      }
    }
    this.camera.updateMatrixWorld(true);

    // footsteps of the player
    this.player.onStep = (run, crouch) => {
      const water = this.data.zone === "sewer" || (this.data.zone === "basement" && this.player.pos.x < 80 && !this.data.flags.drained);
      this.audio.step(run, water, crouch);
      const radius = (crouch ? 1.2 : run ? 14 : 4.2) * (water ? 1.4 : 1);
      this.noise(this.player.pos.clone(), radius);
    };

    const live = this.mode === "PLAYING" || this.mode === "HIDING";
    if (live) {
      this.director.update(dt);
    }
    if (this.mp.active) {
      this.stepSharedEntity(dt);
      if (!this.mp.entityAuthority) {
        this.ai.updateRemote(dt, performance.now() / 1000, this.camera.position);
        const remote = this.mp.latestEntityState;
        this.ai.model.root.visible = remote.zone === this.data.zone && remote.state !== "DORMANT";
      }
    } else if (this.mode !== "MENU" && (this.mode === "PLAYING" || this.mode === "HIDING") || (this.mode === "CUTSCENE" && this.ai.state === "SCRIPTED")) {
      this.ai.update(dt, this.time, {
        playerId: "local", playerPos: this.player.pos, eyeHeight: this.player.eye + this.player.height,
        crouching: this.player.crouching, running: this.player.running,
        flashlight: this.flashlight.on && this.data.battery > 0, aim: this.forward(), hidden: !!this.hiding,
      }, this.camera.position);
    } else if (!this.mp.active && this.mode === "MENU") this.ai.model.animate(dt, this.time, 0, "stare", this.camera.position);

    // battery
    if (live && this.flashlight.on) this.data.battery = Math.max(0, this.data.battery - dt * (100 / 540));
    if (live && this.data.battery < 15 && !this.warned) {
      this.warned = true;
      this.audio.beep(420);
      this.ui.toast("Flashlight battery low — [R] to reload.");
    } else if (this.data.battery > 20) this.warned = false;
    if (m === "PLAYING") {
      const near = this.ai.active ? Math.max(0, 1 - this.ai.pos.distanceTo(this.player.pos) / 20) : 0;
      const hit = this.tension.update(dt, {
        moving: this.player.speed > 0.2, running: this.player.running,
        litInDark: this.flashlight.on && this.data.battery > 0 && this.data.zone !== "surface",
        danger: near, chased: this.ai.chasing, quiet: !!this.director.running || this.entitySpawningDisabled,
      });
      if (hit) playCue(this.audio, hit.cue, hit.variant, this.player.pos, this.forward());
    }

    // the closer it is, the clearer you hear it
    this.voiceT -= dt;
    if (live && this.ai.active && this.voiceT < 0) {
      this.voiceT = 3 + Math.random() * 4;
      const d = this.ai.pos.distanceTo(this.player.pos), head = this.ai.pos.clone().setY(2.1);
      if (d < 7) this.audio.growl(head, this.ai.state === "SEARCH" ? 0.8 : 0.5);
      else if (d < 20) this.audio.clicks(head);
    }

    // only the zone you are in is drawn
    for (const z of Object.values(this.world.zones)) z.group.visible = z.id === this.data.zone;
    this.world.update(dt, this.time, this.data.zone);
    if (this.hands.current === "valve") this.world.refs.wheel.rotation.z -= dt * 1.6;
    this.updateLights(dt, this.camera.position);
    if (perf.mobile && (this.cullT -= dt) <= 0) {
      this.cullT = 0.5;
      cullSmall(this.world.zones[this.data.zone].group, this.camera.position, true);
    }
    const beam = new THREE.Ray(this.camera.position, this.forward()), hit = new THREE.Vector3(), box = new THREE.Box3();
    let reach = Math.max(0.2, this.camera.position.y) / Math.max(0.05, -beam.direction.y);
    for (const c of this.world.zones[this.data.zone].colliders) {
      if (c.off || c.clear) continue;
      const q = this.camera.position;
      if (q.x > c.minX && q.x < c.maxX && q.z > c.minZ && q.z < c.maxZ && q.y > c.minY && q.y < c.maxY) continue;
      box.min.set(c.minX, c.minY, c.minZ);
      box.max.set(c.maxX, c.maxY, c.maxZ);
      if (beam.intersectBox(box, hit)) reach = Math.min(reach, hit.distanceTo(this.camera.position));
    }
    if (this.ai.model.root.visible && this.ai.pos.distanceTo(this.player.pos) < 4) reach = Math.min(reach, this.ai.pos.distanceTo(this.player.pos));
    // skin and cloth take far less light than concrete before they clip
    reach = Math.min(reach, this.mp.inBeam(this.camera.position, this.forward()) * 0.55);
    this.flashlight.distance = this.mode === "HIDING" ? 3 : Math.min(reach, this.hands.busy ? 1.1 : this.focus ? 1.6 : 12);
    if (this.mode === "CUTSCENE" && this.ai.pos.distanceTo(this.camera.position) > 2.6) this.flashlight.distance = 7;
    this.flashlight.update(dt, this.camera, this.data.battery);
    this.flashlight.light.visible = true;
    if (this.mode === "HIDING") this.flashlight.light.intensity *= 0.45;
    if (this.mode === "MENU" || !this.handsVisible) this.flashlight.cone.visible = false;
    this.hands.update(dt, this.camera, { speed: this.player.speed, running: this.player.running, stepPhase: this.player.stepPhase, lampColor: this.lampColor, lampLevel: this.lampLevel, reduce: this.settings.reduceFx });
    this.handPass.enabled = this.hands.ready && this.handsVisible && this.mode !== "MENU" && (this.mode !== "HIDING" || this.hands.busy) && this.mode !== "ENDING";

    // focus & HUD
    this.focus = this.mode === "PLAYING" && !this.hands.busy && !this.coop.blocksInteract ? this.findFocus() : null;
    if (this.focus) this.ui.setPrompt(this.focus.name(), this.focus.prompt());
    else if (this.mode === "HIDING") this.ui.setPrompt("HIDDEN", this.ai.leak > 0 ? "IT SEES THE LIGHT — PRESS F!" : this.flashlight.on ? "Press F — turn your light OFF · E to step out" : "Stay still · E to step out");
    else this.ui.setPrompt("", "");
    this.ui.battery(this.data.battery, this.data.inv.filter((i) => i.startsWith("battery")).length, this.flashlight.on, this.player.stamina);
    this.updateQuestLocator(dt);
    this.ui.tick(dt);

    this.player.shake = Math.max(0, this.player.shake - dt * 1.3);
    const near = this.ai.active ? Math.max(0, 1 - this.ai.pos.distanceTo(this.player.pos) / 16) : 0;
    this.audio.listener(this.camera);
    this.audio.update(dt, { zone: this.data.zone, danger: near, chase: this.ai.chasing, hidden: this.mode === "HIDING", playing: live, tired: this.tension.winded * 0.9 + 1 - this.player.stamina });
    if (live) this.damage += (((this.ai.chasing ? 0.35 : 0) + (this.mode === "HIDING" ? near * 0.3 : 0)) - this.damage) * Math.min(1, dt * 3);
    if (this.pendingSave && this.mode === "PLAYING" && !this.ai.chasing && !this.director.running && !this.hands.busy) this.flushSave();
  }

  private updateLights(dt: number, at: THREE.Vector3) {
    const zone = this.data.zone, look = ZONE_LOOK[zone], d = this.director, f = this.data.flags;
    const fog = this.scene.fog as THREE.FogExp2;
    const outdoor = zone === "surface" && at.z > 10.2;
    fog.color.set(look.fog);
    (this.scene.background as THREE.Color).set(outdoor ? 0x0a121c : look.fog);
    if (dt) fog.density = outdoor ? 0.018 : look.density;
    if (this.qaNoFog) fog.density = 0;
    const red = d.redAlert > 0;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
    this.hemi.color.set(red ? 0x7a2018 : look.sky);
    this.hemi.groundColor.set(look.ground);
    if (dt) this.hemi.intensity = (outdoor ? 0.75 : look.amb) * (zone === "basement" && f.power_on ? 1.25 : 1) * (d.blackout > 0 ? 0.25 : 1) * (this.mode === "MENU" ? 3.2 : this.mode === "HIDING" ? 2.4 : 1);
    this.moon.intensity = outdoor ? 0.7 : 0;

    const lamps = this.world.zones[zone].lamps;
    const sorted = lamps
      .filter((l) => !l.needs || f[l.needs])
      .map((l) => ({ l, d: l.pos.distanceTo(at) - l.range }))
      .sort((a, b) => a.d - b.d);
    const t = this.time;
    for (const l of lamps) {
      let k = l.needs && !f[l.needs] ? 0 : 1;
      if (l.flicker) {
        const n = Math.sin(t * 13 + l.pos.x * 7) * Math.sin(t * 3.7 + l.pos.z * 3) + Math.sin(t * 29 + l.pos.x) * 0.3;
        if (n > 1.05 - l.flicker * 0.55) k *= 0.15;
      }
      if (red) k *= l.red ? 0.6 + pulse : 0.2;
      if (d.blackout > 0) k = 0;
      l.level = k;
      if (l.bulb) {
        const m = l.bulb.material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = k * 2.2;
        if (red) m.emissive.set(0xff2010);
        else m.emissive.set(l.color);
      }
    }
    this.lampLevel = 0;
    this.lampColor.set(look.sky);
    this.pool.forEach((p, i) => {
      const s = sorted[i];
      if (!s) return (p.intensity = 0);
      p.position.copy(s.l.pos);
      p.color.set(red ? 0xff2a18 : s.l.color);
      p.distance = s.l.range;
      p.intensity = s.l.power * s.l.level * (this.mode === "MENU" ? 2.2 : 1.15);
      const near = Math.max(0, 1 - s.l.pos.distanceTo(at) / s.l.range) * s.l.level;
      if (near > this.lampLevel) {
        this.lampLevel = near;
        this.lampColor.copy(p.color);
      }
      return 0;
    });
  }

  render() {
    const u = this.grade.uniforms;
    u.time.value = this.time;
    const k = this.settings.reduceFx ? 0.25 : 1;
    u.distort.value = this.distort * k;
    u.damage.value = this.damage;
    u.grain.value = this.settings.reduceFx ? 0.015 : this.settings.quality === "low" ? 0.025 : 0.045;
    if (this.settings.quality === "mobile") {
      // post-processing is replaced by a CSS vignette that still carries damage and distortion
      renderDirect(this.renderer, this.scene, this.camera, this.handPass.enabled ? this.hands.scene : null);
      this.liteFx.style.setProperty("--damage", String(Math.min(1, this.damage)));
      this.renderer.domElement.style.transform = this.distort * k > 0.02
        ? `translate(${Math.sin(this.time * 9) * this.distort * k * 14}px, ${Math.cos(this.time * 7) * this.distort * k * 10}px) scale(${1 + this.distort * k * 0.12})`
        : "";
    } else {
      this.renderer.domElement.style.transform = "";
      this.composer.render();
    }

    // Slow, hysteresis-based dynamic resolution targets a stable ~30+ FPS on phones.
    if (this.adaptiveClock >= 2200) {
      this.adaptiveClock = 0;
      const previous = this.adaptivePixelScale;
      if (this.frameCostMs > (perf.mobile ? 42 : 36)) this.adaptivePixelScale = Math.max(0.62, previous - 0.06);
      else if (this.frameCostMs < (perf.mobile ? 35 : 24)) this.adaptivePixelScale = Math.min(1, previous + 0.025);
      if (Math.abs(previous - this.adaptivePixelScale) >= 0.04) {
        const ratio = Math.max(this.ratioFloor(), this.basePixelRatio * this.adaptivePixelScale);
        this.renderer.setPixelRatio(ratio);
        this.composer.setPixelRatio(ratio);
        this.resize();
      }
    }
  }
}
