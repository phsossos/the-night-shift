import { joinRoom, rooms, sweep } from "@/server/rooms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** STUN is enough on most networks. Set TURN_* for players behind strict NATs (common on mobile data). */
function iceServers() {
  const servers: { urls: string | string[]; username?: string; credential?: string }[] = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  ];
  const urls = process.env.TURN_URL?.split(",").map((u) => u.trim()).filter(Boolean);
  if (urls?.length) servers.push({ urls, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL });
  return servers;
}

const MAX_BODY = 128_000;

export async function POST(request: Request, { params }: { params: Promise<{ op: string }> }) {
  const { op } = await params;
  // Rooms live in one process's memory. Workers run many isolates, so rooms there would split apart.
  if (globalThis.navigator?.userAgent === "Cloudflare-Workers") {
    return Response.json({ error: `Multiplayer runs on ${process.env.NEXT_PUBLIC_MULTIPLAYER_HOME || "https://the-night-shift-q1xg.onrender.com"} — open the game there.` }, { status: 503 });
  }
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return Response.json({ error: "too_large" }, { status: 413 });
    body = JSON.parse(text);
    if (!body || typeof body !== "object") throw new Error("bad body");
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const code = (typeof body.code === "string" ? body.code : "").trim().slice(0, 24) || "night";

  if (op === "join") {
    try {
      const { room, client } = joinRoom(code, body.name);
      return Response.json({ sessionId: client.sessionId, chapter: room.chapter, players: [...room.state.players], iceServers: iceServers() });
    } catch (err) {
      return Response.json({ error: (err as Error).message }, { status: 409 });
    }
  }

  sweep();
  const room = rooms.get(code);
  const client = room?.clients.get(typeof body.sessionId === "string" ? body.sessionId : "");
  if (!room || !client) return Response.json({ error: "gone" }, { status: 410 });

  if (op === "leave") {
    room.onLeave(client);
    sweep();
    return Response.json({ ok: true });
  }
  if (op !== "sync") return Response.json({ error: "not_found" }, { status: 404 });

  client.lastSeen = Date.now();
  const player = room.state.players.get(client.sessionId);
  if (player && !player.connected) room.onReconnect(client);

  const ack = typeof body.ack === "number" ? body.ack : 0;
  client.queue = client.queue.filter(([seq]) => seq > ack);

  // a retried batch must not be applied twice
  const batch = typeof body.batch === "number" ? body.batch : 0;
  if (batch > client.batch && Array.isArray(body.messages)) {
    client.batch = batch;
    for (const message of body.messages.slice(0, 64)) {
      if (Array.isArray(message) && typeof message[0] === "string") room.dispatch(client, message[0], message[1]);
    }
  }
  room.coop.tick();
  return Response.json({ chapter: room.chapter, players: [...room.state.players], events: client.queue });
}
