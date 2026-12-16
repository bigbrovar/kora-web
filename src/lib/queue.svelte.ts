// The play queue of the chosen player. It reloads whenever the server says
// the queue changed (playlist_timestamp in the live status), and edits show
// on screen at once, before the server confirms them. Edits run one after
// another, so positions always refer to the queue as it is by then.

import { app } from "./app.svelte";
import type { Item } from "./lms";

/** Songs beyond this aren't listed; LMS queues are rarely longer. */
export const QUEUE_LIMIT = 1000;

class Queue {
  items = $state<Item[]>([]);
  loaded = $state(false);
  error = $state("");

  private loadedFor = "";
  private chain: Promise<unknown> = Promise.resolve();
  private busy = 0;

  /** Load if the player or the server's queue stamp changed since last time. */
  sync(): void {
    const key = `${app.playerId}|${app.status.stamp}|${app.status.count}`;
    if (key === this.loadedFor || this.busy) return;
    this.loadedFor = key;
    void this.load();
  }

  async load(): Promise<void> {
    if (!app.playerId) return;
    const pid = app.playerId;
    try {
      const items = await app.lms.player(pid).queue(0, QUEUE_LIMIT);
      if (pid !== app.playerId || this.busy) return;
      this.items = items;
      this.loaded = true;
      this.error = "";
    } catch (e) {
      this.error = (e as Error).message;
    }
  }

  jump(index: number): Promise<void> {
    return this.edit(() => {}, (p) => p.jumpTo(index), false);
  }

  remove(index: number): Promise<void> {
    const title = this.items[index]?.title ?? "";
    return this.edit(
      () => (this.items = this.items.filter((_, i) => i !== index)),
      (p) => p.remove(index),
    ).then(() => app.toast(`Removed ${title}`));
  }

  move(from: number, to: number): Promise<void> {
    if (from === to || to < 0 || to >= this.items.length) return Promise.resolve();
    return this.edit(
      () => {
        const items = this.items.slice();
        items.splice(to, 0, items.splice(from, 1)[0]);
        this.items = items;
      },
      (p) => p.move(from, to),
    );
  }

  clear(): Promise<void> {
    return this.edit(() => (this.items = []), (p) => p.clear()).then(() => app.toast("Queue cleared"));
  }

  /** Change the list now, then send; reload from the server if it fails. */
  private edit(local: () => void, send: (p: ReturnType<typeof app.lms.player>) => Promise<unknown>, reload = true): Promise<void> {
    const pid = app.playerId;
    if (!pid) return Promise.resolve();
    local();
    this.busy++;
    const run = this.chain.then(async () => {
      try {
        await send(app.lms.player(pid));
      } catch (e) {
        app.toast(`Couldn't change the queue: ${(e as Error).message}`);
        await this.load();
      }
    });
    this.chain = run;
    return run.finally(() => {
      this.busy--;
      // The server's queue stamp moved with our edit: load the truth once.
      if (!this.busy && reload) {
        this.loadedFor = "";
        void this.load();
      }
    });
  }
}

export const queue = new Queue();
