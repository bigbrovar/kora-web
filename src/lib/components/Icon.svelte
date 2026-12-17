<!--
  A small set of hand-drawn 24×24 icons. Filled shapes for the transport
  buttons (they read better small); 2px strokes for everything else.
  Icons are decorative: the button around them carries the label.
-->
<script lang="ts" module>
  type Shape = { d: string; fill?: boolean };
  const ICONS: Record<string, Shape[]> = {
    play: [{ d: "M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z", fill: true }],
    pause: [{ d: "M6 5h4v14H6zM14 5h4v14h-4z", fill: true }],
    previous: [{ d: "M5 5h2.5v14H5zM19 6.2v11.6a1 1 0 0 1-1.55.84L9.3 13a1.2 1.2 0 0 1 0-2l8.15-5.64A1 1 0 0 1 19 6.2z", fill: true }],
    next: [{ d: "M16.5 5H19v14h-2.5zM5 6.2v11.6a1 1 0 0 0 1.55.84L14.7 13a1.2 1.2 0 0 0 0-2L6.55 5.36A1 1 0 0 0 5 6.2z", fill: true }],
    shuffle: [{ d: "M3 7h3c4.5 0 6.5 10 11 10h3M3 17h3c1.8 0 3-1.6 4.1-3.6M13.9 9.6C15 7.6 16.2 7 18 7h2M17 4l3 3-3 3M17 14l3 3-3 3" }],
    // Line versions for the phone's calm Now Playing.
    "play-line": [{ d: "M8 5.5v13l11-6.5z" }],
    "pause-line": [{ d: "M9 6v12M15 6v12" }],
    "previous-line": [{ d: "M6 5v14M19 5.5v13L8.5 12z" }],
    "next-line": [{ d: "M18 5v14M5 5.5v13L15.5 12z" }],
    repeat: [{ d: "M17 3.5l3 3-3 3M4 11.5V10a3.5 3.5 0 0 1 3.5-3.5H20M7 20.5l-3-3 3-3M20 12.5V14a3.5 3.5 0 0 1-3.5 3.5H4" }],
    // Repeat struck through: off.
    "repeat-off": [{ d: "M17 3.5l3 3-3 3M4 11.5V10a3.5 3.5 0 0 1 3.5-3.5H20M7 20.5l-3-3 3-3M20 12.5V14a3.5 3.5 0 0 1-3.5 3.5H4M3.5 3.5l17 17" }],
    // Repeat with a "1" inside: this song.
    "repeat-one": [{ d: "M17 3.5l3 3-3 3M4 11.5V10a3.5 3.5 0 0 1 3.5-3.5H20M7 20.5l-3-3 3-3M20 12.5V14a3.5 3.5 0 0 1-3.5 3.5H4M11 10.6l1.5-1v4.8" }],
    // Infinity: Don't Stop The Music keeps going.
    dstm: [{ d: "M12 12c-1.9-2.6-3.5-3.9-5.4-3.9a3.9 3.9 0 0 0 0 7.8c1.9 0 3.5-1.3 5.4-3.9zm0 0c1.9 2.6 3.5 3.9 5.4 3.9a3.9 3.9 0 0 0 0-7.8c-1.9 0-3.5 1.3-5.4 3.9z" }],
    link: [{ d: "M10 13.5a4 4 0 0 0 5.7.3l3-3a4 4 0 0 0-5.7-5.6l-1.2 1.2M14 10.5a4 4 0 0 0-5.7-.3l-3 3a4 4 0 0 0 5.7 5.6l1.2-1.2" }],
    volume: [{ d: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z", fill: true }, { d: "M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" }],
    muted: [{ d: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z", fill: true }, { d: "M16 9.5l5 5M21 9.5l-5 5" }],
    speaker: [{ d: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 17.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM12 7.2v.1" }],
    power: [{ d: "M12 3.5v8M6.6 7a7.5 7.5 0 1 0 10.8 0" }],
    check: [{ d: "M5 12.5l4.5 4.5L19 7.5" }],
    chevron: [{ d: "M6 9l6 6 6-6" }],
    close: [{ d: "M6 6l12 12M18 6L6 18" }],
    disc: [{ d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" }],
    user: [{ d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.2-3.5 4-5.5 7.5-5.5s6.3 2 7.5 5.5" }],
    sparkle: [{ d: "M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" }],
    dice: [{ d: "M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5zM8.5 8.5v.1M15.5 8.5v.1M12 12v.1M8.5 15.5v.1M15.5 15.5v.1" }],
    tag: [{ d: "M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1.5 1.5 0 0 1 0 2.1l-6.7 6.7a1.5 1.5 0 0 1-2.1 0zM8 8v.1" }],
    calendar: [{ d: "M5.5 5h13a2 2 0 0 1 2 2v11.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17M8 3v4M16 3v4" }],
    list: [{ d: "M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5v.1M4.5 12v.1M4.5 17.5v.1" }],
    star: [{ d: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" }],
    radio: [{ d: "M4.5 9h15a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-8A1.5 1.5 0 0 1 4.5 9zM5 9l11-5M16 17a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 13h4M6.5 16h4" }],
    apps: [{ d: "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z" }],
    search: [{ d: "M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5L20.5 20.5" }],
    alert: [{ d: "M12 3.5l9 16H3zM12 10v4.5M12 17.2v.1" }],
    more: [{ d: "M5 10.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM12 10.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM19 10.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z", fill: true }],
    back: [{ d: "M15 6l-6 6 6 6" }],
    forward: [{ d: "M9 6l6 6-6 6" }],
    // HiFiBerryOS's thin chevrons and menu, for the phone.
    "chevron-thin-down": [{ d: "M4 9l8 7 8-7" }],
    "chevron-thin-up": [{ d: "M4 15l8-7 8 7" }],
    menu: [{ d: "M4 7h16M4 12h16M4 17h16" }],
    shelf: [{ d: "M5 4v16M10 4v16M15 4l4 16" }],
    queue: [{ d: "M4 6h12M4 11h12M4 16h7M17 14v6l4-3z" }],
    grip: [{ d: "M9 5.5v.1M15 5.5v.1M9 12v.1M15 12v.1M9 18.5v.1M15 18.5v.1" }],
    library: [{ d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" }],
  };
  export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
  let { name, size = 20 }: { name: string; size?: number } = $props();
  const shapes = $derived(ICONS[name] ?? []);
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  aria-hidden="true"
  focusable="false"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  {#each shapes as s, i (i)}
    <path d={s.d} fill={s.fill ? "currentColor" : "none"} stroke={s.fill ? "none" : "currentColor"} />
  {/each}
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }
</style>
