<!--
  The phone's sheet for where and how the music plays, opened from Now
  Playing (the player's name, or ⋯): which player to control, which others
  play in sync with it, shuffle, repeat, and what happens when the queue
  ends (Don't Stop The Music). Repeat and "When the queue ends" open their
  own list inside the sheet. A modal dialog: focus stays in, Esc closes it.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import type { PlayerInfo, RepeatMode } from "../lms";
  import Icon from "./Icon.svelte";

  let dialog: HTMLDialogElement;
  let view = $state<"main" | "repeat" | "dstm">("main");

  $effect(() => {
    if (app.playbackSheetOpen && !dialog.open) {
      view = "main";
      dialog.showModal();
      // It may have changed in another app since we last looked.
      void app.loadDstm();
    } else if (!app.playbackSheetOpen && dialog.open) dialog.close();
  });

  const REPEAT: { mode: RepeatMode; label: string }[] = [
    { mode: "off", label: "Off" },
    { mode: "song", label: "This song" },
    { mode: "queue", label: "The queue" },
  ];
  const repeats = $derived(
    app.dstm.length > 1 ? [...REPEAT, { mode: "dstm" as RepeatMode, label: "Don't Stop The Music" }] : REPEAT,
  );
  const repeatLabel = $derived(repeats.find((r) => r.mode === app.repeatMode)?.label ?? "Off");
  const players = $derived(app.server?.players ?? []);
  const current = $derived(app.player);

  function about(p: PlayerInfo): string {
    const state = !p.connected ? "disconnected" : !p.power ? "off" : "";
    return [p.model, state, app.status.sync.includes(p.id) ? "in sync" : ""].filter(Boolean).join(" · ");
  }

  function choose(id: string) {
    app.choosePlayer(id);
    dialog.close();
  }

  function title(v: typeof view): string {
    return v === "repeat" ? "Repeat" : v === "dstm" ? "When the queue ends" : "Player and playback";
  }
</script>

<dialog
  bind:this={dialog}
  class="sheet"
  aria-label={title(view)}
  onclose={() => (app.playbackSheetOpen = false)}
  onclick={(e) => e.target === dialog && dialog.close()}
>
  <div class="grab" aria-hidden="true"></div>

  {#if view === "main"}
    <h2>Play on</h2>
    <ul>
      {#each players as p (p.id)}
        {@const here = p.id === app.playerId}
        {@const inSync = app.status.sync.includes(p.id)}
        <li>
          <button class="row" aria-current={here ? "true" : undefined} onclick={() => choose(p.id)}>
            <span class="tick">{#if here}<Icon name="check" size={18} />{/if}</span>
            <span class="names">
              <span class="name" class:here>{p.name}</span>
              <span class="sub">{about(p)}</span>
            </span>
          </button>
          {#if !here && current}
            <label class="switch">
              <span>Sync</span>
              <input
                type="checkbox"
                role="switch"
                checked={inSync}
                disabled={!p.connected}
                aria-label="Play {p.name} in sync with {current.name}"
                onchange={(e) => app.setSync(p.id, e.currentTarget.checked)}
              />
            </label>
          {/if}
        </li>
      {:else}
        <li class="note">Your music server doesn't know any players yet. Switch one on and it shows up here.</li>
      {/each}
    </ul>

    {#if current}
      <h2>Playback</h2>
      <ul>
        <li>
          <label class="row setting">
            <span class="grow">Shuffle</span>
            <input type="checkbox" role="switch" checked={app.status.shuffle > 0} onchange={() => app.toggleShuffle()} />
          </label>
        </li>
        <li>
          <button class="row setting" onclick={() => (view = "repeat")}>
            <span class="grow">Repeat</span><span class="value">{repeatLabel}</span><Icon name="forward" size={16} />
          </button>
        </li>
        <li>
          <button class="row setting" onclick={() => (view = "dstm")}>
            <span class="grow">When the queue ends</span>
            <span class="value">{app.dstmName || "Stop"}</span><Icon name="forward" size={16} />
          </button>
        </li>
      </ul>
    {/if}
  {:else}
    <div class="sub-head">
      <button class="back" onclick={() => (view = "main")}><Icon name="back" size={18} />Back</button>
      <h2 class="title">{title(view)}</h2>
    </div>
    <fieldset>
      <legend class="sr-only">{title(view)}</legend>
      {#if view === "repeat"}
        {#each repeats as r (r.mode)}
          <label class="row setting">
            <span class="grow">{r.label}</span>
            <input type="radio" name="repeat" checked={app.repeatMode === r.mode} onchange={() => app.setRepeatMode(r.mode)} />
          </label>
        {/each}
      {:else if app.dstm.length > 1}
        {#each app.dstm as o, i (i)}
          <label class="row setting">
            <span class="grow">{i === 0 ? "Stop" : o.text}</span>
            <input type="radio" name="dstm" checked={o.selected} onchange={() => app.chooseDstm(o)} />
          </label>
        {/each}
        <p class="note">A mix keeps similar music playing (Don't Stop The Music).</p>
      {:else}
        <p class="note">The music stops. To keep it going with similar music, enable the Don't Stop The Music plugin in your server's settings.</p>
      {/if}
    </fieldset>
  {/if}
</dialog>

<style>
  .sheet {
    --text: var(--calm-text);
    width: 100%;
    max-width: 36rem;
    max-height: 85dvh;
    margin: auto auto 0;
    padding: 8px 0 max(28px, env(safe-area-inset-bottom));
    border: none;
    border-radius: 0;
    background: var(--calm-bg);
    color: var(--calm-text);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    font-family: var(--calm-font);
    font-weight: 500;
    -webkit-font-smoothing: antialiased;
    animation: rise 0.5s var(--calm-ease);
  }
  .sheet::-webkit-scrollbar {
    display: none;
  }
  /* Focus ring in the calm look's own colours, not the desktop amber. */
  .sheet :global(:focus-visible) {
    box-shadow: 0 0 0 2px var(--calm-bg), 0 0 0 4px var(--calm-text);
  }
  .sheet::backdrop {
    background: rgba(0, 0, 0, 0.45);
  }
  .sheet :global(svg) {
    stroke-width: 1.5;
  }
  @keyframes rise {
    from {
      transform: translateY(40px);
      opacity: 0;
    }
  }
  .grab {
    width: 36px;
    height: 4px;
    margin: 0 auto 8px;
    border-radius: 2px;
    background: var(--calm-line);
  }
  h2 {
    margin: 20px 20px 4px;
    font-family: var(--calm-font);
    font-size: 11px;
    line-height: 14px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--calm-muted);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    margin: 0 20px;
    display: flex;
    align-items: center;
    gap: 12px;
    border-bottom: 1px solid var(--calm-line);
  }
  .row {
    flex: 1;
    min-width: 0;
    min-height: 56px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0;
    border: none;
    background: none;
    color: var(--calm-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .tick {
    flex: none;
    width: 20px;
    display: grid;
    place-items: center;
  }
  .names {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .name,
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    font-size: 16px;
  }
  .name.here {
    font-weight: 500;
  }
  .sub {
    color: var(--calm-muted);
    font-size: 13px;
  }
  .setting {
    min-height: 52px;
    font-size: 16px;
  }
  .grow {
    flex: 1;
  }
  .value {
    color: var(--calm-muted);
    font-size: 15px;
  }
  .row :global(svg) {
    flex: none;
    color: var(--calm-faint);
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: none;
  }
  fieldset .setting {
    margin: 0 20px;
    border-bottom: 1px solid var(--calm-line);
  }
  .switch {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--calm-muted);
    font-size: 13px;
  }
  /* A plain switch: a track and a round knob, black when on. */
  input[role="switch"] {
    appearance: none;
    flex: none;
    margin: 0;
    width: 44px;
    height: 26px;
    border-radius: var(--radius);
    background: var(--calm-line);
    position: relative;
    cursor: pointer;
    transition: background-color 0.3s var(--calm-ease);
  }
  input[role="switch"]::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
    transition: transform 0.3s var(--calm-ease);
  }
  input[role="switch"]:checked {
    background: var(--calm-text);
  }
  input[role="switch"]:checked::after {
    transform: translateX(18px);
  }
  input[role="switch"]:disabled {
    opacity: 0.4;
    cursor: default;
  }
  input[type="radio"] {
    flex: none;
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--calm-text);
  }
  .sub-head {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 12px 8px;
  }
  .back {
    height: 44px;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0 8px;
    border: none;
    background: none;
    color: var(--calm-muted);
    font: inherit;
    font-size: 15px;
  }
  .title {
    margin: 0;
    text-transform: none;
    letter-spacing: 0;
    font-size: 15px;
    color: var(--calm-text);
  }
  .note {
    margin: 12px 20px 0;
    border: none;
    color: var(--calm-muted);
    font-size: 13px;
  }
  @media (prefers-reduced-motion: reduce) {
    .sheet {
      animation: none;
    }
    input[role="switch"],
    input[role="switch"]::after {
      transition: none;
    }
  }
</style>
