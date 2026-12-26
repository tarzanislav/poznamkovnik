<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pravidelná platba: za čo, koľko, kedy a koľko dní vopred sa pripomenie. -->
<script lang="ts">
  import { type Datum, kategoriaTransakcie, KROKY_PLATBY, mesiacovPlatby, type Novy, opakovaniePlatby, type PravidelnaPlatba, type Transakcia, type Zmena } from '@poznamkovnik/jadro'
  import { denSlovne } from '../../lib/cas'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { sumaDoPola } from '../dni/logika'
  import Dorucenie from '../pripomienky/Dorucenie.svelte'
  import PoleSumy from './PoleSumy.svelte'
  import { sumaZCisla } from './rozpoznaj'
  import { btxt } from './texty.svelte'
  import { zapisDo, zmazPlatbu } from './ukony'
  import VyberKategorie from './VyberKategorie.svelte'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, zapisy, platba, predloha, dnes, zavri }: { zdroj: ZdrojRozpoctu; zapisy: readonly Transakcia[]; platba?: PravidelnaPlatba; predloha?: Partial<Novy<PravidelnaPlatba>>; dnes: Datum; zavri: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodna = platba
  /* svelte-ignore state_referenced_locally */
  const od: Partial<Novy<PravidelnaPlatba>> = platba ?? predloha ?? {}
  /* svelte-ignore state_referenced_locally */
  const podlaId = new Map(zdroj.kategorie.map((k) => [k.id, k]))
  const mesiacovBolo = povodna && mesiacovPlatby(povodna)

  let nazov = $state(od.nazov ?? '')
  let suma = $state(sumaDoPola(od.suma, txt().kod))
  let kategoria = $state(kategoriaTransakcie({ druh: 'vydavok', kategoria: od.kategoria ?? 'byvanie' }, podlaId).id)
  /* svelte-ignore state_referenced_locally */
  let datum = $state(od.dalsia ?? dnes)
  let mesiacov = $state(povodna ? (mesiacovBolo ?? 0) : 1)
  /** Najskorší krok; viac krokov z inej verzie ostane, kým sa výber nezmení. */
  const vopredBolo = od.kroky === undefined ? KROKY_PLATBY[0]! : od.kroky.length === 0 ? -1 : Math.max(...od.kroky)
  let vopred = $state(vopredBolo)
  let hlaska = $state('')
  let poleNazvu: HTMLInputElement
  let poleSumy = $state<HTMLInputElement>()

  const casto = (m: number): string => ({ 1: btxt().platby.mesacne, 3: btxt().platby.stvrtrocne, 6: btxt().platby.polrocne, 12: btxt().platby.rocne })[m] ?? btxt().platby.ine
  const kedy = (d: number): string => ({ [-1]: btxt().platby.nikdy, 0: btxt().platby.vDen, 1: btxt().platby.denVopred, 3: btxt().platby.triDni, 7: btxt().platby.tyzden })[d] ?? String(d)

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const meno = velkeZaciatocne(nazov.trim())
    if (!meno) return ((hlaska = btxt().platby.chybaNazov), void poleNazvu.focus())
    const s = sumaZCisla(suma)
    if (s === undefined) return ((hlaska = btxt().okno.zlaSuma), void poleSumy?.focus())
    if (!/^20\d\d-\d\d-\d\d$/.test(datum)) return void (hlaska = btxt().okno.zlyDatum)
    const kroky = vopred === -1 ? [] : [vopred]
    zavri()
    if (!povodna) return void (await zapisDo(zdroj, (r) => r.pravidelne.pridaj({ nazov: meno, suma: s, kategoria, dalsia: datum, opakovanie: opakovaniePlatby(mesiacov, datum), kroky, ...(od.mena ? { mena: od.mena } : {}) })))
    const zmena: Zmena<PravidelnaPlatba> = {
      ...(meno !== povodna.nazov ? { nazov: meno } : {}),
      ...(s !== povodna.suma ? { suma: s } : {}),
      ...(kategoria !== povodna.kategoria ? { kategoria } : {}),
      ...(datum !== povodna.dalsia ? { dalsia: datum } : {}),
      // Deň v mesiaci je v opakovaní; 31. ostane 31., aj keď je najbližšia platba vo februári, kým človek nezmení dátum.
      ...(mesiacov !== 0 && (mesiacov !== mesiacovBolo || datum !== povodna.dalsia) ? { opakovanie: opakovaniePlatby(mesiacov, datum) } : {}),
      ...(vopred !== vopredBolo ? { kroky } : {}),
    }
    if (Object.keys(zmena).length > 0) await zapisDo(zdroj, (r) => r.pravidelne.uprav(povodna.id, zmena))
  }
</script>

<Okno nadpis={povodna ? btxt().platby.platba : btxt().platby.nova} {zavri}>
  <form onsubmit={uloz} novalidate>
    {#if povodna}<Dorucenie id={povodna.id} />{/if}
    <label><span class="popis-pola">{btxt().platby.nazov}</span><input class="pole" bind:this={poleNazvu} bind:value={nazov} placeholder={btxt().platby.nazovPriklad} maxlength="120" autocomplete="off" oninput={() => (hlaska = '')} /></label>
    <PoleSumy nazov={btxt().okno.suma} bind:suma bind:pole={poleSumy} mena={od.mena ?? zdroj.mena} zmena={() => (hlaska = '')} />
    <label><span class="popis-pola">{btxt().platby.najblizsia}{#if /^\d{4}-/.test(datum)}<span class="slovom">{denSlovne(datum, txt(), true)}</span>{/if}</span><input class="pole" type="date" min="2000-01-01" max="2099-12-31" bind:value={datum} oninput={() => (hlaska = '')} /></label>
    <label>
      <span class="popis-pola">{btxt().platby.ako}</span>
      <select class="pole" bind:value={mesiacov}>{#each [...new Set([1, 3, 6, 12, mesiacov])] as m (m)}<option value={m}>{casto(m)}</option>{/each}</select>
    </label>
    <VyberKategorie bind:kategoria kategorie={zdroj.kategorie} {zapisy} druh="vydavok" />
    <label>
      <span class="popis-pola">{btxt().platby.upozornit}</span>
      <select class="pole" bind:value={vopred}>{#each [...new Set([0, 1, 3, 7, -1, vopredBolo])] as d (d)}<option value={d}>{kedy(d)}</option>{/each}</select>
    </label>
    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if povodna}<button type="button" class="tl tiche dole" onclick={() => (zavri(), void zmazPlatbu(zdroj, povodna))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>{/if}
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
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
    justify-self: end;
  }
</style>
