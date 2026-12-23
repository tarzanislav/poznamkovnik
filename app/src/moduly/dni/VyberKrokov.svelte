<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Koľko dní vopred upozorniť; dá sa vybrať viac možností alebo žiadna. -->
<script lang="ts">
  import Ikona from '../../prvky/Ikona.svelte'
  import { dtxt } from './texty.svelte'

  let { nazov, kroky, zmena }: { nazov: string; kroky: readonly number[]; zmena: (kroky: readonly number[]) => void } = $props()

  const PONUKA = [0, 1, 3, 7, 14, 30]
  const ponuka = $derived([...new Set([...PONUKA, ...kroky])].sort((a, b) => a - b))
  const prepni = (k: number) => zmena((kroky.includes(k) ? kroky.filter((x) => x !== k) : [...kroky, k]).toSorted((a, b) => b - a))
</script>

<fieldset>
  <legend class="popis-pola">{nazov}</legend>
  <div>
    {#each ponuka as k (k)}
      <button type="button" class="tl" aria-pressed={kroky.includes(k)} onclick={() => prepni(k)}>{#if kroky.includes(k)}<Ikona meno="fajka" velkost={18} />{/if}{k === 0 ? dtxt().kroky.vDen : dtxt().kroky.vopred(k)}</button>
    {/each}
  </div>
  {#if kroky.length === 0}<p class="male tlmene" role="status">{dtxt().kroky.nikdy}</p>{/if}
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .tl {
    padding: 6px 14px;
    border: 2px solid transparent;
    background: var(--stlacene);
    color: var(--text);
    font-size: var(--p-2);
  }
  .tl[aria-pressed='true'] {
    border-color: var(--pero);
    background: none;
  }
  p {
    margin-top: 6px;
  }
</style>
