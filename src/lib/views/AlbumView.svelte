<!--
  One album: big cover over a blurred copy of itself, play buttons, the
  songs (grouped by disc), credits from the file tags, and more albums by
  the same artist.
-->
<script lang="ts">
  import { app, clock } from "../app.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import Rows from "../components/Rows.svelte";
  import { phone } from "../phone.svelte";
  import Cover from "../components/Cover.svelte";
  import Icon from "../components/Icon.svelte";
  import SongMenu from "../components/SongMenu.svelte";
  import { albumCredits, type Item, type Roles, type TrackDetails } from "../lms";

  let { id }: { id: string } = $props();

  let album = $state<Item | null>(null);
  let tracks = $state<Item[]>([]);
  let more = $state<Item[]>([]);
  let loading = $state(true);
  let error = $state("");
  let notFound = $state(false);

  $effect(() => {
    const albumId = id;
    loading = true;
    error = "";
    notFound = false;
    album = null;
    tracks = [];
    more = [];
    const lib = app.lms.library;
    Promise.all([lib.album(albumId), lib.albumTracks(albumId)])
      .then(async ([a, t]) => {
        if (albumId !== id) return;
        if (!a) {
          notFound = true;
          return;
        }
        album = a;
        tracks = t;
        const artistId = String(a.extra.artistId || "");
        if (artistId) {
          const r = await lib.albums(0, 7, { artistId, sort: "yearalbum" });
          if (albumId === id) more = r.items.filter((x) => x.id !== albumId).slice(0, 6);
        }
      })
      .catch((e: Error) => (error = e.message))
      .finally(() => (loading = false));
  });

  const discs = $derived.by(() => {
    const groups = new Map<number, { t: Item; index: number }[]>();
    tracks.forEach((t, index) => {
      const d = Number(t.extra.disc) || 1;
      if (!groups.has(d)) groups.set(d, []);
      groups.get(d)!.push({ t, index });
    });
    return [...groups.entries()].map(([disc, rows]) => ({ disc, rows }));
  });
  const totalMinutes = $derived(Math.round(tracks.reduce((n, t) => n + Number(t.extra.duration || 0), 0) / 60));
  const details = $derived(tracks.map((t) => t.extra.details as TrackDetails | undefined).filter(Boolean) as TrackDetails[]);
  const genres = $derived([...new Set(details.flatMap((d) => d.genres))].slice(0, 3));
  const quality = $derived(details[0]?.quality ?? "");
  const credits = $derived(albumCredits(tracks));
  const meta = $derived(
    [album?.extra.year ? String(album.extra.year) : "", tracks.length ? `${tracks.length} songs` : "", totalMinutes ? `${totalMinutes} min` : ""]
      .filter(Boolean)
      .join(" · "),
  );
  /* Genres and the file quality: a second quiet line. */
  const about = $derived([...genres, quality].filter(Boolean).join(" · "));
  const bigArt = $derived(album?.art.replace("cover_300x300_o", "cover_600x600_o") ?? "");

  function guests(t: Item): string {
    const r = (t.extra.roles as Roles | undefined)?.trackartist;
    return r?.length ? `with ${r.join(", ")}` : "";
  }

  let menu: SongMenu;

  /* One main action (Play); the rest sits behind "...". */
  function openAlbumMenu(e: MouseEvent) {
    if (!album) return;
    const a = album;
    menu.open(e.currentTarget as HTMLElement, a.title, [
      { label: "Play next", icon: "next", run: () => app.play(a, "insert") },
      { label: "Add to queue", icon: "list", run: () => app.play(a, "add") },
      { label: "Shuffle", icon: "shuffle", run: () => app.shufflePlay(a) },
    ]);
  }

  function openMenu(e: MouseEvent, t: Item, index: number) {
    menu.open(e.currentTarget as HTMLElement, t.title, [
      { label: "Play from here", icon: "play", run: () => album && app.play(album, "load", index, t.title) },
      { label: "Play next", icon: "next", run: () => app.play(t, "insert") },
      { label: "Add to queue", icon: "list", run: () => app.play(t, "add") },
    ]);
  }
</script>


<div class="page" class:loaded={!!album}>
  {#if loading && !album}
    <div class="skeleton" aria-busy="true" aria-label="Loading album">
      <div class="sk-cover"></div>
      <div class="sk-lines"><span></span><span></span><span></span></div>
    </div>
  {:else if notFound}
    <p class="muted">This album isn't on your music server any more. It may have been removed in a rescan.</p>
  {:else if error}
    <p class="error" role="alert">Couldn't load this album: {error}</p>
  {:else if album}
    <header class="head">
      <div class="cover"><Cover src={bigArt} alt="Cover of {album.title}" /></div>
      <div class="info">
        <h1>{album.title}</h1>
        {#if album.subtitle}
          {#if album.extra.artistId}
            <a class="artist" href="#/artist/{album.extra.artistId}">{album.subtitle}</a>
          {:else}<p class="artist">{album.subtitle}</p>{/if}
        {/if}
        <p class="meta">{meta}</p>
        {#if about}<p class="meta">{about}</p>{/if}
        <div class="actions">
          <button class="primary" onclick={() => album && app.play(album)}><Icon name="play" size={18} />Play</button>
          <button class="secondary" aria-label="More for {album.title}" aria-haspopup="menu" onclick={openAlbumMenu}>
            <Icon name="more" size={20} />
          </button>
        </div>
      </div>
    </header>

    <div class="body">
      <div class="songs">
        {#each discs as d (d.disc)}
          {#if discs.length > 1}<h2 class="disc">Disc {d.disc}</h2>{/if}
          <ol aria-label={discs.length > 1 ? `Disc ${d.disc}` : "Songs"}>
            {#each d.rows as { t, index } (t.id)}
              {@const current = app.status.trackId === t.id}
              {@const guest = guests(t)}
              <li class:current>
                <button
                  class="song"
                  aria-current={current ? "true" : undefined}
                  title="Play from {t.title}"
                  onclick={() => album && app.play(album, "load", index, t.title)}
                >
                  <span class="num">
                    {#if current}
                      <span class="eq" class:paused={app.status.mode !== "play"} aria-label="Now playing"><i></i><i></i><i></i></span>
                    {:else}{t.extra.tracknum || index + 1}{/if}
                  </span>
                  <span class="names">
                    <span class="title">{t.title}</span>
                    {#if guest}<span class="guest">{guest}</span>{/if}
                  </span>
                  <span class="time">{clock(Number(t.extra.duration))}</span>
                </button>
                <button class="more" aria-label="More for {t.title}" aria-haspopup="menu" onclick={(e) => openMenu(e, t, index)}>
                  <Icon name="more" size={18} />
                </button>
              </li>
            {/each}
          </ol>
        {/each}
      </div>

      <aside>
        {#if credits.length}
          <section class="panel" aria-labelledby="h-credits">
            <h2 id="h-credits">Credits</h2>
            <dl>
              {#each credits as c (c.role)}
                <dt>{c.role}</dt>
                <dd>{c.names.join(", ")}</dd>
              {/each}
            </dl>
            <p class="note">From the tags in your music files.</p>
          </section>
        {/if}
        {#if more.length}
          <section aria-labelledby="h-more">
            <h2 id="h-more">More by {album.subtitle}</h2>
            {#if album.extra.artistId}<a class="all-by" href="#/artist/{album.extra.artistId}">See all</a>{/if}
            {#if phone.on}
              <Rows items={more.map((m) => ({ ...m, subtitle: m.extra.year ? String(m.extra.year) : "" }))} />
            {:else}
            <div class="more-grid">
              {#each more as m (m.id)}<div class="mini"><AlbumCard album={m} /></div>{/each}
            </div>
            {/if}
          </section>
        {/if}
      </aside>
    </div>
  {/if}
</div>

<SongMenu bind:this={menu} />

<style>
  /* One layout that reflows. Wide: the cover, names and Play in a left
     column that stays put, the songs beside it. Narrow: a small cover
     beside the names, then Play, then the songs. */
  .head {
    display: grid;
    grid-template-columns: 7.5rem minmax(0, 1fr);
    gap: 0.125rem 1rem;
    align-items: end;
    margin-top: 0.5rem;
  }
  .cover :global(.cover) {
    border-radius: 6px;
  }
  /* The names sit beside the cover; Play goes under both. */
  .info {
    display: contents;
  }
  h1,
  .artist,
  .meta {
    grid-column: 2;
  }
  .cover {
    grid-row: 1 / span 4;
    align-self: end;
  }
  h1 {
    margin: 0;
    font-size: var(--text-lg);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .artist {
    margin: 0;
    color: var(--text);
    text-decoration: none;
  }
  a.artist:hover {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .meta {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .actions {
    grid-column: 1 / -1;
    display: flex;
    gap: 0.625rem;
    margin-top: 1rem;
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

  .body {
    margin-top: 1rem;
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }
  .disc,
  aside h2 {
    margin: 1.25rem 0 0.25rem;
    font-size: var(--text-sm);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--text-muted);
  }
  .disc:first-child {
    margin-top: 0;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--border);
  }
  .song {
    flex: 1;
    min-width: 0;
    min-height: 3rem;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.25rem 0;
    border: none;
    background: none;
    text-align: left;
  }
  .num {
    width: 1.5rem;
    flex: none;
    color: var(--text-muted);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }
  .names {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .title,
  .guest {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .current .title,
  .current .num {
    color: var(--playing);
  }
  .current .title {
    font-weight: 600;
  }
  .guest,
  .time {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .time {
    font-variant-numeric: tabular-nums;
  }
  .more {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    margin-right: -0.625rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: var(--radius);
    background: none;
    color: var(--text-muted);
  }
  .more:hover {
    background: var(--hover);
    color: var(--text);
  }
  /* Three bars that move while playing, still when paused. */
  .eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 14px;
  }
  .eq i {
    width: 3px;
    height: 100%;
    background: var(--playing);
    animation: eq 0.9s ease-in-out infinite;
  }
  .eq i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .eq i:nth-child(3) {
    animation-delay: -0.6s;
  }
  .eq.paused i {
    animation: none;
    height: 60%;
  }
  @keyframes eq {
    0%,
    100% {
      height: 30%;
    }
    50% {
      height: 100%;
    }
  }

  aside {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }
  aside h2 {
    margin-top: 0;
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.375rem 1rem;
    font-size: var(--text-sm);
  }
  dt {
    color: var(--text-muted);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .note {
    margin: 0.5rem 0 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .all-by {
    display: none;
  }
  .more-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(7.5rem, 1fr));
    gap: 1rem;
  }
  .mini {
    min-width: 0;
    /* The play button needs to know the cover's size. */
    container-type: inline-size;
    --cover-size: 100cqw;
  }

  .skeleton {
    display: flex;
    gap: 1rem;
    align-items: flex-end;
    margin-top: 0.5rem;
  }
  .sk-cover {
    width: 7.5rem;
    aspect-ratio: 1;
    border-radius: 6px;
    background: var(--raised);
  }
  .sk-lines {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .sk-lines span {
    display: block;
    width: min(14rem, 50vw);
    height: 1rem;
    border-radius: 4px;
    background: var(--raised);
  }
  .muted {
    color: var(--text-muted);
  }
  .error {
    color: var(--danger);
  }

  /* Room for two columns. */
  @media (min-width: 64rem) {
    .page.loaded {
      display: grid;
      grid-template-columns: 18.75rem minmax(0, 45rem);
      gap: 3.5rem;
      align-items: start;
      margin-top: 0.5rem;
    }
    .head {
      position: sticky;
      top: 0;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 0.25rem;
      margin-top: 0;
    }
    .cover {
      align-self: stretch;
      margin-bottom: 1rem;
    }
    h1 {
      font-size: var(--text-xl);
    }
    .artist {
      font-size: var(--text-lg);
    }
    .actions {
      margin-top: 1rem;
    }
    .body {
      margin-top: 0;
    }
  }
</style>
