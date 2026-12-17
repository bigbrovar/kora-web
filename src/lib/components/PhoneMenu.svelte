<!--
  The phone's menu, as HiFiBerryOS's (nav.full on a phone): a dark panel
  that slides in from the right, 80% wide up to 300px, above the player
  bar, with the page dimmed behind. Kora's sections, then the chosen
  player's: its players and sync, and playback (shuffle, repeat, when the
  queue ends), which open the playback sheet. The bar's menu button
  toggles it; Esc or a tap outside closes it (a popover).
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";

  let menu: HTMLElement;

  const SECTIONS = [
    { label: "Music", icon: "shelf", href: "#/music", on: () => !["favorites", "radio", "apps", "queue", "search"].includes(app.where.section || app.where.page) },
    { label: "Up next", icon: "queue", href: "#/queue", on: () => app.where.page === "queue" },
    { label: "Favorites", icon: "star", href: "#/favorites", on: () => app.where.section === "favorites" },
    { label: "Radio", icon: "radio", href: "#/radio", on: () => app.where.section === "radio" },
    { label: "Apps", icon: "apps", href: "#/apps", on: () => app.where.section === "apps" },
  ];

  function close() {
    menu.hidePopover();
  }

  function openNowPlaying() {
    close();
    app.nowPlayingOpen = true;
  }

  function openSheet() {
    close();
    app.playbackSheetOpen = true;
  }
</script>

<nav
  id="phone-menu"
  popover
  bind:this={menu}
  aria-label="Menu"
  ontoggle={(e) => (app.phoneMenuOpen = (e as ToggleEvent).newState === "open")}
>
  <ul>
    <li>
      <button class="row" onclick={openNowPlaying}><Icon name="disc" size={20} />Now Playing</button>
    </li>
    {#each SECTIONS as s (s.href)}
      <li>
        <a class="row" href={s.href} aria-current={s.on() ? "page" : undefined} onclick={close}>
          <Icon name={s.icon} size={20} />{s.label}
        </a>
      </li>
    {/each}
  </ul>

  {#if app.player}
    <h2>{app.player.name}</h2>
    <ul>
      <li>
        <button class="row" onclick={openSheet}>
          <Icon name="speaker" size={20} /><span class="grow">Players and sync</span>
          {#if app.status.sync.length}<span class="value">+{app.status.sync.length}</span>{/if}
        </button>
      </li>
      <li>
        <button class="row" onclick={openSheet}>
          <Icon name="repeat" size={20} /><span class="grow">Playback</span>
          {#if app.dstmName}<span class="value">{app.dstmName}</span>{/if}
        </button>
      </li>
    </ul>
  {/if}
</nav>

<style>
  #phone-menu {
    position: fixed;
    inset: 0 0 calc(4rem + env(safe-area-inset-bottom)) auto;
    width: min(80%, 300px);
    height: auto;
    max-height: none;
    margin: 0;
    padding: max(50px, env(safe-area-inset-top)) 0 20px;
    border: none;
    background: var(--bg);
    color: var(--text);
    border-left: 1px solid var(--border);
    overflow-y: auto;
    box-shadow: var(--shadow);
    font-family: var(--calm-font);
    font-size: var(--text-md);
    font-weight: 400;
    -webkit-font-smoothing: antialiased;
    transition:
      transform 0.5s var(--calm-ease),
      overlay 0.5s allow-discrete,
      display 0.5s allow-discrete;
    transform: translateX(100%);
  }
  #phone-menu:popover-open {
    transform: none;
  }
  @starting-style {
    #phone-menu:popover-open {
      transform: translateX(100%);
    }
  }
  /* Dims the page, not the player bar under the menu. */
  #phone-menu::backdrop {
    inset: 0 0 calc(4rem + env(safe-area-inset-bottom)) 0;
    background: rgba(0, 0, 0, 0.45);
  }
  #phone-menu :global(svg) {
    stroke-width: 1.6;
    flex: none;
  }
  #phone-menu :global(:focus-visible) {
    box-shadow: inset 0 0 0 2px var(--text);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    margin: 0 20px;
    border-bottom: 1px solid var(--border);
  }
  .row {
    width: 100%;
    min-height: 46px;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-2);
    font: inherit;
    text-align: left;
    text-decoration: none;
  }
  .row[aria-current="page"] {
    color: var(--text);
    font-weight: 600;
  }
  .grow {
    flex: 1;
    min-width: 0;
  }
  .value {
    max-width: 40%;
    color: var(--text-muted);
    font-size: 0.8em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h2 {
    margin: 24px 20px 2px;
    font-family: var(--calm-font);
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text-muted);
  }
  @media (prefers-reduced-motion: reduce) {
    #phone-menu {
      transition: none;
    }
  }
</style>
