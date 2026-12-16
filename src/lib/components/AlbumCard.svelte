<!--
  An album in a grid: the cover and titles open the album page; a play
  button appears over the cover on hover (and is always there for touch and
  keyboard), and plays the album at once.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import type { Item } from "../lms";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  let { album, size = "md" }: { album: Item; size?: "md" | "lg" } = $props();
  const sub = $derived(size === "lg" && album.extra.year ? `${album.subtitle} · ${album.extra.year}` : album.subtitle);
</script>

<div class="card {size}">
  <a href="#/album/{album.id}" class="link">
    <span class="art"><Cover src={album.art} /></span>
    <span class="title" title={album.title}>{album.title}</span>
    <span class="sub" title={sub}>{sub}</span>
  </a>
  <!-- Out of the Tab order: one stop per album (Enter opens it, and Play is
       the first button there). Mouse, touch, screen readers and the P key still reach it. -->
  <button class="play" tabindex="-1" data-play aria-label="Play {album.title}" title="Play" onclick={() => app.play(album)}>
    <Icon name="play" size={20} />
  </button>
</div>

<style>
  .card {
    position: relative;
    min-width: 0;
  }
  .link {
    display: block;
    color: var(--text);
    text-decoration: none;
    border-radius: 10px;
  }
  .art {
    display: block;
    transition: transform 0.15s;
  }
  .link:hover .art {
    transform: translateY(-3px);
  }
  .title,
  .sub {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    margin-top: 0.625rem;
    font-weight: 500;
    font-size: var(--text-sm);
    line-height: 1.25rem;
  }
  .sub {
    color: var(--text-muted);
    font-size: var(--text-xs);
    line-height: 1.1875rem;
  }
  .lg .title {
    font-weight: 600;
    font-size: 1rem;
    margin-top: 0.75rem;
    line-height: 1.375rem;
  }
  .lg .sub {
    font-size: var(--text-sm);
    line-height: 1.25rem;
  }
  .play {
    position: absolute;
    right: 0.625rem;
    /* Sits on the cover's bottom-right corner; the cover is square. */
    top: calc(var(--cover-size, 100%) - 3.375rem);
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: var(--accent);
    color: var(--on-accent);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
    opacity: 0;
    transform: translateY(4px);
    transition:
      opacity 0.15s,
      transform 0.15s;
  }
  .card:hover .play,
  .play:focus-visible {
    opacity: 1;
    transform: none;
  }
  .play:hover {
    transform: scale(1.06);
  }
  /* Touch screens have no hover: keep the button there. */
  @media (hover: none) {
    .play {
      opacity: 1;
      transform: none;
    }
  }
</style>
