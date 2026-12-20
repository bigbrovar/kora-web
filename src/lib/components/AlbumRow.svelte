<!-- An album in the list view: small cover, album, artist and year, play. -->
<script lang="ts">
  import { app } from "../app.svelte";
  import type { Item } from "../lms";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  let { album }: { album: Item } = $props();
</script>

<div class="row">
  <a href="#/album/{album.id}" class="link">
    <span class="art"><Cover src={album.art.replace("cover_300x300", "cover_100x100")} /></span>
    <span class="title" title={album.title}>{album.title}</span>
    <span class="artist" title={album.subtitle}>{album.subtitle}</span>
    <span class="year">{album.extra.year || ""}</span>
  </a>
  <!-- Out of the Tab order: one stop per album (Enter opens it, and Play is
       the first button there). Mouse, touch, screen readers and the P key still reach it. -->
  <button class="play" tabindex="-1" data-play aria-label="Play {album.title}" title="Play" onclick={() => app.play(album)}>
    <Icon name="play" size={18} />
  </button>
</div>

<style>
  /* No lines between rows: a rounded cover, the album in bold and a
     quieter line under it (beside it, with room). */
  .row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 100%;
    border-radius: 10px;
  }
  .link {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: grid;
    grid-template-columns: 3.25rem minmax(0, 1fr);
    grid-template-rows: auto auto;
    align-content: center;
    column-gap: 0.875rem;
    color: var(--text);
    text-decoration: none;
    border-radius: 10px;
  }
  .art {
    grid-row: span 2;
  }
  .art :global(.cover) {
    border-radius: 8px;
  }
  .title,
  .artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    align-self: end;
    font-weight: 600;
  }
  .artist {
    align-self: start;
  }
  .artist,
  .year {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .year {
    display: none;
    font-variant-numeric: tabular-nums;
  }
  /* One main action per row: opening it. Play shows on hover with a
     mouse; on touch it is in the page the row opens (and the P key). */
  .play {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    margin-right: 0.25rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text);
    opacity: 0;
  }
  .play:hover {
    background: var(--accent);
    color: var(--on-accent);
  }
  .row:hover .play,
  .play:focus-visible {
    opacity: 1;
  }
  @media (hover: hover) {
    .row:hover {
      background: var(--hover);
    }
    .link {
      padding: 0 0.5rem;
    }
  }
  @media (hover: none) {
    .play {
      display: none;
    }
  }
  /* Room for the artist and year in columns of their own. */
  @media (min-width: 720px) {
    .link {
      grid-template-columns: 3.25rem minmax(0, 2fr) minmax(0, 1.5fr) 3.5rem;
      grid-template-rows: auto;
    }
    .art {
      grid-row: auto;
    }
    .title,
    .artist {
      align-self: center;
    }
    .year {
      display: block;
    }
  }
</style>
