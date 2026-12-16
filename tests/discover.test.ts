import { createSocket, type Socket } from "node:dgram";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { discover, DISCOVERY_PACKET, parseReply } from "../dev/discover";

/** An answer as Slim/Networking/Discovery.pm builds it: "E", then per tag
 *  4 letters, a length byte and the value. */
function reply(tags: Record<string, string>): Buffer {
  const parts = [Buffer.from("E")];
  for (const [tag, value] of Object.entries(tags)) {
    const v = Buffer.from(value, "utf8");
    parts.push(Buffer.from(tag, "latin1"), Buffer.from([v.length]), v);
  }
  return Buffer.concat(parts);
}

describe("LMS discovery", () => {
  let server: Socket;
  let port = 0;
  let asked: Buffer | null = null;

  beforeAll(async () => {
    server = createSocket("udp4");
    server.on("message", (data, from) => {
      asked = data;
      server.send(reply({ NAME: "Lyrion on nas", JSON: "9002", VERS: "9.1.0" }), from.port, from.address);
    });
    await new Promise<void>((resolve) => server.bind(0, "127.0.0.1", resolve));
    port = server.address().port;
  });

  afterAll(() => server.close());

  it("reads the tags of an answer", () => {
    expect(parseReply(reply({ NAME: "Mÿ LMS", JSON: "9000" }))).toEqual({ NAME: "Mÿ LMS", JSON: "9000" });
    expect(parseReply(Buffer.from("eNAME\0"))).toBeNull();
    // A cut-off answer keeps what it has.
    expect(parseReply(Buffer.from("ENAME\x05Lyr"))).toEqual({ NAME: "Lyr" });
  });

  it("asks for the address, name, web port and version, and finds the server", async () => {
    const found = await discover({ port, targets: ["127.0.0.1"], timeout: 500 });
    expect(asked?.equals(DISCOVERY_PACKET)).toBe(true);
    expect(found).toEqual([{ name: "Lyrion on nas", host: "127.0.0.1", port: 9002, version: "9.1.0" }]);
  });

  it("finds nothing, without an error, when no server answers", async () => {
    const silent = createSocket("udp4");
    await new Promise<void>((resolve) => silent.bind(0, "127.0.0.1", resolve));
    const quietPort = silent.address().port;
    silent.close();
    expect(await discover({ port: quietPort, targets: ["127.0.0.1"], timeout: 300 })).toEqual([]);
  });
});
