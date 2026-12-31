/** Night outdoors: sky and moon, a matching reflection map, ground mist, and puddles that ripple. */
import * as THREE from "three";
import type { Zone } from "./kit";

export const MOON_DIR = new THREE.Vector3(-0.42, 0.5, -0.76).normalize();

const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return noise(p)*0.55 + noise(p*2.1)*0.3 + noise(p*4.3)*0.15; }
`;

function skyMaterial(glow: number) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uMoon: { value: MOON_DIR }, uTime: { value: 0 }, uGlow: { value: glow } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform vec3 uMoon; uniform float uTime, uGlow; varying vec3 vDir; ${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 col = mix(vec3(0.030, 0.043, 0.056), vec3(0.004, 0.008, 0.018), pow(up, 0.6));
  float m = max(dot(d, uMoon), 0.0);
  vec2 cp = d.xz / (up + 0.22) * 1.7 + vec2(uTime * 0.006, 0.0);
  float cloud = smoothstep(0.42, 0.85, fbm(cp) * 0.75 + fbm(cp * 3.0) * 0.25);
  col += vec3(0.055, 0.07, 0.09) * cloud * (0.35 + 1.5 * pow(m, 6.0)) * smoothstep(0.0, 0.2, d.y);
  col += vec3(0.10, 0.13, 0.17) * pow(m, 40.0) * uGlow;
  float disc = smoothstep(0.99955, 0.99972, m);
  col += vec3(1.05, 1.1, 1.18) * disc * (0.72 + 0.42 * fbm(d.xy * 90.0)) * (1.0 - cloud * 0.55) * uGlow;
  vec3 cell = floor(d * 230.0);
  float star = step(0.9988, fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453));
  col += vec3(0.25) * star * (1.0 - cloud) * smoothstep(0.15, 0.5, d.y);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

/** reflections of an overcast moonlit sky, instead of the studio room used indoors */
export function nightEnvironment(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(20, 32, 16), mat = skyMaterial(3);
  s.add(new THREE.Mesh(geo, mat));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02);
  pm.dispose();
  geo.dispose();
  mat.dispose();
  return rt;
}

export class Atmosphere {
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private mist: THREE.Mesh[] = [];
  private uniforms = { uTime: { value: 0 } };
  constructor(z: Zone, layers: number) {
    this.sky = new THREE.Mesh(z.own(new THREE.SphereGeometry(95, 32, 16)), z.own(skyMaterial(1)));
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    z.group.add(this.sky);
    for (let i = 0; i < layers; i++) {
      const mat = z.own(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime: this.uniforms.uTime, uLayer: { value: i } },
        vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: `uniform float uTime, uLayer; varying vec3 vW; ${NOISE}
void main(){
  float n = fbm(vW.xz * 0.11 + vec2(uTime * (0.03 + uLayer * 0.014), uLayer * 17.0));
  float dist = length(vW.xz - cameraPosition.xz);
  float a = smoothstep(0.45, 0.85, n) * (0.13 - uLayer * 0.028) * smoothstep(2.0, 9.0, dist) * (1.0 - smoothstep(30.0, 44.0, dist));
  gl_FragColor = vec4(0.17, 0.215, 0.255, a);
  #include <colorspace_fragment>
}`,
      }));
      const m = new THREE.Mesh(z.own(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2)), mat);
      m.position.y = 0.22 + i * 0.34;
      m.renderOrder = 4 + i;
      z.group.add(m);
      this.mist.push(m);
    }
  }
  update(time: number, eye: THREE.Vector3) {
    this.uniforms.uTime.value = time;
    this.sky.position.copy(eye);
    this.sky.material.uniforms.uTime.value = time;
    for (const m of this.mist) { m.position.x = eye.x; m.position.z = eye.z; }
  }
}

const RIPPLES = 24, DROPS = 96;
export class Puddles {
  private ripples = Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0));
  private time = { value: 0 };
  private next = 0;
  private drop = 0;
  private spots: [number, number, number, number][] = [];
  private drops: THREE.Points;
  private vel = new Float32Array(DROPS * 3);
  private dripT = 0;
  private z: Zone;

  constructor(z: Zone) {
    this.z = z;
    const g = z.own(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * 3).fill(-5), 3));
    this.drops = new THREE.Points(g, z.own(new THREE.PointsMaterial({ color: 0x9fb6c8, size: 0.028, transparent: true, opacity: 0.8 })));
    this.drops.frustumCulled = false;
    z.group.add(this.drops);
  }

  add(x: number, zz: number, rx: number, rz: number) {
    this.spots.push([x, zz, rx, rz]);
  }

  /** one merged draw call for every puddle in the world */
  build() {
    const pos: number[] = [], uv: number[] = [], seed: number[] = [], nor: number[] = [];
    this.spots.forEach(([x, z, rx, rz], i) => {
      const y = 0.016 + (i % 5) * 0.0008;
      for (const [u, v] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
        pos.push(x + (u * 2 - 1) * rx, y, z + (v * 2 - 1) * rz);
        uv.push(u, v);
        seed.push(i * 7.31);
        nor.push(0, 1, 0);
      }
    });
    const g = this.z.own(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("aUv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
    const m = this.z.own(new THREE.MeshStandardMaterial({ color: 0x07090a, roughness: 0.045, metalness: 0.25, transparent: true, depthWrite: false, envMapIntensity: 3.2 }));
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.time;
      sh.uniforms.uRip = { value: this.ripples };
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 aUv; attribute float aSeed; varying vec2 vPuv; varying float vSeed; varying vec3 vWp;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPuv = aUv; vSeed = aSeed; vWp = (modelMatrix * vec4(position, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
uniform float uTime; uniform vec4 uRip[${RIPPLES}]; varying vec2 vPuv; varying float vSeed; varying vec3 vWp; ${NOISE}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
  float edge = length(vPuv * 2.0 - 1.0) + (fbm(vWp.xz * 1.6 + vSeed) - 0.5) * 1.15;
  float wet = 1.0 - smoothstep(0.62, 0.92, edge);
  if (wet <= 0.01) discard;
  diffuseColor.a = wet * 0.9;`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  vec2 slope = vec2(noise(vWp.xz * 5.0 + uTime * 0.5) - 0.5, noise(vWp.zx * 5.0 - uTime * 0.4) - 0.5) * 0.035;
  for (int i = 0; i < ${RIPPLES}; i++) {
    float age = uTime - uRip[i].z;
    if (age < 0.0 || age > 2.2) continue;
    vec2 d = vWp.xz - uRip[i].xy;
    float r = length(d) + 0.001, front = age * 0.75 + 0.05;
    float env = exp(-abs(r - front) * 9.0) * exp(-age * 1.8) * uRip[i].w;
    slope += d / r * cos((r - front) * 34.0) * env * 0.55;
  }
  normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, -slope.y)), 0.0)).xyz);`);
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    this.z.group.add(mesh);
  }

  wet(x: number, z: number) {
    return this.spots.some(([sx, sz, rx, rz]) => ((x - sx) / rx) ** 2 + ((z - sz) / rz) ** 2 < 0.5);
  }

  /** something struck the ground here; returns true if it hit water */
  impact(x: number, z: number, strength: number) {
    if (!this.wet(x, z)) return false;
    this.ripples[(this.next = (this.next + 1) % RIPPLES)].set(x, z, this.time.value, strength);
    if (strength >= 0.8) {
      const p = this.drops.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let n = 0; n < Math.min(48, Math.round(strength * 16)); n++) {
        const i = (this.drop = (this.drop + 1) % DROPS);
        const a = Math.random() * 6.28, s = 0.3 + Math.random() * strength * 0.6;
        p.setXYZ(i, x, 0.03, z);
        this.vel.set([Math.cos(a) * s, 0.7 + Math.random() * strength, Math.sin(a) * s], i * 3);
      }
    }
    return true;
  }

  update(time: number, dt: number, eye: THREE.Vector3) {
    this.time.value = time;
    // drips off the trees keep the water alive when nobody is moving
    if ((this.dripT -= dt) <= 0) {
      this.dripT = 0.18;
      const near = this.spots.filter(([x, z]) => Math.abs(x - eye.x) < 14 && Math.abs(z - eye.z) < 14);
      const s = near[(Math.random() * near.length) | 0];
      if (s) this.impact(s[0] + (Math.random() - 0.5) * s[2], s[1] + (Math.random() - 0.5) * s[3], 0.28);
    }
    const p = this.drops.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < DROPS; i++) {
      if (p.getY(i) < 0) continue;
      this.vel[i * 3 + 1] -= 9.8 * dt;
      p.setXYZ(i, p.getX(i) + this.vel[i * 3] * dt, p.getY(i) + this.vel[i * 3 + 1] * dt, p.getZ(i) + this.vel[i * 3 + 2] * dt);
    }
    p.needsUpdate = true;
  }
}
