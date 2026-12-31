<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Údaj nad hracím stolom: ikona alebo slovo a číslo. Pri zmene čísla poskočí, keď `skok`. -->
<script lang="ts">
  import { animuj } from './pohyb'
  import IkonaHry from './IkonaHry.svelte'
  import type { MenoIkonyHry } from './ikony'

  let { ikona, popis, hodnota, skok = false }: { ikona?: MenoIkonyHry; /** Slovo pre čítačku; bez ikony ho vidno. */ popis: string; hodnota: string | number; skok?: boolean } = $props()

  let cislo: HTMLElement
  let predosla: string | number | undefined
  $effect(() => {
    if (skok && predosla !== undefined && predosla !== hodnota) void animuj(cislo, [{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 260 })
    predosla = hodnota
  })
</script>

<span class="udaj">
  {#if ikona}<IkonaHry meno={ikona} velkost={18} /><span class="len-citacka">{popis}</span>{:else}<span class="slovo">{popis}</span>{/if}
  <b class="cisla" bind:this={cislo}>{hodnota}</b>
</span>

<style>
  .udaj {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 2px 12px;
    border-radius: 999px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text-2);
    font-size: min(var(--p-2), 5vw);
    white-space: nowrap;
  }
  b {
    display: inline-block;
    color: var(--text);
    font-weight: 660;
  }
</style>
