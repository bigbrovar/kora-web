<!--
  One artist: their portrait (or initial), name and a line about what is
  in the library, Play and Shuffle, their albums newest first and the
  albums they appear on. Albums are a grid with room, rows on a phone.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import { initialOf, tintFor } from "../components/ArtistCard.svelte";
  import Icon from "../components/Icon.svelte";
  import Rows from "../components/Rows.svelte";
  import { phone } from "../phone.svelte";
  import type { Item } from "../lms";

  let { id }: { id: string } = $props();

  let artist = $state<Item | null>(null);
  let albums = $state<Item[]>([]);
  let appearsOn = $state<Item[]>([]);
  let songs = $state(0);
  let loading = $state(true);
  let error = $state("");
  let notFound = $state(false);

  $effect(() => {
    const artistId = id;
    loading = true;
    error = "";
    notFound = false;
    artist = null;
    const lib = app.lms.library;
    Promise.all([lib.artist(artistId), lib.artistOverview(artistId)])
      .then(([a, o]) => {
        if (artistId !== id) return;
        if (!a) {
          notFound = true;
          return;
        }
        artist = a;
        albums = o.albums;
        appearsOn = o.appearsOn;
        songs = o.songs;
      })
      .catch((e: Error) => (error = e.message))
      .finally(() => (loading = false));
  });

  const portrait = $derived(artist?.extra.portraitId ? app.lms.library.portraitUrl(artist.extra.portraitId, 300) : "");
  let brokenPortrait = $state(false);
  const years = $derived.by(() => {
    const ys = [...albums, ...appearsOn].map((a) => Number(a.extra.year)).filter((y) => y > 0);
    if (!ys.length) return "";
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    return lo === hi ? String(lo) : `${lo} to ${hi}`;
  });
  const meta = $derived(
    [
      albums.length ? `${albums.length} ${albums.length === 1 ? "album" : "albums"}` : "",
      appearsOn.length ? `appears on ${appearsOn.length}` : "",
      songs ? `${songs} ${songs === 1 ? "song" : "songs"}` : "",
      years,
    ]
      .filter(Boolean)
      .join(" · "),
  );
</script>

<div class="page">
  {#if loading && !artist}
    <div class="skeleton" aria-busy="true" aria-label="Loading artist"><span></span><span></span></div>
  {:else if notFound}
    <p class="muted">This artist isn't on your music server any more. They may have been removed in a rescan.</p>
  {:else if error}
    <p class="error" role="alert">Couldn't load this artist: {error}</p>
  {:else if artist}
    <header class="head">
      <span class="face" style="--tint: {tintFor(artist.title)}">
        {#if portrait && !brokenPortrait}
          <img src={portrait} alt="" onerror={() => (brokenPortrait = true)} />
        {:else}
          <span aria-hidden="true">{initialOf(artist.title)}</span>
        {/if}
      </span>
      <div class="names">
        <h1>{artist.title}</h1>
        <p class="meta">{meta}</p>
      </div>
      <div class="actions">
        <button class="primary" onclick={() => artist && app.play(artist)}><Icon name="play" size={18} />Play</button>
        <button class="secondary" aria-label="Shuffle" title="Shuffle" onclick={() => artist && app.shufflePlay(artist)}>
          <Icon name="shuffle" size={20} />
        </button>
      </div>
    </header>

    {#each [{ id: "h-albums", title: "Albums", list: albums.map((a) => ({ ...a, subtitle: a.extra.year ? String(a.extra.year) : "" })) }, { id: "h-appears", title: "Appears on", list: appearsOn }] as sec (sec.id)}
      {#if sec.list.length}
        <section aria-labelledby={sec.id}>
          <h2 id={sec.id}>{sec.title}</h2>
          {#if phone.on}
            <Rows items={sec.list} />
          {:else}
            <div class="grid">
              {#each sec.list as a (a.id)}<div class="tile"><AlbumCard album={a} /></div>{/each}
            </div>
          {/if}
        </section>
      {/if}
    {/each}
    {#if !albums.length && !appearsOn.length}
      <p class="muted">No albums for this artist in your library.</p>
    {/if}
  {/if}
</div>

<style>
  .head {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 1rem 1.25rem;
    align-items: center;
    margin-top: 0.5rem;
  }
  .face {
    width: 6rem;
    height: 6rem;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: 50%;
    background: var(--tint);
    color: #ffffff;
    font-size: var(--text-xl);
    font-weight: 600;
  }
  .face img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  h1 {
    margin: 0;
    font-size: var(--text-lg);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .meta {
    margin: 0.25rem 0 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .actions {
    grid-column: 1 / -1;
    display: flex;
    gap: 0.625rem;
  }
  .actions button {
    height: 2.75rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    border-radius: var(--radius);
  }
  .primary {
    flex: 1;
    max-width: 20rem;
    border: none;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
  .secondary {
    flex: none;
    width: 2.75rem;
    border: 1px solid var(--border-strong);
    background: none;
  }
  .secondary:hover {
    background: var(--hover);
  }
  section {
    margin-top: 1.75rem;
  }
  h2 {
    margin: 0 0 0.5rem;
    font-size: var(--text-sm);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--text-muted);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
    gap: 1.75rem 1.5rem;
  }
  .tile {
    min-width: 0;
    container-type: inline-size;
    --cover-size: 100cqw;
  }
  .skeleton {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-top: 0.5rem;
  }
  .skeleton span {
    display: block;
    width: min(18rem, 70%);
    height: 2rem;
    border-radius: 4px;
    background: var(--raised);
  }
  .skeleton span:first-child {
    width: 6rem;
    height: 6rem;
    border-radius: 50%;
  }
  .muted {
    color: var(--text-muted);
  }
  .error {
    color: var(--danger);
  }

  @media (min-width: 64rem) {
    .head {
      grid-template-columns: auto minmax(0, 1fr) auto;
    }
    .face {
      width: 8.75rem;
      height: 8.75rem;
    }
    h1 {
      font-size: var(--text-xl);
    }
    .actions {
      grid-column: auto;
      width: 16rem;
    }
    h2 {
      margin-bottom: 0.875rem;
    }
  }
</style>
