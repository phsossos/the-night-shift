import * as THREE from "three";
import tileUrl from "../assets/tile.jpg?inline";
import floorUrl from "../assets/floor.jpg?inline";
import concreteUrl from "../assets/concrete.jpg?inline";
import plasterUrl from "../assets/plaster.jpg?inline";
import metalUrl from "../assets/metal.jpg?inline";
import skinUrl from "../assets/skin.jpg?inline";

export type MatName =
  | "tile" | "tileGreen" | "floor" | "concrete" | "concreteDark" | "plaster" | "metal" | "metalDark" | "rust"
  | "chrome" | "wood" | "fabric" | "sheet" | "curtain" | "plastic" | "black" | "white" | "red" | "yellow"
  | "asphalt" | "ground" | "foliage" | "bark" | "paper" | "glass" | "screen" | "rubber" | "ceiling" | "bone";

export const textures: Record<string, THREE.Texture> = {};
export const mats = {} as Record<MatName, THREE.MeshStandardMaterial>;

function loadImg(url: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null); // fall back to flat colour
    img.src = url;
  });
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Derive a normal map from the albedo luminance (Sobel). */
function normalFrom(img: HTMLImageElement, strength: number) {
  const S = 512;
  return canvasTex(S, S, (g) => {
    g.drawImage(img, 0, 0, S, S);
    const src = g.getImageData(0, 0, S, S).data;
    const out = g.createImageData(S, S);
    const L = (x: number, y: number) => {
      const i = (((y + S) % S) * S + ((x + S) % S)) * 4;
      return (src[i] + src[i + 1] + src[i + 2]) / 765;
    };
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const dx = (L(x + 1, y) - L(x - 1, y)) * strength;
        const dy = (L(x, y + 1) - L(x, y - 1)) * strength;
        const l = Math.hypot(dx, dy, 1);
        const i = (y * S + x) * 4;
        out.data[i] = (-dx / l) * 127 + 128;
        out.data[i + 1] = (dy / l) * 127 + 128;
        out.data[i + 2] = (1 / l) * 127 + 128;
        out.data[i + 3] = 255;
      }
    g.putImageData(out, 0, 0);
  }, false);
}

export function noiseCanvas(base: string, amount: number, S = 256, extra?: (g: CanvasRenderingContext2D) => void) {
  return canvasTex(S, S, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < S * S * 0.25; i++) {
      const v = Math.random() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${Math.random() * amount})`;
      g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * S, y = Math.random() * S, r = 6 + Math.random() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(30,24,16,${amount * 1.4})`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    extra?.(g);
  });
}

export async function loadMaterials(progress: (p: number) => void) {
  const urls: [string, string][] = [
    ["tile", tileUrl], ["floor", floorUrl], ["concrete", concreteUrl], ["plaster", plasterUrl], ["metal", metalUrl], ["skin", skinUrl],
  ];
  const imgs: Record<string, HTMLImageElement | null> = {};
  let n = 0;
  for (const [k, u] of urls) {
    imgs[k] = await loadImg(u);
    progress(++n / (urls.length + 2));
  }
  const nmaps: Record<string, THREE.Texture | null> = {};
  for (const [k] of urls) {
    const img = imgs[k];
    const t = img ? new THREE.Texture(img) : noiseCanvas("#777", 0.2);
    t.colorSpace = THREE.SRGBColorSpace;
    // mirrored repeat hides any seam in the source image
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.anisotropy = 8;
    t.needsUpdate = true;
    textures[k] = t;
    const nm = img ? normalFrom(img, k === "tile" || k === "floor" ? 2.2 : 3) : null;
    if (nm) nm.wrapS = nm.wrapT = THREE.MirroredRepeatWrapping;
    nmaps[k] = nm;
    await new Promise((r) => setTimeout(r, 0));
  }
  progress(0.9);

  const std = (o: THREE.MeshStandardMaterialParameters, tex?: string, scale = 2) => {
    const m = new THREE.MeshStandardMaterial(o);
    if (tex) {
      m.map = textures[tex];
      m.normalMap = nmaps[tex];
    }
    m.userData.scale = scale;
    return m;
  };
  const fabric = noiseCanvas("#8b8a7c", 0.12);
  const sheet = noiseCanvas("#b9b6a6", 0.1, 256, (g) => {
    for (let i = 0; i < 5; i++) {
      g.fillStyle = `rgba(90,40,20,${0.05 + Math.random() * 0.12})`;
      g.beginPath();
      g.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 30, 6 + Math.random() * 20, Math.random() * 3, 0, 7);
      g.fill();
    }
  });
  const wood = noiseCanvas("#4a3525", 0.14, 256, (g) => {
    for (let i = 0; i < 80; i++) {
      g.strokeStyle = `rgba(20,10,5,${Math.random() * 0.35})`;
      g.beginPath();
      const y = Math.random() * 256;
      g.moveTo(0, y);
      g.bezierCurveTo(80, y + 6, 170, y - 6, 256, y + 2);
      g.stroke();
    }
  });
  for (const t of [fabric, sheet, wood]) t.wrapS = t.wrapT = THREE.RepeatWrapping;

  Object.assign(mats, {
    tile: std({ color: 0xc4cbc4, roughness: 0.42 }, "tile", 1.6),
    tileGreen: std({ color: 0x557a6c, roughness: 0.34 }, "tile", 1.6),
    floor: std({ color: 0xbdb7a8, roughness: 0.5 }, "floor", 2.4),
    concrete: std({ color: 0x9aa09e, roughness: 0.85 }, "concrete", 3),
    concreteDark: std({ color: 0x565c5c, roughness: 0.7 }, "concrete", 2.5),
    plaster: std({ color: 0xaab0a4, roughness: 0.88 }, "plaster", 3),
    ceiling: std({ color: 0x6f7470, roughness: 0.95 }, "plaster", 4),
    metal: std({ color: 0x9aa39f, roughness: 0.48, metalness: 0.6 }, "metal", 1.5),
    metalDark: std({ color: 0x4a5150, roughness: 0.45, metalness: 0.7 }, "metal", 1.2),
    rust: std({ color: 0x8a5a3e, roughness: 0.78, metalness: 0.45 }, "metal", 1),
    chrome: std({ color: 0xaab0b2, roughness: 0.28, metalness: 0.92 }),
    wood: std({ map: wood, roughness: 0.66 }, undefined, 1),
    fabric: std({ map: fabric, roughness: 0.95 }, undefined, 0.8),
    sheet: std({ map: sheet, roughness: 0.9 }, undefined, 1.2),
    curtain: std({ map: sheet, color: 0x4d645e, roughness: 0.96, side: THREE.DoubleSide }, undefined, 1),
    plastic: std({ color: 0x8c8874, roughness: 0.55 }),
    black: std({ color: 0x121314, roughness: 0.55 }),
    white: std({ color: 0xbfc0b8, roughness: 0.5 }),
    red: std({ color: 0x6e120e, roughness: 0.4 }),
    yellow: std({ color: 0x9a7b22, roughness: 0.6 }),
    asphalt: std({ color: 0x55595c, roughness: 0.38, metalness: 0.1 }, "concrete", 4),
    ground: std({ color: 0x2a3024, roughness: 1 }, "concrete", 2),
    foliage: std({ color: 0x1a2a1c, roughness: 1, side: THREE.DoubleSide }),
    bark: std({ color: 0x2b211a, roughness: 1 }),
    paper: std({ color: 0xb5ae94, roughness: 0.95, side: THREE.DoubleSide }),
    glass: std({ color: 0x8fb0b0, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    screen: std({ color: 0x07100c, emissive: 0x0d3320, emissiveIntensity: 0.9, roughness: 0.15 }),
    rubber: std({ color: 0x1b1b19, roughness: 0.85 }),
    bone: std({ color: 0x9d9274, roughness: 0.7 }),
  } satisfies Record<MatName, THREE.MeshStandardMaterial>);
  progress(1);
}

export function signTexture(lines: string[], bg: string, fg: string, w = 512, h = 128) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const lh = h / (lines.length + 0.4);
    lines.forEach((l, i) => {
      let size = lh * 0.82;
      g.font = `bold ${size}px "Arial Narrow", Arial, sans-serif`;
      while (g.measureText(l).width > w * 0.92) g.font = `bold ${(size -= 2)}px "Arial Narrow", Arial, sans-serif`;
      g.fillText(l, w / 2, lh * (i + 0.7));
    });
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(20,14,8,${Math.random() * 0.25})`;
      g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 5, Math.random() * 3);
    }
  });
}

const bloodCache = new Map<string, THREE.Texture>();
/** Narrative blood decals: pool, drag, hand, drops, spray, scratches, footprints. */
export function decalTexture(kind: string) {
  let t = bloodCache.get(kind);
  if (t) return t;
  t = canvasTex(256, 256, (g) => {
    const red = (a: number) => `rgba(${48 + Math.random() * 30},${3 + Math.random() * 5},2,${a})`;
    const blob = (x: number, y: number, r: number, a: number) => {
      g.fillStyle = red(a);
      g.beginPath();
      for (let k = 0; k <= 14; k++) {
        const an = (k / 14) * Math.PI * 2, rr = r * (0.7 + Math.random() * 0.5);
        g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
      }
      g.fill();
    };
    if (kind === "pool") {
      for (let i = 0; i < 26; i++) blob(128 + (Math.random() - 0.5) * 90, 128 + (Math.random() - 0.5) * 70, 12 + Math.random() * 34, 0.55);
      for (let i = 0; i < 70; i++) blob(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 4, 0.7);
    } else if (kind === "drag") {
      for (let s = 0; s < 9; s++) {
        g.strokeStyle = red(0.25 + Math.random() * 0.5);
        g.lineWidth = 3 + Math.random() * 16;
        g.beginPath();
        const x = 90 + s * 9;
        g.moveTo(x, 0);
        g.bezierCurveTo(x + 20 * Math.random(), 80, x - 20 * Math.random(), 170, x + (Math.random() - 0.5) * 14, 256);
        g.stroke();
      }
    } else if (kind === "hand") {
      blob(128, 160, 42, 0.85);
      [[-52, -18, -0.9], [-28, -70, -0.3], [2, -82, 0], [30, -74, 0.25], [52, -48, 0.55]].forEach(([dx, dy, a]) => {
        g.save();
        g.translate(128 + dx, 150 + dy);
        g.rotate(a);
        g.fillStyle = red(0.85);
        g.beginPath();
        g.ellipse(0, 0, 11, 36, 0, 0, 7);
        g.fill();
        g.restore();
      });
      g.fillStyle = red(0.6);
      for (let i = 0; i < 4; i++) g.fillRect(100 + i * 18, 180, 4 + Math.random() * 4, 30 + Math.random() * 46);
    } else if (kind === "drops") {
      for (let i = 0; i < 22; i++) blob(90 + Math.random() * 76, i * 12, 3 + Math.random() * 7, 0.85);
    } else if (kind === "scratch") {
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 3; k++) {
          const x = 40 + i * 42 + k * 3, y = 30 + Math.random() * 40;
          g.strokeStyle = k === 1 ? "rgba(225,220,200,.55)" : "rgba(10,8,6,.8)";
          g.lineWidth = 3 - k * 0.6;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + 20, y + 90, x + 34 + Math.random() * 14, y + 180);
          g.stroke();
        }
    } else if (kind === "foot") {
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? 150 : 105, y = 30 + i * 62;
        blob(x, y, 15, 0.6);
        blob(x, y + 26, 10, 0.55);
      }
    } else {
      // crack / grime
      g.strokeStyle = "rgba(8,8,8,.7)";
      for (let i = 0; i < 7; i++) {
        let x = 128, y = 128;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        const a = Math.random() * 7;
        for (let k = 0; k < 8; k++) g.lineTo((x += Math.cos(a) * 15 + (Math.random() - 0.5) * 18), (y += Math.sin(a) * 15 + (Math.random() - 0.5) * 18));
        g.stroke();
      }
    }
  });
  bloodCache.set(kind, t);
  return t;
}
