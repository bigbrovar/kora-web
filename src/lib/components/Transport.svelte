<!-- Shuffle, previous, play/pause and next, shared by the bar and the sheet. -->
<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";

  let { size = "md", shuffle = true }: { size?: "md" | "lg"; shuffle?: boolean } = $props();

  const playing = $derived(app.status.mode === "play");
  const empty = $derived(app.status.count === 0);
  // Album shuffle can only be set elsewhere; show it, and turn it off here.
  const shuffleLabel = $derived(app.status.shuffle === 2 ? "Shuffle by album" : "Shuffle");
</script>

<div class="transport {size}">
  {#if shuffle}
    <button
      class="icon toggle"
      aria-pressed={app.status.shuffle > 0}
      aria-label={shuffleLabel}
      title={app.status.shuffle ? `${shuffleLabel} is on` : "Shuffle is off"}
      onclick={() => app.toggleShuffle()}
    >
      <Icon name="shuffle" size={size === "lg" ? 22 : 18} />
    </button>
  {/if}
  <button class="icon" aria-label="Previous track" title="Previous" disabled={empty} onclick={() => app.previous()}>
    <Icon name="previous" size={size === "lg" ? 28 : 20} />
  </button>
  <button
    class="play"
    aria-label={playing ? "Pause" : "Play"}
    title={playing ? "Pause (Space)" : "Play (Space)"}
    disabled={empty}
    onclick={() => app.togglePlay()}
  >
    <Icon name={playing ? "pause" : "play"} size={size === "lg" ? 30 : 22} />
  </button>
  <button class="icon" aria-label="Next track" title="Next" disabled={empty} onclick={() => app.next()}>
    <Icon name="next" size={size === "lg" ? 28 : 20} />
  </button>
</div>

<style>
  .transport {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
  }
  .lg {
    gap: 1rem;
  }
  button {
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
  }
  button:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .icon {
    width: 2.5rem;
    height: 2.5rem;
    color: var(--text);
  }
  .lg .icon {
    width: 3.25rem;
    height: 3.25rem;
  }
  .icon:hover:not(:disabled) {
    background: var(--hover);
  }
  .toggle {
    color: var(--text-muted);
    position: relative;
  }
  .toggle[aria-pressed="true"] {
    color: var(--accent-text);
  }
  /* A dot under an active toggle, so "on" doesn't rely on colour alone. */
  .toggle[aria-pressed="true"]::after {
    content: "";
    position: absolute;
    bottom: 3px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: currentColor;
  }
  .play {
    width: 2.875rem;
    height: 2.875rem;
    background: var(--play-bg);
    color: var(--play-fg);
    transition: transform 0.1s;
  }
  .lg .play {
    width: 4.75rem;
    height: 4.75rem;
  }
  .play:hover:not(:disabled) {
    transform: scale(1.05);
  }
  .play:active:not(:disabled) {
    transform: scale(0.96);
  }
</style>
