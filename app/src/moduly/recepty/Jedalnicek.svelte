<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Týždeň po dňoch. Ku dňu sa pridá recept alebo sa len napíše „pizza“; nič sa samo nenavrhuje. -->
<script lang="ts">
  import { type Datum, type JedloVPlane, PRIPNUTY_JEDALNICEK } from '@poznamkovnik/jadro'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jadro, najdiClena } from '../../lib/app.svelte'
  import { chod, vymen } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import Menu from '../../prvky/Menu.svelte'
  import { sledujDnes } from './dnes.svelte'
  import Casovace from './Casovace.svelte'
  import Casti from './Casti.svelte'
  import OknoJedla from './OknoJedla.svelte'
  import OknoNakupu from './OknoNakupu.svelte'
  import { rtxt } from './texty.svelte'
  import { naTlac } from './tlac'
  import TlacPlanu from './TlacPlanu.svelte'
  import { dniTyzdna, jeDatum, kratkyDatum, menoDna, nazovJedla, planNaposledy, pondelok, posun, poznamkaJedla, rozsahTyzdna } from './tyzden'
  import type { ZdrojReceptov } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import Kresba from '../../prvky/Kresba.svelte'

  let { zdroj, tyzden }: { zdroj: ZdrojReceptov; /** Pondelok z adresy; chýba = tento týždeň. */ tyzden: string | undefined } = $props()

  const lista = sledujListu()
  const cas = sledujDnes()
  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const tento = $derived(pondelok(cas.dnes))
  const prvy = $derived(pondelok(jeDatum(tyzden) ? tyzden : cas.dnes))
  const dni = $derived(dniTyzdna(prvy))
  const oKolko = $derived((Date.parse(prvy) - Date.parse(tento)) / 604_800_000)
  const nazovTyzdna = $derived(oKolko === 0 ? rtxt().plan.tyzden : oKolko === 1 ? rtxt().plan.buduci : oKolko === -1 ? rtxt().plan.minuly : '')

  let ktory = $state(planNaposledy.ktory)
  $effect(() => void (planNaposledy.ktory = ktory))
  const naVyber = $derived(zdroj.rodina !== undefined && zdroj.priestory.length > 1)
  const priestor = $derived((ktory === 'rodina' ? zdroj.rodina : undefined) ?? zdroj.priestory.find((p) => p !== zdroj.rodina) ?? zdroj.rodina)
  const jedla = sleduj(() => priestor?.recepty.tyzden(prvy))
  const vDen = (d: Datum) => (jedla.hodnota ?? []).filter((j) => j.datum === d)
  /** Recept dvakrát za týždeň je dvojnásobok surovín. */
  const naNakup = $derived.by(() => {
    const krat = new Map<string, number>()
    for (const j of jedla.hodnota ?? []) if (j.recept !== undefined && zdroj.recept(j.recept)?.suroviny.length) krat.set(j.recept, (krat.get(j.recept) ?? 0) + 1)
    return [...krat].map(([id, n]) => ({ id, krat: n, suroviny: zdroj.recept(id)!.suroviny }))
  })

  let okno = $state.raw<{ druh: 'jedlo'; datum: Datum; jedlo?: JedloVPlane } | { druh: 'nakup' }>()
  /** Lístok na ploche má len aplikácia vo Windows. */
  let listky = $state.raw<typeof import('../windows/listky.svelte')>()
  if (__WINDOWS__) void import('../windows/nacitaj').then((m) => m.nacitajListky()).then((m) => (listky = m), () => {})
  const menu = $derived([
    ...(priestor && lista.zapnuty('nastenka') ? [{ text: txt().moduly.pripnutNaNastenku, ikona: 'nastenka' as const, akcia: () => void import('../nastenka/nacitaj').then((m) => m.nacitajUkony()).then((m) => m.pripni({ priestor: priestor.info.hodnota().id, id: PRIPNUTY_JEDALNICEK, okruh: 'vsetci' }, 'jedalnicek')) }] : []),
    ...(priestor && listky ? [listky.polozkaMenu('jedalnicek', priestor.info.hodnota().druh === 'rodina' ? 'rodina' : 'ja')] : []),
    ...(naTlac() ? [{ text: rtxt().plan.vytlacit, ikona: 'tlacit' as const, akcia: () => void platforma.vytlac() }] : []),
  ])
  const kam = (o: number) => vymen('recepty', 'jedalnicek', ...(posun(prvy, o * 7) === tento ? [] : [posun(prvy, o * 7)]))
</script>

<div class="posun">
  <header>
    <ZnakCasti cast="recepty" hlava /><h1>{rtxt().jedalnicek}</h1>
    <span class="len-telefon"><StavOdosielania /></span>
    {#if menu.length > 0}<Menu popis={txt().spolocne.viac} polozky={menu} />{/if}
  </header>
  <Casti teraz="jedalnicek" />
  <Casovace />
  {#if naVyber}
    <div class="ktory" role="group" aria-label={rtxt().jedalnicek}>
      {#each [{ id: 'rodina', ikona: 'rodina', text: rtxt().plan.spolocny }, { id: 'ja', ikona: 'clovek', text: rtxt().plan.moj }] as const as k (k.id)}
        <button aria-pressed={ktory === k.id} onclick={() => (ktory = k.id)}><Ikona meno={k.ikona} velkost={18} />{k.text}</button>
      {/each}
    </div>
  {/if}
  <div class="tyzden">
    <button class="tl-ikona" aria-label={rtxt().plan.predosly} onclick={() => kam(-1)}><Ikona meno="dozadu" /></button>
    <h2 aria-live="polite">{#if nazovTyzdna}{nazovTyzdna}{' '}{/if}<span class="cisla">{rozsahTyzdna(prvy, txt().kod)}</span></h2>
    <button class="tl-ikona" aria-label={rtxt().plan.dalsi} onclick={() => kam(1)}><Ikona meno="dalej" /></button>
  </div>
  {#if jedla.nacitane && zdroj.nacitane && jedla.hodnota?.length === 0}<div class="rada"><Kresba meno="zaciatok-tyzden" velkost={120} scena /><p class="tlmene">{rtxt().plan.prazdny}</p></div>{/if}

  <ul class="dni">
    {#each dni as d (d)}
      <li class="harok" class:dnes={d === cas.dnes}>
        <div class="den">
          <h3>{menoDna(d, txt().kod)}</h3>
          {#if d === cas.dnes}<span class="stitok">{rtxt().plan.dnes}</span>{/if}
          <span class="male cisla">{kratkyDatum(d, txt().kod)}</span>
          <button class="tl-ikona" aria-label="{rtxt().plan.pridat}: {menoDna(d, txt().kod)}" onclick={() => (okno = { druh: 'jedlo', datum: d })}><Ikona meno="plus" /></button>
        </div>
        {#if vDen(d).length > 0}
          <ul>
            {#each vDen(d) as j (j.jedlo)}
              {@const recept = zdroj.recept(j.recept)}
              {@const nazov = nazovJedla(j, recept)}
              {@const vari = najdiClena(priestor === zdroj.rodina ? clenovia.hodnota : undefined, j.komu)}
              <li>
                <button class="jedlo" onclick={() => (recept ? chod('recepty', recept.id) : (okno = { druh: 'jedlo', datum: d, jedlo: j }))}>
                  <span class="nazov"><i aria-hidden="true"><Kresba meno="cast-{j.jedlo === 'desiata' ? 'olovrant' : j.jedlo}" velkost={34} /></i>{nazov}</span>
                  <span class="male">{rtxt().jedla[j.jedlo]}{#if vari}{' · '}{#if vari.zviera}<Znak {...vari} vTexte />{/if}{rtxt().plan.vari(vari.meno)}{/if}{#if poznamkaJedla(j)}{' · '}{poznamkaJedla(j)}{/if}</span>
                </button>
                <button class="tl-ikona" aria-label={rtxt().plan.upravit(nazov)} onclick={() => (okno = { druh: 'jedlo', datum: d, jedlo: j })}><Ikona meno="viac" velkost={20} /></button>
              </li>
            {/each}
          </ul>
        {/if}
      </li>
    {/each}
  </ul>
  {#if naNakup.length > 0 && lista.zapnuty('nakupy')}
    <button class="tl nakup" onclick={() => (okno = { druh: 'nakup' })}><Ikona meno="nakupy" velkost={22} />{rtxt().plan.doNakupu}</button>
  {/if}
</div>

{#if okno?.druh === 'nakup'}
  <OknoNakupu recepty={naNakup} zavri={() => (okno = undefined)} />
{:else if okno && priestor}
  <OknoJedla {zdroj} {priestor} datum={okno.datum} bolo={okno.jedlo} zavri={() => (okno = undefined)} />
{/if}
<TlacPlanu {dni} jedla={jedla.hodnota ?? []} recept={zdroj.recept} clenovia={priestor === zdroj.rodina ? (clenovia.hodnota ?? []) : []} />

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    min-height: var(--dotyk);
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
    /* Ako v Pripomienkach: pri dvojnásobnom písme sa vedľa stavu a ponuky musí zmestiť celé slovo. */
    font-size: min(var(--p-6), 8.6vw);
  }
  .ktory {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 10px;
  }
  .ktory button {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: var(--dotyk);
    padding: 0 14px 0 11px;
    border: 0;
    border-radius: 999px;
    background: var(--pole);
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 550;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .ktory button[aria-pressed='true'] {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .tyzden {
    display: flex;
    align-items: center;
    margin: 0 -8px 8px;
  }
  .tyzden h2 {
    flex: 1;
    font-size: min(var(--p-3), 7vw);
    text-align: center;
  }
  .tyzden .cisla {
    display: inline-block;
    color: var(--text-2);
    font-weight: 500;
  }
  .rada {
    margin-bottom: var(--m-3);
    text-align: center;
    display: grid;
    gap: 8px;
    justify-items: center;
  }
  .dni {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
    gap: 8px;
  }
  .dni > li {
    align-content: start;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .dnes {
    /* Obrys je nad čiarami medzi jedlami, tieň by prerušili. */
    outline: 2px solid var(--pero);
    outline-offset: -2px;
  }
  .den {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
    align-items: center;
    min-height: var(--riadok-2);
    padding: 0 6px 0 var(--m-4);
  }
  .den h3::first-letter {
    text-transform: uppercase;
  }
  .den .male {
    flex: 1;
    color: var(--text-3);
  }
  .den .tl-ikona {
    color: var(--pero);
  }
  .stitok {
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font-size: var(--p-1);
    font-weight: 640;
  }
  .den + ul {
    padding-bottom: 2px;
  }
  .den + ul li {
    display: flex;
    align-items: center;
    padding-right: 6px;
    border-top: 1px solid var(--linka);
    container: jedlo / inline-size;
  }
  .jedlo {
    display: grid;
    flex: 1;
    align-content: center;
    min-width: 0;
    min-height: var(--riadok-2);
    padding: var(--rv) 4px var(--rv) calc(var(--m-4) + 44px);
    border: 0;
    background: none;
    line-height: 1.3;
    text-align: left;
    overflow-wrap: anywhere;
    position: relative;
  }
  .nazov {
    font-size: var(--p-3);
    font-weight: 590;
  }
  /* Druh jedla má vedľa oboch riadkov obrázok; pri veľkom písme na malom telefóne ustúpi slovám. */
  .jedlo i {
    position: absolute;
    top: calc(50% - 17px);
    left: var(--m-4);
  }
  @container jedlo (width < 14rem) {
    .jedlo i {
      display: none;
    }
    .jedlo.jedlo {
      padding-left: var(--m-4);
    }
  }
  .jedlo .male {
    color: var(--text-2);
  }
  .nakup {
    width: 100%;
    margin-top: var(--m-4);
  }
  @media (min-width: 900px) {
    .len-telefon {
      display: none;
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 1080px;
    }
    .tyzden {
      max-width: 26rem;
    }
    .rada {
      justify-items: start;
      text-align: left;
    }
    .nakup {
      width: auto;
    }
  }
</style>
