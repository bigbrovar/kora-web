<!--
  The search field. Typing opens the search page and updates it as you
  type; "/" anywhere jumps here; Esc clears it and leaves the field.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";

  let { autofocus = false }: { autofocus?: boolean } = $props();
  let input: HTMLInputElement;

  const term = $derived(app.where.page === "search" ? (app.where.params[0] ?? "") : "");
  let value = $state("");
  // Follow the address (Back, or another box), unless this one is being typed in.
  $effect(() => {
    if (document.activeElement !== input) value = term;
  });

  let timer: ReturnType<typeof setTimeout> | null = null;
  function typed() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => app.setSearch(value.trim()), 200);
  }

  function keys(e: KeyboardEvent) {
    if (e.key === "Escape") {
      value = "";
      app.setSearch("");
      input.blur();
    } else if (e.key === "Enter") {
      if (timer) clearTimeout(timer);
      app.setSearch(value.trim());
    }
  }

  $effect(() => {
    if (autofocus) input.focus();
  });
</script>

<label class="search">
  <Icon name="search" size={18} />
  <span class="sr-only">Search your library</span>
  <input
    bind:this={input}
    bind:value
    type="search"
    data-search
    placeholder="Search artists, albums and songs"
    autocomplete="off"
    spellcheck="false"
    oninput={typed}
    onkeydown={keys}
  />
  <kbd aria-hidden="true">/</kbd>
</label>

<style>
  .search {
    flex: 1 1 18rem;
    max-width: 32rem;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    height: 2.75rem;
    padding: 0 0.75rem 0 1rem;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--raised);
    color: var(--text-muted);
    cursor: text;
  }
  .search:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-ring);
  }
  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: none;
    outline: none;
    background: none;
    color: var(--text);
    font: inherit;
  }
  input:focus-visible {
    box-shadow: none;
  }
  input::placeholder {
    color: var(--text-muted);
  }
  kbd {
    flex: none;
    min-width: 1.5rem;
    padding: 0 0.375rem;
    border: 1px solid var(--border-strong);
    border-radius: 5px;
    font: inherit;
    font-size: var(--text-xs);
    text-align: center;
  }
  .search:focus-within kbd {
    display: none;
  }
  @media (hover: none) {
    kbd {
      display: none;
    }
  }
</style>
