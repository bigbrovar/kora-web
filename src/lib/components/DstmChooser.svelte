<!--
  "When the queue ends": a bar under the queue that says what happens when
  the music runs out (stop, or a Don't Stop The Music mix), and opens a
  list to change it. Kora keeps it in the same place. The list has room of
  its own, since a server with a few plugins offers twenty or more mixes.
  A click picks a mix and closes the list; arrow keys move through it, and
  Esc closes it.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";

  const id = $props.id();
  let list = $state<HTMLElement>();
  let button = $state<HTMLButtonElement>();
  let pos = $state({ bottom: 0, left: 0, width: 352 });

  const available = $derived(app.dstm.length > 1);
  const value = $derived(app.dstmName || "Stop");

  function place() {
    if (!button) return;
    const r = button.getBoundingClientRect();
    const width = Math.min(352, innerWidth - 24);
    pos = { bottom: innerHeight - r.top + 6, left: Math.max(12, Math.min(r.left, innerWidth - width - 12)), width };
  }

  function onToggle(e: ToggleEvent) {
    if (e.newState !== "open") return;
    // It may have been changed in another app since we last looked.
    void app.loadDstm();
    requestAnimationFrame(() => (list?.querySelector<HTMLInputElement>("input:checked") ?? list?.querySelector("input"))?.focus());
  }

  function pick(e: MouseEvent, i: number) {
    void app.chooseDstm(app.dstm[i]);
    // A mouse or touch click closes the list. Arrow keys also "click" a
    // radio, with detail 0: then the list stays open to keep moving.
    if (e.detail > 0) list?.hidePopover();
  }
</script>

{#if app.playerId}
  <div class="bar">
    <button
      bind:this={button}
      class="open"
      popovertarget="dstm-{id}"
      onclick={place}
      aria-label="When the queue ends: {value}. Change"
    >
      <Icon name="dstm" size={18} />
      <span class="text">
        <span class="label">When the queue ends</span>
        <span class="value" class:on={!!app.dstmName}>{value}</span>
      </span>
      <Icon name="chevron" size={16} />
    </button>
  </div>

  <div
    id="dstm-{id}"
    popover
    bind:this={list}
    class="list"
    style="bottom: {pos.bottom}px; left: {pos.left}px; width: {pos.width}px"
    ontoggle={onToggle}
  >
    <fieldset>
      <legend>When the queue ends on {app.player?.name ?? "this player"}</legend>
      {#if available}
        <div class="options">
          {#each app.dstm as o, i (i)}
            <label>
              <input type="radio" name="dstm-{id}" checked={o.selected} onclick={(e) => pick(e, i)} />
              <span>{i === 0 ? "Stop" : o.text}</span>
            </label>
          {/each}
        </div>
        <p class="hint">A mix keeps similar music playing (Don't Stop The Music).</p>
      {:else}
        <p class="hint">
          The music stops. To keep it going with similar music, enable the Don't Stop The Music plugin in your server's
          settings.
        </p>
      {/if}
    </fieldset>
  </div>
{/if}

<style>
  .bar {
    flex: none;
    padding: 0.5rem;
  }
  .open {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 3rem;
    padding: 0.375rem 0.75rem;
    border: none;
    border-radius: var(--radius);
    background: none;
    color: var(--text-muted);
    text-align: left;
  }
  .open:hover {
    background: var(--hover);
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .label {
    font-size: var(--text-xs);
  }
  .value {
    color: var(--text);
    font-size: var(--text-sm);
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .value.on {
    color: var(--accent-text);
  }
  .list {
    position: fixed;
    top: auto;
    right: auto;
    margin: 0;
    max-height: min(32rem, 70dvh);
    overflow: auto;
    padding: 0.625rem;
    border: none;
    border-radius: 16px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--border-strong) transparent;
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: none;
    min-width: 0;
  }
  legend {
    padding: 0.25rem 0.5rem 0.5rem;
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text-muted);
  }
  label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding: 0.375rem 0.625rem;
    border-radius: var(--radius);
    cursor: pointer;
  }
  label:hover {
    background: var(--hover);
  }
  input {
    /* Stays round beside labels that wrap onto two lines. */
    flex: none;
    width: 1.125rem;
    height: 1.125rem;
    margin: 0;
    appearance: none;
    border: 2px solid var(--text-muted);
    border-radius: 50%;
    background: none;
  }
  input:checked {
    border-color: var(--text);
    background: radial-gradient(circle, var(--text) 0 42%, transparent 48%);
  }
  label:has(input:checked) {
    background: var(--selected);
    font-weight: 600;
  }
  .hint {
    margin: 0.5rem 0.5rem 0.25rem;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
</style>
