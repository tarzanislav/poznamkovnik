<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Rozpočet: zápis jedným riadkom, mesiac na prvý pohľad, kategórie s limitmi, šesť mesiacov a zápisy. Kategória, zoznam
     kategórií a pravidelné platby majú vlastnú obrazovku. -->
<script lang="ts">
  import { type KategoriaRozpoctu, kategoriaTransakcie, mesiaceGrafu, mesiacRozpoctu, type Novy, opakovaniePlatby, posunMesiac, type PravidelnaPlatba, prehladMesiaca, splatnosti, type Transakcia } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jadro } from '../../lib/app.svelte'
  import { denSuboru } from '../../lib/cas'
  import { chod, spat, vymen } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Menu from '../../prvky/Menu.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import Obrazovka from '../dni/Obrazovka.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { sledujCas } from '../pripomienky/zdroje.svelte'
  import Graf from './Graf.svelte'
  import Kategorie from './Kategorie.svelte'
  import { menoObdobia, MESIACOV_GRAFU, naZaplatenie, nazovKategorie } from './logika'
  import Mesiac from './Mesiac.svelte'
  import OknoKategorie from './OknoKategorie.svelte'
  import OknoPlatby from './OknoPlatby.svelte'
  import OknoRozpoctu from './OknoRozpoctu.svelte'
  import OknoTabulky from './OknoTabulky.svelte'
  import OknoZapisu from './OknoZapisu.svelte'
  import Platby from './Platby.svelte'
  import RiadokKategorie from './RiadokKategorie.svelte'
  import RiadokPlatby from './RiadokPlatby.svelte'
  import { btxt } from './texty.svelte'
  import Zapis from './Zapis.svelte'
  import { sledujRozpocet, sledujZapisy } from './zdroje.svelte'
  import ZoznamZapisov from './ZoznamZapisov.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  const zdroj = sledujRozpocet()
  const cas = sledujCas()
  /** Mení sa až o polnoci. */
  const dnes = $derived(denSuboru(new Date(cas.teraz)))
  let posun = $state(0)
  const tento = $derived(mesiacRozpoctu(dnes, zdroj.hlavicka?.zaciatok_mesiaca ?? 1))
  const mesiac = $derived(posunMesiac(tento, posun))
  /** Na graf treba šesť mesiacov; tie najnovšie aj kvôli naposledy použitým kategóriám. */
  const od = $derived(posunMesiac(mesiac, 1 - MESIACOV_GRAFU).od)
  const po = $derived(posun > 0 ? mesiac.po : tento.po)
  const vsetky = sledujZapisy(() => zdroj.otvoreny, () => od, () => po)
  const zapisy = $derived(vsetky.hodnota ?? [])
  const vMesiaci = $derived(zapisy.filter((t) => t.datum >= mesiac.od && t.datum <= mesiac.po))
  const nacitane = $derived(zdroj.nacitane && vsetky.nacitane)

  const prehlad = $derived(prehladMesiaca(vMesiaci, zdroj.kategorie, mesiac, zdroj.mena))
  const najvacsia = $derived(Math.max(0, ...prehlad.vydavky.map((r) => r.suma)))
  const graf = $derived(mesiaceGrafu(zapisy, mesiac, MESIACOV_GRAFU, zdroj.mena))
  /** Jeden stĺpec nič neporovnáva. */
  const maGraf = $derived(graf.filter((m) => m.prijate > 0 || m.minute !== 0).length > 1)
  const naRade = $derived(naZaplatenie(zdroj.platby, dnes))
  const nic = $derived(zapisy.length === 0 && zdroj.platby.length === 0 && zdroj.kategorie.every((k) => k.upravene === 0) && posun === 0)

  const kategoria = $derived(casti[0] === 'kategoria' ? zdroj.kategorie.find((k) => k.id === casti[1]) : undefined)
  const vKategorii = $derived.by(() => {
    const podlaId = new Map(zdroj.kategorie.map((k) => [k.id, k]))
    return kategoria ? vMesiaci.filter((t) => kategoriaTransakcie(t, podlaId).id === kategoria.id) : []
  })

  type Otvorene =
    | { co: 'zapis'; id: string }
    | { co: 'platba'; platba?: PravidelnaPlatba; predloha?: Partial<Novy<PravidelnaPlatba>> }
    | { co: 'kategoria'; kategoria?: KategoriaRozpoctu }
    | { co: 'nastavenie' | 'tabulka' }
  let okno = $state.raw<Otvorene>()
  const zavri = () => (okno = undefined)
  /** Zápis, ktorý medzitým zmazal ten druhý, okno zavrie. */
  const zapis = $derived.by(() => {
    const o = okno
    return o?.co === 'zapis' ? zapisy.find((t) => t.id === o.id) : undefined
  })
  const otvorZapis = (t: Transakcia) => (okno = { co: 'zapis', id: t.id })

  /** Z výdavku urobí pravidelnú platbu; najbližšia je v ten istý deň niektorého z ďalších mesiacov. */
  function pravidelne(t: Transakcia) {
    const opakovanie = opakovaniePlatby(1, t.datum)
    let dalsia = t.datum
    for (const d of splatnosti({ dalsia: t.datum, opakovanie })) if ((dalsia = d) > t.datum && d >= dnes) break
    const k = kategoriaTransakcie(t, new Map(zdroj.kategorie.map((x) => [x.id, x])))
    okno = { co: 'platba', predloha: { nazov: t.poznamka ?? nazovKategorie(k, ptxt()), suma: t.suma, kategoria: k.id, dalsia, ...(t.mena === undefined || t.mena === zdroj.mena ? {} : { mena: t.mena }) } }
  }

  // Adresa #/rozpocet/platby/<id> z upozornenia: platba môže byť v tom druhom rozpočte alebo ešte len prichádzať zo servera.
  const NA_ZAZNAM = 15_000
  const moje = sleduj(() => jadro().sukromny?.rozpocty.platby)
  const rodina = sleduj(() => jadro().rodina.priestor)
  const spolocne = sleduj(() => rodina.hodnota?.rozpocty.platby)
  $effect(() => {
    const [co, id] = casti
    if (!id || !nacitane || (co === 'kategoria' && kategoria)) return
    if (co === 'platby') {
      const platba = zdroj.platby.find((p) => p.id === id)
      if (platba) {
        untrack(() => (okno ??= { co: 'platba', platba }))
        return vymen('rozpocet', 'platby')
      }
      const kde = moje.hodnota?.some((p) => p.id === id) ? 'moj' : spolocne.hodnota?.some((p) => p.id === id) ? 'spolocny' : undefined
      if (kde) return void zdroj.zvol(kde)
    }
    const casovac = setTimeout(() => vymen('rozpocet', ...(co === 'platby' ? ['platby'] : [])), NA_ZAZNAM)
    return () => clearTimeout(casovac)
  })
  // Zmazaná kategória nemá čo ukázať.
  let bola = ''
  $effect(() => {
    if (kategoria) bola = kategoria.id
    else if (casti[0] === 'kategoria' && casti[1] === bola) vymen('rozpocet')
  })
</script>

{#if casti[0] === 'platby'}
  {#if nacitane}<Platby {zdroj} {dnes} otvor={(platba) => (okno = { co: 'platba', platba })} />{/if}
{:else if casti[0] === 'kategorie'}
  {#if nacitane}<Kategorie {zdroj} otvor={(k) => (okno = { co: 'kategoria', kategoria: k })} />{/if}
{:else if kategoria}
  {@const riadok = [...prehlad.vydavky, ...prehlad.prijmy].find((r) => r.kategoria.id === kategoria.id)}
  <Obrazovka nadpis={nazovKategorie(kategoria, ptxt())} podnadpis={menoObdobia(mesiac, txt())} dozadu={() => spat('rozpocet')} menu={[{ text: btxt().kategorie.upravit, ikona: 'pero', akcia: () => (okno = { co: 'kategoria', kategoria }) }]}>
    {#if riadok}<section class="harok"><RiadokKategorie {riadok} {najvacsia} mena={zdroj.mena} otvor={() => (okno = { co: 'kategoria', kategoria })} /></section>{/if}
    {#if vKategorii.length > 0}
      <section class="harok"><h2>{btxt().zapisy.nadpis}</h2><ZoznamZapisov {zdroj} zapisy={vKategorii} {dnes} bezKategorie otvor={otvorZapis} /></section>
    {:else if nacitane}<p class="harok nic">{btxt().mesiac.nic}</p>{/if}
  </Obrazovka>
{:else}
  <div class="rozpocet">
    <div class="posun">
      <header>
        <ZnakCasti cast="rozpocet" hlava /><h1>{txt().moduly.rozpocet}</h1>
        <span class="len-telefon"><StavOdosielania /></span>
        <Menu
          popis={txt().spolocne.viac}
          polozky={[
            { text: btxt().platby.nadpis, ikona: 'opakovat', akcia: () => chod('rozpocet', 'platby') },
            { text: btxt().kategorie.menu, ikona: 'stitok', akcia: () => chod('rozpocet', 'kategorie') },
            { text: btxt().csv.nadpis, ikona: 'ulozit', akcia: () => (okno = { co: 'tabulka' }) },
            { text: btxt().nastavenie.nadpis, ikona: 'nastavenia', akcia: () => (okno = { co: 'nastavenie' }) },
            { text: txt().poznamky.kos, ikona: 'obnovit', akcia: () => chod('poznamky', 'kos') },
          ]}
        />
      </header>
      {#if zdroj.nacitane}
        {#if zdroj.druhyPriestor}
          <div class="koho"><Segment popis={btxt().koho} hodnota={zdroj.jeSpolocny ? 'spolocny' : 'moj'} zmena={(k) => void zdroj.zvol(k)} moznosti={[{ id: 'moj', text: btxt().lenJa, ikona: 'zamok' }, { id: 'spolocny', text: btxt().dospeli, ikona: 'rodina' }]} /></div>
        {/if}
        <p class="harok kto"><Ikona meno={zdroj.jeSpolocny ? 'rodina' : 'zamok'} velkost={20} /><span>{zdroj.jeSpolocny ? btxt().vidiaDospeli : btxt().vidimLenJa}</span></p>
        <div class="siroke"><Zapis {zdroj} {zapisy} {dnes} naPocitaci /></div>
      {/if}

      {#if nacitane}
        {#if nic}
          <Prazdne obraz="rozpocet" nadpis={btxt().prazdneNadpis} text={btxt().prazdneText} />
        {:else}
          <div class="stlpce">
            <div>
              <Mesiac {mesiac} {prehlad} mena={zdroj.mena} inaMena={vMesiaci.some((t) => t.mena !== undefined && t.mena !== zdroj.mena)} bind:posun />
              {#if naRade.length > 0}
                <section class="harok" aria-label={btxt().platby.zaplatit}>
                  <h2>{btxt().platby.zaplatit}</h2>
                  <ul>{#each naRade as p (p.id)}<li><RiadokPlatby platba={p} {zdroj} {dnes} naRade otvor={() => (okno = { co: 'platba', platba: p })} /></li>{/each}</ul>
                </section>
              {/if}
              {#if prehlad.vydavky.length > 0}
                <section class="harok" aria-label={btxt().kategorie.nadpis}>
                  <h2>{btxt().kategorie.nadpis}</h2>
                  <ul>{#each prehlad.vydavky as r (r.kategoria.id)}<li><RiadokKategorie riadok={r} {najvacsia} mena={zdroj.mena} otvor={() => chod('rozpocet', 'kategoria', r.kategoria.id)} /></li>{/each}</ul>
                </section>
              {/if}
              {#if maGraf}
                <section class="harok" aria-label={btxt().graf.nadpis}><h2>{btxt().graf.nadpis}</h2><Graf mesiace={graf} mena={zdroj.mena} /></section>
              {/if}
            </div>
            <div>
              {#if vMesiaci.length > 0}
                <section class="harok" aria-label={btxt().zapisy.nadpis}>
                  <h2>{btxt().zapisy.nadpis}</h2>
                  {#key mesiac.od}<ZoznamZapisov {zdroj} zapisy={vMesiaci} {dnes} otvor={otvorZapis} />{/key}
                </section>
              {:else}
                <p class="harok nic">{btxt().mesiac.nic}</p>
              {/if}
            </div>
          </div>
        {/if}
      {/if}
    </div>
    {#if zdroj.nacitane}<div class="uzke"><Zapis {zdroj} {zapisy} {dnes} /></div>{/if}
  </div>
{/if}

{#if zapis}
  {#key zapis.id}<OknoZapisu {zdroj} {zapisy} {zapis} {zavri} {pravidelne} />{/key}
{:else if okno?.co === 'platba'}
  <OknoPlatby {zdroj} {zapisy} platba={okno.platba} predloha={okno.predloha} {dnes} {zavri} />
{:else if okno?.co === 'kategoria'}
  <OknoKategorie {zdroj} kategoria={okno.kategoria} {zavri} />
{:else if okno?.co === 'nastavenie'}
  <OknoRozpoctu {zdroj} {zavri} />
{:else if okno?.co === 'tabulka'}
  <OknoTabulky {zdroj} {mesiac} {zavri} />
{/if}

<style>
  .rozpocet {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
    container-type: inline-size;
  }
  header {
    display: flex;
    align-items: center;
    margin-right: -10px;
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
  }
  .koho {
    margin-bottom: 8px;
  }
  .kto {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin-bottom: var(--m-3);
    padding: 10px var(--m-4);
    color: var(--text-2);
    font-size: var(--p-2);
    line-height: 1.4;
  }
  .stlpce > div {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    align-content: start;
    min-width: 0;
    margin-bottom: var(--m-3);
  }
  section {
    overflow: hidden;
  }
  section > h2 {
    padding: 12px var(--m-4) 4px;
    font-size: var(--p-3);
  }
  li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  /* Karta obrys fokusu odreže, preto je vnútri riadka. */
  .posun :global(section button:focus-visible) {
    outline-offset: -3px;
  }
  .nic {
    padding: var(--m-4);
    color: var(--text-2);
  }
  .siroke {
    display: none;
  }
  .uzke {
    padding: 8px calc(12px + var(--vpravo)) 8px calc(12px + var(--vlavo));
    background: var(--stol-dole);
  }
  @media (min-width: 900px) {
    .len-telefon,
    .uzke {
      display: none;
    }
    .siroke {
      display: block;
      margin-bottom: var(--m-3);
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 1080px;
    }
  }
  /* Šírka v písme: pri dvojnásobnom ostane aj na počítači jeden stĺpec. */
  @container (min-width: 46rem) {
    .stlpce {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: var(--m-4);
      align-items: start;
    }
  }
</style>
