<!-- Every genre in the library; each opens its albums. -->
<script lang="ts">
  import { genreList } from "../albums.svelte";
  import { app } from "../app.svelte";
  import LinkRow from "../components/LinkRow.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";

  // A rescan can add or remove genres: start the list again.
  let seen = -1;
  $effect(() => {
    const n = app.server?.songs ?? -1;
    if (seen >= 0 && n >= 0 && n !== seen) genreList.reset();
    seen = n;
  });
</script>

<section class="list" aria-labelledby="h-genres">
  <div class="toolbar">
    <h2 id="h-genres" class="sr-only">All genres</h2>
    {#if genreList.count >= 0}<span class="count">{genreList.count.toLocaleString()} genres</span>{/if}
  </div>

  {#if genreList.error}
    <p class="error" role="alert">
      Couldn't load genres: {genreList.error}
      <button class="retry" onclick={() => genreList.reset()}>Try again</button>
    </p>
  {:else if genreList.count === 0}
    <p class="muted">No genres yet. They come from the genre tags in your music files.</p>
  {/if}

  <VirtualGrid source={genreList} list label="Genres">
    {#snippet item(g)}<LinkRow item={g} href="#/genre/{g.id}" icon="tag" />{/snippet}
  </VirtualGrid>
</section>

<style>
  .list {
    margin-top: 1.5rem;
    max-width: 48rem;
  }
  .toolbar {
    margin-bottom: 0.75rem;
  }
  .count,
  .muted {
    color: var(--text-muted);
    font-size: var(--text-sm);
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
