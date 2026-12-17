<!--
  The now-playing bar along the bottom. The artwork and titles are one
  button that opens the Now Playing sheet. On a phone the bar shrinks to
  artwork, titles, play/pause and next, with a thin progress line on top;
  the sheet has the rest.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";
  import Seek from "./Seek.svelte";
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
      <span class="title">{s.title || (s.count ? "" : "Nothing playing")}</span>
      <span class="artist">{[s.artist, s.album].filter(Boolean).join(" · ")}</span>
    </span>
  </button>

  <div class="center">
    <Transport />
    <div class="seek"><Seek /></div>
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
    <button class="icon" aria-label="Next track" disabled={!s.count} onclick={() => app.next()}>
      <Icon name="next" size={22} />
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
    min-height: 5.75rem;
    padding: 0.75rem 1.5rem;
    padding-bottom: max(0.75rem, env(safe-area-inset-bottom));
    border-top: 1px solid var(--border);
    background: var(--surface);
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
    width: 60px;
    height: 60px;
    display: grid;
    place-items: center;
    border-radius: 6px;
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
    width: 100%;
    max-width: 36rem;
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
    /* The phone has its own bar (PhoneBar). */
    .bar {
      display: none !important;
    }
    .bar {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.5rem;
      min-height: 0;
      margin: 0 0.5rem max(0.5rem, env(safe-area-inset-bottom));
      padding: 0.5rem;
      border: none;
      border-radius: 14px;
      background: var(--selected);
      overflow: hidden;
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
      inset: auto 0.75rem 0 0.75rem;
      height: 2px;
      background: linear-gradient(to right, var(--accent) var(--p), var(--border-strong) var(--p));
    }
    .art {
      width: 44px;
      height: 44px;
    }
  }
</style>
