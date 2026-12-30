import * as THREE from "three";
import { canvasTex } from "../world/Materials";
import { FLASH_Q } from "./HandAnimations";

/** The torch model in the right hand plus the world spotlight that follows the camera. */
export class Flashlight {
  model = new THREE.Group();
  light = new THREE.SpotLight(0xfff1d8, 120, 30, 0.5, 0.55, 1.45);
  target = new THREE.Object3D();
  cone: THREE.Mesh;
  private lens: THREE.MeshStandardMaterial;
  on = true;
  level = 1;
  private t = 0;
  /** distance to whatever the beam hits: close surfaces get less power so they do not burn out */
  distance = 6;
  private adapt = 1;

  constructor() {
    const body = new THREE.MeshStandardMaterial({ color: 0x17191a, metalness: 0.75, roughness: 0.38 });
    const grip = new THREE.MeshStandardMaterial({ color: 0x0c0d0d, roughness: 0.85 });
    this.lens = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xfff0cc, emissiveIntensity: 3, roughness: 0.1 });
    // modelled along -Z
    const cyl = (r0: number, r1: number, len: number, z: number, m: THREE.Material) => {
      const g = new THREE.CylinderGeometry(r0, r1, len, 24);
      g.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.z = z;
      this.model.add(mesh);
      return mesh;
    };
    cyl(0.0185, 0.0185, 0.13, 0.015, body);
    for (let i = 0; i < 9; i++) cyl(0.0197, 0.0197, 0.0045, -0.025 + i * 0.01, grip);
    cyl(0.02, 0.019, 0.02, 0.088, grip);
    cyl(0.03, 0.019, 0.028, -0.064, body);
    cyl(0.031, 0.031, 0.022, -0.089, body);
    cyl(0.026, 0.026, 0.003, -0.1, this.lens);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.016), new THREE.MeshStandardMaterial({ color: 0x6e120e, roughness: 0.5 }));
    btn.position.set(0, 0.0205, -0.035);
    this.model.add(btn);

    const cookie = canvasTex(256, 256, (g) => {
      const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, "#ffffff");
      gr.addColorStop(0.22, "#f4f0e4");
      gr.addColorStop(0.3, "#d8d4c8");
      gr.addColorStop(0.55, "#b4b0a6");
      gr.addColorStop(0.62, "#c4c0b4");
      gr.addColorStop(0.8, "#77746c");
      gr.addColorStop(1, "#000000");
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
    });
    this.light.map = cookie;
    this.light.angle = 0.56;
    this.light.penumbra = 0.7;
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.bias = -0.0004;
    this.light.shadow.normalBias = 0.025;
    this.light.shadow.camera.near = 0.15;
    this.light.target = this.target;

    // faint beam in the dusty air
    const cg = new THREE.ConeGeometry(0.9, 3.6, 28, 1, true);
    cg.translate(0, -1.8, 0);
    cg.rotateX(Math.PI / 2);
    this.cone = new THREE.Mesh(cg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { power: { value: 1 } },
      vertexShader: "varying vec3 vP; varying float vF; void main(){ vP=position; vec4 mv=modelViewMatrix*vec4(position,1.); vF=abs(dot(normalize(normalMatrix*normal), normalize(-mv.xyz))); gl_Position=projectionMatrix*mv; }",
      fragmentShader: "uniform float power; varying vec3 vP; varying float vF; void main(){ float d=clamp(-vP.z/3.6,0.,1.); float a=(1.-d)*smoothstep(0.02,0.25,d)*pow(vF,2.)*0.045*power; gl_FragColor=vec4(vec3(1.,.95,.84),a); }",
    }));
    this.cone.frustumCulled = false;
  }

  attachTo(wrist: THREE.Group) {
    // axis that points straight ahead when the hand is in its holding pose
    const axis = new THREE.Vector3(0, 0, -1).applyQuaternion(FLASH_Q.clone().invert());
    this.model.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), axis);
    this.model.position.set(-0.002, -0.034, -0.066);
    wrist.add(this.model);
  }

  set visible(v: boolean) {
    this.model.visible = v;
  }

  update(dt: number, camera: THREE.Camera, battery: number) {
    this.t += dt;
    let level = battery <= 0 ? 0.07 : Math.min(1, 0.4 + battery / 40);
    if (battery < 15 && battery > 0 && Math.sin(this.t * 23) + Math.sin(this.t * 7.3) > 1.35) level *= 0.2;
    this.level = this.on ? level : 0;
    const want = THREE.MathUtils.clamp(Math.pow(Math.max(0.1, this.distance) / 4.5, 1.25), 0.07, 1);
    this.adapt += (want - this.adapt) * Math.min(1, dt * 7);
    this.light.intensity = 105 * this.level * this.adapt;
    this.lens.emissiveIntensity = 3 * this.level;
    const off = new THREE.Vector3(0.14, -0.14, -0.1).applyQuaternion(camera.quaternion);
    this.light.position.copy(camera.position).add(off);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    this.target.position.copy(camera.position).addScaledVector(fwd, 7);
    this.cone.position.copy(this.light.position).addScaledVector(fwd, 0.35);
    this.cone.lookAt(this.cone.position.clone().sub(fwd));
    this.cone.visible = this.level > 0.1;
    (this.cone.material as THREE.ShaderMaterial).uniforms.power.value = this.level;
  }
}
