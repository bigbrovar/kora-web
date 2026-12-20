<!--
  The time bar as a waveform: bars in the shape of a song, bright up to the
  place playing and dim after it. The shape is make-believe (see
  waveform.ts). Underneath is a real range input, so dragging, tapping,
  the arrow keys and screen readers all work as on a plain slider. While
  the user drags it shows their place, not the live one.
-->
<script lang="ts">
  import { waveform } from "../waveform";

  let {
    value,
    max,
    seed,
    label,
    valueText,
    bars = 64,
    onchange,
  }: {
    value: number;
    max: number;
    /** What the shape is drawn from: the song's id or name. */
    seed: string;
    label: string;
    valueText?: string;
    bars?: number;
    onchange?: (v: number) => void;
  } = $props();

  let dragging = $state(false);
  let local = $state(0);
  const shown = $derived(dragging ? local : value);
  const played = $derived(max > 0 ? Math.min(1, Math.max(0, shown / max)) : 0);
  // A stream with no length (radio) has no shape: a flat, quiet line.
  const heights = $derived(max > 0 ? waveform(seed, bars) : Array.from({ length: bars }, () => 0.08));

  function handleInput(e: Event) {
    dragging = true;
    local = Number((e.currentTarget as HTMLInputElement).value);
  }

  function handleChange(e: Event) {
    local = Number((e.currentTarget as HTMLInputElement).value);
    onchange?.(local);
    dragging = false;
  }

  // Arrow keys move five seconds, and send once per press.
  function handleKey(e: KeyboardEvent) {
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!dir || max <= 0) return;
    e.preventDefault();
    onchange?.(Math.min(max, Math.max(0, Math.round(shown) + dir * 5)));
  }
</script>

<div class="wave" class:off={max <= 0}>
  <svg viewBox="0 0 {bars * 5} 40" preserveAspectRatio="none" aria-hidden="true">
    {#each heights as h, i (i)}
      <rect
        x={i * 5 + 1}
        y={20 - h * 19}
        width="3"
        height={h * 38}
        rx="1.5"
        class:played={(i + 0.5) / bars <= played}
      />
    {/each}
  </svg>
  <input
    type="range"
    min="0"
    max={Math.max(max, 0.001)}
    step="1"
    value={shown}
    aria-label={label}
    aria-valuetext={valueText}
    disabled={max <= 0}
    oninput={handleInput}
    onchange={handleChange}
    onkeydown={handleKey}
    onpointerup={() => (dragging = false)}
    onblur={() => (dragging = false)}
  />
</div>

<style>
  .wave {
    position: relative;
    flex: 1;
    min-width: 0;
    height: var(--wave-height, 3rem);
    border-radius: 6px;
  }
  /* Out of the flow, so its drawing size never widens the layout. */
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  rect {
    fill: currentColor;
    opacity: 0.32;
    transition: opacity 0.2s;
  }
  rect.played {
    opacity: 1;
  }
  .off rect {
    opacity: 0.2;
  }
  /* The real control: invisible, over the whole bar. */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
    touch-action: none;
  }
  input:disabled {
    cursor: default;
  }
  .wave:has(input:focus-visible) {
    box-shadow: 0 0 0 2px currentColor;
  }
</style>
