<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Termín: do kedy niečo platí, kde sa to vybavuje a čo si vziať. -->
<script lang="ts">
  import type { Clen, Termin, Zmena } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { kedy } from '../../lib/cas'
  import { chod } from '../../lib/cesta.svelte'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Dorucenie from './Dorucenie.svelte'
  import { KATEGORIE, kategoriaPodlaNazvu, type Komu } from './logika'
  import type { Predloha } from './OknoPripomienky.svelte'
  import Prepojenie from './Prepojenie.svelte'
  import StavPridelenia from './StavPridelenia.svelte'
  import { ptxt } from './texty.svelte'
  import { doKalendaraZariadenia, komuPatri, predvolenyKomu, pridajTermin, slovom, smiemZmazat, zmaz, zmenKomu } from './ukony'
  import VyberKomu from './VyberKomu.svelte'

  let { termin, predloha, clenovia, zavri, ulozena }: { termin?: Termin; predloha?: Predloha; clenovia: readonly Clen[]; zavri: () => void; ulozena?: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodny = termin
  /* svelte-ignore state_referenced_locally */
  const zaciatok: Pick<Termin, 'nazov' | 'kategoria'> & Partial<Termin> = povodny ?? { nazov: predloha!.nazov, kategoria: kategoriaPodlaNazvu(predloha!.nazov), do: predloha!.datum }

  let nazov = $state(zaciatok.nazov)
  let kategoria = $state(zaciatok.kategoria)
  let datum = $state(zaciatok.do ?? '')
  let miesto = $state(zaciatok.miesto ?? '')
  let vziat = $state(zaciatok.vziat ?? '')
  let znova = $state(zaciatok.opakovat_po_mesiacoch ?? 0)
  /* svelte-ignore state_referenced_locally */
  let komu = $state<Komu>(povodny ? komuPatri(povodny) : (predloha!.komu ?? predvolenyKomu()))
  let poznamka = $state(zaciatok.poznamka_id)
  let hlaska = $state('')
  let poleNazvu: HTMLInputElement
  let poleDna: HTMLInputElement

  const MESIACE = [6, 12, 24, 36, 48, 60, 120]
  const naposledy = povodny?.vybavenia.at(-1)

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const co = nazov.trim()
    if (!co) return void ((hlaska = ptxt().zapis.chybaNazov), poleNazvu.focus())
    if (!datum) return void ((hlaska = ptxt().zapis.kedy), poleDna.focus())
    const nove = { nazov: co, kategoria, do: datum, miesto: miesto.trim() || undefined, vziat: vziat.trim() || undefined, opakovat_po_mesiacoch: znova || undefined, poznamka_id: poznamka }
    const [kto, poUlozeni] = [komu, ulozena]
    zavri()
    if (!povodny) {
      const t = await pridajTermin(nove, kto)
      if (!t) return
      oznamSoSpat(ptxt().zapis.terminUlozeny(slovom({ datum: t.do })), { vrat: async () => void (await jadro().priestor(t.priestor)!.terminy.zmaz(t.id)) }, 'pridane')
      poUlozeni?.()
      return
    }
    const zmena = Object.fromEntries(Object.entries(nove).flatMap(([k, h]) => (h === povodny[k as keyof typeof nove] ? [] : [[k, h ?? null]]))) as Zmena<Termin>
    await skus(async () => {
      const { terminy } = jadro().priestor(povodny.priestor)!
      if (Object.keys(zmena).length > 0) await terminy.uprav(povodny.id, zmena)
      if (zmena.do && povodny.hotovo_kedy !== undefined) await terminy.zrusHotovo(povodny.id)
      await zmenKomu(povodny, kto)
    })
  }

  async function pridajPoznamku() {
    const { poznamky, terminy } = jadro().priestor(povodny!.priestor)!
    const p = await skus(async () => {
      const nova = await poznamky.vytvor({ nazov: povodny!.nazov, zdroj: 'rucne' })
      await terminy.uprav(povodny!.id, { poznamka_id: nova.id })
      return nova
    })
    if (!p) return
    zavri()
    chod('poznamky', p.id)
  }
</script>

<Okno nadpis={povodny ? ptxt().detail.termin : ptxt().zapis.termin} {zavri}>
  <form onsubmit={uloz} novalidate>
    {#if povodny}<div class="stav"><StavPridelenia uloha={povodny} {clenovia} /></div><Dorucenie id={povodny.id} />{/if}
    <label><span class="popis-pola">{ptxt().detail.coTermin}</span><input class="pole" bind:this={poleNazvu} bind:value={nazov} maxlength="200" autocomplete="off" oninput={() => (hlaska = '')} /></label>
    <label><span class="popis-pola">{ptxt().detail.den}{#if datum}<span class="slovom">{slovom({ datum })}</span>{/if}</span><input class="pole" type="date" bind:this={poleDna} bind:value={datum} oninput={() => (hlaska = '')} /></label>
    <label>
      <span class="popis-pola">{ptxt().detail.kategoria}</span>
      <select class="pole" bind:value={kategoria}>
        {#each [...new Set([...KATEGORIE, kategoria])] as k (k)}<option value={k}>{ptxt().kategorie[k] ?? ptxt().kategorie.ine}</option>{/each}
      </select>
    </label>
    <label>
      <span class="popis-pola">{ptxt().detail.poVybaveni}</span>
      <select class="pole" bind:value={znova}>
        <option value={0}>{ptxt().detail.raz}</option>
        {#each [...new Set([...MESIACE, ...(znova ? [znova] : [])])].sort((a, b) => a - b) as m (m)}<option value={m}>{ptxt().detail.znova(m)}</option>{/each}
      </select>
    </label>
    <label><span class="popis-pola">{ptxt().detail.miesto}</span><input class="pole" bind:value={miesto} placeholder={ptxt().detail.miestoPriklad} maxlength="200" autocomplete="off" /></label>
    <label><span class="popis-pola">{ptxt().detail.vziat}</span><input class="pole" bind:value={vziat} placeholder={ptxt().detail.vziatPriklad} maxlength="300" autocomplete="off" /></label>
    {#if clenovia.length > 0}<VyberKomu bind:komu {clenovia} lenRodina={povodny !== undefined && !smiemZmazat(povodny)} />{/if}
    {#if povodny}<Prepojenie ciel={poznamka ? { druh: 'poznamka', id: poznamka } : undefined} {zavri} odpoj={() => (poznamka = undefined)} pridaj={() => void pridajPoznamku()} />{/if}
    {#if naposledy}<p class="male tlmene">{ptxt().detail.naposledyVybavene(kedy(naposledy.kedy, Date.now(), txt()))}</p>{/if}

    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if povodny}
      <div class="dole">
        <button type="button" class="tl tiche" onclick={() => void doKalendaraZariadenia(povodny)}><Ikona meno="kalendar" velkost={22} />{ptxt().detail.kalendar}</button>
        {#if smiemZmazat(povodny)}<button type="button" class="tl tiche" onclick={() => (zavri(), void zmaz(povodny))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>{/if}
      </div>
    {/if}
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .stav:empty {
    display: none;
  }
  /* Pole s dátumom píše zariadenie po svojom, aj „12/25/2026“; vedľa je to slovom. */
  .slovom {
    display: inline-block;
    margin-left: 10px;
    font-size: min(1em, 8vw);
    color: var(--text-2);
    font-weight: 500;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .dole {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: space-between;
  }
</style>
