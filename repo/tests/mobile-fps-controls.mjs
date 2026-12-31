import assert from "node:assert/strict";
import { Vector3 } from "three";
import { PlayerController } from "../src/player/PlayerController.ts";

function tick(player, dt = 0.25) {
  player.update(dt, [], true, false);
}

// AUTO keeps the player moving forward without holding the joystick.
const forward = new PlayerController();
forward.autoRun = true;
tick(forward);
assert.ok(forward.pos.z < 31, "AUTO should move forward when the joystick is released");
assert.equal(forward.running, true, "AUTO should use the running speed");

// Swiping the camera changes yaw; auto-run follows the new facing direction.
const turning = new PlayerController();
turning.autoRun = true;
turning.yaw = Math.PI / 2;
tick(turning);
assert.ok(Math.abs(turning.pos.x) > 0.5, "AUTO should steer with camera yaw");
assert.ok(Math.abs(turning.pos.z - 31) < 0.05, "a quarter-turn should redirect forward movement");

// The joystick remains analog and can steer sideways independently.
const strafe = new PlayerController();
strafe.touchMove.set(0.55, 0);
tick(strafe);
assert.ok(strafe.pos.x > 0, "right joystick input should strafe right");
assert.ok(Math.abs(strafe.pos.z - 31) < 0.05, "sideways stick input should not force forward movement");

// Pushing backward cancels AUTO's forward drive so the player can retreat.
const retreat = new PlayerController();
retreat.autoRun = true;
retreat.touchMove.set(0, 0.7);
tick(retreat);
assert.ok(retreat.pos.z > 31, "backward joystick input should override auto-run");

// With AUTO off and no movement input, the player stays still.
const stopped = new PlayerController();
tick(stopped);
assert.equal(stopped.pos.distanceTo(new Vector3(0, 0, 31)), 0);
assert.equal(stopped.running, false);

console.log("Mobile FPS controls: all tests passed.");
