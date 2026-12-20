<!--
  The top of a genre, year or playlist page, in the album page's style: a
  mosaic of covers from what's in it (an icon until they arrive), a blurred
  copy behind the page, a meta line, the name, and Play, Shuffle and Add to
  queue for the whole thing. With no item yet, a loading placeholder.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import type { Item } from "../lms";
  import Icon from "./Icon.svelte";

  let {
    item,
    meta = "",
    arts = [],
    icon,
    label,
  }: { item: Item | null; meta?: string; arts?: string[]; icon: string; label: string } = $props();

  // Four different covers make a mosaic; fewer than that, just the first.
  const covers = $derived([...new Set(arts.filter(Boolean))].slice(0, 4));
  const tiles = $derived(covers.length >= 4 ? covers : covers.slice(0, 1));
</script>

{#if !item}
  <div class="head" aria-busy="true" aria-label="Loading {label}">
    <div class="cover"></div>
    <div class="info"><span class="line short"></span><span class="line"></span></div>
  </div>
{:else}

<header class="head">
  <div class="cover" class:mosaic={tiles.length === 4} aria-hidden="true">
    {#each tiles as src (src)}<img {src} alt="" />{:else}<span class="none"><Icon name={icon} size={56} /></span>{/each}
  </div>
  <div class="info">
    <h1>{item.title}</h1>
    <p class="meta">{meta}</p>
    <div class="actions k-actions">
      <button class="k-btn primary" onclick={() => app.play(item)}><Icon name="play" size={18} />Play</button>
      <button class="k-btn icon" aria-label="Shuffle" title="Shuffle" onclick={() => app.shufflePlay(item)}>
        <Icon name="shuffle" size={20} />
      </button>
      <button class="k-btn icon" aria-label="Add to queue" title="Add to queue" onclick={() => app.play(item, "add")}>
        <Icon name="list" size={20} />
      </button>
    </div>
  </div>
</header>
{/if}

<style>
  /* The same shape as an album's page: a rounded cover beside the name
     and a quiet line, then the actions under both. */
  .head {
    display: grid;
    grid-template-columns: 7.5rem minmax(0, 1fr);
    gap: 0.25rem 1rem;
    align-items: end;
    margin-top: 0.5rem;
  }
  .cover {
    grid-row: 1 / span 2;
    width: 100%;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: 8px;
    background: var(--raised);
    color: var(--text-muted);
  }
  .cover.mosaic {
    grid-template-columns: 1fr 1fr;
  }
  .cover img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .info {
    display: contents;
  }
  h1 {
    grid-column: 2;
    align-self: end;
    margin: 0;
    font-size: var(--text-lg);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .meta {
    grid-column: 2;
    align-self: start;
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .actions {
    grid-column: 1 / -1;
    margin-top: 1rem;
  }
  .line {
    grid-column: 2;
    display: block;
    width: min(14rem, 60%);
    height: 1.25rem;
    border-radius: 4px;
    background: var(--raised);
  }
  .line.short {
    width: 6rem;
    height: 0.875rem;
  }
  @media (min-width: 64rem) {
    .head {
      grid-template-columns: 11rem minmax(0, 1fr);
      column-gap: 1.75rem;
    }
    .cover {
      grid-row: 1 / span 3;
    }
    h1 {
      font-size: var(--text-xl);
    }
    .actions {
      grid-column: 2;
      align-self: end;
    }
  }
</style>
