import * as THREE from "three";
import { instantiate, type CharacterTemplate } from "../character/CharacterAsset";
import { CharacterAnimator } from "../character/CharacterAnimator";
import { Gaze, rotateWorld, type Looker } from "./npc";

/** The protagonist in cinematics: the Chapter 1 explorer rig, with head tracking and talking body language. */
export class Human implements Looker {
  root = new THREE.Group();
  body: THREE.Group;
  private anim: CharacterAnimator | null = null;
  speed = 0;
  crouch = false;
  downed = false;
  action: "" | "interact" | "pickup" = "";
  gaze = new Gaze();
  private talkT = 0;
  private nodT = 0;
  private clock = Math.random() * 10;
  private raise = 0;

  constructor(t: CharacterTemplate | undefined) {
    if (!t) {
      // model unavailable: the scene plays without her body instead of failing
      this.body = new THREE.Group();
      this.root.add(this.body);
      return;
    }
    this.body = instantiate(t);
    this.root.add(this.body);
    const head = this.bone("Head");
    if (head) this.gaze.bind(this.root, head, -1);
    this.anim = new CharacterAnimator(this.body, t);
  }
  /** yaw uses the camera convention: 0 looks toward -z */
  place(x: number, z: number, yaw: number, y = 0) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw; // the explorer rig faces -z, like the camera
    return this;
  }
  face(x: number, z: number) {
    this.root.rotation.y = Math.atan2(this.root.position.x - x, this.root.position.z - z);
    return this;
  }
  talk(sec: number) {
    this.talkT = sec;
  }
  nod(sec = 1.2) {
    this.nodT = sec;
  }
  head(out = new THREE.Vector3()) {
    const h = this.body.getObjectByName("mixamorigHead");
    if (!h) return out.copy(this.root.position).setY(this.crouch ? 1.2 : 1.66);
    this.root.updateMatrixWorld(true);
    return h.getWorldPosition(out).add(new THREE.Vector3(0, 0.08, 0));
  }
  bone(name: string) {
    return this.body.getObjectByName("mixamorig" + name);
  }
  update(dt: number) {
    this.clock += dt;
    this.anim?.update(dt, { speed: this.speed, direction: 1, turnRate: 0, crouch: this.crouch, height: 0, action: this.action, downed: this.downed });
    this.talkT = Math.max(0, this.talkT - dt);
    this.nodT = Math.max(0, this.nodT - dt);
    const head = this.bone("Head");
    if (!head || !this.root.visible || this.downed) return;
    this.gaze.update(dt, this.root, head, this.bone("Neck"));
    const yaw = this.root.rotation.y;
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    // forearm beats while she speaks, a nod while she listens
    this.raise += ((this.talkT > 0 && this.speed < 0.05 ? 1 : 0) - this.raise) * Math.min(1, dt * 3);
    const beat = this.raise * (0.55 + Math.sin(this.clock * 3.1) * 0.22 + Math.sin(this.clock * 1.3) * 0.15);
    const fore = this.bone("RightForeArm");
    if (fore && beat > 0.01) {
      rotateWorld(fore, new THREE.Quaternion().setFromAxisAngle(right, beat));
      fore.updateMatrixWorld(true);
    }
    const nod = this.nodT > 0 ? Math.sin(this.nodT * 9) * 0.12 : this.talkT > 0 ? Math.sin(this.clock * 4.3) * 0.035 : 0;
    if (nod) rotateWorld(head, new THREE.Quaternion().setFromAxisAngle(right, -nod));
  }
}
