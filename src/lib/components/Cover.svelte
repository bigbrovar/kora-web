<!--
  Album artwork that loads only when near the screen, with a quiet
  placeholder while it loads and when an album has no art.
-->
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
    void src;
    failed = false;
    loaded = false;
  });
</script>

<span class="cover" class:round class:loaded class:contain>
  {#if src && !failed}
    <img {src} {alt} loading="lazy" decoding="async" onload={() => (loaded = true)} onerror={() => (failed = true)} />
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
    transition: opacity 0.2s;
  }
  .loaded img {
    opacity: 1;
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
