<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Celý školský rok pod sebou: prvý deň, prázdniny, polrok, posledný deň. Z počítača sa dá vytlačiť na jednu stranu. -->
<script lang="ts">
  import type { Datum } from '@poznamkovnik/jadro'
  import { spat } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Obrazovka from '../dni/Obrazovka.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { naTlac } from '../recepty/tlac'
  import { doSkoly, jarne, jePrazdninami, menoOblasti, type Obdobie, obdobia, prazdninyTeraz, ROK } from './skola'
  import { denSMenom, oKolko, overeneDna, trvanie } from './slovom'
  import { utxt } from './texty.svelte'
  import TlacRoka from './TlacRoka.svelte'
  import { kdeVedie } from './udaje'
  import VyberOblasti from './VyberOblasti.svelte'
  import type { ZdrojOblasti } from './zdroje.svelte'

  let { zdroj, dnes }: { zdroj: ZdrojOblasti; dnes: Datum } = $props()

  const t = $derived(utxt())
  const vsetky = $derived(obdobia(zdroj.krajina, zdroj.oblast?.oblast))
  const teraz = $derived(prazdninyTeraz(dnes, zdroj.krajina, zdroj.oblast?.oblast))
  const naRade = $derived((teraz.prebiehaju ?? teraz.dalsie)?.od)
  const meno = (o: Obdobie): string => (jePrazdninami(o) ? t.prazdniny.druhy[o.druh] : t.prazdniny.dni[o.druh as 'polrok'])
  function vedla(o: Obdobie): string {
    if (o.od === teraz.prebiehaju?.od && jePrazdninami(o)) return t.prazdniny.doSkoly(oKolko(dnes, teraz.prebiehaju.skola, ptxt()))
    return o.od >= dnes ? oKolko(dnes, o.od, ptxt()) : ''
  }
</script>

<Obrazovka nadpis={t.rok.nadpis(ROK.nazov)} podnadpis={zdroj.oblast ? menoOblasti(zdroj.oblast) : t.oblast.krajiny[zdroj.krajina]} dozadu={() => spat('ucitel')}>
  {#if naTlac()}<button class="tl tlac" onclick={() => void platforma.vytlac()}><Ikona meno="tlacit" velkost={22} />{t.rok.vytlacit}</button>{/if}
  {#if zdroj.nacitane && !zdroj.oblast}
    <section class="harok vyber"><p>{t.rok.bezOblasti}</p><VyberOblasti {zdroj} /></section>
  {/if}
  <section class="harok">
    <ul>
      {#each vsetky as o (o.druh)}
        <li class:bolo={o.do < dnes} class:rade={o.od === naRade && jePrazdninami(o)} data-obdobie={o.druh}>
          <span class="nazov">
            {meno(o)}
            <span class="male">{o.od === o.do ? denSMenom(o.od, txt(), ptxt()) : trvanie(o, txt())}</span>
            {#if jePrazdninami(o)}<span class="male">{t.prazdniny.skolaOd(denSMenom(doSkoly(o, zdroj.krajina, vsetky), txt(), ptxt()))}</span>{/if}
          </span>
          {#if vedla(o)}<span class="cisla">{vedla(o)}</span>{/if}
        </li>
      {/each}
    </ul>
  </section>
  <section class="harok">
    <h2>{t.rok.jarneInde}</h2>
    <ul>
      {#each jarne(zdroj.krajina) as o (o.od)}
        <li><span class="nazov">{trvanie(o, txt())}<span class="male">{(o.oblasti ?? []).map((oblast) => menoOblasti({ krajina: zdroj.krajina, oblast })).join(', ')}</span></span></li>
      {/each}
    </ul>
  </section>
  <p class="harok male platnost">{t.platnost.plati(ROK.nazov)} {t.platnost.prazdniny(overeneDna(ROK.overene, txt()))} <a href={ROK.zdroj[zdroj.krajina]} target="_blank" rel="noopener noreferrer">{t.terminy.zdroj(kdeVedie(ROK.zdroj[zdroj.krajina]))}</a></p>
</Obrazovka>
{#if naTlac()}<TlacRoka {zdroj} />{/if}

<style>
  .tlac {
    margin-bottom: var(--m-3);
  }
  .vyber {
    display: grid;
    gap: var(--m-3);
    padding: var(--m-4);
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 var(--m-3);
    padding: 9px var(--m-4);
  }
  .nazov {
    display: grid;
    flex: 1 1 9rem;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    font-weight: 550;
  }
  .male {
    color: var(--text-2);
    font-weight: 400;
  }
  .bolo,
  .bolo .male {
    color: var(--text-3);
  }
  .rade {
    /* Hrubší okraj vidí aj ten, kto nerozlíši farbu. */
    box-shadow: inset 5px 0 0 var(--pero);
  }
  .platnost {
    padding: 10px var(--m-4);
  }
</style>
