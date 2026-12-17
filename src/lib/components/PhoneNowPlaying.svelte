<!--
  Now Playing on a phone, laid out as HiFiBerryOS's (Beocreate 2,
  now-playing/menu.html): a thin chevron and the player at the top; the
  cover at min(100vw - 40px, 100vh - 330px); the title and "Artist —
  Album" centred on one line each; a 2px time bar; "Playing next" further
  down the same scroll; and a dark panel at the bottom with previous, play
  and next, plus volume only for a player whose volume LMS controls (none
  for a bit-perfect one). The player's name opens the player and playback
  sheet. Shown inside the Now Playing dialog.
-->
<script lang="ts">
  import { app, clock } from "../app.svelte";
  import { queue } from "../queue.svelte";
  import Icon from "./Icon.svelte";
  import Slider from "./Slider.svelte";

  let { onclose }: { onclose: () => void } = $props();

  const s = $derived(app.status);
  const playing = $derived(s.mode === "play");
  const empty = $derived(s.count === 0);
  const art = $derived(s.art.replace("cover_300x300_o", "cover_800x800_o"));
  let brokenArt = $state("");

  // The queue: the songs after the one playing, with their place in it.
  $effect(() => {
    void s.stamp;
    void s.count;
    void app.playerId;
    queue.sync();
  });
  const upcoming = $derived(
    queue.items.map((t, i) => ({ t, i })).filter(({ i }) => i > s.index).slice(0, 100),
  );
  const moreAfter = $derived(Math.max(0, queue.items.length - s.index - 1 - upcoming.length));
</script>

<div class="np">
  <header>
    <button class="icon close" aria-label="Close Now Playing" onclick={onclose}>
      <Icon name="chevron-thin-down" size={24} />
    </button>
    <button class="source" onclick={() => (app.playbackSheetOpen = true)}>
      <Icon name="speaker" size={18} />
      <span class="name">{app.player?.name ?? "Choose a player"}</span>
      {#if s.sync.length}<span class="plus">+{s.sync.length}</span>{/if}
    </button>
  </header>

  <div class="scroll">
    <div class="cover">
      {#if s.art && brokenArt !== art}
        <img src={art} alt={s.album ? `Cover of ${s.album}` : "Album cover"} onerror={() => (brokenArt = art)} />
      {:else}
        <Icon name="disc" size={64} />
      {/if}
    </div>

    <div class="text">
      <h2 id="np-title">{s.title || (empty ? "Nothing playing" : "")}</h2>
      {#if s.artist || s.album}
        <p>{#if s.artist}<strong>{s.artist}</strong>{/if}{#if s.artist && s.album}{" — "}{/if}{s.album}</p>
      {/if}
    </div>

    <div class="time">
      <Slider
        value={app.position}
        max={s.duration}
        step={1}
        label="Position"
        valueText="{clock(app.position)} of {clock(s.duration)}"
        onchange={(x) => app.seek(x)}
      />
    </div>

    {#if !empty}
      <section class="next" aria-labelledby="np-next">
        <h3 id="np-next">Playing next</h3>
        {#if upcoming.length}
          <ol>
            {#each upcoming as { t, i } (t.extra.index)}
              <li>
                <button onclick={() => queue.jump(i)}>
                  <span class="thumb">{#if t.art}<img src={t.art} alt="" loading="lazy" />{/if}</span>
                  <span class="names">
                    <span class="title">{t.title}</span>
                    <span class="artist">{t.extra.artist}</span>
                  </span>
                  <span class="dur">{Number(t.extra.duration) ? clock(Number(t.extra.duration)) : ""}</span>
                </button>
              </li>
            {/each}
          </ol>
          {#if moreAfter}<p class="more">And {moreAfter} more.</p>{/if}
        {:else}
          <p class="more">No upcoming songs.</p>
        {/if}
        <button class="pill" disabled={!queue.items.length} onclick={() => queue.clear()}>Clear Queue</button>
      </section>
    {/if}
  </div>

  <div class="panel">
    <div class="transport">
      <button aria-label="Previous song" disabled={empty} onclick={() => app.previous()}>
        <Icon name="previous-line" size={34} />
      </button>
      <button aria-label={playing ? "Pause" : "Play"} disabled={empty} onclick={() => app.togglePlay()}>
        <Icon name={playing ? "pause-line" : "play-line"} size={38} />
      </button>
      <button aria-label="Next song" disabled={empty} onclick={() => app.next()}>
        <Icon name="next-line" size={34} />
      </button>
    </div>
    {#if s.useVolumeControl}
      <div class="volume">
        <Icon name="muted" size={18} />
        <Slider
          value={s.volume}
          max={100}
          label="Volume"
          valueText="{s.volume}%"
          oninput={(v) => app.setVolume(v)}
          onchange={(v) => app.setVolume(v)}
        />
        <Icon name="volume" size={18} />
      </div>
    {/if}
  </div>
</div>

<style>
  .np {
    --text: var(--calm-text);
    --slider-line: 2px;
    --slider-fill: var(--calm-text);
    --slider-knob: 30px;
    --slider-knob-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
    --thumb: #ffffff;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    background: var(--calm-bg);
    color: var(--calm-text);
    font-family: var(--calm-font);
    font-size: 18px;
    font-weight: 500;
    -webkit-font-smoothing: antialiased;
  }
  .np :global(svg) {
    stroke-width: 1;
  }
  /* Focus ring in the phone's own colours, not the desktop amber. */
  .np :global(:focus-visible) {
    box-shadow: 0 0 0 2px var(--calm-bg), 0 0 0 4px var(--calm-text);
  }
  header {
    flex: none;
    position: relative;
    height: 50px;
    margin-top: env(safe-area-inset-top);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .icon,
  .source,
  .transport button {
    border: none;
    background: none;
    color: inherit;
    font: inherit;
  }
  .close {
    position: absolute;
    left: 0;
    top: 0;
    width: 50px;
    height: 50px;
    display: grid;
    place-items: center;
  }
  .source {
    max-width: calc(100% - 110px);
    height: 44px;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--calm-muted);
    font-weight: 600;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    padding: 10px 20px 24px;
  }
  .scroll::-webkit-scrollbar {
    display: none;
  }
  .cover {
    width: min(100%, 100dvh - 330px - env(safe-area-inset-bottom));
    min-width: 180px;
    aspect-ratio: 1;
    margin: 0 auto;
    display: grid;
    place-items: center;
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
    margin-top: 24px;
    text-align: center;
  }
  h2 {
    margin: 0;
    font-family: var(--calm-font);
    font-size: 1.1em;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .text p {
    margin: 6px 0 0;
    color: var(--calm-muted);
    font-size: 0.8em;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .text strong {
    color: var(--calm-text);
    font-weight: 600;
  }
  .time {
    margin-top: 20px;
  }
  .next {
    margin-top: 40px;
  }
  h3 {
    margin: 0 0 2px;
    font-family: var(--calm-font);
    font-size: 0.7em;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--calm-muted);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    border-bottom: 1px solid var(--calm-line);
  }
  li button {
    width: 100%;
    height: 60px;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
  }
  .thumb {
    flex: none;
    width: 40px;
    height: 40px;
    background: var(--calm-raised);
  }
  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .names {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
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
  .artist,
  .dur,
  .more {
    color: var(--calm-muted);
    font-size: 0.8em;
  }
  .dur {
    font-variant-numeric: tabular-nums;
  }
  .more {
    margin: 12px 0 0;
  }
  .pill {
    margin-top: 20px;
    height: 35px;
    padding: 0 16px;
    border: none;
    background: var(--calm-raised);
    color: var(--calm-text);
    font: inherit;
    font-size: 0.8em;
    font-weight: 600;
  }
  .pill:disabled {
    opacity: 0.4;
  }
  /* The dark control panel, as in HiFiBerryOS (#222, or black in dark). */
  .panel {
    flex: none;
    --text: #ffffff;
    --slider-fill: #ffffff;
    background: var(--calm-panel);
    color: #ffffff;
    box-shadow: 0 -1px 0 rgba(255, 255, 255, 0.1);
    padding: 10px max(20px, 10%) max(16px, env(safe-area-inset-bottom));
  }
  .transport {
    max-width: 400px;
    margin: 0 auto;
    height: 56px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .transport button {
    width: 46px;
    height: 46px;
    display: grid;
    place-items: center;
  }
  .transport button:disabled {
    opacity: 0.35;
  }
  .volume {
    max-width: 400px;
    margin: 6px auto 0;
    display: flex;
    align-items: center;
    gap: 12px;
  }
</style>
