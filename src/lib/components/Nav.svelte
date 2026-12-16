<!--
  Library sections. "sidebar": the column on wide screens, with the brand.
  "chips": a sideways-scrolling row under the page title on a phone.
  Each variant hides itself at the other size, so only one is ever shown.
-->
<script lang="ts">
  import { app, ROUTES } from "../app.svelte";
  import Icon from "./Icon.svelte";

  let { variant }: { variant: "sidebar" | "chips" } = $props();

  const library = ROUTES.slice(0, 7);
  const more = ROUTES.slice(7);
  const modeText = $derived(
    { idle: "Not connected", connecting: "Connecting", live: "Live updates", polling: "Updating every second" }[app.mode],
  );
</script>

{#if variant === "sidebar"}
  <nav class="sidebar" aria-label="Library">
    <div class="brand">
      <a href="#/albums" class="display">Kora</a>
      <span class="conn" data-mode={app.mode} title={modeText}>
        <span class="dot" aria-hidden="true"></span><span class="sr-only">{modeText}</span>
      </span>
    </div>
    <ul>
      {#each library as r (r.id)}
        <li>
          <a href="#/{r.id}" aria-current={app.route === r.id ? "page" : undefined}>
            <Icon name={r.icon} size={18} /><span>{r.label}</span>
          </a>
        </li>
      {/each}
    </ul>
    <ul class="more">
      {#each more as r (r.id)}
        <li>
          <a href="#/{r.id}" aria-current={app.route === r.id ? "page" : undefined}>
            <Icon name={r.icon} size={18} /><span>{r.label}</span>
          </a>
        </li>
      {/each}
    </ul>
    <button class="keys" onclick={() => (app.shortcutsOpen = true)}>
      <kbd>?</kbd><span>Keyboard shortcuts</span>
    </button>
  </nav>
{:else}
  <nav class="chips" aria-label="Library">
    <ul>
      {#each ROUTES as r (r.id)}
        <li>
          <a href="#/{r.id}" aria-current={app.route === r.id ? "page" : undefined}>{r.label}</a>
        </li>
      {/each}
    </ul>
  </nav>
{/if}

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  /* ----- sidebar */
  .sidebar {
    padding: 1.5rem 0.875rem;
    overflow-y: auto;
    border-right: 1px solid var(--border);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0 0.75rem 1.25rem;
  }
  .brand a {
    font-size: 1.75rem;
    line-height: 1.1;
    text-decoration: none;
  }
  .dot {
    display: block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--text-muted);
  }
  .conn[data-mode="live"] .dot {
    background: var(--ok);
  }
  .conn[data-mode="polling"] .dot {
    background: var(--warn);
  }
  .sidebar ul {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
  }
  .sidebar .more {
    margin-top: 0.875rem;
    padding-top: 0.875rem;
    border-top: 1px solid var(--border);
  }
  .sidebar a:not(.display) {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.5rem;
    padding: 0.5rem 0.75rem;
    border-radius: 8px;
    color: var(--text-2);
    text-decoration: none;
  }
  .sidebar a:not(.display):hover {
    background: var(--hover);
    color: var(--text);
  }
  .sidebar a[aria-current="page"] {
    background: var(--selected);
    color: var(--text);
    font-weight: 600;
  }
  .sidebar a[aria-current="page"] :global(svg) {
    color: var(--accent-text);
  }

  .sidebar {
    display: flex;
    flex-direction: column;
  }
  .keys {
    margin-top: auto;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.5rem;
    padding: 0.5rem 0.75rem;
    border: none;
    border-radius: 8px;
    background: none;
    color: var(--text-muted);
    font-size: var(--text-sm);
    text-align: left;
  }
  .keys:hover {
    background: var(--hover);
    color: var(--text);
  }
  .keys kbd {
    min-width: 1.25rem;
    padding: 0 0.25rem;
    border: 1px solid var(--border-strong);
    border-radius: 4px;
    font: inherit;
    font-size: var(--text-xs);
    text-align: center;
  }

  /* ----- chips */
  .chips {
    display: none;
    margin: 0.875rem -1.125rem 0 0;
    overflow-x: auto;
    scrollbar-width: none;
    /* Fade the right edge so the row reads as scrollable, not cut off. */
    mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent);
  }
  .chips ul {
    display: flex;
    gap: 0.5rem;
    padding-right: 2.5rem;
  }
  .chips a {
    display: block;
    white-space: nowrap;
    padding: 0.375rem 0.875rem;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    color: var(--text-2);
    font-size: var(--text-sm);
    text-decoration: none;
  }
  .chips a[aria-current="page"] {
    background: var(--text);
    border-color: var(--text);
    color: var(--bg);
    font-weight: 600;
  }

  @media (max-width: 720px) {
    .sidebar {
      display: none;
    }
    .chips {
      display: block;
    }
  }
</style>
