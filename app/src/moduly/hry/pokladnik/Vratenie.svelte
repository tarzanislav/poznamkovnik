<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vrátenie tovaru podľa dokladu: vybrať doklad, čo sa vracia a ako sa vrátia peniaze. -->
<script lang="ts">
  import { type Doklad, uzVratene } from '@poznamkovnik/predajna'
  import Okno from '../../../prvky/Okno.svelte'
  import { nazovTovaru } from './obsah'
  import type { Stanica } from './stanica.svelte'
  import { eur, kg, ptxt } from './texty.svelte'

  let { s, zavri }: { s: Stanica; zavri: () => void } = $props()

  const t = $derived(ptxt().vratenie)
  const doklady = $derived([...s.p.predosle, ...s.p.doklady].filter((d) => d.druh === 'predaj').toReversed())
  let d = $state.raw<Doklad>()
  /** Koľko sa z ktorého riadka vracia. */
  let kolko = $state<Record<number, number>>({})
  const vybrane = $derived(Object.entries(kolko).flatMap(([riadok, mnozstvo]) => (mnozstvo > 0 ? [{ riadok: Number(riadok), mnozstvo }] : [])))
  function vrat(sposob: 'hotovost' | 'karta'): void {
    if (!d) return
    // Okno sa zavrie prvé, aby nad ním mohlo vyjsť okno s kartou vedúceho.
    zavri()
    s.urob({ co: 'vratenie', doklad: d.cislo, polozky: vybrane, sposob })
  }
</script>

<Okno nadpis={t.nadpis} {zavri}>
  <div class="okno">
    {#if !d}
      <p>{doklady.length > 0 ? t.vyber : ptxt().kopia.ziadne}</p>
      {#each doklady as x (x.cislo)}<button class="tl siroke" onclick={() => (d = x)}>{x.cislo.slice(9)} · {x.cas.slice(11, 16)} · {eur(x.spolu + x.zaokruhlenie)}</button>{/each}
    {:else}
      <p>{t.co}</p>
      {#each d.riadky.filter((r) => r.druh === 'tovar') as r (r.riadok)}
        {@const ostava = r.mnozstvo - uzVratene(s.p, d.cislo, r.riadok)}
        {@const teraz = kolko[r.riadok] ?? 0}
        <div class="vec">
          <span>{nazovTovaru(s.o, r.tovar)} <small>{ostava === 0 ? t.vratene : r.vaha ? kg(ostava) : `${ostava} ks`}</small></span>
          {#if r.vaha}
            <button class="tl" aria-pressed={teraz > 0} disabled={ostava === 0} onclick={() => (kolko[r.riadok] = teraz > 0 ? 0 : ostava)}>{kg(teraz)}</button>
          {:else}
            <span class="pocet">
              <button class="tl" aria-label="−" disabled={teraz === 0} onclick={() => (kolko[r.riadok] = teraz - 1)}>−</button>
              <b>{teraz}</b>
              <button class="tl" aria-label="+" disabled={teraz >= ostava} onclick={() => (kolko[r.riadok] = teraz + 1)}>+</button>
            </span>
          {/if}
        </div>
      {/each}
      <button class="tl hlavne siroke" disabled={vybrane.length === 0} onclick={() => vrat('hotovost')}>{t.hotovost}</button>
      <button class="tl siroke" disabled={vybrane.length === 0} onclick={() => vrat('karta')}>{t.karta}</button>
    {/if}
  </div>
</Okno>

<style>
  .okno {
    display: grid;
    gap: var(--m-3);
  }
  .vec {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--m-3);
  }
  .pocet {
    display: flex;
    align-items: center;
    gap: var(--m-2);
  }
  b {
    min-width: 1.6em;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  small {
    color: var(--text-2);
  }
</style>
