<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { app, OWN_PAGES, ROUTES } from "./lib/app.svelte";
  import Icon from "./lib/components/Icon.svelte";
  import Nav from "./lib/components/Nav.svelte";
  import NowPlaying from "./lib/components/NowPlaying.svelte";
  import PlayerBar from "./lib/components/PlayerBar.svelte";
  import PhoneBar from "./lib/components/PhoneBar.svelte";
  import PhoneMenu from "./lib/components/PhoneMenu.svelte";
  import PlayerPicker from "./lib/components/PlayerPicker.svelte";
  import QueuePanel from "./lib/components/QueuePanel.svelte";
  import SearchBox from "./lib/components/SearchBox.svelte";
  import Toasts from "./lib/components/Toasts.svelte";
  import ShortcutsHelp from "./lib/components/ShortcutsHelp.svelte";
  import PlaybackSheet from "./lib/components/PlaybackSheet.svelte";
  import { handleShortcut } from "./lib/shortcuts";
  import AlbumsView from "./lib/views/AlbumsView.svelte";
  import AlbumView from "./lib/views/AlbumView.svelte";
  import ArtistsView from "./lib/views/ArtistsView.svelte";
  import ArtistView from "./lib/views/ArtistView.svelte";
  import SearchView from "./lib/views/SearchView.svelte";
  import NewView from "./lib/views/NewView.svelte";
  import RandomView from "./lib/views/RandomView.svelte";
  import GenresView from "./lib/views/GenresView.svelte";
  import GenreView from "./lib/views/GenreView.svelte";
  import YearsView from "./lib/views/YearsView.svelte";
  import YearView from "./lib/views/YearView.svelte";
  import PlaylistsView from "./lib/views/PlaylistsView.svelte";
  import PlaylistView from "./lib/views/PlaylistView.svelte";
  import BrowseView from "./lib/views/BrowseView.svelte";
  import MenuRootsView from "./lib/views/MenuRootsView.svelte";
  import MusicView from "./lib/views/MusicView.svelte";
  import { menuPlace, roots, type MenuSection } from "./lib/plugins.svelte";

  app.start();
  onDestroy(() => app.stop());
  // The radio services' and apps' names also name untitled streams
  // ("SpotOn" for spoton://...), so learn them at once.
  void roots.load("apps");
  void roots.load("radio");

  const section = $derived(ROUTES.find((r) => r.id === app.route) ?? ROUTES[0]);
  const ownTitle = $derived(OWN_PAGES[app.where.page] ?? "");
  const detail = $derived(!ownTitle && app.where.page !== app.where.section);

  // Keyboard shortcuts: see lib/shortcuts.ts ("?" lists them).
  function onKey(e: KeyboardEvent) {
    handleShortcut(e);
  }

  // Each page is named after its heading: in the window title (tabs,
  // history), and read out by screen readers after a page change. Focus
  // goes to the page when what had it went away (a clicked album card).
  let main: HTMLElement;
  let announcement = $state("");
  onMount(() => {
    let shown = "";
    let navigated = false;
    const update = () => {
      const h1 = [...main.querySelectorAll("h1")].find((h) => h.offsetParent)?.textContent?.trim() ?? "";
      if (!h1 || h1 === shown) return;
      shown = h1;
      document.title = `${h1} · Kora`;
      if (navigated) {
        announcement = h1;
        navigated = false;
      }
    };
    const watch = new MutationObserver(update);
    watch.observe(main, { subtree: true, childList: true, characterData: true });
    const onHash = () => {
      navigated = true;
      shown = "";
      requestAnimationFrame(() => {
        const a = document.activeElement;
        if (!a || a === document.body || !a.isConnected) main.focus({ preventScroll: true });
        update();
      });
    };
    addEventListener("hashchange", onHash);
    update();
    return () => {
      watch.disconnect();
      removeEventListener("hashchange", onHash);
    };
  });

  function skip(e: MouseEvent) {
    e.preventDefault();
    main.focus();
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

<a class="skip" href="#main" onclick={skip}>Skip to content</a>
<p class="sr-only" aria-live="polite">{announcement}</p>

<div class="shell" class:with-queue={app.queueOpen && app.where.page !== "queue"}>
  <Nav variant="sidebar" />

  <main id="main" tabindex="-1" bind:this={main}>
    <div class="topbar">
      {#if detail}
        <a class="back" class:on-photo={app.where.page === "artist"} href="#/{section.id}" onclick={back}><Icon name="back" size={18} />{section.label}</a>
      {:else}
        {#if !ownTitle && !["favorites", "radio", "apps"].includes(section.id)}
          <a class="back to-music" href="#/music"><Icon name="back" size={18} />Music</a>
        {/if}
        <h1 class="page-title">{ownTitle || section.label}</h1>
      {/if}
      <div class="top-search"><SearchBox /></div>
      <PlayerPicker />
    </div>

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
      {:else if app.where.page === "genre"}
        {#key app.where.params[0]}<GenreView id={app.where.params[0]} />{/key}
      {:else if app.where.page === "year"}
        {#key app.where.params[0]}<YearView id={app.where.params[0]} />{/key}
      {:else if app.where.page === "playlist"}
        {#key app.where.params[0]}<PlaylistView id={app.where.params[0]} />{/key}
      {:else if app.where.page === "browse"}
        {#key app.where.key}
          <BrowseView place={menuPlace(app.where.section as MenuSection, app.where.params)} />
        {/key}
      {:else if app.where.page === "favorites"}
        <BrowseView place={menuPlace("favorites", [])} heading={false} />
      {:else if app.where.page === "radio" || app.where.page === "apps"}
        <MenuRootsView which={app.where.page} />
      {:else if app.where.page === "albums"}
        <AlbumsView />
      {:else if app.where.page === "artists"}
        <ArtistsView />
      {:else if app.where.page === "new"}
        <NewView />
      {:else if app.where.page === "random"}
        <RandomView />
      {:else if app.where.page === "genres"}
        <GenresView />
      {:else if app.where.page === "years"}
        <YearsView />
      {:else if app.where.page === "playlists"}
        <PlaylistsView />
      {:else if app.where.page === "search"}
        <SearchView />
      {:else if app.where.page === "music"}
        <MusicView />
      {:else if app.where.page === "queue"}
        <div class="queue-page"><QueuePanel variant="page" /></div>
      {:else}
        <p class="muted">
          {section.label} arrive in a later pull request. Your server has {app.server.albums.toLocaleString()} albums,
          {app.server.artists.toLocaleString()} artists and {app.server.songs.toLocaleString()} songs.
        </p>
      {/if}
    {/if}
  </main>

  {#if app.queueOpen && app.where.page !== "queue"}
    <aside class="queue-col" aria-label="Queue"><QueuePanel /></aside>
  {/if}

  <PlayerBar />
  <PhoneBar />
</div>

<NowPlaying />
<PlaybackSheet />
<PhoneMenu />
<ShortcutsHelp />
<Toasts />

<style>
  /* Hidden until a keyboard user tabs to it: the first stop on the page. */
  .skip {
    position: fixed;
    top: 0.75rem;
    left: 0.75rem;
    z-index: 100;
    padding: 0.75rem 1.25rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
    text-decoration: none;
    transform: translateY(-200%);
  }
  .skip:focus {
    transform: none;
  }
  /* Focus lands on the page itself after Skip or a page change; no ring
     round the whole page for that. */
  main:focus {
    outline: none;
    box-shadow: none;
  }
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
  .shell > :global(nav.tabs) {
    grid-area: tabs;
  }
  .shell.with-queue {
    grid-template-columns: 14.5rem minmax(0, 1fr) 22rem;
    grid-template-areas:
      "nav main queue"
      "bar bar bar";
  }
  .queue-col {
    grid-area: queue;
    min-height: 0;
    border-left: 1px solid var(--border);
    background: var(--surface);
  }
  .top-search {
    display: contents;
  }
  /* The queue page: the panel fills the space and scrolls by itself. */
  main:has(> .queue-page) {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .queue-page {
    flex: 1;
    min-height: 0;
    margin-top: 1rem;
    max-width: 48rem;
  }
  .topbar {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .page-title {
    flex: 0 1 auto;
    margin-right: auto !important;
    min-width: 0;
    margin: 0;
    font-size: 1.875rem;
    line-height: 1.2;
  }
  .back {
    margin-right: auto;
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
  /* Only a phone needs a way back to the Music screen: a desktop has the sidebar. */
  .to-music {
    display: none;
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

  /* Not enough room for the queue column: it stays on its own page. */
  @media (max-width: 1100px) {
    .shell.with-queue {
      grid-template-columns: 14.5rem minmax(0, 1fr);
      grid-template-areas:
        "nav main"
        "bar bar";
    }
    .queue-col {
      display: none;
    }
  }

  @media (max-width: 720px) {
    .shell,
    .shell.with-queue {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) auto;
      grid-template-areas: "main" "bar";
    }
    .top-search {
      display: none;
    }
    /* The phone's artist page has no photo behind the back link. */
    .back.on-photo {
      background: none;
      color: var(--text-2);
    }
    .to-music {
      display: inline-flex;
      flex-basis: 100%;
      margin-left: -0.5rem;
    }
    main {
      padding: 1rem 1.125rem 1.5rem;
      padding-top: max(1rem, env(safe-area-inset-top));
    }
    .page-title {
      font-size: 1.75rem;
    }
    /* On a phone the queue page fills the screen above the player. */
    .queue-page {
      margin-top: 0.5rem;
    }
  }
</style>
