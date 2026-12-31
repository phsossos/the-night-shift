/**
 * Chapter 3 cinematic runner. Turns a screenplay scene into staging, acting, facial performance,
 * lip-sync, listener reactions, contact animation and camera work. Co-op clients start the same
 * scene from the same shared flag and play this same timeline.
 */
import * as THREE from "three";
import { close, direct, dolly, ots, two, type Shot } from "../chapter2/director";
import type { Collider } from "../world/Builder";
import { Actor, V, holdHands, hug, release } from "./actor";
import { visemes } from "./face";
import type { Line, Scene } from "./script";

export type CastKey = "me" | "an" | "linh";
export interface Mark { x: number; z: number; face?: [number, number] }
export interface CinemaHost {
  camera: THREE.PerspectiveCamera;
  cols(): Collider[];
  subtitle(who: Line["who"], text: string, sec: number): void;
  card(text: string): void;
  lang(): "vi" | "en";
  /** key and rim light follow whoever is speaking */
  light(at: THREE.Vector3, from: THREE.Vector3): void;
  /** something off-stage that a line should look at (the Warden, a television) */
  focus?(who: Line["who"]): THREE.Vector3 | null;
  /** nothing solid between these two points */
  clear(a: THREE.Vector3, b: THREE.Vector3): boolean;
  /** the landmark an establishing crane shot looks toward */
  landmark?(): THREE.Vector3 | null;
  /** the photograph of the two children, held up by `a` */
  photo?(a: Actor | null): THREE.Object3D | null;
}

const EMOTION_GESTURE: Record<string, [male: string, female: string]> = {
  sad: ["m_gestic_talk_sad_01", "f_gestic_talk_sad_01"],
  crying: ["m_gestic_talk_sad_01", "f_gestic_talk_sad_01"],
  angry: ["m_gestic_talk_angry_01", "f_gestic_talk_neutral_01"],
  nervous: ["m_gestic_talk_nervous_01", "f_idle_nervous_01"],
  fear: ["m_gestic_talk_nervous_01", "f_idle_nervous_01"],
  gentle: ["m_gestic_talk_relaxed_01", "f_gestic_talk_neutral_01"],
  smile: ["m_gestic_talk_relaxed_01", "f_gestic_talk_neutral_01"],
};

export const lineDuration = (line: Line, lang: "vi" | "en") => Math.max(2.1, visemes(lang === "vi" ? line.vi : line.en, 0.92).duration + 1.05) + (line.pause ?? 0.35);

export class Cinema {
  t = 0;
  done = false;
  private index = -1;
  private lineT = 0;
  private lineDur = 0;
  private cardT: number;
  private camera_: ((t: number) => void) | null = null;
  private moves = new Map<Actor, THREE.Vector3>();
  private contact: { run: () => void; at: number } | null = null;
  private nod: { a: Actor; t: number; shake: boolean } | null = null;
  private hands: [Actor, Actor] | null = null;
  private photo: THREE.Object3D | null = null;
  private hugging: [Actor, Actor] | null = null;
  private turned = new Map<Actor, number>();
  readonly scene: Scene;
  private actors: Partial<Record<CastKey, Actor>>;
  private host: CinemaHost;
  private onEnd: () => void;

  constructor(scene: Scene, actors: Partial<Record<CastKey, Actor>>, host: CinemaHost, onEnd: () => void) {
    this.scene = scene;
    this.actors = actors;
    this.host = host;
    this.onEnd = onEnd;
    this.cardT = scene.card ? 5.5 : 0;
    if (scene.card) host.card(scene.card[host.lang() === "vi" ? 0 : 1]);
  }

  private cast() {
    return this.scene.cast.map((k) => this.actors[k]).filter((a): a is Actor => !!a);
  }

  /** place the cast on their marks, looking at each other */
  stage(marks: Partial<Record<CastKey, Mark>>) {
    for (const k of this.scene.cast) {
      const a = this.actors[k], m = marks[k];
      if (!a || !m) continue;
      a.releaseAll();
      a.speed = 0;
      a.crouch = false;
      a.place(m.x, m.z, 0);
      a.root.visible = true;
      a.face.set("neutral", 0.5);
    }
    for (const k of this.scene.cast) {
      const a = this.actors[k], m = marks[k];
      if (!a || !m) continue;
      const other = this.scene.cast.map((j) => this.actors[j]).find((o) => o && o !== a);
      const look = m.face ?? (other ? [other.root.position.x, other.root.position.z] : null);
      if (look) a.turnTo(look[0], look[1]);
    }
    // establishing shot before anybody speaks
    const c = this.cast();
    if (c.length) {
      const mid = c.reduce((s, a) => s.add(a.root.position), V()).divideScalar(c.length).setY(1.35);
      const axis = c.length > 1 ? c[1].root.position.clone().sub(c[0].root.position).setY(0).normalize() : c[0].forward();
      const perp = V(axis.z, 0, -axis.x);
      this.camera_ = direct(this.host.camera, () => this.host.cols(), [[0, dolly(mid.clone().addScaledVector(perp, 3.2).add(V(0, 0.45, 0)), mid.clone().addScaledVector(perp, 2.5).add(V(0, 0.2, 0)), mid, 44)]], 4);
      this.camera_(0);
    }
  }

  private walk(a: Actor, to: THREE.Vector3) {
    this.moves.set(a, to.setY(a.root.position.y));
  }

  private other(a: Actor, key: CastKey | undefined, line: Line) {
    if (key && this.actors[key] && this.actors[key] !== a) return this.actors[key]!;
    const speaker = this.actors[line.who as CastKey];
    if (speaker && speaker !== a) return speaker;
    return this.cast().find((o) => o !== a);
  }

  private perform(a: Actor, action: NonNullable<Line["act"]>["me"], line: Line, self: CastKey) {
    const partnerKey: CastKey | undefined = self === "linh" ? "an" : self === "an" ? "linh" : this.scene.cast.includes("linh") ? "linh" : "an";
    const b = this.other(a, action === "hug_an" ? "an" : action === "hug_me" ? "me" : partnerKey, line);
    const toward = b ? b.root.position.clone().sub(a.root.position).setY(0).normalize() : a.forward();
    const dist = b ? a.root.position.distanceTo(b.root.position) : 2;
    switch (action) {
      case "step": if (dist > 1.15) this.walk(a, a.root.position.clone().addScaledVector(toward, Math.min(0.55, dist - 1.0))); break;
      case "back": this.walk(a, a.root.position.clone().addScaledVector(toward, -0.45)); break;
      case "turnaway": this.turned.set(a, Math.atan2(toward.x, toward.z) + 2.1); a.pose.headDown = 0.3; break;
      case "lookaway": a.pose.headAway = 1; break;
      case "lookdown": a.pose.headDown = 1; break;
      case "lookat": a.pose.headAway = 0; a.pose.headDown = 0; this.turned.delete(a); break;
      case "reach": if (b) a.reach("R", () => b.bonePos("L_UpperArm").addScaledVector(b.forward(), 0.11)); break;
      case "nod": this.nod = { a, t: 1.2, shake: false }; break;
      case "shake": this.nod = { a, t: 1.4, shake: true }; break;
      case "shrug": a.gesture("m_gestic_shrug_01", 2.5); break;
      case "think": a.gesture("m_gestic_thoughtful_01", 3); break;
      case "tremble": a.pose.tremble = 1; break;
      case "wipe": a.reach("R", () => a.head().addScaledVector(a.forward(), 0.1)); break;
      case "hood": a.reach("R", () => a.head().addScaledVector(a.forward(), 0.08).add(V(0, 0.08, 0))); break;
      case "walk": this.walk(a, a.root.position.clone().addScaledVector(a.forward(), 2.4)); break;
      case "photo": {
        this.photo = this.host.photo?.(a) ?? null;
        const p = this.photo;
        if (p) a.reach("R", () => p.position.clone().add(V(0, -0.08, 0)));
        break;
      }
      case "kneel": a.pose.kneel = 1; a.pose.lean = 0.3; break;
      case "stand": a.pose.kneel = 0; a.pose.lean = 0; break;
      case "shield": {
        a.releaseAll();
        const behind = b ? b.root.position : a.root.position;
        const fwd = a.forward();
        this.walk(a, behind.clone().addScaledVector(fwd, 0.9));
        a.reach("L", () => a.bonePos("L_UpperArm").addScaledVector(a.right(), -0.45).addScaledVector(a.forward(), -0.1).add(V(0, -0.32, 0)));
        a.reach("R", () => a.bonePos("R_UpperArm").addScaledVector(a.right(), 0.45).addScaledVector(a.forward(), -0.1).add(V(0, -0.32, 0)));
        break;
      }
      case "hug_an":
      case "hug_me": {
        if (!b) break;
        this.endContact();
        a.releaseAll();
        b.releaseAll();
        this.turned.clear();
        // both walk in first; arms only close once they are at contact distance
        const mid = a.root.position.clone().add(b.root.position).multiplyScalar(0.5);
        this.walk(a, mid.clone().addScaledVector(toward, -0.2));
        this.walk(b, mid.clone().addScaledVector(toward, 0.2));
        const [tall, small] = a.height > b.height ? [a, b] : [b, a];
        this.contact = { at: this.t + Math.min(2.2, Math.max(0.3, dist / 1.1)), run: () => { this.moves.delete(tall); this.moves.delete(small); hug(tall, small); this.hugging = [tall, small]; } };
        break;
      }
      case "release": this.endContact(); this.photo = null; this.host.photo?.(null); a.releaseAll(); break;
      case "hold_hand": {
        if (!b) break;
        this.endContact();
        // stand side by side facing the same way, one comfortable arm's span apart
        const fwd = b.forward();
        const side = V(-fwd.z, 0, fwd.x);
        if (side.dot(a.root.position.clone().sub(b.root.position)) < 0) side.negate();
        const spot = b.root.position.clone().addScaledVector(side, 0.52);
        this.walk(a, spot);
        this.contact = { at: this.t + Math.min(1.8, a.root.position.distanceTo(spot) / 1.1 + 0.2), run: () => { this.moves.delete(a); a.root.rotation.y = b.root.rotation.y; holdHands(a, b); this.hands = [a, b]; } };
        break;
      }
      case "help_up": {
        if (!b) break;
        this.walk(a, b.root.position.clone().addScaledVector(toward, -0.7));
        b.pose.kneel = 1;
        const meet = () => a.root.position.clone().lerp(b.root.position, 0.5).setY(b.root.position.y + 0.85);
        a.reach("R", meet);
        b.reach("R", meet);
        this.contact = { at: this.t + 2, run: () => { b.pose.kneel = 0; } };
        break;
      }
    }
  }

  private endContact() {
    if (this.hugging) { release(this.hugging[0], this.hugging[1]); this.hugging = null; }
    if (this.hands) { this.hands[0].releaseAll(); this.hands[1].releaseAll(); this.hands = null; }
    this.contact = null;
  }

  private shotFor(line: Line): Shot | null {
    const speaker = this.actors[line.who as CastKey];
    const mine = line.who === "me" || line.who === "an" || line.who === "linh" ? line.act?.[line.who] : undefined;
    const embraced = mine === "hug_an" ? this.actors.an : mine === "hug_me" ? this.actors.me : undefined;
    const listener = embraced ?? (speaker ? this.other(speaker, undefined, line) : undefined);
    const c = this.cast();
    if (!c.length) return null;
    const subject = speaker ?? c[c.length - 1];
    const partner = listener ?? c.find((o) => o !== subject);
    const mark = line.shot === "reveal" ? this.host.landmark?.() : null;
    if (mark) {
      // crane up from behind their shoulders until the town opens out in front of them
      const mid = c.reduce((s, a) => s.add(a.root.position), V()).divideScalar(c.length);
      const away = mid.clone().sub(mark).setY(0).normalize();
      // still inside the storm drain: the crane starts beyond its mouth
      if (mid.z > 64 && Math.abs(mid.x + 11) < 3) return dolly(V(mid.x + 0.6, 1.5, 63.5), V(mid.x + 2.5, 5.5, 58), mark, 48);
      return dolly(mid.clone().addScaledVector(away, 2.6).add(V(0.8, 1.5, 0)), mid.clone().addScaledVector(away, 3.4).add(V(0.4, 5.2, 0)), mark, 48);
    }
    if (line.shot === "photo" && this.photo) {
      const p = this.photo, n = V(0, 0, 1).applyQuaternion(p.quaternion);
      return dolly(p.position.clone().addScaledVector(n, 0.75).add(V(0.12, 0.08, 0)), p.position.clone().addScaledVector(n, 0.5).add(V(0.04, 0.03, 0)), p.position, 30);
    }
    if (line.shot === "track" && c.length > 1) {
      const mid = () => c.reduce((s, a) => s.add(a.root.position), V()).divideScalar(c.length).setY(1.35);
      const fwd = subject.forward();
      return (k) => ({ pos: mid().addScaledVector(fwd, 3.2 - k * 0.4).add(V(0.5, 0.15, 0)), to: mid(), fov: 40 });
    }
    const off = speaker ? null : this.host.focus?.(line.who);
    if (off) {
      const dir = subject.head().sub(off).setY(0).normalize();
      return dolly(off.clone().addScaledVector(dir, 5).add(V(1.2, -0.7, 0)), off.clone().addScaledVector(dir, 3.6).add(V(0.7, -0.5, 0)), off.clone().add(V(0, -0.5, 0)), 46);
    }
    let kind = line.shot ?? "auto";
    if (kind === "auto") kind = (["ots", "close", "two"] as const)[this.index % 3];
    // two faces in an embrace are only readable from the side
    if ((this.hugging || embraced) && kind !== "wide") kind = "two";
    const ahead = subject.head().addScaledVector(subject.forward(), 2);
    switch (kind) {
      case "close": return close(subject, partner && speaker ? partner : ahead, this.index % 2 ? 0.4 : -0.4, 0.95, 29);
      case "xclose": return close(subject, partner && speaker ? partner : ahead, this.index % 2 ? 0.3 : -0.3, 0.72, 25);
      case "ots": return partner ? ots(subject, partner, this.index % 2 ? 1 : -1, 33) : close(subject, ahead);
      case "two": return partner ? two(subject, partner, this.side(subject, partner), this.hugging || embraced ? 1.9 : 2.4, 38) : close(subject, ahead, 0.6, 1.4);
      case "hands": {
        const at = () => subject.bonePos("R_Hand").lerp(partner ? partner.bonePos("L_Hand") : subject.bonePos("L_Hand"), 0.5);
        const p = at().addScaledVector(subject.forward(), 1.25).add(V(0.25, 0.35, 0));
        return dolly(p, p.clone().add(V(-0.1, -0.05, 0)), at, 34);
      }
      default: {
        const mid = c.reduce((s, a) => s.add(a.root.position), V()).divideScalar(c.length).setY(1.2);
        const perp = partner ? V(partner.root.position.z - subject.root.position.z, 0, subject.root.position.x - partner.root.position.x).normalize() : subject.forward();
        return dolly(mid.clone().addScaledVector(perp, 3.6).add(V(0, 0.55, 0)), mid.clone().addScaledVector(perp, 3).add(V(0.3, 0.4, 0)), mid, 46);
      }
    }
  }
  /** keep the camera on the side the speaker is facing, so faces stay visible */
  private side(a: Actor, b: Actor) {
    const d = b.root.position.clone().sub(a.root.position).setY(0).normalize();
    const perp = V(d.z, 0, -d.x);
    return perp.dot(a.forward().add(b.forward())) >= 0 ? 1 : -1;
  }

  /** If furniture or a car is in the way, swing round the subject until the lens has a clear view. */
  private unblocked(shot: Shot): Shot {
    const f = shot(0);
    const at = (angle: number) => f.to.clone().add(f.pos.clone().sub(f.to).applyAxisAngle(V(0, 1, 0), angle));
    const angle = [0, Math.PI, 0.6, -0.6, 2.5, -2.5, 1.2, -1.2, 1.9, -1.9].find((a) => this.host.clear(f.to, at(a))) ?? 0;
    if (!angle) return shot;
    return (k) => {
      const g = shot(k);
      return { ...g, pos: g.to.clone().add(g.pos.sub(g.to).applyAxisAngle(V(0, 1, 0), angle)) };
    };
  }

  private begin(line: Line) {
    const lang = this.host.lang();
    const text = lang === "vi" ? line.vi : line.en;
    this.lineDur = lineDuration(line, lang);
    this.lineT = 0;
    this.host.card("");
    this.host.subtitle(line.who, text, this.lineDur);
    const speaker = this.actors[line.who as CastKey];
    for (const key of this.scene.cast) {
      const a = this.actors[key];
      if (!a) continue;
      const action = line.act?.[key];
      if (a === speaker) {
        a.face.set(line.emo ?? "neutral", line.int ?? 0.85);
        a.face.speak(text, 0.92);
        const g = EMOTION_GESTURE[(line.emo ?? "").split("+")[0]];
        const female = a.cast === "mai" || a.cast === "linh";
        if (!this.hugging && !this.hands && !action && a.pose.kneel < 0.5 && !a.idle.includes("_sit_"))
          a.gesture(g ? g[female ? 1 : 0] : female ? "f_gestic_talk_neutral_01" : "m_gestic_talk_neutral_01", this.lineDur - 0.3);
      } else {
        const react = line.react?.[key];
        if (react) a.face.set(react, 0.8);
        else if (a.face.emotion === "neutral") a.face.set("focused", 0.35);
        else a.face.set(a.face.emotion, Math.max(0.3, a.face.intensity * 0.8));
      }
      a.lookTarget = speaker && a !== speaker ? () => speaker.head() : speaker === a ? () => (this.other(a, undefined, line) ?? a).head() : null;
      if (action) this.perform(a, action, line, key);
    }
    const shot = this.shotFor(line);
    if (shot) this.camera_ = direct(this.host.camera, () => this.host.cols(), [[0, line.shot === "reveal" || line.shot === "photo" ? shot : this.unblocked(shot)]], this.lineDur);
  }

  update(dt: number) {
    if (this.done) return;
    this.t += dt;
    if (this.cardT > 0) this.cardT -= dt;
    else {
      this.lineT += dt;
      if (this.index < 0 || this.lineT >= this.lineDur) {
        if (++this.index >= this.scene.lines.length) return this.finish();
        this.begin(this.scene.lines[this.index]);
      }
    }
    if (this.contact && this.t >= this.contact.at) {
      const c = this.contact;
      this.contact = null;
      c.run();
    }
    for (const [a, to] of this.moves) {
      const d = to.clone().sub(a.root.position).setY(0), len = d.length();
      if (len < 0.04) { a.speed = 0; this.moves.delete(a); continue; }
      const step = Math.min(len, dt * 0.95);
      a.root.position.addScaledVector(d.normalize(), step);
      a.speed = 0.85;
    }
    for (const [a, yaw] of this.turned) a.root.rotation.y += Math.atan2(Math.sin(yaw - a.root.rotation.y), Math.cos(yaw - a.root.rotation.y)) * Math.min(1, dt * 2.4);
    if (this.nod) {
      this.nod.t -= dt;
      const s = Math.sin(this.nod.t * 11);
      if (this.nod.shake) this.nod.a.pose.headAway = this.nod.t > 0 ? s * 0.7 : 0;
      else this.nod.a.pose.headDown = this.nod.t > 0 ? Math.max(0, s) : 0;
      if (this.nod.t <= 0) this.nod = null;
    }
    for (const a of this.cast()) a.update(dt);
    this.camera_?.(Math.min(this.lineT, this.lineDur - 0.01));
    const speaker = this.index >= 0 ? this.actors[this.scene.lines[this.index]?.who as CastKey] : undefined;
    const lit = speaker ?? this.cast()[0];
    if (lit) this.host.light(lit.head(), this.host.camera.position);
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    this.endContact();
    this.host.card("");
    for (const a of this.cast()) {
      a.releaseAll();
      a.lookTarget = null;
      a.speed = 0;
      a.face.set("neutral", 0.4);
    }
    this.onEnd();
  }
  skip() {
    this.finish();
  }
}
