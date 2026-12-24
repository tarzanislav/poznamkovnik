<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maturita, prijímačky a Testovanie 9: dátum, oficiálny zdroj a zvonček, ktorý z termínu urobí pripomienku. -->
<script lang="ts">
  import type { Datum, Pripomienka } from '@poznamkovnik/jadro'
  import { chod } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { type KrajinaSkoly, ROK } from './skola'
  import { denSMenom, oKolko, overeneDna, rozsah } from './slovom'
  import { jazykUdajov, utxt } from './texty.svelte'
  import { buduceTerminy, denPripomienky, kdeVedie, menoPripomienky, nazvyTerminu, prevzata, TERMINY, type TerminSkoly } from './udaje'
  import { PREDSTIHY_TERMINU, pripomen } from './ukony'

  let { dnes, krajina, pripomienky, daSaPripomenut }: { dnes: Datum; krajina: KrajinaSkoly; pripomienky: readonly Pripomienka[]; /** Vypnuté Pripomienky zvonček nemajú. */ daSaPripomenut: boolean } = $props()

  const PRVYCH = 4
  const t = $derived(utxt().terminy)
  const j = $derived(jazykUdajov())
  const vsetky = $derived(buduceTerminy(dnes, krajina))
  let cele = $state(false)
  const vidno = $derived(cele ? vsetky : vsetky.slice(0, PRVYCH))

  function kedy(x: TerminSkoly): string {
    if (x.od === undefined) return `${t.dokedy(denSMenom(x.do, txt(), ptxt()))} · ${oKolko(dnes, x.do, ptxt())}`
    if (x.od <= dnes && x.do > dnes) return t.prebieha(denSMenom(x.do, txt(), ptxt()))
    return `${x.od === x.do ? denSMenom(x.od, txt(), ptxt()) : rozsah(x.od, x.do, txt())} · ${oKolko(dnes, x.od < dnes ? x.do : x.od, ptxt())}`
  }
</script>

<section class="harok" aria-label={t.nadpis}>
  <h2>{t.nadpis}</h2>
  {#if krajina !== TERMINY.krajina}
    <p class="text">{t.cesko} <a href={ROK.zdroj[krajina]} target="_blank" rel="noopener noreferrer">{kdeVedie(ROK.zdroj[krajina])}</a></p>
  {:else if vsetky.length === 0}
    <p class="text">{t.ziadne}</p>
  {:else}
    <ul>
      {#each vidno as x (x.id)}
        {@const p = prevzata(nazvyTerminu(x, utxt()), pripomienky)}
        <li data-termin={x.id}>
          <div class="telo">
            <span class="nazov">{x[j].nazov}</span>
            <span class="kedy">{kedy(x)}</span>
            {#if x[j].popis}<span class="male">{x[j].popis}</span>{/if}
            <a class="male zdroj" href={x.zdroj} target="_blank" rel="noopener noreferrer">{t.zdroj(kdeVedie(x.zdroj))}</a>
          </div>
          {#if daSaPripomenut}
            {#if p}
              <button class="tl-ikona mam" aria-label={t.pripomenieSa(x[j].nazov)} title={t.pripomenieSa(x[j].nazov)} onclick={() => chod('pripomienky', p.id)}><Ikona meno="fajka" /></button>
            {:else}
              <button class="tl-ikona" aria-label={t.pripomenut(x[j].nazov)} title={t.pripomenut(x[j].nazov)} onclick={() => void pripomen(menoPripomienky(x, j, utxt()), denPripomienky(x, dnes), PREDSTIHY_TERMINU)}><Ikona meno="pripomienky" /></button>
            {/if}
          {/if}
        </li>
      {/each}
    </ul>
    {#if vsetky.length > PRVYCH}<button class="tl tiche siroke" aria-expanded={cele} onclick={() => (cele = !cele)}>{cele ? t.menej : t.vsetky(vsetky.length)}</button>{/if}
    <p class="text male pata">{utxt().platnost.terminy(overeneDna(TERMINY.overene, txt()))} {utxt().platnost.skontroluj}</p>
  {/if}
</section>

<style>
  li {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    padding: 9px 6px 9px var(--m-4);
    border-top: 1px solid var(--linka);
  }
  h2 + ul > li:first-child {
    border-top: 0;
  }
  .telo {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
  }
  .nazov {
    font-weight: 550;
    line-height: 1.35;
  }
  .kedy {
    color: var(--text-2);
  }
  .male {
    color: var(--text-2);
  }
  .zdroj {
    display: inline-flex;
    align-items: center;
    justify-self: start;
    /* Dosť vysoký na prst. */
    min-height: 32px;
    color: var(--pero);
  }
  .tl-ikona {
    color: var(--pero);
  }
  .mam {
    background: var(--pero-jemne);
  }
  .siroke {
    min-height: 52px;
    border-top: 1px solid var(--linka);
    border-radius: 0;
  }
  .text {
    padding: 4px var(--m-4) var(--m-4);
    color: var(--text-2);
  }
  .pata {
    padding-top: var(--m-3);
    border-top: 1px solid var(--linka);
  }
</style>
