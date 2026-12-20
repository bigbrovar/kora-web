<!--
  One entry in a server menu (Favorites, a radio service, an app):
  - opens a level (a folder, an album, a search): a link, with a play
    button too when it can be played as a whole;
  - plays (a station, a song): the row plays it;
  - neither (a note such as "Sign in on the server"): plain text.
  The "…" button offers Play next and Add to queue for anything playable.
-->
<script lang="ts">
  import { app } from "../app.svelte";
  import type { Item } from "../lms";
  import { entryHref, remember, type MenuSection } from "../plugins.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  let {
    item,
    section,
    onmore,
  }: { item: Item; section: MenuSection; onmore: (e: MouseEvent, it: Item) => void } = $props();

  const search = $derived(item.extra.type === "search");
  const placeholder = $derived(search ? "search" : section === "radio" ? "radio" : item.browsable ? "list" : "disc");
  const current = $derived(!!item.extra.url && app.status.title === item.title);
</script>

{#snippet body()}
  {#if item.browsable || item.playable || item.art}
    <span class="art"><Cover src={item.art.replace(/cover\.png$/, "cover_100x100_o")} icon={placeholder} /></span>
  {/if}
  <span class="names">
    <span class="title" title={item.title}>{item.title}</span>
    {#if item.subtitle}<span class="sub" title={item.subtitle}>{item.subtitle}</span>{/if}
  </span>
{/snippet}

<div class="row" class:current>
  {#if item.browsable}
    <a class="main" href={entryHref(section, item)} onclick={() => remember(item)}>
      {@render body()}
      <span class="go"><Icon name="back" size={16} /></span>
    </a>
  {:else if item.playable}
    <button class="main" title="Play {item.title}" onclick={() => app.play(item)}>
      {@render body()}
    </button>
  {:else}
    <div class="main text">{@render body()}</div>
  {/if}
  {#if item.playable}
    {#if item.browsable}
      <!-- Out of the Tab order: its page, one Enter away, starts with Play. The P key presses it. -->
      <button class="round play" tabindex="-1" data-play aria-label="Play {item.title}" title="Play" onclick={() => app.play(item)}>
        <Icon name="play" size={18} />
      </button>
    {/if}
    <button class="round more" aria-label="More for {item.title}" aria-haspopup="menu" onclick={(e) => onmore(e, item)}>
      <Icon name="more" size={18} />
    </button>
  {/if}
</div>

<style>
  .row {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    border-radius: 8px;
  }
  .row:hover {
    background: var(--hover);
  }
  .main {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0 0.5rem;
    border: none;
    border-radius: 8px;
    background: none;
    color: var(--text);
    text-align: left;
    text-decoration: none;
  }
  .art {
    flex: none;
    width: 2.75rem;
  }
  .art :global(.cover) {
    border-radius: 6px;
  }
  .names {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .title,
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    font-weight: 500;
  }
  .current .title {
    color: var(--playing);
  }
  .sub {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }
  .text .title {
    font-weight: 400;
    color: var(--text-2);
    white-space: normal;
  }
  /* The "back" chevron turned round: this opens a page. */
  .go {
    flex: none;
    display: grid;
    color: var(--text-muted);
    transform: rotate(180deg);
  }
  .round {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: none;
  }
  .play {
    border: none;
    color: var(--text);
    opacity: 0;
  }
  .play:hover {
    background: var(--accent);
    color: var(--on-accent);
  }
  .row:hover .play,
  .play:focus-visible {
    opacity: 1;
  }
  @media (hover: none) {
    .play {
      display: none;
    }
  }
  .more {
    border: none;
    color: var(--text-muted);
  }
  .more:hover {
    background: var(--hover);
    color: var(--text);
  }
</style>
