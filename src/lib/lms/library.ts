// Library browsing: albums, artists, tracks, genres, years, playlists,
// search, and the plugin menus behind Radio, Apps and Favorites.
// Ported from Kora's kora/lms.py, command for command.

import { filters, int, loop, num, Rpc, str, type Result } from "./rpc";
import type { Item, Page, PlayerInfo, ServerStatus, TrackDetails } from "./types";

export const ALBUM_SORTS = ["album", "new", "random", "yearalbum"] as const;
export type AlbumSort = (typeof ALBUM_SORTS)[number];

const FORMATS: Record<string, string> = {
  flc: "FLAC", mp3: "MP3", ogg: "Ogg Vorbis", ops: "Opus", aac: "AAC", mp4: "AAC",
  alc: "Apple Lossless", alcx: "Apple Lossless", wav: "WAV", aif: "AIFF", wma: "WMA",
  wvp: "WavPack", ape: "Monkey's Audio", mpc: "Musepack", dsf: "DSD", dff: "DSD", pcm: "PCM",
};

/** Extra tags asked for so that trackDetails() has its fields. */
export const DETAIL_TAGS = "gGyesorTI";

function item(kind: Item["kind"], id: unknown, title: string, rest: Partial<Item> = {}): Item {
  return { kind, id: str(id), title, subtitle: "", art: "", playable: false, browsable: false, extra: {}, ...rest };
}

/** The "about this song" fields of a track from status or songinfo. */
export function trackDetails(t: Result): TrackDetails {
  const genres: string[] = [];
  for (const raw of str(t.genres || t.genre).split(",")) {
    const name = raw.trim();
    if (name && !genres.includes(name) && name.toLowerCase() !== "no genre") genres.push(name);
  }
  const year = int(t.year);
  const type = str(t.type).trim();
  const rate = int(t.samplerate);
  const bits = int(t.samplesize);
  const quality = [FORMATS[type.toLowerCase()] ?? type];
  if (rate) quality.push(`${rate / 1000} kHz` + (bits ? ` / ${bits} bit` : ""));
  quality.push(str(t.bitrate).trim());
  return {
    genres,
    year: year > 0 ? year : "",
    albumId: str(t.album_id),
    artistId: str(t.artist_id).split(",")[0].trim(),
    coverId: str(t.coverid),
    quality: quality.filter((q) => q && q !== "0").join(" · "),
  };
}

export class Library {
  constructor(readonly rpc: Rpc) {}

  coverUrl(artId: unknown, size = 300): string {
    const id = str(artId);
    return id ? this.rpc.url(`music/${encodeURIComponent(id)}/cover_${size}x${size}_o`) : "";
  }

  /** Cover of what a player is playing now. The k value only makes the URL
   *  differ per track, so the browser cache doesn't show the last cover. */
  currentCoverUrl(playerId: string, key: string, size = 300): string {
    return this.rpc.url(
      `music/current/cover_${size}x${size}_o?player=${encodeURIComponent(playerId)}&k=${encodeURIComponent(key)}`,
    );
  }

  /** Stream URL of a library track (for in-browser playback later). */
  trackUrl(trackId: string): string {
    return this.rpc.url(`music/${encodeURIComponent(trackId)}/download`);
  }

  // ------------------------------------------------------------------ server

  async serverStatus(): Promise<ServerStatus> {
    return parseServerStatus(await this.rpc.request("", "serverstatus", 0, 100));
  }

  // ----------------------------------------------------------------- library

  async artists(start: number, count: number, opts: { genreId?: string; search?: string } = {}): Promise<Page> {
    const r = await this.rpc.request(
      "", "artists", start, count, ...filters({ genre_id: opts.genreId, search: opts.search }),
    );
    const items = loop(r, "artists_loop").map((a) =>
      item("artist", a.id, str(a.artist) || "Unknown artist", { playable: true, browsable: true }),
    );
    return { items, count: int(r.count) };
  }

  async albums(
    start: number,
    count: number,
    opts: { artistId?: string; genreId?: string; year?: string; sort?: AlbumSort; search?: string } = {},
  ): Promise<Page> {
    const r = await this.rpc.request(
      "", "albums", start, count, "tags:aljyS", `sort:${opts.sort ?? "album"}`,
      ...filters({ artist_id: opts.artistId, genre_id: opts.genreId, year: opts.year, search: opts.search }),
    );
    const items = loop(r, "albums_loop").map((a) => {
      const year = int(a.year);
      return item("album", a.id, str(a.album) || "Unknown album", {
        subtitle: str(a.artist),
        art: this.coverUrl(a.artwork_track_id),
        playable: true,
        browsable: true,
        extra: { year: year || "", artistId: str(a.artist_id) },
      });
    });
    return { items, count: int(r.count) };
  }

  track(t: Result): Item {
    const art = this.rpc.url(str(t.artwork_url)) || this.coverUrl(t.coverid, 100);
    return item("track", t.id, str(t.title) || "Unknown title", {
      subtitle: [str(t.artist), str(t.album)].filter(Boolean).join(" · "),
      art,
      playable: true,
      extra: {
        artist: str(t.artist),
        album: str(t.album),
        duration: num(t.duration),
        tracknum: int(t.tracknum),
        url: str(t.url),
      },
    });
  }

  async tracks(
    start: number,
    count: number,
    opts: { albumId?: string; artistId?: string; genreId?: string; year?: string; search?: string; sort?: string } = {},
  ): Promise<Page> {
    const sort = opts.sort ?? (opts.albumId ? "tracknum" : opts.artistId ? "albumtrack" : "title");
    const r = await this.rpc.request(
      "", "titles", start, count, "tags:adlcty", `sort:${sort}`,
      ...filters({
        album_id: opts.albumId, artist_id: opts.artistId, genre_id: opts.genreId,
        year: opts.year, search: opts.search,
      }),
    );
    return { items: loop(r, "titles_loop").map((t) => this.track(t)), count: int(r.count) };
  }

  async genres(start: number, count: number): Promise<Page> {
    const r = await this.rpc.request("", "genres", start, count);
    const items = loop(r, "genres_loop").map((g) =>
      item("genre", g.id, str(g.genre) || "Unknown", { playable: true, browsable: true }),
    );
    return { items, count: int(r.count) };
  }

  async years(start: number, count: number): Promise<Page> {
    const r = await this.rpc.request("", "years", start, count);
    const items = loop(r, "years_loop")
      .map((y) => item("year", y.year, str(y.year) || "Unknown", { playable: true, browsable: true }))
      .sort((a, b) => b.id.localeCompare(a.id));
    return { items, count: int(r.count) };
  }

  async playlists(start: number, count: number, opts: { search?: string } = {}): Promise<Page> {
    const r = await this.rpc.request("", "playlists", start, count, ...filters({ search: opts.search }));
    const items = loop(r, "playlists_loop").map((p) =>
      item("playlist", p.id, str(p.playlist) || "Playlist", { playable: true, browsable: true }),
    );
    return { items, count: int(r.count) };
  }

  async playlistTracks(playlistId: string, start: number, count: number): Promise<Page> {
    const r = await this.rpc.request(
      "", "playlists", "tracks", start, count, `playlist_id:${playlistId}`, "tags:adlcKtyu",
    );
    return { items: loop(r, "playlisttracks_loop").map((t) => this.track(t)), count: int(r.count) };
  }

  /** Artists, albums and songs matching a term, in that order. */
  async search(term: string, limit = 30): Promise<{ artists: Item[]; albums: Item[]; tracks: Item[] }> {
    const [artists, albums, tracks] = await Promise.all([
      this.artists(0, 10, { search: term }),
      this.albums(0, 20, { search: term }),
      this.tracks(0, limit, { search: term }),
    ]);
    return { artists: artists.items, albums: albums.items, tracks: tracks.items };
  }

  async songInfo(trackId: string): Promise<TrackDetails> {
    const r = await this.rpc.request("", "songinfo", 0, 100, `track_id:${trackId}`, "tags:alc" + DETAIL_TAGS);
    const info: Result = {};
    for (const entry of loop(r, "songinfo_loop")) Object.assign(info, entry);
    return trackDetails(info);
  }

  // ------------------------------------------ radio, apps, favorites (XMLBrowser)

  private async pluginRoots(command: string, key: string): Promise<Page> {
    const r = await this.rpc.request("", command, 0, 200);
    const items = loop(r, key)
      .filter((p) => str(p.cmd))
      .map((p) =>
        item("plugin", "", str(p.name) || str(p.cmd), {
          art: this.rpc.url(str(p.icon)),
          browsable: true,
          extra: { cmd: str(p.cmd), type: str(p.type), root: true },
        }),
      );
    return { items, count: items.length };
  }

  radios(): Promise<Page> {
    return this.pluginRoots("radios", "radioss_loop");
  }

  apps(): Promise<Page> {
    return this.pluginRoots("apps", "appss_loop");
  }

  /** Browse any XMLBrowser menu: a radio service, an app or Favorites.
   *  Entries of type "search" need a search term passed back with their id. */
  async pluginItems(
    cmd: string,
    start: number,
    count: number,
    opts: { itemId?: string; search?: string; player?: string } = {},
  ): Promise<Page> {
    const r = await this.rpc.request(
      opts.player ?? "", cmd, "items", start, count, "want_url:1",
      ...filters({ item_id: opts.itemId, search: opts.search }),
    );
    const items = loop(r, "loop_loop").map((e) => {
      const type = str(e.type);
      const hasItems = Boolean(int(e.hasitems));
      const audio = Boolean(int(e.isaudio)) || type === "audio" || type === "playlist";
      return item("plugin", e.id, str(e.name) || str(e.title), {
        subtitle: str(e.line2) || str(e.subtext),
        art: this.rpc.url(str(e.image) || str(e.icon)),
        playable: audio,
        browsable: hasItems || type === "search",
        extra: { cmd, type, url: str(e.url) },
      });
    });
    return { items, count: int(r.count, items.length) };
  }

  favorites(start: number, count: number, itemId?: string): Promise<Page> {
    return this.pluginItems("favorites", start, count, { itemId });
  }
}

export function parseServerStatus(r: Result): ServerStatus {
  const players: PlayerInfo[] = loop(r, "players_loop").map((p) => ({
    id: str(p.playerid),
    name: str(p.name) || "Player",
    model: str(p.modelname) || str(p.model),
    connected: Boolean(int(p.connected, 1)),
    power: Boolean(int(p.power, 1)),
  }));
  return {
    version: str(r.version),
    albums: int(r["info total albums"]),
    artists: int(r["info total artists"]),
    songs: int(r["info total songs"]),
    scanning: Boolean(int(r.rescan)),
    players,
  };
}
