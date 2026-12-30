const { Client } = require("@colyseus/sdk");

const URL = process.env.SERVER_URL || "ws://127.0.0.1:2567";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(test, label, timeout = 6000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (test()) return;
    await wait(40);
  }
  throw new Error("Timed out: " + label);
}

(async () => {
  const code = "shared-entity-" + Date.now();
  const first = await new Client(URL).joinOrCreate("last_shift", { name: "Authority", code });
  let ownerFirst = "";
  first.onMessage("entity:owner", (id) => { ownerFirst = id; });

  const second = await new Client(URL).joinOrCreate("last_shift", { name: "Remote", code });
  let ownerSecond = "";
  let remoteSnapshot = null;
  let remoteEvent = null;
  second.onMessage("entity:owner", (id) => { ownerSecond = id; });
  second.onMessage("entity:state", (state) => { remoteSnapshot = state; });
  second.onMessage("entity:event", (event) => { remoteEvent = event; });

  await until(() => ownerSecond.length > 0, "room authority election");
  if (ownerSecond !== first.sessionId) throw new Error("first connected player should be authority");
  first.send("entity:state", {
    zone: "basement", x: 101.25, z: -6.5, facing: 1.2, speed: 2.4,
    state: "CHASE", targetId: second.sessionId, seesPlayer: true, lastSeenX: 101, lastSeenZ: -6,
  });
  await until(() => remoteSnapshot?.state === "CHASE" && Math.abs(remoteSnapshot.x - 101.25) < 0.01, "authoritative snapshot relay");

  second.send("entity:state", {
    zone: "surface", x: -99, z: -99, facing: 0, speed: 0,
    state: "DORMANT", targetId: "", seesPlayer: false, lastSeenX: 0, lastSeenZ: 0,
  });
  await wait(250);
  if (Math.abs(remoteSnapshot.x - 101.25) > 0.01) throw new Error("non-authority client changed entity state");

  first.send("entity:event", { event: "spot", targetId: second.sessionId });
  await until(() => remoteEvent?.event === "spot" && remoteEvent?.targetId === second.sessionId, "entity event relay");

  await first.leave();
  await until(() => ownerSecond === second.sessionId, "authority transfer after leave");
  console.log("PASS shared entity owner, snapshot relay, event relay, and owner hand-off");
  await second.leave();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
