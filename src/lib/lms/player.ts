// Control of one LMS player: transport, volume, queue, power, sync and
// Don't Stop The Music. Ported from Kora's kora/players.py (LMSPlayer).

import { DETAIL_TAGS, Library, streamName, trackDetails } from "./library";
import { int, LmsError, loop, num, Rpc, str, type Arg, type Result } from "./rpc";
import type { DstmOption, Item, PlayMode, PlayerStatus, PlayVerb } from "./types";

/** Tags asked for with the one-line status, for the now-playing bar. */
export const STATUS_TAGS = "tags:adlcKNux" + DETAIL_TAGS;
/** Tags asked for with queue rows (u: the URL, to name untitled streams). */
export const QUEUE_TAGS = "tags:adlcKNu";

const ID_KEYS: Partial<Record<Item["kind"], string>> = {
  album: "album_id", artist: "artist_id", genre: "genre_id",
  track: "track_id", playlist: "playlist_id", year: "year",
};
/** XMLBrowser menus use different verbs for the same three actions. */
const PLUGIN_VERBS: Record<PlayVerb, string> = { load: "play", add: "add", insert: "insert" };

/** What the repeat button shows. Don't Stop The Music counts only while
 *  repeat is off: the plugin adds music only then (onPlaylistChange in
 *  Slim/Plugin/DontStopTheMusic/Plugin.pm). */
export type RepeatMode = "off" | "song" | "queue" | "dstm";

export function repeatMode(repeat: number, dstmOn: boolean): RepeatMode {
  if (repeat === 1) return "song";
  if (repeat === 2) return "queue";
  return dstmOn ? "dstm" : "off";
}

/** The next mode for the repeat button: off, song, queue, Don't Stop The
 *  Music (when the server has it), and round again. */
export function nextRepeatMode(current: RepeatMode, dstmAvailable: boolean): RepeatMode {
  const order: RepeatMode[] = ["off", "song", "queue", ...(dstmAvailable ? (["dstm"] as const) : [])];
  const i = order.indexOf(current);
  return i < 0 ? "off" : order[(i + 1) % order.length];
}

/** The Don't Stop The Music provider that's on, or null. The first option
 *  is always "Disabled". */
export function dstmCurrent(options: DstmOption[]): DstmOption | null {
  const on = options.find((o) => o.selected);
  return on && on !== options[0] ? on : null;
}

/** A provider's token, the value LMS keeps in the player's preference. */
export function dstmToken(option: DstmOption): string {
  return str(option.cmd[option.cmd.length - 1]);
}

export function emptyStatus(playerId = ""): PlayerStatus {
  return {
    playerId, mode: "stop", time: 0, duration: 0, receivedAt: Date.now(), volume: 0, muted: false,
    shuffle: 0, repeat: 0, index: 0, count: 0, stamp: "", title: "", artist: "", album: "",
    trackId: "", art: "", power: true, connected: true, sync: [], useVolumeControl: true, details: null,
  };
}

/** Turn a "status" answer, from JSON-RPC or from a CometD subscription
 *  (both carry the same object), into a PlayerStatus. */
export function parsePlayerStatus(r: Result, playerId: string, library: Library): PlayerStatus {
  const rows = loop(r, "playlist_loop");
  // A "status - 1" answer has only the current track; a full queue answer
  // has every row, so pick the current one by its index.
  const index = int(r.playlist_cur_index);
  const cur = rows.find((t) => int(t["playlist index"], -1) === index) ?? rows[0] ?? {};
  const remote = (r.remoteMeta && typeof r.remoteMeta === "object" ? r.remoteMeta : {}) as Result;
  const title =
    str(cur.title) || str(remote.title) || str(r.current_title) || streamName(str(cur.url), library.appNames);
  const trackId = str(cur.id);
  const group = [str(r.sync_master), ...str(r.sync_slaves).split(",")].filter(Boolean);
  const rawVolume = int(r["mixer volume"]);
  const mode = str(r.mode);
  return {
    playerId,
    mode: (mode === "play" || mode === "pause" ? mode : "stop") as PlayMode,
    time: num(r.time),
    duration: num(r.duration) || num(cur.duration),
    receivedAt: Date.now(),
    volume: Math.abs(rawVolume),
    // LMS reports a muted player as a negative volume.
    muted: rawVolume < 0,
    shuffle: int(r["playlist shuffle"]),
    repeat: int(r["playlist repeat"]),
    index,
    count: int(r.playlist_tracks),
    stamp: str(r.playlist_timestamp),
    title,
    artist: str(cur.artist) || str(remote.artist),
    album: str(cur.album) || str(remote.album),
    trackId,
    // A stream's own picture when it has one: LMS answers 404 for the
    // "current cover" of some (a Spotify Connect session, for one).
    art: !rows.length
      ? ""
      : (cur.artwork_url ?? remote.artwork_url) !== undefined
        ? library.artUrl(cur.artwork_url ?? remote.artwork_url)
        : library.currentCoverUrl(playerId, `${trackId}-${title}`.slice(0, 80)),
    power: Boolean(int(r.power, 1)),
    connected: Boolean(int(r.player_connected, 1)),
    sync: group.filter((id) => id !== playerId),
    // Absent on old servers and players LMS knows nothing about: assume it does.
    useVolumeControl: r.use_volume_control === undefined ? true : Boolean(int(r.use_volume_control)),
    details: rows.length ? trackDetails({ ...remote, ...cur }) : null,
  };
}

export class Player {
  constructor(
    readonly id: string,
    readonly rpc: Rpc,
    readonly library: Library,
  ) {}

  private send(...cmd: Arg[]): Promise<Result> {
    return this.rpc.request(this.id, ...cmd);
  }

  // ------------------------------------------------------------------ state

  async status(): Promise<PlayerStatus> {
    return parsePlayerStatus(await this.send("status", "-", 1, STATUS_TAGS), this.id, this.library);
  }

  /** The play queue; each item's extra.index is its place in the queue. */
  async queue(start = 0, count = 1000): Promise<Item[]> {
    const r = await this.send("status", start, count, QUEUE_TAGS);
    return loop(r, "playlist_loop").map((t) => {
      const it = this.library.track(t);
      it.extra.index = int(t["playlist index"]);
      return it;
    });
  }

  // --------------------------------------------------------------- transport

  play(): Promise<Result> {
    return this.send("play");
  }

  pause(): Promise<Result> {
    return this.send("pause", 1);
  }

  /** Play if paused or stopped, pause if playing. */
  async toggle(): Promise<void> {
    const mode = str((await this.send("mode", "?"))._mode);
    if (mode === "play") await this.send("pause", 1);
    else if (mode === "pause") await this.send("pause", 0);
    else await this.send("play");
  }

  stop(): Promise<Result> {
    return this.send("stop");
  }

  next(): Promise<Result> {
    return this.send("playlist", "index", "+1");
  }

  previous(): Promise<Result> {
    return this.send("playlist", "index", "-1");
  }

  seek(seconds: number): Promise<Result> {
    return this.send("time", Math.round(seconds * 10) / 10);
  }

  setVolume(volume: number): Promise<Result> {
    return this.send("mixer", "volume", Math.max(0, Math.min(100, Math.round(volume))));
  }

  /** 0 off, 1 by song, 2 by album. */
  setShuffle(mode: number): Promise<Result> {
    return this.send("playlist", "shuffle", mode);
  }

  /** 0 off, 1 song, 2 queue. */
  setRepeat(mode: number): Promise<Result> {
    return this.send("playlist", "repeat", mode);
  }

  setPower(on: boolean): Promise<Result> {
    return this.send("power", on ? 1 : 0);
  }

  // ------------------------------------------------------------------- queue

  /** Play an item now (load), after the current track (insert), or at the
   *  end of the queue (add). index starts a load at that track. */
  async playItem(it: Item, verb: PlayVerb = "load", index?: number): Promise<void> {
    const key = ID_KEYS[it.kind];
    if (key) {
      const args: Arg[] = ["playlistcontrol", `cmd:${verb}`, `${key}:${it.id}`];
      if (index !== undefined && verb === "load") args.push(`play_index:${index}`);
      await this.send(...args);
    } else if (it.kind === "plugin") {
      await this.send(str(it.extra.cmd), "playlist", PLUGIN_VERBS[verb], `item_id:${it.id}`);
    } else {
      throw new LmsError("This item can't be played");
    }
  }

  /** Every song on one level of a plugin menu (an artist's Top Tracks in
   *  an app), in one command: XMLBrowser plays a level's own songs, though
   *  not what is inside its folders or albums. */
  async playLevel(cmd: string, itemId: string, verb: PlayVerb = "load"): Promise<void> {
    await this.send(cmd, "playlist", PLUGIN_VERBS[verb], `item_id:${itemId}`);
  }

  /** Several items one after another, in order (an app's albums, which no
   *  single command plays): load starts the first and adds the rest;
   *  insert keeps their order after the current song. */
  async playEach(items: Item[], verb: PlayVerb = "load"): Promise<void> {
    const list = verb === "insert" ? [...items].reverse() : items;
    for (const [i, it] of list.entries()) {
      await this.playItem(it, verb === "load" && i > 0 ? "add" : verb);
    }
  }

  jumpTo(index: number): Promise<Result> {
    return this.send("playlist", "index", index);
  }

  remove(index: number): Promise<Result> {
    return this.send("playlist", "delete", index);
  }

  clear(): Promise<Result> {
    return this.send("playlist", "clear");
  }

  /** Move a queue entry (zero-based indexes), for drag to reorder. */
  move(from: number, to: number): Promise<Result> {
    return this.send("playlist", "move", from, to);
  }

  /** A random mix of songs, as Kora does. */
  randomMix(): Promise<Result> {
    return this.send("randomplay", "tracks");
  }

  // -------------------------------------------------- Don't Stop The Music

  /** Providers offered by Don't Stop The Music for this player. The first
   *  is always "Disabled". Throws if the plugin isn't enabled on the server. */
  async dstmOptions(): Promise<DstmOption[]> {
    const r = await this.send("dontstopthemusicsetting");
    const out: DstmOption[] = [];
    for (const entry of loop(r, "item_loop")) {
      const actions = (entry.actions ?? {}) as { do?: { cmd?: unknown } };
      const cmd = actions.do?.cmd;
      if (Array.isArray(cmd)) {
        out.push({ text: str(entry.text), selected: Boolean(int(entry.radio)), cmd: cmd as Arg[] });
      }
    }
    return out;
  }

  async dstmSelect(option: DstmOption): Promise<void> {
    await this.send(...option.cmd);
  }

  // Material Skin keeps "the provider to go back to" on the server when it
  // switches Don't Stop The Music off. Using the same slot keeps this client
  // and Material in step. Both calls do nothing on servers without it.

  async dstmSaved(): Promise<string> {
    try {
      const value = (await this.send("material-skin-client", "get-dstm")).provider;
      return value === undefined || value === null || value === "" || str(value) === "0" ? "" : str(value);
    } catch {
      return "";
    }
  }

  async dstmSave(): Promise<void> {
    try {
      await this.send("material-skin-client", "save-dstm");
    } catch {
      // Material Skin isn't installed: nothing to keep in step with.
    }
  }

  /** Switch to a repeat mode, as Kora does. For Don't Stop The Music it
   *  picks the provider Material Skin saved, else the one this app last
   *  used (remembered), else the first. Turning it off saves the provider
   *  the Material Skin way first, so it can come back. Returns the provider
   *  switched on, or null. */
  async setRepeatMode(target: RepeatMode, options: DstmOption[], remembered = ""): Promise<DstmOption | null> {
    if (target === "song" || target === "queue") {
      await this.setRepeat(target === "song" ? 1 : 2);
      return null;
    }
    await this.setRepeat(0);
    if (target === "dstm") {
      const providers = options.slice(1);
      if (!providers.length) throw new LmsError("Don't Stop The Music isn't available on this server");
      const saved = await this.dstmSaved();
      const choice =
        providers.find((o) => dstmToken(o) === saved) ?? providers.find((o) => dstmToken(o) === remembered) ?? providers[0];
      await this.dstmSelect(choice);
      return choice;
    }
    if (dstmCurrent(options)) {
      await this.dstmSave();
      await this.dstmSelect(options[0]);
    }
    return null;
  }

  // -------------------------------------------------------------------- sync

  /** Make another player join this player's group. */
  syncWith(otherId: string): Promise<Result> {
    return this.send("sync", otherId);
  }

  /** Take this player out of its group. */
  unsync(): Promise<Result> {
    return this.send("sync", "-");
  }
}
