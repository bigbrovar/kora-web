<script lang="ts">
  import { onMount } from "svelte";
  import { albums, PAGED_SORTS, SORT_LABELS } from "../albums.svelte";
  import { app } from "../app.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import AlbumGrid from "../components/AlbumGrid.svelte";
  import Icon from "../components/Icon.svelte";
  import { phone } from "../phone.svelte";
  import type { AlbumSort } from "../lms";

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

{#if albums.recent?.length && !phone.on}
  <section aria-labelledby="h-recent" class="recent">
    <h2 id="h-recent">Recently added</h2>
    <div class="row">
      {#each albums.recent as a (a.id)}
        <div class="slot"><AlbumCard album={a} size="lg" /></div>
      {/each}
    </div>
  </section>
{/if}

<div class="all">
  <AlbumGrid
    source={albums.list}
    heading="All albums"
    showHeading={!phone.on}
    headingId="h-all"
    empty="Your library has no albums yet. Once your music server has scanned your music, it shows up here."
  >
    {#snippet tools()}
      <label class="sort">
        <span class="sr-only">Sort albums by</span>
        <select value={albums.sort} onchange={(e) => albums.setSort(e.currentTarget.value as AlbumSort)}>
          {#each PAGED_SORTS as s (s)}<option value={s}>Sort: {SORT_LABELS[s]}</option>{/each}
        </select>
        <Icon name="chevron" size={16} />
      </label>
    {/snippet}
  </AlbumGrid>
</div>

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
    border-radius: var(--radius);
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
