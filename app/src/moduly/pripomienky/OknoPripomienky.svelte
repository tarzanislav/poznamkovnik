<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna pripomienka: čo, kedy, ako často, komu. To isté okno na novú aj na úpravu. -->
<script lang="ts" module>
  import type { Komu } from './logika'
  import type { Pripomienka as P } from '@poznamkovnik/jadro'

  /** Čo už o novej pripomienke vieme (z jedného riadka, z poznámky, zo zoznamu). */
  export interface Predloha {
    readonly nazov: string
    readonly datum?: string
    readonly cas?: string
    readonly opakovanie?: string
    readonly ciel?: P['ciel']
    readonly komu?: Komu
  }
</script>

<script lang="ts">
  import { casTerminu, type Clen, koniecTichychHodin, opisOpakovania, pasmoZariadenia, type Pripomienka, type Zmena } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { hodina } from '../../lib/cas'
  import { chod } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import Dorucenie from './Dorucenie.svelte'
  import { opakovanieSlovom, PREDSTIHY, predstihSlovom, prvyVyskyt, uzBolo, volbyOpakovania } from './logika'
  import Prepojenie from './Prepojenie.svelte'
  import { CASY, datumZ } from './rozpoznaj'
  import StavPridelenia from './StavPridelenia.svelte'
  import { ptxt } from './texty.svelte'
  import { doKalendaraZariadenia, komuPatri, predvolenyKomu, pridajPripomienku, slovom, smiemZmazat, vratMedziNevybavene, zmaz, zmenKomu } from './ukony'
  import VyberKomu from './VyberKomu.svelte'

  let {
    pripomienka,
    predloha,
    clenovia,
    zavri,
    ulozena,
  }: {
    pripomienka?: Pripomienka
    predloha?: Predloha
    /** Prázdne, keď človek rodinu nemá. */
    clenovia: readonly Clen[]
    zavri: () => void
    ulozena?: () => void
  } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodna = pripomienka
  /* svelte-ignore state_referenced_locally */
  const zaciatok: Predloha = povodna ? { nazov: povodna.nazov, ...povodna.termin, opakovanie: povodna.opakovanie, ciel: povodna.ciel, komu: komuPatri(povodna) } : predloha!
  const nastavenia = sleduj(() => jadro().nastavenia.ucet)

  let nazov = $state(zaciatok.nazov)
  let datum = $state(zaciatok.datum ?? '')
  let cas = $state(zaciatok.cas ?? '')
  let opakovanie = $state(zaciatok.opakovanie ?? '')
  let predstihy = $state<readonly number[]>(povodna && povodna.predstihy.length > 0 ? povodna.predstihy : [0])
  let komu = $state<Komu>(zaciatok.komu ?? predvolenyKomu())
  let ciel = $state(zaciatok.ciel)
  let hlaska = $state('')
  let polePola: HTMLInputElement
  let poleDna: HTMLInputElement

  const termin = $derived({ datum, cas: cas || undefined, pasmo: povodna && povodna.termin.datum === datum && povodna.termin.cas === (cas || undefined) ? povodna.termin.pasmo : pasmoZariadenia() })
  /** Pravidlo, ktoré vytvorila novšia verzia, táto zmeniť nevie. */
  const cudziePravidlo = povodna?.opakovanie !== undefined && opisOpakovania(povodna.termin, povodna.opakovanie) === undefined
  const volby = $derived(datum ? volbyOpakovania(datum, opakovanie || undefined) : ['', ...(opakovanie ? [opakovanie] : [])])
  const ponukaPredstihov = $derived([...new Set([...PREDSTIHY.filter((p) => cas || p === 0 || p >= 1440), ...predstihy])].sort((a, b) => a - b))
  /** Tiché hodiny posunú upozornenie na svoj koniec; človek to má vedieť skôr, než si nastaví budík na šiestu. */
  const tichoDo = $derived(datum && cas && nastavenia.hodnota ? koniecTichychHodin(casTerminu(termin), nastavenia.hodnota.tiche_hodiny, pasmoZariadenia()) : undefined)

  const oDni = (n: number) => {
    const d = new Date()
    d.setDate(d.getDate() + n)
    return datumZ(d)
  }
  const rychleDni = $derived([
    { text: ptxt().skupiny.dnes, datum: oDni(0) },
    { text: ptxt().skupiny.zajtra, datum: oDni(1) },
    { text: ptxt().detail.oTyzden, datum: oDni(7) },
  ])

  /** Pravidlo ako „každý pondelok“ sa so zmenou dňa posunie s ním, inak by deň a opakovanie hovorili každý niečo iné. */
  function zmenDen(novy: string) {
    const i = datum && opakovanie ? volbyOpakovania(datum, undefined).indexOf(opakovanie) : -1
    datum = novy
    hlaska = ''
    if (i > 0 && novy) opakovanie = volbyOpakovania(novy, undefined)[i] ?? ''
  }
  function prepniPredstih(p: number) {
    const v = predstihy.includes(p) ? predstihy.filter((x) => x !== p) : [...predstihy, p]
    predstihy = v.length > 0 ? v.sort((a, b) => b - a) : [0]
  }

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const co = nazov.trim()
    if (!co) return void ((hlaska = ptxt().zapis.chybaNazov), polePola.focus())
    if (!datum) return void ((hlaska = ptxt().zapis.kedy), poleDna.focus())
    const zmenenyCas = !povodna || termin.datum !== povodna.termin.datum || termin.cas !== povodna.termin.cas
    if (zmenenyCas && uzBolo(datum, termin.cas, Date.now())) {
      // Opakovaná vec sa začne najbližším výskytom, jednorazová v minulosti nemá zmysel.
      const dalsi = opakovanie ? prvyVyskyt(opakovanie, datum, termin.cas, Date.now()) : undefined
      if (!dalsi || uzBolo(dalsi, termin.cas, Date.now())) return void ((hlaska = ptxt().zapis.uzBolo), poleDna.focus())
      datum = dalsi
    }
    // Po zatvorení okna už jeho hodnoty ani vlastnosti neplatia.
    const [novyTermin, pravidlo, kto, naCo, pred, poUlozeni] = [{ ...termin }, opakovanie || undefined, komu, ciel, [...predstihy], ulozena]
    zavri()
    if (!povodna) {
      const p = await pridajPripomienku({ nazov: co, termin: novyTermin, opakovanie: pravidlo, predstihy: pred, ciel: naCo }, kto)
      if (!p) return
      oznamSoSpat(ptxt().zapis.ulozene(slovom(p.termin)), { vrat: async () => void (await jadro().priestor(p.priestor)!.pripomienky.zmaz(p.id)) }, 'pridane')
      poUlozeni?.()
      return
    }
    // Len to, čo človek naozaj zmenil; ostatné mohol medzitým upraviť niekto iný.
    const zmena: Zmena<Pripomienka> = {
      ...(co !== povodna.nazov ? { nazov: co } : {}),
      ...(zmenenyCas ? { termin: novyTermin } : {}),
      ...(pravidlo !== povodna.opakovanie ? { opakovanie: pravidlo ?? null } : {}),
      ...(pred.join() !== (povodna.predstihy.length > 0 ? povodna.predstihy : [0]).join() ? { predstihy: pred } : {}),
      ...(naCo?.id !== povodna.ciel?.id ? { ciel: naCo ?? null } : {}),
    }
    await skus(async () => {
      const { pripomienky } = jadro().priestor(povodna.priestor)!
      if (Object.keys(zmena).length > 0) await pripomienky.uprav(povodna.id, zmena)
      if (zmenenyCas && povodna.stav === 'hotova') await vratMedziNevybavene(povodna)
      await zmenKomu(povodna, kto)
    })
  }

  async function pridajPoznamku() {
    const { poznamky, pripomienky } = jadro().priestor(povodna!.priestor)!
    const p = await skus(async () => {
      const nova = await poznamky.vytvor({ nazov: povodna!.nazov, zdroj: 'rucne' })
      await pripomienky.uprav(povodna!.id, { ciel: { druh: 'poznamka', id: nova.id } })
      return nova
    })
    if (!p) return
    zavri()
    chod('poznamky', p.id)
  }
</script>

<Okno nadpis={povodna ? ptxt().detail.pripomienka : ptxt().zapis.pripomienka} {zavri}>
  <form onsubmit={uloz} novalidate>
    {#if povodna}<div class="stav"><StavPridelenia uloha={povodna} {clenovia} /></div><Dorucenie id={povodna.id} />{/if}

    <label><span class="popis-pola">{ptxt().detail.co}</span><input class="pole" bind:this={polePola} bind:value={nazov} maxlength="200" autocomplete="off" oninput={() => (hlaska = '')} /></label>

    <div class="skupina">
      <label><span class="popis-pola">{ptxt().detail.den}{#if datum}<span class="slovom">{slovom({ datum })}</span>{/if}</span><input class="pole" type="date" bind:this={poleDna} value={datum} onchange={(e) => zmenDen(e.currentTarget.value)} /></label>
      <div class="rychle">
        {#each rychleDni as r (r.datum)}<button type="button" class="tl" aria-pressed={datum === r.datum} onclick={() => zmenDen(r.datum)}>{r.text}</button>{/each}
      </div>
    </div>

    <div class="skupina">
      <Prepinac nazov={ptxt().detail.celyDen} popis={ptxt().detail.celyDenPopis} zapnute={!cas} zmena={(ano) => (cas = ano ? '' : CASY.rano!)} />
      {#if cas}
        <label><span class="popis-pola">{ptxt().detail.cas}</span><input class="pole" type="time" value={cas} onchange={(e) => (cas = e.currentTarget.value || cas)} /></label>
        <div class="rychle">
          {#each [[ptxt().detail.rano, CASY.rano!], [ptxt().detail.vecer, CASY.vecer!]] as const as [text, h] (h)}<button type="button" class="tl" aria-pressed={cas === h} onclick={() => (cas = h)}>{text}</button>{/each}
        </div>
      {/if}
      {#if tichoDo}<p class="male poznamka"><Ikona meno="mesiac" velkost={18} />{ptxt().ticho.prideAz(hodina(tichoDo, txt()))}</p>{/if}
    </div>

    <label>
      <span class="popis-pola">{ptxt().opakovanie.nadpis}</span>
      <select class="pole" bind:value={opakovanie} disabled={cudziePravidlo}>
        {#each volby as v (v)}<option value={v}>{v ? opakovanieSlovom(termin, v, ptxt()) : ptxt().opakovanie.nie}</option>{/each}
      </select>
    </label>

    <fieldset>
      <legend class="popis-pola">{ptxt().predstih.nadpis}</legend>
      <div class="rychle">
        {#each ponukaPredstihov as p (p)}
          <button type="button" class="tl" aria-pressed={predstihy.includes(p)} onclick={() => prepniPredstih(p)}>{#if predstihy.includes(p)}<Ikona meno="fajka" velkost={18} />{/if}{p === 0 && !cas ? ptxt().predstih.rano : predstihSlovom(p, ptxt())}</button>
        {/each}
      </div>
    </fieldset>

    {#if clenovia.length > 0}<VyberKomu bind:komu {clenovia} lenRodina={povodna !== undefined && !smiemZmazat(povodna)} />{/if}

    {#if povodna || ciel}<Prepojenie {ciel} {zavri} odpoj={() => (ciel = undefined)} pridaj={povodna ? () => void pridajPoznamku() : undefined} />{/if}

    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if povodna}
      <div class="dole">
        <button type="button" class="tl tiche" onclick={() => void doKalendaraZariadenia(povodna)}><Ikona meno="kalendar" velkost={22} />{ptxt().detail.kalendar}</button>
        {#if smiemZmazat(povodna)}<button type="button" class="tl tiche" onclick={() => (zavri(), void zmaz(povodna))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>{/if}
      </div>
    {/if}
  </form>
</Okno>

<style>
  form,
  .skupina {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .skupina {
    gap: 8px;
  }
  .stav:empty {
    display: none;
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .rychle {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .rychle .tl {
    padding: 6px 14px;
    border: 2px solid transparent;
    background: var(--stlacene);
    color: var(--text);
    font-size: var(--p-2);
  }
  .rychle .tl[aria-pressed='true'] {
    border-color: var(--pero);
    background: none;
  }
  .poznamka {
    display: flex;
    gap: 6px;
    color: var(--text-2);
  }
  /* Pole s dátumom píše zariadenie po svojom, aj „12/25/2026“; vedľa je to slovom. */
  .slovom {
    margin-left: 10px;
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
