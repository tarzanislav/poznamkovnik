<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pripomienka alebo termín na zozname: vľavo štvorček na vybavenie, vpravo „Odložiť“ alebo koľko dní ostáva. -->
<script lang="ts">
  import { type Clen, oKolkoDni } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { kedTuBude } from '../../lib/pokoj'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Kresba from '../../prvky/Kresba.svelte'
  import Stvorcek from '../../prvky/Stvorcek.svelte'
  import { denSlovom, hodinaSlovom, kedyPripomienky, kedySlovom, naliehavost, opakovanieSlovom, type Skupina } from './logika'
  import StavPridelenia from './StavPridelenia.svelte'
  import { ptxt } from './texty.svelte'
  import { jePripomienka, oznacVidene, type Uloha, vratMedziNevybavene, vybav } from './ukony'

  let {
    uloha,
    clenovia,
    teraz,
    skupina,
    otvor,
    odloz,
  }: {
    uloha: Uloha
    clenovia: readonly Clen[]
    teraz: number
    /** V skupine Dnes a Zajtra deň netreba opakovať. */
    skupina?: Skupina
    otvor: () => void
    odloz?: () => void
  } = $props()

  /** Fajka svieti hneď, vec sa však presunie až o chvíľu, aby bolo vidno, čo sa stalo. */
  let prave = $state(false)
  const hotova = $derived(uloha.hotovo_kedy !== undefined || (jePripomienka(uloha) && uloha.stav === 'hotova'))
  const dni = $derived(jePripomienka(uloha) ? undefined : oKolkoDni(uloha.do, teraz))

  function prepni() {
    if (hotova) return void vratMedziNevybavene(uloha)
    if (prave) return
    prave = true
    const u = uloha
    setTimeout(() => void vybav(u).finally(() => (prave = false)), 450)
  }

  const popis = $derived.by(() => {
    const { kod } = txt()
    const t = ptxt()
    if (!jePripomienka(uloha)) return `${t.kategorie[uloha.kategoria] ?? t.kategorie.ine} · ${denSlovom(uloha.do, teraz, kod, t)}`
    const k = kedyPripomienky(uloha)
    const cas = skupina === 'dnes' || skupina === 'zajtra' ? (k.cas === undefined ? t.cas.celyDen : hodinaSlovom(k.cas, kod)) : kedySlovom(k, teraz, kod, t)
    return uloha.opakovanie ? `${cas} · ${opakovanieSlovom(uloha.termin, uloha.opakovanie, t)}` : cas
  })

  // „Videné“ zapíše zariadenie toho, komu vec patrí, keď ju naozaj ukáže; preblesknutie pri posúvaní nestačí. Zoznam, ktorý
  // svieti na počítači a nikto pri ňom nie je, ešte nikto nevidel a telefón sa má ozvať (0022).
  $effect(() => {
    if (uloha.videne !== undefined || uloha.komu === undefined || uloha.komu !== jadro().ja(uloha.priestor)) return
    const u = uloha
    let zrus = () => {}
    const casovac = setTimeout(() => (zrus = kedTuBude(() => oznacVidene(u))), 1000)
    return () => {
      clearTimeout(casovac)
      zrus()
    }
  })
</script>

<div class="uloha" class:hotova data-uloha={uloha.id}>
  <button class="fajka" role="checkbox" aria-checked={hotova || prave} aria-label={hotova ? ptxt().ukony.vratit(uloha.nazov) : ptxt().ukony.vybavit(uloha.nazov)} onclick={prepni}><Stvorcek zaskrtnuty={hotova || prave} /></button>
  <div class="telo">
    <button class="otvor" class:vRiadku={(skupina === 'dnes' || skupina === 'zajtra') && !hotova} onclick={otvor}>
      <span class="hore">
        <span class="nazov">{uloha.nazov}</span>
        {#if dni !== undefined && !hotova}<span class="ostava {naliehavost(dni)}">{dni < 0 ? ptxt().cas.po(-dni) : ptxt().cas.ostava(dni)}</span>{/if}
      </span>
      {#if !hotova}<span class="popis" class:neskoro={skupina === 'zmeskane'}>{popis}</span>{/if}
    </button>
    <StavPridelenia {uloha} {clenovia} hotovo={prepni} />
  </div>
  {#if !jePripomienka(uloha) && uloha.kategoria !== 'ine' && !hotova}<div class="znak"><Kresba meno="termin-{uloha.kategoria === 'ek' ? 'stk' : uloha.kategoria}" /></div>{/if}
  {#if odloz && !hotova}
    <button class="tl-ikona" aria-label={ptxt().ukony.odlozitCo(uloha.nazov)} onclick={odloz}><Ikona meno="hodiny" /></button>
  {/if}
</div>

<style>
  .uloha {
    container: uloha / inline-size;
    display: flex;
    align-items: flex-start;
    padding-right: 8px;
  }
  .fajka {
    display: grid;
    flex: none;
    align-items: center;
    width: var(--okraj);
    min-height: var(--riadok-2);
    padding: 0;
    border: 0;
    background: none;
  }
  .telo {
    flex: 1;
    min-width: 0;
    padding-right: 4px;
  }
  .otvor {
    display: flex;
    flex-direction: column;
    justify-content: center;
    width: 100%;
    min-height: var(--riadok-2);
    padding: var(--rv) 0;
    border: 0;
    background: none;
    text-align: left;
  }
  .hore {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 10px;
  }
  .nazov {
    /* Pri veľkom písme prejde lehota pod názov. */
    flex: 1 1 min(5.5em, 100%);
    min-width: 0;
    font-size: var(--p-3);
    font-weight: 550;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .popis {
    color: var(--text-2);
    font-size: var(--p-2);
    line-height: 1.3;
  }
  /* Samotný čas stojí za názvom ako množstvo v nákupe; dlhší údaj prejde pod názov. */
  .vRiadku {
    flex-flow: row wrap;
    gap: 0 10px;
    align-items: center;
    justify-content: flex-start;
    min-height: var(--riadok);
  }
  .vRiadku .hore {
    flex: 1 1 min(7em, 100%);
  }
  .vRiadku .popis {
    flex: 0 1 auto;
    font-variant-numeric: tabular-nums;
  }
  .fajka:has(+ .telo > .vRiadku) {
    min-height: var(--riadok);
  }
  .znak {
    align-self: center;
    padding: 4px 4px 4px 6px;
  }
  /* Na malom displeji s veľkým písmom patrí celá šírka textu, inak by sa zlomilo dlhé slovo. */
  @container uloha (width < 15rem) {
    .znak {
      display: none;
    }
  }
  .neskoro {
    color: var(--chyba);
    font-weight: 550;
  }
  .hotova .nazov {
    color: var(--text-3);
    font-weight: 500;
    text-decoration: line-through;
    text-decoration-thickness: 1.5px;
  }
  .ostava {
    flex: none;
    max-width: 100%;
    padding: 2px 10px;
    border-radius: 999px;
    background: var(--papier-2);
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 620;
    text-align: center;
  }
  .blizko {
    background: var(--pero-jemne);
    color: var(--pero);
  }
  .hori {
    background: var(--chyba-jemne);
    color: var(--chyba);
  }
</style>
