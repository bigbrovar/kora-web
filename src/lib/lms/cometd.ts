// A small CometD (Bayeux 1.0) long-polling client, just enough for LMS.
//
// How LMS does it (Slim/Web/Cometd.pm in the LMS source, and the way the
// Material Skin web UI uses it):
// - POST JSON arrays of messages to /cometd.
// - /meta/handshake returns a clientId.
// - /meta/subscribe to "/<clientId>/**" to receive everything sent to us.
// - /meta/connect with connectionType "long-polling" is held open by the
//   server (up to 60 s) and returns any queued events.
// - To subscribe to an LMS query, publish on /slim/subscribe with
//   data {request: [playerId, [command..., "subscribe:N"]], response: channel}.
//   The server then sends the query's result to that channel whenever it
//   changes. The response channel must contain the clientId as a path
//   segment, as the server finds the client from it.
// - To stop, publish the same response channel again with "subscribe:-".
//
// No library: the official cometd client is much bigger than what LMS needs.

import { LmsError } from "./rpc";

export interface BayeuxMessage {
  channel: string;
  clientId?: string;
  id?: string;
  successful?: boolean;
  data?: unknown;
  error?: string;
  advice?: { reconnect?: "retry" | "handshake" | "none"; interval?: number; timeout?: number };
  [key: string]: unknown;
}

export type Listener = (data: unknown, message: BayeuxMessage) => void;

export interface CometdOptions {
  base?: string;
  headers?: () => Record<string, string>;
  /** How long we ask the server to hold a connect open, in ms. */
  pollTimeout?: number;
  /** Called when the connection drops after it was up. */
  onDisconnect?: (err: Error) => void;
}

export class Cometd {
  clientId = "";
  private base: string;
  private headers: () => Record<string, string>;
  private pollTimeout: number;
  private onDisconnect?: (err: Error) => void;
  private listeners = new Map<string, Set<Listener>>();
  private nextId = 1;
  private running = false;
  private abort = new AbortController();

  constructor(options: CometdOptions = {}) {
    this.base = (options.base ?? "").replace(/\/+$/, "");
    this.headers = options.headers ?? (() => ({}));
    this.pollTimeout = options.pollTimeout ?? 60000;
    this.onDisconnect = options.onDisconnect;
  }

  get connected(): boolean {
    return this.running && Boolean(this.clientId);
  }

  /** Handshake, subscribe to our own channels and start the connect loop.
   *  Throws if the server doesn't speak CometD, so callers can fall back. */
  async start(): Promise<void> {
    this.abort = new AbortController();
    await this.handshake();
    this.running = true;
    void this.loop();
  }

  stop(): void {
    const wasRunning = this.running;
    this.running = false;
    if (wasRunning && this.clientId) {
      // Best effort: tell the server we're gone so it can drop our subscriptions.
      void this.post([{ channel: "/meta/disconnect", clientId: this.clientId }], 2000).catch(() => {});
    }
    this.abort.abort();
    this.clientId = "";
  }

  /** Listen for messages on a channel. Returns a function that stops listening. */
  on(channel: string, listener: Listener): () => void {
    let set = this.listeners.get(channel);
    if (!set) this.listeners.set(channel, (set = new Set()));
    set.add(listener);
    return () => set.delete(listener);
  }

  /** Channel for a named response, under our clientId. */
  channel(name: string): string {
    return `/${this.clientId}/slim/${name}`;
  }

  /** Subscribe to an LMS query. The result arrives on the response channel
   *  now and again whenever it changes. */
  async subscribe(player: string, command: (string | number)[], response: string): Promise<void> {
    await this.publish("/slim/subscribe", { request: [player, command], response });
  }

  /** Send a message on a channel and check the server accepted it. */
  async publish(channel: string, data: unknown): Promise<void> {
    if (!this.clientId) throw new LmsError("Not connected for live updates");
    const id = String(this.nextId++);
    const replies = await this.post([{ channel, clientId: this.clientId, id, data }]);
    const ack = replies.find((m) => m.channel === channel && m.id === id);
    if (ack && ack.successful === false) throw new LmsError(`The music server refused ${channel}`);
  }

  // ----------------------------------------------------------------- inside

  private async handshake(): Promise<void> {
    const replies = await this.post([
      {
        channel: "/meta/handshake",
        version: "1.0",
        minimumVersion: "1.0",
        supportedConnectionTypes: ["long-polling"],
        id: String(this.nextId++),
      },
    ]);
    const hs = replies.find((m) => m.channel === "/meta/handshake");
    if (!hs?.successful || !hs.clientId) throw new LmsError("The music server refused the live-update handshake");
    this.clientId = hs.clientId;

    const sub = `/${this.clientId}/**`;
    const subReplies = await this.post([
      { channel: "/meta/subscribe", clientId: this.clientId, subscription: sub, id: String(this.nextId++) },
    ]);
    const ack = subReplies.find((m) => m.channel === "/meta/subscribe");
    if (ack && ack.successful === false) throw new LmsError("The music server refused the live-update subscription");
  }

  private async loop(): Promise<void> {
    let failures = 0;
    while (this.running) {
      try {
        const replies = await this.post(
          [
            {
              channel: "/meta/connect",
              clientId: this.clientId,
              connectionType: "long-polling",
              advice: { timeout: this.pollTimeout },
              id: String(this.nextId++),
            },
          ],
          this.pollTimeout + 15000,
        );
        failures = 0;
        const connect = replies.find((m) => m.channel === "/meta/connect");
        if (connect && connect.successful === false) {
          // The server forgot us (restarted, or we were idle too long).
          if (connect.advice?.reconnect === "none") throw new LmsError("The music server ended live updates");
          await this.handshake();
          this.emit({ channel: "/meta/rehandshake" });
        }
      } catch (err) {
        if (!this.running) return;
        failures++;
        if (failures >= 3) {
          this.running = false;
          this.clientId = "";
          this.onDisconnect?.(err as Error);
          return;
        }
        await sleep(1000 * failures);
        try {
          await this.handshake();
          this.emit({ channel: "/meta/rehandshake" });
        } catch {
          // Counted on the next pass round the loop.
        }
      }
    }
  }

  private async post(messages: BayeuxMessage[], timeout = 15000): Promise<BayeuxMessage[]> {
    const signal = AbortSignal.any([this.abort.signal, AbortSignal.timeout(timeout)]);
    const response = await fetch(`${this.base}/cometd`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...this.headers() },
      body: JSON.stringify(messages),
      signal,
    });
    if (!response.ok) throw new LmsError(`Live updates failed with error ${response.status}`, response.status);
    const data = (await response.json()) as unknown;
    const replies = (Array.isArray(data) ? data : [data]).filter(
      (m): m is BayeuxMessage => Boolean(m) && typeof m === "object" && typeof (m as BayeuxMessage).channel === "string",
    );
    // Events can ride along with any reply, not only connects.
    for (const m of replies) if (!m.channel.startsWith("/meta/")) this.emit(m);
    return replies;
  }

  private emit(message: BayeuxMessage): void {
    // Listeners can use the full channel, or the part after "/<clientId>/"
    // (such as "slim/serverstatus"), which stays the same after a re-handshake.
    const relative = message.channel.replace(/^\/[^/]+\/(?=slim\/)/, "");
    const targets = new Set([
      ...(this.listeners.get(message.channel) ?? []),
      ...(this.listeners.get(relative) ?? []),
    ]);
    for (const listener of targets) {
      try {
        listener(message.data, message);
      } catch (err) {
        console.error("Live update listener failed", err);
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
