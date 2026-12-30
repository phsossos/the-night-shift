export type Mode =
  | "LOADING" | "MENU" | "PLAYING" | "PAUSED" | "INVENTORY" | "PUZZLE"
  | "CUTSCENE" | "HIDING" | "GAME_OVER" | "ENDING";

export type ZoneId = "surface" | "basement" | "sewer";

/** Everything needed to rebuild the world at a checkpoint. */
export interface GameData {
  version: number;
  flags: Record<string, boolean>;
  inv: string[];
  doors: Record<string, "locked" | "closed" | "open">;
  zone: ZoneId;
  pos: [number, number];
  yaw: number;
  battery: number;
  checkpoint: string;
}

export const SAVE_VERSION = 3;

export function newGameData(): GameData {
  return {
    version: SAVE_VERSION,
    flags: {},
    inv: [],
    doors: {},
    zone: "surface",
    pos: [0, 31],
    yaw: 0,
    battery: 100,
    checkpoint: "start",
  };
}

export type TouchControlId = "move" | "interact" | "flashlight" | "crouch" | "sprint" | "jump" | "inventory" | "reload" | "pause" | "camera" | "shutter" | "block";
export interface TouchPosition { x: number; y: number; }
export interface TouchControlsSettings {
  enabled: boolean;
  size: number;
  opacity: number;
  layout: Record<TouchControlId, TouchPosition>;
}

export const defaultTouchControls: TouchControlsSettings = {
  enabled: true,
  size: 1,
  opacity: 0.78,
  layout: {
    move: { x: 15, y: 79 },
    interact: { x: 88, y: 80 },
    flashlight: { x: 71, y: 86 },
    crouch: { x: 71, y: 66 },
    sprint: { x: 88, y: 63 },
    jump: { x: 88, y: 46 },
    inventory: { x: 54, y: 89 },
    reload: { x: 54, y: 74 },
    pause: { x: 94, y: 10 },
    camera: { x: 71, y: 46 },
    shutter: { x: 88, y: 29 },
    block: { x: 88, y: 46 },
  },
};

export type Language = "en" | "vi";

export interface Settings {
  language: Language;
  questHints: boolean;
  quality: "mobile" | "low" | "medium" | "high";
  resolution: "4k" | "2k" | "1080p" | "720p";
  master: number;
  music: number;
  sfx: number;
  sensitivity: number;
  fov: number;
  brightness: number;
  reduceFx: boolean;
  /** Size of HUD, menus and touch buttons; 1 = default. */
  uiScale: number;
  mobileControls: TouchControlsSettings;
  /** Chapter 2 options */
  ambient: number;
  camSens: number;
  bob: number;
  shake: number;
  flashPower: number;
  subtitles: boolean;
}

export const defaultSettings: Settings = {
  language: "vi", questHints: true,
  quality: "medium", resolution: "1080p", master: 0.8, music: 0.6, sfx: 0.8,
  sensitivity: 1, fov: 72, brightness: 1, reduceFx: false, uiScale: 1,
  mobileControls: defaultTouchControls,
  ambient: 0.7, camSens: 1, bob: 1, shake: 1, flashPower: 1, subtitles: true,
};
