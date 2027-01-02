<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prepočet zásuvky: vľavo to, čo v nej je (po desiatich v rade), vedľa políčko, koľko toho žiak napočítal. -->
<script lang="ts">
  import { type Hotovost, hodnotaHotovosti, jeBankovka, kusov, type Nominal, NOMINALY } from '@poznamkovnik/predajna'
  import Nominalka from './Nominal.svelte'
  import { eur, ptxt } from './texty.svelte'

  let { zasuvka, napocitane = $bindable(), sucet = true }: { zasuvka: Hotovost; napocitane: Hotovost; sucet?: boolean } = $props()

  const riadky = $derived(NOMINALY.filter((n) => n <= 10_000 || kusov(zasuvka, n) > 0))
  function zapis(n: Nominal, text: string): void {
    const k = Math.min(9999, Math.max(0, Math.trunc(Number(text) || 0)))
    napocitane = { ...napocitane, [n]: k }
  }
</script>

<div class="prepocet">
  {#each riadky as n (n)}
    {@const je = kusov(zasuvka, n)}
    <label>
      <span class="co"><Nominalka {n} /></span>
      <span class="kopky" class:bankovky={jeBankovka(n)} aria-hidden="true">
        {#each { length: Math.ceil(je / 10) } as _, d (d)}
          <span class="desat">{#each { length: Math.min(10, je - d * 10) } as _, i (i)}<i class="n{n}"></i>{/each}</span>
        {/each}
      </span>
      <input type="number" inputmode="numeric" min="0" max="9999" aria-label={eur(n)} value={napocitane[n] ?? ''} oninput={(e) => zapis(n, e.currentTarget.value)} />
      <span class="hodnota">{eur(n * kusov(napocitane, n))}</span>
    </label>
  {/each}
  {#if sucet}<p class="spolu"><span>{ptxt().zasuvka.spolu}</span><b>{eur(hodnotaHotovosti(napocitane))}</b></p>{/if}
</div>

<style>
  .prepocet {
    display: grid;
    gap: 0.3em;
  }
  label {
    display: grid;
    grid-template-columns: 4.6em minmax(0, 1fr) 4.6em 5.6em;
    align-items: center;
    gap: 0.6em;
    padding: 0.25em 0.5em;
    border-radius: 0.5em;
    background: #2b3531;
  }
  .co {
    display: grid;
    place-items: center;
  }
  .kopky {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3em 0.7em;
  }
  .desat {
    display: flex;
    gap: 2px;
  }
  i {
    width: 0.62em;
    height: 0.62em;
    border-radius: 50%;
    background: #d3ab4c;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.3);
  }
  .n1, .n2, .n5 { background: #cf8c63; }
  .n100 { background: #e3e6e4; }
  .n200 { background: #eecd78; }
  .bankovky i {
    width: 0.5em;
    height: 1em;
    border-radius: 1px;
  }
  .n500 { background: #bcc4be; }
  .n1000 { background: #e0937f; }
  .n2000 { background: #93b5dc; }
  .n5000 { background: #ecb26b; }
  .n10000 { background: #9bca8d; }
  input {
    width: 100%;
    min-height: 2.5em;
    padding: 0 0.4em;
    border: 1px solid #6f8278;
    border-radius: 0.4em;
    background: #f7f8f5;
    color: #17201c;
    font: 650 1.1em var(--pismo);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .hodnota {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .spolu {
    display: flex;
    justify-content: space-between;
    padding: 0.5em;
    font-size: 1.3em;
  }
  @media (max-width: 560px) {
    label {
      grid-template-columns: 4.4em 1fr 4.4em;
    }
    .kopky {
      grid-row: 2;
      grid-column: 1 / -1;
    }
    .hodnota {
      grid-column: 3;
      grid-row: 1;
    }
    input {
      grid-column: 2;
      grid-row: 1;
    }
  }
</style>
