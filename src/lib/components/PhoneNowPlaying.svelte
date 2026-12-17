<!--
  Now Playing on a phone: a close chevron and the player at the top (it
  opens the player and playback sheet); the cover; the song, the artist
  and album; a thin time bar; previous, play/pause and next; volume only
  for a player whose volume LMS controls; and "Up next" further down the
  same scroll. Shown inside the Now Playing dialog.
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
    <button class="icon" aria-label="Close Now Playing" onclick={onclose}>
      <Icon name="chevron" size={22} />
    </button>
    <button class="source" onclick={() => (app.playbackSheetOpen = true)}>
      <span class="on">Playing on</span>
      <span class="name">{app.player?.name ?? "no player"}</span>
      {#if s.sync.length}<span class="on">+{s.sync.length}</span>{/if}
    </button>
    <button class="icon" aria-label="Players, shuffle, repeat and more" onclick={() => (app.playbackSheetOpen = true)}>
      <Icon name="more" size={22} />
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
        <p>{[s.artist, s.album].filter(Boolean).join(" · ")}</p>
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
      <div class="clock" aria-hidden="true">
        <span>{clock(app.position)}</span>
        <span>{s.duration > 0 ? clock(s.duration) : ""}</span>
      </div>
    </div>

    <div class="transport">
      <button aria-label="Previous song" disabled={empty} onclick={() => app.previous()}>
        <Icon name="previous" size={28} />
      </button>
      <button class="play" aria-label={playing ? "Pause" : "Play"} disabled={empty} onclick={() => app.togglePlay()}>
        <Icon name={playing ? "pause" : "play"} size={28} />
      </button>
      <button aria-label="Next song" disabled={empty} onclick={() => app.next()}>
        <Icon name="next" size={28} />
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

    {#if !empty}
      <section class="next" aria-labelledby="np-next">
        <div class="next-head">
          <h3 id="np-next">Up next</h3>
          <button class="clear" disabled={!queue.items.length} onclick={() => queue.clear()}>Clear</button>
        </div>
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
      </section>
    {/if}
  </div>
</div>

<style>
  .np {
    --slider-line: 3px;
    --slider-fill: var(--text);
    height: 100dvh;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--text);
  }
  header {
    flex: none;
    height: 3.5rem;
    margin-top: env(safe-area-inset-top);
    padding: 0 0.375rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
  }
  button {
    border: none;
    background: none;
    color: inherit;
    font: inherit;
  }
  .icon {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
  }
  .source {
    min-width: 0;
    height: 2.75rem;
    padding: 0 0.5rem;
    display: flex;
    align-items: center;
    gap: 0.3em;
    font-size: var(--text-sm);
  }
  .on {
    flex: none;
    color: var(--text-muted);
  }
  .name {
    font-weight: 600;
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
    padding: 0.75rem 2rem calc(1.5rem + env(safe-area-inset-bottom));
  }
  .scroll::-webkit-scrollbar {
    display: none;
  }
  /* As wide as the page, but never so tall that the controls leave the
     first screen. */
  .cover {
    width: min(100%, 100dvh - 25rem - env(safe-area-inset-bottom));
    min-width: 11rem;
    aspect-ratio: 1;
    margin: 0 auto;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: 6px;
    background: var(--raised);
    color: var(--text-muted);
  }
  .cover img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .text {
    margin-top: 1.75rem;
  }
  h2 {
    margin: 0;
    font-size: 1.375rem;
    line-height: 1.25;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .text p {
    margin: 0.25rem 0 0;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .time {
    margin-top: 1.25rem;
  }
  .clock {
    display: flex;
    justify-content: space-between;
    color: var(--text-muted);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }
  .transport {
    margin-top: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2.25rem;
  }
  .transport button {
    width: 3rem;
    height: 3rem;
    display: grid;
    place-items: center;
    border-radius: 50%;
  }
  .transport .play {
    width: 4.25rem;
    height: 4.25rem;
    background: var(--play-bg);
    color: var(--play-fg);
  }
  .transport button:disabled {
    opacity: 0.35;
  }
  .volume {
    margin-top: 1.25rem;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    color: var(--text-muted);
  }
  .next {
    margin-top: 2.5rem;
  }
  .next-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--border);
  }
  h3 {
    margin: 0;
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text-muted);
  }
  .clear {
    height: 2.75rem;
    padding: 0 0.25rem;
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .clear:disabled {
    opacity: 0.4;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    border-bottom: 1px solid var(--border);
  }
  li button {
    width: 100%;
    height: 3.75rem;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0;
    text-align: left;
  }
  .thumb {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 4px;
    overflow: hidden;
    background: var(--raised);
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
  }
  .title,
  .artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .artist,
  .dur,
  .more {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .dur {
    font-variant-numeric: tabular-nums;
  }
  .more {
    margin: 0.75rem 0 0;
  }
</style>
