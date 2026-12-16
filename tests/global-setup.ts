// Starts three mock LMS servers for the test run: one with CometD, one
// without it (to test the polling fallback) and one that needs a password. Needs python3 on the PATH.

import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    lmsBase: string;
    lmsBaseNoCometd: string;
    lmsBaseAuth: string;
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      const port = typeof address === "object" && address ? address.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function startMock(extra: string[]): Promise<{ proc: ChildProcess; base: string }> {
  const port = await freePort();
  const proc = spawn("python3", ["mock/mock_lms.py", String(port), ...extra], { stdio: ["ignore", "pipe", "inherit"] });
  const base = `http://127.0.0.1:${port}`;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Mock LMS did not start")), 10000);
    proc.once("exit", (code) => reject(new Error(`Mock LMS exited with ${code}`)));
    proc.stdout?.on("data", (chunk: Buffer) => {
      if (chunk.toString().includes("Mock LMS on")) {
        clearTimeout(timer);
        resolve();
      }
    });
  });
  return { proc, base };
}

export default async function setup(project: TestProject) {
  const live = await startMock([]);
  const polling = await startMock(["--no-cometd"]);
  const auth = await startMock(["--auth", "kora:s3cret"]);
  project.provide("lmsBase", live.base);
  project.provide("lmsBaseNoCometd", polling.base);
  project.provide("lmsBaseAuth", auth.base);
  return () => {
    live.proc.kill();
    polling.proc.kill();
    auth.proc.kill();
  };
}
