<!--
  One saved playlist: Play, Shuffle and Add to queue, then its songs. A
  song plays the playlist from there; its menu plays just that song next,
  adds it, or opens its album.
-->
<script lang="ts">
  import { app, clock } from "../app.svelte";
  import CollectionHeader from "../components/CollectionHeader.svelte";
  import Cover from "../components/Cover.svelte";
  import Icon from "../components/Icon.svelte";
  import SongMenu from "../components/SongMenu.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";
  import type { Item } from "../lms";
  import { Paged } from "../paged.svelte";

  let { id }: { id: string } = $props();

  // The page is rebuilt for each playlist (App keys it by id), so id is fixed.
  // svelte-ignore state_referenced_locally
  const playlistId = id;
  // "playlists" can't look up one playlist; "playlists tracks" says its name.
  let title = $state("");
  const songs = new Paged(async (start, count) => {
    const r = await app.lms.library.playlistTracks(playlistId, start, count);
    if (r.title) title = r.title;
    return r;
  });

  const playlist = $derived<Item | null>(
    title ? { kind: "playlist", id: playlistId, title, subtitle: "", art: "", playable: true, browsable: true, extra: {} } : null,
  );
  const notFound = $derived(songs.count === 0 && !title);
  const arts = $derived(songs.items.slice(0, 40).map((t) => t?.art.replace("cover_100x100_o", "cover_300x300_o") ?? ""));
  const meta = $derived(
    ["Playlist", songs.count > 0 ? `${songs.count.toLocaleString()} ${songs.count === 1 ? "song" : "songs"}` : ""].filter(Boolean).join(" · "),
  );

  function playFrom(t: Item) {
    if (playlist) void app.play(playlist, "load", Number(t.extra.index), t.title);
  }

  let menu: SongMenu;
  function openMenu(e: MouseEvent, t: Item) {
    const albumId = String(t.extra.albumId || "");
    menu.open(e.currentTarget as HTMLElement, t.title, [
      { label: "Play from here", icon: "play", run: () => playFrom(t) },
      { label: "Play next", icon: "next", run: () => app.play(t, "insert") },
      { label: "Add to queue", icon: "list", run: () => app.play(t, "add") },
      ...(albumId ? [{ label: "Go to album", icon: "disc", run: () => (location.hash = `#/album/${albumId}`) }] : []),
    ]);
  }
</script>

{#if songs.error && !title}
  <p class="error" role="alert">Couldn't load this playlist: {songs.error}</p>
{:else if notFound}
  <p class="muted">This playlist isn't on your music server any more. It may have been deleted or renamed.</p>
{:else}
  <CollectionHeader item={playlist} {meta} {arts} icon="list" label="playlist" />
  <section class="songs" aria-labelledby="h-songs">
    <h2 id="h-songs" class="sr-only">Songs</h2>
    {#if songs.error}
      <p class="error" role="alert">
        Couldn't load all the songs: {songs.error}
        <button class="retry" onclick={() => songs.reset()}>Try again</button>
      </p>
    {:else if songs.count === 0}
      <p class="muted">This playlist is empty.</p>
    {/if}
    <VirtualGrid source={songs} list label="Songs">
      {#snippet item(t)}
        {@const current = app.status.trackId === t.id}
        <div class="song" class:current>
          <button class="play-from" aria-current={current ? "true" : undefined} title="Play from {t.title}" onclick={() => playFrom(t)}>
            <span class="art"><Cover src={t.art} /></span>
            <span class="names">
              <span class="title">{t.title}</span>
              <span class="sub">{t.subtitle}</span>
            </span>
            <span class="time">{Number(t.extra.duration) ? clock(Number(t.extra.duration)) : ""}</span>
          </button>
          <button class="more" aria-label="More for {t.title}" aria-haspopup="menu" onclick={(e) => openMenu(e, t)}>
            <Icon name="more" size={18} />
          </button>
        </div>
      {/snippet}
    </VirtualGrid>
  </section>
{/if}

<SongMenu bind:this={menu} />

<style>
  .songs {
    position: relative;
    z-index: 1;
    margin-top: 2.25rem;
    max-width: 56rem;
  }
  .song {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    border-radius: 8px;
  }
  .song:hover {
    background: var(--hover);
  }
  .play-from {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: grid;
    grid-template-columns: 2.75rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 1rem;
    padding: 0 0.5rem;
    border: none;
    border-radius: 8px;
    background: none;
    text-align: left;
  }
  .art :global(.cover) {
    border-radius: 4px;
  }
  .names {
    display: flex;
    flex-direction: column;
    min-width: 0;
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
  .current .title {
    color: var(--playing);
  }
  .sub,
  .time {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .time {
    font-variant-numeric: tabular-nums;
  }
  .more {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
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
</style>
