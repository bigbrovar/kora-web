<!--
  One album: big cover over a blurred copy of itself, play buttons, the
  songs (grouped by disc), credits from the file tags, and more albums by
  the same artist.
-->
<script lang="ts">
  import { app, clock } from "../app.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import Cover from "../components/Cover.svelte";
  import Icon from "../components/Icon.svelte";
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

  // ------------------------------------------------ the song menu (one, shared)
  let menu: HTMLElement;
  let menuFor = $state<{ t: Item; index: number } | null>(null);
  let menuPos = $state({ top: 0, left: 0 });

  function openMenu(e: MouseEvent, t: Item, index: number) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    menuFor = { t, index };
    const width = 220;
    menuPos = {
      left: Math.max(8, Math.min(r.right - width, innerWidth - width - 8)),
      top: r.bottom + 4 + 160 > innerHeight ? r.top - 4 - 156 : r.bottom + 4,
    };
    menu.showPopover();
    requestAnimationFrame(() => menu.querySelector("button")?.focus());
  }

  function menuAction(kind: "from" | "insert" | "add") {
    const m = menuFor;
    menu.hidePopover();
    if (!m || !album) return;
    if (kind === "from") void app.play(album, "load", m.index, m.t.title);
    else void app.play(m.t, kind);
  }

  function menuKeys(e: KeyboardEvent) {
    const items = [...menu.querySelectorAll("button")];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") items[(i + 1) % items.length].focus();
    else if (e.key === "ArrowUp") items[(i - 1 + items.length) % items.length].focus();
    else return;
    e.preventDefault();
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
            <div class="more-grid">
              {#each more as m (m.id)}<div class="mini"><AlbumCard album={m} /></div>{/each}
            </div>
          </section>
        {/if}
      </aside>
    </div>
  {/if}
</div>

<div
  bind:this={menu}
  popover
  role="menu"
  aria-label={menuFor ? `Actions for ${menuFor.t.title}` : "Song actions"}
  class="song-menu"
  style="top: {menuPos.top}px; left: {menuPos.left}px"
  tabindex="-1"
  onkeydown={menuKeys}
>
  <button role="menuitem" onclick={() => menuAction("from")}><Icon name="play" size={16} />Play from here</button>
  <button role="menuitem" onclick={() => menuAction("insert")}><Icon name="next" size={16} />Play next</button>
  <button role="menuitem" onclick={() => menuAction("add")}><Icon name="list" size={16} />Add to queue</button>
</div>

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

  .song-menu {
    position: fixed;
    margin: 0;
    width: 13.75rem;
    padding: 0.375rem;
    border: 1px solid var(--border-strong);
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
  }
  .song-menu button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: none;
    border-radius: 8px;
    background: none;
    text-align: left;
  }
  .song-menu button:hover,
  .song-menu button:focus-visible {
    background: var(--hover);
    box-shadow: none;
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

  @media (max-width: 720px) {
    .head {
      gap: 1.25rem;
    }
    .cover {
      width: min(16rem, 70vw);
    }
    .info {
      min-width: 0;
      flex-basis: 100%;
    }
    .body {
      margin-top: 1.75rem;
    }
    .song {
      gap: 0.75rem;
      padding: 0.375rem 0.5rem;
    }
    .skeleton {
      flex-direction: column;
      align-items: flex-start;
    }
    .sk-cover {
      width: min(16rem, 70vw);
    }
    .sk-lines span {
      width: min(18rem, 80vw);
    }
  }
</style>
