// The album list: loads pages of albums as they scroll into view and keeps
// them, so going back to the list is instant and lands where you left it.
// Sort order and grid/list view are remembered in the browser.

import { app, load, save } from "./app.svelte";
import { ALBUM_SORTS, type AlbumSort, type Item } from "./lms";

export const PAGE_SIZE = 100;

export const SORT_LABELS: Record<AlbumSort, string> = {
  album: "Album name",
  artistalbum: "Artist",
  new: "Recently added",
  yearalbum: "Year",
  random: "Random",
};

export type AlbumView = "grid" | "list";

class AlbumBrowser {
  sort = $state<AlbumSort>(ALBUM_SORTS.includes(load("kora.albumSort") as AlbumSort) ? (load("kora.albumSort") as AlbumSort) : "album");
  view = $state<AlbumView>(load("kora.albumView") === "list" ? "list" : "grid");
  /** Total albums for this sort, or -1 before the first page arrives. */
  count = $state(-1);
  /** Loaded albums by position; missing positions are still loading. */
  items = $state<(Item | undefined)[]>([]);
  error = $state("");
  recent = $state<Item[] | null>(null);

  private pending = new Set<number>();
  /** Bumped on each reset, so answers to an old sort are dropped. */
  private generation = 0;

  setSort(sort: AlbumSort): void {
    if (sort === this.sort && sort !== "random") return;
    this.sort = sort;
    save("kora.albumSort", sort);
    this.reset();
  }

  setView(view: AlbumView): void {
    this.view = view;
    save("kora.albumView", view);
  }

  reset(): void {
    this.generation++;
    this.pending.clear();
    this.items = [];
    this.count = -1;
    this.error = "";
  }

  /** Make sure the albums from first to last (inclusive) are loading. */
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
      const r = await app.lms.library.albums(page * PAGE_SIZE, PAGE_SIZE, { sort: this.sort });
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

  async loadRecent(): Promise<void> {
    if (this.recent) return;
    try {
      this.recent = (await app.lms.library.albums(0, 12, { sort: "new" })).items;
    } catch (e) {
      this.error = (e as Error).message;
    }
  }
}

export const albums = new AlbumBrowser();
