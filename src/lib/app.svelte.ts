// App state: the server, the chosen player and its status, and the
// commands the UI sends. Commands update the screen at once (optimistic),
// then the live status from the server confirms or corrects it.

import {
  emptyStatus,
  Lms,
  LmsError,
  type Item,
  type LiveMode,
  type PlayerInfo,
  type PlayerStatus,
  type PlayVerb,
  type ServerStatus,
} from "./lms";

const PLAYER_KEY = "kora.player";

export function load(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function save(key: string, value: string): void {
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

/** Pages that aren't in the sidebar, and the section each belongs to. */
const DETAIL_PAGES: Record<string, Route> = {
  album: "albums",
  artist: "artists",
  genre: "genres",
  year: "years",
  playlist: "playlists",
};

/** Pages of their own, outside the sidebar: their titles. */
export const OWN_PAGES: Record<string, string> = { search: "Search", queue: "Queue" };

export interface Location {
  /** The page: a sidebar section, a detail page such as "album", or one of
   *  OWN_PAGES. */
  page: string;
  /** What follows the page in the address: an album's id, for instance. */
  params: string[];
  /** The sidebar section to highlight, or "" for none. */
  section: Route | "";
  /** The whole address, to tell pages apart (scroll positions). */
  key: string;
}

function locationFromHash(): Location {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const page = parts[0] ?? "";
  if (DETAIL_PAGES[page] && parts[1]) {
    return { page, params: parts.slice(1), section: DETAIL_PAGES[page], key: parts.join("/") };
  }
  if (OWN_PAGES[page]) {
    // Search keeps one scroll position whatever the words.
    return { page, params: parts.slice(1), section: "", key: page };
  }
  const section = (ROUTES.find((r) => r.id === page)?.id ?? "albums") as Route;
  return { page: section, params: [], section, key: section };
}

export interface Toast {
  id: number;
  text: string;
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
  where = $state<Location>(locationFromHash());
  /** The sidebar section to highlight, or "" for none. */
  get route(): Route | "" {
    return this.where.section;
  }
  /** The queue column on wide screens; remembered. */
  queueOpen = $state(load("kora.queueOpen") === "1");
  toasts = $state<Toast[]>([]);
  private toastId = 0;
  /** Scroll position of each page, so Back returns to the same place. */
  private scrollMemory = new Map<string, number>();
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
    addEventListener("hashchange", () => this.onNavigate());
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

  /** Play an item now, after the current song, or at the end of the queue,
   *  and say so in a toast. index starts an album at that song; label is
   *  the name the toast uses (the song's, when starting part way). */
  async play(it: Item, verb: PlayVerb = "load", index?: number, label = it.title): Promise<void> {
    if (!this.playerId) {
      this.toast("Choose a player first");
      return;
    }
    const name = label;
    try {
      await this.p.playItem(it, verb, index);
      this.error = "";
      this.toast(verb === "load" ? `Playing ${name}` : verb === "insert" ? `Playing next: ${name}` : `Added to queue: ${name}`);
      if (this.mode !== "live") await this.live.refresh();
    } catch (e) {
      this.onError(e as Error);
    }
  }

  /** Shuffle on, then play: an artist's songs in random order. */
  async shufflePlay(it: Item): Promise<void> {
    if (!this.playerId) {
      this.toast("Choose a player first");
      return;
    }
    try {
      await this.p.setShuffle(1);
      this.status = { ...this.status, shuffle: 1 };
      await this.p.playItem(it, "load");
      this.toast(`Shuffling ${it.title}`);
      if (this.mode !== "live") await this.live.refresh();
    } catch (e) {
      this.onError(e as Error);
    }
  }

  /** A random mix of songs from the whole library. */
  async randomMix(): Promise<void> {
    if (!this.playerId) {
      this.toast("Choose a player first");
      return;
    }
    try {
      await this.p.randomMix();
      this.toast("Playing a random mix");
      if (this.mode !== "live") await this.live.refresh();
    } catch (e) {
      this.onError(e as Error);
    }
  }

  /** Search as you type: the first letter opens the search page (a step
   *  Back can undo); later ones just update its address. */
  setSearch(term: string): void {
    const hash = `#/search/${encodeURIComponent(term)}`;
    if (this.where.page !== "search") {
      location.hash = hash;
      return;
    }
    history.replaceState(history.state, "", hash);
    this.where = locationFromHash();
  }

  toggleQueue(): void {
    this.queueOpen = !this.queueOpen;
    save("kora.queueOpen", this.queueOpen ? "1" : "0");
  }

  /** A short message at the bottom of the screen. */
  toast(text: string): void {
    const t = { id: ++this.toastId, text };
    this.toasts = [...this.toasts.slice(-2), t];
    setTimeout(() => (this.toasts = this.toasts.filter((x) => x.id !== t.id)), 3200);
  }

  // ------------------------------------------------------------ events

  private onNavigate(): void {
    const main = document.getElementById("main");
    if (main) this.scrollMemory.set(this.where.key, main.scrollTop);
    this.where = locationFromHash();
    const target = this.scrollMemory.get(this.where.key) ?? 0;
    // After the new page has rendered.
    requestAnimationFrame(() => {
      const m = document.getElementById("main");
      if (m) m.scrollTop = target;
    });
  }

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
