<script lang="ts">
  import { onDestroy } from "svelte";
  import { app, ROUTES } from "./lib/app.svelte";
  import Icon from "./lib/components/Icon.svelte";
  import Nav from "./lib/components/Nav.svelte";
  import NowPlaying from "./lib/components/NowPlaying.svelte";
  import PlayerBar from "./lib/components/PlayerBar.svelte";
  import PlayerPicker from "./lib/components/PlayerPicker.svelte";

  app.start();
  onDestroy(() => app.stop());

  const section = $derived(ROUTES.find((r) => r.id === app.route)!);
  const modeText = $derived(
    { idle: "Not connected", connecting: "Connecting", live: "Live updates", polling: "Updating every second" }[app.mode],
  );

  // Space plays or pauses, unless you're typing or on a control that uses it.
  function onKey(e: KeyboardEvent) {
    if (e.code !== "Space" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t.closest("input, textarea, select, button, a, [contenteditable], dialog")) return;
    e.preventDefault();
    void app.togglePlay();
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="shell">
  <header class="top">
    <a class="brand" href="#/albums">Kora</a>
    <span class="conn" data-mode={app.mode} title={modeText}>
      <span class="dot" aria-hidden="true"></span><span class="sr-only">{modeText}</span>
    </span>
    <div class="spacer"></div>
    <PlayerPicker />
  </header>

  <Nav />

  <main id="main">
    {#if app.needsSignIn}
      <div class="notice" role="alert">
        <Icon name="alert" />
        <div>
          <strong>Your music server needs a username and password.</strong>
          <p>Reload the page and sign in when your browser asks.</p>
        </div>
      </div>
    {:else if app.error}
      <div class="notice" role="alert">
        <Icon name="alert" />
        <div>
          <strong>Something went wrong</strong>
          <p>{app.error}</p>
        </div>
        <button class="dismiss" aria-label="Dismiss" onclick={() => (app.error = "")}><Icon name="close" size={18} /></button>
      </div>
    {/if}

    <h1>{section.label}</h1>
    {#if app.server}
      <p class="muted">
        {section.label} {app.route === "albums" ? "arrive in the next pull request" : "arrive in a later pull request"}. Your server has {app.server.albums.toLocaleString()} albums,
        {app.server.artists.toLocaleString()} artists and {app.server.songs.toLocaleString()} songs.
      </p>
    {:else if !app.needsSignIn}
      <p class="muted">Connecting to the music server…</p>
    {/if}
  </main>

  <PlayerBar />
</div>

<NowPlaying />

<style>
  .shell {
    height: 100dvh;
    display: grid;
    grid-template-columns: 13.5rem minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-areas:
      "top top"
      "nav main"
      "bar bar";
  }
  .top {
    grid-area: top;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem 1rem;
    padding-top: max(0.625rem, env(safe-area-inset-top));
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .shell > :global(nav) {
    grid-area: nav;
  }
  main {
    grid-area: main;
    overflow-y: auto;
    padding: 1.25rem 1.5rem 2rem;
  }
  .shell > :global(footer) {
    grid-area: bar;
  }
  .brand {
    font-size: var(--text-lg);
    font-weight: 700;
    color: var(--text);
    text-decoration: none;
  }
  .spacer {
    flex: 1;
  }
  .dot {
    display: block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--text-muted);
  }
  .conn[data-mode="live"] .dot {
    background: var(--ok);
  }
  .conn[data-mode="polling"] .dot {
    background: var(--warn);
  }
  h1 {
    font-size: 1.5rem;
    margin: 0 0 0.5rem;
  }
  .muted {
    color: var(--text-muted);
    max-width: 40rem;
  }
  .notice {
    display: flex;
    gap: 0.75rem;
    align-items: flex-start;
    margin-bottom: 1.25rem;
    padding: 0.75rem 1rem;
    border: 1px solid var(--danger);
    border-radius: var(--radius);
    color: var(--text);
    overflow-wrap: anywhere;
  }
  .notice > :global(svg) {
    color: var(--danger);
    margin-top: 0.125rem;
  }
  .notice div {
    flex: 1;
    min-width: 0;
  }
  .notice p {
    margin: 0.125rem 0 0;
  }
  .dismiss {
    flex: none;
    width: 2rem;
    height: 2rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: none;
  }
  .dismiss:hover {
    background: var(--hover);
  }

  @media (max-width: 720px) {
    .shell {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto minmax(0, 1fr) auto;
      grid-template-areas: "top" "nav" "main" "bar";
    }
    .top {
      padding: 0.5rem 0.75rem;
      padding-top: max(0.5rem, env(safe-area-inset-top));
    }
    main {
      padding: 1rem 1rem 1.5rem;
    }
  }
</style>
