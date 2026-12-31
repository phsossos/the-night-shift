/**
 * Team voice over WebRTC: one direct audio connection per team mate (at most 3).
 * The room only relays offers/answers. ICE candidates are gathered before sending,
 * so one message each way is enough for our polled transport.
 */
import type { VoicePeer, VoiceSignal } from "./protocol";

const GATHER_MS = 2500;
const CONNECT_TIMEOUT_MS = 15000;
const RETRY_MS = 3000;
const MAX_RETRIES = 3;
const SPEAKING_RMS = 0.025;

export type PeerStatus = "connecting" | "connected" | "failed";

interface Peer {
  nonce: string;
  pc: RTCPeerConnection;
  offerId: string;
  audio: HTMLAudioElement | null;
  source: MediaStreamAudioSourceNode | null;
  analyser: AnalyserNode | null;
  status: PeerStatus;
  timer: number;
}

export interface VoiceMember {
  id: string;
  self: boolean;
  mic: boolean;
  speaking: boolean;
  status: PeerStatus;
}

const randomId = () => Math.random().toString(36).slice(2, 12);

export class VoiceChat {
  joined = false;
  joining = false;
  micOn = false;
  /** false after the browser refused (or has no) microphone: we can still listen */
  micAvailable = true;
  speakerOn = true;
  onChange: () => void = () => {};

  private roster: VoicePeer[] = [];
  private nonce = "";
  private generation = 0;
  private destroyed = false;
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private localSource: MediaStreamAudioSourceNode | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private peers = new Map<string, Peer>();
  private retries = new Map<string, number>();
  private speaking = new Set<string>();
  private meter = 0;
  private samples = new Float32Array(512);

  constructor(
    private send: (type: string, payload?: unknown) => void,
    private selfId: string,
    private iceServers: RTCIceServer[],
  ) {}

  static get supported() {
    return typeof window !== "undefined" && "RTCPeerConnection" in window;
  }

  /** how many people are in voice right now, whether or not we are */
  get count() {
    return this.roster.length;
  }

  get members(): VoiceMember[] {
    return this.roster.map(([id, nonce, mic]) => {
      const self = id === this.selfId;
      const peer = this.peers.get(id);
      return {
        id,
        self,
        mic: self ? this.micOn : mic,
        speaking: this.speaking.has(id),
        status: self ? "connected" : peer?.nonce === nonce ? peer.status : "connecting",
      };
    });
  }

  /** Must be called from a tap or key press: browsers require it for the microphone and audio playback. */
  async join() {
    if (this.destroyed || this.joined || this.joining || !VoiceChat.supported) return;
    this.joining = true;
    const generation = ++this.generation;
    // created before the first await, while we still have the user gesture
    try {
      this.context = new AudioContext();
      void this.context.resume().catch(() => {});
    } catch {
      this.context = null;
    }
    this.onChange();
    const stream = await this.openMic();
    if (generation !== this.generation) {
      stream?.getTracks().forEach((t) => t.stop());
      return;
    }
    this.joining = false;
    this.joined = true;
    this.nonce = randomId();
    this.useStream(stream);
    addEventListener("pointerdown", this.unblock, true);
    addEventListener("keydown", this.unblock, true);
    this.meter = window.setInterval(() => this.measure(), 150);
    this.announce();
    this.reconcile();
    this.onChange();
  }

  leave() {
    const wasJoined = this.joined;
    this.generation++;
    this.joined = this.joining = this.micOn = false;
    this.speakerOn = true;
    clearInterval(this.meter);
    removeEventListener("pointerdown", this.unblock, true);
    removeEventListener("keydown", this.unblock, true);
    for (const id of [...this.peers.keys()]) this.closePeer(id);
    this.retries.clear();
    this.speaking.clear();
    this.useStream(null);
    void this.context?.close().catch(() => {});
    this.context = null;
    this.roster = this.roster.filter(([id]) => id !== this.selfId);
    if (wasJoined) this.send("voice:set", null);
    this.onChange();
  }

  destroy() {
    this.leave();
    this.destroyed = true;
    this.roster = [];
    this.onChange();
  }

  async toggleMic() {
    if (!this.joined) return;
    const track = this.stream?.getAudioTracks()[0];
    if (track) {
      this.micOn = !this.micOn;
      track.enabled = this.micOn;
    } else {
      // permission may have been granted since we joined
      const generation = this.generation;
      const stream = await this.openMic();
      if (generation !== this.generation || !stream) {
        stream?.getTracks().forEach((t) => t.stop());
        this.onChange();
        return;
      }
      this.useStream(stream);
      const fresh = stream.getAudioTracks()[0];
      for (const peer of this.peers.values())
        void peer.pc.getTransceivers()[0]?.sender.replaceTrack(fresh).catch(() => {});
    }
    this.announce();
    this.onChange();
  }

  toggleSpeaker() {
    this.speakerOn = !this.speakerOn;
    for (const peer of this.peers.values()) if (peer.audio) peer.audio.muted = !this.speakerOn;
    this.onChange();
  }

  handleRoster(raw: unknown) {
    if (this.destroyed || !Array.isArray(raw)) return;
    this.roster = raw.filter((r): r is VoicePeer => Array.isArray(r) && typeof r[0] === "string" && typeof r[1] === "string");
    // we left (or rejoined) while this snapshot was on its way
    this.roster = this.roster.filter(([id, nonce]) => id !== this.selfId || (this.joined && nonce === this.nonce));
    if (this.joined) {
      // the server forgot us (e.g. after a long network drop): announce again
      if (!this.roster.some(([id]) => id === this.selfId)) this.announce();
      this.reconcile();
    }
    this.onChange();
  }

  async handleSignal(raw: unknown) {
    const s = raw as VoiceSignal;
    if (!this.joined || !s || s.toNonce !== this.nonce || typeof s.sdp !== "string") return;
    try {
      if (s.type === "offer") {
        const peer = this.createPeer(s.from, s.fromNonce, s.offerId);
        await peer.pc.setRemoteDescription({ type: "offer", sdp: s.sdp });
        const transceiver = peer.pc.getTransceivers()[0];
        transceiver.direction = "sendrecv";
        await transceiver.sender.replaceTrack(this.stream?.getAudioTracks()[0] ?? null);
        await peer.pc.setLocalDescription(await peer.pc.createAnswer());
        await this.sendDescription(s.from, peer, "answer");
      } else {
        const peer = this.peers.get(s.from);
        if (!peer || peer.offerId !== s.offerId || peer.pc.signalingState !== "have-local-offer") return;
        await peer.pc.setRemoteDescription({ type: "answer", sdp: s.sdp });
      }
    } catch (err) {
      console.warn("voice signal failed", err);
    }
  }

  // ---------------- internals ----------------
  private announce() {
    this.send("voice:set", { nonce: this.nonce, mic: this.micOn });
  }

  private async openMic() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      this.micAvailable = true;
      return stream;
    } catch (err) {
      console.warn("microphone unavailable", err);
      this.micAvailable = false;
      return null;
    }
  }

  private useStream(stream: MediaStream | null) {
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    this.localSource?.disconnect();
    this.localSource = this.localAnalyser = null;
    this.stream = stream;
    const track = stream?.getAudioTracks()[0];
    this.micOn = !!track;
    if (!stream || !track) return;
    // unplugged headset, phone call, permission revoked
    track.onended = () => {
      this.useStream(null);
      this.announce();
      this.onChange();
    };
    [this.localSource, this.localAnalyser] = this.analyse(stream);
  }

  private analyse(stream: MediaStream): [MediaStreamAudioSourceNode | null, AnalyserNode | null] {
    if (!this.context) return [null, null];
    const source = this.context.createMediaStreamSource(stream);
    const analyser = this.context.createAnalyser();
    analyser.fftSize = this.samples.length;
    source.connect(analyser);
    return [source, analyser];
  }

  private reconcile() {
    for (const [id, peer] of this.peers) {
      if (!this.roster.some(([other, nonce]) => other === id && nonce === peer.nonce)) this.closePeer(id);
    }
    for (const [id, nonce] of this.roster) {
      // exactly one side of every pair makes the offer
      if (id !== this.selfId && this.selfId < id && this.peers.get(id)?.nonce !== nonce) void this.offer(id, nonce);
    }
  }

  private async offer(id: string, nonce: string) {
    const peer = this.createPeer(id, nonce, randomId());
    try {
      peer.pc.addTransceiver(this.stream?.getAudioTracks()[0] ?? "audio", { direction: "sendrecv" });
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      await this.sendDescription(id, peer, "offer");
    } catch (err) {
      console.warn("voice offer failed", err);
      this.fail(id, peer);
    }
  }

  private async sendDescription(id: string, peer: Peer, type: "offer" | "answer") {
    const { pc } = peer;
    if (pc.iceGatheringState !== "complete") {
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          pc.removeEventListener("icegatheringstatechange", check);
          resolve();
        };
        const check = () => pc.iceGatheringState === "complete" && done();
        const timer = setTimeout(done, GATHER_MS);
        pc.addEventListener("icegatheringstatechange", check);
      });
    }
    const sdp = pc.localDescription?.sdp;
    if (!sdp || this.peers.get(id) !== peer) return;
    const signal: VoiceSignal = {
      from: this.selfId, to: id, fromNonce: this.nonce, toNonce: peer.nonce,
      type, offerId: peer.offerId, sdp,
    };
    this.send("voice:signal", signal);
  }

  private createPeer(id: string, nonce: string, offerId: string) {
    this.closePeer(id);
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const peer: Peer = { nonce, pc, offerId, audio: null, source: null, analyser: null, status: "connecting", timer: 0 };
    this.peers.set(id, peer);
    peer.timer = window.setTimeout(() => this.fail(id, peer), CONNECT_TIMEOUT_MS);
    pc.ontrack = (event) => {
      const stream = new MediaStream([event.track]);
      const audio = document.createElement("audio");
      audio.autoplay = true;
      audio.setAttribute("playsinline", "");
      audio.muted = !this.speakerOn;
      audio.srcObject = stream;
      document.body.append(audio);
      peer.audio = audio;
      [peer.source, peer.analyser] = this.analyse(stream);
      // if autoplay is refused, the next tap or key press starts it (see unblock)
      void audio.play().catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (this.peers.get(id) !== peer) return;
      clearTimeout(peer.timer);
      if (pc.connectionState === "connected") {
        peer.status = "connected";
        this.retries.delete(id);
      } else if (pc.connectionState === "failed") {
        this.fail(id, peer);
      } else if (pc.connectionState === "disconnected") {
        peer.status = "connecting";
        peer.timer = window.setTimeout(() => this.fail(id, peer), 6000);
      }
      this.onChange();
    };
    return peer;
  }

  /** The offering side starts over a few times; the answering side just waits for the new offer. */
  private fail(id: string, peer: Peer) {
    if (this.peers.get(id) !== peer || peer.pc.connectionState === "connected") return;
    clearTimeout(peer.timer);
    peer.status = "failed";
    const tries = this.retries.get(id) ?? 0;
    if (this.selfId < id && tries < MAX_RETRIES) {
      this.retries.set(id, tries + 1);
      peer.timer = window.setTimeout(() => {
        if (this.joined && this.peers.get(id) === peer) void this.offer(id, peer.nonce);
      }, RETRY_MS);
    }
    this.onChange();
  }

  private closePeer(id: string) {
    const peer = this.peers.get(id);
    if (!peer) return;
    this.peers.delete(id);
    this.speaking.delete(id);
    clearTimeout(peer.timer);
    peer.pc.ontrack = peer.pc.onconnectionstatechange = null;
    peer.pc.close();
    peer.source?.disconnect();
    if (peer.audio) {
      peer.audio.srcObject = null;
      peer.audio.remove();
    }
  }

  private unblock = () => {
    if (this.context && this.context.state !== "running") void this.context.resume().catch(() => {});
    for (const peer of this.peers.values()) if (peer.audio?.paused) void peer.audio.play().catch(() => {});
  };

  private level(analyser: AnalyserNode | null) {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(this.samples);
    let sum = 0;
    for (const v of this.samples) sum += v * v;
    return Math.sqrt(sum / this.samples.length);
  }

  private measure() {
    let changed = false;
    const update = (id: string, on: boolean) => {
      if (this.speaking.has(id) === on) return;
      if (on) this.speaking.add(id);
      else this.speaking.delete(id);
      changed = true;
    };
    update(this.selfId, this.micOn && this.level(this.localAnalyser) > SPEAKING_RMS);
    for (const [id, peer] of this.peers) update(id, this.level(peer.analyser) > SPEAKING_RMS);
    if (changed) this.onChange();
  }
}
