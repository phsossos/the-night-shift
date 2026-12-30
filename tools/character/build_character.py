#!/usr/bin/env python3
"""Builds public/assets/explorer.glb (Female Hospital Explorer) from CC0 sources.

Sources (see ASSET_CREDITS.md):
  --kit   lolgg313/Heaven3D  packages/mh_characters  (MakeHuman/MPFB CC0 body, rig, garments)
  --ual   Quaternius Universal Animation Library 1, Godot GLB (CC0)

  python3 build_character.py --kit Heaven3D/packages/mh_characters --ual ual1.glb --out explorer.glb
"""
import argparse, io, json, struct, sys
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("--kit", required=True)
ap.add_argument("--ual", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--outfit", help="JSON override of the outfit spec (preview use)")
ap.add_argument("--no-anim", action="store_true")
args = ap.parse_args()
sys.path.insert(0, args.kit)
import mh_core, mh_anim  # noqa: E402

lib = mh_core.Library(args.kit + "/assets")

# ---------------------------------------------------------------- the character
OUTFIT = {
    "hair": "hair/ponytail01", "hair_material": "dariush086_ponytail01_brown", "hair_color": [0.52, 0.47, 0.44],
    "clothes": ["clothes/toigo_female_suit_2", "clothes/toigo_gloves_short", "clothes/toigo_ankle_boots_female"],
}
if args.outfit:
    OUTFIT.update(json.loads(args.outfit))

spec = mh_core.default_spec("female")
spec["macro"].update(gender=0.0, age=0.54, muscle=0.62, weight=0.5, height=0.62, proportions=0.6, cupsize=0.45)
spec.update(skin="young_caucasian_female", eyes="brown", hair=OUTFIT["hair"],
            hair_material=OUTFIT.get("hair_material", ""), hair_color=OUTFIT["hair_color"],
            clothes=[{"id": c} for c in OUTFIT["clothes"]])
model = mh_core.build(lib, spec)


def split_suit(part, pid):
    """The CC0 suit is several disconnected meshes: jacket, trousers, shirt, tie, buttons.
    Give jacket / trousers / shirt their own slot and drop the office tie."""
    src = lib.part(pid)["src"]
    par = list(range(int(src.max()) + 1))

    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a

    tris = part.indices.reshape(-1, 3)
    for t in tris:
        for k in (1, 2):
            par[find(src[t[0]])] = find(src[t[k]])
    comps = {}
    for t in tris:
        comps.setdefault(find(src[t[0]]), []).append(t)
    groups = {}
    jacket = max(comps, key=lambda c: len(comps[c]))
    for c, ts in comps.items():
        ts = np.array(ts)
        v = part.positions[np.unique(ts)]
        half, low, n = np.abs(v[:, 0]).max(), v[:, 1].min(), len(ts)
        if c != jacket and low < 0.3:
            slot = "pants"
        elif c != jacket and n > 1000 and half < 0.04:
            continue  # tie
        elif c != jacket and n > 1000 and half < 0.09:
            slot = "shirt"
        else:
            slot = "full"
        groups.setdefault(slot, []).append(ts)
    out = []
    for slot, chunks in groups.items():
        idx = np.concatenate(chunks).reshape(-1)
        used, remap = np.unique(idx, return_inverse=True)
        out.append(mh_core.Part(pid, slot, part.positions[used], part.normals[used], part.uvs[used],
                                remap.astype(np.uint32), part.joints[used], part.weights[used], part.material))
    return out


model.parts = [q for p in model.parts for q in (split_suit(p, p.pid) if p.slot == "full" else [p])]



def fix_glove_weights(part):
    """A few glove vertices are anchored to unweighted MakeHuman helper geometry and fall back
    to the hips, which stretches them into spikes once the arms move. Keep only forearm/hand
    influences and borrow from the nearest sound vertex where nothing sound is left."""
    ok = np.array([("Hand" in n or "ForeArm" in n) for n in model.bone_names])
    j = part.joints.astype(int)
    w = np.where(ok[j], part.weights, 0).astype(np.float32)
    good = w.sum(1) > 0.9
    pos = part.positions
    for i in np.where(~good)[0]:
        n = np.where(good)[0][np.argmin(((pos[good] - pos[i]) ** 2).sum(1))]
        part.joints[i], w[i] = part.joints[n], w[n]
    part.weights = w / np.maximum(w.sum(1, keepdims=True), 1e-8)
    print("glove vertices re-anchored:", int((~good).sum()), "of", len(w))


for p in model.parts:
    if p.slot == "hands":
        fix_glove_weights(p)

# ---------------------------------------------------------------- textures
rng = np.random.default_rng(7)


def value_noise(w, h, cell):
    small = rng.random((h // cell + 2, w // cell + 2)).astype(np.float32)
    return np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255


def dye(img, rgb, dust=0.0, grain=0.0, contrast=0.55):
    """Re-dye a garment: keeps the source shading (seams, folds), replaces the colour."""
    a = np.asarray(img.convert("RGBA"), np.float32) / 255
    lum = a[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)
    ref = max(0.08, float(np.median(lum[a[..., 3] > 0.5])))
    shade = np.clip(1 + (lum / ref - 1) * contrast, 0.45, 1.7)[..., None]
    out = np.array(rgb, np.float32) / 255 * shade
    h, w = lum.shape
    if grain:
        out *= (1 + (value_noise(w, h, 2) - 0.5) * grain)[..., None]
    if dust:
        d = np.clip((value_noise(w, h, 48) * 0.65 + value_noise(w, h, 9) * 0.35 - 0.52) * 4, 0, 1) * dust
        out = out * (1 - d[..., None]) + np.array([0.43, 0.39, 0.33], np.float32) * d[..., None]
    return Image.fromarray((np.clip(np.dstack([out, a[..., 3]]), 0, 1) * 255).astype(np.uint8), "RGBA")


DYES = {  # part slot -> dye arguments
    "full": dict(rgb=(76, 49, 31), dust=0.26, grain=0.14, contrast=0.75),
    "pants": dict(rgb=(38, 38, 40), dust=0.3, grain=0.2, contrast=0.6),
    "shirt": dict(rgb=(58, 55, 50), dust=0.12, grain=0.2),
    "hands": dict(rgb=(24, 22, 21), dust=0.14, grain=0.3, contrast=0.7),
    "feet": dict(rgb=(34, 27, 22), dust=0.34, grain=0.18, contrast=0.8),
}
LIMIT = {"skin": 1024, "full": 1024, "pants": 512, "shirt": 256, "hair": 512, "hands": 512, "feet": 512, "eyes": 128, "eyebrows": 256, "eyelashes": 256}


def encode(img, alpha):
    buf = io.BytesIO()
    if alpha:
        img.save(buf, "PNG", optimize=True)
        return buf.getvalue(), "image/png"
    img.convert("RGB").save(buf, "JPEG", quality=84, optimize=True)
    return buf.getvalue(), "image/jpeg"


# ---------------------------------------------------------------- glTF writer
gl = {"asset": {"version": "2.0", "generator": "tls build_character.py"}, "scene": 0, "scenes": [{"nodes": []}],
      "nodes": [], "meshes": [], "materials": [], "textures": [], "images": [], "skins": [], "accessors": [],
      "bufferViews": [], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]}
blob = bytearray()


def view(data, target=None):
    while len(blob) % 4:
        blob.append(0)
    v = {"buffer": 0, "byteOffset": len(blob), "byteLength": len(data)}
    if target:
        v["target"] = target
    blob.extend(data)
    gl["bufferViews"].append(v)
    return len(gl["bufferViews"]) - 1


CT = {np.float32: 5126, np.uint16: 5123, np.uint32: 5125, np.uint8: 5121, np.int16: 5122}


def acc(arr, typ, target=None, minmax=False, normalized=False):
    a = {"bufferView": view(arr.tobytes(), target), "componentType": CT[arr.dtype.type], "count": len(arr), "type": typ}
    if normalized:
        a["normalized"] = True
    if minmax:
        a["min"] = np.atleast_1d(arr.min(axis=0)).tolist()
        a["max"] = np.atleast_1d(arr.max(axis=0)).tolist()
    gl["accessors"].append(a)
    return len(gl["accessors"]) - 1


def texture(path, slot, alpha, dye_args):
    img = Image.open(path)
    img = img.convert("RGBA")
    m = LIMIT.get(slot, 512)
    if max(img.size) > m:
        img.thumbnail((m, m), Image.LANCZOS)
    if dye_args:
        img = dye(img, **dye_args)
    data, mime = encode(img, alpha)
    gl["images"].append({"bufferView": view(data), "mimeType": mime})
    gl["textures"].append({"source": len(gl["images"]) - 1, "sampler": 0})
    return len(gl["textures"]) - 1


_grain = []


def grain_normal():
    if not _grain:
        h = value_noise(256, 256, 4) * 0.7 + value_noise(256, 256, 2) * 0.3
        dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)
        n = np.dstack([-dx * 2.2, dy * 2.2, np.ones_like(h)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        data, mime = encode(Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8), "RGB"), False)
        gl["images"].append({"bufferView": view(data), "mimeType": mime})
        gl["textures"].append({"source": len(gl["images"]) - 1, "sampler": 0})
        _grain.append(len(gl["textures"]) - 1)
    return _grain[0]


names = [n.replace("mixamorig:", "mixamorig") for n in model.bone_names]
rest_q = mh_anim.m_to_q(model.rest_local[:, :3, :3])  # wxyz
xyzw = lambda q: np.concatenate([q[..., 1:], q[..., :1]], axis=-1)
for i, n in enumerate(names):
    gl["nodes"].append({"name": n, "translation": model.rest_local[i, :3, 3].tolist(), "rotation": xyzw(rest_q[i]).tolist()})
for i, p in enumerate(model.parents):
    if p >= 0:
        gl["nodes"][int(p)].setdefault("children", []).append(i)
    else:
        gl["scenes"][0]["nodes"].append(i)
ibm = model.inv_bind.transpose(0, 2, 1).reshape(len(names), 16).astype(np.float32)  # column-major
gl["skins"].append({"joints": list(range(len(names))), "inverseBindMatrices": acc(ibm, "MAT4")})

tris_total = 0
for part in model.parts:
    mat = part.material
    alpha = mat["alpha_mode"] == "MASK"
    label = {"skin": "skin", "full": "jacket", "hands": "gloves", "feet": "boots"}.get(part.slot, part.slot)
    pbr = {"metallicFactor": 0.0, "roughnessFactor": {"full": 0.7, "pants": 0.9, "shirt": 0.92, "hands": 0.66, "feet": 0.55}.get(part.slot, mat["roughness"]),
           "baseColorFactor": mat["color"]}
    gm = {"name": label, "pbrMetallicRoughness": pbr, "doubleSided": bool(mat["double_sided"]) or part.slot in ("full", "pants", "shirt", "hair")}
    if mat["diffuse"]:
        pbr["baseColorTexture"] = {"index": texture(mat["diffuse"], part.slot, alpha, DYES.get(part.slot))}
        if part.slot in DYES:
            pbr["baseColorFactor"] = [1, 1, 1, 1]
    if mat["normal"]:
        gm["normalTexture"] = {"index": texture(mat["normal"], part.slot, False, None)}
    if part.slot in ("full", "hands"):  # leather grain
        gm["normalTexture"] = {"index": grain_normal(), "scale": 0.22}
        gm["normalTexture"]["extensions"] = {"KHR_texture_transform": {"scale": [6, 6]}}
        gl["extensionsUsed"] = ["KHR_texture_transform"]
    if alpha:
        gm.update(alphaMode="MASK", alphaCutoff=mat["cutoff"])
    gl["materials"].append(gm)
    pos = part.positions.astype(np.float32)
    # glTF UVs have a top-left origin; MakeHuman OBJ UVs have a bottom-left origin
    uv = part.uvs.astype(np.float32).copy()
    uv[:, 1] = 1 - uv[:, 1]
    w = part.weights / np.maximum(part.weights.sum(1, keepdims=True), 1e-8)
    idx = part.indices.astype(np.uint16 if len(pos) < 65535 else np.uint32)
    tris_total += len(idx) // 3
    prim = {"attributes": {
        "POSITION": acc(pos, "VEC3", 34962, minmax=True), "NORMAL": acc(part.normals.astype(np.float32), "VEC3", 34962),
        "TEXCOORD_0": acc(uv, "VEC2", 34962), "JOINTS_0": acc(part.joints.astype(np.uint16), "VEC4", 34962),
        "WEIGHTS_0": acc(w.astype(np.float32), "VEC4", 34962)},
        "indices": acc(idx, "SCALAR", 34963), "material": len(gl["materials"]) - 1}
    gl["meshes"].append({"name": label, "primitives": [prim]})
    gl["nodes"].append({"name": label, "mesh": len(gl["meshes"]) - 1, "skin": 0})
    gl["scenes"][0]["nodes"].append(len(gl["nodes"]) - 1)

# ---------------------------------------------------------------- animation
CLIPS = {  # game name -> (UAL clip, loops)
    "idle": ("Idle_Loop", True), "idle_torch": ("Idle_Torch_Loop", True), "walk": ("Walk_Loop", True),
    "run": ("Jog_Fwd_Loop", True), "sprint": ("Sprint_Loop", True), "crouch_idle": ("Crouch_Idle_Loop", True),
    "crouch_walk": ("Crouch_Fwd_Loop", True), "jump_start": ("Jump_Start", False), "fall": ("Jump_Loop", True),
    "land": ("Jump_Land", False), "interact": ("Interact", False), "pickup": ("PickUp_Table", False),
    "kneel": ("Fixing_Kneeling", True), "push": ("Push_Loop", True), "downed": ("Death01", False),
}
meta = {"height": round(model.height, 3), "triangles": tris_total, "speeds": {}}
if not args.no_anim:
    src = {s.name: s for s in mh_anim.load_gltf(args.ual)}
    gl["animations"] = []
    hips = model.bone("mixamorig:Hips")
    for name, (ual, loop) in CLIPS.items():
        c = mh_anim.retarget(src[ual], model, name=name, loop=loop, in_place=True)
        if name not in ("downed", "jump_start", "fall", "land"):
            mh_anim.ground_fit(model, c)
        if name in ("walk", "run", "sprint", "crouch_walk"):
            # ground speed from the stride: a planted foot travels its full fore/aft range in the
            # stance part of the cycle (walk/crouch ~60 %, jog ~38 %, sprint ~28 %)
            pose = mh_anim.Pose(model)
            foot = model.bone("mixamorig:LeftFoot")
            z = [pose.fk(c.rot[f], c.hips[f])[foot, 2, 3] for f in range(len(c.rot))]
            stance = {"walk": 0.6, "crouch_walk": 0.62, "run": 0.38, "sprint": 0.28}[name]
            meta["speeds"][name] = round(float((max(z) - min(z)) / (stance * len(c.rot) / c.fps)), 3)
        rot, hp = c.rot, c.hips
        if loop:  # close the loop so the last key equals the first
            rot, hp = np.concatenate([rot, rot[:1]]), np.concatenate([hp, hp[:1]])
        times = (np.arange(len(rot)) / c.fps).astype(np.float32)
        t_acc = acc(times, "SCALAR", minmax=True)
        anim = {"name": name, "channels": [], "samplers": []}

        def channel(node, path, data, typ, normalized=False):
            anim["samplers"].append({"input": t_acc, "output": acc(data, typ, normalized=normalized), "interpolation": "LINEAR"})
            anim["channels"].append({"sampler": len(anim["samplers"]) - 1, "target": {"node": node, "path": path}})

        for b in range(len(names)):
            q = mh_anim.qmul(np.broadcast_to(rest_q[b], rot[:, b].shape), rot[:, b])
            q /= np.linalg.norm(q, axis=1, keepdims=True)
            channel(b, "rotation", np.round(xyzw(q) * 32767).astype(np.int16), "VEC4", True)
        channel(hips, "translation", (model.rest_local[hips, :3, 3] + hp).astype(np.float32), "VEC3")
        gl["animations"].append(anim)
gl["scenes"][0]["extras"] = meta

gl["buffers"] = [{"byteLength": len(blob) + (-len(blob) % 4)}]
for key in [k for k, v in gl.items() if v == []]:
    del gl[key]
js = json.dumps(gl, separators=(",", ":")).encode()
js += b" " * (-len(js) % 4)
blob += b"\0" * (-len(blob) % 4)
with open(args.out, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(blob)))
    f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
    f.write(struct.pack("<II", len(blob), 0x004E4942) + blob)
print(args.out, f"{(28 + len(js) + len(blob)) / 1e6:.2f} MB", json.dumps(meta))
