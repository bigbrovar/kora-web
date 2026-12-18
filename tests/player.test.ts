import { describe, expect, inject, it } from "vitest";
import { dstmCurrent, dstmToken, Lms, nextRepeatMode, repeatMode } from "../src/lib/lms";

// Each describe uses its own mock player, so tests don't trip over each
// other's queue.
const lms = new Lms({ base: inject("lmsBase") });
const LIVING = "aa:bb:cc:00:00:01";
const KITCHEN = "aa:bb:cc:00:00:02";
const STUDY = "aa:bb:cc:00:00:03";

describe("Player transport and queue", () => {
  const p = lms.player(LIVING);

  it("loads an album at a chosen track and reports it playing", async () => {
    const album = (await lms.library.albums(0, 1)).items[0];
    await p.playItem(album, "load", 2);
    const s = await p.status();
    expect(s.mode).toBe("play");
    expect(s.index).toBe(2);
    expect(s.album).toBe(album.title);
    expect(s.count).toBeGreaterThan(2);
    expect(s.art).toContain("/music/current/cover_300x300_o?player=aa%3Abb%3Acc%3A00%3A00%3A01");
    expect(s.details?.quality).toContain("FLAC");
  });

  it("pauses, toggles, seeks and skips", async () => {
    await p.pause();
    expect((await p.status()).mode).toBe("pause");
    await p.toggle();
    expect((await p.status()).mode).toBe("play");
    await p.seek(42);
    expect((await p.status()).time).toBeGreaterThanOrEqual(42);
    const before = (await p.status()).index;
    await p.next();
    expect((await p.status()).index).toBe(before + 1);
    await p.previous();
    expect((await p.status()).index).toBe(before);
  });

  it("sets volume, shuffle and repeat", async () => {
    await p.setVolume(150);
    expect((await p.status()).volume).toBe(100);
    await p.setVolume(33);
    expect((await p.status()).volume).toBe(33);
    await p.setRepeat(2);
    await p.setShuffle(1);
    const s = await p.status();
    expect([s.repeat, s.shuffle]).toEqual([2, 1]);
    await p.setRepeat(0);
    await p.setShuffle(0);
  });

  it("inserts next, adds to the end, reorders, removes and clears", async () => {
    const before = await p.queue();
    const track = (await lms.library.tracks(0, 1)).items[0];
    await p.playItem(track, "insert");
    let q = await p.queue();
    const cur = (await p.status()).index;
    expect(q).toHaveLength(before.length + 1);
    expect(q[cur + 1].id).toBe(track.id);
    await p.playItem(track, "add");
    q = await p.queue();
    expect(q[q.length - 1].id).toBe(track.id);
    expect(q.map((t) => t.extra.index)).toEqual(q.map((_, i) => i));

    const moved = q[q.length - 1].id;
    await p.move(q.length - 1, 0);
    q = await p.queue();
    expect(q[0].id).toBe(moved);

    await p.remove(0);
    expect(await p.queue()).toHaveLength(before.length + 1);
    await p.jumpTo(1);
    expect((await p.status()).index).toBe(1);
    await p.clear();
    const s = await p.status();
    expect([s.count, s.mode, s.title, s.details]).toEqual([0, "stop", "", null]);
  });

  it("plays a radio station from a plugin menu, with the station's own logo", async () => {
    const station = (await lms.library.pluginItems("local", 0, 10, { itemId: "0" })).items[1];
    await p.playItem(station, "load");
    const s = await p.status();
    expect(s.title).toBe(station.title);
    expect(s.mode).toBe("play");
    expect(s.art).toBe(station.art);
  });

  it("plays a whole album from an app, and adds one to the queue", async () => {
    const home = await lms.library.pluginItems("streambox", 0, 10, { itemId: "0" });
    await p.playItem(home.items[0], "load");
    const songs = await lms.library.pluginItems("streambox", 0, 100, { itemId: home.items[0].id });
    expect((await p.status()).count).toBe(songs.count);
    await p.playItem(home.items[1], "add");
    const more = await lms.library.pluginItems("streambox", 0, 100, { itemId: home.items[1].id });
    expect((await p.status()).count).toBe(songs.count + more.count);
  });

  it("plays every song on a level of an app in one command, but not what is inside its albums", async () => {
    // An album's page is a level of songs.
    const home = await lms.library.pluginItems("streambox", 0, 10, { itemId: "0" });
    const album = home.items[0];
    const songs = await lms.library.pluginItems("streambox", 0, 100, { itemId: album.id });
    await p.clear();
    await p.playLevel("streambox", album.id, "add");
    expect((await p.status()).count).toBe(songs.count);
    // A level of albums has no songs of its own: nothing is added.
    await p.playLevel("streambox", "0", "add");
    expect((await p.status()).count).toBe(songs.count);
  });

  it("plays several albums from an app one after another, in order", async () => {
    const home = await lms.library.pluginItems("streambox", 0, 10, { itemId: "0" });
    const three = home.items.slice(0, 3);
    const counts = await Promise.all(three.map(async (a) => (await lms.library.pluginItems("streambox", 0, 100, { itemId: a.id })).count));
    await p.playEach(three, "load");
    const s = await p.status();
    expect(s.count).toBe(counts[0] + counts[1] + counts[2]);
    expect(s.mode).toBe("play");
    const first = (await lms.library.pluginItems("streambox", 0, 1, { itemId: three[0].id })).items[0];
    expect(s.title).toBe(first.title);
  });

  it("plays a saved playlist from a chosen song", async () => {
    const pl = (await lms.library.playlists(0, 10)).items[0];
    const songs = await lms.library.playlistTracks(pl.id, 0, 100);
    await p.playItem(pl, "load", 4);
    const s = await p.status();
    expect(s.count).toBe(songs.count);
    expect(s.index).toBe(4);
    expect(s.trackId).toBe(songs.items[4].id);
  });

  it("plays every song of a genre and of a year", async () => {
    const genre = (await lms.library.genres(0, 1)).items[0];
    await p.playItem(genre, "load");
    const inGenre = await lms.library.tracks(0, 1, { genreId: genre.id });
    expect((await p.status()).count).toBe(inGenre.count);
    const year = (await lms.library.years(0, 1)).items[0];
    await p.playItem(year, "load");
    const inYear = await lms.library.tracks(0, 1, { year: year.id });
    expect((await p.status()).count).toBe(inYear.count);
  });
});

describe("Power and sync", () => {
  const kitchen = lms.player(KITCHEN);
  const study = lms.player(STUDY);

  it("switches power off and on", async () => {
    await kitchen.setPower(false);
    expect((await kitchen.status()).power).toBe(false);
    await kitchen.setPower(true);
    expect((await kitchen.status()).power).toBe(true);
  });

  it("syncs another player and unsyncs it", async () => {
    await kitchen.syncWith(STUDY);
    expect((await kitchen.status()).sync).toEqual([STUDY]);
    await kitchen.unsync();
    expect((await kitchen.status()).sync).toEqual([]);
    expect((await study.status()).sync).toEqual([]);
  });

  it("shows the whole group to every member, and moves a player between groups", async () => {
    const living = lms.player(LIVING);
    await kitchen.syncWith(STUDY);
    await kitchen.syncWith(LIVING);
    expect((await study.status()).sync.sort()).toEqual([KITCHEN, LIVING].sort());
    // Study joins Living Room: it leaves Kitchen's group first.
    await living.unsync();
    await living.syncWith(STUDY);
    expect((await living.status()).sync).toEqual([STUDY]);
    expect((await kitchen.status()).sync).toEqual([]);
    // A member leaving keeps the rest together.
    await living.syncWith(KITCHEN);
    await study.unsync();
    expect((await living.status()).sync).toEqual([KITCHEN]);
    await living.unsync();
    expect((await kitchen.status()).sync).toEqual([]);
  });
});

describe("Volume control", () => {
  it("says which players LMS sets the volume of, and which are bit-perfect", async () => {
    // Study is the mock's bit-perfect player: its amplifier sets the volume.
    const study = await lms.player(STUDY).status();
    expect(study.useVolumeControl).toBe(false);
    expect(study.volume).toBe(100);
    expect((await lms.player(LIVING).status()).useVolumeControl).toBe(true);
  });
});

describe("Repeat modes", () => {
  it("reads the mode from repeat and Don't Stop The Music", () => {
    expect([repeatMode(0, false), repeatMode(1, true), repeatMode(2, true), repeatMode(0, true)]).toEqual([
      "off", "song", "queue", "dstm",
    ]);
  });

  it("cycles off, song, queue, Don't Stop The Music, and skips it when unavailable", () => {
    expect(nextRepeatMode("off", true)).toBe("song");
    expect(nextRepeatMode("song", true)).toBe("queue");
    expect(nextRepeatMode("queue", true)).toBe("dstm");
    expect(nextRepeatMode("dstm", true)).toBe("off");
    expect(nextRepeatMode("queue", false)).toBe("off");
  });
});

describe("Don't Stop The Music", () => {
  const p = lms.player(STUDY);

  it("lists providers, Disabled first, with the current one selected", async () => {
    const opts = await p.dstmOptions();
    expect(opts[0].text).toBe("Disabled");
    expect(opts.filter((o) => o.selected)).toHaveLength(1);
    expect(opts.length).toBeGreaterThan(1);
  });

  it("selects a provider, and saves and restores it the Material Skin way", async () => {
    let opts = await p.dstmOptions();
    await p.dstmSelect(opts[2]);
    opts = await p.dstmOptions();
    expect(opts[2].selected).toBe(true);

    await p.dstmSave();
    await p.dstmSelect(opts[0]);
    expect((await p.dstmOptions())[0].selected).toBe(true);

    const saved = await p.dstmSaved();
    expect(saved).toBe(String(opts[2].cmd[opts[2].cmd.length - 1]));
  });

  it("goes round the repeat modes, bringing the saved provider back", async () => {
    let opts = await p.dstmOptions();
    await p.dstmSelect(opts[3]);
    opts = await p.dstmOptions();
    const mode = async () => repeatMode((await p.status()).repeat, dstmCurrent(await p.dstmOptions()) !== null);

    // On: repeat off, Don't Stop The Music on with the third provider.
    expect(await mode()).toBe("dstm");
    // Off: saved the Material Skin way, then Disabled.
    await p.setRepeatMode("off", opts);
    expect(await mode()).toBe("off");
    await p.setRepeatMode("song", await p.dstmOptions());
    expect(await mode()).toBe("song");
    await p.setRepeatMode("queue", await p.dstmOptions());
    expect(await mode()).toBe("queue");
    // Back on: the saved provider wins over the remembered one.
    const on = await p.setRepeatMode("dstm", await p.dstmOptions(), dstmToken(opts[1]));
    expect(on && dstmToken(on)).toBe(dstmToken(opts[3]));
    expect(await mode()).toBe("dstm");
    expect((await p.status()).repeat).toBe(0);
    await p.setRepeatMode("off", await p.dstmOptions());
  });
});
