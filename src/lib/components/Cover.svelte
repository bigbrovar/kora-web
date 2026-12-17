<!--
  Album artwork, with a quiet placeholder while it loads and when an album
  has no art. Long lists only draw the rows near the screen (VirtualGrid),
  so the picture loads as soon as it is drawn.
-->
<script lang="ts" module>
  // Pictures this page has already shown: a row that scrolls back into
  // view draws its cover at once instead of fading it in again.
  const seen = new Set<string>();
</script>

<script lang="ts">
  import Icon from "./Icon.svelte";

  let {
    src,
    alt = "",
    round = false,
    icon = "disc",
    contain = false,
  }: {
    src: string;
    alt?: string;
    round?: boolean;
    /** Shown when there's no picture. */
    icon?: string;
    /** Fit the whole picture in (logos), rather than fill the square. */
    contain?: boolean;
  } = $props();
  let failed = $state(false);
  let loaded = $state(false);

  $effect(() => {
    failed = false;
    loaded = seen.has(src);
  });

  function onload() {
    seen.add(src);
    loaded = true;
  }
</script>

<span class="cover" class:round class:loaded class:known={seen.has(src)} class:contain>
  {#if src && !failed}
    <img {src} {alt} decoding="async" {onload} onerror={() => (failed = true)} />
  {/if}
  {#if !src || failed}
    <span class="none"><Icon name={icon} size={28} /></span>
  {/if}
</span>

<style>
  .cover {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 8px;
    overflow: hidden;
    background: var(--raised);
  }
  .round {
    border-radius: 50%;
  }
  img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
    opacity: 0;
    /* Small covers in a list (VirtualGrid sets this) just appear. */
    transition: opacity var(--cover-fade, 0.2s);
  }
  .loaded img {
    opacity: 1;
  }
  .known img {
    transition: none;
  }
  .contain img {
    object-fit: contain;
    padding: 12%;
  }
  .none {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--text-muted);
  }
</style>
