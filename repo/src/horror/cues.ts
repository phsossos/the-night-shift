import * as THREE from "three";
import type { AudioManager } from "../audio/AudioManager";
import type { Cue } from "./Tension";

/** Turns a director cue into a positioned sound just out of her sight. */
export function playCue(audio: AudioManager, cue: Cue, variant: number, player: THREE.Vector3, forward: THREE.Vector3) {
  const side = variant === 1 ? -1 : 1;
  const behind = (d: number, y: number) =>
    player.clone().addScaledVector(forward, -d).add(new THREE.Vector3(forward.z * side * 2, 0, -forward.x * side * 2)).setY(y);
  if (cue === "idle") [() => audio.doorCreak(behind(6, 1.2)), () => audio.metal(behind(8, 2.4), 0.22), () => audio.scrape(behind(5, 0.2))][variant]();
  else if (cue === "light") [() => audio.clicks(behind(9, 1.6)), () => audio.bang(behind(11, 1), 0.3), () => audio.growl(behind(12, 1.6), 0.25)][variant]();
  else [() => audio.clicks(behind(7, 1.8)), () => audio.scrape(behind(6, 0.4)), () => audio.metal(behind(7, 2.2), 0.3)][variant]();
}
