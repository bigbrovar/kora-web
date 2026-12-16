<!--
  The player menu in the header: every player the server knows, pick one to
  control, play others in sync with it, and switch each on or off. Below,
  what the chosen player does when its queue ends (Don't Stop The Music).
  Uses the browser's popover: Esc and clicking outside close it.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import type { PlayerInfo } from "../lms";
  import Icon from "./Icon.svelte";

  let menu: HTMLElement;

  function choose(id: string) {
    app.choosePlayer(id);
    menu.hidePopover();
  }

  const current = $derived(app.player);

  /** "piCorePlayer · off · in sync". */
  function about(p: PlayerInfo): string {
    const state = !p.connected ? "disconnected" : !p.power ? "off" : "";
    return [p.model, state, app.status.sync.includes(p.id) ? "in sync" : ""].filter(Boolean).join(" · ");
  }
  // Names of the players synced with this one, for "Living Room + Kitchen".
  const synced = $derived(
    app.status.sync
      .map((id) => app.server?.players.find((p) => p.id === id)?.name)
      .filter((n): n is string => Boolean(n)),
  );
  const label = $derived(
    `Choose player, now ${current?.name ?? "none"}` + (synced.length ? `, synced with ${synced.join(" and ")}` : ""),
  );
</script>

<button class="trigger" popovertarget="player-menu" aria-label={label}>
  <span class="glyph"><Icon name="speaker" size={18} /></span>
  <span class="name">{current?.name ?? "No player"}</span>
  {#if synced.length}<span class="plus">+ {synced.length === 1 ? synced[0] : `${synced.length} more`}</span>{/if}
  <Icon name="chevron" size={16} />
</button>

<div
  id="player-menu"
  popover
  bind:this={menu}
  class="menu"
  ontoggle={(e) => {
    // Someone may have changed it in another app since we last looked.
    if ((e as ToggleEvent).newState === "open") void app.loadDstm();
  }}
>
  <h2>Players</h2>
  {#if !app.server?.players.length}
    <p class="empty">The server doesn't know any players yet. Switch one on and it will show up here.</p>
  {:else}
    <ul>
      {#each app.server.players as p (p.id)}
        <li class:selected={p.id === app.playerId}>
          <button class="pick" aria-current={p.id === app.playerId} onclick={() => choose(p.id)}>
            <span class="check">{#if p.id === app.playerId}<Icon name="check" size={18} />{/if}</span>
            <span class="text">
              <span class="pname">{p.name}</span>
              <span class="model">{about(p)}</span>
            </span>
          </button>
          {#if current && p.id !== app.playerId}
            {@const inSync = app.status.sync.includes(p.id)}
            <button
              class="round sync"
              aria-pressed={inSync}
              aria-label="Play {p.name} in sync with {current.name}"
              title={inSync ? `Stop playing ${p.name} in sync` : `Play ${p.name} in sync with ${current.name}`}
              disabled={!p.connected}
              onclick={() => app.setSync(p.id, !inSync)}
            >
              <Icon name="link" size={18} />
            </button>
          {/if}
          <button
            class="round power"
            aria-pressed={p.power}
            aria-label="{p.name} power"
            title={p.power ? `Switch ${p.name} off` : `Switch ${p.name} on`}
            onclick={() => app.setPower(p.id, !p.power)}
          >
            <Icon name="power" size={18} />
          </button>
        </li>
      {/each}
    </ul>
    {#if current}
      <fieldset class="dstm">
        <legend>When the queue ends on {current.name}</legend>
        {#if app.dstm.length > 1}
          {#each app.dstm as o, i (i)}
            <label>
              <input type="radio" name="dstm" checked={o.selected} onchange={() => app.chooseDstm(o)} />
              <span>{i === 0 ? "Stop" : o.text}</span>
            </label>
          {/each}
          <p class="hint">Picking a mix keeps similar music playing (Don't Stop The Music).</p>
        {:else}
          <p class="hint">
            The music stops. To keep it going with similar music, enable the Don't Stop The Music plugin in your server's settings.
          </p>
        {/if}
      </fieldset>
    {/if}
  {/if}
</div>

<style>
  .trigger {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    max-width: 100%;
    padding: 0 0.875rem 0 1rem;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: var(--raised);
  }
  .glyph {
    color: var(--accent-text);
  }
  .plus {
    font-size: var(--text-xs);
    color: var(--text-muted);
    white-space: nowrap;
  }
  .trigger:hover {
    background: var(--hover);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .menu {
    position: fixed;
    inset: 4.25rem 1.25rem auto auto;
    width: min(22rem, calc(100vw - 1.5rem));
    max-height: calc(100dvh - 5rem);
    overflow: auto;
    margin: 0;
    padding: 0.5rem;
    border: 1px solid var(--border-strong);
    border-radius: 12px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
  }
  h2 {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text-muted);
    margin: 0.25rem 0.5rem 0.5rem;
  }
  .empty {
    margin: 0.5rem;
    color: var(--text-muted);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
  .pick {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem;
    border: none;
    border-radius: var(--radius);
    background: none;
    text-align: left;
  }
  .pick:hover {
    background: var(--hover);
  }
  .check {
    width: 18px;
    flex: none;
    color: var(--accent-text);
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .pname {
    overflow-wrap: anywhere;
  }
  .selected .pname {
    font-weight: 600;
  }
  .model {
    font-size: var(--text-sm);
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  .round {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    display: grid;
    place-items: center;
    border: 1px solid var(--border-strong);
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
  }
  .round:hover:not(:disabled) {
    background: var(--hover);
  }
  .round:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .power[aria-pressed="true"] {
    color: var(--ok);
    border-color: var(--ok);
  }
  .sync[aria-pressed="true"] {
    color: var(--on-accent);
    background: var(--accent);
    border-color: var(--accent);
  }
  .sync[aria-pressed="true"]:hover {
    background: var(--accent);
    filter: brightness(1.06);
  }
  .dstm {
    margin: 0.5rem 0 0;
    padding: 0.75rem 0.5rem 0.25rem;
    border: none;
    border-top: 1px solid var(--border);
  }
  legend {
    padding: 0.75rem 0 0.25rem;
    float: left;
    width: 100%;
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text-muted);
  }
  .dstm label {
    clear: both;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.5rem;
    padding: 0 0.25rem;
    border-radius: var(--radius);
    cursor: pointer;
  }
  .dstm label:hover {
    background: var(--hover);
  }
  input[type="radio"] {
    width: 1.125rem;
    height: 1.125rem;
    margin: 0;
    accent-color: var(--accent);
  }
  .hint {
    clear: both;
    margin: 0.375rem 0.25rem 0.5rem;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }
</style>
