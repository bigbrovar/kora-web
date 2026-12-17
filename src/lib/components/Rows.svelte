<!--
  A short list of albums or artists as rows: what a phone shows in place
  of a grid of covers (artist pages, search, random albums).
-->
<script lang="ts">
  import type { Item } from "../lms";
  import AlbumRow from "./AlbumRow.svelte";
  import ArtistRow from "./ArtistRow.svelte";

  let { items, kind = "album", label }: { items: Item[]; kind?: "album" | "artist"; label?: string } = $props();
</script>

<ul class="rows" aria-label={label}>
  {#each items as it (it.id)}
    <li>{#if kind === "artist"}<ArtistRow artist={it} />{:else}<AlbumRow album={it} />{/if}</li>
  {/each}
</ul>

<style>
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    height: 64px;
  }
</style>
