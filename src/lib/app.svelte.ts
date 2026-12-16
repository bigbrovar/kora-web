// App state: the server, the chosen player and its status, and the
// commands the UI sends. Commands update the screen at once (optimistic),
// then the live status from the server confirms or corrects it.

import { emptyStatus, Lms, LmsError, type LiveMode, type PlayerInfo, type PlayerStatus, type ServerStatus } from "./lms";

const PLAYER_KEY = "kora.player";

function load(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage blocked (private browsing): the choice just isn't remembered.
  }
}

export type Route = "albums" | "artists" | "new" | "random" | "genres" | "years" | "playlists" | "favorites" | "radio" | "apps";

export const ROUTES: { id: Route; label: string; icon: string }[] = [
  { id: "albums", label: "Albums", icon: "disc" },
  { id: "artists", label: "Artists", icon: "user" },
  { id: "new", label: "New music", icon: "sparkle" },
  { id: "random", label: "Random albums", icon: "dice" },
  { id: "genres", label: "Genres", icon: "tag" },
  { id: "years", label: "Years", icon: "calendar" },
  { id: "playlists", label: "Playlists", icon: "list" },
  { id: "favorites", label: "Favorites", icon: "star" },
  { id: "radio", label: "Radio", icon: "radio" },
  { id: "apps", label: "Apps", icon: "apps" },
];

function routeFromHash(): Route {
  const id = location.hash.replace(/^#\/?/, "").split("/")[0];
  return (ROUTES.find((r) => r.id === id)?.id ?? "albums") as Route;
}

class App {
  readonly lms = new Lms();
  server = $state<ServerStatus | null>(null);
  status = $state<PlayerStatus>(emptyStatus());
  playerId = $state(load(PLAYER_KEY));
  mode = $state<LiveMode>("idle");
  /** Last error to show, "" when all is well. */
  error = $state("");
  /** The server wants a username and password the browser hasn't given. */
  needsSignIn = $state(false);
  route = $state<Route>(routeFromHash());
  nowPlayingOpen = $state(false);
  /** Ticks while playing so the position moves between status updates. */
  now = $state(Date.now());

  private live = this.lms.live({
    server: (s) => this.onServer(s),
    player: (s) => {
      if (s.playerId === this.playerId) this.status = s;
    },
    mode: (m) => (this.mode = m),
    error: (e) => this.onError(e),
  });
  private ticker: ReturnType<typeof setInterval> | null = null;

  get player(): PlayerInfo | undefined {
    return this.server?.players.find((p) => p.id === this.playerId);
  }

  /** Playback position in seconds, moved on since the last status. */
  get position(): number {
    const s = this.status;
    if (s.mode !== "play") return s.time;
    const t = s.time + (this.now - s.receivedAt) / 1000;
    return s.duration > 0 ? Math.min(t, s.duration) : t;
  }

  start(): void {
    addEventListener("hashchange", () => (this.route = routeFromHash()));
    void this.live.start().then(() => this.live.follow(this.playerId));
    this.ticker = setInterval(() => {
      if (this.status.mode === "play") this.now = Date.now();
    }, 250);
  }

  stop(): void {
    this.live.stop();
    if (this.ticker) clearInterval(this.ticker);
  }

  choosePlayer(id: string): void {
    if (id === this.playerId) return;
    this.playerId = id;
    this.status = emptyStatus(id);
    save(PLAYER_KEY, id);
    void this.live.follow(id);
  }

  // ---------------------------------------------------------- commands

  private get p() {
    return this.lms.player(this.playerId);
  }

  /** Change the screen now, send the command, then make sure the screen
   *  matches the server (the live subscription usually does this first). */
  private async command(change: Partial<PlayerStatus>, send: () => Promise<unknown>): Promise<void> {
    if (!this.playerId) return;
    const before = this.status;
    this.status = { ...this.status, ...change };
    try {
      await send();
      this.error = "";
      if (this.mode !== "live") await this.live.refresh();
    } catch (e) {
      this.status = before;
      this.onError(e as Error);
    }
  }

  togglePlay(): Promise<void> {
    const playing = this.status.mode === "play";
    if (!playing && this.status.count === 0) return Promise.resolve();
    return this.command(
      { mode: playing ? "pause" : "play", time: this.position, receivedAt: Date.now() },
      () => (playing ? this.p.pause() : this.status.mode === "pause" ? this.p.toggle() : this.p.play()),
    );
  }

  next(): Promise<void> {
    return this.command({}, () => this.p.next());
  }

  previous(): Promise<void> {
    return this.command({}, () => this.p.previous());
  }

  seek(seconds: number): Promise<void> {
    return this.command({ time: seconds, receivedAt: Date.now() }, () => this.p.seek(seconds));
  }

  private volumeTimer: ReturnType<typeof setTimeout> | null = null;

  /** Moves the slider at once; sends at most every 150 ms while dragging. */
  setVolume(volume: number): void {
    this.status = { ...this.status, volume, muted: false };
    if (this.volumeTimer) return;
    this.volumeTimer = setTimeout(() => {
      this.volumeTimer = null;
      void this.command({}, () => this.p.setVolume(this.status.volume));
    }, 150);
  }

  /** Off and shuffle by song; album shuffle set elsewhere also turns off. */
  toggleShuffle(): Promise<void> {
    const next = this.status.shuffle ? 0 : 1;
    return this.command({ shuffle: next }, () => this.p.setShuffle(next));
  }

  async setPower(id: string, on: boolean): Promise<void> {
    const server = this.server;
    if (server) {
      this.server = { ...server, players: server.players.map((p) => (p.id === id ? { ...p, power: on } : p)) };
    }
    try {
      await this.lms.player(id).setPower(on);
      if (this.mode !== "live") await this.live.refresh();
    } catch (e) {
      this.server = server;
      this.onError(e as Error);
    }
  }

  // ------------------------------------------------------------ events

  private onServer(s: ServerStatus): void {
    this.server = s;
    this.needsSignIn = false;
    if (!s.players.some((p) => p.id === this.playerId)) {
      // Remembered player is gone: take the first one that's on, if any.
      const pick = s.players.find((p) => p.connected && p.power) ?? s.players[0];
      if (pick) this.choosePlayer(pick.id);
    }
  }

  private onError(e: Error): void {
    if (e instanceof LmsError && e.status === 401) {
      this.needsSignIn = true;
      return;
    }
    this.error = e.message;
  }
}

export const app = new App();

/** 3:07 or 1:02:09. */
export function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const s = Math.floor(seconds % 60);
  const m = Math.floor(seconds / 60) % 60;
  const h = Math.floor(seconds / 3600);
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}
