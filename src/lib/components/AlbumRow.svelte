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
  .row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 100%;
    border-bottom: 1px solid var(--border);
  }
  .row:hover {
    background: var(--hover);
  }
  .link {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: grid;
    grid-template-columns: 2.75rem minmax(0, 2fr) minmax(0, 1.5fr) 3.5rem;
    align-items: center;
    gap: 1rem;
    padding: 0 0.5rem;
    color: var(--text);
    text-decoration: none;
    border-radius: 8px;
  }
  .art :global(.cover) {
    border-radius: 4px;
  }
  .title,
  .artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    font-weight: 500;
  }
  .artist,
  .year {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .year {
    font-variant-numeric: tabular-nums;
  }
  .play {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    margin-right: 0.25rem;
    display: grid;
    place-items: center;
    border: 1px solid var(--border-strong);
    border-radius: 50%;
    background: none;
    color: var(--text);
  }
  .play:hover {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
  }

  /* One main action per row: opening it. Play shows on hover with a
     mouse; on touch it is in the page the row opens (and the P key). */
  .play {
    border: none;
    opacity: 0;
  }
  .row:hover .play,
  .play:focus-visible {
    opacity: 1;
  }
  @media (hover: none) {
    .play {
      display: none;
    }
  }
  @media (max-width: 720px) {
    .row {
      border-radius: 0;
      border-bottom: 1px solid var(--calm-line);
    }
    .row:hover {
      background: none;
    }
    .art :global(.cover) {
      border-radius: 0;
    }
    .link {
      padding: 0;
      grid-template-columns: 2.75rem minmax(0, 1fr);
      grid-template-rows: auto auto;
      column-gap: 0.75rem;
      row-gap: 0;
    }
    .art {
      grid-row: span 2;
    }
    .year {
      display: none;
    }
  }
</style>
