<!--
  Now Playing: large artwork, track details and every control. Opens from
  the bar. A modal <dialog>, so focus stays inside and Esc closes it.
  Full screen on a phone, a centred panel on wider screens.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";
  import Seek from "./Seek.svelte";
  import Transport from "./Transport.svelte";
  import Volume from "./Volume.svelte";

  let dialog: HTMLDialogElement;
  const s = $derived(app.status);
  const details = $derived(
    s.details ? [s.details.genres.join(", "), String(s.details.year), s.details.quality].filter(Boolean) : [],
  );

  $effect(() => {
    if (app.nowPlayingOpen && !dialog.open) dialog.showModal();
    else if (!app.nowPlayingOpen && dialog.open) dialog.close();
  });

  // Big artwork: ask the server for a larger size than the bar uses.
  const bigArt = $derived(s.art.replace("cover_300x300_o", "cover_600x600_o"));
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="np-title"
  onclose={() => (app.nowPlayingOpen = false)}
  onclick={(e) => e.target === dialog && dialog.close()}
>
  <div class="sheet">
    <header>
      <span class="player"><Icon name="speaker" size={18} /> {app.player?.name ?? ""}</span>
      <button class="close" aria-label="Close Now Playing" onclick={() => dialog.close()}>
        <Icon name="close" />
      </button>
    </header>

    <div class="art">
      {#if s.art}<img src={bigArt} alt={s.album ? `Cover of ${s.album}` : "Album cover"} />{:else}<Icon name="disc" size={64} />{/if}
    </div>

    <div class="info">
      <h2 id="np-title">{s.title || "Nothing playing"}</h2>
      {#if s.artist}<p class="artist">{s.artist}</p>{/if}
      {#if s.album}<p class="album">{s.album}</p>{/if}
      {#if details.length}<p class="details">{details.join(" · ")}</p>{/if}
    </div>

    <Seek />
    <Transport size="lg" />
    <div class="vol"><Volume /></div>
  </div>
</dialog>

<style>
  dialog {
    width: min(28rem, calc(100vw - 2rem));
    max-height: calc(100dvh - 2rem);
    padding: 0;
    border: 1px solid var(--border-strong);
    border-radius: 16px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.5);
  }
  .sheet {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1rem 1.25rem 1.5rem;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  .player {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    min-width: 0;
    font-size: var(--text-sm);
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  .close {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
  }
  .close:hover {
    background: var(--hover);
  }
  .art {
    aspect-ratio: 1;
    width: 100%;
    max-width: 22rem;
    align-self: center;
    display: grid;
    place-items: center;
    border-radius: 10px;
    overflow: hidden;
    background: var(--hover);
    color: var(--text-muted);
  }
  .art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .info {
    text-align: center;
    overflow-wrap: anywhere;
  }
  h2 {
    margin: 0;
    font-size: var(--text-lg);
    line-height: 1.3;
  }
  p {
    margin: 0.125rem 0 0;
  }
  .album,
  .details {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .details {
    margin-top: 0.375rem;
  }
  .vol {
    width: min(16rem, 100%);
    align-self: center;
  }

  @media (max-width: 720px) {
    dialog {
      width: 100vw;
      max-width: 100vw;
      height: 100dvh;
      max-height: 100dvh;
      border: none;
      border-radius: 0;
    }
    .sheet {
      min-height: 100%;
      justify-content: center;
      padding-top: max(1rem, env(safe-area-inset-top));
      padding-bottom: max(1.5rem, env(safe-area-inset-bottom));
    }
  }
</style>
