import { describe, expect, inject, it } from "vitest";
import { Cometd, Lms, LmsError } from "../src/lib/lms";

describe("A server with password protection", () => {
  it("answers 401, reported as an LmsError with that status", async () => {
    const lms = new Lms({ base: inject("lmsBaseAuth") });
    const err = await lms.rpc.request("", "serverstatus").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(LmsError);
    expect((err as LmsError).status).toBe(401);
  });

  it("rejects a wrong password", async () => {
    const lms = new Lms({ base: inject("lmsBaseAuth"), credentials: { user: "kora", password: "nope" } });
    await expect(lms.library.serverStatus()).rejects.toMatchObject({ status: 401 });
  });

  it("works with the right username and password, CometD included", async () => {
    const lms = new Lms({ base: inject("lmsBaseAuth"), credentials: { user: "kora", password: "s3cret" } });
    expect((await lms.library.serverStatus()).players).toHaveLength(3);
    const c = new Cometd({ base: inject("lmsBaseAuth"), headers: () => lms.rpc.authHeaders() });
    await c.start();
    expect(c.clientId).toMatch(/^[0-9a-f]{8}$/);
    c.stop();
  });

  it("Live reports 401 through its error handler, so the app can ask to sign in", async () => {
    const lms = new Lms({ base: inject("lmsBaseAuth") });
    const errors: LmsError[] = [];
    const live = lms.live({ error: (e) => errors.push(e as LmsError) }, { retryCometdMs: 60000 });
    await live.start();
    await live.refresh();
    live.stop();
    expect(errors.some((e) => e.status === 401)).toBe(true);
  });
});
