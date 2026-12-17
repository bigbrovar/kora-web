<!-- Short confirmations ("Playing next: …") at the bottom of the screen,
     read out by screen readers too. -->
<script lang="ts">
  import { app } from "../app.svelte";
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each app.toasts as t (t.id)}
    <div class="toast">{t.text}</div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    left: 50%;
    bottom: 7.25rem;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    width: max-content;
    max-width: calc(100vw - 2rem);
    pointer-events: none;
    z-index: 20;
  }
  .toast {
    padding: 0.625rem 1.125rem;
    border-radius: var(--radius);
    background: var(--play-bg);
    color: var(--play-fg);
    font-size: var(--text-sm);
    font-weight: 500;
    box-shadow: var(--shadow);
    overflow-wrap: anywhere;
    text-align: center;
    animation: rise 0.2s ease-out;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
  @media (max-width: 720px) {
    .toasts {
      bottom: 6rem;
    }
  }
</style>
