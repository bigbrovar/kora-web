<!--
  Search results as you type: artists, albums and songs. A song plays when
  clicked; its menu adds it to the queue or opens its album.
-->
<script lang="ts">
  import { app, clock } from "../app.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import ArtistCard from "../components/ArtistCard.svelte";
  import Icon from "../components/Icon.svelte";
  import Rows from "../components/Rows.svelte";
  import { phone } from "../phone.svelte";
  import SearchBox from "../components/SearchBox.svelte";
  import SongMenu from "../components/SongMenu.svelte";
  import type { Item } from "../lms";

  const term = $derived((app.where.params[0] ?? "").trim());

  let result = $state<{ artists: Item[]; albums: Item[]; tracks: Item[] } | null>(null);
  let searched = $state("");
  let loading = $state(false);
  let error = $state("");

  $effect(() => {
    const t = term;
    error = "";
    if (t.length < 2) {
      result = null;
      searched = "";
      return;
    }
    loading = true;
    app.lms.library
      .search(t)
      .then((r) => {
        if (t !== term) return;
        result = r;
        searched = t;
      })
      .catch((e: Error) => {
        if (t === term) error = e.message;
      })
      .finally(() => {
        if (t === term) loading = false;
      });
  });

  const empty = $derived(result && !result.artists.length && !result.albums.length && !result.tracks.length);

  let menu: SongMenu;
  function openMenu(e: MouseEvent, t: Item) {
    const albumId = String(t.extra.albumId || "");
    menu.open(e.currentTarget as HTMLElement, t.title, [
      { label: "Play now", icon: "play", run: () => app.play(t) },
      { label: "Play next", icon: "next", run: () => app.play(t, "insert") },
      { label: "Add to queue", icon: "list", run: () => app.play(t, "add") },
      ...(albumId ? [{ label: "Go to album", icon: "disc", run: () => (location.hash = `#/album/${albumId}`) }] : []),
    ]);
  }
</script>

<div class="phone-box"><SearchBox autofocus={!term} /></div>

{#if term.length < 2}
  <p class="hint">Type at least two letters to search your artists, albums and songs.</p>
{:else if error}
  <p class="error" role="alert">Couldn't search: {error}</p>
{:else if empty}
  <p class="hint">Nothing in your library matches “{searched}”.</p>
{:else if result}
  <div class="results" aria-busy={loading}>
    <p class="sr-only" aria-live="polite">
      {result.artists.length} artists, {result.albums.length} albums and {result.tracks.length} songs for {searched}
    </p>

    {#if result.artists.length}
      <section aria-labelledby="h-r-artists">
        <h2 id="h-r-artists">Artists</h2>
        {#if phone.on}
          <Rows items={result.artists} kind="artist" />
        {:else}
        <div class="artists">
          {#each result.artists as a (a.id)}<div class="artist" style="--cover-size: 8.5rem"><ArtistCard artist={a} /></div>{/each}
        </div>
        {/if}
      </section>
    {/if}

    {#if result.albums.length}
      <section aria-labelledby="h-r-albums">
        <h2 id="h-r-albums">Albums</h2>
        {#if phone.on}
          <Rows items={result.albums} />
        {:else}
        <div class="albums">
          {#each result.albums as a (a.id)}<div class="album"><AlbumCard album={a} /></div>{/each}
        </div>
        {/if}
      </section>
    {/if}

    {#if result.tracks.length}
      <section aria-labelledby="h-r-songs">
        <h2 id="h-r-songs">Songs</h2>
        <ol class="songs">
          {#each result.tracks as t (t.id)}
            {@const current = app.status.trackId === t.id}
            <li class:current>
              <button class="song" title="Play {t.title}" onclick={() => app.play(t)}>
                <span class="thumb">{#if t.art}<img src={t.art} alt="" loading="lazy" />{/if}</span>
                <span class="names">
                  <span class="title">{t.title}</span>
                  <span class="sub">{t.subtitle}</span>
                </span>
                <span class="time">{clock(Number(t.extra.duration))}</span>
              </button>
              <button class="more" aria-label="More for {t.title}" aria-haspopup="menu" onclick={(e) => openMenu(e, t)}>
                <Icon name="more" size={18} />
              </button>
            </li>
          {/each}
        </ol>
      </section>
    {/if}
  </div>
{/if}

<SongMenu bind:this={menu} />

<style>
  .phone-box {
    display: none;
    margin-top: 1rem;
  }
  .phone-box :global(.search) {
    max-width: none;
  }
  .hint {
    margin-top: 1.5rem;
    color: var(--text-muted);
  }
  .error {
    margin-top: 1.5rem;
    color: var(--danger);
  }
  .results {
    display: flex;
    flex-direction: column;
    gap: 2.25rem;
    margin-top: 1.75rem;
  }
  h2 {
    margin: 0 0 1rem;
    font-size: 1.5rem;
  }
  .artists {
    display: flex;
    gap: 1.25rem;
    overflow-x: auto;
    padding-bottom: 0.5rem;
    scrollbar-width: thin;
  }
  .artist {
    flex: none;
    width: 8.5rem;
  }
  .albums {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
    gap: 1.5rem 1.375rem;
  }
  .album {
    min-width: 0;
    container-type: inline-size;
    --cover-size: 100cqw;
  }
  .songs {
    list-style: none;
    margin: 0;
    padding: 0;
    max-width: 56rem;
  }
  li {
    display: flex;
    align-items: center;
    border-radius: 8px;
  }
  li:hover {
    background: var(--hover);
  }
  li.current {
    background: var(--selected);
  }
  .song {
    flex: 1;
    min-width: 0;
    min-height: 3.5rem;
    display: flex;
    align-items: center;
    gap: 0.875rem;
    padding: 0.375rem 0.5rem;
    border: none;
    border-radius: 8px;
    background: none;
    text-align: left;
  }
  .thumb {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 4px;
    overflow: hidden;
    background: var(--raised);
  }
  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .names {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .title,
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    font-weight: 500;
  }
  li.current .title {
    color: var(--accent-text);
  }
  .sub {
    color: var(--text-muted);
    font-size: var(--text-xs);
  }
  .time {
    color: var(--text-muted);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }
  .more {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    margin-right: 0.25rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
  }
  .more:hover {
    background: var(--hover);
    color: var(--text);
  }
  @media (max-width: 720px) {
    .phone-box {
      display: block;
    }
    .albums {
      grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
      gap: 1.25rem 0.875rem;
    }
  }
</style>
