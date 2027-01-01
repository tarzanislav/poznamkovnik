<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Spoločný obal každej hry: úvod hry s voľbami, hlavička, čas, ukladanie, prestávka, zvuk a výsledok. Hra dostane len
     `stol` (rozhranie.ts) a kreslí si svoj stôl; nová hra je vždy nový komponent. -->
<script lang="ts">
  import type { Clen } from '@poznamkovnik/jadro'
  import { flushSync, onDestroy, tick, untrack } from 'svelte'
  import { jadro } from '../../lib/app.svelte'
  import { otvorVrstvu, spat } from '../../lib/cesta.svelte'
  import { zaznamenajChybu } from '../../lib/chyby'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { zameraj } from '../../lib/zameraj'
  import Ikona from '../../prvky/Ikona.svelte'
  import Menu from '../../prvky/Menu.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import IkonaHry from './IkonaHry.svelte'
  import { konfety, pripojIskry, zhasni } from './iskry'
  import { obrazok, obrazokHry, pripravObrazky, ulozKodHry } from './obrazky'
  import { malyPohyb } from './pohyb'
  import type { Hra, Hrac, KomponentHry, Stol, Vysledok } from './rozhranie'
  import { htxt } from './texty.svelte'
  import Vstup from './Vstup.svelte'
  import VysledokHry from './VysledokHry.svelte'
  import { jeLepsi, klucVysledku, nacitajZaznam, type Rozohrana, ulozZaznam, type ZaznamHry } from './zaznam'
  import { nacitajZvuk, otvorZvuky, pripravZvuky, zahrajSilno, zvuk } from './zvuky.svelte'

  let { hra }: { hra: Hra } = $props()

  const t = $derived({ ...htxt().obal, ...htxt().hry[hra.id]!.slova })
  const nazvy = $derived(htxt().hry[hra.id]!)

  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const rodina = $derived((clenovia.hodnota ?? []).filter((c) => c.odobrany === undefined))

  onDestroy(otvorZvuky())
  let zaznam = $state.raw<ZaznamHry>()
  void Promise.all([untrack(() => nacitajZaznam(hra)), nacitajZvuk()]).then(([z]) => (zaznam = z))
  // Neúspech povie až ťuknutie na Hrať. Hry s obrázkami sa vopred nesťahujú: bez nich by sa otvorili napoly.
  untrack(() => {
    if (!hra.vopred || !navigator.onLine) return
    void hra.nacitaj().then(ulozKodHry, () => {})
    void pripravObrazky(hra.vopred.map(obrazok))
  })

  interface Beh {
    readonly cislo: number
    readonly obtaznost: string
    readonly volby: Readonly<Record<string, string>>
    /** Id členov; prázdne = bez mena. */
    readonly idHracov: readonly string[]
    readonly Komponent: KomponentHry
    readonly stol: Stol<never>
  }
  let beh = $state.raw<Beh>()
  let nacitava = $state(false)
  let zlyhalo = $state(false)

  let vidno = $state(document.visibilityState === 'visible')
  let prestavka = $state(false)
  let pravidla = $state(false)
  let koniec = $state.raw<Vysledok & { readonly hodnota?: number; readonly najlepsi?: number; readonly novy: boolean }>()
  let skoncene = $state(false)
  let sekund = $state(0)
  const bezi = $derived(beh !== undefined && vidno && !prestavka && !pravidla && !skoncene)

  /** O úroveň vyššie vnútri hry (z úlohy na zoznam úloh). */
  let vyssie = $state.raw<() => void>()
  const hlbsie = $derived(beh !== undefined && vyssie !== undefined)
  const oUroven = () => (zhasni(), vyssie?.())
  $effect(() => (hlbsie ? untrack(() => otvorVrstvu(oUroven)) : undefined))

  let stol = $state<HTMLElement>()
  let cakajuce: { readonly stav: unknown } | undefined
  let casovac: ReturnType<typeof setTimeout> | undefined
  let zatvorene = false

  function zapisHned() {
    clearTimeout(casovac)
    casovac = undefined
    if (!beh || !cakajuce) return
    const { obtaznost, volby, idHracov } = beh
    const rozohrana: Rozohrana = { stav: cakajuce.stav, sekund, obtaznost, volby, hraci: idHracov, kedy: Date.now() }
    cakajuce = undefined
    zaznam = { ...zaznam, rozohrana }
    void ulozZaznam(hra, zaznam)
  }

  function menaHracov(ids: readonly string[], ludia: readonly Clen[]): Hrac[] {
    const farby = [4, 6, 2, 0]
    const ja = txt().spolocne.ja
    return ids.map((id, i) => {
      const c = ludia.find((x) => x.id === id)
      // Kto hrá sám a nemá meno, je „Ja“, nie „Hráč 1“.
      const meno = c?.meno || (ids.length === 1 ? ja.charAt(0).toUpperCase() + ja.slice(1) : t.hrac(i + 1))
      return { meno, ...(c?.zviera === undefined ? {} : { zviera: c.zviera }), farba: farby[i % 4]! }
    })
  }

  let cislo = 0
  /** Spustí novú hru, alebo tú, čo je rozohraná. */
  async function hraj(obtaznost: string, volby: Readonly<Record<string, string>>, idHracov: readonly string[], pokracuje?: Rozohrana) {
    pripravZvuky()
    nacitava = true
    zlyhalo = false
    try {
      const Komponent = await hra.nacitaj()
      ulozKodHry()
      // Pohár z výsledku, aby pri výhre nepreblikol a bol tu aj bez internetu.
      void pripravObrazky([obrazokHry('vec-pohar') ?? ''])
      zaznam = pokracuje ? zaznam! : { ...zaznam, obtaznost, volby, hraci: idHracov }
      if (!pokracuje) void ulozZaznam(hra, zaznam)
      cakajuce = undefined
      koniec = undefined
      skoncene = false
      prestavka = false
      sekund = pokracuje?.sekund ?? 0
      const hraci = menaHracov(idHracov, rodina)
      const moje = ++cislo
      beh = {
        cislo: moje, obtaznost, volby, idHracov, Komponent,
        stol: {
          obtaznost, volby, hraci,
          ulozene: pokracuje?.stav as never,
          get bezi() {
            return bezi && moje === cislo
          },
          get sekund() {
            return sekund
          },
          uloz(stav) {
            if (skoncene || moje !== cislo) return
            cakajuce = { stav }
            if (zatvorene) zapisHned()
            else casovac ??= setTimeout(zapisHned, 700)
          },
          vyssie: (f) => void (moje === cislo && (vyssie = f)),
          koniec: (v, odklad = 900) => void (moje === cislo && skonci(v, odklad)),
        },
      }
      await tick()
      if (stol) zameraj(stol)
    } catch (chyba) {
      // Bez internetu sa hra, ktorú tu ešte nikto neotvoril, stiahnuť nedá.
      console.error(chyba)
      zlyhalo = true
    } finally {
      nacitava = false
    }
  }

  function skonci(v: Vysledok, odklad: number) {
    if (skoncene || !beh) return
    skoncene = true
    clearTimeout(casovac)
    cakajuce = undefined
    const { obtaznost, volby, cislo: moje } = beh
    const hodnota = hra.vysledok === 'cas' ? sekund : v.hodnota
    const kluc = klucVysledku(hra, obtaznost, volby)
    const doteraz = zaznam?.najlepsie?.[kluc]
    const pocita = hra.vysledok !== undefined && !v.pomoci && hodnota !== undefined && (v.vyhra || hra.vysledok === 'body') && (hra.vysledok !== 'body' || hodnota > 0)
    const novy = pocita && jeLepsi(hra.vysledok, hodnota, doteraz)
    const { rozohrana: _, ...ostatne } = zaznam ?? {}
    zaznam = novy ? { ...ostatne, najlepsie: { ...ostatne.najlepsie, [kluc]: hodnota } } : ostatne
    void ulozZaznam(hra, zaznam)
    setTimeout(() => {
      if (moje !== cislo || zatvorene) return
      koniec = { ...v, ...(hodnota === undefined ? {} : { hodnota }), ...(doteraz === undefined ? {} : { najlepsi: doteraz }), novy }
      if (v.vyhra || novy) {
        zahrajSilno('vyhra', [30, 60, 30, 60, 60])
        konfety()
      } else zahrajSilno('prehra', 60)
    }, malyPohyb() ? 300 : odklad)
  }

  /** Späť na voľby; rozohraná hra tam čaká pod tlačidlom Pokračovať. */
  function naVstup() {
    prestavka = true
    flushSync()
    zapisHned()
    cislo++
    beh = undefined
    vyssie = undefined
    koniec = undefined
  }

  /** Rozohraná hra, ktorú sa nedá otvoriť. */
  function zahod() {
    skoncene = true
    cakajuce = undefined
    const { rozohrana: _, ...ostatne } = zaznam ?? {}
    zaznam = ostatne
    void ulozZaznam(hra, zaznam)
    naVstup()
  }

  $effect(() => {
    if (!bezi) return
    const c = setInterval(() => sekund++, 1000)
    return () => clearInterval(c)
  })

  function viditelnost() {
    vidno = document.visibilityState === 'visible'
    if (vidno) return
    if (hra.nazivo && beh && !skoncene) prestavka = true
    // Telefón môže stránku hneď uspať, preto sa zapisuje bez čakania.
    flushSync()
    zapisHned()
  }

  $effect(() => () => {
    zatvorene = true
    zapisHned()
  })

  /** Kto v hre v skutočnom čase siahne do hlavičky, nechce medzitým naraziť. */
  const pozastav = () => {
    if (hra.nazivo && beh && !skoncene) prestavka = true
  }
  let pokracovat = $state<HTMLButtonElement>()
  $effect(() => pokracovat?.focus({ preventScroll: true }))
</script>

<svelte:document onvisibilitychange={viditelnost} />

<div class="obal" style:--o={hra.odtien}>
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => (hlbsie ? oUroven() : spat('hry'))}><Ikona meno="dozadu" /></button>
    <div class="nazov">
      <h1>{nazvy.nazov}</h1>
      {#if beh && nazvy.obtaznosti?.[beh.obtaznost] && !(beh.idHracov.length > 1 && hra.lenSam?.includes('obtaznost'))}<span class="male tlmene">{nazvy.obtaznosti[beh.obtaznost]}</span>{/if}
    </div>
    {#if hra.nazivo && beh && !skoncene}
      <button class="tl-ikona" aria-label={prestavka ? t.pokracovat : t.prestavka} onclick={() => (prestavka = !prestavka)}><IkonaHry meno={prestavka ? 'hrat' : 'prestavka'} /></button>
    {/if}
    <button class="tl-ikona" aria-label={t.zvuk} aria-pressed={zvuk.zapnuty} onclick={zvuk.prepni}><IkonaHry meno={zvuk.zapnuty ? 'zvuk' : 'ticho'} /></button>
    {#if beh}
      <span onpointerdowncapture={pozastav}>
        <Menu
          popis={txt().spolocne.viac}
          polozky={[
            { text: t.novaHra, ikona: 'otocit', akcia: naVstup },
            { text: t.pravidla, ikona: 'info', akcia: () => (pravidla = true) },
          ]}
        />
      </span>
    {/if}
  </header>

  {#if !beh}
    {#if zaznam}
      <Vstup {hra} {zaznam} {rodina} {nacitava} {zlyhalo} {hraj} pokracuj={(r) => hraj(r.obtaznost, r.volby, r.hraci, r)} />
    {/if}
  {:else}
    {@const { Komponent } = beh}
    <div class="stol" bind:this={stol} tabindex="-1" role="group" aria-label={nazvy.nazov} inert={(prestavka && hra.nazivo) || koniec !== undefined}>
      {#key beh.cislo}
        <!-- Stav z inej verzie, ktorému hra nerozumie, sa zahodí a začne sa odznova. -->
        <svelte:boundary
          onerror={(chyba) => {
            console.error(chyba)
            zaznamenajChybu(chyba)
          }}
        >
          <Komponent stol={beh.stol} />
          {#snippet failed()}<div class="pad harok"><p>{t.spadla}</p><button class="tl hlavne" onclick={zahod}>{t.novaHra}</button></div>{/snippet}
        </svelte:boundary>
      {/key}
    </div>
    {#if prestavka && hra.nazivo && !koniec}
      <div class="zaclona">
        <div class="harok karta">
          <h2>{t.prestavka}</h2>
          <button class="tl hlavne siroke" bind:this={pokracovat} onclick={() => (prestavka = false)}><IkonaHry meno="hrat" />{t.pokracovat}</button>
          <button class="tl siroke" onclick={naVstup}>{t.novaHra}</button>
        </div>
      </div>
    {/if}
    {#if koniec}
      {@const { obtaznost, volby, idHracov } = beh}
      <VysledokHry {hra} vysledok={koniec} znova={() => void hraj(obtaznost, volby, idHracov)} ine={naVstup} />
    {/if}
  {/if}
  <canvas class="iskry" {@attach pripojIskry} aria-hidden="true"></canvas>
</div>

{#if pravidla}
  <Okno nadpis={t.pravidla} zavri={() => (pravidla = false)}>
    <ol class="pravidla">{#each nazvy.pravidla as p (p)}<li>{p}</li>{/each}</ol>
  </Okno>
{/if}

<style>
  .obal {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    padding: calc(var(--hore) + 8px) calc(8px + var(--vpravo)) calc(var(--dole) + 8px) calc(8px + var(--vlavo));
  }
  header {
    position: relative;
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 2px;
    min-height: 52px;
    padding: 4px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .nazov {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 10px;
    min-width: 0;
    padding-left: 2px;
  }
  h1 {
    font-size: min(var(--p-4), 6.4vw);
    line-height: 1.15;
  }
  .nazov .male {
    font-size: min(var(--p-2), 4.6vw);
    line-height: 1.15;
  }
  .stol {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    margin-top: 8px;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .iskry {
    position: absolute;
    inset: 0;
    z-index: 8;
    width: 100%;
    height: 100%;
    filter: var(--cf);
    pointer-events: none;
  }
  .zaclona {
    position: absolute;
    inset: 0;
    z-index: 3;
    display: grid;
    place-items: center;
    padding: var(--m-4);
    background: var(--zaclona);
    border-radius: 18px;
    animation: ukaz var(--pohyb) var(--krivka);
  }
  .karta {
    display: grid;
    gap: var(--m-3);
    width: min(100%, 300px);
    padding: var(--m-5);
    border-radius: var(--r-okno);
    box-shadow: var(--hrana), var(--tien-3);
    text-align: center;
  }
  .pad {
    display: grid;
    gap: var(--m-4);
    justify-items: center;
    margin: auto;
    padding: var(--m-5);
    text-align: center;
  }
  .pravidla {
    display: grid;
    gap: var(--m-3);
    padding-left: 1.4em;
    list-style: decimal;
  }
  @keyframes ukaz {
    from {
      opacity: 0;
    }
  }
  @media (min-width: 900px) {
    .obal {
      padding: 14px 20px 16px 8px;
    }
  }
</style>
