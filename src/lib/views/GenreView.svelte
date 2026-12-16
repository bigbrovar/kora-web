<!-- One genre: its name, Play and Shuffle for all its songs, and its albums. -->
<script lang="ts">
  import { app } from "../app.svelte";
  import AlbumGrid from "../components/AlbumGrid.svelte";
  import CollectionHeader from "../components/CollectionHeader.svelte";
  import type { Item } from "../lms";
  import { Paged } from "../paged.svelte";

  let { id }: { id: string } = $props();

  let genre = $state<Item | null>(null);
  let loading = $state(true);
  let error = $state("");

  // The page is rebuilt for each genre (App keys it by id), so id is fixed.
  // svelte-ignore state_referenced_locally
  const genreId = id;
  const albums = new Paged((start, count) => app.lms.library.albums(start, count, { genreId, sort: "artistalbum" }));

  app.lms.library
    .genre(genreId)
    .then((g) => (genre = g))
    .catch((e: Error) => (error = e.message))
    .finally(() => (loading = false));

  const arts = $derived(albums.items.slice(0, 12).map((a) => a?.art ?? ""));
  const meta = $derived(["Genre", albums.count > 0 ? `${albums.count.toLocaleString()} ${albums.count === 1 ? "album" : "albums"}` : ""].filter(Boolean).join(" · "));
</script>

{#if error}
  <p class="error" role="alert">Couldn't load this genre: {error}</p>
{:else if !loading && !genre}
  <p class="muted">This genre isn't on your music server any more. It may have gone in a rescan.</p>
{:else}
  <CollectionHeader item={genre} {meta} {arts} icon="tag" label="genre" />
  {#if genre}
    <div class="albums">
      <AlbumGrid source={albums} heading="Albums" headingId="h-genre-albums" empty="No albums in this genre." />
    </div>
  {/if}
{/if}

<style>
  .albums {
    position: relative;
    z-index: 1;
    margin-top: 2.5rem;
  }
  .muted {
    color: var(--text-muted);
  }
  .error {
    color: var(--danger);
  }
</style>
