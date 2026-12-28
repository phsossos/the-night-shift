import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import url from "../assets/explorer.glb?url";

export interface CharacterTemplate {
  scene: THREE.Group;
  clips: Map<string, THREE.AnimationClip>;
  /** natural ground speed (m/s) of each gait clip */
  speeds: Record<string, number>;
  height: number;
}

let pending: Promise<CharacterTemplate> | null = null;

/** Loads the GLB once. Geometry, materials, textures and clips are shared by every remote player. */
export function loadCharacter(): Promise<CharacterTemplate> {
  pending ??= new GLTFLoader()
    .loadAsync(url)
    .then((gltf) => {
      gltf.scene.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
      });
      const extras = gltf.scene.userData as { speeds: Record<string, number>; height: number };
      return { scene: gltf.scene, clips: new Map(gltf.animations.map((c) => [c.name, c])), speeds: extras.speeds, height: extras.height };
    })
    .catch((err) => {
      pending = null;
      throw err;
    });
  return pending;
}

export function instantiate(t: CharacterTemplate) {
  const root = clone(t.scene) as THREE.Group;
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    // a generous fixed bound covers every pose, so off-screen players are still culled
    if (m.isSkinnedMesh) m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
  });
  return root;
}

export function disposeCharacterAsset() {
  const p = pending;
  pending = null;
  void p?.then((t) => {
    t.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.normalMap?.dispose();
      mat.dispose();
    });
  });
}
