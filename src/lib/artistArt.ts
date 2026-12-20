// A picture for an artist who has no portrait on the server (portraits
// need LMS 9's picture scan and images in the music folders): the cover of
// one of their albums. Asked for once per artist and remembered, a few at
// a time so a long list doesn't flood the server.

import { app } from "./app.svelte";

const known = new Map<string, Promise<string>>();
const waiting: (() => void)[] = [];
let running = 0;
const AT_ONCE = 6;

function turn(): Promise<void> {
  if (running < AT_ONCE) {
    running++;
    return Promise.resolve();
  }
  return new Promise((go) => waiting.push(go));
}

function done(): void {
  const next = waiting.shift();
  if (next) next();
  else running--;
}

/** The address of a cover for this artist, or "" when they have no album
 *  with artwork. Never rejects. */
export function artistCover(artistId: string): Promise<string> {
  let p = known.get(artistId);
  if (!p) {
    p = turn()
      .then(() => app.lms.library.albums(0, 4, { artistId, sort: "new" }))
      .then((page) => page.items.find((a) => a.art)?.art ?? "")
      .catch(() => "")
      .finally(done);
    known.set(artistId, p);
  }
  return p;
}
