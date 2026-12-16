// Library browsing: albums, artists, tracks, genres, years, playlists,
// search, and the plugin menus behind Radio, Apps and Favorites.
// Ported from Kora's kora/lms.py, command for command.

import { filters, int, loop, num, Rpc, str, type Result } from "./rpc";
import type { Item, Page, PlayerInfo, ServerStatus, TrackDetails } from "./types";

// Sort orders the albums query accepts (Lyrion CLI reference, "albums").
export const ALBUM_SORTS = ["album", "artistalbum", "new", "yearalbum", "random"] as const;
export type AlbumSort = (typeof ALBUM_SORTS)[number];

const FORMATS: Record<string, string> = {
  flc: "FLAC", mp3: "MP3", ogg: "Ogg Vorbis", ops: "Opus", aac: "AAC", mp4: "AAC",
  alc: "Apple Lossless", alcx: "Apple Lossless", wav: "WAV", aif: "AIFF", wma: "WMA",
  wvp: "WavPack", ape: "Monkey's Audio", mpc: "Musepack", dsf: "DSD", dff: "DSD", pcm: "PCM",
};

/** Extra tags asked for so that trackDetails() has its fields. */
export const DETAIL_TAGS = "gGyesorTI";

/** Album page tracks: artist, roles (A), duration, album id, genres, disc,
 *  samplesize, album, type, bitrate, artist id, samplerate, tracknum, year.
 *  Letters from the Lyrion CLI reference, "songinfo". */
export const ALBUM_TRACK_TAGS = "aAdeGiIlorsTty";

/** Roles LMS keeps for a track (the A tag), in the order shown. */
export const ROLES = [
  ["composer", "Composer"],
  ["conductor", "Conductor"],
  ["band", "Band"],
  ["albumartist", "Album artist"],
  ["trackartist", "Track artist"],
] as const;

export type Roles = Partial<Record<(typeof ROLES)[number][0], string[]>>;

/** Names per role from a track record: "A, B" becomes ["A", "B"]. */
export function roles(t: Result): Roles {
  const out: Roles = {};
  for (const [key] of ROLES) {
    const names = str(t[key]).split(",").map((n) => n.trim()).filter(Boolean);
    if (names.length) out[key] = names;
  }
  return out;
}

/** An album's credits: every name per role across its tracks, once each. */
export function albumCredits(tracks: Item[]): { role: string; names: string[] }[] {
  const out: { role: string; names: string[] }[] = [];
  for (const [key, label] of ROLES) {
    if (key === "albumartist") continue;
    const names: string[] = [];
    for (const t of tracks) {
      for (const n of ((t.extra.roles as Roles | undefined)?.[key] ?? [])) if (!names.includes(n)) names.push(n);
    }
    if (names.length) out.push({ role: label, names });
  }
  return out;
}

/** LMS's own stand-in pictures: the app shows its placeholder instead. */
const STAND_IN_ART = /^\/?html\/images\/(cover|radio)\.png$/;

/** A name for a stream that has no title, from its URL: the app it belongs
 *  to (spoton://... is SpotOn, when appNames knows it) or the website. */
export function streamName(url: string, appNames: ReadonlyMap<string, string> = new Map()): string {
  const m = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)/i.exec(url);
  if (!m) return "";
  const scheme = m[1].toLowerCase();
  if (scheme === "http" || scheme === "https") return m[2].replace(/^www\./, "").replace(/:\d+$/, "");
  if (scheme === "file") return "";
  return appNames.get(scheme) ?? scheme.charAt(0).toUpperCase() + scheme.slice(1);
}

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
  /** Radio and app names by command ("spoton" is "SpotOn"), filled in as
   *  their menus load; streams with no title are named after them. */
  readonly appNames = new Map<string, string>();

  constructor(readonly rpc: Rpc) {}

  /** A picture's URL from an artwork_url, image or icon field, or "" for
   *  none and for LMS's stand-in pictures. */
  artUrl(raw: unknown): string {
    const path = str(raw);
    return !path || STAND_IN_ART.test(path) ? "" : this.rpc.url(path);
  }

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

  /** An artist's portrait, which LMS finds while scanning (a picture named
   *  after the artist, or artist.jpg, in the music or artwork folders).
   *  Served at /contributor/<portraitid>/image_<spec> (Slim/Web/Graphics.pm). */
  portraitUrl(portraitId: unknown, size = 300): string {
    const id = str(portraitId);
    return id ? this.rpc.url(`contributor/${encodeURIComponent(id)}/image_${size}x${size}_o`) : "";
  }

  private artistItem(a: Result): Item {
    return item("artist", a.id, str(a.artist) || "Unknown artist", {
      art: this.portraitUrl(a.portraitid),
      playable: true,
      browsable: true,
      extra: { portraitId: str(a.portraitid) },
    });
  }

  async artists(start: number, count: number, opts: { genreId?: string; search?: string } = {}): Promise<Page> {
    const r = await this.rpc.request(
      "", "artists", start, count, "tags:4", ...filters({ genre_id: opts.genreId, search: opts.search }),
    );
    return { items: loop(r, "artists_loop").map((a) => this.artistItem(a)), count: int(r.count) };
  }

  /** One artist by id, or null if the server has no such artist. */
  async artist(id: string): Promise<Item | null> {
    const r = await this.rpc.request("", "artists", 0, 1, "tags:4", `artist_id:${id}`);
    const a = loop(r, "artists_loop")[0];
    return a ? this.artistItem(a) : null;
  }

  /** Everything an artist page shows: their own albums (where they're the
   *  album artist), albums they appear on, and how many songs they have. */
  async artistOverview(id: string): Promise<{ albums: Item[]; appearsOn: Item[]; songs: number }> {
    const [albums, songs] = await Promise.all([
      this.albums(0, 500, { artistId: id, sort: "yearalbum" }),
      this.rpc.request("", "titles", 0, 1, `artist_id:${id}`),
    ]);
    // Newest first, as an artist page reads best.
    const all = albums.items.slice().reverse();
    return {
      albums: all.filter((a) => a.extra.artistId === id),
      appearsOn: all.filter((a) => a.extra.artistId !== id),
      songs: int(songs.count),
    };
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

  /** One album by id, or null if the server has no such album. */
  async album(id: string): Promise<Item | null> {
    const r = await this.rpc.request("", "albums", 0, 1, "tags:aljySq", `album_id:${id}`);
    const a = loop(r, "albums_loop")[0];
    if (!a) return null;
    const year = int(a.year);
    return item("album", a.id, str(a.album) || "Unknown album", {
      subtitle: str(a.artist),
      art: this.coverUrl(a.artwork_track_id),
      playable: true,
      browsable: true,
      extra: { year: year || "", artistId: str(a.artist_id), discs: int(a.disccount, 1) },
    });
  }

  /** An album's songs in disc and track order, with the details the album
   *  page shows: disc, roles (composer, band...) and format. */
  async albumTracks(albumId: string): Promise<Item[]> {
    const r = await this.rpc.request(
      "", "titles", 0, 999, `album_id:${albumId}`, "sort:tracknum", "tags:" + ALBUM_TRACK_TAGS,
    );
    const items = loop(r, "titles_loop").map((t) => {
      const it = this.track(t);
      Object.assign(it.extra, {
        disc: int(t.disc, 1),
        artistId: str(t.artist_id),
        roles: roles(t),
        details: trackDetails(t),
      });
      return it;
    });
    // LMS sorts by track number; keep discs together too.
    return items.sort((a, b) => Number(a.extra.disc) - Number(b.extra.disc) || Number(a.extra.tracknum) - Number(b.extra.tracknum));
  }

  track(t: Result): Item {
    // Streams carry their own picture (or a stand-in); library songs a cover id.
    const art = t.artwork_url !== undefined ? this.artUrl(t.artwork_url) : this.coverUrl(t.coverid, 100);
    return item("track", t.id, str(t.title) || streamName(str(t.url), this.appNames) || "Unknown title", {
      subtitle: [str(t.artist), str(t.album)].filter(Boolean).join(" · "),
      art,
      playable: true,
      extra: {
        artist: str(t.artist),
        album: str(t.album),
        duration: num(t.duration),
        tracknum: int(t.tracknum),
        url: str(t.url),
        albumId: str(t.album_id),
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
      "", "titles", start, count, "tags:adelcty", `sort:${sort}`,
      ...filters({
        album_id: opts.albumId, artist_id: opts.artistId, genre_id: opts.genreId,
        year: opts.year, search: opts.search,
      }),
    );
    return { items: loop(r, "titles_loop").map((t) => this.track(t)), count: int(r.count) };
  }

  private genreItem(g: Result): Item {
    return item("genre", g.id, str(g.genre) || "Unknown genre", { playable: true, browsable: true });
  }

  async genres(start: number, count: number): Promise<Page> {
    const r = await this.rpc.request("", "genres", start, count);
    return { items: loop(r, "genres_loop").map((g) => this.genreItem(g)), count: int(r.count) };
  }

  /** One genre by id, or null if the server has no such genre. */
  async genre(id: string): Promise<Item | null> {
    const r = await this.rpc.request("", "genres", 0, 1, `genre_id:${id}`);
    const g = loop(r, "genres_loop")[0];
    return g ? this.genreItem(g) : null;
  }

  /** Years that have albums, newest first (LMS sorts them so and leaves out
   *  albums with no year). */
  async years(start: number, count: number): Promise<Page> {
    const r = await this.rpc.request("", "years", start, count, "hasAlbums:1");
    const items = loop(r, "years_loop").map((y) =>
      item("year", y.year, str(y.year), { playable: true, browsable: true }),
    );
    return { items, count: int(r.count) };
  }

  /** A fresh handful of random albums. LMS picks a new random order on every
   *  request, so these can't be paged: ask for them all at once. LMS caps
   *  the count at its items-per-page setting (50 unless changed). */
  async randomAlbums(count = 50): Promise<Item[]> {
    return (await this.albums(0, count, { sort: "random" })).items;
  }

  async playlists(start: number, count: number, opts: { search?: string } = {}): Promise<Page> {
    const r = await this.rpc.request("", "playlists", start, count, ...filters({ search: opts.search }));
    const items = loop(r, "playlists_loop").map((p) =>
      item("playlist", p.id, str(p.playlist) || "Playlist", { playable: true, browsable: true }),
    );
    return { items, count: int(r.count) };
  }

  /** A saved playlist's songs, and its name ("" when there's no such
   *  playlist: "playlists" can't look one up by id, "playlists tracks" says
   *  its name). Each song knows its place in the playlist (extra.index). */
  async playlistTracks(playlistId: string, start: number, count: number): Promise<Page & { title: string }> {
    const r = await this.rpc.request(
      "", "playlists", "tracks", start, count, `playlist_id:${playlistId}`, "tags:adelcKtyu",
    );
    const items = loop(r, "playlisttracks_loop").map((t, i) => {
      const it = this.track(t);
      it.extra.index = start + i;
      return it;
    });
    return { items, count: int(r.count), title: str(r.__playlistTitle) };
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

  /** The radio services or apps the server offers, in the server's order
   *  (weight, then name). Each opens a menu with its command. A root of
   *  type "xmlbrowser_search" (Search TuneIn) is a search box. */
  private async pluginRoots(command: string, key: string): Promise<Page> {
    const r = await this.rpc.request("", command, 0, 500);
    const roots = loop(r, key)
      .filter((p) => str(p.cmd))
      .sort((a, b) => num(a.weight) - num(b.weight) || str(a.name).localeCompare(str(b.name)));
    const items = roots.map((p) => {
      const cmd = str(p.cmd);
      const name = str(p.name) || cmd;
      this.appNames.set(cmd.toLowerCase(), name);
      const search = str(p.type) === "xmlbrowser_search";
      return item("plugin", "", name, {
        art: this.artUrl(p.icon),
        browsable: true,
        extra: { cmd, type: search ? "search" : "link", root: true },
      });
    });
    return { items, count: items.length };
  }

  radios(): Promise<Page> {
    return this.pluginRoots("radios", "radioss_loop");
  }

  apps(): Promise<Page> {
    return this.pluginRoots("apps", "appss_loop");
  }

  /** One level of any XMLBrowser menu: a radio service, an app or
   *  Favorites. itemId is "" for the top. Each entry's id opens the next
   *  level (ids grow: "7", "7.3", "7.3.0"). An entry of type "search" asks
   *  for words: pass them as search with its id. title is the level's
   *  heading when the server gives one. Ported from Kora. */
  async pluginItems(
    cmd: string,
    start: number,
    count: number,
    opts: { itemId?: string; search?: string; player?: string } = {},
  ): Promise<Page & { title: string }> {
    const r = await this.rpc.request(
      opts.player ?? "", cmd, "items", start, count, "want_url:1",
      ...filters({ item_id: opts.itemId, search: opts.search }),
    );
    const items = loop(r, "loop_loop").map((e, i) => {
      const type = str(e.type);
      const hasItems = Boolean(int(e.hasitems));
      const audio = Boolean(int(e.isaudio)) || type === "audio";
      return item("plugin", str(e.id), str(e.name) || str(e.title) || streamName(str(e.url), this.appNames), {
        subtitle: str(e.line2) || str(e.subtext),
        art: this.artUrl(e.image ?? e.icon),
        playable: audio,
        browsable: hasItems || type === "search",
        extra: { cmd, type, url: str(e.url), position: start + i },
      });
    });
    return { items, count: int(r.count, items.length), title: str(r.title) };
  }

  favorites(start: number, count: number, itemId?: string): Promise<Page & { title: string }> {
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
