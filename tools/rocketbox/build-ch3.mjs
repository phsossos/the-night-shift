// Chapter 3 cast: Microsoft Rocketbox (MIT) avatars with ARKit + viseme blendshapes.
// Usage: scratch dir with `npm i fbx2gltf @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp`
// and `tree.txt` (git ls-tree -r --name-only HEAD of Microsoft-Rocketbox), then `node build-ch3.mjs <out dir>`.
import fs from "fs";
import { execFileSync } from "child_process";
import sharp from "sharp";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { prune, dedup, meshopt, weld, quantize } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";

const OUT = process.argv[2];
const RAW = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/";
const FBX = new URL("./node_modules/fbx2gltf/bin/Linux/FBX2glTF", import.meta.url).pathname;
const tree = fs.readFileSync("tree.txt", "utf8").split("\n");
fs.mkdirSync("dl", { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const CAST = {
  mai: "Female_Adult_07", linh: "Female_Adult_14", an: "Male_Adult_02", host: "Male_Adult_14",
};
const CLIPS = `f_sit_chair_breathe_01 f_sit_table_idle_neutral_01 f_sit_table_idle_touch_face f_sit_chair_gestic_thoughtful
 f_drink_drinking f_gestic_listen_sad_01 f_gestic_talk_sad_01 f_idle_breathe_01 m_sit_chair_breathe_01`.split(/\s+/);

async function get(path, to) {
  if (fs.existsSync(to)) return to;
  const r = await fetch(RAW + path.split("/").map(encodeURIComponent).join("/"));
  if (!r.ok) throw new Error(r.status + " " + path);
  fs.writeFileSync(to, Buffer.from(await r.arrayBuffer()));
  return to;
}
function tga(file) {
  const b = fs.readFileSync(file);
  const type = b[2], w = b.readUInt16LE(12), h = b.readUInt16LE(14), bpp = b[16] >> 3, top = b[17] & 0x20;
  let p = 18 + b[0];
  const n = w * h, raw = Buffer.alloc(n * bpp);
  if (type === 2) b.copy(raw, 0, p, p + n * bpp);
  else if (type === 10) {
    for (let i = 0; i < n * bpp; ) {
      const c = b[p++], len = (c & 127) + 1;
      if (c & 128) { for (let k = 0; k < len; k++) { b.copy(raw, i, p, p + bpp); i += bpp; } p += bpp; }
      else { b.copy(raw, i, p, p + len * bpp); i += len * bpp; p += len * bpp; }
    }
  } else throw new Error("tga type " + type);
  const out = Buffer.alloc(n * bpp);
  for (let y = 0; y < h; y++) {
    const sy = top ? y : h - 1 - y;
    for (let x = 0; x < w; x++) {
      const s = (sy * w + x) * bpp, d = (y * w + x) * bpp;
      out[d] = raw[s + 2]; out[d + 1] = raw[s + 1]; out[d + 2] = raw[s];
      if (bpp === 4) out[d + 3] = raw[s + 3];
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: bpp } });
}
const convert = (src, dst) => execFileSync(FBX, ["-i", src, "-o", dst.replace(/\.glb$/, ""), "--binary"], { stdio: "ignore" });

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

for (const [role, name] of Object.entries(CAST)) {
  const base = `Assets/Avatars/Adults/${name}/`;
  await get(`${base}Export/${name}_facial.fbx`, `dl/${role}.fbx`);
  convert(`dl/${role}.fbx`, `dl/${role}.glb`);
  // blendshape names are only in the FBX; their order matches the glTF target order
  const shapes = [...fs.readFileSync(`dl/${role}.fbx`).toString("latin1").matchAll(/([A-Za-z0-9_.\- ]{2,60})\x00\x01Geometry/g)].map((m) => m[1]).filter((n) => /^[A-Z]{2}_|^_/.test(n));
  const keep = shapes.map((n, i) => [n, i]).filter(([n]) => /^(AK_|AA_VI)/.test(n));
  const names = keep.map(([n]) => n.replace(/^AK_\d\d_/, "").replace(/^AA_VI_\d\d_/, "v_"));
  const doc = await io.read(`dl/${role}.glb`);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const targets = prim.listTargets();
      if (targets.length !== shapes.length) throw new Error(`${role}: ${targets.length} targets, ${shapes.length} names`);
      const wanted = new Set(keep.map(([, i]) => targets[i]));
      for (const t of targets) {
        t.setAttribute("NORMAL", null);
        t.setAttribute("TANGENT", null);
        if (!wanted.has(t)) { prim.removeTarget(t); t.dispose(); }
      }
    }
    mesh.setWeights(names.map(() => 0));
    mesh.setExtras({ targetNames: names });
  }
  const texs = tree.filter((p) => p.startsWith(base + "Textures/") && p.endsWith(".tga"));
  const tex = async (part, kind, size, q) => {
    const path = texs.find((p) => new RegExp(`^[a-z]\\d+_${part}_${kind}\\.tga$`).test(p.split("/").pop()));
    if (!path) return null;
    const file = await get(path, `dl/${path.split("/").pop()}`);
    const data = await tga(file).resize(size, size).webp({ quality: q, alphaQuality: 90 }).toBuffer();
    return doc.createTexture(part + "_" + kind).setImage(data).setMimeType("image/webp");
  };
  for (const mat of doc.getRoot().listMaterials()) {
    const part = /_(body|head|opacity|glasses)/.exec(mat.getName())?.[1] ?? "body";
    mat.setBaseColorTexture(await tex(part, "color", part === "opacity" ? 512 : part === "head" ? 1024 : 1024, part === "head" ? 86 : 80));
    mat.setNormalTexture(part === "opacity" ? null : await tex(part, "normal", part === "head" ? 1024 : 512, 76));
    mat.setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(part === "head" ? 0.58 : part === "opacity" ? 0.55 : 0.84);
    mat.setMetallicRoughnessTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]).setOcclusionTexture(null);
    mat.setAlphaMode(part === "opacity" ? "MASK" : "OPAQUE").setAlphaCutoff(0.42).setDoubleSided(part === "opacity");
  }
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  for (const t of doc.getRoot().listTextures()) if (!/_(color|normal)$/.test(t.getName())) t.dispose();
  await doc.transform(weld(), dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder }));
  await io.write(`${OUT}/${role}.glb`, doc);
  console.log(role, (fs.statSync(`${OUT}/${role}.glb`).size / 1024) | 0, "KB", names.length, "shapes");
}

// extra animation library, same conventions as tools/rocketbox/build.mjs
const FACE = /(Eye|Jaw|Lip|Mouth|Masseter|Caninus|Cheek|Brow|Nose|Tongue|Nub|Footsteps)/;
const lib = new Document();
const buf = lib.createBuffer();
const scene = lib.createScene("s");
for (const id of CLIPS) {
  const path = tree.find((p) => p.startsWith("Assets/Animations/") && p.endsWith(`/${id}.max.fbx`));
  if (!path) { console.warn("missing", id); continue; }
  await get(path, `dl/${id}.fbx`);
  convert(`dl/${id}.fbx`, `dl/${id}.glb`);
  const src = (await io.read(`dl/${id}.glb`)).getRoot().listAnimations()[0];
  const out = lib.createAnimation(id);
  for (const ch of src.listChannels()) {
    const node = ch.getTargetNode(), kind = ch.getTargetPath(), bone = node.getName();
    if (kind === "scale" || FACE.test(bone)) continue;
    if (kind === "translation" && bone !== "Bip01" && bone !== "Bip01 Pelvis") continue;
    const s = ch.getSampler(), ti = s.getInput().getArray(), vals = s.getOutput().getArray(), n = kind === "rotation" ? 4 : 3;
    const t0 = ti[0], dur = Math.min(ti[ti.length - 1] - t0, 9), frames = Math.max(2, Math.round(dur * 12) + 1);
    const times = new Float32Array(frames), v = new Float32Array(frames * n);
    let j = 0;
    for (let f = 0; f < frames; f++) {
      const t = (dur * f) / (frames - 1);
      while (j < ti.length - 2 && ti[j + 1] - t0 < t) j++;
      times[f] = t;
      for (let k = 0; k < n; k++) v[f * n + k] = vals[j * n + k];
    }
    let target = lib.getRoot().listNodes().find((x) => x.getName() === bone);
    if (!target) {
      target = lib.createNode(bone).setTranslation(node.getTranslation()).setRotation(node.getRotation());
      scene.addChild(target);
    }
    const input = lib.createAccessor().setArray(times).setType("SCALAR").setBuffer(buf);
    const output = lib.createAccessor().setType(kind === "rotation" ? "VEC4" : "VEC3").setBuffer(buf);
    if (kind === "rotation") output.setArray(Int16Array.from(v, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767))).setNormalized(true);
    else output.setArray(v);
    const sm = lib.createAnimationSampler().setInput(input).setOutput(output);
    out.addSampler(sm).addChannel(lib.createAnimationChannel().setTargetNode(target).setTargetPath(kind).setSampler(sm));
  }
}
await lib.transform(dedup(), meshopt({ encoder: MeshoptEncoder }));
await io.write(`${OUT}/anims3.glb`, lib);
console.log("anims3", (fs.statSync(`${OUT}/anims3.glb`).size / 1024) | 0, "KB");
