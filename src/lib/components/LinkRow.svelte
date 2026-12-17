<!-- A genre or playlist in a list: an icon and the name open its page; a
     play button plays it all. -->
<script lang="ts">
  import { app } from "../app.svelte";
  import type { Item } from "../lms";
  import Icon from "./Icon.svelte";

  let { item, href, icon }: { item: Item; href: string; icon: string } = $props();
</script>

<div class="row">
  <a {href} class="link">
    <span class="icon"><Icon name={icon} size={18} /></span>
    <span class="title" title={item.title}>{item.title}</span>
    <Icon name="back" size={16} />
  </a>
  <!-- Out of the Tab order: one stop per item (Enter opens it, and Play is
       the first button there). Mouse, touch, screen readers and the P key still reach it. -->
  <button class="play" tabindex="-1" data-play aria-label="Play {item.title}" title="Play" onclick={() => app.play(item)}>
    <Icon name="play" size={18} />
  </button>
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 100%;
    border-bottom: 1px solid var(--border);
  }
  .row:hover {
    background: var(--hover);
  }
  .link {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0 0.5rem;
    color: var(--text);
    text-decoration: none;
    border-radius: 8px;
  }
  /* The "back" chevron turned round: this opens a page. */
  .link > :global(svg) {
    margin-left: auto;
    transform: rotate(180deg);
    color: var(--text-muted);
  }
  .icon {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: var(--raised);
    color: var(--accent-text);
  }
  .title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }
  .play {
    flex: none;
    width: 2.5rem;
    height: 2.5rem;
    margin-right: 0.25rem;
    display: grid;
    place-items: center;
    border: 1px solid var(--border-strong);
    border-radius: 50%;
    background: none;
    color: var(--text);
  }
  .play:hover {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
  }

  /* One main action per row: opening it. Play shows on hover with a
     mouse; on touch it is in the page the row opens (and the P key). */
  .play {
    border: none;
    opacity: 0;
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
</style>
