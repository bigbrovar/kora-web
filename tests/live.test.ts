import { afterEach, describe, expect, inject, it } from "vitest";
import { Cometd, Lms, type Live, type LiveMode, type PlayerStatus, type ServerStatus } from "../src/lib/lms";

const LIVING = "aa:bb:cc:00:00:01";
const KITCHEN = "aa:bb:cc:00:00:02";

/** Resolve when check() passes on a value pushed to the returned callback. */
function waitFor<T>(check: (value: T) => boolean, ms = 8000) {
  let push!: (value: T) => void;
  const done = new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out waiting for an update")), ms);
    push = (value: T) => {
      if (check(value)) {
        clearTimeout(timer);
        resolve(value);
      }
    };
  });
  return { push: (v: T) => push(v), done };
}

let live: Live | null = null;
afterEach(() => {
  live?.stop();
  live = null;
});

describe("Cometd", () => {
  it("handshakes and gets a subscribed query's result on its channel", async () => {
    const c = new Cometd({ base: inject("lmsBase"), pollTimeout: 5000 });
    await c.start();
    expect(c.clientId).toMatch(/^[0-9a-f]{8}$/);
    const got = waitFor<Record<string, unknown>>((d) => d.version === "9.1.0-mock");
    c.on("slim/serverstatus", (d) => got.push(d as Record<string, unknown>));
    await c.subscribe("", ["serverstatus", 0, 100, "subscribe:60"], c.channel("serverstatus"));
    await got.done;
    c.stop();
  });

  it("fails start() when the server has no CometD", async () => {
    const c = new Cometd({ base: inject("lmsBaseNoCometd") });
    await expect(c.start()).rejects.toThrow();
  });
});

describe("Live over CometD", () => {
  it("pushes server and player status, and pushes changes made elsewhere", async () => {
    const lms = new Lms({ base: inject("lmsBase") });
    const modes: LiveMode[] = [];
    const server = waitFor<ServerStatus>((s) => s.players.length === 3);
    let player = waitFor<PlayerStatus>((s) => s.playerId === KITCHEN);
    live = lms.live(
      { server: server.push, player: (s) => player.push(s), mode: (m) => modes.push(m) },
      { retryCometdMs: 60000 },
    );
    await live.start();
    expect(live.mode).toBe("live");
    await live.follow(KITCHEN);
    await server.done;
    await player.done;

    // Another client changes the volume: the update arrives without polling.
    player = waitFor<PlayerStatus>((s) => s.volume === 17);
    await new Lms({ base: inject("lmsBase") }).player(KITCHEN).setVolume(17);
    await player.done;

    // Following another player switches the subscription.
    player = waitFor<PlayerStatus>((s) => s.playerId === LIVING);
    await live.follow(LIVING);
    await player.done;
    expect(modes).toEqual(["connecting", "live"]);
  });
});

describe("Live polling fallback", () => {
  it("falls back to polling when CometD fails, and still updates", async () => {
    const lms = new Lms({ base: inject("lmsBaseNoCometd") });
    const errors: Error[] = [];
    const server = waitFor<ServerStatus>((s) => s.players.length === 3);
    let player = waitFor<PlayerStatus>((s) => s.playerId === KITCHEN);
    live = lms.live(
      { server: server.push, player: (s) => player.push(s), error: (e) => errors.push(e) },
      { playerPollMs: 200, retryCometdMs: 60000 },
    );
    await live.start();
    expect(live.mode).toBe("polling");
    // Falling back isn't reported as an error, but the reason is kept.
    expect(errors).toEqual([]);
    expect(live.cometdFailure?.message).toContain("404");
    await live.follow(KITCHEN);
    await server.done;
    await player.done;

    player = waitFor<PlayerStatus>((s) => s.volume === 23);
    await lms.player(KITCHEN).setVolume(23);
    await player.done;
  });
});
