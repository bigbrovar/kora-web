<script lang="ts">
  import { onMount } from "svelte";
  import { albums, SORT_LABELS } from "../albums.svelte";
  import { app } from "../app.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import AlbumRow from "../components/AlbumRow.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";
  import Icon from "../components/Icon.svelte";
  import { ALBUM_SORTS, type AlbumSort } from "../lms";

  onMount(() => void albums.loadRecent());

  // A rescan (new albums) changes the album count: start the list again.
  let seenAlbums = -1;
  $effect(() => {
    const n = app.server?.albums ?? -1;
    if (seenAlbums >= 0 && n >= 0 && n !== seenAlbums) {
      albums.list.reset();
      albums.recent = null;
      void albums.loadRecent();
    }
    seenAlbums = n;
  });
</script>

{#if albums.recent?.length}
  <section aria-labelledby="h-recent" class="recent">
    <h2 id="h-recent">Recently added</h2>
    <div class="row">
      {#each albums.recent as a (a.id)}
        <div class="slot"><AlbumCard album={a} size="lg" /></div>
      {/each}
    </div>
  </section>
{/if}

<section aria-labelledby="h-all" class="all">
  <div class="toolbar">
    <h2 id="h-all">All albums</h2>
    {#if albums.list.count >= 0}<span class="count">{albums.list.count.toLocaleString()} albums</span>{/if}
    <div class="spacer"></div>
    <label class="sort">
      <span class="sr-only">Sort albums by</span>
      <select value={albums.sort} onchange={(e) => albums.setSort(e.currentTarget.value as AlbumSort)}>
        {#each ALBUM_SORTS as s (s)}<option value={s}>Sort: {SORT_LABELS[s]}</option>{/each}
      </select>
      <Icon name="chevron" size={16} />
    </label>
    <div class="views" role="group" aria-label="View">
      <button aria-pressed={albums.view === "grid"} aria-label="Grid view" title="Grid" onclick={() => albums.setView("grid")}>
        <Icon name="apps" size={16} />
      </button>
      <button aria-pressed={albums.view === "list"} aria-label="List view" title="List" onclick={() => albums.setView("list")}>
        <Icon name="list" size={16} />
      </button>
    </div>
  </div>

  {#if albums.list.error}
    <p class="error" role="alert">
      Couldn't load albums: {albums.list.error}
      <button class="retry" onclick={() => albums.list.reset()}>Try again</button>
    </p>
  {:else if albums.list.count === 0}
    <p class="empty">Your library has no albums yet. Once your music server has scanned your music, it shows up here.</p>
  {/if}

  <VirtualGrid source={albums.list} list={albums.view === "list"} label="Albums">
    {#snippet item(a)}
      {#if albums.view === "list"}<AlbumRow album={a} />{:else}<AlbumCard album={a} />{/if}
    {/snippet}
  </VirtualGrid>
</section>

<style>
  h2 {
    margin: 0;
    font-size: 1.875rem;
    line-height: 1.2;
  }
  .recent {
    margin-top: 2rem;
  }
  .row {
    display: flex;
    gap: 1.5rem;
    margin: 1.125rem -2.5rem 0 0;
    padding: 0.25rem 2.5rem 0.5rem 0;
    overflow-x: auto;
    scrollbar-width: thin;
    scroll-snap-type: x proximity;
  }
  .slot {
    flex: none;
    width: 13.5rem;
    --cover-size: 13.5rem;
    scroll-snap-align: start;
  }
  .all {
    margin-top: 2.5rem;
  }
  .toolbar {
    display: flex;
    align-items: center;
    gap: 0.75rem 1rem;
    flex-wrap: wrap;
    margin-bottom: 1.125rem;
  }
  .count {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .spacer {
    flex: 1;
  }
  .sort {
    position: relative;
    display: inline-flex;
    align-items: center;
    color: var(--text-2);
  }
  .sort select {
    appearance: none;
    height: 2.5rem;
    padding: 0 2.25rem 0 1rem;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: none;
    color: inherit;
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }
  .sort select:hover {
    background: var(--hover);
  }
  .sort select option {
    background: var(--surface);
    color: var(--text);
  }
  .sort :global(svg) {
    position: absolute;
    right: 0.875rem;
    pointer-events: none;
  }
  .views {
    display: flex;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    overflow: hidden;
  }
  .views button {
    width: 2.75rem;
    height: 2.5rem;
    display: grid;
    place-items: center;
    border: none;
    background: none;
    color: var(--text-muted);
  }
  .views button:hover {
    background: var(--hover);
  }
  .views button[aria-pressed="true"] {
    background: var(--selected);
    color: var(--accent-text);
  }
  .error {
    color: var(--danger);
  }
  .retry {
    margin-left: 0.5rem;
    padding: 0.25rem 0.75rem;
    border: 1px solid currentColor;
    border-radius: 999px;
    background: none;
    color: inherit;
  }
  .empty {
    color: var(--text-muted);
  }

  @media (max-width: 720px) {
    h2 {
      font-size: 1.375rem;
    }
    .recent {
      margin-top: 1.5rem;
    }
    .row {
      gap: 0.875rem;
      margin-right: -1.125rem;
      padding-right: 1.125rem;
    }
    .slot {
      width: 9.5rem;
      --cover-size: 9.5rem;
    }
    .all {
      margin-top: 1.75rem;
    }
  }
</style>
