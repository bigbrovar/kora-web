<!--
  Radio or Apps: a tile for each radio service or app the server offers,
  in the server's order. Each opens its menu; a search root (Search TuneIn)
  opens straight to a search box.
-->
<script lang="ts">
  import Cover from "../components/Cover.svelte";
  import { menuHref, roots } from "../plugins.svelte";

  let { which }: { which: "radio" | "apps" } = $props();

  // svelte-ignore state_referenced_locally
  void roots.load(which);
  const items = $derived(roots[which]);
</script>

{#if roots.error && !items}
  <p class="error" role="alert">
    Couldn't load {which === "radio" ? "radio" : "apps"}: {roots.error}
    <button class="retry" onclick={() => roots.load(which, true)}>Try again</button>
  </p>
{:else if items && !items.length}
  <p class="muted">
    {which === "radio"
      ? "No radio services yet. Radio plugins installed on your music server (TuneIn, for one) show up here."
      : "No apps yet. Apps installed on your music server (TIDAL, Spotify through Spotty, BBC Sounds...) show up here."}
  </p>
{:else if items}
  <ul class="tiles">
    {#each items as r (r.extra.cmd)}
      <li>
        <a href={menuHref({ section: which, cmd: String(r.extra.cmd), itemId: "", search: r.extra.type === "search" })}>
          <span class="art"><Cover src={r.art} icon={r.extra.type === "search" ? "search" : which === "radio" ? "radio" : "apps"} contain /></span>
          <span class="name">{r.title}</span>
        </a>
      </li>
    {/each}
  </ul>
{:else}
  <ul class="tiles" aria-busy="true" aria-label="Loading">
    {#each { length: 8 } as _, i (i)}<li><span class="art"><span class="placeholder"></span></span></li>{/each}
  </ul>
{/if}

<style>
  .tiles {
    list-style: none;
    margin: 1.5rem 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    gap: 1.5rem 1.25rem;
  }
  a {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    color: var(--text);
    text-decoration: none;
  }
  .art {
    display: block;
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px solid var(--border);
    transition: transform 0.15s;
  }
  .art :global(.cover) {
    border-radius: var(--radius);
    background: none;
  }
  a:hover .art {
    transform: translateY(-2px);
    border-color: var(--border-strong);
  }
  .placeholder {
    display: block;
    aspect-ratio: 1;
    border-radius: var(--radius);
    background: var(--raised);
  }
  .name {
    font-weight: 500;
    overflow-wrap: anywhere;
  }
  .muted {
    color: var(--text-muted);
    margin-top: 1.5rem;
    max-width: 40rem;
  }
  .error {
    color: var(--danger);
    margin-top: 1.5rem;
  }
  .retry {
    margin-left: 0.5rem;
    padding: 0.25rem 0.75rem;
    border: 1px solid currentColor;
    border-radius: var(--radius);
    background: none;
    color: inherit;
  }
  @media (max-width: 720px) {
    .tiles {
      grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
      gap: 1.25rem 0.875rem;
    }
  }
</style>
