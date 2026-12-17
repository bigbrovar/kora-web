<!-- The keyboard shortcuts, opened with "?". A modal dialog: Esc closes it. -->
<script lang="ts">
  import { app } from "../app.svelte";
  import { SHORTCUTS } from "../shortcuts";
  import Icon from "./Icon.svelte";

  let dialog: HTMLDialogElement;

  $effect(() => {
    if (app.shortcutsOpen && !dialog.open) dialog.showModal();
    else if (!app.shortcutsOpen && dialog.open) dialog.close();
  });
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="shortcuts-title"
  onclose={() => (app.shortcutsOpen = false)}
  onclick={(e) => e.target === dialog && dialog.close()}
>
  <div class="box">
    <header>
      <h2 id="shortcuts-title">Keyboard shortcuts</h2>
      <button class="close" aria-label="Close" onclick={() => dialog.close()}><Icon name="close" size={20} /></button>
    </header>
    <dl>
      {#each SHORTCUTS as s (s.does)}
        <dt>
          {#each s.keys as k, i (k)}{#if i}<span class="plus" aria-hidden="true">+</span>{/if}<kbd>{k}</kbd>{/each}
        </dt>
        <dd>{s.does}</dd>
      {/each}
    </dl>
    <p class="note">They don't work while you're typing in a box.</p>
  </div>
</dialog>

<style>
  dialog {
    width: min(32rem, calc(100vw - 2rem));
    max-height: calc(100dvh - 2rem);
    padding: 0;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
  }
  dialog::backdrop {
    background: rgba(10, 9, 8, 0.55);
  }
  .box {
    padding: 1.25rem 1.5rem 1.5rem;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1rem;
  }
  h2 {
    margin: 0;
    font-size: 1.5rem;
  }
  .close {
    width: 2.5rem;
    height: 2.5rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
  }
  .close:hover {
    background: var(--hover);
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.625rem 1.25rem;
    align-items: center;
  }
  dt {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    white-space: nowrap;
  }
  dd {
    margin: 0;
    color: var(--text-2);
  }
  kbd {
    min-width: 1.75rem;
    padding: 0.125rem 0.5rem;
    border: 1px solid var(--border-strong);
    border-bottom-width: 2px;
    border-radius: 6px;
    background: var(--raised);
    font: inherit;
    font-size: var(--text-sm);
    text-align: center;
  }
  .plus {
    color: var(--text-muted);
    font-size: var(--text-xs);
  }
  .note {
    margin: 1.25rem 0 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
</style>
