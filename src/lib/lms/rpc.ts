// JSON-RPC transport for Lyrion Music Server.
//
// Every LMS command is a POST to /jsonrpc.js with
//   {"id":1,"method":"slim.request","params":[playerId,[command...]]}
// and the answer's "result" object holds the reply.
// See https://lyrion.org/reference/cli/using-the-cli/

export class LmsError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
    this.name = "LmsError";
  }
}

export interface Credentials {
  user: string;
  password: string;
}

export interface RpcOptions {
  /** Origin of the LMS endpoints. "" (the default) means the page's own
   *  origin, which is how the app runs behind its proxy. Tests pass the
   *  mock server's address here. */
  base?: string;
  credentials?: Credentials | null;
  /** Milliseconds before a request is abandoned. */
  timeout?: number;
}

export type Arg = string | number;
export type Result = Record<string, unknown>;

export class Rpc {
  readonly base: string;
  private credentials: Credentials | null;
  private timeout: number;
  private nextId = 1;

  constructor(options: RpcOptions = {}) {
    this.base = (options.base ?? "").replace(/\/+$/, "");
    this.credentials = options.credentials ?? null;
    this.timeout = options.timeout ?? 10000;
  }

  /** Headers to send to the LMS server: only the auth header, if set. */
  authHeaders(): Record<string, string> {
    if (!this.credentials?.user) return {};
    const { user, password } = this.credentials;
    // btoa only takes Latin-1, so encode UTF-8 first.
    const bytes = new TextEncoder().encode(`${user}:${password}`);
    let binary = "";
    for (const b of bytes) binary += String.fromCharCode(b);
    return { Authorization: "Basic " + btoa(binary) };
  }

  /** Absolute URL for a server path such as "music/12/cover_300x300_o".
   *  Full http(s) URLs (artwork from radio services) pass through as they are. */
  url(path: string | null | undefined): string {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    return `${this.base}/${path.replace(/^\/+/, "")}`;
  }

  /** Send one slim.request and return its result object. */
  async request(player: string | null, ...command: Arg[]): Promise<Result> {
    const body = JSON.stringify({
      id: this.nextId++,
      method: "slim.request",
      params: [player ?? "", command.map((c) => (typeof c === "number" ? c : String(c)))],
    });
    let response: Response;
    try {
      response = await fetch(`${this.base}/jsonrpc.js`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...this.authHeaders() },
        body,
        signal: AbortSignal.timeout(this.timeout),
      });
    } catch (err) {
      throw new LmsError(`Can't reach the music server (${(err as Error).message})`);
    }
    if (response.status === 401) {
      throw new LmsError("The music server rejected the username or password", 401);
    }
    if (!response.ok) {
      throw new LmsError(`The music server answered with error ${response.status}`, response.status);
    }
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new LmsError("The music server sent an answer that isn't JSON");
    }
    if (!data || typeof data !== "object") {
      throw new LmsError("The music server sent an unexpected answer");
    }
    const { error, result } = data as { error?: unknown; result?: unknown };
    if (error) throw new LmsError(String(error));
    return (result && typeof result === "object" ? result : {}) as Result;
  }
}

/** Integer from an LMS value, which may arrive as a number or a string. */
export function int(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : parseFloat(String(value ?? ""));
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

/** Float from an LMS value. */
export function num(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : parseFloat(String(value ?? ""));
  return Number.isFinite(n) ? n : fallback;
}

/** String from an LMS value; undefined and null become "". */
export function str(value: unknown): string {
  return value === undefined || value === null ? "" : String(value);
}

/** The rows of a result loop, such as result.albums_loop. */
export function loop(result: Result, key: string): Result[] {
  const rows = result[key];
  return Array.isArray(rows) ? (rows.filter((r) => r && typeof r === "object") as Result[]) : [];
}

/** "key:value" arguments for the filters that are set. */
export function filters(values: Record<string, Arg | null | undefined>): string[] {
  return Object.entries(values)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k}:${v}`);
}
