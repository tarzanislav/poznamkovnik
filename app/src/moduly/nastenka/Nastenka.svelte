<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nástenka (0025): moja a spoločná, na nich odkazy, kódy, oznamy a pripnuté veci. „Ukázať na tabuli“ ju premietne žiakom. -->
<script lang="ts">
  import { HLAVNA_NASTENKA, type Karticka, type Nastenka, poradieMedzi } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jadro, skus } from '../../lib/app.svelte'
  import { chod, vymen } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamChybu, oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Menu, { type PolozkaMenu } from '../../prvky/Menu.svelte'
  import Otazka from '../../prvky/Otazka.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { sledujDnes } from '../recepty/dnes.svelte'
  import { planNaposledy } from '../recepty/tyzden'
  import KartickaNastenky from './Karticka.svelte'
  import { jePlatna, kohoPochvalit, MODUL_VECI, zoradKarticky } from './logika'
  import { nacitajOknaVyziev } from './nacitaj'
  import OknoKarticky from './OknoKarticky.svelte'
  import OknoNastenky from './OknoNastenky.svelte'
  import OknoPochvaly from './OknoPochvaly.svelte'
  import OknoVeci from './OknoVeci.svelte'
  import Tabula from './Tabula.svelte'
  import { natxt } from './texty.svelte'
  import { videna as pred } from './videna'
  import { sledujNastenky } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import { nacitajPocuvanie } from '../../kostra/nacitaj'
  import AkoPridat from '../../kostra/pridat/AkoPridat.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  /** Pri ďalšom príchode sa otvorí tá, na ktorej človek bol naposledy. */
  const KLUC = 'm16.nastenka'
  const zdroj = sledujNastenky()
  let naposledy = $state<string>()
  void jadro().nastavenia.zariadenie<string>(KLUC, '').pripravene().then((k) => (naposledy = k), () => (naposledy = ''))
  const chcena = $derived(casti[0] ?? naposledy)
  const videna = $derived(zdroj.nastenky.find((v) => v.kluc === chcena) ?? (chcena === undefined ? undefined : (zdroj.nastenky.find((v) => v.spolocna) ?? zdroj.nastenky[0])))
  $effect(() => {
    const kluc = casti[0]
    if (kluc && videna?.kluc === kluc && untrack(() => naposledy) !== kluc) {
      naposledy = kluc
      void jadro().nastavenia.nastavZariadenie(KLUC, kluc).catch(() => {})
    }
  })

  // Vložené (Ctrl + V) aj pretiahnuté ide rovno na nástenku, ktorú má človek pred sebou.
  $effect(() => {
    pred.teraz = videna
    return () => (pred.teraz = undefined)
  })
  void nacitajPocuvanie().then((pocuvaj) => pocuvaj(), () => {})

  /** Na tabuľu ide len tá nástenka, ktorá je v adrese. Keď ju medzitým niekto zmazal, premietanie sa skončí; náhradná by mohla byť rodinná. */
  const naTabuli = $derived(casti[1] === 'tabula' && zdroj.nacitane && videna?.kluc === casti[0])
  $effect(() => {
    if (casti[1] === 'tabula' && zdroj.nacitane && videna && !naTabuli) vymen('nastenka')
  })

  const obe = $derived(zdroj.nastenky.some((v) => v.spolocna) && zdroj.nastenky.some((v) => !v.spolocna))
  const vedla = $derived(zdroj.nastenky.filter((v) => v.spolocna === videna?.spolocna))
  const vsetky = $derived(videna ? zoradKarticky(zdroj.karticky(videna)) : [])
  const cas = sledujDnes()
  const dnes = $derived(cas.dnes)
  const platne = $derived(vsetky.filter((k) => jePlatna(k, dnes)))
  const skoncene = $derived(vsetky.filter((k) => !jePlatna(k, dnes)))
  const nadpis = $derived(!videna ? '' : videna.nastenka.id === HLAVNA_NASTENKA && !videna.nastenka.nazov ? natxt().nastenka : videna.nazov)

  let pridava = $state(false)
  let zVeci = $state(false)
  let chvali = $state(false)
  /** Otvorená výzva; `undefined` Id je výber novej. `kto` je na tablete ten, kto si na seba ťukol. */
  let vyzva = $state<{ readonly id?: string; readonly kto?: string | undefined; readonly miesto?: string | undefined; readonly uprava?: boolean }>()
  let oknaVyziev = $state.raw<Awaited<ReturnType<typeof nacitajOknaVyziev>>>()
  const otvorena = $derived(vyzva?.id === undefined ? undefined : vsetky.find((k) => k.id === vyzva!.id))
  async function otvorVyzvu(co: NonNullable<typeof vyzva>) {
    oknaVyziev ??= await nacitajOknaVyziev().catch(() => undefined)
    if (oknaVyziev) vyzva = co
    else oznamChybu(natxt().vyzvaNejde)
  }
  // Z Prehľadu sa otvorí rovno výzva; adresa sa vráti na nástenku, aby Späť neotváralo okno znova.
  $effect(() => {
    if (casti[1] !== 'vyzva' || !casti[2] || !zdroj.nacitane) return
    const id = casti[2]
    untrack(() => (vymen('nastenka', casti[0]!), void otvorVyzvu({ id })))
  })
  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const ludia = $derived(kohoPochvalit(clenovia.hodnota ?? []))
  let upravuje = $state<Karticka>()
  let nazyva = $state<{ stara?: Nastenka }>()
  let pyta = $state(false)

  const otvorNastenku = (kluc: string) => vymen('nastenka', kluc)
  function naTabulu(k?: Karticka) {
    if (!videna) return
    chod('nastenka', videna.kluc, 'tabula', ...(k ? [k.id] : []))
  }
  /** Na spoločnej sú rodinné veci; tie sa triede nesmú ukázať omylom. */
  const premietni = () => (videna?.spolocna ? (pyta = true) : naTabulu())
  function otvorVec(k: Karticka) {
    if (k.vec_druh === 'jedalnicek') planNaposledy.ktory = videna?.spolocna || k.vec_kde === 'rodina' ? 'rodina' : 'ja'
    chod(MODUL_VECI[k.vec_druh!], k.vec_id!)
  }
  async function ulozNazov(nazov: string, stara: Nastenka | undefined) {
    const v = videna
    if (!v) return
    const { nastenky } = v.priestor.nastenky
    if (stara) return void (await skus(() => nastenky.uprav(stara.id, { nazov })))
    const n = await skus(() => nastenky.pridaj({ nazov, poradie: poradieMedzi(vedla.at(-1)?.nastenka.poradie || undefined) }))
    if (n) otvorNastenku(n.id)
  }
  async function zmazNastenku() {
    const v = videna!
    const spat = await skus(() => v.priestor.nastenky.nastenky.zmaz(v.nastenka.id))
    if (!spat) return
    otvorNastenku(v.spolocna ? 'spolocna' : 'moja')
    oznamSoSpat(natxt().zmazana, spat, 'zmazane')
  }
  async function odoberSkoncene() {
    const v = videna!
    const ids = skoncene.map((k) => k.id)
    await skus(async () => {
      for (const id of ids) await v.priestor.nastenky.karticky.zmaz(id)
    })
  }
  const menu = $derived.by((): readonly PolozkaMenu[] => {
    if (!videna) return []
    const v = videna
    return [
      ...(platne.length > 0 ? [{ text: natxt().tabula, ikona: 'premietat' as const, akcia: premietni }] : []),
      { text: natxt().novaNastenka, ikona: 'plus', akcia: () => (nazyva = {}) },
      { text: natxt().premenovat, ikona: 'pero', akcia: () => (nazyva = { stara: v.nastenka }) },
      ...(listky ? [listky.polozkaMenu('nastenka', v.kluc)] : []),
      ...(v.nastenka.id === HLAVNA_NASTENKA ? [] : [{ text: natxt().zmazatNastenku, ikona: 'kos' as const, nebezpecne: true, akcia: () => void zmazNastenku() }]),
    ]
  })
  /** Lístok na ploche má len aplikácia vo Windows. */
  let listky = $state.raw<typeof import('../windows/listky.svelte')>()
  if (__WINDOWS__) void import('../windows/nacitaj').then((m) => m.nacitajListky()).then((m) => (listky = m), () => {})
</script>

{#if videna && naTabuli}
  <Tabula {videna} {nadpis} karticky={platne} {dnes} jedna={casti[2]} />
{:else if casti[1] !== 'tabula'}
  <div class="posun">
    <header>
      <ZnakCasti cast="nastenka" hlava /><h1>{nadpis || natxt().nastenka}</h1>
      <span class="len-telefon"><StavOdosielania /></span>
      {#if menu.length > 0}<Menu popis={txt().spolocne.viac} polozky={menu} />{/if}
    </header>
    {#if videna && zdroj.nacitane}
      {#if obe}
        <div class="casti"><Segment popis={natxt().ktora} hodnota={videna.spolocna ? 'spolocna' : 'moja'} zmena={otvorNastenku} moznosti={[{ id: 'moja', text: natxt().moja, ikona: 'clovek' }, { id: 'spolocna', text: natxt().spolocna, ikona: 'rodina' }]} /></div>
      {/if}
      {#if vedla.length > 1}
        <div class="stitky">{#each vedla as v (v.kluc)}<button aria-pressed={v.kluc === videna.kluc} onclick={() => otvorNastenku(v.kluc)}>{v.nazov}</button>{/each}</div>
      {/if}
      <div class="hore">
        <button class="tl hlavne" onclick={() => (pridava = true)}><Ikona meno="plus" velkost={22} />{natxt().pridat}</button>
        {#if platne.length > 0}<button class="tl len-siroke" onclick={premietni}><Ikona meno="premietat" velkost={22} />{natxt().tabula}</button>{/if}
      </div>
      {#if platne.length === 0}
        <Prazdne obraz="napady" nadpis={natxt().prazdnyNadpis} text={videna.spolocna ? `${natxt().prazdnyText} ${natxt().prazdnaSpolocna}` : natxt().prazdnyText} />
        <AkoPridat />
      {/if}
      <ul class="karticky">
        {#each platne as k (k.id)}<KartickaNastenky karticka={k} priestor={videna.priestor} {dnes} ukaz={() => naTabulu(k)} otvorVec={() => otvorVec(k)} otvorVyzvu={(kto, miesto) => void otvorVyzvu({ id: k.id, kto, miesto })} uprav={() => (k.druh === 'vyzva' ? void otvorVyzvu({ id: k.id }) : (upravuje = k))} />{/each}
      </ul>
      {#if skoncene.length > 0}
        <details>
          <summary>{natxt().skoncene(skoncene.length)}</summary>
          <ul class="karticky">
            {#each skoncene as k (k.id)}<KartickaNastenky karticka={k} priestor={videna.priestor} {dnes} ukaz={() => (upravuje = k)} otvorVec={() => otvorVec(k)} otvorVyzvu={(kto, miesto) => void otvorVyzvu({ id: k.id, kto, miesto })} uprav={() => (k.druh === 'vyzva' ? void otvorVyzvu({ id: k.id }) : (upravuje = k))} />{/each}
          </ul>
          <button class="tl" onclick={() => void odoberSkoncene()}><Ikona meno="kos" velkost={20} />{natxt().odobratSkoncene}</button>
        </details>
      {/if}
    {/if}
  </div>
{/if}

{#if videna && vyzva && oknaVyziev && (vyzva.id === undefined || vyzva.uprava)}
  <oknaVyziev.OknoVyberu priestor={videna.priestor} nastenka={videna.nastenka.id} spolocna={videna.spolocna} karticka={otvorena} zavri={() => (vyzva = undefined)} />
{:else if videna && vyzva && otvorena && oknaVyziev}
  <oknaVyziev.OknoVyzvy karticka={otvorena} priestor={videna.priestor} kto={vyzva.kto} miesto={vyzva.miesto} dalsia={() => (vyzva = {})} uprav={() => (vyzva = { ...vyzva, uprava: true })} zavri={() => (vyzva = undefined)} />
{:else if videna && (chvali || upravuje?.druh === 'pochvala')}
  <OknoPochvaly priestor={videna.priestor} nastenka={videna.nastenka.id} ludia={videna.spolocna ? ludia : []} karticka={upravuje} zavri={() => ((chvali = false), (upravuje = undefined))} />
{:else if videna && (pridava || upravuje)}
  <OknoKarticky priestor={videna.priestor} nastenka={videna.nastenka.id} karticka={upravuje} najvyssie={vsetky[0]?.poradie} zVyzvy={() => ((pridava = false), void otvorVyzvu({}))} zVeci={() => ((pridava = false), (zVeci = true))} zPochvaly={videna.spolocna && ludia.length > 0 ? () => ((pridava = false), (chvali = true)) : undefined} otvorVec={() => upravuje && otvorVec(upravuje)} zavri={() => ((pridava = false), (upravuje = undefined))} />
{:else if videna && zVeci}
  <OknoVeci priestor={videna.priestor} nastenka={videna.nastenka.id} karticky={vsetky} zavri={() => (zVeci = false)} />
{:else if nazyva}
  {@const stara = nazyva.stara}
  <OknoNastenky nastenka={stara} uloz={(n) => void ulozNazov(n, stara)} zavri={() => (nazyva = undefined)} />
{:else if pyta}
  <Otazka nadpis={natxt().rodinnaNadpis} text={natxt().rodinnaText} tlacidlo={natxt().ukazat} nebezpecna={false} ano={() => naTabulu()} zavri={() => (pyta = false)} />
{/if}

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
    overflow-wrap: anywhere;
  }
  @media (min-width: 900px) {
    .casti {
      max-width: 26rem;
    }
  }
  .stitky {
    display: flex;
    gap: 8px;
    margin: var(--m-3) calc(-1 * var(--kraj) - var(--vpravo)) -8px calc(-1 * var(--kraj) - var(--vlavo));
    padding: 4px calc(var(--kraj) + var(--vpravo)) 12px calc(var(--kraj) + var(--vlavo));
    overflow-x: auto;
    scrollbar-width: none;
  }
  .stitky button {
    flex: none;
    min-height: var(--dotyk);
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: var(--papier);
    font-weight: 550;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .stitky [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .hore {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: var(--m-3) 0 var(--m-4);
  }
  .hore .tl {
    flex: 1 1 auto;
  }
  /* Na telefóne sa premieta zriedka, tam je v ponuke. */
  @media (max-width: 699px) {
    .hore .len-siroke {
      display: none;
    }
  }
  @media (min-width: 700px) {
    .hore .tl {
      flex: 0 0 auto;
    }
  }
  .karticky {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.6rem), 1fr));
    grid-auto-flow: dense;
    gap: 18px 12px;
    margin: 0;
    padding: 6px 0 0;
    list-style: none;
  }
  @media (min-width: 700px) {
    .karticky {
      grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
    }
  }
  details {
    margin-top: var(--m-5);
  }
  summary {
    min-height: var(--dotyk);
    color: var(--text-2);
    cursor: pointer;
  }
  details .tl {
    margin-top: var(--m-4);
  }
</style>
