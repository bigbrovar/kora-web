<!-- One year: Play and Shuffle for all its songs, and its albums. -->
<script lang="ts">
  import { app } from "../app.svelte";
  import AlbumGrid from "../components/AlbumGrid.svelte";
  import CollectionHeader from "../components/CollectionHeader.svelte";
  import type { Item } from "../lms";
  import { Paged } from "../paged.svelte";

  let { id }: { id: string } = $props();

  // The page is rebuilt for each year (App keys it by id), so id is fixed.
  // svelte-ignore state_referenced_locally
  const year = id;
  const albums = new Paged((start, count) => app.lms.library.albums(start, count, { year, sort: "artistalbum" }));
  const item: Item = { kind: "year", id: year, title: year, subtitle: "", art: "", playable: true, browsable: true, extra: {} };

  const arts = $derived(albums.items.slice(0, 12).map((a) => a?.art ?? ""));
  const meta = $derived(["Year", albums.count > 0 ? `${albums.count.toLocaleString()} ${albums.count === 1 ? "album" : "albums"}` : ""].filter(Boolean).join(" · "));
</script>

{#if !/^\d{1,4}$/.test(year)}
  <p class="muted">That isn't a year.</p>
{:else}
  <CollectionHeader {item} {meta} {arts} icon="calendar" label="year" />
  <div class="albums">
    <AlbumGrid source={albums} heading="Albums" headingId="h-year-albums" empty="No albums from {year} in your library." />
  </div>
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
</style>
