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
    ["Album", album?.extra.year ? String(album.extra.year) : "", tracks.length ? `${tracks.length} songs` : "", totalMinutes ? `${totalMinutes} min` : ""]
      .filter(Boolean)
      .join(" · "),
  );
  const bigArt = $derived(album?.art.replace("cover_300x300_o", "cover_600x600_o") ?? "");

  function guests(t: Item): string {
    const r = (t.extra.roles as Roles | undefined)?.trackartist;
    return r?.length ? `with ${r.join(", ")}` : "";
  }

  let menu: SongMenu;

  function openMenu(e: MouseEvent, t: Item, index: number) {
    menu.open(e.currentTarget as HTMLElement, t.title, [
      { label: "Play from here", icon: "play", run: () => album && app.play(album, "load", index, t.title) },
      { label: "Play next", icon: "next", run: () => app.play(t, "insert") },
      { label: "Add to queue", icon: "list", run: () => app.play(t, "add") },
    ]);
  }
</script>

{#if album}
  <div class="backdrop" aria-hidden="true">
    <img src={album.art} alt="" />
  </div>
{/if}

<div class="page">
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
        <p class="meta">{meta}</p>
        <h1>{album.title}</h1>
        {#if album.subtitle}
          {#if album.extra.artistId}
            <a class="artist" href="#/artist/{album.extra.artistId}">{album.subtitle}</a>
          {:else}<p class="artist">{album.subtitle}</p>{/if}
        {/if}
        {#if genres.length || quality}
          <ul class="chips" aria-label="About this album">
            {#each genres as g (g)}<li>{g}</li>{/each}
            {#if quality}<li class="quality">{quality}</li>{/if}
          </ul>
        {/if}
        <div class="actions">
          <button class="primary" onclick={() => album && app.play(album)}><Icon name="play" size={18} />Play</button>
          <button class="secondary" onclick={() => album && app.play(album, "insert")}>Play next</button>
          <button class="secondary" onclick={() => album && app.play(album, "add")}>Add to queue</button>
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
  /* The blurred cover behind the top of the page. */
  .backdrop {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 34rem;
    overflow: hidden;
    pointer-events: none;
    z-index: 0;
  }
  .backdrop img {
    position: absolute;
    left: -10%;
    top: -40%;
    width: 120%;
    height: 160%;
    object-fit: cover;
    filter: blur(70px) saturate(1.15);
    opacity: 0.5;
  }
  .backdrop::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(to bottom, transparent 55%, var(--bg)),
      color-mix(in srgb, var(--bg) 35%, transparent);
  }
  .page {
    position: relative;
    z-index: 1;
  }
  .head {
    display: flex;
    gap: 2.5rem;
    align-items: flex-end;
    flex-wrap: wrap;
    margin-top: 1rem;
  }
  .cover {
    width: 18.75rem;
    flex: none;
    box-shadow: 0 24px 50px rgba(0, 0, 0, 0.35);
    border-radius: 10px;
  }
  .cover :global(.cover) {
    border-radius: 10px;
  }
  .info {
    flex: 1;
    min-width: 18rem;
  }
  .meta {
    margin: 0;
    color: var(--text-2);
    font-size: var(--text-sm);
  }
  h1 {
    margin: 0.375rem 0 0.25rem;
    font-size: clamp(2.25rem, 4.2vw, 3.75rem);
    line-height: 1.05;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }
  .artist {
    display: inline-block;
    margin: 0;
    font-size: 1.25rem;
    font-weight: 500;
    color: var(--text);
    text-decoration: none;
  }
  a.artist:hover {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .chips {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin: 0.875rem 0 0;
    padding: 0;
  }
  .chips li {
    padding: 0.25rem 0.75rem;
    /* Mixed from the text colour so it shows on any blurred cover. */
    border: 1px solid color-mix(in srgb, var(--text) 28%, transparent);
    border-radius: 999px;
    color: var(--text-2);
    font-size: var(--text-xs);
  }
  .chips .quality {
    border-color: transparent;
    background: var(--raised);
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
    padding: 0 1.25rem;
    border-radius: 999px;
    font-weight: 500;
  }
  .primary {
    padding: 0 1.625rem !important;
    border: none;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600 !important;
  }
  .primary:hover {
    filter: brightness(1.06);
  }
  .secondary {
    border: 1px solid color-mix(in srgb, var(--text) 32%, transparent);
    background: color-mix(in srgb, var(--bg) 25%, transparent);
  }
  .secondary:hover {
    background: var(--hover);
  }

  .body {
    display: flex;
    gap: 3rem;
    margin-top: 2.5rem;
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .songs {
    flex: 999 1 35rem;
    min-width: 0;
  }
  .disc {
    margin: 1.25rem 0 0.5rem 0.75rem;
    font-family: var(--font);
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text-muted);
    letter-spacing: 0;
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
    min-height: 3.25rem;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.375rem 0.75rem;
    border: none;
    border-radius: 8px;
    background: none;
    text-align: left;
  }
  .num {
    width: 1.75rem;
    flex: none;
    text-align: right;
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
  .current .title {
    color: var(--accent-text);
    font-weight: 600;
  }
  .guest {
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
    background: var(--accent-text);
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
    flex: 1 1 18rem;
    min-width: 16rem;
    display: flex;
    flex-direction: column;
    gap: 1.75rem;
  }
  aside h2 {
    margin: 0 0 0.75rem;
    font-size: 1.375rem;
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
    overflow-wrap: anywhere;
  }
  .note {
    margin: 0.75rem 0 0;
    color: var(--text-muted);
    font-size: var(--text-xs);
  }
  .all-by {
    display: inline-block;
    margin: -0.375rem 0 0.75rem;
    color: var(--accent-text);
    font-size: var(--text-sm);
  }
  .more-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
  }
  .mini {
    min-width: 0;
    /* The play button needs to know the cover's size: a third of the row. */
    container-type: inline-size;
    --cover-size: 100cqw;
  }

  .skeleton {
    display: flex;
    gap: 2.5rem;
    align-items: flex-end;
    margin-top: 1rem;
  }
  .sk-cover {
    width: 18.75rem;
    aspect-ratio: 1;
    border-radius: 10px;
    background: var(--raised);
  }
  .sk-lines {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .sk-lines span {
    display: block;
    width: 22rem;
    height: 1.25rem;
    border-radius: 6px;
    background: var(--raised);
  }
  .sk-lines span:nth-child(2) {
    height: 3rem;
  }
  .muted {
    color: var(--text-muted);
  }
  .error {
    color: var(--danger);
  }

  /* A phone: HiFiBerryOS style (the option B mockup). A small square cover
     beside the title, square black-and-white buttons, 46px rows with
     hairlines, no blurred backdrop, no cards. */
  @media (max-width: 720px) {
    .backdrop {
      display: none;
    }
    .head {
      flex-wrap: nowrap;
      align-items: flex-end;
      gap: 1rem;
      margin-top: 0.5rem;
      display: grid;
      grid-template-columns: 100px minmax(0, 1fr);
    }
    .cover {
      width: 100px;
      border-radius: 0;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
    }
    .cover :global(.cover) {
      border-radius: 0;
    }
    /* The text sits beside the cover; chips and buttons go under both. */
    .info {
      display: contents;
    }
    .meta,
    h1,
    .artist {
      grid-column: 2;
    }
    .meta {
      align-self: end;
      order: 3;
      color: var(--calm-muted);
      font-size: 0.8rem;
    }
    h1 {
      order: 1;
      margin: 0;
      font-size: 1.6rem;
      font-weight: 600;
      line-height: 1.15;
      letter-spacing: 0;
    }
    .artist {
      order: 2;
      font-size: 1rem;
      font-weight: 600;
    }
    .cover {
      grid-row: 1 / span 3;
      align-self: end;
    }
    .chips,
    .actions {
      grid-column: 1 / -1;
      order: 4;
    }
    .chips {
      margin-top: 0.25rem;
      gap: 0.375rem;
    }
    .chips li {
      padding: 0.125rem 0.5rem;
      border: none;
      border-radius: 0;
      background: var(--calm-raised);
      color: var(--calm-muted);
    }
    .actions {
      margin-top: 0.25rem;
      gap: 0.625rem;
    }
    .actions button {
      height: 35px;
      padding: 0 1rem !important;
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
      margin-top: 1.5rem;
      gap: 1.75rem;
    }
    .disc,
    aside h2 {
      margin: 1.5rem 0 2px;
      font-family: var(--calm-font);
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--calm-muted);
    }
    li {
      border-radius: 0;
      border-bottom: 1px solid var(--calm-line);
    }
    li:hover,
    li.current {
      background: none;
    }
    .song {
      min-height: 46px;
      gap: 0.75rem;
      padding: 0;
      border-radius: 0;
    }
    .num {
      width: 1.375rem;
      text-align: left;
      color: var(--calm-muted);
    }
    .current .title {
      color: var(--calm-text);
      font-weight: 600;
    }
    .eq i {
      background: var(--calm-text);
    }
    .time,
    .guest {
      color: var(--calm-muted);
    }
    .more {
      margin-right: -0.5rem;
      border-radius: 0;
    }
    aside {
      gap: 0.5rem;
    }
    .panel {
      padding: 0;
      border: none;
      border-radius: 0;
      background: none;
    }
    dl {
      gap: 0;
      grid-template-columns: minmax(0, 1fr);
    }
    dt {
      padding-top: 0.625rem;
      color: var(--calm-muted);
      font-size: 0.8rem;
    }
    dd {
      padding-bottom: 0.625rem;
      border-bottom: 1px solid var(--calm-line);
      font-size: 1rem;
    }
    .all-by {
      display: none;
    }
    .skeleton {
      flex-direction: row;
      gap: 1rem;
    }
    .sk-cover {
      width: 100px;
      border-radius: 0;
    }
    .sk-lines span {
      width: min(12rem, 50vw);
      border-radius: 0;
    }
  }
</style>
