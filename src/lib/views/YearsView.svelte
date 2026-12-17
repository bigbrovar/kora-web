<!-- Every year that has albums, newest first, grouped by decade. -->
<script lang="ts">
  import { app } from "../app.svelte";
  import type { Item } from "../lms";

  let years = $state<Item[] | null>(cache);
  let error = $state("");

  async function load() {
    error = "";
    try {
      // A library spans a century at most: one request gets every year.
      years = cache = (await app.lms.library.years(0, 1000)).items;
    } catch (e) {
      error = (e as Error).message;
    }
  }

  // A rescan can add years: load them again then.
  let seen = -1;
  $effect(() => {
    const n = app.server?.albums ?? -1;
    if ((seen >= 0 && n >= 0 && n !== seen) || !years) void load();
    seen = n;
  });

  const decades = $derived.by(() => {
    const out: { decade: number; years: Item[] }[] = [];
    for (const y of years ?? []) {
      const decade = Math.floor(Number(y.id) / 10) * 10;
      if (out.at(-1)?.decade !== decade) out.push({ decade, years: [] });
      out.at(-1)!.years.push(y);
    }
    return out;
  });
</script>

<script lang="ts" module>
  let cache: Item[] | null = null;
</script>

{#if error}
  <p class="error" role="alert">
    Couldn't load years: {error}
    <button class="retry" onclick={load}>Try again</button>
  </p>
{:else if years && !years.length}
  <p class="muted">No years yet. They come from the date tags in your music files.</p>
{:else if years}
  <div class="decades">
    {#each decades as d (d.decade)}
      <section aria-labelledby="h-{d.decade}">
        <h2 id="h-{d.decade}">{d.decade}s</h2>
        <ul>
          {#each d.years as y (y.id)}<li><a href="#/year/{y.id}">{y.title}</a></li>{/each}
        </ul>
      </section>
    {/each}
  </div>
{:else}
  <p class="muted" aria-busy="true">Loading years…</p>
{/if}

<style>
  .decades {
    display: flex;
    flex-direction: column;
    gap: 1.75rem;
    margin-top: 1.5rem;
  }
  h2 {
    margin: 0 0 0.75rem;
    font-size: 1.5rem;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
    gap: 0.625rem;
    max-width: 48rem;
  }
  a {
    display: grid;
    place-items: center;
    height: 3rem;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    color: var(--text);
    font-variant-numeric: tabular-nums;
    font-weight: 500;
    text-decoration: none;
  }
  a:hover {
    background: var(--hover);
    border-color: var(--accent);
  }
  .muted {
    color: var(--text-muted);
    margin-top: 1.5rem;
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
</style>
