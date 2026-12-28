import * as THREE from "three";
import type { GameData, ZoneId } from "../game/GameState";
import type { AudioManager } from "../audio/AudioManager";

export type HandAction = "reach" | "pickup" | "door" | "drawer" | "keyboard" | "valve" | "climb" | "fall" | "brace" | "hide" | "death" | "reload" | "none";

export interface Interactable {
  id: string;
  zone: ZoneId;
  /** contact point the hand reaches for */
  pos: THREE.Vector3;
  box: THREE.Box3;
  anim: HandAction;
  name(): string;
  prompt(): string;
  active(): boolean;
  use(): void;
}

/** The services world objects may call. All progress goes through setFlag / collect. */
export interface Host {
  data: GameData;
  audio: AudioManager;
  playerPos: THREE.Vector3;
  isRunning(): boolean;
  collect(id: string): void;
  setFlag(flag: string): void;
  toast(msg: string): void;
  read(id: string): void;
  playTape(id: string): void;
  puzzle(name: "keypad" | "cameras" | "generator" | "processor"): void;
  hide(lockerId: string): void;
  climb(): void;
  noise(pos: THREE.Vector3, radius: number): void;
}
