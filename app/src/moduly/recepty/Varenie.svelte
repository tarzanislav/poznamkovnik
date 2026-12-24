<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Varíme: jeden krok na obrazovke, veľké písmo, displej nezhasína. -->
<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import { tick, untrack } from 'svelte'
  import { spat } from '../../lib/cesta.svelte'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { zameraj } from '../../lib/zameraj'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import Casovace from './Casovace.svelte'
  import { casovace } from './casovace.svelte'
  import { citaj, citanie, vieCitat, zastavCitanie } from './citanie.svelte'
  import { jazykTextu } from './hlas'
  import { textMiery } from './jednotky'
  import { surovinyKroku } from './krok'
  import Krok from './Krok.svelte'
  import { prepocitaj } from './porcie'
  import Suroviny from './Suroviny.svelte'
  import { rtxt } from './texty.svelte'
  import { stavVarenia, zmenVarenie } from './varenie.svelte'

  let { recept }: { recept: Recept } = $props()

  const stav = $derived(stavVarenia(recept.id))
  const porcie = $derived(stav?.porcie ?? recept.porcie)
  const spolu = $derived(recept.kroky.length)
  /** Recept medzitým mohol niekto skrátiť. */
  const krok = $derived(Math.min(stav?.krok ?? 0, spolu - 1))
  const text = $derived(recept.kroky[krok]!.text)
  const kKroku = $derived(surovinyKroku(text, recept.suroviny).map((s) => prepocitaj(s, recept.porcie, porcie)))
  let zoznam = $state(false)
  let nadpis: HTMLElement
  let obsah: HTMLElement
  let cele: HTMLElement

  function chodNa(n: number) {
    if (n < 0 || n > spolu) return
    if (n === spolu) return skonci()
    zmenVarenie(recept.id, { krok: n })
    void tick().then(() => {
      obsah.scrollTop = cele.scrollTop = 0
      zameraj(nadpis)
    })
  }
  /** Dovarené: nabudúce sa začne od prvého kroku a bez odškrtnutých surovín. */
  function skonci() {
    zmenVarenie(recept.id, { krok: 0, odskrtnute: [] })
    spat('recepty', recept.id)
  }
  function klaves(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.key === 'ArrowRight') chodNa(Math.min(krok + 1, spolu - 1))
    else if (e.key === 'ArrowLeft') chodNa(krok - 1)
  }

  const jazyk = $derived(jazykTextu([recept.nazov, ...recept.suroviny.map((s) => s.nazov), ...recept.kroky.map((k) => k.text)].join(' '), vzhlad.teraz.jazyk))
  const nahlas = $derived(stav?.nahlas === true)
  async function precitaj() {
    if (citanie.hovori) return zastavCitanie()
    const vysledok = await citaj(text, jazyk)
    if (vysledok === 'cita') return
    zmenVarenie(recept.id, { nahlas: false })
    if (vysledok === 'nejde') return oznamChybu()
    const nastavenia = platforma.hlas?.nastavenia
    const { bezHlasu, pridatHlas, nastaveniaHlasu } = rtxt().varenie
    if (nastavenia) oznam(bezHlasu, { akcia: { text: nastaveniaHlasu, spusti: () => void nastavenia() } })
    else oznam(`${bezHlasu} ${pridatHlas}`)
  }
  platforma.hlas?.priprav?.()
  // Iný krok a odchod čítanie zastavia; keď sa číta každý krok, začne sa hneď nový. Do zvonenia sa nečíta.
  $effect(() => {
    void text
    if (nahlas && vieCitat() && !casovace.zvoni()) untrack(() => void precitaj())
    return zastavCitanie
  })

  $effect(() => {
    let koniec = false
    let zrus: (() => void) | undefined
    void platforma.nechajSvietit().then((z) => (koniec ? z() : (zrus = z)))
    return () => {
      koniec = true
      zrus?.()
    }
  })
</script>

<svelte:window onkeydown={klaves} />

<div class="obal"><div class="varenie" bind:this={cele}>
  <header>
    <div class="kde">
      <p class="male">{recept.nazov}</p>
      <h1 bind:this={nadpis}>{rtxt().varenie.krok(krok + 1, spolu)}</h1>
    </div>
    <button class="tl" onclick={() => (zoznam = true)}>{rtxt().zapis.suroviny}</button>
    <button class="tl-ikona" aria-label={rtxt().varenie.zavriet} onclick={() => spat('recepty', recept.id)}><Ikona meno="zavriet" /></button>
  </header>
  <div class="pas" aria-hidden="true"><span style:--podiel={(krok + 1) / spolu}></span></div>
  <div class="text" bind:this={obsah}>
    <p><Krok {text} {recept} cislo={krok} /></p>
    {#if kKroku.length > 0}
      <ul aria-label={rtxt().zapis.suroviny}>
        {#each kKroku as s (s.id)}
          {@const miera = textMiery(s, rtxt().jednotky, txt().kod)}
          <li>{#if miera}<b class="cisla">{miera}</b>{' '}{/if}{s.nazov}</li>
        {/each}
      </ul>
    {/if}
    {#if vieCitat()}
      <div class="nahlas">
        <button class="tl" onclick={() => void precitaj()}><Ikona meno={citanie.hovori ? 'zastavit' : 'hlas'} velkost={22} />{citanie.hovori ? rtxt().varenie.necitat : rtxt().varenie.precitat}</button>
        <Prepinac zapnute={nahlas} nazov={rtxt().varenie.citatSam} zmena={(z) => zmenVarenie(recept.id, { nahlas: z })} />
      </div>
    {/if}
  </div>
  <footer>
    <Casovace />
    {#if casovace.vsetky.length > 0}<p class="male">{rtxt().varenie.pravda}</p>{/if}
    <div class="kroky">
      <button class="tl" disabled={krok === 0} onclick={() => chodNa(krok - 1)}><Ikona meno="dozadu" />{rtxt().varenie.spat}</button>
      <button class="tl hlavne" onclick={() => chodNa(krok + 1)}>{krok + 1 === spolu ? rtxt().varenie.koniec : rtxt().varenie.dalej}<Ikona meno={krok + 1 === spolu ? 'fajka' : 'dalej'} /></button>
    </div>
  </footer>
</div></div>

{#if zoznam}
  <Okno nadpis="{rtxt().zapis.suroviny}, {rtxt().porcie(porcie)}" zavri={() => (zoznam = false)}>
    <div class="v-okne"><Suroviny {recept} {porcie} /></div>
  </Okno>
{/if}

<style>
  .obal {
    container: varenie / size;
    flex: 1;
    min-height: 0;
  }
  .varenie {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    padding: calc(var(--hore) + 10px) calc(8px + var(--vpravo)) 10px calc(16px + var(--vlavo));
  }
  .kde {
    flex: 1 1 8rem;
    min-width: 0;
  }
  .kde .male {
    overflow: hidden;
    color: var(--text-2);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h1 {
    font-size: min(var(--p-5), 8vw);
  }
  .pas {
    height: 4px;
    background: var(--linka);
  }
  .pas span {
    display: block;
    height: 100%;
    background: var(--pero);
    transform: scaleX(var(--podiel));
    transform-origin: left;
    transition: transform var(--pohyb) var(--krivka);
  }
  .text {
    flex: 1;
    min-height: 0;
    padding: var(--m-5) calc(20px + var(--vpravo)) var(--m-5) calc(20px + var(--vlavo));
    overflow-y: auto;
    background: var(--papier);
  }
  .text p {
    max-width: 34em;
    font-size: min(1.7rem, max(8vw, 1.2rem));
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .text ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: var(--m-5);
  }
  .text li {
    padding: 8px 14px;
    border-radius: 12px;
    background: var(--papier-2);
    font-size: var(--p-4);
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .nahlas {
    display: flex;
    flex-wrap: wrap;
    gap: 6px var(--m-4);
    align-items: center;
    margin-top: var(--m-5);
  }
  footer {
    --pod-casovacmi: 0px;
    display: grid;
    gap: 10px;
    padding: 10px calc(12px + var(--vpravo)) calc(12px + var(--dole)) calc(12px + var(--vlavo));
  }
  footer .male {
    color: var(--text-2);
  }
  .kroky {
    display: grid;
    grid-template-columns: 1fr 1.6fr;
    gap: 10px;
  }
  .kroky .tl {
    min-height: 60px;
    padding: 8px 10px;
    font-size: min(var(--p-4), 6vw);
    font-weight: 640;
  }
  /* Na nízkej obrazovke a pri veľkom písme by časovače text kroku vytlačili; posúva sa potom všetko a tlačidlá ostanú dole. */
  @container varenie (max-height: 32rem) {
    .varenie {
      overflow-y: auto;
    }
    header,
    .pas,
    .text,
    footer {
      flex: none;
    }
    .text {
      flex: 1 0 auto;
      overflow: visible;
    }
    footer {
      display: contents;
    }
    footer > :global(:not(.kroky)) {
      margin: 10px 12px 0;
    }
    .kroky {
      position: sticky;
      bottom: 0;
      margin-top: 10px;
      padding: 8px calc(12px + var(--vpravo)) calc(8px + var(--dole)) calc(12px + var(--vlavo));
      background: var(--stol);
    }
  }
  .v-okne {
    --okraj: 40px;
    --vnutro: 0px;
  }
  @media (min-width: 900px) {
    header,
    .text,
    footer {
      padding-right: max(28px, calc((100% - 860px) / 2));
      padding-left: max(28px, calc((100% - 860px) / 2));
    }
    .text {
      padding-top: var(--m-7);
    }
  }
</style>
