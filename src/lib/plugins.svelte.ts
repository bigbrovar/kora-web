// Favorites, Radio and Apps: the server's XMLBrowser menus. The radio
// services and apps are loaded once and kept; each menu level has its own
// address, so Back walks up the menu:
//
//   #/radio                      the radio services
//   #/radio/<cmd>                the top of one (TuneIn's "Local Radio"...)
//   #/radio/<cmd>/<id>           a level inside it
//   #/radio/<cmd>/<id>/search/<words>   a search entry, with its results
//   #/apps/...                   the same for apps
//   #/favorites/<id>             a folder in Favorites (no <cmd>: it's "favorites")
//
// "-" stands for the top of a menu where an id is needed (a search root).

import { app } from "./app.svelte";
import type { Item } from "./lms";

export type MenuSection = "favorites" | "radio" | "apps";

export interface MenuPlace {
  section: MenuSection;
  cmd: string;
  /** "" for the top of the menu. */
  itemId: string;
  /** A search entry: the page shows a search box. */
  search: boolean;
  /** The words searched for, "" before any. */
  term: string;
}

/** Where an address inside Favorites, Radio or Apps points. params are
 *  what follows the section in the address. */
export function menuPlace(section: MenuSection, params: string[]): MenuPlace {
  const rest = section === "favorites" ? params : params.slice(1);
  const cmd = section === "favorites" ? "favorites" : (params[0] ?? "");
  const id = rest[0] ?? "";
  return { section, cmd, itemId: id === "-" ? "" : id, search: rest[1] === "search", term: rest[2] ?? "" };
}

/** The address of a place in a menu. */
export function menuHref(p: Omit<MenuPlace, "term"> & { term?: string }): string {
  const parts: string[] = [p.section];
  if (p.section !== "favorites") parts.push(p.cmd);
  if (p.itemId || p.search) parts.push(p.itemId || "-");
  if (p.search) parts.push("search", ...(p.term ? [p.term] : []));
  return "#/" + parts.map(encodeURIComponent).join("/");
}

/** The address an entry opens: its level, or its search page. */
export function entryHref(section: MenuSection, it: Item): string {
  const cmd = String(it.extra.cmd);
  const search = it.extra.type === "search";
  return menuHref({ section, cmd, itemId: it.id, search });
}

/** What the user clicked to get to a level, so its page has a name and
 *  Play buttons even when the server's answer has no title. Lost on a
 *  reload; the server's title (or the service name) stands in then. */
const opened = new Map<string, Item>();
const key = (cmd: string, itemId: string) => `${cmd}\n${itemId}`;

export function remember(it: Item): void {
  opened.set(key(String(it.extra.cmd), it.id), it);
}

export function rememberedEntry(cmd: string, itemId: string): Item | undefined {
  return opened.get(key(cmd, itemId));
}

class Roots {
  radio = $state<Item[] | null>(null);
  apps = $state<Item[] | null>(null);
  error = $state("");

  async load(which: "radio" | "apps", again = false): Promise<void> {
    if (this[which] && !again) return;
    this.error = "";
    try {
      const page = which === "radio" ? await app.lms.library.radios() : await app.lms.library.apps();
      this[which] = page.items;
    } catch (e) {
      this.error = (e as Error).message;
    }
  }

  /** A radio service's or app's name, for the top of its menu. */
  name(cmd: string): string {
    return [...(this.radio ?? []), ...(this.apps ?? [])].find((r) => r.extra.cmd === cmd)?.title ?? "";
  }
}

export const roots = new Roots();
