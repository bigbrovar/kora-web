<!--
  A long list of albums from the server: a heading and count, the grid or
  list switch (shared by every album list, and remembered), anything extra
  the page adds to the toolbar (tools), and the virtualized grid.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { albums } from "../albums.svelte";
  import type { Paged } from "../paged.svelte";
  import AlbumCard from "./AlbumCard.svelte";
  import AlbumRow from "./AlbumRow.svelte";
  import Icon from "./Icon.svelte";
  import VirtualGrid from "./VirtualGrid.svelte";
  import { phone } from "../phone.svelte";

  let {
    source,
    heading,
    headingId,
    showHeading = true,
    empty,
    tools,
  }: {
    source: Paged;
    heading: string;
    headingId: string;
    /** false keeps the heading for screen readers only. */
    showHeading?: boolean;
    /** What to say when there are no albums. */
    empty: string;
    tools?: Snippet;
  } = $props();

  // A phone always shows a list: covers in a grid are too small there.
  const asList = $derived(phone.on || albums.view === "list");
</script>

<section aria-labelledby={headingId}>
  <div class="toolbar">
    <h2 id={headingId} class:sr-only={!showHeading}>{heading}</h2>
    {#if source.count >= 0}
      <span class="count">{source.count.toLocaleString()} {source.count === 1 ? "album" : "albums"}</span>
    {/if}
    <div class="spacer"></div>
    {@render tools?.()}
    {#if !phone.on}
    <div class="views" role="group" aria-label="View">
      <button aria-pressed={albums.view === "grid"} aria-label="Grid view" title="Grid" onclick={() => albums.setView("grid")}>
        <Icon name="apps" size={16} />
      </button>
      <button aria-pressed={albums.view === "list"} aria-label="List view" title="List" onclick={() => albums.setView("list")}>
        <Icon name="list" size={16} />
      </button>
    </div>
    {/if}
  </div>

  {#if source.error}
    <p class="error" role="alert">
      Couldn't load albums: {source.error}
      <button class="retry" onclick={() => source.reset()}>Try again</button>
    </p>
  {:else if source.count === 0}
    <p class="empty">{empty}</p>
  {/if}

  <VirtualGrid {source} list={asList} label={heading}>
    {#snippet item(a)}
      {#if asList}<AlbumRow album={a} />{:else}<AlbumCard album={a} />{/if}
    {/snippet}
  </VirtualGrid>
</section>

<style>
  h2 {
    margin: 0;
    font-size: 1.875rem;
    line-height: 1.2;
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
  .views {
    display: flex;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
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
    border-radius: var(--radius);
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
  }
</style>
