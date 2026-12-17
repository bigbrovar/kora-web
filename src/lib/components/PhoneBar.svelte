<!--
  The phone's player bar, as HiFiBerryOS's (#player-bar): a dark 50px
  strip along the bottom of every page with a thin chevron that opens Now
  Playing, the volume in the middle, and the menu button on the right.
  For a bit-perfect player LMS has no volume to set, so the middle shows
  the song instead. Hidden on wider screens, where the desktop bar shows.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";
  import Slider from "./Slider.svelte";

  const s = $derived(app.status);
</script>

<footer class="phone-bar" aria-label="Player">
  <button class="icon" aria-label="Open Now Playing" onclick={() => (app.nowPlayingOpen = true)}>
    <Icon name="chevron-thin-up" size={24} />
  </button>
  {#if s.useVolumeControl}
    <div class="volume">
      <Icon name="muted" size={16} />
      <Slider
        value={s.volume}
        max={100}
        label="Volume of {app.player?.name ?? 'this player'}"
        valueText="{s.volume}%"
        oninput={(v) => app.setVolume(v)}
        onchange={(v) => app.setVolume(v)}
      />
      <Icon name="volume" size={16} />
    </div>
  {:else}
    <button class="song" onclick={() => (app.nowPlayingOpen = true)}>
      {#if s.title}
        <span class="sr-only">Open Now Playing:</span>
        <strong>{s.title}</strong>{#if s.artist}<span class="artist">{" — "}{s.artist}</span>{/if}
      {:else}
        <span class="artist">Nothing playing</span>
      {/if}
    </button>
  {/if}
  <button
    class="icon"
    popovertarget="phone-menu"
    aria-label={app.phoneMenuOpen ? "Close menu" : "Menu"}
    aria-expanded={app.phoneMenuOpen}
  >
    <Icon name={app.phoneMenuOpen ? "close" : "menu"} size={24} />
  </button>
</footer>

<style>
  .phone-bar {
    display: none;
  }
  @media (max-width: 720px) {
    .phone-bar {
      --text: #ffffff;
      --slider-line: 2px;
      --slider-fill: #ffffff;
      --slider-knob: 24px;
      --slider-knob-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
      --thumb: #ffffff;
      position: relative;
      z-index: 3;
      display: flex;
      align-items: center;
      height: 50px;
      padding-bottom: env(safe-area-inset-bottom);
      background: var(--calm-panel);
      color: #ffffff;
      box-shadow: 0 -1px 0 rgba(255, 255, 255, 0.1);
      font-family: var(--calm-font);
      font-weight: 500;
      -webkit-font-smoothing: antialiased;
    }
  }
  .phone-bar :global(svg) {
    stroke-width: 1;
  }
  .phone-bar :global(:focus-visible) {
    box-shadow: inset 0 0 0 2px #ffffff;
  }
  .icon {
    flex: none;
    width: 50px;
    height: 50px;
    display: grid;
    place-items: center;
    border: none;
    background: none;
    color: #ffffff;
  }
  .volume {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    color: #ffffff;
  }
  .song {
    flex: 1;
    min-width: 0;
    height: 50px;
    padding: 0;
    border: none;
    background: none;
    color: #ffffff;
    font: inherit;
    font-size: 14px;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .song strong {
    font-weight: 600;
  }
  .artist {
    color: var(--calm-panel-muted);
  }
</style>
