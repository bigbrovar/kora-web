<script lang="ts">
  import { app } from "../app.svelte";
  import Icon from "./Icon.svelte";
  import Slider from "./Slider.svelte";

  const v = $derived(app.status.volume);
</script>

<!-- Nothing for a bit-perfect player: its amplifier sets the volume, and
     LMS's would do nothing (use_volume_control is 0). -->
{#if app.status.useVolumeControl}
<div class="volume">
  <span class="glyph" title={app.status.muted ? "Muted" : `Volume ${v}`}>
    <Icon name={app.status.muted || v === 0 ? "muted" : "volume"} size={18} />
  </span>
  <Slider value={v} max={100} label="Volume" valueText="{v}%" oninput={(x) => app.setVolume(x)} onchange={(x) => app.setVolume(x)} />
</div>
{/if}

<style>
  .volume {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
  }
  .glyph {
    color: var(--text-muted);
  }
</style>
