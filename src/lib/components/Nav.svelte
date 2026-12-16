<!--
  Library sections. A sidebar on wide screens; on a phone, a row of chips
  under the header that scrolls sideways.
-->
<script lang="ts">
  import { app, ROUTES } from "../app.svelte";
  import Icon from "./Icon.svelte";

  const library = ROUTES.slice(0, 7);
  const more = ROUTES.slice(7);
</script>

<nav aria-label="Library">
  <ul>
    {#each library as r (r.id)}
      <li>
        <a href="#/{r.id}" aria-current={app.route === r.id ? "page" : undefined}>
          <Icon name={r.icon} size={18} />
          <span>{r.label}</span>
        </a>
      </li>
    {/each}
  </ul>
  <ul class="more">
    {#each more as r (r.id)}
      <li>
        <a href="#/{r.id}" aria-current={app.route === r.id ? "page" : undefined}>
          <Icon name={r.icon} size={18} />
          <span>{r.label}</span>
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  nav {
    padding: 0.75rem 0.5rem;
    overflow-y: auto;
    border-right: 1px solid var(--border);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
  }
  .more {
    margin-top: 0.75rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--border);
  }
  a {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius);
    color: var(--text);
    text-decoration: none;
  }
  a:hover {
    background: var(--hover);
  }
  a[aria-current="page"] {
    background: var(--selected);
    font-weight: 600;
  }
  a :global(svg) {
    color: var(--text-muted);
  }
  a[aria-current="page"] :global(svg) {
    color: var(--accent);
  }

  @media (max-width: 720px) {
    nav {
      display: flex;
      gap: 0.375rem;
      padding: 0.5rem 0.75rem;
      overflow-x: auto;
      overflow-y: hidden;
      border-right: none;
      border-bottom: 1px solid var(--border);
      scrollbar-width: none;
      /* Fade the right edge so the row reads as scrollable, not cut off. */
      mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent);
      padding-right: 2.5rem;
    }
    ul,
    .more {
      flex-direction: row;
      gap: 0.375rem;
      margin: 0;
      padding: 0;
      border: none;
    }
    a {
      white-space: nowrap;
      padding: 0.375rem 0.75rem;
      border: 1px solid var(--border-strong);
      border-radius: 999px;
    }
    a[aria-current="page"] {
      border-color: var(--accent);
    }
  }
</style>
