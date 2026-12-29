<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prázdniny na prvý pohľad: čo je teraz alebo najbližšie a o koľko dní, potom polrok a koniec vyučovania. -->
<script lang="ts">
  import type { Datum } from '@poznamkovnik/jadro'
  import { chod } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { jePrazdninami, obdobia, prazdninyTeraz } from './skola'
  import { denSMenom, oKolko, trvanie } from './slovom'
  import { utxt } from './texty.svelte'
  import VyberOblasti from './VyberOblasti.svelte'
  import type { ZdrojOblasti } from './zdroje.svelte'

  let { zdroj, dnes }: { zdroj: ZdrojOblasti; dnes: Datum } = $props()

  const t = $derived(utxt().prazdniny)
  const teraz = $derived(prazdninyTeraz(dnes, zdroj.krajina, zdroj.oblast?.oblast))
  const hlavne = $derived(teraz.prebiehaju ?? teraz.dalsie)
  /** Najbližšie prázdniny po tých hore, koniec polroka a vyučovania; čo už bolo, tu nie je. */
  const potom = $derived.by(() => {
    const vsetky = obdobia(zdroj.krajina, zdroj.oblast?.oblast).filter((o) => o.od > dnes && o.od !== hlavne?.od && o.druh !== 'zaciatok')
    return [vsetky.find(jePrazdninami), ...vsetky.filter((o) => !jePrazdninami(o))].flatMap((o) => o ?? []).sort((a, b) => (a.od < b.od ? -1 : 1))
  })
</script>

<section class="harok" aria-label={t.nadpis}>
  {#if hlavne}
    <div class="hlavne" data-prazdniny={hlavne.druh}>
      <h2>{t.druhy[hlavne.druh]}</h2>
      <p class="kedy">{teraz.prebiehaju ? t.doSkoly(oKolko(dnes, hlavne.skola, ptxt())) : oKolko(dnes, hlavne.od, ptxt())}</p>
      <p class="male">{trvanie(hlavne, txt())}</p>
      <p class="male">{t.skolaOd(denSMenom(hlavne.skola, txt(), ptxt()))}</p>
    </div>
  {/if}
  {#if potom.length > 0}
    <ul aria-label={t.potom}>
      {#each potom as o (o.druh)}
        <li>
          <span class="nazov">{jePrazdninami(o) ? t.druhy[o.druh] : t.dni[o.druh as 'polrok']}<span class="male">{jePrazdninami(o) ? trvanie(o, txt()) : denSMenom(o.od, txt(), ptxt())}</span></span>
          <span class="cisla o">{oKolko(dnes, o.od, ptxt())}</span>
        </li>
      {/each}
    </ul>
  {/if}
  <div class="oblast">{#if zdroj.nacitane}<VyberOblasti {zdroj} />{/if}</div>
  <button class="cely" onclick={() => chod('ucitel', 'rok')}><Ikona meno="kalendar" velkost={22} /><span>{t.celyRok}</span><Ikona meno="dalej" velkost={20} /></button>
</section>

<style>
  .hlavne {
    padding: var(--m-4) var(--m-4) var(--m-3);
  }
  .kedy {
    color: var(--pero);
    /* Na úzkom telefóne s dvojnásobným písmom nesmie byť menšie než text okolo. */
    font-size: min(var(--p-6), max(9vw, 1.125rem));
    font-weight: 640;
    line-height: 1.3;
    letter-spacing: -0.014em;
  }
  .male {
    color: var(--text-2);
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 var(--m-3);
    padding: 9px var(--m-4);
    border-top: 1px solid var(--linka);
  }
  .nazov {
    display: grid;
    flex: 1 1 9rem;
    min-width: 0;
    font-weight: 550;
  }
  .nazov .male {
    font-weight: 400;
  }
  .oblast {
    padding: 4px var(--m-4);
    border-top: 1px solid var(--linka);
  }
  .oblast:empty {
    display: none;
  }
  .cely {
    display: flex;
    gap: 10px;
    align-items: center;
    width: 100%;
    min-height: var(--riadok-2);
    padding: var(--rv) var(--m-4);
    border: 0;
    border-top: 1px solid var(--linka);
    border-radius: 0 0 var(--r-harok) var(--r-harok);
    background: none;
    color: var(--pero);
    font-weight: 590;
    text-align: left;
  }
  .cely span {
    flex: 1;
    min-width: 0;
  }
  @media (hover: hover) {
    .cely:hover {
      background: var(--papier-2);
    }
  }
</style>
