// The album list's settings and data: sort order and grid/list view are
// remembered in the browser; the albums themselves load a page at a time.

import { app, load, save } from "./app.svelte";
import { ALBUM_SORTS, type AlbumSort, type Item } from "./lms";
import { Paged } from "./paged.svelte";

export const SORT_LABELS: Record<AlbumSort, string> = {
  album: "Album name",
  artistalbum: "Artist",
  new: "Recently added",
  yearalbum: "Year",
  random: "Random",
};

/** Sorts the Albums page offers. Not random: LMS shuffles again for every
 *  page it sends, so a long random list repeats and skips albums. Random
 *  albums has its own page instead. */
export const PAGED_SORTS: readonly AlbumSort[] = ALBUM_SORTS.filter((s) => s !== "random");

export type AlbumView = "grid" | "list";

class AlbumBrowser {
  sort = $state<AlbumSort>(PAGED_SORTS.includes(load("kora.albumSort") as AlbumSort) ? (load("kora.albumSort") as AlbumSort) : "album");
  view = $state<AlbumView>(load("kora.albumView") === "list" ? "list" : "grid");
  readonly list = new Paged((start, count) => app.lms.library.albums(start, count, { sort: this.sort }));
  recent = $state<Item[] | null>(null);
  recentError = $state("");

  setSort(sort: AlbumSort): void {
    if (sort === this.sort) return;
    this.sort = sort;
    save("kora.albumSort", sort);
    this.list.reset();
  }

  setView(view: AlbumView): void {
    this.view = view;
    save("kora.albumView", view);
  }

  async loadRecent(): Promise<void> {
    if (this.recent) return;
    try {
      this.recent = (await app.lms.library.albums(0, 12, { sort: "new" })).items;
    } catch (e) {
      this.recentError = (e as Error).message;
    }
  }
}

export const albums = new AlbumBrowser();

/** Every artist, a page at a time. */
export const artistList = new Paged((start, count) => app.lms.library.artists(start, count));

/** Newest albums first, for New music. */
export const newList = new Paged((start, count) => app.lms.library.albums(start, count, { sort: "new" }));

/** Every genre, and every saved playlist. */
export const genreList = new Paged((start, count) => app.lms.library.genres(start, count));
export const playlistList = new Paged((start, count) => app.lms.library.playlists(start, count));
