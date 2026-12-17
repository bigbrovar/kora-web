<!--
  An artist in a grid: round portrait, or their initial on a warm colour
  picked from the name when LMS has no picture of them. Opens the artist.
-->
<script lang="ts" module>
  const TINTS = ["#7a2e2a", "#2d4a3e", "#1f3550", "#5c4033", "#3b2a4a", "#4e5d3a", "#8a5a1f", "#2b4a55"];

  export function tintFor(name: string): string {
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return TINTS[h % TINTS.length];
  }

  export function initialOf(name: string): string {
    const clean = name.replace(/^the\s+/i, "").trim();
    return (clean[0] ?? "?").toUpperCase();
  }
</script>

<script lang="ts">
  import type { Item } from "../lms";

  let { artist }: { artist: Item } = $props();
  let failed = $state(false);
  let loaded = $state(false);
</script>

<a href="#/artist/{artist.id}" class="card">
  <span class="face" style="--tint: {tintFor(artist.title)}" class:loaded>
    {#if artist.art && !failed}
      <img src={artist.art} alt="" loading="lazy" decoding="async" onload={() => (loaded = true)} onerror={() => (failed = true)} />
    {:else}
      <span class="initial" aria-hidden="true">{initialOf(artist.title)}</span>
    {/if}
  </span>
  <span class="name" title={artist.title}>{artist.title}</span>
</a>

<style>
  .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.625rem;
    min-width: 0;
    color: var(--text);
    text-decoration: none;
    border-radius: var(--radius);
  }
  .face {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
    background: var(--tint);
    display: grid;
    place-items: center;
    transition: transform 0.15s;
  }
  .card:hover .face {
    transform: translateY(-3px);
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 30%;
    opacity: 0;
    transition: opacity 0.2s;
  }
  .loaded img {
    opacity: 1;
  }
  .initial {
    font-size: calc(var(--cover-size, 10rem) * 0.38);
    line-height: 1;
    color: rgba(255, 255, 255, 0.85);
  }
  .name {
    max-width: 100%;
    font-weight: 500;
    font-size: var(--text-sm);
    line-height: 1.25rem;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
