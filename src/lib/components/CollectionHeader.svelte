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
{#if covers.length}
  <div class="backdrop" aria-hidden="true"><img src={covers[0]} alt="" /></div>
{/if}

<header class="head">
  <div class="cover" class:mosaic={tiles.length === 4} aria-hidden="true">
    {#each tiles as src (src)}<img {src} alt="" />{:else}<span class="none"><Icon name={icon} size={56} /></span>{/each}
  </div>
  <div class="info">
    <p class="meta">{meta}</p>
    <h1>{item.title}</h1>
    <div class="actions">
      <button class="primary" onclick={() => app.play(item)}><Icon name="play" size={18} />Play</button>
      <button class="secondary" onclick={() => app.shufflePlay(item)}><Icon name="shuffle" size={18} />Shuffle</button>
      <button class="secondary" onclick={() => app.play(item, "add")}>Add to queue</button>
    </div>
  </div>
</header>
{/if}

<style>
  .backdrop {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 30rem;
    overflow: hidden;
    pointer-events: none;
    z-index: 0;
  }
  .backdrop img {
    position: absolute;
    left: -10%;
    top: -40%;
    width: 120%;
    height: 160%;
    object-fit: cover;
    filter: blur(70px) saturate(1.15);
    opacity: 0.45;
  }
  .backdrop::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(to bottom, transparent 55%, var(--bg)),
      color-mix(in srgb, var(--bg) 35%, transparent);
  }
  .head {
    position: relative;
    z-index: 1;
    display: flex;
    gap: 2.5rem;
    align-items: flex-end;
    flex-wrap: wrap;
    margin-top: 1rem;
  }
  .cover {
    width: 14rem;
    aspect-ratio: 1;
    flex: none;
    display: grid;
    border-radius: 10px;
    overflow: hidden;
    background: var(--raised);
    box-shadow: 0 24px 50px rgba(0, 0, 0, 0.3);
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
  .none {
    display: grid;
    place-items: center;
    color: var(--accent-text);
  }
  .info {
    flex: 1;
    min-width: 16rem;
  }
  .line {
    display: block;
    width: min(24rem, 80%);
    height: 3.25rem;
    margin-top: 0.75rem;
    border-radius: 8px;
    background: var(--raised);
  }
  .line.short {
    width: 9rem;
    height: 1.25rem;
  }
  .meta {
    margin: 0;
    color: var(--text-2);
    font-size: var(--text-sm);
  }
  h1 {
    margin: 0.375rem 0 0;
    font-size: clamp(2.25rem, 4.2vw, 3.75rem);
    line-height: 1.05;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    gap: 0.75rem;
    margin-top: 1.375rem;
    flex-wrap: wrap;
  }
  .actions button {
    height: 3rem;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 1.25rem;
    border-radius: 999px;
    font-weight: 500;
  }
  .primary {
    padding: 0 1.625rem !important;
    border: none;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600 !important;
  }
  .primary:hover {
    filter: brightness(1.06);
  }
  .secondary {
    border: 1px solid color-mix(in srgb, var(--text) 32%, transparent);
    background: color-mix(in srgb, var(--bg) 25%, transparent);
  }
  .secondary:hover {
    background: var(--hover);
  }

  @media (max-width: 720px) {
    .head {
      gap: 1.25rem;
      margin-top: 0.5rem;
    }
    .cover {
      width: 9.5rem;
    }
    .info {
      min-width: 100%;
    }
    .actions {
      margin-top: 1rem;
    }
    .actions button {
      height: 2.75rem;
      padding: 0 1rem;
    }
  }
</style>
