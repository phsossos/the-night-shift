import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

const MAX = 16;
/** shared by every water surface: one clock, one ring buffer of disturbances, one quality switch */
export const waterUniforms = {
  uTime: { value: 0 },
  uDetail: { value: 2 },
  uRipples: { value: Array.from({ length: MAX }, () => new THREE.Vector3(0, 0, -100)) },
};
let next = 0;
export function disturb(x: number, z: number, strength = 1) {
  waterUniforms.uRipples.value[next].set(x, z, waterUniforms.uTime.value - (1 - strength) * 0.6);
  next = (next + 1) % MAX;
}

const WAVES = /* glsl */ `
uniform float uTime, uDetail, uRain, uChop, uMirror;
uniform vec3 uRipples[${MAX}];
float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(wh(i), wh(i+vec2(1,0)), f.x), mix(wh(i+vec2(0,1)), wh(i+vec2(1,1)), f.x), f.y); }
float waveHeight(vec2 p){
  float t = uTime;
  float h = sin(dot(p, vec2(2.1, .7)) + t*1.7) * .012 + sin(dot(p, vec2(-.9, 2.6)) + t*2.3) * .008;
  h += (wn(p*2.4 + vec2(t*.35, -t*.22)) - .5) * .03;
  if (uDetail > .5) h += (wn(p*6.3 - vec2(t*.5, -t*.41)) - .5) * .011;
  if (uDetail > 1.5) h += (wn(p*15. + vec2(-t*.9, t*.7)) - .5) * .0035;
  h *= uChop;
  for (int i = 0; i < ${MAX}; i++) {
    float age = t - uRipples[i].z;
    if (age < 0. || age > 3.) continue;
    float d = length(p - uRipples[i].xy), front = d - age * .9;
    h += sin(front * 22.) * exp(-front*front*14.) * exp(-age*1.4) * .02 / (1. + d);
  }
  if (uRain > 0.) {
    // each cell gets its own drop on its own clock
    for (int k = 0; k < 2; k++) {
      vec2 q = p * 2.2 + float(k) * 17.3, c = floor(q);
      float ph = fract(t * (.6 + wh(c) * .5) + wh(c + 7.));
      vec2 o = vec2(wh(c + 1.3), wh(c + 2.9)) * .5 + .25;
      float d = length(q - c - o), front = d - ph * .5;
      h += sin(front * 48.) * exp(-front*front*260.) * (1. - ph) * .006 * uRain;
    }
  }
  return h;
}
vec3 waveNormal(vec2 p){
  const float e = .025;
  float h = waveHeight(p);
  return normalize(vec3((h - waveHeight(p + vec2(e, 0.))) / e, 1., (h - waveHeight(p + vec2(0., e))) / e));
}
`;

export interface WaterOptions {
  color?: number;
  opacity?: number;
  rain?: number;
  chop?: number;
  /** ragged alpha outline for puddles (uses the mesh uv) */
  puddle?: boolean;
  /** how much sky and lamps the surface throws back */
  mirror?: number;
}

export function waterMaterial(o: WaterOptions = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: o.color ?? 0x0a1c18, roughness: 0.04, metalness: 0.1, transparent: true, opacity: o.opacity ?? 0.9, envMapIntensity: 1.6 * (o.mirror ?? 1), specularIntensity: o.mirror ?? 1, depthWrite: !o.puddle });
  const own = { uRain: { value: o.rain ?? 0 }, uChop: { value: o.chop ?? 1 }, uMirror: { value: o.mirror ?? 1 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, waterUniforms, own);
    s.vertexShader = "varying vec3 vWater; varying vec2 vPud;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWater = (modelMatrix * vec4(position, 1.)).xyz; vPud = uv * 2. - 1.;");
    s.fragmentShader = "varying vec3 vWater; varying vec2 vPud;\n" + WAVES + s.fragmentShader
      .replace("#include <normal_fragment_maps>", "vec3 wN = waveNormal(vWater.xz);\nnormal = normalize((viewMatrix * vec4(wN, 0.)).xyz);")
      .replace("#include <opaque_fragment>", `
{ float fres = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.);
  // cold depth looking down, a grey sheen at grazing angles
  outgoingLight += (vec3(.045, .075, .085) * fres * 2.2 + max(0., wN.x + wN.z) * vec3(.012, .02, .022)) * uMirror;
  diffuseColor.a = mix(diffuseColor.a, 1., fres);
  ${o.puddle ? "float edge = length(vPud) + (wn(vPud*3.1 + vWater.xz*1.7) - .5)*.7; diffuseColor.a *= 1. - smoothstep(.65, .95, edge);" : ""}
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (o.puddle ? "puddle" : "water");
  return m;
}

export function waterPlane(w: number, d: number, x: number, y: number, z: number, o: WaterOptions = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), waterMaterial(o));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

/** High quality pool: a real planar mirror, bent by the same waves. One extra render pass. */
export function mirrorPool(w: number, d: number) {
  const own = { uRain: { value: 0.6 }, uChop: { value: 1 } };
  const r = new Reflector(new THREE.PlaneGeometry(w, d), {
    textureWidth: 512,
    textureHeight: 512,
    color: 0x1b4a58,
    shader: {
      name: "RippleMirror",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWater;
void main(){ vUv = textureMatrix * vec4(position,1.); vWater = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vWater;
${WAVES}
void main(){
  vec3 n = waveNormal(vWater.xz);
  vec4 uv = vUv; uv.xy += n.xz * .55 * uv.w;
  vec3 refl = texture2DProj(tDiffuse, uv).rgb;
  vec3 view = normalize(cameraPosition - vWater);
  float fres = pow(1. - clamp(dot(n, view), 0., 1.), 3.);
  vec3 deep = color * .16;
  float glint = pow(max(dot(reflect(-view, n), normalize(vec3(.2,.7,-.4))), 0.), 90.);
  gl_FragColor = vec4(mix(deep, refl * vec3(.75,.9,1.), .22 + .75*fres) + glint * vec3(.5,.8,.9), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    },
  });
  Object.assign((r.material as THREE.ShaderMaterial).uniforms, waterUniforms, own);
  r.rotation.x = -Math.PI / 2;
  return r;
}
