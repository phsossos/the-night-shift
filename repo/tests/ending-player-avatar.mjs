import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cinematics = readFileSync(new URL("../src/horror/Cinematics.ts", import.meta.url), "utf8");

// The third-person player in the good ending must use the multiplayer GLB and animator.
assert.match(cinematics, /import \{ CharacterAnimator \} from "\.\.\/character\/CharacterAnimator"/);
assert.match(cinematics, /import \{ instantiate, loadCharacter \} from "\.\.\/character\/CharacterAsset"/);
assert.match(cinematics, /void loadCharacter\(\)\.then\(\(template\) =>/);
assert.match(cinematics, /instantiate\(template\)/);
assert.match(cinematics, /new CharacterAnimator\(root, template\)/);
assert.match(cinematics, /actor\.animator\.update\(dt, \{/);
assert.match(cinematics, /runnerStarted = true/);
assert.match(cinematics, /disposeEndingAvatar\(runner\)/);

// The old handcrafted capsule runner must not remain in the ending.
assert.doesNotMatch(cinematics, /function makeRunner\s*\(/);
assert.doesNotMatch(cinematics, /runner\.animate\(time\)/);

console.log("Ending player avatar: all checks passed.");
