<!--
  The play queue: click a song to jump to it, drag the grip to reorder
  (mouse or touch), or focus the grip and use the arrow keys. Remove one
  song, or clear the lot (asks once more first). Songs already played are
  dimmed. Only the rows near view are drawn, so long queues stay smooth.
  Underneath, what happens when the queue ends (Don't Stop The Music).
-->
<script lang="ts">
  import { tick } from "svelte";
  import { app, clock } from "../app.svelte";
  import { queue } from "../queue.svelte";
  import DstmChooser from "./DstmChooser.svelte";
  import Icon from "./Icon.svelte";

  let { variant = "panel" }: { variant?: "panel" | "page" | "nowplaying" } = $props();

  const ROW = 56;
  let list: HTMLDivElement;
  let scrollTop = $state(0);
  let viewHeight = $state(600);

  $effect(() => {
    void app.status.stamp;
    void app.status.count;
    void app.playerId;
    queue.sync();
  });

  const current = $derived(app.status.index);
  const total = $derived(queue.items.reduce((n, t) => n + Number(t.extra.duration || 0), 0));
  const remaining = $derived(queue.items.length - Math.min(current + 1, queue.items.length));

  // ---------------------------------------------------- drawing only what shows
  const first = $derived(Math.max(0, Math.floor(scrollTop / ROW) - 6));
  const last = $derived(Math.min(queue.items.length - 1, Math.ceil((scrollTop + viewHeight) / ROW) + 6));
  const rows = $derived.by(() => {
    const out = [];
    for (let i = first; i <= last; i++) if (queue.items[i]) out.push({ i, t: queue.items[i] });
    // Keep the row being dragged even if it moves out of the drawn range.
    if (drag && (drag.from < first || drag.from > last) && queue.items[drag.from]) out.push({ i: drag.from, t: queue.items[drag.from] });
    return out;
  });

  // Show the playing song near the top when the queue first appears.
  let scrolledFor = "";
  $effect(() => {
    const key = `${app.playerId}|${queue.loaded}`;
    if (!queue.loaded || key === scrolledFor || !list) return;
    scrolledFor = key;
    list.scrollTop = Math.max(0, (current - 1) * ROW);
  });

  // ---------------------------------------------------------------- dragging
  let drag = $state<{ from: number; dy: number; pointer: number } | null>(null);
  let startY = 0;
  let startScroll = 0;
  let autoScroll: ReturnType<typeof setInterval> | null = null;
  let lastY = 0;

  const target = $derived(drag ? Math.max(0, Math.min(queue.items.length - 1, drag.from + Math.round(drag.dy / ROW))) : -1);

  function shift(i: number): number {
    if (!drag || i === drag.from) return 0;
    if (drag.from < target && i > drag.from && i <= target) return -ROW;
    if (drag.from > target && i < drag.from && i >= target) return ROW;
    return 0;
  }

  function down(e: PointerEvent, i: number) {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag = { from: i, dy: 0, pointer: e.pointerId };
    startY = lastY = e.clientY;
    startScroll = list.scrollTop;
    // Scroll the list when dragging near its top or bottom edge.
    autoScroll = setInterval(() => {
      if (!drag) return;
      const r = list.getBoundingClientRect();
      const edge = 48;
      const step = lastY < r.top + edge ? -12 : lastY > r.bottom - edge ? 12 : 0;
      if (step) {
        list.scrollTop += step;
        drag = { ...drag, dy: lastY - startY + list.scrollTop - startScroll };
      }
    }, 16);
  }

  function moveTo(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointer) return;
    lastY = e.clientY;
    drag = { ...drag, dy: e.clientY - startY + list.scrollTop - startScroll };
  }

  function up(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.pointer) return;
    const from = drag.from;
    const to = target;
    drag = null;
    if (autoScroll) clearInterval(autoScroll);
    if (from !== to) void queue.move(from, to);
  }

  // Keyboard: arrow keys on the grip move the song one place.
  async function keyMove(e: KeyboardEvent, i: number) {
    const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : -1;
    if (to < 0 || to >= queue.items.length) return;
    e.preventDefault();
    const title = queue.items[i].title;
    keepFocus = to;
    void queue.move(i, to);
    announce = `${title} moved to position ${to + 1} of ${queue.items.length}`;
  }

  // Rows are keyed by queue position, so a reload (ours or a live update)
  // rebuilds them. Until focus moves elsewhere, keep it on the moved song.
  let keepFocus: number | null = $state(null);
  $effect(() => {
    void queue.items;
    const pos = keepFocus;
    if (pos === null) return;
    void tick().then(() => {
      const active = document.activeElement;
      if (active && active !== document.body && !list?.contains(active)) return;
      list?.querySelector<HTMLElement>(`[data-pos="${pos}"] .grip`)?.focus();
    });
  });
  function onFocusIn(e: FocusEvent) {
    const t = e.target as HTMLElement;
    if (keepFocus !== null && !(t.matches(".grip") && t.closest(`[data-pos="${keepFocus}"]`))) keepFocus = null;
  }
  function onFocusOut(e: FocusEvent) {
    // Focus leaving for another control (not just a rebuilt row) ends it.
    if (e.relatedTarget && !list?.contains(e.relatedTarget as Node)) keepFocus = null;
  }

  let announce = $state("");

  // ------------------------------------------------------------ clearing
  let confirmClear = $state(false);
  let confirmTimer: ReturnType<typeof setTimeout> | null = null;
  function clearClick() {
    if (!confirmClear) {
      confirmClear = true;
      confirmTimer = setTimeout(() => (confirmClear = false), 3500);
      return;
    }
    if (confirmTimer) clearTimeout(confirmTimer);
    confirmClear = false;
    void queue.clear();
  }

  function measure() {
    if (!list) return;
    scrollTop = list.scrollTop;
    viewHeight = list.clientHeight;
  }
  $effect(() => {
    if (!list) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  });
</script>

<section class="queue {variant}" aria-labelledby="h-queue-{variant}">
  <header>
    <div class="titles">
      <h2 id="h-queue-{variant}" class:sr-only={variant === "page"}>{variant === "nowplaying" ? "Up next" : "Queue"}</h2>
      {#if queue.items.length}
        <p class="sub">
          {queue.items.length}
          {queue.items.length === 1 ? "song" : "songs"}{remaining && current >= 0 ? `, ${remaining} to come` : ""} · {Math.round(total / 60)} min
        </p>
      {/if}
    </div>
    {#if queue.items.length}
      <button class="clear" class:confirm={confirmClear} onclick={clearClick}>
        {confirmClear ? "Clear all?" : "Clear"}
      </button>
    {/if}
  </header>

  <div class="sr-only" aria-live="polite">{announce}</div>

  <div class="list" bind:this={list} onscroll={measure} onfocusin={onFocusIn} onfocusout={onFocusOut}>
    {#if queue.error && !queue.items.length}
      <p class="empty">Couldn't load the queue: {queue.error}</p>
    {:else if queue.loaded && !queue.items.length}
      <p class="empty">The queue is empty. Play an album, or use Play next or Add to queue on any song.</p>
    {/if}
    <ol style="height: {queue.items.length * ROW}px" aria-label="Queue">
      {#each rows as { i, t } (t.extra.index)}
        {@const playing = i === current}
        <li
          data-key={t.extra.index}
          data-pos={i}
          class:playing
          class:played={i < current}
          class:dragging={drag?.from === i}
          style="transform: translateY({i * ROW + (drag?.from === i ? drag.dy : shift(i))}px)"
          aria-posinset={i + 1}
          aria-setsize={queue.items.length}
        >
          <button
            class="grip"
            aria-label="Move {t.title}. Use the arrow keys, or drag."
            title="Drag to reorder"
            onpointerdown={(e) => down(e, i)}
            onpointermove={moveTo}
            onpointerup={up}
            onpointercancel={up}
            onkeydown={(e) => keyMove(e, i)}
          >
            <Icon name="grip" size={16} />
          </button>
          <button class="song" aria-current={playing ? "true" : undefined} title="Play {t.title}" onclick={() => queue.jump(i)}>
            <span class="thumb">
              {#if t.art}<img src={t.art} alt="" loading="lazy" />{/if}
              {#if playing}<span class="eq" class:paused={app.status.mode !== "play"} aria-label="Now playing"><i></i><i></i><i></i></span>{/if}
            </span>
            <span class="names">
              <span class="title">{t.title}</span>
              <span class="artist">{t.extra.artist}</span>
            </span>
            <span class="time">{clock(Number(t.extra.duration))}</span>
          </button>
          <button class="remove" aria-label="Remove {t.title} from the queue" title="Remove" onclick={() => queue.remove(i)}>
            <Icon name="close" size={16} />
          </button>
        </li>
      {/each}
    </ol>
  </div>

  <DstmChooser />
</section>

<style>
  .queue {
    display: flex;
    flex-direction: column;
    min-height: 0;
    height: 100%;
  }
  header {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 1.25rem 1.25rem 0.75rem;
  }
  .titles {
    flex: 1;
    min-width: 0;
  }
  h2 {
    margin: 0;
    font-size: 1.375rem;
  }
  .sub {
    margin: 0.125rem 0 0;
    color: var(--text-muted);
    font-size: var(--text-xs);
  }
  .clear {
    flex: none;
    height: 2rem;
    padding: 0 0.875rem;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: none;
    color: var(--text-2);
    font-size: var(--text-xs);
  }
  .clear:hover {
    background: var(--hover);
  }
  .clear.confirm {
    border-color: var(--danger);
    color: var(--danger);
  }
  .list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 0.5rem 1rem;
    overscroll-behavior: contain;
    /* No scrollbar: it scrolls by wheel, touchpad or finger (with momentum
       where the device gives it), and keyboard. */
    scrollbar-width: none;
  }
  .list::-webkit-scrollbar {
    display: none;
  }
  .empty {
    margin: 0.5rem 0.75rem;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  ol {
    position: relative;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 56px;
    display: flex;
    align-items: center;
    border-radius: 8px;
    transition: transform 0.15s ease;
  }
  li:hover {
    background: var(--hover);
  }
  li.playing {
    background: var(--selected);
  }
  /* Dimmed by colour, not opacity: half-transparent muted text fell
     below 4.5:1 contrast. The muted colour passes in both themes. */
  li.played .title {
    color: var(--text-muted);
    font-weight: 400;
  }
  li.dragging {
    z-index: 2;
    transition: none;
    background: var(--surface);
    box-shadow: var(--shadow);
  }
  .grip {
    flex: none;
    width: 2rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 6px;
    background: none;
    color: var(--text-muted);
    cursor: grab;
    touch-action: none;
  }
  .grip:hover {
    color: var(--text);
  }
  li.dragging .grip {
    cursor: grabbing;
  }
  .song {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0 0.25rem;
    border: none;
    border-radius: 8px;
    background: none;
    text-align: left;
  }
  .thumb {
    position: relative;
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 4px;
    overflow: hidden;
    background: var(--raised);
    display: grid;
    place-items: center;
  }
  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .thumb .eq {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 2px;
    padding-bottom: 12px;
    background: rgba(0, 0, 0, 0.45);
  }
  .eq i {
    width: 3px;
    height: 14px;
    background: var(--accent);
    animation: eq 0.9s ease-in-out infinite;
  }
  .eq i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .eq i:nth-child(3) {
    animation-delay: -0.6s;
  }
  .eq.paused i {
    animation: none;
    height: 8px;
  }
  @keyframes eq {
    0%,
    100% {
      height: 5px;
    }
    50% {
      height: 14px;
    }
  }
  .names {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .title,
  .artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    font-size: var(--text-sm);
    font-weight: 500;
  }
  li.playing .title {
    color: var(--accent-text);
    font-weight: 600;
  }
  .artist {
    color: var(--text-muted);
    font-size: var(--text-xs);
  }
  .time {
    flex: none;
    color: var(--text-muted);
    font-size: var(--text-xs);
    font-variant-numeric: tabular-nums;
  }
  .remove {
    flex: none;
    width: 2.25rem;
    height: 2.25rem;
    margin: 0 0.25rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    opacity: 0;
  }
  li:hover .remove,
  .remove:focus-visible {
    opacity: 1;
  }
  .remove:hover {
    background: var(--hover);
    color: var(--text);
  }
  @media (hover: none) {
    .remove {
      opacity: 1;
    }
  }

  /* Beside Now Playing: on the artwork-tinted background. */
  .nowplaying {
    border-radius: 14px;
    background: rgba(0, 0, 0, 0.22);
  }
  .nowplaying li.dragging {
    background: #2a2622;
  }
  .page header {
    padding: 0 0.25rem 0.75rem;
  }
  .page .list {
    padding: 0;
  }
</style>
