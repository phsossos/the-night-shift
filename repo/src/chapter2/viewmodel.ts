import * as THREE from "three";
import type { HandRig } from "../player/HandRig";
import { idlePose, type HandPose } from "../player/HandAnimations";
import { cloneModel, type Act } from "./kit";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function orient(dir: THREE.Vector3, dorsal: THREE.Vector3) {
  const z = dir.clone().normalize().negate();
  const y = dorsal.clone().addScaledVector(z, -dorsal.dot(z)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
}
const FIST = [0.5, 0.75, 0.82, 0.86, 0.9];

/**
 * Left-hand equipment: the held weapon (parented to the fist so it can never float)
 * and the camera that is lifted to the eye. Reuses the Chapter 1 hand rig.
 */
export class Viewmodel {
  raise = 0;
  private hand: { root: THREE.Object3D; apply(dt: number, p: HandPose, rate: number): void };
  private weapon = new THREE.Group();
  private cam = new THREE.Group();
  private weaponId: string | null = null;
  private pose: HandPose = idlePose(-1);
  private rig: HandRig;

  constructor(rig: HandRig) {
    this.rig = rig;
    this.hand = (rig as unknown as { left: Viewmodel["hand"] }).left;
    const model = cloneModel("Camera_01");
    const box = new THREE.Box3().setFromObject(model);
    model.position.sub(box.getCenter(new THREE.Vector3()));
    this.cam.add(model);
    this.cam.visible = false;
    rig.scene.add(this.weapon, this.cam);
  }

  setWeapon(id: string | null, _acts: Act[]) {
    if (id === this.weaponId) return;
    this.weaponId = id;
    this.weapon.clear();
    if (!id) return;
    const model = cloneModel(id === "w_bat" ? "baseball_bat" : id === "w_wrench" ? "pipe_wrench" : "korean_fire_extinguisher_01");
    model.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    // turn the longest axis upright, then slide so the grip sits in the palm
    const holder = new THREE.Group();
    holder.add(model);
    if (size.x > size.y && size.x > size.z) holder.rotation.z = Math.PI / 2;
    else if (size.z > size.y) holder.rotation.x = -Math.PI / 2;
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    const c = box.getCenter(new THREE.Vector3()), h = box.max.y - box.min.y;
    const grip = id === "w_extinguisher" ? 0.9 : 0.14;
    holder.position.set(-c.x, -(box.min.y + h * grip), -c.z);
    this.weapon.add(holder);
    this.weapon.scale.setScalar(id === "w_extinguisher" ? 0.6 : 0.72);
  }

  update(dt: number, camera: THREE.Camera, s: { swing: number; blocking: boolean }) {
    const raising = this.raise > 0.01;
    this.cam.visible = raising;
    if (raising) {
      const k = THREE.MathUtils.smoothstep(this.raise, 0, 1);
      this.cam.position.copy(camera.localToWorld(V(0, -0.34 + k * 0.27, -0.34 + k * 0.08)));
      this.cam.quaternion.copy(camera.quaternion);
    }
    const holding = !!this.weaponId && !raising;
    this.weapon.visible = holding;
    if (!holding && !s.blocking && !raising) return;

    const want = idlePose(-1);
    const swing = s.swing >= 0 ? s.swing : -1;
    let tilt = new THREE.Euler(-0.8, 0, -0.12);
    if (raising) {
      want.p.set(-0.11, -0.34 + this.raise * 0.2, -0.3);
      want.q.copy(orient(V(0.6, 0.5, -0.5), V(-0.7, 0.1, 0.7)));
      want.curl = [0.3, 0.4, 0.45, 0.5, 0.55];
    } else if (s.blocking) {
      want.p.set(-0.14, -0.1, -0.42);
      want.q.copy(orient(V(0.7, 0.4, -0.5), V(-0.3, 0.6, 0.7)));
      want.curl = FIST;
      tilt = new THREE.Euler(0, 0, -1.45);
    } else {
      want.p.set(-0.31, -0.31, -0.55);
      want.q.copy(orient(V(0.55, 0.15, -0.8), V(-0.8, 0.25, -0.5)));
      want.curl = FIST;
      if (swing >= 0) {
        // wind back, cut across, recover
        const wind = THREE.MathUtils.smoothstep(swing, 0, 0.14), cut = THREE.MathUtils.smoothstep(swing, 0.14, 0.3), rest = THREE.MathUtils.smoothstep(swing, 0.32, 0.55);
        const a = wind * (1 - cut), b = cut * (1 - rest);
        want.p.x += -0.06 * a + 0.34 * b;
        want.p.y += 0.12 * a - 0.02 * b;
        want.p.z += 0.05 * a - 0.14 * b;
        tilt = new THREE.Euler(-0.8 + 0.9 * a - 0.7 * b, 0, -0.12 + 0.5 * a - 1.3 * b);
      }
    }
    want.elbow.set(-0.44, -0.55, -0.02);
    const k = 1 - Math.exp(-(swing >= 0 ? 40 : 16) * dt);
    this.pose.p.lerp(want.p, k);
    this.pose.q.slerp(want.q, k);
    this.pose.curl = this.pose.curl.map((c, i) => c + (want.curl[i] - c) * k);
    this.pose.elbow.copy(want.elbow);
    this.hand.apply(1, this.pose, 1000);
    this.rig.rig.updateMatrixWorld(true);

    if (holding) {
      const palm = V(0, -0.022, -0.075);
      this.hand.root.localToWorld(palm);
      this.weapon.position.copy(palm);
      this.weapon.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(tilt));
    }
  }
}
