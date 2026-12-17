<!--
  A long list (albums, artists...) as a grid or a list, drawing only what's
  near the screen so thousands of items scroll smoothly. It scrolls with the
  page (the main area), so sections above it scroll away naturally.
-->
<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import type { Item } from "../lms";
  import type { Paged } from "../paged.svelte";
  import { gridLayout, position, visibleRange } from "../virtual";

  let {
    source,
    list = false,
    label,
    textHeight = 56,
    item,
  }: {
    source: Paged;
    list?: boolean;
    label: string;
    /** Height of the text under each grid tile. */
    textHeight?: number;
    item: Snippet<[Item]>;
  } = $props();

  let el: HTMLDivElement;
  let width = $state(0);
  let scrollTop = $state(0);
  let viewHeight = $state(800);

  const narrow = $derived(width < 520);
  const layout = $derived(
    gridLayout(width, Math.max(source.count, 0), {
      list,
      minColumn: narrow ? 140 : 168,
      gap: narrow ? 14 : 22,
      textHeight,
      listRow: 64,
    }),
  );
  // Draw a screenful (a list: one and a half) above and below what shows, so
  // covers are loaded before a fast swipe brings their rows into view. List
  // rows are short: three of them pass in a few frames.
  const overscan = $derived(Math.max(3, Math.ceil((viewHeight * (list ? 1.5 : 1)) / (layout.rowHeight + layout.gap))));
  const range = $derived(visibleRange(layout, source.count, scrollTop, viewHeight, overscan));
  const shown = $derived.by(() => {
    if (!range) return [];
    const out = [];
    for (let i = range.first; i <= range.last; i++) out.push({ i, it: source.items[i], ...position(layout, i) });
    return out;
  });

  // Ask for whatever is on screen; pages already loaded are kept.
  $effect(() => {
    if (source.count < 0) source.ensure(0, 0);
    else if (range) source.ensure(range.first, range.last);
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

<div class="grid" bind:this={el} style="height: {layout.height}px" role="list" aria-label={label} aria-busy={source.count < 0}>
  {#each shown as s (s.i)}
    <div
      class="cell"
      role="listitem"
      aria-setsize={source.count}
      aria-posinset={s.i + 1}
      style="transform: translate({s.x}px, {s.y}px); width: {layout.columnWidth}px; height: {layout.rowHeight}px; --cover-size: {layout.columnWidth}px; --cover-fade: {list ? "0s" : "0.2s"}"
    >
      {#if s.it}
        {@render item(s.it)}
      {:else}
        <div class="placeholder" class:list aria-hidden="true"></div>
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
