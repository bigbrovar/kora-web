<!-- The tab bar along the bottom on a phone, under the mini player. -->
<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";

  const tabs = [
    { href: "#/albums", label: "Library", icon: "library", on: () => app.where.section !== "" },
    { href: "#/search", label: "Search", icon: "search", on: () => app.where.page === "search" },
    { href: "#/queue", label: "Queue", icon: "queue", on: () => app.where.page === "queue" },
  ];
</script>

<nav class="tabs" aria-label="Main">
  {#each tabs as t (t.href)}
    <a href={t.href} aria-current={t.on() ? "page" : undefined}>
      <Icon name={t.icon} size={22} />
      <span>{t.label}</span>
    </a>
  {/each}
</nav>

<style>
  .tabs {
    display: none;
  }
  @media (max-width: 720px) {
    .tabs {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      padding: 0.25rem 0.5rem max(0.5rem, env(safe-area-inset-bottom));
      border-top: 1px solid var(--border);
      background: var(--surface);
    }
    a {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.125rem;
      min-height: 3.25rem;
      padding: 0.375rem 0;
      color: var(--text-muted);
      font-size: var(--text-xs);
      text-decoration: none;
      border-radius: 10px;
    }
    a[aria-current="page"] {
      color: var(--accent-text);
      font-weight: 600;
    }
  }
</style>
