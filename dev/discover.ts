// Finds Lyrion Music Servers on the local network, for `npm run dev` when
// LMS_URL isn't set. The browser can't do this (it can't send UDP), so the
// dev server does it once at start-up. Ported from Kora's kora/lms.py.
//
// The protocol, from Slim/Networking/Discovery.pm in the LMS source: send
// "e" and a list of tags to UDP port 3483 (each tag is 4 letters and a
// length byte, 0 in a request). The server answers "E" and the same tags
// with their values: 4 letters, a length byte, then the value. JSON is the
// web port, as text. The answer comes back to the address that asked, so a
// broadcast finds every server on the network.

import { createSocket } from "node:dgram";

export interface FoundServer {
  name: string;
  host: string;
  port: number;
  version: string;
}

export const DISCOVERY_PORT = 3483;
export const DISCOVERY_PACKET = Buffer.from("eIPAD\0NAME\0JSON\0VERS\0", "latin1");

/** The tags in a server's answer, or null if it isn't one. */
export function parseReply(data: Buffer): Record<string, string> | null {
  if (data[0] !== 0x45 /* "E" */) return null;
  const tags: Record<string, string> = {};
  let pos = 1;
  while (pos + 5 <= data.length) {
    const tag = data.toString("latin1", pos, pos + 4);
    const size = data[pos + 4];
    tags[tag] = data.toString("utf8", pos + 5, Math.min(pos + 5 + size, data.length));
    pos += 5 + size;
  }
  return tags;
}

const isLoopback = (host: string) => host.startsWith("127.");

/** Ask the network (and this machine) for servers, wait, return what answered.
 *  A server on this machine comes first: running one locally (the mock, say)
 *  is a choice, a server elsewhere on the network may just be there. */
export function discover(
  options: { timeout?: number; port?: number; targets?: string[] } = {},
): Promise<FoundServer[]> {
  const { timeout = 1500, port = DISCOVERY_PORT, targets = ["255.255.255.255", "127.0.0.1"] } = options;
  return new Promise((resolve) => {
    const found = new Map<string, FoundServer>();
    const sock = createSocket("udp4");
    const finish = () => {
      try {
        sock.close();
      } catch {
        // Already closed.
      }
      const all = [...found.values()].sort((a, b) => Number(isLoopback(b.host)) - Number(isLoopback(a.host)));
      // A server on this machine answers on loopback and on its LAN address:
      // keep it once.
      const seen = new Set<string>();
      resolve(
        all.filter((s) => {
          const key = `${s.name}\n${s.port}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }),
      );
    };
    sock.on("error", finish);
    sock.on("message", (data, from) => {
      const tags = parseReply(data);
      if (!tags) return;
      found.set(`${from.address}:${tags.JSON}`, {
        name: tags.NAME || from.address,
        // Where the answer came from is an address that works; IPAD can be
        // empty when LMS listens on every address.
        host: from.address,
        port: Number.parseInt(tags.JSON ?? "", 10) || 9000,
        version: tags.VERS ?? "",
      });
    });
    sock.bind(0, () => {
      sock.setBroadcast(true);
      for (const target of targets) {
        // A network with no broadcast route just doesn't answer.
        sock.send(DISCOVERY_PACKET, port, target, () => {});
      }
      setTimeout(finish, timeout);
    });
  });
}

/** The LMS address for the dev server: LMS_URL if set, otherwise the first
 *  server that answers discovery, otherwise the mock's address. Says which
 *  on the console so it's never a mystery. */
export async function lmsUrl(env: string | undefined): Promise<string> {
  if (env) return env;
  const fallback = "http://127.0.0.1:9000";
  const servers = await discover();
  if (!servers.length) {
    console.log(`\n  No music server answered discovery: using ${fallback} (start one with npm run mock).\n`);
    return fallback;
  }
  const [s] = servers;
  const url = `http://${isLoopback(s.host) ? "127.0.0.1" : s.host}:${s.port}`;
  console.log(`\n  Found ${s.name}${s.version ? ` (LMS ${s.version})` : ""} at ${url}.`);
  if (servers.length > 1) {
    console.log("  Also found: " + servers.slice(1).map((o) => `${o.name} at http://${o.host}:${o.port}`).join(", ") + ".");
    console.log("  To use another one: LMS_URL=http://host:port npm run dev");
  }
  console.log("");
  return url;
}
