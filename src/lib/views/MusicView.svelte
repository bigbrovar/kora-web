<!--
  The phone's Music screen: a search field, then every part of the
  library and the sources as rows. The phone has no sidebar, so this is the way
  to Artists, Genres and the rest. Works on a desktop too.
-->
<script lang="ts">
  import { ROUTES } from "../app.svelte";
  import Icon from "../components/Icon.svelte";
  import SearchBox from "../components/SearchBox.svelte";

  const SOURCES = ["favorites", "radio", "apps"];
  const library = ROUTES.filter((r) => !SOURCES.includes(r.id));
  const sources = ROUTES.filter((r) => SOURCES.includes(r.id));
</script>

<div class="music">
  <div class="search"><SearchBox /></div>

  {#each [["Library", library], ["Sources", sources]] as const as [heading, items] (heading)}
    <h2>{heading}</h2>
    <ul aria-label={heading}>
      {#each items as r (r.id)}
        <li>
          <a href="#/{r.id}">
            <span>{r.label}</span>
            <Icon name="forward" size={14} />
          </a>
        </li>
      {/each}
    </ul>
  {/each}
</div>

<style>
  .music {
    max-width: 36rem;
    margin-top: 1rem;
  }
  /* A desktop already has the search field in the top bar. */
  .search {
    display: none;
  }
  @media (max-width: 720px) {
    .search {
      display: flex;
    }
  }
  h2 {
    margin: 28px 0 2px;
        font-size: var(--text-sm);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--text-muted);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    border-bottom: 1px solid var(--border);
  }
  a {
    min-height: 48px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    color: var(--text);
        font-size: var(--text-md);
    font-weight: 600;
    text-decoration: none;
  }
  a :global(svg) {
    color: var(--text-muted);
    stroke-width: 1.2;
  }
  a:hover {
    color: var(--text-muted);
  }
</style>
