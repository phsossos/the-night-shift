import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const out = await build({
  entryPoints: [join(root, "src", "server", "rooms.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  tsconfig: join(root, "tsconfig.json"),
  logLevel: "silent",
});
const { joinRoom, rooms, sweep } = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

let now = 1_000_000;
Date.now = () => now;
function setup(count = 2) {
  rooms.clear();
  const clients = [];
  let room;
  for (let i = 0; i < count; i++) {
    const j = joinRoom("t", "p" + i);
    room = j.room;
    clients.push(j.client);
  }
  const ids = clients.map((c) => c.sessionId);
  const row = (i) => room.state.players.get(ids[i]);
  const send = (i, type, payload) => room.dispatch(clients[i], type, payload);
  const move = (i, x, z = 15, zone = "surface") => send(i, "update", { x, z, zone });
  const run = (ms) => {
    for (let t = 0; t < ms; t += 100) {
      now += 100;
      for (const c of clients) if (!c.gone) c.lastSeen = now;
      room.coop.tick();
    }
  };
  for (let i = 0; i < count; i++) move(i, i * 0.8);
  run(100);
  return { room, clients, ids, row, send, move, run };
}

test("zero HP downs instead of killing, and the body cannot move itself", () => {
  const g = setup();
  g.send(0, "coop:hurt", { amount: 60 });
  assert.equal(g.row(0).hp, 40);
  g.send(0, "coop:hurt", { amount: 60 });
  assert.equal(g.row(0).cond, "downed");
  g.move(0, 30, 30);
  assert.deepEqual([g.row(0).x, g.row(0).z], [0, 15]);
});

test("revive takes exactly five uninterrupted seconds", () => {
  const g = setup();
  g.send(0, "coop:hurt", { amount: 100 });
  g.send(1, "coop:revive", { target: g.ids[0] });
  g.run(4900);
  assert.equal(g.row(0).cond, "downed");
  g.run(100);
  assert.equal(g.row(0).cond, "up");
  assert.equal(g.row(0).hp, 50);
  g.send(0, "coop:hurt", { amount: 100 });
  assert.equal(g.row(0).cond, "up", "recovery window");
  g.run(4100);
  g.send(0, "coop:hurt", { amount: 100 });
  assert.equal(g.row(0).cond, "downed");
});

test("revive is cancelled by release, range, damage and disconnect", () => {
  for (const interrupt of [
    (g) => g.send(1, "coop:revive:stop"),
    (g) => g.move(1, 9),
    (g) => g.send(1, "coop:hurt", { amount: 10 }),
    (g) => { g.clients[1].gone = true; },
  ]) {
    const g = setup();
    g.send(0, "coop:hurt", { amount: 100 });
    g.send(1, "coop:revive", { target: g.ids[0] });
    g.run(2000);
    interrupt(g);
    g.run(4000);
    assert.equal(g.row(0).cond, "downed");
    assert.equal(g.row(0).revive, 0);
  }
});

test("only one rescuer at a time, never from a distance", () => {
  const g = setup(3);
  g.send(0, "coop:hurt", { amount: 100 });
  g.move(2, 12);
  g.send(2, "coop:revive", { target: g.ids[0] });
  assert.equal(g.row(0).reviver, "");
  g.send(1, "coop:revive", { target: g.ids[0] });
  g.move(2, 1);
  g.send(2, "coop:revive", { target: g.ids[0] });
  g.send(2, "coop:drag", { target: g.ids[0] });
  assert.equal(g.row(0).reviver, g.ids[1]);
  assert.equal(g.row(0).dragger, "");
});

test("drag moves the body within reach, release leaves it there, then revive", () => {
  const g = setup();
  g.send(0, "coop:hurt", { amount: 100 });
  g.send(1, "coop:drag", { target: g.ids[0] });
  assert.equal(g.row(1).dragging, g.ids[0]);
  g.send(1, "coop:body", { x: 20, z: 15 });
  assert.equal(g.row(0).x, 0, "teleporting the body is refused");
  for (let x = 1; x <= 6; x += 0.5) {
    g.move(1, x);
    g.send(1, "coop:body", { x: x - 0.9, z: 15 });
    g.run(100);
  }
  assert.ok(g.row(0).x > 4.5);
  g.send(1, "coop:drag:stop");
  g.send(1, "coop:revive", { target: g.ids[0] });
  g.run(5000);
  assert.equal(g.row(0).cond, "up");
  assert.ok(g.row(0).x > 4.5);
});

test("drag ends when the rescuer is hurt, leaves or changes area", () => {
  for (const interrupt of [(g) => g.send(1, "coop:hurt", { amount: 5 }), (g) => g.room.onLeave(g.clients[1]), (g) => g.move(1, 0.8, 15, "basement"), (g) => g.room.onDrop(g.clients[1])]) {
    const g = setup();
    g.send(0, "coop:hurt", { amount: 100 });
    g.send(1, "coop:drag", { target: g.ids[0] });
    interrupt(g);
    g.run(200);
    assert.equal(g.row(0).dragger, "");
  }
});

test("bleed-out kills, respawn is only for the dead", () => {
  const g = setup();
  g.send(0, "coop:hurt", { amount: 100 });
  g.send(0, "coop:respawn");
  assert.equal(g.row(0).cond, "downed");
  g.run(46000);
  assert.equal(g.row(0).cond, "dead");
  g.send(0, "coop:respawn");
  assert.deepEqual([g.row(0).cond, g.row(0).hp], ["up", 100]);
});

test("a whole team down does not wait out the full timer", () => {
  const g = setup(4);
  for (let i = 0; i < 4; i++) g.send(i, "coop:hurt", { amount: 100 });
  g.run(5600);
  for (let i = 0; i < 4; i++) assert.equal(g.row(i).cond, "dead");
});

test("reconnect keeps the downed state; room holds four at most", () => {
  const g = setup(4);
  assert.throws(() => joinRoom("t", "fifth"), /full/i);
  g.send(0, "coop:hurt", { amount: 100 });
  g.room.onDrop(g.clients[0]);
  g.run(3000);
  g.room.onReconnect(g.clients[0]);
  assert.equal(g.row(0).cond, "downed");
  assert.ok(g.row(0).bleed < 43);
});

test("entity catch is applied by the room; only the authority can declare it", () => {
  const g = setup();
  g.send(1, "entity:event", { event: "catch", targetId: g.ids[0] });
  assert.equal(g.row(0).cond, "up");
  g.send(0, "entity:event", { event: "catch", targetId: g.ids[1] });
  assert.equal(g.row(1).cond, "downed");
});

test("pings reach the room, are rate limited and cannot mark far away", () => {
  const g = setup();
  const count = () => g.clients[1].queue.filter((q) => q[1] === "coop:ping").length;
  g.send(0, "coop:ping", { kind: "enemy", x: 3, z: 15 });
  g.send(0, "coop:ping", { kind: "enemy", x: 3, z: 15 });
  g.run(1000);
  g.send(0, "coop:ping", { kind: "enemy", x: 300, z: 15 });
  g.send(0, "coop:ping", { kind: "bogus", x: 1, z: 15 });
  assert.equal(count(), 1);
  sweep();
});
