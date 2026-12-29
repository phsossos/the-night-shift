// Rebuilds src/chapter2/people/*.glb from Microsoft Rocketbox (MIT).
// Usage: in a scratch dir `npm i fbx2gltf @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp`,
// copy this file and Microsoft-Rocketbox's git tree (rb.json) there, then `node build.mjs <out dir>`.
import fs from "fs";
import { execFileSync } from "child_process";
import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { prune, dedup, meshopt, weld, quantize } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const OUT = process.argv[2];
const RAW = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/";
const FBX = new URL("./node_modules/fbx2gltf/bin/Linux/FBX2glTF", import.meta.url).pathname;
const tree = JSON.parse(fs.readFileSync("rb.json")).tree.map((x) => x.path);
fs.mkdirSync("dl", { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const CAST = {
  hale: "Professions/Business_Male_01", assistant: "Professions/Business_Female_02", guard: "Professions/Security_Male_01",
  officer_m: "Professions/Police_Male_04", officer_f: "Professions/Security_Female_01", medic: "Professions/Medical_Male_01",
  elder: "Adults/Male_Adult_03", res_f: "Adults/Female_Adult_08", res_f2: "Adults/Female_Adult_13",
  res_m: "Adults/Male_Adult_09", res_m2: "Adults/Male_Adult_12", killer: "Adults/Male_Adult_18",
};
const CLIPS = `m:idle_neutral_01 m:idle_breathe_01 m:idle_look_around_01 m:idle_nervous_01 m:idle_angry_01
 m:gestic_talk_neutral_01 m:gestic_talk_neutral_02 m:gestic_talk_nervous_01 m:gestic_talk_relaxed_01 m:gestic_talk_sad_01
 m:gestic_talk_angry_01 m:gestic_talk_self_assured_01 m:gestic_listen_neutral_01 m:gestic_listen_nervous_01 m:gestic_listen_accept_01
 m:gestic_listen_deny_01 m:gestic_thoughtful_01 m:gestic_shrug_01 m:gestic_presentation_right_01 m:documents_take m:documents_out
 m:sit_table_breathe_01 m:sit_table_gestic_thoughtful m:sit_table_idle_neutral_01 m:sit_stand_up_chair_01 m:knock_door m:listen_door
 m:cell_phone_listen_01 m:take_picture m:crouch_idle m:walk_neutral_01 m:walk_slow_01 m:run_neutral
 f:idle_neutral_01 f:idle_nervous_01 f:gestic_talk_neutral_01 f:gestic_listen_neutral_01 f:walk_neutral_01`.split(/\s+/);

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
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });

for (const [role, dir] of Object.entries(CAST)) {
  const base = `Assets/Avatars/${dir}/`, name = dir.split("/")[1];
  await get(`${base}Export/${name}.fbx`, `dl/${role}.fbx`);
  convert(`dl/${role}.fbx`, `dl/${role}.glb`);
  const doc = await io.read(`dl/${role}.glb`);
  doc.createExtension(EXTTextureWebP).setRequired(true);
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
    const glasses = part === "glasses";
    mat.setBaseColorTexture(glasses ? await tex("glasses_opacity", "color", 256, 80) : await tex(part, "color", part === "opacity" ? 512 : 1024, 78));
    mat.setNormalTexture(part === "opacity" || glasses ? null : await tex(part, "normal", 512, 70));
    mat.setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(part === "head" ? 0.62 : 0.8);
    mat.setMetallicRoughnessTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]).setOcclusionTexture(null);
    mat.setAlphaMode(glasses ? "BLEND" : part === "opacity" ? "MASK" : "OPAQUE").setAlphaCutoff(0.45).setDoubleSided(part === "opacity");
  }
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  for (const t of doc.getRoot().listTextures()) if (!/_(color|normal)$/.test(t.getName())) t.dispose();
  await doc.transform(weld(), dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder }));
  await io.write(`${OUT}/${role}.glb`, doc);
  console.log(role, (fs.statSync(`${OUT}/${role}.glb`).size / 1024) | 0, "KB");
}

// ---- animation library: rotations (+ pelvis height), 12 fps, at most 9 s per clip ----
const FACE = /(Eye|Jaw|Lip|Mouth|Masseter|Caninus|Cheek|Brow|Nose|Tongue|Nub|Footsteps)/;
let lib = null, libBuf = null;
const speeds = {};
for (const spec of CLIPS) {
  const [g, clip] = spec.split(":"), id = `${g}_${clip}`;
  const path = tree.find((p) => p.startsWith("Assets/Animations/") && p.endsWith(`/${id}.max.fbx`));
  if (!path) { console.warn("missing", id); continue; }
  await get(path, `dl/${id}.fbx`);
  convert(`dl/${id}.fbx`, `dl/${id}.glb`);
  const doc = await io.read(`dl/${id}.glb`);
  if (!lib) {
    const { Document } = await import("@gltf-transform/core");
    lib = new Document();
    libBuf = lib.createBuffer();
    lib.createScene("s");
  }
  const src = doc.getRoot().listAnimations()[0];
  const out = lib.createAnimation(id);
  for (const ch of src.listChannels()) {
    const node = ch.getTargetNode(), path_ = ch.getTargetPath(), bone = node.getName();
    if (path_ === "scale" || FACE.test(bone)) continue;
    const rootish = bone === "Bip01" || bone === "Bip01 Pelvis";
    if (path_ === "translation" && !rootish) continue;
    const s = ch.getSampler(), ti = s.getInput().getArray(), vals = s.getOutput().getArray(), n = path_ === "rotation" ? 4 : 3;
    const t0 = ti[0], dur = Math.min(ti[ti.length - 1] - t0, 9), frames = Math.max(2, Math.round(dur * 12) + 1);
    const times = new Float32Array(frames), v = new Float32Array(frames * n);
    let j = 0;
    for (let f = 0; f < frames; f++) {
      const t = (dur * f) / (frames - 1);
      while (j < ti.length - 2 && ti[j + 1] - t0 < t) j++;
      let best = Math.abs(ti[j] - t0 - t) < Math.abs(ti[Math.min(j + 1, ti.length - 1)] - t0 - t) ? j : Math.min(j + 1, ti.length - 1);
      times[f] = t;
      for (let k = 0; k < n; k++) v[f * n + k] = vals[best * n + k];
    }
    if (path_ === "translation" && /walk|run/.test(id)) {
      // remove root motion but remember how fast the feet expect to travel
      const last = (frames - 1) * 3;
      const d = Math.hypot(v[last] - v[0], v[last + 2] - v[2]);
      if (d > 0.3) speeds[id] = Math.max(speeds[id] ?? 0, +(d / dur).toFixed(3));
      for (let f = 0; f < frames; f++) { v[f * 3] = v[0]; v[f * 3 + 2] = v[2]; }
    }
    let target = lib.getRoot().listNodes().find((x) => x.getName() === bone);
    if (!target) {
      target = lib.createNode(bone).setTranslation(node.getTranslation()).setRotation(node.getRotation());
      lib.getRoot().listScenes()[0].addChild(target);
    }
    const input = lib.createAccessor().setArray(times).setType("SCALAR").setBuffer(libBuf);
    let output;
    if (path_ === "rotation") {
      const q = new Int16Array(v.length);
      for (let i = 0; i < v.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, v[i])) * 32767);
      output = lib.createAccessor().setArray(q).setNormalized(true).setType("VEC4").setBuffer(libBuf);
    } else output = lib.createAccessor().setArray(v).setType("VEC3").setBuffer(libBuf);
    const sm = lib.createAnimationSampler().setInput(input).setOutput(output);
    out.addSampler(sm).addChannel(lib.createAnimationChannel().setTargetNode(target).setTargetPath(path_).setSampler(sm));
  }
}
lib.getRoot().listScenes()[0].setExtras({ speeds });
await lib.transform(dedup(), meshopt({ encoder: MeshoptEncoder }));
await io.write(`${OUT}/anims.glb`, lib);
console.log("anims", (fs.statSync(`${OUT}/anims.glb`).size / 1024) | 0, "KB", JSON.stringify(speeds));
