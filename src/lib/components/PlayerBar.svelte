<!--
  The player bar along the bottom, the same at every size: the cover and
  the song (one button that opens Now Playing) and play/pause. With room
  it adds previous, next, the time bar, the queue and volume; on a phone
  it has the menu button and a thin progress line on top instead.
-->
<script lang="ts">
  import { app, clock } from "../app.svelte";
  import Icon from "./Icon.svelte";
  import Waveform from "./Waveform.svelte";
  import Transport from "./Transport.svelte";
  import Volume from "./Volume.svelte";

  const s = $derived(app.status);
  /** A picture that failed to load (a 404 from the server): the
   *  placeholder shows instead of a broken image. */
  let brokenArt = $state("");
  const progress = $derived(s.duration > 0 ? Math.min(100, (app.position / s.duration) * 100) : 0);
  const playing = $derived(s.mode === "play");

  // A column beside the page when there's room for it, else its own page.
  function openQueue() {
    if (matchMedia("(max-width: 1100px)").matches) location.hash = "#/queue";
    else app.toggleQueue();
  }
</script>

<footer class="bar" aria-label="Player">
  <div class="progress" style="--p: {progress}%" aria-hidden="true"></div>

  <!-- Named by what it shows, after "Open Now Playing:", so speech
       control users can say any word they see on it. -->
  <button class="track" onclick={() => (app.nowPlayingOpen = true)} title="Open Now Playing">
    <span class="sr-only">Open Now Playing:</span>
    <span class="art">
      {#if s.art && brokenArt !== s.art}
        <img src={s.art} alt="" width="60" height="60" onerror={() => (brokenArt = s.art)} />
      {:else}<Icon name="disc" size={24} />{/if}
    </span>
    <span class="meta">
      <span class="title" class:on={!!s.title}>{s.title || (s.count ? "" : "Nothing playing")}</span>
      <span class="artist">{[s.artist, s.album].filter(Boolean).join(" · ")}</span>
    </span>
  </button>

  <div class="center">
    <Transport />
    <div class="seek">
      <span class="clock">{clock(app.position)}</span>
      <Waveform
        value={app.position}
        max={s.duration}
        seed={s.trackId || s.title}
        label="Position"
        valueText="{clock(app.position)} of {clock(s.duration)}"
        bars={80}
        onchange={(x) => app.seek(x)}
      />
      <span class="clock end">{s.duration > 0 ? clock(s.duration) : ""}</span>
    </div>
  </div>

  <div class="right">
    <button
      class="icon queue-toggle"
      aria-label="Queue"
      aria-pressed={app.queueOpen}
      title={app.queueOpen ? "Hide the queue" : "Show the queue"}
      onclick={openQueue}
    >
      <Icon name="queue" size={20} />
    </button>
    <Volume />
  </div>

  <div class="compact">
    <button class="icon" aria-label={playing ? "Pause" : "Play"} disabled={!s.count} onclick={() => app.togglePlay()}>
      <Icon name={playing ? "pause" : "play"} size={24} />
    </button>
    <button
      class="icon"
      popovertarget="phone-menu"
      aria-label={app.phoneMenuOpen ? "Close menu" : "Menu"}
      aria-expanded={app.phoneMenuOpen}
    >
      <Icon name={app.phoneMenuOpen ? "close" : "menu"} size={24} />
    </button>
  </div>
</footer>

<style>
  .bar {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr);
    align-items: center;
    gap: 1.5rem;
    min-height: 4.5rem;
    padding: 0.5rem 1.5rem;
    padding-bottom: max(0.5rem, env(safe-area-inset-bottom));
    background: rgba(0, 0, 0, 0.22);
  }
  .progress {
    display: none;
  }
  .track {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    min-width: 0;
    padding: 0.375rem;
    margin: -0.375rem;
    border: none;
    border-radius: var(--radius);
    background: none;
    text-align: left;
  }
  .track:hover {
    background: var(--hover);
  }
  .art {
    flex: none;
    width: 48px;
    height: 48px;
    display: grid;
    place-items: center;
    border-radius: 4px;
    overflow: hidden;
    background: var(--raised);
    color: var(--text-muted);
  }
  .art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .title,
  .artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    font-weight: 600;
  }
  /* The one accent: this is what is playing. */
  .title.on {
    color: var(--playing);
  }
  .artist {
    font-size: var(--text-sm);
    color: var(--text-muted);
  }
  .seek :global(.time) {
    font-size: var(--text-xs);
  }
  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.125rem;
    min-width: 0;
  }
  .seek {
    --wave-height: 1.75rem;
    width: 100%;
    max-width: 36rem;
    display: flex;
    align-items: center;
    gap: 0.625rem;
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
  .right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.75rem;
  }
  .queue-toggle {
    flex: none;
    color: var(--text-2);
  }
  .queue-toggle[aria-pressed="true"] {
    color: var(--accent-text);
    background: var(--selected);
  }
  .right :global(.volume) {
    width: min(11rem, 100%);
  }
  .compact {
    display: none;
  }
  .icon {
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
  }
  .icon:hover:not(:disabled) {
    background: var(--hover);
  }
  .icon:disabled {
    opacity: 0.4;
  }

  @media (max-width: 720px) {
    .bar {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.25rem;
      min-height: 4rem;
      padding: 0 0.5rem 0 1.25rem;
      padding-bottom: env(safe-area-inset-bottom);
    }
    .track {
      min-height: 4rem;
      border-radius: 0;
    }
    .track:hover {
      background: none;
    }
    .center,
    .right {
      display: none;
    }
    .compact {
      display: flex;
    }
    .progress {
      display: block;
      position: absolute;
      inset: -1px 0 auto 0;
      height: 2px;
      background: linear-gradient(to right, var(--text) var(--p), transparent var(--p));
    }
    .art {
      width: 40px;
      height: 40px;
    }
  }
</style>
