<!--
  Now Playing on a phone, the first screen: the cover, the song, a thin
  seek line and three buttons. Everything else is one tap away: the
  player and playback sheet (the player's name, or ⋯), the library and
  the queue (along the bottom). Volume shows only when asked for, and only
  for a player whose volume LMS controls: a bit-perfect player has none.
  Calm look after HiFiBerryOS: black on white (or white on near black),
  hairlines, thin line icons. Shown inside the Now Playing dialog.
-->
<script lang="ts">
  import { app, clock } from "../app.svelte";
  import Icon from "./Icon.svelte";
  import Slider from "./Slider.svelte";

  let { onclose }: { onclose: () => void } = $props();

  const s = $derived(app.status);
  const playing = $derived(s.mode === "play");
  const empty = $derived(s.count === 0);
  const line = $derived([s.artist, s.album, s.details?.year ? String(s.details.year) : ""].filter(Boolean));
  const synced = $derived(s.sync.length);
  const art = $derived(s.art.replace("cover_300x300_o", "cover_800x800_o"));
  let brokenArt = $state("");

  // The volume slider drops in when asked for, and goes again after a few
  // seconds without a touch.
  let volumeOpen = $state(false);
  let volumeTimer: ReturnType<typeof setTimeout> | undefined;
  function showVolume(open = true) {
    volumeOpen = open;
    clearTimeout(volumeTimer);
    if (open) volumeTimer = setTimeout(() => (volumeOpen = false), 4000);
  }
  $effect(() => {
    // A bit-perfect player has no volume to show.
    if (!s.useVolumeControl) volumeOpen = false;
  });

  function go(hash: string) {
    onclose();
    location.hash = hash;
  }
</script>

<div class="phone">
  <header>
    {#if s.useVolumeControl}
      <button
        class="icon"
        class:on={volumeOpen}
        aria-label="Volume"
        aria-expanded={volumeOpen}
        onclick={() => showVolume(!volumeOpen)}
      >
        <Icon name="volume" size={20} />
      </button>
    {:else}
      <span class="icon" aria-hidden="true"></span>
    {/if}
    <button class="player" onclick={() => (app.playbackSheetOpen = true)}>
      <span class="name">{app.player?.name ?? "Choose a player"}</span>
      {#if synced}<span class="plus">+{synced}</span>{/if}
      <Icon name="chevron" size={14} />
    </button>
    <button class="icon" aria-label="Player and playback" onclick={() => (app.playbackSheetOpen = true)}>
      <Icon name="more" size={22} />
    </button>
  </header>

  {#if volumeOpen}
    <div class="volume" role="group" aria-label="Volume of {app.player?.name ?? 'this player'}">
      <Slider
        value={s.volume}
        max={100}
        label="Volume"
        valueText="{s.volume}%"
        oninput={(v) => {
          app.setVolume(v);
          showVolume();
        }}
        onchange={(v) => {
          app.setVolume(v);
          showVolume();
        }}
      />
      <span class="level">{s.volume}</span>
    </div>
  {/if}

  <div class="cover">
    {#if s.art && brokenArt !== art}
      <img src={art} alt={s.album ? `Cover of ${s.album}` : "Album cover"} onerror={() => (brokenArt = art)} />
    {:else}
      <Icon name="disc" size={64} />
    {/if}
  </div>

  <div class="text">
    <h2 id="np-title">{s.title || (empty ? "Nothing playing" : "")}</h2>
    {#if line.length}
      <p>
        {#if s.artist}<strong>{s.artist}</strong>{/if}{line.slice(s.artist ? 1 : 0).map((x) => ` · ${x}`).join("")}
      </p>
    {/if}
  </div>

  <div class="seek">
    <Slider
      value={app.position}
      max={s.duration}
      step={1}
      label="Seek"
      valueText="{clock(app.position)} of {clock(s.duration)}"
      onchange={(x) => app.seek(x)}
    />
    <div class="times" aria-hidden="true">
      <span>{clock(app.position)}</span><span>{s.duration > 0 ? clock(s.duration) : "–:––"}</span>
    </div>
  </div>

  <div class="transport">
    <button class="step" aria-label="Previous song" disabled={empty} onclick={() => app.previous()}>
      <Icon name="previous-line" size={30} />
    </button>
    <button class="play" aria-label={playing ? "Pause" : "Play"} disabled={empty} onclick={() => app.togglePlay()}>
      <Icon name={playing ? "pause-line" : "play-line"} size={28} />
    </button>
    <button class="step" aria-label="Next song" disabled={empty} onclick={() => app.next()}>
      <Icon name="next-line" size={30} />
    </button>
  </div>

  <nav class="foot" aria-label="More">
    <a href="#/albums" onclick={(e) => { e.preventDefault(); go("#/albums"); }}>
      <Icon name="library" size={20} />Library
    </a>
    <a href="#/queue" onclick={(e) => { e.preventDefault(); go("#/queue"); }}>
      Up next<Icon name="queue" size={20} />
    </a>
  </nav>
</div>

<style>
  .phone {
    --text: var(--calm-text);
    --text-muted: var(--calm-muted);
    --slider-line: 2px;
    --slider-fill: var(--calm-text);
    --thumb: var(--calm-text);
    position: relative;
    min-height: 100dvh;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 0 20px max(0px, env(safe-area-inset-bottom));
    padding-top: env(safe-area-inset-top);
    background: var(--calm-bg);
    color: var(--calm-text);
    font-family: var(--font);
  }
  /* Thin line icons throughout, as HiFiBerryOS drew them. */
  .phone :global(svg) {
    stroke-width: 1.5;
  }
  /* Focus ring in the calm look's own colours, not the desktop amber. */
  .phone :global(:focus-visible) {
    box-shadow: 0 0 0 2px var(--calm-bg), 0 0 0 4px var(--calm-text);
  }
  header {
    height: 56px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .icon {
    flex: none;
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--calm-text);
  }
  .icon.on {
    background: var(--calm-raised);
  }
  .player {
    min-width: 0;
    height: 44px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 8px;
    border: none;
    background: none;
    color: var(--calm-text);
    font-size: 15px;
    font-weight: 500;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .plus {
    color: var(--calm-muted);
    font-weight: 400;
  }
  .volume {
    position: absolute;
    left: 20px;
    right: 20px;
    top: calc(env(safe-area-inset-top) + 60px);
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 16px;
    background: var(--calm-raised);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
    animation: drop 0.5s var(--calm-ease);
  }
  .level {
    width: 2em;
    text-align: right;
    color: var(--calm-muted);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  @keyframes drop {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
  }
  .cover {
    /* As large as fits: the width, or the height left for the controls. */
    width: min(100%, 100dvh - 360px);
    min-width: 200px;
    aspect-ratio: 1;
    align-self: center;
    margin-top: 16px;
    display: grid;
    place-items: center;
    border-radius: 2px;
    overflow: hidden;
    background: var(--calm-raised);
    color: var(--calm-faint);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
  }
  .cover img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .text {
    margin-top: 28px;
    min-width: 0;
  }
  h2 {
    margin: 0;
    font-family: var(--font);
    font-size: 20px;
    font-weight: 500;
    line-height: 26px;
    letter-spacing: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .text p {
    margin: 6px 0 0;
    color: var(--calm-muted);
    font-size: 15px;
    line-height: 20px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .text strong {
    color: var(--calm-text);
    font-weight: 500;
  }
  .seek {
    margin-top: 20px;
  }
  .times {
    display: flex;
    justify-content: space-between;
    color: var(--calm-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .transport {
    margin-top: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: min(44px, 10vw);
  }
  .transport button {
    display: grid;
    place-items: center;
    border: none;
    background: none;
    color: var(--calm-text);
  }
  .transport button:disabled {
    opacity: 0.35;
  }
  .step {
    width: 48px;
    height: 48px;
    border-radius: 50%;
  }
  .play {
    width: 68px;
    height: 68px;
    border: 1.5px solid var(--calm-text) !important;
    border-radius: 50%;
  }
  .foot {
    margin: auto -20px 0;
    padding: 0 20px;
    height: 64px;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-top: 1px solid var(--calm-line);
  }
  .foot a {
    height: 44px;
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--calm-text);
    font-size: 15px;
    font-weight: 500;
    text-decoration: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .volume {
      animation: none;
    }
  }
</style>
