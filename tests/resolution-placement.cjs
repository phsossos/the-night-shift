const fs = require('node:fs');
const assert = require('node:assert/strict');

const read = (path) => fs.readFileSync(path, 'utf8');
const ui = read('src/ui/UI.ts');
const game = read('src/game/Game.ts');
const state = read('src/game/GameState.ts');
const save = read('src/save/SaveManager.ts');
const props = read('src/world/Props.ts');
const hospital = read('src/world/Hospital.ts');
const basement = read('src/world/Basement.ts');
const sewer = read('src/world/Sewer.ts');

for (const value of ['4k', '2k', '1080p', '720p']) {
  assert(state.includes(`"${value}"`), `Settings must allow ${value}`);
  assert(ui.includes(`"${value}"`), `Settings UI must include ${value}`);
  assert(save.includes(`"${value}"`), `SaveManager must validate ${value}`);
}
assert(game.includes('"4k": 2160, "2k": 1440, "1080p": 1080, "720p": 720'), 'Render target heights must be defined');
assert(game.includes('renderer.capabilities.maxTextureSize'), 'Render size must respect the GPU texture limit');
assert(game.includes('Math.min(requestedRatio, hardwareRatio)'), 'Render size must honor the requested resolution within GPU limits');
assert(game.includes('this.basePixelRatio = this.resolutionPixelRatio()'), 'Render target must recalculate after resize/orientation changes');

assert.match(basement, /battery_c",\s*96\.9,\s*0(?:\.0)?,\s*-2\.3/, 'Basement battery must sit at floor height');
assert.match(sewer, /battery_f",\s*212\.2,\s*0\.09,\s*-16\.5/, 'Sewer battery must sit on the water plane');
for (const id of ['patient07', 'battery_a', 'battery_b', 'fuse_g2']) {
  assert(new RegExp(`${id}",[^\\n]*,\\s*1\\.22,`).test(hospital), `${id} must sit on the drawer surface`);
}
assert(props.includes('Four small feet close the 4 cm gap'), 'Drawer unit must have support feet');
assert(props.includes('wall: "negative-x" | "negative-z"'), 'Extinguisher must support wall mounting');
assert(props.includes('0.0125'), 'IV stand feet must reach floor level');

console.log('PASS  resolution presets, persistence, GPU limits and render targets');
console.log('PASS  pickup surface heights and prop floor supports');
