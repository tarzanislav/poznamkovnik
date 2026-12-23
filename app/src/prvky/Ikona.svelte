<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { IKONY, type MenoIkony } from './ikony'

  let { meno, velkost = 24 }: { meno: MenoIkony; velkost?: number } = $props()
</script>

<svg width={velkost} height={velkost} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {#each IKONY[meno] as cesta (cesta)}
    {#if cesta.startsWith('*')}
      <path d={cesta.slice(1)} class="plna" />
    {:else}
      <path d={cesta} />
    {/if}
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .plna {
    fill: currentColor;
    stroke: none;
  }
</style>
