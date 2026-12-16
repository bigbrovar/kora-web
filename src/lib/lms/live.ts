// Live server and player status.
//
// Uses CometD subscriptions when the server allows it, so changes made
// anywhere (another app, a remote, the player's own buttons) show up at once.
// If CometD fails, it falls back to polling "status" once a second (and
// "serverstatus" every ten), and tries CometD again every thirty seconds.

import { Cometd } from "./cometd";
import { Library, parseServerStatus } from "./library";
import { parsePlayerStatus, STATUS_TAGS } from "./player";
import type { Result, Rpc } from "./rpc";
import type { PlayerStatus, ServerStatus } from "./types";

export type LiveMode = "idle" | "connecting" | "live" | "polling";

export interface LiveHandlers {
  server?: (status: ServerStatus) => void;
  player?: (status: PlayerStatus) => void;
  mode?: (mode: LiveMode) => void;
  error?: (err: Error) => void;
}

export interface LiveOptions {
  playerPollMs?: number;
  serverPollMs?: number;
  retryCometdMs?: number;
  /** Seconds between pushes the server sends while a player is playing. */
  statusSubscribeSecs?: number;
}

export class Live {
  mode: LiveMode = "idle";
  /** Why CometD isn't in use, when polling. For diagnostics only. */
  cometdFailure: Error | null = null;
  private cometd: Cometd | null = null;
  private playerId = "";
  private timers: ReturnType<typeof setInterval>[] = [];
  private retry: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private opts: Required<LiveOptions>;

  constructor(
    private rpc: Rpc,
    private library: Library,
    private handlers: LiveHandlers,
    options: LiveOptions = {},
  ) {
    this.opts = {
      playerPollMs: options.playerPollMs ?? 1000,
      serverPollMs: options.serverPollMs ?? 10000,
      retryCometdMs: options.retryCometdMs ?? 30000,
      statusSubscribeSecs: options.statusSubscribeSecs ?? 30,
    };
  }

  async start(): Promise<void> {
    this.stopped = false;
    await this.tryCometd();
  }

  stop(): void {
    this.stopped = true;
    this.stopPolling();
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    this.cometd?.stop();
    this.cometd = null;
    this.setMode("idle");
  }

  /** Follow a different player (or none, with ""). */
  async follow(playerId: string): Promise<void> {
    const previous = this.playerId;
    this.playerId = playerId;
    if (this.mode === "live" && this.cometd) {
      try {
        if (previous && previous !== playerId) {
          await this.cometd.subscribe(previous, ["status", "-", 1, "subscribe:-"], this.cometd.channel(`playerstatus/${previous}`));
        }
        if (playerId) await this.subscribePlayer(this.cometd, playerId);
      } catch (err) {
        this.handlers.error?.(err as Error);
      }
    } else if (this.mode === "polling" && playerId) {
      void this.pollPlayer();
    }
  }

  /** Ask for a fresh status now, for instant feedback after a command. */
  async refresh(): Promise<void> {
    await Promise.all([this.pollServer(), this.pollPlayer()]);
  }

  // ----------------------------------------------------------------- CometD

  private async tryCometd(): Promise<void> {
    if (this.stopped) return;
    this.setMode("connecting");
    const cometd = new Cometd({
      base: this.rpc.base,
      headers: () => this.rpc.authHeaders(),
      // Losing CometD isn't an error to show: the mode change to "polling"
      // says it, and updates keep coming.
      onDisconnect: () => {
        if (this.cometd !== cometd || this.stopped) return;
        this.cometd = null;
        this.startPolling();
      },
    });
    cometd.on("slim/serverstatus", (data) => this.handlers.server?.(parseServerStatus(data as Result)));
    cometd.on("/meta/rehandshake", () => void this.subscribeAll(cometd).catch(() => {}));
    try {
      await cometd.start();
      this.cometd = cometd;
      await this.subscribeAll(cometd);
      this.stopPolling();
      this.cometdFailure = null;
      this.setMode("live");
    } catch (err) {
      cometd.stop();
      if (this.cometd === cometd) this.cometd = null;
      this.cometdFailure = err as Error;
      this.startPolling();
    }
  }

  private async subscribeAll(cometd: Cometd): Promise<void> {
    await cometd.subscribe("", ["serverstatus", 0, 100, "subscribe:60"], cometd.channel("serverstatus"));
    if (this.playerId) await this.subscribePlayer(cometd, this.playerId);
  }

  private playerListeners = new Map<string, () => void>();

  private async subscribePlayer(cometd: Cometd, playerId: string): Promise<void> {
    if (!this.playerListeners.has(playerId)) {
      this.playerListeners.set(
        playerId,
        cometd.on(`slim/playerstatus/${playerId}`, (data) => {
          if (playerId === this.playerId) {
            this.handlers.player?.(parsePlayerStatus(data as Result, playerId, this.library));
          }
        }),
      );
    }
    await cometd.subscribe(
      playerId,
      ["status", "-", 1, STATUS_TAGS, `subscribe:${this.opts.statusSubscribeSecs}`],
      cometd.channel(`playerstatus/${playerId}`),
    );
  }

  // ---------------------------------------------------------------- polling

  private startPolling(): void {
    if (this.stopped) return;
    this.playerListeners.clear();
    this.stopPolling();
    this.setMode("polling");
    void this.refresh();
    this.timers.push(setInterval(() => void this.pollPlayer(), this.opts.playerPollMs));
    this.timers.push(setInterval(() => void this.pollServer(), this.opts.serverPollMs));
    if (this.retry) clearTimeout(this.retry);
    this.retry = setTimeout(() => {
      this.retry = null;
      if (this.mode === "polling") void this.tryCometd();
    }, this.opts.retryCometdMs);
  }

  private stopPolling(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
  }

  private async pollServer(): Promise<void> {
    try {
      // Fetch first: handlers.server?.(await ...) would skip the request
      // itself when no server handler is set.
      const status = await this.library.serverStatus();
      this.handlers.server?.(status);
    } catch (err) {
      this.handlers.error?.(err as Error);
    }
  }

  private async pollPlayer(): Promise<void> {
    const id = this.playerId;
    if (!id) return;
    try {
      const r = await this.rpc.request(id, "status", "-", 1, STATUS_TAGS);
      const status = parsePlayerStatus(r, id, this.library);
      if (id === this.playerId) this.handlers.player?.(status);
    } catch (err) {
      this.handlers.error?.(err as Error);
    }
  }

  private setMode(mode: LiveMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.handlers.mode?.(mode);
  }
}
