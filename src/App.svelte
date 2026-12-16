<!--
  Placeholder shell for the first pull request: proves the client layer
  works against a real server (live status, player list, play/pause).
  The real layout (library, now-playing bar, queue) arrives in PR 2.
-->
<script lang="ts">
  import { onDestroy } from "svelte";
  import { Lms, type LiveMode, type PlayerStatus, type ServerStatus } from "./lib/lms";

  const lms = new Lms();
  let server = $state<ServerStatus | null>(null);
  let status = $state<PlayerStatus | null>(null);
  let mode = $state<LiveMode>("idle");
  let error = $state("");
  let playerId = $state(readSaved());

  function readSaved(): string {
    try {
      return localStorage.getItem("kora.player") ?? "";
    } catch {
      return "";
    }
  }

  const live = lms.live({
    server: (s) => {
      server = s;
      error = "";
      if (!s.players.some((p) => p.id === playerId) && s.players[0]) choose(s.players[0].id);
    },
    player: (s) => (status = s),
    mode: (m) => (mode = m),
    error: (e) => (error = e.message),
  });
  void live.start().then(() => live.follow(playerId));
  onDestroy(() => live.stop());

  function choose(id: string) {
    playerId = id;
    status = null;
    try {
      localStorage.setItem("kora.player", id);
    } catch {
      // Private browsing: the choice just isn't remembered.
    }
    void live.follow(id);
  }

  async function toggle() {
    if (!playerId) return;
    try {
      await lms.player(playerId).toggle();
    } catch (e) {
      error = (e as Error).message;
    }
  }

  const modeLabel: Record<LiveMode, string> = {
    idle: "Not connected",
    connecting: "Connecting",
    live: "Live updates",
    polling: "Polling every second",
  };
</script>

<main>
  <header>
    <h1>Kora</h1>
    <span class="pill" data-mode={mode}>{modeLabel[mode]}</span>
  </header>

  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}

  {#if server}
    <p class="muted">
      Lyrion {server.version} · {server.albums} albums · {server.artists} artists · {server.songs} songs
    </p>

    <section aria-labelledby="players-heading">
      <h2 id="players-heading">Players</h2>
      <ul class="players">
        {#each server.players as p (p.id)}
          <li>
            <button aria-pressed={p.id === playerId} onclick={() => choose(p.id)}>
              <span class="name">{p.name}</span>
              <span class="muted">{p.model}{p.power ? "" : " · off"}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>

    {#if status}
      <section class="now" aria-label="Now playing">
        {#if status.art}<img src={status.art} alt="" width="96" height="96" />{/if}
        <div class="meta">
          <strong>{status.title || "Nothing playing"}</strong>
          <span class="muted">{[status.artist, status.album].filter(Boolean).join(" · ")}</span>
          <span class="muted">{status.mode} · volume {status.volume}</span>
        </div>
        <button class="primary" onclick={toggle}>{status.mode === "play" ? "Pause" : "Play"}</button>
      </section>
    {/if}
  {:else if !error}
    <p class="muted">Connecting to the music server…</p>
  {/if}
</main>

<style>
  main {
    max-width: 44rem;
    margin: 0 auto;
    padding: 1.5rem 1rem;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  h1 {
    font-size: var(--text-lg);
    margin: 0;
  }
  h2 {
    font-size: var(--text-md);
    margin: 1.5rem 0 0.5rem;
  }
  .muted {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .pill {
    font-size: var(--text-sm);
    padding: 0.125rem 0.625rem;
    border-radius: 999px;
    border: 1px solid var(--border);
  }
  .pill[data-mode="live"] {
    color: var(--ok);
  }
  .error {
    color: var(--danger);
  }
  .players {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 0.5rem;
  }
  .players button {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.25rem 1rem;
    text-align: left;
    padding: 0.625rem 0.875rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .players button:hover {
    border-color: var(--accent);
  }
  .players button[aria-pressed="true"] {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .now {
    margin-top: 1.5rem;
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
    padding: 1rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .now img {
    border-radius: 6px;
  }
  .meta {
    display: flex;
    flex-direction: column;
    flex: 1 1 12rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .primary {
    border: none;
    border-radius: var(--radius);
    padding: 0.5rem 1.25rem;
    background: var(--accent);
    color: var(--accent-text);
  }
</style>
