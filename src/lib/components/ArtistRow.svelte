<!--
  An artist in a list (the phone shows lists, not grids): a small round
  portrait, or the cover of one of their albums, or their initial on the
  same colour as the grid's card; and the name. Opens the artist.
-->
<script lang="ts">
  import { artistCover } from "../artistArt";
  import type { Item } from "../lms";
  import { initialOf, tintFor } from "./ArtistCard.svelte";
  import Icon from "./Icon.svelte";

  let { artist }: { artist: Item } = $props();
  let failed = $state(false);
  let cover = $state("");
  $effect(() => {
    const id = artist.id;
    cover = "";
    if (!artist.art) void artistCover(id).then((u) => id === artist.id && (cover = u));
  });
  // A small picture is enough for a row.
  const src = $derived(artist.art || cover.replace("cover_300x300", "cover_100x100"));
</script>

<a href="#/artist/{artist.id}" class="row">
  <span class="face" style="--tint: {tintFor(artist.title)}">
    {#if src && !failed}
      <img {src} alt="" decoding="async" onerror={() => (failed = true)} />
    {:else}
      <span aria-hidden="true">{initialOf(artist.title)}</span>
    {/if}
  </span>
  <span class="name" title={artist.title}>{artist.title}</span>
  <Icon name="forward" size={14} />
</a>

<style>
  .row {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 0.875rem;
    color: var(--text);
    text-decoration: none;
  }
  .face {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: 50%;
    background: var(--tint);
    color: #ffffff;
    font-weight: 600;
  }
  .face img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }
  .row > :global(svg) {
    flex: none;
    color: var(--text-muted);
  }
</style>
