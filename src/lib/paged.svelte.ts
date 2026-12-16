// A long list from the server (albums, artists...), loaded a page at a time
// as it scrolls into view and kept, so coming back to it is instant.

import type { Item, Page } from "./lms";

export const PAGE_SIZE = 100;

export class Paged {
  /** Total items, or -1 before the first page arrives. */
  count = $state(-1);
  /** Loaded items by position; missing positions are still loading. */
  items = $state<(Item | undefined)[]>([]);
  error = $state("");

  private pending = new Set<number>();
  /** Bumped on each reset, so answers to an old request are dropped. */
  private generation = 0;

  constructor(private fetchPage: (start: number, count: number) => Promise<Page>) {}

  reset(): void {
    this.generation++;
    this.pending.clear();
    this.items = [];
    this.count = -1;
    this.error = "";
  }

  /** Make sure the items from first to last (inclusive) are loading. */
  ensure(first: number, last: number): void {
    const end = this.count >= 0 ? Math.min(last, this.count - 1) : last;
    for (let page = Math.floor(first / PAGE_SIZE); page * PAGE_SIZE <= end; page++) {
      if (this.pending.has(page) || this.items[page * PAGE_SIZE]) continue;
      void this.loadPage(page);
    }
  }

  private async loadPage(page: number): Promise<void> {
    const gen = this.generation;
    this.pending.add(page);
    try {
      const r = await this.fetchPage(page * PAGE_SIZE, PAGE_SIZE);
      if (gen !== this.generation) return;
      const items = this.items.slice();
      if (items.length < r.count) items.length = r.count;
      r.items.forEach((it, i) => (items[page * PAGE_SIZE + i] = it));
      this.items = items;
      this.count = r.count;
    } catch (e) {
      if (gen === this.generation) this.error = (e as Error).message;
    } finally {
      this.pending.delete(page);
    }
  }
}
