<!--
  The "…" menu for a song, shared by every list. One menu for the whole
  page, opened next to the button that asked for it: open(button, title,
  actions). Arrow keys move, Enter picks, Esc or a click outside closes.
-->
<script lang="ts" module>
  export interface MenuAction {
    label: string;
    icon: string;
    run: () => void;
  }
</script>

<script lang="ts">
  import Icon from "./Icon.svelte";

  let menu: HTMLElement;
  let title = $state("");
  let actions = $state<MenuAction[]>([]);
  let pos = $state({ top: 0, left: 0 });

  export function open(anchor: HTMLElement, forTitle: string, list: MenuAction[]) {
    const r = anchor.getBoundingClientRect();
    title = forTitle;
    actions = list;
    const width = 232;
    const height = list.length * 44 + 14;
    pos = {
      left: Math.max(8, Math.min(r.right - width, innerWidth - width - 8)),
      top: r.bottom + 4 + height > innerHeight ? Math.max(8, r.top - 4 - height) : r.bottom + 4,
    };
    menu.showPopover();
    requestAnimationFrame(() => menu.querySelector("button")?.focus());
  }

  function pick(a: MenuAction) {
    menu.hidePopover();
    a.run();
  }

  function keys(e: KeyboardEvent) {
    const items = [...menu.querySelectorAll("button")];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") items[(i + 1) % items.length].focus();
    else if (e.key === "ArrowUp") items[(i - 1 + items.length) % items.length].focus();
    else return;
    e.preventDefault();
  }
</script>

<div
  bind:this={menu}
  popover
  role="menu"
  aria-label={title ? `Actions for ${title}` : "Song actions"}
  class="song-menu"
  style="top: {pos.top}px; left: {pos.left}px"
  tabindex="-1"
  onkeydown={keys}
>
  {#each actions as a (a.label)}
    <button role="menuitem" onclick={() => pick(a)}><Icon name={a.icon} size={16} />{a.label}</button>
  {/each}
</div>

<style>
  .song-menu {
    position: fixed;
    margin: 0;
    width: 14.5rem;
    padding: 0.375rem;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
  }
  button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: none;
    border-radius: 8px;
    background: none;
    text-align: left;
  }
  button:hover,
  button:focus-visible {
    background: var(--hover);
    box-shadow: none;
  }
</style>
