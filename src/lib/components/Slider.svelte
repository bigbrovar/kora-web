<!--
  A range slider for seek and volume. While the user drags, it shows their
  value, not the live one, so updates from the server don't fight the thumb.
  oninput fires while dragging; onchange once on release.
-->
<script lang="ts">
  let {
    value,
    max,
    label,
    valueText,
    step = 1,
    keyStep = 5,
    oninput,
    onchange,
  }: {
    value: number;
    max: number;
    label: string;
    valueText?: string;
    step?: number;
    /** How far one arrow key press moves. */
    keyStep?: number;
    oninput?: (v: number) => void;
    onchange?: (v: number) => void;
  } = $props();

  let dragging = $state(false);
  let local = $state(0);
  const shown = $derived(dragging ? local : value);
  const pct = $derived(max > 0 ? Math.min(100, Math.max(0, (shown / max) * 100)) : 0);

  function handleInput(e: Event) {
    dragging = true;
    local = Number((e.currentTarget as HTMLInputElement).value);
    oninput?.(local);
  }

  // Arrow keys move by keyStep (5 seconds or 5 volume points) rather than
  // the browser's one step, and send once per press.
  function handleKey(e: KeyboardEvent) {
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!dir || max <= 0) return;
    e.preventDefault();
    const v = Math.min(max, Math.max(0, Math.round(shown) + dir * keyStep));
    oninput?.(v);
    onchange?.(v);
  }

  function handleChange(e: Event) {
    local = Number((e.currentTarget as HTMLInputElement).value);
    onchange?.(local);
    dragging = false;
  }
</script>

<input
  type="range"
  min="0"
  max={Math.max(max, 0.001)}
  {step}
  value={shown}
  aria-label={label}
  aria-valuetext={valueText}
  disabled={max <= 0}
  style="--pct: {pct}%"
  oninput={handleInput}
  onchange={handleChange}
  onkeydown={handleKey}
  onpointerup={() => (dragging = false)}
  onblur={() => (dragging = false)}
/>

<style>
  input {
    --track: color-mix(in srgb, var(--text) 20%, transparent);
    appearance: none;
    -webkit-appearance: none;
    width: 100%;
    min-width: 0;
    height: 1.5rem;
    margin: 0;
    background: transparent;
    cursor: pointer;
    touch-action: none;
  }
  input:disabled {
    cursor: default;
    opacity: 0.5;
  }
  input:focus-visible {
    box-shadow: none;
  }
  /* --slider-line and --slider-fill let a screen restyle it (the phone's
     thin monochrome line); 4px and the accent otherwise. */
  input::-webkit-slider-runnable-track {
    height: var(--slider-line, 4px);
    border-radius: 2px;
    background: linear-gradient(to right, var(--slider-fill, var(--accent)) var(--pct), var(--track) var(--pct));
  }
  input::-moz-range-track {
    height: var(--slider-line, 4px);
    border-radius: 2px;
    background: linear-gradient(to right, var(--slider-fill, var(--accent)) var(--pct), var(--track) var(--pct));
  }
  input::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 14px;
    height: 14px;
    margin-top: calc((var(--slider-line, 4px) - 14px) / 2);
    border-radius: 50%;
    background: var(--thumb, var(--text));
    border: none;
    transition: transform 0.1s;
  }
  input::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--thumb, var(--text));
    border: none;
  }
  input:hover::-webkit-slider-thumb {
    transform: scale(1.2);
  }
  input:focus-visible::-webkit-slider-thumb {
    box-shadow: 0 0 0 3px var(--accent-ring);
  }
  input:focus-visible::-moz-range-thumb {
    box-shadow: 0 0 0 3px var(--accent-ring);
  }
</style>
