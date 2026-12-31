/**
 * Room connection over plain HTTP: one request at a time carries our messages up
 * and brings the player list and queued room events back.
 */
import type { NetPlayer } from "./protocol";

const POLL_MS = 60;
const TIMEOUT_MS = 8000;
/** only the newest of these is worth sending */
const LATEST_ONLY = new Set(["update", "entity:state", "world:request", "entity:request", "ch2:request", "ch3:world", "voice:set", "coop:body"]);

type PlayerRow = NetPlayer & { toJSON(): NetPlayer };
type Payload = Record<string, unknown>;

/** AbortSignal.timeout is missing on phones older than iOS 16 */
function timeoutSignal(ms: number) {
  if (typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

async function post(op: string, body: Payload, keepalive = false) {
  const res = await fetch(`/api/mp/${op}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    keepalive,
    signal: timeoutSignal(TIMEOUT_MS),
  });
  return { status: res.status, data: await res.json() };
}

export class HttpRoom {
  readonly state = { players: new Map<string, PlayerRow>() };
  chapter: 1 | 2 = 1;
  iceServers: RTCIceServer[] = [];
  private handlers = new Map<string, (payload: unknown) => void>();
  private stateListeners: (() => void)[] = [];
  private outbox: [string, unknown][] = [];
  private inflight: { batch: number; messages: [string, unknown][] } | null = null;
  private batch = 0;
  private ack = 0;
  private closed = false;
  private failures = 0;
  private dropCb = () => {};
  private reconnectCb = () => {};
  private leaveCb = () => {};
  /** closing the tab frees the seat at once instead of after the timeout */
  private onPageHide = () => this.leave();

  private constructor(readonly sessionId: string, private code: string) {}

  static async join(name: string, code: string) {
    const { status, data } = await post("join", { name, code });
    if (status !== 200) throw new Error(data.error ?? "join failed");
    const room = new HttpRoom(data.sessionId, code);
    room.chapter = data.chapter;
    room.iceServers = data.iceServers ?? [];
    room.setPlayers(data.players);
    addEventListener("pagehide", room.onPageHide);
    setTimeout(() => void room.poll(), 0);
    return room;
  }

  send(type: string, payload?: unknown) {
    if (this.closed) return;
    if (LATEST_ONLY.has(type)) this.outbox = this.outbox.filter(([t]) => t !== type);
    this.outbox.push([type, payload]);
    if (this.outbox.length > 48) this.outbox.shift();
  }
  onMessage(type: string, cb: (payload: unknown) => void) {
    this.handlers.set(type, cb);
  }
  onStateChange(cb: () => void) {
    this.stateListeners.push(cb);
  }
  onDrop(cb: () => void) { this.dropCb = cb; }
  onReconnect(cb: () => void) { this.reconnectCb = cb; }
  onLeave(cb: () => void) { this.leaveCb = cb; }

  leave() {
    if (this.closed) return;
    this.closed = true;
    removeEventListener("pagehide", this.onPageHide);
    void post("leave", { sessionId: this.sessionId, code: this.code }, true).catch(() => {});
  }

  private setPlayers(rows: [string, NetPlayer][]) {
    this.state.players.clear();
    for (const [id, p] of rows) this.state.players.set(id, { ...p, toJSON: () => p });
  }

  private async poll() {
    if (this.closed) return;
    this.inflight ??= { batch: ++this.batch, messages: this.outbox.splice(0) };
    let delay = POLL_MS;
    try {
      const { status, data } = await post("sync", { sessionId: this.sessionId, code: this.code, ack: this.ack, ...this.inflight });
      if (this.closed) return;
      if (status === 410) {
        this.closed = true;
        this.leaveCb();
        return;
      }
      if (status !== 200) throw new Error("sync " + status);
      this.inflight = null;
      if (this.failures > 1) this.reconnectCb();
      this.failures = 0;
      this.chapter = data.chapter;
      this.setPlayers(data.players);
      for (const [seq, type, payload] of data.events as [number, string, unknown][]) {
        if (seq <= this.ack) continue;
        this.ack = seq;
        this.handlers.get(type)?.(payload);
      }
      for (const cb of this.stateListeners) cb();
    } catch (err) {
      if (this.closed) return;
      console.warn(err);
      if (++this.failures === 2) this.dropCb();
      if (this.failures > 25) {
        this.closed = true;
        this.leaveCb();
        return;
      }
      delay = Math.min(1500, 150 * this.failures);
    }
    setTimeout(() => void this.poll(), delay);
  }
}
