<!--
  Now Playing, full screen: large artwork, the track's details and every
  control. Opens from the
  bar. A modal <dialog>, so focus stays inside and Esc closes it.
  The queue joins it on the right in the queue pull request.
-->
<script lang="ts">
  import { app, clock } from "../app.svelte";
  import Icon from "./Icon.svelte";
  import PhoneNowPlaying from "./PhoneNowPlaying.svelte";
  import QueuePanel from "./QueuePanel.svelte";
  import Waveform from "./Waveform.svelte";
  import Transport from "./Transport.svelte";
  import Volume from "./Volume.svelte";

  let dialog: HTMLDialogElement;

  // A phone gets its own calm Now Playing (PhoneNowPlaying); the same
  // breakpoint as isPhone() and the one-column layout below.
  const phoneQuery = matchMedia("(max-width: 52em)");
  let phone = $state(phoneQuery.matches);
  $effect(() => {
    const update = () => (phone = phoneQuery.matches);
    phoneQuery.addEventListener("change", update);
    return () => phoneQuery.removeEventListener("change", update);
  });
  const s = $derived(app.status);
  /** A picture that failed to load (a 404 from the server): the
   *  placeholder shows instead of a broken image. */
  let brokenArt = $state("");
  const chips = $derived(s.details ? [...s.details.genres.slice(0, 2), s.details.quality].filter(Boolean) : []);
  const albumLine = $derived([s.album, s.details?.year ? String(s.details.year) : ""].filter(Boolean).join(" · "));
  const synced = $derived(
    s.sync.map((id) => app.server?.players.find((p) => p.id === id)?.name).filter((n): n is string => Boolean(n)),
  );
  // Ask the server for a larger size than the bar uses.
  const bigArt = $derived(s.art.replace("cover_300x300_o", "cover_800x800_o"));

  $effect(() => {
    if (app.nowPlayingOpen && !dialog.open) {
      dialog.showModal();
      // On a phone it often opens by itself (the first screen): focus the
      // screen, not its first button, so no focus ring shows on a button
      // nobody has touched. Tab still reaches every control.
      if (phone) dialog.focus();
    }
    else if (!app.nowPlayingOpen && dialog.open) dialog.close();
  });
</script>

<dialog
  bind:this={dialog}
  tabindex="-1"
  aria-labelledby="np-title"
  class:phone
  onclose={() => (app.nowPlayingOpen = false)}
>
  {#if phone}
    <PhoneNowPlaying onclose={() => dialog.close()} />
  {:else}
  <div class="np">
    <header>
      <button class="icon" aria-label="Close Now Playing" onclick={() => dialog.close()}>
        <Icon name="chevron" size={24} />
      </button>
      <p class="from">
        {#if s.album}Playing from <strong>{s.album}</strong>{:else}Now Playing{/if}
      </p>
      <button class="icon phone-queue" aria-label="Up next" onclick={() => { dialog.close(); location.hash = "#/queue"; }}>
        <Icon name="queue" size={22} />
      </button>
      <p class="player">
        <span class="glyph"><Icon name="speaker" size={16} /></span>
        {app.player?.name ?? ""}{#if synced.length}<span class="plus"> + {synced.join(", ")}</span>{/if}
      </p>
    </header>

    <div class="body">
      <div class="art">
        {#if s.art && brokenArt !== bigArt}
          <img
            src={bigArt}
            alt={s.album ? `Cover of ${s.album}` : "Album cover"}
            onerror={() => (brokenArt = bigArt)}
          />
        {:else}
          <Icon name="disc" size={72} />
        {/if}
      </div>

      <div class="info">
        <div class="titles">
          <h2 id="np-title" class="clamp" title={s.title}>{s.title || "Nothing playing"}</h2>
          {#if s.artist}<p class="artist clamp" title={s.artist}>{s.artist}</p>{/if}
          {#if albumLine}<p class="album clamp" title={albumLine}>{albumLine}</p>{/if}
          {#if chips.length}<p class="about">{chips.join(" · ")}</p>{/if}
        </div>
        <div class="time">
          <span class="clock">{clock(app.position)}</span>
          <Waveform
            value={app.position}
            max={s.duration}
            seed={s.trackId || s.title}
            label="Position"
            valueText="{clock(app.position)} of {clock(s.duration)}"
            bars={96}
            onchange={(x) => app.seek(x)}
          />
          <span class="clock end">{s.duration > 0 ? clock(s.duration) : ""}</span>
        </div>
        <div class="transport"><Transport size="lg" /></div>
        <div class="vol"><Volume /></div>
      </div>

      {#if app.nowPlayingOpen}
        <aside class="up-next"><QueuePanel variant="nowplaying" /></aside>
      {/if}
    </div>
  </div>
  {/if}
</dialog>

<style>
  /* Scrolls (on small screens) without a scrollbar, like the queue. */
  dialog {
    scrollbar-width: none;
  }
  dialog::-webkit-scrollbar {
    display: none;
  }
  dialog {
    width: 100vw;
    max-width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    margin: 0;
    padding: 0;
    border: none;
    /* The colours of the artwork (ambient.ts), with light text on them
       whatever the theme. */
    --text: #ffffff;
    --text-2: rgba(255, 255, 255, 0.86);
    --text-muted: rgba(255, 255, 255, 0.72);
    --border: rgba(255, 255, 255, 0.16);
    --border-strong: rgba(255, 255, 255, 0.3);
    --raised: rgba(255, 255, 255, 0.12);
    --hover: rgba(255, 255, 255, 0.1);
    --selected: rgba(255, 255, 255, 0.16);
    --play-bg: #ffffff;
    --play-fg: #111111;
    --accent: #ffffff;
    --on-accent: #111111;
    --accent-text: #ffffff;
    --playing: #ffffff;
    --focus: 0 0 0 2px #ffffff;
    background: linear-gradient(to bottom, var(--ambient), var(--ambient-deep));
    color: var(--text);
  }
  .time {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
  }
  .clock {
    flex: none;
    min-width: 2.75em;
    color: var(--text-muted);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }
  .end {
    text-align: right;
  }
  dialog:focus {
    outline: none;
    box-shadow: none;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.6);
  }
  .np {
    min-height: 100%;
    display: flex;
    flex-direction: column;
    padding: 1.5rem 3rem 2.5rem;
    padding-top: max(1.5rem, env(safe-area-inset-top));
  }
  header {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  .icon {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
  }
  .icon:hover {
    background: var(--hover);
  }
  .from {
    flex: 1;
    min-width: 0;
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
  }
  .from strong {
    color: var(--text);
    font-weight: 500;
  }
  .player {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
    max-width: 50%;
  }
  .glyph {
    color: var(--accent-text);
    flex: none;
  }
  .plus {
    color: var(--text-muted);
  }
  .body {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 3.5rem;
    margin-top: 1rem;
  }
  .art {
    flex: none;
    /* Never wider than what the title column (20rem) leaves. */
    width: min(46vh, 40vw, 32rem, 100vw - 29.5rem);
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    border-radius: var(--radius);
    overflow: hidden;
    background: rgba(0, 0, 0, 0.25);
    color: var(--text-muted);
  }
  .art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .up-next {
    flex: none;
    width: 20rem;
    align-self: stretch;
    /* The window less the padding (4rem), header and gap: 7rem was 12px
       too much, so the page scrolled by 12px whenever Up next showed. */
    max-height: calc(100dvh - 8rem);
    min-height: 0;
    display: flex;
  }
  .up-next :global(.queue) {
    /* Never wider than its column, however long a song's name is. */
    min-width: 0;
    width: 100%;
    flex: 1;
  }
  /* The Up next button in the header: only when Up next can't sit beside
     the cover (and on a phone). */
  .phone-queue {
    display: none;
  }
  /* Three columns (cover, title and controls, Up next) from 68em: the cover
     takes what the other two leave, 100vw minus padding, gaps and the two
     20rem columns (53rem), so the title column is never crushed. In em, so
     it moves with the browser's text size. */
  @media (min-width: 68em) and (max-width: 89.99em) {
    .art {
      width: min(46vh, 100vw - 53rem, 32rem);
    }
  }
  @media (min-width: 90em) {
    .art {
      width: min(46vh, 30vw, 32rem);
    }
    .up-next {
      width: 22rem;
    }
  }
  /* No room for three: cover and controls, and an Up next button. */
  @media (max-width: 67.99em) {
    .up-next {
      display: none;
    }
    .phone-queue {
      display: grid;
    }
  }
  .info {
    flex: 1;
    /* Room for the title and the controls in one row, never crushed. */
    min-width: 20rem;
    max-width: 40rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }
  /* A very long name can't stretch the page: a few lines, then "…", with
     the whole of it on hover. */
  .clamp {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
  h2.clamp {
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }
  h2 {
    margin: 0;
    font-size: var(--text-xl);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .artist {
    margin: 0.375rem 0 0;
    font-size: var(--text-lg);
    font-weight: 400;
  }
  .album {
    margin: 0.25rem 0 0;
    color: var(--text-muted);
  }
  .about {
    margin: 0.25rem 0 0;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .transport {
    display: flex;
  }
  .vol {
    width: min(16rem, 100%);
  }

  /* One column (cover above the controls) where two would not fit. */
  @media (max-width: 52em) {
    .np {
      padding: 1rem 1.5rem 1.75rem;
      padding-top: max(1rem, env(safe-area-inset-top));
    }
    .player {
      display: none;
    }
    .phone-queue {
      display: grid;
    }
    .from {
      text-align: center;
    }
    .body {
      flex-direction: column;
      align-items: stretch;
      gap: 1.25rem;
    }
    .art {
      width: 100%;
      max-width: 26rem;
      align-self: center;
    }
    .info {
      min-width: 0;
    }
    h2 {
      font-size: 1.875rem;
    }
    .artist {
      font-size: 1.0625rem;
      margin-top: 0.125rem;
    }
    .transport {
      justify-content: center;
    }
    .vol {
      width: 100%;
    }
  }
</style>
