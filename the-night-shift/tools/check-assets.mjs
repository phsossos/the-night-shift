/**
 * Asset integrity: every file the game requests exists in public/ with the exact case, every GLB is
 * well formed and self-contained, and (with --url https://host) every one answers 200 with the same size.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const src = walk(join(root, "src")).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => readFileSync(f, "utf8"));

const wanted = new Set();
for (const code of src) {
  for (const [, url] of code.matchAll(/["'`(](\/(?:assets|models|people)\/[A-Za-z0-9_\-./]+\.(?:glb|gltf|jpe?g|png|webp|mp3|ogg|wav))["'`)]/g)) wanted.add(url);
  // lists of names mapped onto a folder: [...].map((n) => [`./models/${n}.glb`, `/models/${n}.glb`])
  for (const [, list, folder, ext] of code.matchAll(/\[((?:\s*"[A-Za-z0-9_]+",?)+)\s*\]\.map\(\(n\) => \[`[^`]*`, `\/(\w+)\/\$\{n\}\.(\w+)`\]\)/g))
    for (const [, name] of list.matchAll(/"([A-Za-z0-9_]+)"/g)) wanted.add(`/${folder}/${name}.${ext}`);
}

const present = new Set(walk(join(root, "public")).map((f) => "/" + relative(join(root, "public"), f)));
const problems = [];
function checkGlb(url, data) {
  if (data.readUInt32LE(0) !== 0x46546c67) return problems.push(`${url}: not a binary glTF`);
  if (data.readUInt32LE(8) !== data.length) return problems.push(`${url}: truncated`);
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString("utf8"));
  for (const item of [...(json.buffers ?? []), ...(json.images ?? [])])
    if (item.uri && !item.uri.startsWith("data:")) problems.push(`${url}: depends on external file ${item.uri}`);
}
for (const url of wanted) if (!present.has(url)) problems.push(`${url}: requested by the code but missing from public/`);
const files = [...present].filter((u) => /\.(glb|jpe?g|png)$/.test(u));
for (const url of files) if (url.endsWith(".glb")) checkGlb(url, readFileSync(join(root, "public", url)));

const base = process.argv.includes("--url") ? process.argv[process.argv.indexOf("--url") + 1] : null;
if (base) {
  for (const url of new Set([...wanted, ...files])) {
    try {
      const res = await fetch(new URL(url, base));
      const size = (await res.arrayBuffer()).byteLength;
      if (res.status !== 200) problems.push(`${url}: HTTP ${res.status}`);
      else if (present.has(url) && size !== statSync(join(root, "public", url)).size) problems.push(`${url}: served ${size} bytes, expected ${statSync(join(root, "public", url)).size}`);
    } catch (err) {
      problems.push(`${url}: ${err.message}`);
    }
  }
}
console.log(`assets requested by code: ${wanted.size}, asset files in public/: ${files.length}${base ? ", checked over HTTP at " + base : ""}`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("asset integrity: OK");
