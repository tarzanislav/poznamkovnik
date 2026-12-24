<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maturita, prijímačky a Testovanie 9: dátum, oficiálny zdroj a zvonček, ktorý z termínu urobí pripomienku. -->
<script lang="ts">
  import type { Datum, Pripomienka } from '@poznamkovnik/jadro'
  import { denSlovne } from '../../lib/cas'
  import { chod } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import Kde from './Kde.svelte'
  import { type KrajinaSkoly, ROK } from './skola'
  import { denSMenom, oKolko, overeneDna, rozsah } from './slovom'
  import { jazykUdajov, utxt, zUdajov } from './texty.svelte'
  import { buduceTerminy, denPripomienky, menoPripomienky, nazvyTerminu, prevzata, TERMINY, type TerminSkoly } from './udaje'
  import { PREDSTIHY_TERMINU, pripomen } from './ukony'

  let { dnes, krajina, pripomienky, daSaPripomenut }: { dnes: Datum; krajina: KrajinaSkoly; pripomienky: readonly Pripomienka[]; /** Vypnuté Pripomienky zvonček nemajú. */ daSaPripomenut: boolean } = $props()

  const PRVYCH = 4
  const t = $derived(utxt().terminy)
  const j = $derived(jazykUdajov())
  const vsetky = $derived(buduceTerminy(dnes, krajina))
  let cele = $state(false)
  const vidno = $derived(cele ? vsetky : vsetky.slice(0, PRVYCH))

  function kedy(x: TerminSkoly): string {
    if (x.od === undefined) return `${t.dokedy(denSlovne(x.do, txt()))} · ${oKolko(dnes, x.do, ptxt())}`
    if (x.od <= dnes && x.do > dnes) return t.prebieha(denSlovne(x.do, txt()))
    return `${x.od === x.do ? denSMenom(x.od, txt(), ptxt()) : rozsah(x.od, x.do, txt())} · ${oKolko(dnes, x.od < dnes ? x.do : x.od, ptxt())}`
  }
</script>

<section class="harok" aria-label={t.nadpis}>
  <h2>{t.nadpis}</h2>
  {#if krajina !== TERMINY.krajina}
    <p class="text">{t.cesko} <a href={ROK.zdroj[krajina]} target="_blank" rel="noopener noreferrer"><Kde url={ROK.zdroj[krajina]} /></a></p>
  {:else if vsetky.length === 0}
    <p class="text">{t.ziadne}</p>
  {:else}
    <ul>
      {#each vidno as x (x.id)}
        {@const p = prevzata(nazvyTerminu(x, utxt()), pripomienky)}
        <li data-termin={x.id}>
          <div class="telo">
            <span class="nazov">{zUdajov(x[j].nazov)}</span>
            <span class="kedy">{kedy(x)}</span>
            {#if x[j].popis}<span class="male">{zUdajov(x[j].popis)}</span>{/if}
            <a class="male zdroj" href={x.zdroj} target="_blank" rel="noopener noreferrer">{t.zdroj} <Kde url={x.zdroj} /></a>
          </div>
          {#if daSaPripomenut}
            {@const co = (p ? t.pripomenieSa : t.pripomenut)(x[j].nazov)}
            <!-- Jedno tlačidlo pre oba stavy, aby na ňom po ťuknutí ostal fokus. -->
            <button class="tl-ikona" class:mam={p} aria-label={co} title={co} onclick={() => (p ? chod('pripomienky', p.id) : void pripomen(menoPripomienky(x, j, utxt()), denPripomienky(x, dnes), PREDSTIHY_TERMINU))}><Ikona meno={p ? 'fajka' : 'pripomienky'} /></button>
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
    /* Pri veľkom písme prejde zvonček pod text, aby sa slová nelámali. */
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: flex-end;
    gap: 0 4px;
    padding: 9px 6px 9px var(--m-4);
    border-top: 1px solid var(--linka);
  }
  h2 + ul > li:first-child {
    border-top: 0;
  }
  .telo {
    display: grid;
    flex: 1 1 10rem;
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
    justify-self: start;
    /* Dosť vysoký na prst. */
    padding: 5px 0;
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
