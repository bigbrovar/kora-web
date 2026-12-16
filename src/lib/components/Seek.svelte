<script lang="ts">
  import { app, clock } from "../app.svelte";
  import Slider from "./Slider.svelte";

  const pos = $derived(app.position);
  const dur = $derived(app.status.duration);
</script>

<div class="seek">
  <span class="time">{clock(pos)}</span>
  <Slider
    value={pos}
    max={dur}
    step={1}
    label="Seek"
    valueText="{clock(pos)} of {clock(dur)}"
    onchange={(x) => app.seek(x)}
  />
  <span class="time end">{dur > 0 ? clock(dur) : "–:––"}</span>
</div>

<style>
  .seek {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    width: 100%;
    min-width: 0;
  }
  .time {
    font-size: var(--text-sm);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    min-width: 2.75em;
    flex: none;
  }
  .end {
    text-align: right;
  }
</style>
