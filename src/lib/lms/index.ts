// The LMS client layer. Nothing in here touches the DOM or Svelte, so it can
// be tested on its own against the mock server.

import { Library } from "./library";
import { Live, type LiveHandlers, type LiveOptions } from "./live";
import { Player } from "./player";
import { Rpc, type RpcOptions } from "./rpc";

export * from "./types";
export { LmsError, Rpc } from "./rpc";
export { Library, ALBUM_SORTS, type AlbumSort, trackDetails, albumCredits, roles, ROLES, type Roles, streamName } from "./library";
export {
  Player,
  parsePlayerStatus,
  emptyStatus,
  repeatMode,
  nextRepeatMode,
  dstmCurrent,
  dstmToken,
  type RepeatMode,
} from "./player";
export { Cometd } from "./cometd";
export { Live, type LiveMode } from "./live";

/** Everything needed to talk to one server. */
export class Lms {
  readonly rpc: Rpc;
  readonly library: Library;
  private players = new Map<string, Player>();

  constructor(options: RpcOptions = {}) {
    this.rpc = new Rpc(options);
    this.library = new Library(this.rpc);
  }

  player(id: string): Player {
    let p = this.players.get(id);
    if (!p) this.players.set(id, (p = new Player(id, this.rpc, this.library)));
    return p;
  }

  live(handlers: LiveHandlers, options?: LiveOptions): Live {
    return new Live(this.rpc, this.library, handlers, options);
  }
}
