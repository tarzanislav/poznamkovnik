<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recept na čítanie: na telefóne pod sebou, na širokej obrazovke suroviny vedľa postupu. -->
<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { skus } from '../../lib/app.svelte'
  import { chod, spat, vymen } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { oznam, oznamChybu, oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Menu, { type PolozkaMenu } from '../../prvky/Menu.svelte'
  import OknoKomu from '../poznamky/OknoKomu.svelte'
  import { dlzka } from './cas'
  import Casovace from './Casovace.svelte'
  import FotkaReceptu from './FotkaReceptu.svelte'
  import Krok from './Krok.svelte'
  import ObrazokJedla from './ObrazokJedla.svelte'
  import OknoJedla from './OknoJedla.svelte'
  import OknoNakupu from './OknoNakupu.svelte'
  import Porcie from './Porcie.svelte'
  import { jePecenie, prepocitaj } from './porcie'
  import { receptAkoText } from './suroviny'
  import Suroviny from './Suroviny.svelte'
  import { rtxt } from './texty.svelte'
  import TlacReceptu from './TlacReceptu.svelte'
  import { naTlac } from './tlac'
  import { prepisRecept } from './ukony'
  import { stavVarenia, zmenVarenie } from './varenie.svelte'
  import { type ReceptZbierky, zoZbierky as jeHotovy } from './zbierka'
  import { pridajZoZbierky, ztxt } from './zbierka.svelte'
  import { priestorReceptu, type ZdrojReceptov } from './zdroje.svelte'

  let { zdroj, recept }: { zdroj: ZdrojReceptov; recept: Recept | ReceptZbierky } = $props()

  /** Recept zo zbierky sa nedá meniť; dá sa pridať medzi svoje. */
  const zoZbierky = $derived(jeHotovy(recept) ? recept : undefined)
  const mojaKopia = $derived(zoZbierky && zdroj.vsetky.find((r) => r.kopia_z === recept.id))

  const lista = sledujListu()
  const stav = $derived(stavVarenia(recept.id))
  const porcie = $derived(stav?.porcie ?? recept.porcie)
  const prepocitany = $derived(recept.suroviny.map((s) => prepocitaj(s, recept.porcie, porcie)))
  const spolocny = $derived(zdroj.rodina !== undefined && recept.priestor === zdroj.rodina.info.hodnota().id)
  /** Kto rodinu nemá, o voľbe „kto recept uvidí“ sa nedozvie; tablet v kuchyni nemá kam recept skryť. */
  const volbaKomu = $derived(!zoZbierky && zdroj.rodina !== undefined && zdroj.priestory.length > 1)
  let okno = $state<'nakup' | 'jedlo' | 'komu'>()

  async function zmaz() {
    const { id } = recept
    const v = await skus(() => priestorReceptu(recept).recepty.zmaz(id))
    if (!v) return
    vymen('recepty')
    oznamSoSpat(rtxt().detail.zmazany, v, 'zmazane', id)
  }
  async function posli() {
    const text = receptAkoText({ ...recept, suroviny: prepocitany }, rtxt().porcie(porcie), rtxt(), txt().kod)
    const v = await platforma.zdielaj({ nazov: recept.nazov, text })
    if (v !== 'nejde') return
    if ((await platforma.skopiruj(text)) === 'hotovo') oznam(txt().spolocne.skopirovane)
    else oznamChybu()
  }
  async function zmenKomu(komu: string) {
    const kam = zdroj.priestory.find((p) => (p === zdroj.rodina) === (komu !== 'ja'))!
    const { id } = recept
    const nove = await skus(async () => {
      const n = await priestorReceptu(recept).recepty.presun(id, { priestor: kam.info.hodnota().id })
      await prepisRecept(id, n)
      return n
    })
    if (nove) vymen('recepty', nove)
  }

  async function pridaj() {
    if (mojaKopia) return chod('recepty', mojaKopia.id)
    const [r, kam] = [zoZbierky!, zdroj.rodina ?? zdroj.priestory[0]!]
    const n = await skus(() => pridajZoZbierky(r, kam))
    if (!n) return
    vymen('recepty', n.id)
    oznam(ztxt()?.pridane ?? rtxt().zapis.ulozene)
  }

  /** Lístok na ploche má len aplikácia vo Windows. */
  let listky = $state.raw<typeof import('../windows/listky.svelte')>()
  if (__WINDOWS__) void import('../windows/nacitaj').then((m) => m.nacitajListky()).then((m) => (listky = m), () => {})
  const menu = $derived.by((): readonly PolozkaMenu[] => {
    const t = rtxt().detail
    return [
      { text: t.naplanovat, ikona: 'kalendar', akcia: () => (okno = 'jedlo') },
      { text: t.poslat, ikona: 'zdielat', akcia: () => void posli() },
      ...(!zoZbierky && lista.zapnuty('nastenka') ? [{ text: txt().moduly.pripnutNaNastenku, ikona: 'nastenka' as const, akcia: () => void import('../nastenka/nacitaj').then((m) => m.nacitajUkony()).then((m) => m.pripni(recept, 'recept')) }] : []),
      ...(listky ? [listky.polozkaMenu('recept', recept.id)] : []),
      ...(naTlac() ? [{ text: t.vytlacit, ikona: 'tlacit' as const, akcia: () => void platforma.vytlac() }] : []),
      ...(volbaKomu ? [{ text: t.komu, ikona: spolocny ? ('rodina' as const) : ('clovek' as const), akcia: () => (okno = 'komu') }] : []),
      ...(zoZbierky ? [] : [{ text: t.zmazat, ikona: 'kos' as const, nebezpecne: true, akcia: () => void zmaz() }]),
    ]
  })
</script>

<div class="posun">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => spat('recepty')}><Ikona meno="dozadu" /></button>
    <span class="volne"></span>
    <span class="len-telefon"><StavOdosielania /></span>
    {#if !zoZbierky}<button class="tl-ikona" aria-label={rtxt().zapis.upravit} onclick={() => chod('recepty', recept.id, 'upravit')}><Ikona meno="pero" /></button>{/if}
    <Menu popis={txt().spolocne.viac} polozky={menu} />
  </header>

  <div class="uvod">
    {#if zoZbierky}<ObrazokJedla {recept} velky />{:else}<FotkaReceptu {recept} komu={spolocny ? 'vsetci' : 'ja'}><ObrazokJedla {recept} velky /></FotkaReceptu>{/if}
    <div>
      <h1>{recept.nazov}</h1>
      <p class="meta">
        {#if volbaKomu}<span><Ikona meno={spolocny ? 'rodina' : 'clovek'} velkost={18} />{spolocny ? txt().nakupy.vidiRodina : txt().nakupy.lenJa}</span>{/if}
        {#if zoZbierky}<span><Ikona meno="hodiny" velkost={18} />{[dlzka(zoZbierky.udaje.minut), zoZbierky.udaje.praca && `${ztxt()?.praca} ${dlzka(zoZbierky.udaje.praca)}`, zoZbierky.udaje.den_vopred && ztxt()?.denVopred].filter(Boolean).join(', ')}</span>{/if}
        {#if recept.zdroj_nazov}<span>{[recept.zdroj_nazov, recept.licencia].filter(Boolean).join(', ')}</span>{/if}
        {#if recept.zdroj_odkaz}<a href={recept.zdroj_odkaz} target="_blank" rel="noreferrer noopener">{rtxt().detail.zdroj}: {new URL(recept.zdroj_odkaz).host}</a>{/if}
      </p>
      {#if zoZbierky && !zoZbierky.udaje.vyskusane && ztxt()}
        <p class="pozor nevyskusane"><Ikona meno="info" velkost={22} /><span><b>{ztxt()!.nevyskusane}.</b> {ztxt()!.nevyskusaneText}</span></p>
      {/if}
      <div class="akcie">
        {#if recept.kroky.length > 0}<button class="tl hlavne" onclick={() => chod('recepty', recept.id, 'varit')}><Ikona meno="recepty" velkost={22} />{rtxt().detail.varit}</button>{/if}
        {#if zoZbierky && ztxt()}<button class="tl" onclick={() => void pridaj()}><Ikona meno={mojaKopia ? 'recepty' : 'plus'} velkost={22} />{mojaKopia ? ztxt()!.otvorit : ztxt()!.pridat}</button>{/if}
        {#if recept.suroviny.length > 0 && lista.zapnuty('nakupy')}<button class="tl" onclick={() => (okno = 'nakup')}><Ikona meno="nakupy" velkost={22} />{rtxt().detail.doNakupu}</button>{/if}
      </div>
    </div>
  </div>
  <Casovace />

  <div class="dva">
    <section class="suroviny" aria-labelledby="{recept.id}-s">
      <div class="hlava"><h2 id="{recept.id}-s">{rtxt().zapis.suroviny}</h2><Porcie {porcie} zmen={(n) => zmenVarenie(recept.id, { porcie: n })} /></div>
      {#if porcie !== recept.porcie}
        <p class="male tlmene">{rtxt().detail.povodne(rtxt().porcie(recept.porcie))}</p>
        {#if jePecenie(recept.kroky)}<p class="pozor"><Ikona meno="info" velkost={22} />{rtxt().detail.pecenie}</p>{/if}
      {/if}
      {#if recept.suroviny.length > 0}
        <div class="harok"><Suroviny {recept} {porcie} /></div>
        {#if stav?.odskrtnute?.length}
          <p class="male tlmene">{rtxt().detail.lenTu} <button class="odkaz" onclick={() => zmenVarenie(recept.id, { odskrtnute: [] })}>{rtxt().detail.odznova}</button></p>
        {/if}
      {:else}<p class="tlmene">{rtxt().detail.bezSurovin}</p>{/if}
    </section>
    <section aria-labelledby="{recept.id}-p">
      <h2 id="{recept.id}-p">{rtxt().zapis.postup}</h2>
      {#if recept.kroky.length > 0}
        <ol class="harok">
          {#each recept.kroky as k, i (k.id)}<li><span class="cislo cisla" aria-hidden="true">{i + 1}</span><p><Krok text={k.text} {recept} cislo={i} /></p></li>{/each}
        </ol>
      {:else}<p class="tlmene">{rtxt().detail.bezPostupu}</p>{/if}
      {#if zoZbierky && zoZbierky.rady.length > 0}
        <h2 class="rady">{ztxt()?.rady}</h2>
        <ul class="harok">
          {#each zoZbierky.rady as r (r)}{@const i = r.indexOf(':')}<li><b>{r.slice(0, i + 1)}</b>{r.slice(i + 1)}</li>{/each}
        </ul>
      {/if}
    </section>
  </div>
</div>

{#if okno === 'nakup'}
  <OknoNakupu recepty={[{ id: recept.id, suroviny: recept.suroviny, krat: porcie / recept.porcie }]} zavri={() => (okno = undefined)} />
{:else if okno === 'jedlo'}
  <OknoJedla {zdroj} vybrany={recept} zavri={() => (okno = undefined)} />
{:else if okno === 'komu'}
  <OknoKomu nadpis={rtxt().detail.komu} teraz={spolocny ? 'vsetci' : 'ja'} dospeli={false} zavri={() => (okno = undefined)} zmen={(k) => void zmenKomu(k)} />
{/if}
<TlacReceptu {recept} suroviny={prepocitany} {porcie} />

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 6px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-6), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    margin: 0 -10px;
  }
  .volne {
    flex: 1;
  }
  .uvod {
    --strana: clamp(150px, 26vh, 210px);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
  }
  h1 {
    margin-top: 2px;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 4px var(--m-4);
    align-items: center;
    margin-top: 6px;
    color: var(--text-2);
    font-size: var(--p-2);
  }
  .meta:empty {
    display: none;
  }
  .meta span {
    display: inline-flex;
    gap: 5px;
    align-items: center;
  }
  .meta a {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    overflow-wrap: anywhere;
  }
  .akcie {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: var(--m-4) 0;
  }
  .akcie .tl {
    flex: 1 1 auto;
    min-height: 50px;
  }
  .dva {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-5);
    margin-top: var(--m-4);
  }
  .suroviny {
    container: suroviny / inline-size;
  }
  .hlava {
    display: flex;
    flex-wrap: wrap;
    gap: 8px var(--m-3);
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  section > h2 {
    margin-bottom: 10px;
  }
  .harok {
    overflow: hidden;
  }
  .male {
    margin: 0 0 10px;
  }
  .harok + .male {
    margin: 10px 0 0;
  }
  .pozor {
    display: flex;
    gap: 10px;
    margin-bottom: 10px;
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--papier);
    font-size: var(--p-2);
    line-height: 1.45;
  }
  .nevyskusane {
    max-width: 44rem;
    margin: var(--m-3) 0 0;
  }
  .pozor > :global(svg) {
    color: var(--pero);
  }
  .odkaz {
    min-height: 32px;
    padding: 0 4px;
    border: 0;
    background: none;
    color: var(--pero);
    font: inherit;
    font-weight: 590;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  ol li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 14px;
    padding: 14px var(--m-4) 14px var(--vnutro);
  }
  ol li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  .rady {
    margin: var(--m-5) 0 10px;
  }
  ul li {
    padding: 12px var(--m-4);
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  ul li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  .cislo {
    min-width: 1.1em;
    color: var(--pero);
    font-size: 1.55rem;
    font-weight: 680;
    line-height: 1.15;
    text-align: right;
  }
  ol p {
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
  @media (min-width: 900px) {
    .len-telefon {
      display: none;
    }
    .posun {
      padding: 14px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 1040px;
    }
    header {
      margin-left: -6px;
    }
    .akcie .tl {
      flex: none;
    }
  }
  /* Vedľa seba, len keď sa oba stĺpce zmestia aj pri väčšom písme. */
  @media (min-width: 48rem) {
    .uvod {
      --strana: 240px;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--m-5);
      align-items: start;
    }
    .dva {
      grid-template-columns: minmax(18rem, 2fr) minmax(0, 3fr);
    }
  }
</style>
