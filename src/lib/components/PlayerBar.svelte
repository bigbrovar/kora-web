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
  const progress = $derived(s.duration > 0 ? Math.min(100, (app.position / s.duration) * 100) : 0);
  const playing = $derived(s.mode === "play");
</script>

<footer class="bar" aria-label="Player">
  <div class="progress" style="--p: {progress}%" aria-hidden="true"></div>

  <button
    class="track"
    onclick={() => (app.nowPlayingOpen = true)}
    aria-label={s.title ? `Now playing: ${s.title}. Open details` : "Open Now Playing"}
    title="Open Now Playing"
  >
    <span class="art">
      {#if s.art}<img src={s.art} alt="" width="56" height="56" />{:else}<Icon name="disc" size={24} />{/if}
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
    gap: 1rem;
    padding: 0.625rem 1rem;
    padding-bottom: max(0.625rem, env(safe-area-inset-bottom));
    border-top: 1px solid var(--border);
    background: var(--surface);
  }
  .progress {
    display: none;
  }
  .track {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
    padding: 0.25rem;
    margin: -0.25rem;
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
    width: 56px;
    height: 56px;
    display: grid;
    place-items: center;
    border-radius: 6px;
    overflow: hidden;
    background: var(--hover);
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
    justify-content: flex-end;
  }
  .right :global(.volume) {
    width: min(10rem, 100%);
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
      gap: 0.5rem;
      padding: 0.5rem 0.5rem 0.5rem 0.75rem;
      padding-bottom: max(0.5rem, env(safe-area-inset-bottom));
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
      inset: 0 0 auto 0;
      height: 2px;
      background: linear-gradient(to right, var(--accent) var(--p), transparent var(--p));
    }
    .art {
      width: 44px;
      height: 44px;
    }
  }
</style>
