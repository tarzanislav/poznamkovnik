<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { IKONY_HIER, type MenoIkonyHry } from './ikony'

  let { meno, velkost = 24 }: { meno: MenoIkonyHry; velkost?: number } = $props()
</script>

<svg width={velkost} height={velkost} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {#each IKONY_HIER[meno] as cesta (cesta)}
    {@const plna = cesta.startsWith('*')}
    <path d={plna ? cesta.slice(1) : cesta} class:plna />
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
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .plna {
    fill: currentColor;
    stroke: none;
  }
</style>
