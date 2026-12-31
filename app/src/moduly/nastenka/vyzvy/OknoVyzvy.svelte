<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Celá výzva: cestička s nálepkami, vybraná úloha, nálepky ostatných a záver, keď je hotová. -->
<script lang="ts">
  import type { Karticka, Priestor } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import { jadro, najdiClena, skus } from '../../../lib/app.svelte'
  import { sleduj } from '../../../lib/sleduj.svelte'
  import { cesticka, inaUloha, NALEPKY, naRade, VLASTNA } from '../../../lib/vyzvy'
  import { oznamSoSpat } from '../../../lib/toasty.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import MriezkaObrazkov from '../../../prvky/MriezkaObrazkov.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import { natxt } from '../texty.svelte'
  import Cesticka from './Cesticka.svelte'
  import Nalepka from './Nalepka.svelte'
  import Oslava from './Oslava.svelte'
  import Rodina from './Rodina.svelte'
  import { nazovVyzvy, vtxt, znenieUlohy } from './texty.svelte'
  import { spln, vymenUlohu } from './ukony'
  import Zaver from './Zaver.svelte'

  let { karticka: k, priestor, kto: chceny, miesto, zavri, dalsia, uprav }: { karticka: Karticka; priestor: Priestor; /** Čia cestička; na tablete ten, kto si na seba ťukol. */ kto: string | undefined; miesto: string | undefined; zavri: () => void; /** Vybrať ďalšiu výzvu. */ dalsia: () => void; /** Len vlastná: názov a úlohy. */ uprav: () => void } = $props()

  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const spolocna = $derived(priestor.info.hodnota().druh === 'rodina')
  const kto = $derived(chceny ?? (najdiClena(clenovia.hodnota, priestor.nastenky.ja)?.rola === 'zariadenie' ? undefined : priestor.nastenky.ja))
  const cesta = $derived(cesticka(k, kto))
  const rada = $derived(naRade(cesta))
  const odkryte = new SvelteSet<string>()
  let vybrane = $state(untrack(() => miesto))
  /** Kto otvoril rovno nálepku, chce ju zmeniť. */
  let menenie = $state(untrack(() => miesto !== undefined))
  let prave = $state<string>()
  let uklada = $state(false)
  const m = $derived(cesta.find((x) => x.id === vybrane) ?? rada)
  const vidno = $derived(m !== undefined && (m.nalepka !== undefined || m.id === rada?.id || odkryte.has(m.id)))
  const ostatni = $derived(spolocna ? (clenovia.hodnota ?? []).filter((c) => c.odobrany === undefined && c.rola !== 'zariadenie' && c.id !== kto) : [])
  const menoNalepky = (id: string): string => (vtxt().nalepky as Record<string, string>)[id] ?? vtxt().nalepka

  function vyber(id: string) {
    vybrane = id
    menenie = false
    prave = undefined
  }
  async function hotovo() {
    if (!kto || !m || uklada) return
    uklada = true
    const { id } = m
    const je = await spln(priestor, k, kto, id)
    uklada = false
    if (je) {
      vybrane = id
      prave = id
    }
  }
  async function odlep() {
    if (!kto || !m) return
    const { id } = m
    odkryte.add(id)
    prave = undefined
    menenie = false
    await skus(() => priestor.nastenky.nalep(k.id, kto, id, null))
  }
  async function zmenNalepku(nalepka: string) {
    if (!kto || !m) return
    await skus(() => priestor.nastenky.nalep(k.id, kto, m.id, nalepka))
  }
  async function odober() {
    const { id } = k
    zavri()
    const spat = await skus(() => priestor.nastenky.karticky.zmaz(id))
    if (spat) oznamSoSpat(natxt().odobrata, spat, 'zmazane')
  }
</script>

{#snippet kresba(id: string)}<Nalepka {id} rovno />{/snippet}

<Okno nadpis={nazovVyzvy(k)} {zavri} siroke>
  <div class="obsah pastel{k.farba ?? 2}">
    {#if kto && cesta.length > 0 && !rada}
      <Zaver karticka={k} {cesta} />
      <button class="tl hlavne siroke" onclick={dalsia}><Ikona meno="hviezda" velkost={20} />{vtxt().novaVyzva}</button>
    {/if}
    {#if cesta.length === 0}<p>{k.text ?? vtxt().starsia}</p>{:else if kto}
      <Cesticka {cesta} rada={rada?.id} {odkryte} vybrane={m?.id} {vyber} />
    {/if}
    {#if kto && m}
      <section class="uloha" aria-live="polite">
        <small>{vtxt().uloha(cesta.indexOf(m) + 1)}{#if m.id === rada?.id}{' · '}{vtxt().naRade}{/if}</small>
        {#if vidno}<p class="znenie">{znenieUlohy(k, m.uloha)}</p>{:else}<p class="tlmene">{vtxt().zakryta}</p>{/if}
        {#if m.nalepka !== undefined}
          <div class="ma">
            <span class="velka" class:skoc={prave === m.id}>{#key m.nalepka}<Nalepka id={m.nalepka} miesto={m.id} />{/key}{#if prave === m.id}<Oslava />{/if}</span>
            <div class="tlacidla">
              <button class="tl" aria-expanded={menenie} onclick={() => (menenie = !menenie)}>{vtxt().zmenitNalepku}</button>
              <button class="tl tiche" onclick={() => void odlep()}>{vtxt().esteNie}</button>
            </div>
          </div>
          {#if menenie}<MriezkaObrazkov popis={vtxt().nalepka} moznosti={NALEPKY.map((id) => ({ id, text: menoNalepky(id) }))} hodnota={m.nalepka} zmena={(id) => void zmenNalepku(id)} obrazok={kresba} />{/if}
        {:else if vidno}
          <div class="tlacidla">
            <button class="tl hlavne" disabled={uklada} onclick={() => void hotovo()}><Ikona meno="fajka" velkost={22} />{vtxt().hotovo}</button>
            {#if inaUloha(k, kto, m.id) !== undefined}<button class="tl tiche" onclick={() => void vymenUlohu(priestor, k, kto!, m!.id)}><Ikona meno="obnovit" velkost={20} />{vtxt().inu}</button>{/if}
          </div>
        {:else}
          <div class="tlacidla"><button class="tl" onclick={() => odkryte.add(m!.id)}>{vtxt().odkryt}</button></div>
        {/if}
      </section>
    {/if}
    {#if spolocna}<Rodina karticka={k} ludia={ostatni} najviac={30} />{/if}
    <div class="koniec">
      {#if k.vyzva === VLASTNA}<button class="tl" onclick={uprav}><Ikona meno="pero" velkost={20} />{vtxt().upravitUlohy}</button>{/if}
      <button class="tl" onclick={() => void odober()}><Ikona meno="kos" velkost={20} />{natxt().odobrat}</button>
    </div>
  </div>
</Okno>

<style>
  .obsah {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  p {
    margin: 0;
  }
  small {
    color: var(--text-2);
    font-size: var(--p-2);
  }
  .uloha {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    padding: 14px 16px 16px;
    border-radius: var(--r-harok);
    background: var(--papier-2);
    overflow-wrap: anywhere;
  }
  .znenie {
    font-size: var(--p-4);
    font-weight: 620;
    line-height: 1.35;
  }
  .ma {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 16px;
  }
  .velka {
    position: relative;
    flex: none;
    width: 88px;
  }
  .ma .tlacidla {
    flex: 1 1 12rem;
  }
  .tlacidla,
  .koniec {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .tlacidla .tl,
  .koniec .tl {
    max-width: 100%;
  }
  .koniec {
    padding-top: var(--m-3);
    border-top: 1px solid var(--linka);
  }
  @media (prefers-reduced-motion: no-preference) {
    .skoc > :global(.nalepka) {
      animation: prilep calc(var(--pohyb) * 2.2) cubic-bezier(0.3, 1.6, 0.5, 1) both;
    }
  }
  @keyframes prilep {
    0% {
      opacity: 0;
      transform: rotate(calc(var(--otoc) - 24deg)) scale(1.9);
    }
    55% {
      opacity: 1;
    }
  }
</style>
