<!--
  One level of a server menu: Favorites, a radio service or an app. Its
  name; Play (and Play next and Add to queue behind "...") when the level
  plays as a whole (an album in an app) or holds songs or albums (an
  artist's Top Tracks or Albums: "Play all"); a search box for search
  entries; then the entries, a page at a time. The page is rebuilt for
  each address (App keys it).
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import MenuRow from "../components/MenuRow.svelte";
  import SongMenu from "../components/SongMenu.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";
  import Icon from "../components/Icon.svelte";
  import type { Item } from "../lms";
  import { Paged } from "../paged.svelte";
  import { menuHref, rememberedEntry, roots, type MenuPlace } from "../plugins.svelte";

  let { place, heading = true }: { place: MenuPlace; heading?: boolean } = $props();

  // Fixed for this page: App rebuilds it when the address changes.
  // svelte-ignore state_referenced_locally
  const { section, cmd, itemId, search, term } = place;
  const entry = rememberedEntry(cmd, itemId);
  let serverTitle = $state("");

  if (section !== "favorites") void roots.load(section);

  const waiting = search && !term;
  const list = new Paged(async (start, count) => {
    if (waiting) return { items: [], count: 0 };
    const r = await app.lms.library.pluginItems(cmd, start, count, {
      itemId: itemId || undefined,
      search: search ? term : undefined,
      player: app.playerId,
    });
    if (r.title) serverTitle = r.title;
    return r;
  });

  // What was clicked names the page best; the server's title next; at the
  // top of a menu, the service's own name.
  const title = $derived(
    (search && term ? serverTitle : "") || entry?.title || serverTitle || (itemId ? "" : roots.name(cmd)) || "",
  );

  let words = $state(term);
  let box = $state<HTMLInputElement>();
  $effect(() => {
    if (search && !term) box?.focus();
  });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    const t = words.trim();
    if (t) location.hash = menuHref({ section, cmd, itemId, search: true, term: t });
  }

  let menu: SongMenu;
  function openMenu(e: MouseEvent, it: Item) {
    menu.open(e.currentTarget as HTMLElement, it.title, [
      { label: "Play now", icon: "play", run: () => app.play(it) },
      { label: "Play next", icon: "next", run: () => app.play(it, "insert") },
      { label: "Add to queue", icon: "list", run: () => app.play(it, "add") },
    ]);
  }

  // What "all" means here. An album or playlist plays as itself. Else a
  // level with songs plays them all, and one with albums plays each in turn.
  const whole = entry?.playable && entry.browsable ? entry : null;
  // A song is an entry of type "audio", even when it also opens a menu of
  // its own (SpotOn's songs do: hasitems is set on them).
  const isSong = (it: Item) => it.playable && (!it.browsable || it.extra.type === "audio");
  const hasSongs = $derived(list.items.some((it) => it && isSong(it)));
  const hasAlbums = $derived(list.items.some((it) => it?.playable && !isSong(it)));
  const canPlayAll = $derived(!whole && !waiting && (hasSongs || hasAlbums));

  function playAll(verb: "load" | "insert" | "add") {
    if (whole) void app.play(whole, verb);
    else void app.playAll({ cmd, itemId, search: search ? term : undefined }, title, verb, hasSongs);
  }

  function openAllMenu(e: MouseEvent) {
    menu.open(e.currentTarget as HTMLElement, title, [
      { label: "Play next", icon: "next", run: () => playAll("insert") },
      { label: whole ? "Add to queue" : "Add all to queue", icon: "list", run: () => playAll("add") },
    ]);
  }

  const sectionLabel = { favorites: "Favorites", radio: "Radio", apps: "Apps" }[section];
</script>

{#if heading}
  <header class="head">
    <h1>{title || " "}</h1>
    {#if whole || canPlayAll}
      <div class="actions">
        <button class="primary" onclick={() => playAll("load")}>
          <Icon name="play" size={18} />{whole ? "Play" : "Play all"}
        </button>
        <button class="secondary" aria-label="More for {title}" aria-haspopup="menu" onclick={openAllMenu}>
          <Icon name="more" size={20} />
        </button>
      </div>
    {/if}
  </header>
{/if}

{#if search}
  <form class="search" role="search" onsubmit={submit}>
    <label class="sr-only" for="menu-search">Search {title}</label>
    <Icon name="search" size={18} />
    <input id="menu-search" type="search" bind:this={box} bind:value={words} placeholder="Search {title}" enterkeyhint="search" />
    <button type="submit" disabled={!words.trim()}>Search</button>
  </form>
{/if}

{#if !waiting}
  <section class="list" aria-label={title || sectionLabel}>
    {#if list.error}
      <p class="error" role="alert">
        Couldn't load this: {list.error}
        <button class="retry" onclick={() => list.reset()}>Try again</button>
      </p>
    {:else if list.count === 0}
      <p class="muted">
        {#if search}Nothing found for “{term}”.
        {:else if itemId}Nothing here. If you came from a saved link, the menu may have expired:
          <a href="#/{section}">start again from {sectionLabel}</a>.
        {:else}Nothing here yet.{/if}
      </p>
    {:else if list.count > 0 && !heading}
      <p class="count">{list.count.toLocaleString()} {list.count === 1 ? "item" : "items"}</p>
    {/if}
    <VirtualGrid source={list} list label={title || sectionLabel}>
      {#snippet item(it)}<MenuRow item={it} {section} onmore={openMenu} />{/snippet}
    </VirtualGrid>
  </section>
{/if}

<SongMenu bind:this={menu} />

<style>
  .head {
    margin-top: 1rem;
  }
  h1 {
    margin: 0;
    font-size: var(--text-xl);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    gap: 0.625rem;
    margin-top: 1rem;
  }
  .actions button {
    height: 2.75rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    border-radius: var(--radius);
  }
  .primary {
    flex: 1;
    max-width: 20rem;
    border: none;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600 !important;
  }
  .primary:hover {
    filter: brightness(1.06);
  }
  .secondary {
    flex: none;
    width: 2.75rem;
    border: 1px solid var(--border-strong);
    background: none;
  }
  .secondary:hover {
    background: var(--hover);
  }
  .search {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    max-width: 36rem;
    margin-top: 1.25rem;
    padding: 0 0.375rem 0 1rem;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--raised);
    color: var(--text-muted);
  }
  .search:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-ring);
  }
  .search input:focus-visible {
    box-shadow: none;
  }
  .search input {
    flex: 1;
    min-width: 0;
    height: 2.75rem;
    border: none;
    background: none;
    color: var(--text);
    font: inherit;
    outline: none;
  }
  .search button {
    height: 2.125rem;
    padding: 0 1rem;
    border: none;
    border-radius: var(--radius);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
    font-size: var(--text-sm);
  }
  .search button:disabled {
    background: var(--hover);
    color: var(--text-muted);
  }
  .list {
    margin-top: 1.5rem;
    max-width: 56rem;
  }
  .count,
  .muted {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .muted a {
    color: var(--accent-text);
  }
  .error {
    color: var(--danger);
  }
  .retry {
    margin-left: 0.5rem;
    padding: 0.25rem 0.75rem;
    border: 1px solid currentColor;
    border-radius: var(--radius);
    background: none;
    color: inherit;
  }
</style>
