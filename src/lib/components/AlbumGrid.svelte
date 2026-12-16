<!--
  Every album, as a grid or a list, drawing only what's near the screen so
  a library of thousands of albums scrolls smoothly. It scrolls with the
  page (the main area), so sections above it scroll away naturally.
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { albums } from "../albums.svelte";
  import { gridLayout, position, visibleRange } from "../virtual";
  import AlbumCard from "./AlbumCard.svelte";
  import AlbumRow from "./AlbumRow.svelte";

  let el: HTMLDivElement;
  let width = $state(0);
  let scrollTop = $state(0);
  let viewHeight = $state(800);

  const narrow = $derived(width < 520);
  const layout = $derived(
    gridLayout(width, Math.max(albums.count, 0), {
      list: albums.view === "list",
      minColumn: narrow ? 140 : 168,
      gap: narrow ? 14 : 22,
      textHeight: 56,
      listRow: 64,
    }),
  );
  const range = $derived(visibleRange(layout, albums.count, scrollTop, viewHeight));
  const shown = $derived.by(() => {
    if (!range) return [];
    const out = [];
    for (let i = range.first; i <= range.last; i++) out.push({ i, album: albums.items[i], ...position(layout, i) });
    return out;
  });

  // Ask for whatever is on screen; the browser keeps pages already loaded.
  $effect(() => {
    if (albums.count < 0) albums.ensure(0, 0);
    else if (range) albums.ensure(range.first, range.last);
  });

  onMount(() => {
    const scroller = el.closest("main") as HTMLElement;
    const measure = () => {
      // Scroll position relative to the top of this grid, not the page.
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scrollTop = Math.max(0, -top);
      viewHeight = scroller.clientHeight;
      width = el.clientWidth;
    };
    measure();
    scroller.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  });
</script>

<div
  class="grid"
  bind:this={el}
  style="height: {layout.height}px"
  role="list"
  aria-label="Albums"
  aria-busy={albums.count < 0}
>
  {#each shown as s (s.i)}
    <div
      class="cell"
      role="listitem"
      aria-setsize={albums.count}
      aria-posinset={s.i + 1}
      style="transform: translate({s.x}px, {s.y}px); width: {layout.columnWidth}px; height: {layout.rowHeight}px; --cover-size: {layout.columnWidth}px"
    >
      {#if s.album}
        {#if albums.view === "list"}
          <AlbumRow album={s.album} />
        {:else}
          <AlbumCard album={s.album} />
        {/if}
      {:else}
        <div class="placeholder" class:list={albums.view === "list"} aria-hidden="true"></div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .grid {
    position: relative;
    width: 100%;
  }
  .cell {
    position: absolute;
    left: 0;
    top: 0;
  }
  .placeholder {
    width: 100%;
    aspect-ratio: 1;
    border-radius: 8px;
    background: var(--raised);
  }
  .placeholder.list {
    aspect-ratio: auto;
    height: 52px;
    margin-top: 6px;
  }
</style>
