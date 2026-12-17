<!--
  One artist: a wide header with their portrait (or, when LMS has none, a
  mosaic of their album covers), Play all and Shuffle, their albums newest
  first, the albums they appear on, and a short "in your library" summary.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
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

  const portrait = $derived(artist?.extra.portraitId ? app.lms.library.portraitUrl(artist.extra.portraitId, 1200) : "");
  const mosaic = $derived([...albums, ...appearsOn].filter((a) => a.art).slice(0, 8));
  const years = $derived.by(() => {
    const ys = [...albums, ...appearsOn].map((a) => Number(a.extra.year)).filter((y) => y > 0);
    if (!ys.length) return "";
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    return lo === hi ? String(lo) : `${lo} to ${hi}`;
  });
  const meta = $derived(
    [
      "Artist",
      albums.length ? `${albums.length} ${albums.length === 1 ? "album" : "albums"}` : "",
      songs ? `${songs} ${songs === 1 ? "song" : "songs"} in your library` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  );
</script>

{#if artist}
  <div class="hero" aria-hidden="true">
    {#if portrait}
      <img class="photo" src={portrait} alt="" />
    {:else if mosaic.length}
      <div class="mosaic" style="--n: {Math.min(mosaic.length, 4)}">
        {#each mosaic as m (m.id)}<img src={m.art} alt="" />{/each}
      </div>
    {/if}
    <div class="scrim"></div>
  </div>
{/if}

<div class="page">
  {#if loading && !artist}
    <div class="skeleton" aria-busy="true" aria-label="Loading artist"><span></span><span></span></div>
  {:else if notFound}
    <p class="muted">This artist isn't on your music server any more. They may have been removed in a rescan.</p>
  {:else if error}
    <p class="error" role="alert">Couldn't load this artist: {error}</p>
  {:else if artist}
    <header class="head">
      <p class="meta">{meta}</p>
      <h1>{artist.title}</h1>
      <div class="actions">
        <button class="primary" onclick={() => artist && app.play(artist)}><Icon name="play" size={18} />Play all</button>
        <button class="secondary" onclick={() => artist && app.shufflePlay(artist)}><Icon name="shuffle" size={18} />Shuffle</button>
      </div>
    </header>

    <div class="body">
      <div class="main-col">
        {#if albums.length}
          <section aria-labelledby="h-albums">
            <h2 id="h-albums">Albums</h2>
            {#if phone.on}
              <Rows items={albums.map((a) => ({ ...a, subtitle: a.extra.year ? String(a.extra.year) : "" }))} />
            {:else}
            <div class="grid">
              {#each albums as a (a.id)}
                <div class="tile"><AlbumCard album={{ ...a, subtitle: a.extra.year ? String(a.extra.year) : "" }} /></div>
              {/each}
            </div>
            {/if}
          </section>
        {/if}
        {#if appearsOn.length}
          <section aria-labelledby="h-appears">
            <h2 id="h-appears">Appears on</h2>
            {#if phone.on}
              <Rows items={appearsOn} />
            {:else}
            <div class="grid">
              {#each appearsOn as a (a.id)}<div class="tile"><AlbumCard album={a} /></div>{/each}
            </div>
            {/if}
          </section>
        {/if}
        {#if !albums.length && !appearsOn.length}
          <p class="muted">No albums for this artist in your library.</p>
        {/if}
      </div>

      <aside>
        <section class="panel" aria-labelledby="h-library">
          <h2 id="h-library">In your library</h2>
          <dl>
            <dt>Albums</dt>
            <dd>{albums.length}</dd>
            {#if appearsOn.length}<dt>Appears on</dt><dd>{appearsOn.length}</dd>{/if}
            <dt>Songs</dt>
            <dd>{songs}</dd>
            {#if years}<dt>Years</dt><dd>{years}</dd>{/if}
          </dl>
        </section>
      </aside>
    </div>
  {/if}
</div>

<style>
  /* The wide header behind the top of the page. */
  .hero {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 26rem;
    overflow: hidden;
    pointer-events: none;
    z-index: 0;
    background: #2a2622;
  }
  .photo {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 25%;
  }
  .mosaic {
    position: absolute;
    inset: -8%;
    display: grid;
    grid-template-columns: repeat(var(--n), 1fr);
    filter: blur(2px) saturate(1.1);
  }
  .mosaic img {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
  }
  /* Keeps the name readable on any photo, and fades into the page. */
  .scrim {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(to top, var(--bg) 0%, transparent 45%),
      linear-gradient(to right, rgba(10, 9, 8, 0.7) 0%, rgba(10, 9, 8, 0.15) 70%);
  }
  .page {
    position: relative;
    z-index: 1;
  }
  .head {
    /* Sits at the bottom of the header photo. */
    min-height: calc(26rem - 5.5rem);
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    padding-bottom: 1.5rem;
    color: #f2eee8;
  }
  .meta {
    margin: 0;
    color: #e2dbd0;
    font-size: var(--text-sm);
    text-shadow: 0 1px 8px rgba(0, 0, 0, 0.5);
  }
  h1 {
    margin: 0.25rem 0 0;
    font-size: clamp(2.5rem, 6vw, 5.25rem);
    line-height: 1;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
    text-shadow: 0 2px 20px rgba(0, 0, 0, 0.35);
  }
  .actions {
    display: flex;
    gap: 0.75rem;
    margin-top: 1.375rem;
    flex-wrap: wrap;
  }
  .actions button {
    height: 3rem;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 1.375rem;
    border-radius: 999px;
    font-weight: 500;
  }
  .primary {
    border: none;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600 !important;
  }
  .primary:hover {
    filter: brightness(1.06);
  }
  .secondary {
    border: 1px solid rgba(255, 255, 255, 0.35);
    background: rgba(20, 18, 15, 0.35);
    color: #f2eee8;
  }
  .secondary:hover {
    background: rgba(20, 18, 15, 0.55);
  }
  .body {
    display: flex;
    gap: 3rem;
    margin-top: 1.5rem;
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .main-col {
    flex: 999 1 35rem;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2.25rem;
  }
  h2 {
    margin: 0 0 1rem;
    font-size: 1.75rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
    gap: 1.5rem 1.375rem;
  }
  .tile {
    min-width: 0;
    container-type: inline-size;
    --cover-size: 100cqw;
  }
  aside {
    flex: 1 1 18rem;
    min-width: 16rem;
  }
  aside h2 {
    font-size: 1.375rem;
    margin-bottom: 0.75rem;
  }
  .panel {
    padding: 1.375rem;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.5rem 1rem;
    font-size: var(--text-sm);
  }
  dt {
    color: var(--text-muted);
  }
  dd {
    margin: 0;
  }
  .skeleton {
    min-height: calc(26rem - 5.5rem);
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 0.75rem;
    padding-bottom: 1.5rem;
  }
  .skeleton span {
    display: block;
    width: min(26rem, 80%);
    height: 3.5rem;
    border-radius: 8px;
    background: var(--raised);
  }
  .skeleton span:first-child {
    width: 14rem;
    height: 1.25rem;
  }
  .muted {
    color: var(--text-muted);
  }
  .error {
    color: var(--danger);
  }

  /* A phone: HiFiBerryOS style. No header photo: the name as a plain
     title, square black-and-white buttons, small capital section
     headings, no cards. */
  @media (max-width: 720px) {
    .hero {
      display: none;
    }
    .head,
    .skeleton {
      min-height: 0;
      padding-bottom: 0;
      margin-top: 0.5rem;
      color: var(--calm-text);
    }
    .meta {
      order: 2;
      margin-top: 0.375rem;
      color: var(--calm-muted);
      font-size: 0.8rem;
      text-shadow: none;
    }
    h1 {
      order: 1;
      margin: 0;
      font-size: 1.6rem;
      font-weight: 600;
      line-height: 1.15;
      letter-spacing: 0;
      text-shadow: none;
    }
    .actions {
      order: 3;
      margin-top: 1.25rem;
      gap: 0.625rem;
    }
    .actions button {
      height: 35px;
      padding: 0 1rem;
      border: none;
      border-radius: 0;
      background: var(--calm-raised);
      color: var(--calm-text);
      font-size: 0.8rem;
      font-weight: 600 !important;
    }
    .actions .primary {
      background: var(--calm-text);
      color: var(--calm-bg);
    }
    .actions :global(svg) {
      display: none;
    }
    .body {
      margin-top: 0.5rem;
      gap: 0.5rem;
    }
    .main-col {
      gap: 0;
    }
    h2,
    aside h2 {
      margin: 1.5rem 0 2px;
      font-family: var(--calm-font);
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--calm-muted);
    }
    .panel {
      padding: 0;
      border: none;
      border-radius: 0;
      background: none;
    }
    dl {
      grid-template-columns: 1fr auto;
      gap: 0;
      font-size: 1rem;
    }
    dt,
    dd {
      min-height: 46px;
      display: flex;
      align-items: center;
      border-bottom: 1px solid var(--calm-line);
    }
    dt {
      color: var(--calm-text);
    }
    dd {
      justify-content: flex-end;
      color: var(--calm-muted);
    }
    .skeleton span {
      border-radius: 0;
      height: 2rem;
    }
  }
</style>
