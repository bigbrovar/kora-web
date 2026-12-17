<script lang="ts">
  import { artistList } from "../albums.svelte";
  import { app } from "../app.svelte";
  import ArtistCard from "../components/ArtistCard.svelte";
  import ArtistRow from "../components/ArtistRow.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";
  import { phone } from "../phone.svelte";

  // A rescan changes the artist count: start the list again.
  let seen = -1;
  $effect(() => {
    const n = app.server?.artists ?? -1;
    if (seen >= 0 && n >= 0 && n !== seen) artistList.reset();
    seen = n;
  });
</script>

<section aria-labelledby="h-artists" class="artists">
  <div class="toolbar">
    <h2 id="h-artists" class="sr-only">All artists</h2>
    {#if artistList.count >= 0}<span class="count">{artistList.count.toLocaleString()} artists</span>{/if}
  </div>

  {#if artistList.error}
    <p class="error" role="alert">
      Couldn't load artists: {artistList.error}
      <button class="retry" onclick={() => artistList.reset()}>Try again</button>
    </p>
  {:else if artistList.count === 0}
    <p class="empty">Your library has no artists yet. Once your music server has scanned your music, they show up here.</p>
  {/if}

  <VirtualGrid source={artistList} list={phone.on} label="Artists" textHeight={34}>
    {#snippet item(a)}{#if phone.on}<ArtistRow artist={a} />{:else}<ArtistCard artist={a} />{/if}{/snippet}
  </VirtualGrid>
</section>

<style>
  .artists {
    margin-top: 1.5rem;
  }
  .toolbar {
    margin-bottom: 1.25rem;
  }
  .count {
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
  .empty {
    color: var(--text-muted);
  }
</style>
