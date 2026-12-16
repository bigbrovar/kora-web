import { describe, expect, inject, it } from "vitest";
import { albumCredits, Lms, LmsError, roles, Rpc, streamName } from "../src/lib/lms";

const lms = new Lms({ base: inject("lmsBase") });
const lib = lms.library;

describe("Rpc", () => {
  it("sends slim.request and returns the result", async () => {
    const r = await lms.rpc.request("", "serverstatus", 0, 10);
    expect(r.version).toBe("9.1.0-mock");
  });

  it("builds Basic auth only when a user is set", () => {
    expect(new Rpc().authHeaders()).toEqual({});
    const h = new Rpc({ credentials: { user: "bïg", password: "p:w" } }).authHeaders();
    expect(h.Authorization).toBe("Basic " + Buffer.from("bïg:p:w", "utf8").toString("base64"));
  });

  it("makes server paths absolute and leaves full URLs alone", () => {
    const rpc = new Rpc({ base: "http://lms:9000/" });
    expect(rpc.url("music/1/cover_300x300_o")).toBe("http://lms:9000/music/1/cover_300x300_o");
    expect(rpc.url("/html/images/radio.png")).toBe("http://lms:9000/html/images/radio.png");
    expect(rpc.url("https://cdn.example/a.jpg")).toBe("https://cdn.example/a.jpg");
    expect(rpc.url("")).toBe("");
    expect(new Rpc().url("music/1/x")).toBe("/music/1/x");
  });

  it("reports a server that can't be reached as an LmsError", async () => {
    const dead = new Rpc({ base: "http://127.0.0.1:1", timeout: 2000 });
    await expect(dead.request("", "serverstatus")).rejects.toBeInstanceOf(LmsError);
  });
});

describe("Library", () => {
  it("reads the server status and its players", async () => {
    const s = await lib.serverStatus();
    expect(s.albums).toBeGreaterThan(10);
    expect(s.players.map((p) => p.name)).toEqual(["Living Room", "Kitchen", "Study"]);
    expect(s.players[0]).toMatchObject({ id: "aa:bb:cc:00:00:01", connected: true, model: "Squeezebox Touch" });
  });

  it("pages albums with artwork and a total count", async () => {
    const first = await lib.albums(0, 5);
    const next = await lib.albums(5, 5);
    expect(first.items).toHaveLength(5);
    expect(first.count).toBeGreaterThan(10);
    expect(next.items[0].id).not.toBe(first.items[0].id);
    const a = first.items[0];
    expect(a).toMatchObject({ kind: "album", playable: true, browsable: true });
    expect(a.art).toMatch(/\/music\/\d+\/cover_300x300_o$/);
    expect(a.subtitle).not.toBe("");
  });

  it("sorts albums by name, and by year then name", async () => {
    const all = (await lib.albums(0, 500)).items;
    const names = all.map((a) => a.title);
    expect(names).toEqual([...names].sort());
    const byYear = (await lib.albums(0, 500, { sort: "yearalbum" })).items.map((a) => Number(a.extra.year));
    expect(byYear).toEqual([...byYear].sort((x, y) => x - y));
  });

  it("filters albums by artist", async () => {
    const artist = (await lib.artists(0, 1)).items[0];
    const albums = (await lib.albums(0, 50, { artistId: artist.id })).items;
    expect(albums.length).toBeGreaterThan(0);
    expect(albums.every((a) => a.extra.artistId === artist.id)).toBe(true);
  });

  it("lists an album's tracks in track order", async () => {
    const album = (await lib.albums(0, 1)).items[0];
    const tracks = (await lib.tracks(0, 100, { albumId: album.id })).items;
    expect(tracks.length).toBeGreaterThan(0);
    expect(tracks.map((t) => t.extra.tracknum)).toEqual(tracks.map((_, i) => i + 1));
    expect(tracks[0].extra.duration).toBeGreaterThan(0);
  });

  it("fetches one album by id, with its disc count", async () => {
    const a = await lib.album("3");
    expect(a).toMatchObject({ kind: "album", id: "3", playable: true });
    expect(a?.extra.discs).toBe(2);
    expect(a?.art).toMatch(/\/music\/\d+\/cover_300x300_o$/);
    expect(await lib.album("99999")).toBeNull();
  });

  it("lists an album's songs by disc then track, with roles and format", async () => {
    const tracks = await lib.albumTracks("3");
    const order = tracks.map((t) => [t.extra.disc, t.extra.tracknum]);
    expect(order).toEqual([...order].sort((x, y) => (x[0] as number) - (y[0] as number) || (x[1] as number) - (y[1] as number)));
    expect(new Set(tracks.map((t) => t.extra.disc))).toEqual(new Set([1, 2]));
    const t = tracks[0];
    expect((t.extra.roles as Record<string, string[]>).composer).toEqual([t.extra.artist]);
    expect((t.extra.details as { quality: string }).quality).toContain("FLAC");
  });

  it("gathers an album's credits once per name, without the album artist", async () => {
    const tracks = await lib.albumTracks("3");
    const credits = albumCredits(tracks);
    expect(credits[0]).toEqual({ role: "Composer", names: [tracks[0].extra.artist] });
    expect(credits.find((c) => c.role === "Album artist")).toBeUndefined();
    const guests = tracks.flatMap((t) => (t.extra.roles as Record<string, string[]>).trackartist ?? []);
    const shown = credits.find((c) => c.role === "Track artist")?.names ?? [];
    expect(shown).toEqual([...new Set(guests)]);
  });

  it("parses roles from comma-separated names", () => {
    expect(roles({ composer: "A, B", band: "", conductor: "C" })).toEqual({ composer: ["A", "B"], conductor: ["C"] });
  });

  it("gives artists their portrait when LMS has one", async () => {
    const all = (await lib.artists(0, 50)).items;
    const withPortrait = all.filter((a) => a.art);
    expect(withPortrait.length).toBeGreaterThan(0);
    expect(withPortrait.length).toBeLessThan(all.length);
    expect(withPortrait[0].art).toMatch(/\/contributor\/[a-f0-9]+\/image_300x300_o$/);
    const img = await fetch(withPortrait[0].art);
    expect(img.headers.get("content-type")).toBe("image/png");
  });

  it("fetches one artist, and their albums split into own and appears-on", async () => {
    const fela = (await lib.search("fela")).artists[0];
    const a = await lib.artist(fela.id);
    expect(a?.title).toBe("Fela Kuti");
    expect(await lib.artist("99999")).toBeNull();
    const o = await lib.artistOverview(fela.id);
    expect(o.albums.length).toBeGreaterThan(0);
    expect(o.albums.every((x) => x.extra.artistId === fela.id)).toBe(true);
    const years = o.albums.map((x) => Number(x.extra.year));
    expect(years).toEqual([...years].sort((x, y) => y - x));
    expect(o.songs).toBeGreaterThan(o.albums.length);
  });

  it("lists genres, years (newest first) and playlists", async () => {
    expect((await lib.genres(0, 50)).items.map((g) => g.title)).toContain("Afrobeat");
    const years = (await lib.years(0, 100)).items.map((y) => Number(y.id));
    expect(years).toEqual([...years].sort((a, b) => b - a));
    const pls = (await lib.playlists(0, 50)).items;
    expect(pls.map((p) => p.title)).toEqual(["Friday Evening", "Focus"]);
    const tracks = await lib.playlistTracks(pls[0].id, 0, 100);
    expect(tracks.items).toHaveLength(14);
  });

  it("finds one genre by id, and its albums", async () => {
    const all = (await lib.genres(0, 50)).items;
    const jazz = all.find((g) => g.title === "Jazz")!;
    expect(await lib.genre(jazz.id)).toMatchObject({ kind: "genre", id: jazz.id, title: "Jazz", playable: true });
    expect(await lib.genre("99999")).toBeNull();
    const albums = await lib.albums(0, 500, { genreId: jazz.id, sort: "artistalbum" });
    expect(albums.count).toBeGreaterThan(0);
    const artists = albums.items.map((a) => a.subtitle);
    expect(artists).toEqual([...artists].sort());
  });

  it("lists only years that have albums, and a year's albums", async () => {
    const years = (await lib.years(0, 1000)).items;
    expect(years.every((y) => Number(y.id) > 0)).toBe(true);
    const albums = await lib.albums(0, 500, { year: years[0].id });
    expect(albums.count).toBeGreaterThan(0);
    expect(albums.items.every((a) => String(a.extra.year) === years[0].id)).toBe(true);
  });

  it("picks random albums in one request", async () => {
    const picks = await lib.randomAlbums(20);
    expect(picks).toHaveLength(20);
    expect(new Set(picks.map((a) => a.id)).size).toBe(20);
  });

  it("names a playlist from its songs, and numbers them in playlist order", async () => {
    const pl = (await lib.playlists(0, 50)).items[1];
    const second = await lib.playlistTracks(pl.id, 5, 5);
    expect(second.title).toBe("Focus");
    expect(second.count).toBe(22);
    expect(second.items.map((t) => t.extra.index)).toEqual([5, 6, 7, 8, 9]);
    expect(second.items[0].extra.albumId).not.toBe("");
    const missing = await lib.playlistTracks("123456", 0, 10);
    expect(missing).toMatchObject({ title: "", count: 0 });
  });

  it("searches artists, albums and songs", async () => {
    const r = await lib.search("fela");
    expect(r.artists.map((a) => a.title)).toEqual(["Fela Kuti"]);
    const any = await lib.search("night");
    expect(any.albums.length + any.tracks.length).toBeGreaterThan(0);
    // Songs found by search know their album, for "Go to album".
    const song = any.tracks[0];
    expect(song.extra.albumId).toBeTruthy();
    const album = await lib.album(String(song.extra.albumId));
    expect(album).not.toBeNull();
    expect((await lib.albumTracks(album!.id)).map((t) => t.id)).toContain(song.id);
  });

  it("reads song details", async () => {
    const track = (await lib.tracks(0, 1)).items[0];
    const d = await lib.songInfo(track.id);
    expect(d.quality).toContain("FLAC");
    expect(d.quality).toContain("44.1 kHz / 16 bit");
    expect(d.genres.length).toBe(1);
  });

  it("lists radio services and apps in the server's order, and remembers their names", async () => {
    const radios = await lib.radios();
    expect(radios.items.map((r) => [r.title, r.extra.cmd, r.extra.type])).toEqual([
      ["Local Radio", "local", "link"],
      ["Search Radio", "search", "search"],
    ]);
    expect(radios.items[0].art).toMatch(/\/plugins\/TuneIn\/html\/images\/radiolocal\.png$/);
    const apps = await lib.apps();
    expect(apps.items[0]).toMatchObject({ title: "Stream Box", browsable: true, extra: { cmd: "streambox", root: true } });
    expect(lib.appNames.get("streambox")).toBe("Stream Box");
  });

  it("goes down a menu level by level, with each level's title", async () => {
    const top = await lib.pluginItems("local", 0, 50);
    expect(top.title).toBe("Local Radio");
    expect(top.items[0]).toMatchObject({ id: "0", title: "Stations", browsable: true, playable: false });
    const stations = await lib.pluginItems("local", 0, 50, { itemId: top.items[0].id });
    expect(stations.title).toBe("Stations");
    expect(stations.items[1]).toMatchObject({ id: "0.1", title: "FIP", playable: true, browsable: false });
    expect(stations.items[1].art).toMatch(/\/imageproxy\/station1\/image\.png$/);
  });

  it("searches inside an app, and from a search root", async () => {
    const app = await lib.pluginItems("streambox", 0, 50);
    const search = app.items.find((i) => i.extra.type === "search")!;
    expect(search.browsable).toBe(true);
    const groups = await lib.pluginItems("streambox", 0, 50, { itemId: search.id, search: "night" });
    expect(groups.title).toBe("Search Results: night");
    const albums = await lib.pluginItems("streambox", 0, 50, { itemId: groups.items[0].id });
    // An album in an app plays as a whole and opens to its songs.
    expect(albums.items[0]).toMatchObject({ playable: true, browsable: true, extra: { type: "playlist" } });
    const radio = await lib.pluginItems("search", 0, 50, { search: "fip" });
    expect(radio.items.map((i) => i.title)).toEqual(["FIP"]);
    // A text entry is neither: it's just shown.
    expect(app.items.at(-1)).toMatchObject({ playable: false, browsable: false, extra: { type: "text" } });
  });

  it("lists favorites, with folders", async () => {
    const favs = await lib.favorites(0, 50);
    expect(favs.items.length).toBe(5);
    expect(favs.items[4]).toMatchObject({ title: "Evening", browsable: true });
    expect((await lib.favorites(0, 50, favs.items[4].id)).items).toHaveLength(2);
  });

  it("names a stream without a title after its app or site, and drops stand-in art", () => {
    const names = new Map([["spoton", "SpotOn"]]);
    expect(streamName("spoton://connect-1792241179774", names)).toBe("SpotOn");
    expect(streamName("tidal://403472806.flc")).toBe("Tidal");
    expect(streamName("https://www.example.org:8000/live.mp3")).toBe("example.org");
    expect(streamName("file:///mnt/music/a.flac")).toBe("");
    expect(lib.artUrl("/html/images/cover.png")).toBe("");
    expect(lib.artUrl("html/images/radio.png")).toBe("");
    expect(lib.artUrl("/imageproxy/x/image.jpg")).toMatch(/^http:.*\/imageproxy\/x\/image\.jpg$/);
  });
});
