<script lang="ts">
  import { onDestroy } from "svelte";
  import { app, ROUTES } from "./lib/app.svelte";
  import Icon from "./lib/components/Icon.svelte";
  import Nav from "./lib/components/Nav.svelte";
  import NowPlaying from "./lib/components/NowPlaying.svelte";
  import PlayerBar from "./lib/components/PlayerBar.svelte";
  import PlayerPicker from "./lib/components/PlayerPicker.svelte";
  import Toasts from "./lib/components/Toasts.svelte";
  import AlbumsView from "./lib/views/AlbumsView.svelte";
  import AlbumView from "./lib/views/AlbumView.svelte";
  import ArtistsView from "./lib/views/ArtistsView.svelte";
  import ArtistView from "./lib/views/ArtistView.svelte";

  app.start();
  onDestroy(() => app.stop());

  const section = $derived(ROUTES.find((r) => r.id === app.route)!);
  const detail = $derived(app.where.page !== app.where.section);

  // Space plays or pauses, unless you're typing or on a control that uses it.
  function onKey(e: KeyboardEvent) {
    if (e.code !== "Space" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t.closest("input, textarea, select, button, a, [contenteditable], dialog, [popover]")) return;
    e.preventDefault();
    void app.togglePlay();
  }

  function back(e: MouseEvent) {
    // Return to where you were (same scroll position) when there's history.
    if (history.length > 1) {
      e.preventDefault();
      history.back();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="shell">
  <Nav variant="sidebar" />

  <main id="main">
    <div class="topbar">
      {#if detail}
        <a class="back" class:on-photo={app.where.page === "artist"} href="#/{section.id}" onclick={back}><Icon name="back" size={18} />{section.label}</a>
        <div class="spacer"></div>
      {:else}
        <h1 class="page-title">{section.label}</h1>
      {/if}
      <PlayerPicker />
    </div>
    {#if !detail}<Nav variant="chips" />{/if}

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

    {#if !app.server && !app.needsSignIn}
      <p class="muted">Connecting to the music server…</p>
    {:else if app.server}
      {#if app.where.page === "album"}
        {#key app.where.params[0]}<AlbumView id={app.where.params[0]} />{/key}
      {:else if app.where.page === "artist"}
        {#key app.where.params[0]}<ArtistView id={app.where.params[0]} />{/key}
      {:else if app.where.page === "albums"}
        <AlbumsView />
      {:else if app.where.page === "artists"}
        <ArtistsView />
      {:else}
        <p class="muted">
          {section.label} arrive in a later pull request. Your server has {app.server.albums.toLocaleString()} albums,
          {app.server.artists.toLocaleString()} artists and {app.server.songs.toLocaleString()} songs.
        </p>
      {/if}
    {/if}
  </main>

  <PlayerBar />
</div>

<NowPlaying />
<Toasts />

<style>
  .shell {
    height: 100dvh;
    display: grid;
    grid-template-columns: 14.5rem minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) auto;
    grid-template-areas:
      "nav main"
      "bar bar";
  }
  .shell > :global(nav) {
    grid-area: nav;
  }
  main {
    grid-area: main;
    position: relative;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 1.375rem 2.5rem 2.5rem;
  }
  .shell > :global(footer) {
    grid-area: bar;
  }
  .topbar {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .spacer {
    flex: 1;
  }
  .page-title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 1.875rem;
    line-height: 1.2;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    min-height: 2.5rem;
    padding: 0 0.875rem 0 0.5rem;
    border-radius: 999px;
    color: var(--text-2);
    font-size: var(--text-sm);
    text-decoration: none;
  }
  .back:hover {
    background: var(--hover);
    color: var(--text);
  }
  /* Over the artist's header photo, whatever the theme. */
  .back.on-photo {
    background: rgba(20, 18, 15, 0.45);
    color: #f2eee8;
  }
  .back.on-photo:hover {
    background: rgba(20, 18, 15, 0.65);
    color: #fff;
  }
  .muted {
    position: relative;
    color: var(--text-muted);
    max-width: 40rem;
    margin-top: 1rem;
  }
  .notice {
    position: relative;
    z-index: 2;
    display: flex;
    gap: 0.75rem;
    align-items: flex-start;
    margin-top: 1.25rem;
    padding: 0.875rem 1rem;
    border: 1px solid var(--danger);
    border-radius: var(--radius);
    background: var(--surface);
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
    color: var(--text-2);
  }
  .dismiss {
    flex: none;
    width: 2.25rem;
    height: 2.25rem;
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
      grid-template-areas: "main" "bar";
    }
    main {
      padding: 1rem 1.125rem 1.5rem;
      padding-top: max(1rem, env(safe-area-inset-top));
    }
    .page-title {
      font-size: 1.75rem;
    }
  }
</style>
