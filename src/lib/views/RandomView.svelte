<!--
  Random albums: a fresh handful each time, to find something you haven't
  played in a while. "Shuffle again" picks another handful; "Random mix"
  plays random songs from the whole library.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import Icon from "../components/Icon.svelte";
  import Rows from "../components/Rows.svelte";
  import { phone } from "../phone.svelte";
  import type { Item } from "../lms";

  // Kept between visits, so Back from an album shows the same picks.
  let picks = $state<Item[] | null>(cache);
  let loading = $state(false);
  let error = $state("");

  async function shuffle() {
    loading = true;
    error = "";
    try {
      picks = cache = await app.lms.library.randomAlbums();
    } catch (e) {
      error = (e as Error).message;
    } finally {
      loading = false;
    }
  }

  if (!cache) void shuffle();
</script>

<script lang="ts" module>
  let cache: Item[] | null = null;
</script>

<div class="toolbar">
  <p class="intro">A handful of albums picked at random from your library.</p>
  <button class="secondary" onclick={shuffle} disabled={loading}>
    <Icon name="dice" size={18} />{loading ? "Picking…" : "Shuffle again"}
  </button>
  <button class="secondary" onclick={() => app.randomMix()}><Icon name="shuffle" size={18} />Play a random mix</button>
</div>

{#if error}
  <p class="error" role="alert">
    Couldn't pick albums: {error}
    <button class="retry" onclick={shuffle}>Try again</button>
  </p>
{:else if picks && !picks.length}
  <p class="muted">Your library has no albums yet. Once your music server has scanned your music, they show up here.</p>
{:else if picks && phone.on}
  <div aria-busy={loading}><Rows items={picks} label="Random albums" /></div>
{:else if picks}
  <div class="grid" aria-busy={loading} aria-label="Random albums" role="list">
    {#each picks as a (a.id)}<div class="tile" role="listitem"><AlbumCard album={a} /></div>{/each}
  </div>
{:else}
  <div class="grid" aria-busy="true" aria-label="Picking albums">
    {#each { length: 12 } as _, i (i)}<div class="tile"><div class="placeholder"></div></div>{/each}
  </div>
{/if}

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin: 1.5rem 0 1.25rem;
  }
  .intro {
    margin: 0 auto 0 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .secondary {
    height: 2.5rem;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 1rem;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: none;
    font-size: var(--text-sm);
    font-weight: 500;
  }
  .secondary:hover:not(:disabled) {
    background: var(--hover);
  }
  .secondary:disabled {
    color: var(--text-muted);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
    gap: 1.5rem 1.375rem;
    transition: opacity 0.15s;
  }
  .grid[aria-busy="true"] {
    opacity: 0.6;
  }
  .tile {
    min-width: 0;
    container-type: inline-size;
    --cover-size: 100cqw;
  }
  .placeholder {
    aspect-ratio: 1;
    border-radius: 8px;
    background: var(--raised);
  }
  .muted {
    color: var(--text-muted);
  }
  .error {
    color: var(--danger);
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
    .toolbar {
      margin-top: 1rem;
    }
    .intro {
      flex-basis: 100%;
    }
    .grid {
      grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
      gap: 1.25rem 0.875rem;
    }
  }
</style>
