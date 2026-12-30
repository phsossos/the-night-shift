import * as THREE from "three";
import { CharacterTemplate, instantiate } from "../character/CharacterAsset";
import { CharacterAnimator } from "../character/CharacterAnimator";
import { NetPlayer, SLOT_BADGES, SLOT_COLORS } from "./protocol";
import { MOBILE, perf } from "../graphics/quality";

/** remote players are drawn this far in the past, so there are always two samples to blend */
const DELAY = 130;
const NAME_RANGE = 18;
/** turns the fallen pose so the head points at whoever is pulling */
const DRAG_BODY_TURN = Math.PI;
/** length of the grab motion when a drag begins */
const GRAB_SECONDS = 0.7;

interface Sample { t: number; x: number; y: number; z: number; yaw: number; pitch: number; zone: string }

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class RemotePlayer {
  readonly root: THREE.Group;
  readonly animator: CharacterAnimator;
  latest!: NetPlayer;
  /** the other end of a drag, when there is one */
  linked: { x: number; z: number } | null = null;
  private bodyYaw = 0;
  private animDt = 0;
  private grab = 0;
  private wasDragging = false;
  private frame = 0;
  private buf: Sample[] = [];
  private tag: THREE.Sprite;
  private torch = new THREE.Group();
  private bones: Record<string, THREE.Object3D> = {};
  private aim = 0;
  private prev = new THREE.Vector3();
  private prevYaw = 0;
  private speed = 0;
  private fresh = true;

  constructor(template: CharacterTemplate, readonly light: THREE.SpotLight) {
    this.root = instantiate(template);
    this.root.rotation.order = "YXZ";
    this.animator = new CharacterAnimator(this.root, template);
    for (const n of ["RightArm", "RightForeArm", "RightHand", "RightHandMiddle1", "Head", "LeftArm", "LeftForeArm", "LeftHand"])
      this.bones[n] = this.root.getObjectByName("mixamorig" + n)!;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.17, 12), new THREE.MeshStandardMaterial({ color: 0x17191a, metalness: 0.7, roughness: 0.4 }));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.02, 12), new THREE.MeshBasicMaterial({ color: 0xfff0cc }));
    body.rotation.x = Math.PI / 2;
    lens.position.z = -0.087;
    lens.rotation.y = Math.PI;
    lens.name = "lens";
    this.torch.add(body, lens);
    this.root.add(this.torch);

    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false }));
    this.tag.position.y = template.height + 0.2;
    this.root.add(this.tag);
  }

  private label(p: NetPlayer) {
    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 64;
    const g = c.getContext("2d")!;
    const text = `${SLOT_BADGES[p.slot % 4]} ${p.name}${p.connected ? "" : " …"}`;
    g.font = "600 30px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 6;
    g.strokeStyle = "rgba(0,0,0,.85)";
    g.strokeText(text, 192, 32);
    g.fillStyle = SLOT_COLORS[p.slot % 4];
    g.fillText(text, 192, 32);
    this.tag.material.map?.dispose();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.tag.material.map = tex;
    this.tag.material.needsUpdate = true;
  }

  push(p: NetPlayer, now: number) {
    const old = this.latest as NetPlayer | undefined;
    if (!old || old.name !== p.name || old.slot !== p.slot || old.connected !== p.connected) this.label(p);
    this.latest = { ...p };
    const last = this.buf[this.buf.length - 1];
    // a zone change or a respawn is a real jump: never interpolate across it
    if (last && (last.zone !== p.zone || Math.hypot(last.x - p.x, last.z - p.z) > 4)) {
      this.buf.length = 0;
      this.fresh = true;
    }
    // patches also arrive when only someone else changed: an unchanged pose is not a new sample
    if (last && now - last.t < 100 && last.x === p.x && last.z === p.z && last.y === p.y && last.yaw === p.yaw && last.pitch === p.pitch && !p.dragger) return;
    this.buf.push({ t: now, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, zone: p.zone });
    while (this.buf.length > 30) this.buf.shift();
  }

  update(dt: number, now: number, camera: THREE.Camera, zone: NetPlayer["zone"]) {
    const p = this.latest;
    if (!p || !this.buf.length) return;
    const at = now - DELAY;
    while (this.buf.length > 2 && this.buf[1].t <= at) this.buf.shift();
    const a = this.buf[0], b = this.buf[1] ?? a;
    const k = b.t > a.t ? THREE.MathUtils.clamp((at - a.t) / (b.t - a.t), 0, 1) : 1;
    const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = a.y + (b.y - a.y) * k;
    const yaw = a.yaw + wrap(b.yaw - a.yaw) * k, pitch = a.pitch + (b.pitch - a.pitch) * k;

    const dx = x - this.prev.x, dz = z - this.prev.z;
    const raw = this.fresh ? 0 : Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    this.speed += (Math.min(raw, 6) - this.speed) * Math.min(1, dt * 10);
    const forward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
    const turnRate = this.fresh ? 0 : wrap(yaw - this.prevYaw) / Math.max(dt, 1e-3);
    this.prev.set(x, 0, z);
    this.prevYaw = yaw;
    this.fresh = false;

    const downed = p.cond ? p.cond !== "up" : p.downed;
    this.root.visible = p.zone === zone && !p.hidden;
    this.light.visible = true;
    this.light.intensity = 0;
    if (!this.root.visible) return;
    // the model faces -Z, the same way the camera does at yaw 0
    this.root.position.set(x, y, z);
    // a rescuer hauls backwards, facing the body; a dragged body turns head-first toward the rescuer
    const link = this.linked;
    const facing = link ? Math.atan2(x - link.x, z - link.z) : yaw;
    this.bodyYaw = link ? facing : downed ? this.bodyYaw : yaw;
    this.root.rotation.y = downed && link ? facing + DRAG_BODY_TURN : downed ? this.bodyYaw : facing;
    // phone mode: distant teammates animate less often
    this.animDt += dt;
    const skip = perf.mobile && camera.position.distanceTo(this.root.position) > MOBILE.animationRange && ++this.frame % 3 !== 0;
    // bend down and take hold the moment a drag starts (the clip plays once)
    if (p.dragging && !this.wasDragging) this.grab = GRAB_SECONDS;
    this.wasDragging = !!p.dragging;
    this.grab = p.dragging ? Math.max(0, this.grab - dt) : 0;
    if (!skip) this.animator.update(this.animDt, {
      speed: downed ? 0 : this.speed, direction: p.dragging || forward < -0.002 ? -1 : 1, turnRate,
      crouch: p.crouch || !!p.dragging, height: y, action: this.grab > 0 ? "pickup" : p.reviver || p.dragger ? "" : p.action, downed,
    });
    if (!skip) this.animDt = 0;
    this.root.updateMatrixWorld(true);

    if (p.dragging && link) {
      // both hands reach down to the shoulders of the body
      const reach = Math.hypot(x - link.x, z - link.z) || 1;
      const grip = new THREE.Vector3(link.x + ((x - link.x) / reach) * 0.5, 0.3, link.z + ((z - link.z) / reach) * 0.5);
      for (const side of ["Right", "Left"]) {
        const arm = this.bones[side + "Arm"];
        const to = grip.clone().sub(arm.getWorldPosition(new THREE.Vector3())).normalize();
        this.point(side + "Arm", side + "ForeArm", to, 0.9);
        this.point(side + "ForeArm", side + "Hand", to, 0.9);
      }
    }
    this.aim += ((p.flashlight && !downed && !p.action && !p.dragging ? 1 : 0) - this.aim) * Math.min(1, dt * 8);
    const q = this.root.getWorldQuaternion(new THREE.Quaternion());
    const dir = (vx: number, vy: number, vz: number) => new THREE.Vector3(vx, vy, vz).normalize().applyQuaternion(q);
    const sp = Math.sin(pitch), cp = Math.cos(pitch);
    if (this.aim > 0.01) {
      this.point("RightArm", "RightForeArm", dir(0.14, -0.86, -0.42), this.aim);
      this.point("RightForeArm", "RightHand", dir(-0.04, sp, -cp), this.aim);
      this.point("RightHand", "RightHandMiddle1", dir(-0.02, sp, -cp), this.aim);
    }
    const hand = this.bones.RightHandMiddle1.getWorldPosition(new THREE.Vector3());
    const beam = dir(0, sp, -cp);
    this.torch.visible = this.aim > 0.5;
    this.torch.position.copy(this.root.worldToLocal(hand.clone().addScaledVector(beam, 0.02).add(dir(0, -0.02, 0))));
    this.torch.rotation.set(pitch, 0, 0);
    if (this.torch.visible) {
      this.light.intensity = 45 * this.aim;
      this.light.position.copy(hand).addScaledVector(beam, 0.12);
      this.light.target.position.copy(hand).addScaledVector(beam, 6);
      this.light.target.updateMatrixWorld();
    }

    const d = camera.position.distanceTo(this.root.position);
    this.tag.visible = d > 0.9 && d < NAME_RANGE;
    this.tag.material.opacity = THREE.MathUtils.clamp((NAME_RANGE - d) / 6, 0, 1);
    // world-sized nearby, but never more than a sliver of the screen
    const s = Math.min(1, d / 3);
    this.tag.scale.set(1.2 * s, 0.2 * s, 1);
    const crouched = p.crouch || downed;
    this.tag.position.y = this.bones.Head.getWorldPosition(new THREE.Vector3()).y - y + (crouched ? 0.32 : 0.36);
  }

  /** rotate `bone` so that the segment to `child` points along `dir` (world space) */
  private point(bone: string, child: string, dir: THREE.Vector3, weight: number) {
    const b = this.bones[bone], c = this.bones[child];
    const from = c.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3())).normalize();
    const world = new THREE.Quaternion().setFromUnitVectors(from, dir).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    const local = b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world);
    b.quaternion.slerp(local, weight);
    b.updateWorldMatrix(false, true);
  }

  dispose() {
    this.animator.dispose();
    this.root.removeFromParent();
    this.light.intensity = 0;
    this.root.traverse((o) => {
      const s = o as THREE.SkinnedMesh;
      if (s.isSkinnedMesh) s.skeleton.dispose();
    });
    // geometry and textures of the body are shared; only the torch and the name tag are ours
    this.torch.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    this.tag.material.map?.dispose();
    this.tag.material.dispose();
  }
}
