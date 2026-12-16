import { describe, expect, inject, it } from "vitest";
import { Lms } from "../src/lib/lms";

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

  it("plays a radio station from a plugin menu", async () => {
    const station = (await lms.library.pluginItems("local", 0, 10)).items[1];
    await p.playItem(station, "load");
    const s = await p.status();
    expect(s.title).toBe(station.title);
    expect(s.mode).toBe("play");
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
});
