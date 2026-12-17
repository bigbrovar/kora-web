// Keyboard shortcuts: one list, used by the key handler and by the "?"
// panel that shows them. None fire while typing in a box, with Ctrl, Alt
// or Cmd held, or when a control has already used the key (the queue's
// drag handles and the sliders use the arrow keys).

import { app } from "./app.svelte";

export interface Shortcut {
  /** As shown in the panel. */
  keys: string[];
  does: string;
  /** Whether a key event is this shortcut. */
  match: (e: KeyboardEvent) => boolean;
  run: () => void;
}

const VOLUME_STEP = 5;

/** Volume up or down, unless LMS doesn't control this player's volume
 *  (bit-perfect: the amplifier sets it); then say so. */
function changeVolume(by: number): void {
  if (!app.status.useVolumeControl) {
    app.toast("This player's volume is set on its amplifier");
    return;
  }
  app.setVolume(Math.min(100, Math.max(0, app.status.volume + by)));
}

/** A letter key, with or without Caps Lock, but not with Shift. */
const letter = (e: KeyboardEvent, l: string) => !e.shiftKey && e.key.toLowerCase() === l;

/** The play button that belongs to a focused album card, album row, genre
 *  or playlist row, or menu row (out of the Tab order since the
 *  accessibility pass), so P can press it. */
function focusedPlayButton(): HTMLButtonElement | null {
  const el = document.activeElement;
  return el?.parentElement?.querySelector<HTMLButtonElement>(":scope > button[data-play]") ?? null;
}

export const SHORTCUTS: Shortcut[] = [
  {
    keys: ["Space"],
    does: "Play or pause",
    match: (e) => e.code === "Space" && !e.shiftKey,
    run: () => void app.togglePlay(),
  },
  {
    keys: ["Shift", "→"],
    does: "Next song",
    match: (e) => e.shiftKey && e.key === "ArrowRight",
    run: () => void app.next(),
  },
  {
    keys: ["Shift", "←"],
    does: "Previous song",
    match: (e) => e.shiftKey && e.key === "ArrowLeft",
    run: () => void app.previous(),
  },
  {
    keys: ["Shift", "↑"],
    does: "Volume up",
    match: (e) => e.shiftKey && e.key === "ArrowUp",
    run: () => changeVolume(VOLUME_STEP),
  },
  {
    keys: ["Shift", "↓"],
    does: "Volume down",
    match: (e) => e.shiftKey && e.key === "ArrowDown",
    run: () => changeVolume(-VOLUME_STEP),
  },
  {
    keys: ["S"],
    does: "Shuffle on or off",
    match: (e) => letter(e, "s"),
    run: () => void app.toggleShuffle(),
  },
  {
    keys: ["R"],
    does: "Repeat: off, this song, the queue, Don't Stop The Music",
    match: (e) => letter(e, "r"),
    run: () => void app.cycleRepeat(),
  },
  {
    keys: ["Q"],
    does: "Show or hide the queue",
    match: (e) => letter(e, "q"),
    run: () => {
      // The queue column needs a wide window; otherwise the Queue page.
      if (matchMedia("(min-width: 1101px)").matches) app.toggleQueue();
      else if (app.where.page === "queue") history.back();
      else location.hash = "#/queue";
    },
  },
  {
    keys: ["N"],
    does: "Open Now Playing",
    match: (e) => letter(e, "n"),
    run: () => (app.nowPlayingOpen = true),
  },
  {
    keys: ["P"],
    does: "Play the album, playlist or item that has focus",
    match: (e) => letter(e, "p"),
    run: () => focusedPlayButton()?.click(),
  },
  {
    keys: ["/"],
    does: "Search your library",
    match: (e) => e.key === "/",
    run: () => {
      const box = [...document.querySelectorAll<HTMLInputElement>("[data-search]")].find((b) => b.offsetParent);
      box?.focus();
    },
  },
  {
    keys: ["?"],
    does: "Show these shortcuts",
    match: (e) => e.key === "?",
    run: () => (app.shortcutsOpen = true),
  },
];

/** Handle a key pressed anywhere: true if it was a shortcut. */
export function handleShortcut(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return false;
  const t = e.target as HTMLElement;
  if (t.closest("input, textarea, select, [contenteditable], [role=slider]")) return false;
  const s = SHORTCUTS.find((x) => x.match(e));
  if (!s) return false;
  // Space on a button or link presses it; leave that alone.
  if (s.keys[0] === "Space" && t.closest("button, a, summary, [popover]")) return false;
  e.preventDefault();
  s.run();
  return true;
}
