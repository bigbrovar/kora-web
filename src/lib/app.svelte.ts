// App state: the server, the chosen player and its status, and the
// commands the UI sends. Commands update the screen at once (optimistic),
// then the live status from the server confirms or corrects it.

import {
  dstmCurrent,
  dstmToken,
  emptyStatus,
  nextRepeatMode,
  repeatMode,
  type DstmOption,
  type RepeatMode,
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

/** Sections whose addresses go on down into the server's menus. */
const MENU_SECTIONS: Route[] = ["favorites", "radio", "apps"];

/** Pages of their own, outside the sidebar: their titles. */
export const OWN_PAGES: Record<string, string> = { search: "Search", queue: "Queue", music: "Music" };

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
  // Inside Favorites, Radio or Apps: a menu level (see plugins.svelte.ts).
  if (MENU_SECTIONS.includes(section) && parts.length > 1) {
    return { page: "browse", params: parts.slice(1), section, key: parts.join("/") };
  }
  return { page: section, params: [], section, key: section };
}

export interface Toast {
  id: number;
  text: string;
}

/** The most albums (or songs at the top of a menu) one "all" sends. */
const ALL_LIMIT = 50;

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
  /** The "?" panel listing the keyboard shortcuts. */
  shortcutsOpen = $state(false);
  /** The phone's sheet for the player and playback (from Now Playing). */
  playbackSheetOpen = $state(false);
  /** The phone's menu drawer (PhoneMenu), for the bar's menu button. */
  phoneMenuOpen = $state(false);
  /** Ticks while playing so the position moves between status updates. */
  now = $state(Date.now());
  /** Don't Stop The Music providers for the chosen player, "Disabled"
   *  first. Empty when the plugin isn't enabled on the server. */
  dstm = $state<DstmOption[]>([]);
  private dstmFor = "";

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
    // On a phone, Now Playing is the first screen; the library is one tap
    // away. A link to a page (#/album/3) opens that page instead.
    if (isPhone() && !location.hash.replace(/^#\/?/, "")) this.nowPlayingOpen = true;
    addEventListener("hashchange", () => this.onNavigate());
    // The provider can be changed in another app, and LMS doesn't announce
    // it: check again whenever this tab comes back into view.
    addEventListener("focus", () => void this.loadDstm());
    void this.live.start().then(() => {
      void this.live.follow(this.playerId);
      void this.loadDstm();
    });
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
    this.dstm = [];
    void this.live.follow(id);
    void this.loadDstm();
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
  private wantedVolume = 0;

  /** Moves the slider at once; sends at most every 150 ms while dragging.
   *  Sends the volume asked for, not the one on screen: a status update
   *  arriving in those 150 ms (a new song) would put the old one back. */
  setVolume(volume: number): void {
    this.wantedVolume = volume;
    this.status = { ...this.status, volume, muted: false };
    if (this.volumeTimer) return;
    this.volumeTimer = setTimeout(() => {
      this.volumeTimer = null;
      void this.command({ volume: this.wantedVolume }, () => this.p.setVolume(this.wantedVolume));
    }, 150);
  }

  /** Off and shuffle by song; album shuffle set elsewhere also turns off. */
  toggleShuffle(): Promise<void> {
    const next = this.status.shuffle ? 0 : 1;
    return this.command({ shuffle: next }, () => this.p.setShuffle(next));
  }

  /** What the repeat button shows. */
  get repeatMode(): RepeatMode {
    return repeatMode(this.status.repeat, dstmCurrent(this.dstm) !== null);
  }

  /** The provider Don't Stop The Music uses now, or "". */
  get dstmName(): string {
    return dstmCurrent(this.dstm)?.text ?? "";
  }

  /** Read the chosen player's Don't Stop The Music providers. */
  async loadDstm(): Promise<void> {
    const id = this.playerId;
    if (!id) return;
    try {
      const options = await this.lms.player(id).dstmOptions();
      if (id !== this.playerId) return;
      this.dstm = options;
      this.dstmFor = id;
      this.rememberDstm();
    } catch {
      // The plugin is off on this server: the repeat button skips it.
      if (id === this.playerId) this.dstm = [];
    }
  }

  /** Keep the provider in use, so the repeat button can bring it back. */
  private rememberDstm(): void {
    const on = dstmCurrent(this.dstm);
    if (on) save(`kora.dstm.${this.dstmFor}`, dstmToken(on));
  }

  /** Mark one option as selected on screen, before the server confirms. */
  private showDstm(option: DstmOption | null): void {
    const chosen = option ?? this.dstm[0];
    if (!chosen) return;
    // "Disabled" is token 0; providers have names, so tokens tell them apart.
    this.dstm = this.dstm.map((o) => ({ ...o, selected: dstmToken(o) === dstmToken(chosen) }));
  }

  /** The repeat button: off, song, queue, Don't Stop The Music, off. */
  cycleRepeat(): Promise<void> {
    return this.setRepeatMode(nextRepeatMode(this.repeatMode, this.dstm.length > 1));
  }

  /** Repeat off, this song, the queue, or Don't Stop The Music. */
  async setRepeatMode(target: RepeatMode): Promise<void> {
    if (!this.playerId || target === this.repeatMode) return;
    const options = this.dstm;
    const before = { status: this.status, dstm: this.dstm };
    this.status = { ...this.status, repeat: target === "song" ? 1 : target === "queue" ? 2 : 0 };
    if (target === "dstm") this.showDstm(options[1] ?? null);
    else if (target === "off") this.showDstm(null);
    try {
      const on = await this.p.setRepeatMode(target, options, load(`kora.dstm.${this.playerId}`));
      if (on) this.showDstm(on);
      // Says what the press did, out loud too (toasts are a live region).
      this.toast(
        { off: "Repeat off", song: "Repeating this song", queue: "Repeating the queue", dstm: "Don't Stop The Music" }[target] +
          (on ? `: ${on.text}` : ""),
      );
      this.error = "";
      if (this.mode !== "live") await this.live.refresh();
      await this.loadDstm();
    } catch (e) {
      this.status = before.status;
      this.dstm = before.dstm;
      this.onError(e as Error);
    }
  }

  /** Pick a Don't Stop The Music provider ("Disabled" turns it off). */
  async chooseDstm(option: DstmOption): Promise<void> {
    if (!this.playerId) return;
    const before = this.dstm;
    this.showDstm(option === this.dstm[0] ? null : option);
    try {
      if (option === before[0] && dstmCurrent(before)) await this.p.dstmSave();
      await this.p.dstmSelect(option);
      this.error = "";
      await this.loadDstm();
    } catch (e) {
      this.dstm = before;
      this.onError(e as Error);
    }
  }

  /** Join another player to the chosen one's group, or take it out. */
  async setSync(otherId: string, on: boolean): Promise<void> {
    if (!this.playerId || otherId === this.playerId) return;
    const before = this.status;
    const sync = this.status.sync.filter((id) => id !== otherId);
    this.status = { ...this.status, sync: on ? [...sync, otherId] : sync };
    try {
      if (on) await this.p.syncWith(otherId);
      else await this.lms.player(otherId).unsync();
      this.error = "";
      await this.live.refresh();
    } catch (e) {
      this.status = before;
      this.onError(e as Error);
    }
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

  /** Everything on one level of an app or radio menu. A level of songs
   *  (with an id) plays in one command; albums, or songs at the top of a
   *  menu, are sent one after another, the first ALL_LIMIT of them. */
  async playAll(
    level: { cmd: string; itemId: string; search?: string },
    title: string,
    verb: PlayVerb,
    songs: boolean,
  ): Promise<void> {
    if (!this.playerId) {
      this.toast("Choose a player first");
      return;
    }
    const done = (what: string) =>
      this.toast(verb === "load" ? `Playing ${what}` : verb === "insert" ? `Playing next: ${what}` : `Added to queue: ${what}`);
    try {
      if (songs && level.itemId) {
        await this.p.playLevel(level.cmd, level.itemId, verb);
        done(title || "all songs");
      } else {
        const page = await this.lms.library.pluginItems(level.cmd, 0, ALL_LIMIT, {
          itemId: level.itemId || undefined,
          search: level.search,
          player: this.playerId,
        });
        const items = page.items.filter((it) => it.playable);
        if (!items.length) {
          this.toast("Nothing here can be played");
          return;
        }
        this.toast(`Adding ${items.length} ${items.length === 1 ? "item" : "items"}…`);
        await this.p.playEach(items, verb);
        const n = `${items.length} ${items.length === 1 ? "item" : "items"}`;
        done(page.count > ALL_LIMIT ? `the first ${n} of ${page.count}` : n);
      }
      this.error = "";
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

/** The phone layout: the width where Now Playing becomes one column. In
 *  em, so it moves with the browser's text size like the CSS breakpoints. */
export function isPhone(): boolean {
  return matchMedia("(max-width: 52em)").matches;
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
