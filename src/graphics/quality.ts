/**
 * The "Mobile / Ultra Low" preset, below Low. Geometry, materials, the torch and the lighting design stay;
 * what goes is render-target work (post-processing, shadows), pixels, texture memory and spare lights.
 */
import * as THREE from "three";

export const MOBILE = {
  /** internal pixels per CSS pixel (device pixel ratio is never used above 1) */
  renderScale: 0.62,
  minRenderScale: 0.5,
  frameMs: 1000 / 30,
  textureSize: 512,
  lamps: { ch1: 3, ch2: 4 },
  far: { ch1: 70, ch2: 130 },
  /** remote characters farther than this animate at a third of the rate */
  animationRange: 12,
  smallObjectRange: 10,
};

/** read by systems that have no access to the settings object */
export const perf = { mobile: false };

export function isLowPowerTouchDevice() {
  if (typeof navigator === "undefined" || !(navigator.maxTouchPoints > 0)) return false;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 8;
  return memory <= 4 || cores <= 6 || Math.min(screen.width, screen.height) <= 430;
}

export const mobilePixelRatio = () => Math.min(window.devicePixelRatio || 1, 1) * MOBILE.renderScale;

const originals = new WeakMap<THREE.Texture, { image: unknown; anisotropy: number }>();

function shrink(texture: THREE.Texture, mobile: boolean) {
  const saved = originals.get(texture);
  if (!mobile) {
    if (!saved) return;
    texture.image = saved.image;
    texture.anisotropy = saved.anisotropy;
    originals.delete(texture);
  } else {
    if (saved) return;
    const image = texture.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (!image || !image.width || (texture as THREE.CompressedTexture).isCompressedTexture || (texture as THREE.DataTexture).isDataTexture) return;
    originals.set(texture, { image, anisotropy: texture.anisotropy });
    texture.anisotropy = 1;
    const k = MOBILE.textureSize / Math.max(image.width, image.height);
    if (k < 1) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * k));
      canvas.height = Math.max(1, Math.round(image.height * k));
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      texture.image = canvas;
    }
  }
  // the GPU copy has a different size now: release it so it is allocated again
  texture.dispose();
  texture.needsUpdate = true;
}

/** Apply or undo the reduced texture budget, and recompile materials after a shadow toggle. */
export function applyMaterialBudget(roots: THREE.Object3D[], mobile: boolean, recompile: boolean) {
  const done = new Set<THREE.Texture>();
  for (const root of roots)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.material) return;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (recompile) material.needsUpdate = true;
        for (const value of Object.values(material)) {
          const texture = value as THREE.Texture;
          if (!texture?.isTexture || done.has(texture) || (texture as unknown as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) continue;
          done.add(texture);
          shrink(texture, mobile);
        }
      }
    });
}

/** Scene and first-person hands straight to the screen: no render targets, no post passes. */
export function renderDirect(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, hands: THREE.Scene | null) {
  r.setRenderTarget(null);
  r.autoClear = true;
  r.render(scene, camera);
  if (hands) {
    r.autoClear = false;
    r.clearDepth();
    r.render(hands, camera);
    r.autoClear = true;
  }
}

const centre = new THREE.Vector3();
/**
 * Small objects far away stop being drawn. Uses render layers, so it never fights the
 * game's own `visible` logic for pickups, doors and props.
 */
export function cullSmall(root: THREE.Object3D, from: THREE.Vector3, mobile: boolean) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    let far = false;
    if (mobile) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const sphere = mesh.geometry.boundingSphere!;
      const radius = sphere.radius * mesh.matrixWorld.getMaxScaleOnAxis();
      centre.copy(sphere.center).applyMatrix4(mesh.matrixWorld);
      far = radius < 0.7 && centre.distanceTo(from) > MOBILE.smallObjectRange + radius * 10;
    }
    mesh.layers.set(far ? 1 : 0);
  });
}
