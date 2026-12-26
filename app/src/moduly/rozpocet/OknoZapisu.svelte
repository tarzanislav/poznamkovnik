<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zápis so všetkým, čo sa dá zmeniť. Nový má predlohu z riadka, uložený sa upraví, presunie alebo zmaže. -->
<script lang="ts">
  import { kategoriaTransakcie, type Novy, OSTATNE, type Transakcia, type Zmena } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { denSlovne } from '../../lib/cas'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { sumaDoPola } from '../dni/logika'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { sledujClenov } from '../pripomienky/zdroje.svelte'
  import { nazovKategorie, sumaZapisu } from './logika'
  import PoleSumy from './PoleSumy.svelte'
  import { sumaZCisla } from './rozpoznaj'
  import { btxt } from './texty.svelte'
  import { pridajZapis, presunZapis, zapisDo, zmazZapis } from './ukony'
  import VyberKategorie from './VyberKategorie.svelte'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  type Predloha = Omit<Novy<Transakcia>, 'suma'> & { suma?: number }
  let {
    zdroj, zapisy, zapis, predloha, inde = false, zavri, ulozene, pravidelne,
  }: { zdroj: ZdrojRozpoctu; zapisy: readonly Transakcia[]; zapis?: Transakcia; predloha?: Predloha; /** Zapisuje sa z inej obrazovky. */ inde?: boolean; zavri: () => void; ulozene?: () => void; /** Z výdavku urobí pravidelnú platbu. */ pravidelne?: (t: Transakcia) => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodny = zapis
  /* svelte-ignore state_referenced_locally */
  const od = (zapis ?? predloha)!
  /* svelte-ignore state_referenced_locally */
  const podlaId = new Map(zdroj.kategorie.map((k) => [k.id, k]))
  const clenovia = sledujClenov()
  const dospeli = $derived(zdroj.jeSpolocny ? clenovia.hodnota.filter((c) => c.rola !== 'dieta' && c.rola !== 'zariadenie') : [])
  /* svelte-ignore state_referenced_locally */
  const mena = od.mena ?? zdroj.mena

  let druh = $state<Transakcia['druh']>(od.druh)
  let suma = $state(sumaDoPola(od.suma, txt().kod))
  let kategoria = $state(kategoriaTransakcie(od, podlaId).id)
  let datum = $state(od.datum)
  let poznamka = $state(od.poznamka ?? '')
  let platil = $state(od.platil ?? '')
  let hlaska = $state('')
  let poleSumy = $state<HTMLInputElement>()

  const smer = $derived(druh === 'prijem' ? 'prijem' : 'vydavok')
  function zmenDruh(d: Transakcia['druh']) {
    druh = d
    if (podlaId.get(kategoria)?.druh !== smer) kategoria = OSTATNE[smer]
  }

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const s = sumaZCisla(suma)
    if (s === undefined) return ((hlaska = btxt().okno.zlaSuma), void poleSumy?.focus())
    if (!/^20\d\d-\d\d-\d\d$/.test(datum)) return void (hlaska = btxt().okno.zlyDatum)
    const text = velkeZaciatocne(poznamka.trim())
    if (!povodny) {
      const kde = podlaId.get(kategoria)
      zavri()
      const novy: Novy<Transakcia> = { datum, druh, suma: s, kategoria, ...(text ? { poznamka: text } : {}), ...(od.mena ? { mena: od.mena } : {}), ...(platil ? { platil } : {}) }
      if (await pridajZapis(zdroj, novy, [sumaZapisu(novy, mena, txt().kod), text || (kde && nazovKategorie(kde, ptxt()))].filter(Boolean).join(', '), inde)) ulozene?.()
      return
    }
    const zmena: Zmena<Transakcia> = {
      ...(s !== povodny.suma ? { suma: s } : {}),
      ...(druh !== povodny.druh ? { druh } : {}),
      ...(datum !== povodny.datum ? { datum } : {}),
      ...(kategoria !== kategoriaTransakcie(povodny, podlaId).id || druh !== povodny.druh ? { kategoria } : {}),
      ...(text !== (povodny.poznamka ?? '') ? { poznamka: text || null } : {}),
      ...(platil !== (povodny.platil ?? '') ? { platil: platil || null } : {}),
    }
    zavri()
    if (Object.keys(zmena).length > 0) await zapisDo(zdroj, (r) => r.upravTransakciu(povodny.id, zmena))
  }
  const popis = (t: Transakcia) => [sumaZapisu(t, zdroj.mena, txt().kod), t.poznamka ?? nazovKategorie(kategoriaTransakcie(t, podlaId), ptxt())].join(', ')
</script>

<Okno nadpis={btxt().okno.zapis} {zavri}>
  <form onsubmit={uloz} novalidate>
    <Segment popis={btxt().okno.druh} hodnota={druh} zmena={zmenDruh} moznosti={(['vydavok', 'prijem', 'vratka'] as const).map((id) => ({ id, text: btxt().okno[id] }))} />
    <PoleSumy nazov={btxt().okno.suma} bind:suma bind:pole={poleSumy} {mena} zmena={() => (hlaska = '')} />
    <VyberKategorie bind:kategoria kategorie={zdroj.kategorie} {zapisy} druh={smer} />
    <label><span class="popis-pola">{btxt().okno.datum}{#if /^\d{4}-/.test(datum)}<span class="slovom">{denSlovne(datum, txt(), true)}</span>{/if}</span><input class="pole" type="date" min="2000-01-01" max="2099-12-31" bind:value={datum} oninput={() => (hlaska = '')} /></label>
    <label><span class="popis-pola">{btxt().okno.poznamka}</span><input class="pole" bind:value={poznamka} placeholder={btxt().okno.poznamkaPriklad} maxlength="200" autocomplete="off" /></label>
    {#if dospeli.length > 1 || (platil && zdroj.jeSpolocny)}
      <label>
        <span class="popis-pola">{btxt().okno.platil}</span>
        <select class="pole" bind:value={platil}>
          <option value="">–</option>
          {#each dospeli as c (c.id)}<option value={c.id}>{c.meno}{c.id === jadro().ja(zdroj.hlavicka!.priestor) ? ` (${txt().spolocne.ja})` : ''}</option>{/each}
        </select>
      </label>
    {/if}
    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if povodny}
      <div class="dole">
        {#if povodny.druh === 'vydavok' && povodny.pravidelna === undefined && pravidelne}<button type="button" class="tl tiche" onclick={() => (zavri(), pravidelne(povodny))}><Ikona meno="opakovat" velkost={20} />{btxt().okno.pravidelne}</button>{/if}
        {#if zdroj.druhyPriestor}<button type="button" class="tl tiche" onclick={() => (zavri(), void presunZapis(zdroj, povodny.id))}><Ikona meno={zdroj.jeSpolocny ? 'zamok' : 'rodina'} velkost={20} />{zdroj.jeSpolocny ? btxt().okno.doMojho : btxt().okno.doSpolocneho}</button>{/if}
        <button type="button" class="tl tiche" onclick={() => (zavri(), void zmazZapis(zdroj, povodny.id, popis(povodny)))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>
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
    gap: 4px 8px;
    justify-content: flex-start;
  }
</style>
