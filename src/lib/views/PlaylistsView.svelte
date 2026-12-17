<!-- Every saved playlist on the server; each opens its songs. -->
<script lang="ts">
  import { playlistList } from "../albums.svelte";
  import LinkRow from "../components/LinkRow.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";

  // Playlists change without a rescan (saved from another app): fetch them
  // again on every visit.
  playlistList.reset();
</script>

<section class="list" aria-labelledby="h-playlists">
  <div class="toolbar">
    <h2 id="h-playlists" class="sr-only">All playlists</h2>
    {#if playlistList.count >= 0}
      <span class="count">{playlistList.count.toLocaleString()} {playlistList.count === 1 ? "playlist" : "playlists"}</span>
    {/if}
  </div>

  {#if playlistList.error}
    <p class="error" role="alert">
      Couldn't load playlists: {playlistList.error}
      <button class="retry" onclick={() => playlistList.reset()}>Try again</button>
    </p>
  {:else if playlistList.count === 0}
    <p class="muted">
      No saved playlists yet. Playlists saved on your music server, or found in its playlist folder, show up here.
    </p>
  {/if}

  <VirtualGrid source={playlistList} list label="Playlists">
    {#snippet item(p)}<LinkRow item={p} href="#/playlist/{p.id}" icon="list" />{/snippet}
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
