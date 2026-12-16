<!-- New music: every album, the most recently added first. -->
<script lang="ts">
  import { newList } from "../albums.svelte";
  import { app } from "../app.svelte";
  import AlbumGrid from "../components/AlbumGrid.svelte";

  // A rescan changes the album count: start the list again.
  let seen = -1;
  $effect(() => {
    const n = app.server?.albums ?? -1;
    if (seen >= 0 && n >= 0 && n !== seen) newList.reset();
    seen = n;
  });
</script>

<div class="page">
  <AlbumGrid
    source={newList}
    heading="Newest first"
    headingId="h-new"
    showHeading={false}
    empty="Your library has no albums yet. Once your music server has scanned your music, the newest show up here."
  />
</div>

<style>
  .page {
    margin-top: 1.5rem;
  }
</style>
