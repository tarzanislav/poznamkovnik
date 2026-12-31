<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recepty ako kartičky po častiach: najprv vlastné, pod nimi hotová zbierka. Z každej časti vidno prvých pár a zvyšok otvorí
     „Ukázať všetky“, presne ako jej tlačidlo hore. Kde zbierka nie je (iné jazyky), vidí nový človek krátky príklad, ako
     recept zapísať. -->
<script lang="ts">
  import type { Recept } from '@poznamkovnik/jadro'
  import { tick, untrack } from 'svelte'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { chod, spat, vymen } from '../../lib/cesta.svelte'
  import { postupne } from '../../lib/postupne.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import { dlzka } from './cas'
  import Casovace from './Casovace.svelte'
  import Casti from './Casti.svelte'
  import CastZoznamu from './CastZoznamu.svelte'
  import Karta from './Karta.svelte'
  import { type Cast, CASTI, castVlastneho, jeCast, rozdelNaCasti } from './kategorie'
  import { najdeRecept } from './krok'
  import { rtxt } from './texty.svelte'
  import { castZbierky, jeStitok, maStitok, type ReceptZbierky, type Stitok, STITKY } from './zbierka'
  import { filter, miesta, ztxt } from './zbierka.svelte'
  import type { ZdrojReceptov } from './zdroje.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  type Vyber = Cast | Stitok | 'moje'
  interface Blok {
    readonly id: 'moje' | 'zbierka'
    /** Nadpis nad časťami; nerozdelený zoznam má svoj vlastný. */
    readonly nadpis: string | undefined
    readonly casti: readonly { readonly id: string; readonly cast: Cast | undefined; readonly nadpis: string | undefined; readonly spolu: number; readonly recepty: readonly (Recept | ReceptZbierky)[] }[]
  }

  let {
    zdroj,
    zbierka,
    vybrane,
  }: {
    zdroj: ZdrojReceptov
    /** Chýba, kým sa nenačítala a v jazykoch, ktoré ju nemajú. */
    zbierka: readonly ReceptZbierky[] | undefined
    /** Z adresy, takže to nemusí byť nič známe. */
    vybrane: string | undefined
  } = $props()

  /** Pri pár receptoch by hľadanie aj časti len zavadzali. */
  const HLADANIE_OD = 6
  const DELIT_OD = 8
  /** Z každej časti aspoň toľkoto, na širokej obrazovke dva celé rady. */
  const PRVYCH = 4
  const HLADANIE = 'hladanie'

  const t = $derived(ztxt())
  const k = $derived(rtxt().kategorie)
  const hlada = $derived(filter.hladane.trim() !== '')
  const zAdresy = $derived<Vyber | undefined>(jeCast(vybrane) || (t && (vybrane === 'moje' || jeStitok(vybrane))) ? (vybrane as Vyber) : undefined)
  /** Hľadá sa vo všetkých častiach; keď človek hľadanie zmaže, je naspäť v tej, v ktorej bol. */
  const vyber = $derived(hlada && jeCast(zAdresy) ? undefined : zAdresy)
  const prehlad = $derived(vyber === undefined && !hlada)
  const delitMoje = $derived(zdroj.vsetky.length >= DELIT_OD)

  const zorad = <T extends Pick<Recept, 'nazov' | 'suroviny'>>(recepty: readonly T[]) => recepty.filter((r) => najdeRecept(r, filter.hladane)).sort((a, b) => a.nazov.localeCompare(b.nazov, vzhlad.teraz.jazyk))
  const sedi = (cast: Cast, stitky: Pick<ReceptZbierky, 'udaje'> | undefined) => vyber === undefined || vyber === cast || (jeStitok(vyber) && !!stitky && maStitok(stitky, vyber))
  /** Ako dlho sa varí a či je na sviatky, vie len zbierka; vlastná kópia to má po svojej predlohe. */
  const predloha = (r: Recept) => (r.kopia_z ? zbierka?.find((x) => x.id === r.kopia_z) : undefined)
  const moje = $derived(zorad(zdroj.vsetky.filter((r) => vyber === 'moje' || sedi(castVlastneho(r), predloha(r)))))
  /** Čo už má človek medzi svojimi, druhý raz v zbierke neukazuje. */
  const zoZbierky = $derived.by(() => {
    if (!zbierka || vyber === 'moje') return []
    const mam = new Set(zdroj.vsetky.map((r) => r.kopia_z))
    return zorad(zbierka.filter((r) => !mam.has(r.id) && sedi(castZbierky(r.udaje), r)))
  })

  const kluc = $derived(hlada ? HLADANIE : (vyber ?? ''))
  const riadky = postupne(24, untrack(() => miesta.get(kluc)?.kolko))
  let sirka = $state(0)
  const prvych = $derived.by(() => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    return Math.max(PRVYCH, 2 * Math.floor((sirka + 10) / (17 * rem + 10)))
  })
  const bloky = $derived.by((): readonly Blok[] => {
    // V prehľade je kariet málo a nadpisy majú byť všetky hneď; dlhý zoznam sa kreslí postupne.
    let ostava = prehlad ? Infinity : riadky.kolko
    const vykresli = <T,>(recepty: readonly T[]): readonly T[] => {
      // Pre jeden skrytý recept sa tlačidlo neoplatí.
      const v = recepty.slice(0, prehlad && recepty.length > prvych + 1 ? prvych : ostava)
      ostava -= v.length
      return v
    }
    const poCastiach = <T extends Recept | ReceptZbierky>(id: Blok['id'], nadpis: string | undefined, recepty: readonly T[], castReceptu: (r: T) => Cast): Blok => ({
      id,
      nadpis,
      casti: rozdelNaCasti(recepty, castReceptu).map((c) => ({ id: `${id}-${c.cast}`, cast: c.cast, nadpis: k.casti[c.cast], spolu: c.recepty.length, recepty: vykresli(c.recepty) })),
    })
    const v: Blok[] = []
    if (moje.length > 0) v.push(delitMoje ? poCastiach('moje', t?.mojeRecepty, moje, castVlastneho) : { id: 'moje', nadpis: undefined, casti: [{ id: 'moje', cast: undefined, nadpis: t?.mojeRecepty, spolu: moje.length, recepty: moje.slice(0, ostava) }] })
    if (t && zoZbierky.length > 0) v.push(poCastiach('zbierka', t.nadpis, zoZbierky, (r) => castZbierky(r.udaje)))
    return v.map((b) => ({ ...b, casti: b.casti.filter((c) => c.recepty.length > 0) })).filter((b) => b.casti.length > 0)
  })
  const celkom = $derived(moje.length + zoZbierky.length)
  const idRodiny = $derived(zdroj.rodina?.info.hodnota().id)

  const tlacidla = $derived.by((): readonly { readonly id: Vyber | undefined; readonly text: string }[] => {
    const mam = new Set(delitMoje || t ? zdroj.vsetky.map(castVlastneho) : [])
    return [
      { id: undefined, text: k.vsetko },
      ...(t && (zdroj.vsetky.length > 0 || vyber === 'moje') ? [{ id: 'moje' as const, text: t.moje }] : []),
      ...CASTI.filter((c) => (t && c !== 'ine') || mam.has(c) || vyber === c).map((id) => ({ id, text: k.casti[id] })),
      ...(t ? STITKY.map((id) => ({ id, text: t.stitky[id] })) : []),
    ]
  })

  let okno = $state<HTMLElement>()
  let rad = $state<HTMLElement>()
  /** Z „Ukázať všetky“ ide človek rovno k časti: hore ostane rad tlačidiel, aby videl, čo má vybrané, a ako ísť inam. */
  let kCasti = false
  let zaostri: string | undefined

  function vyberCast(id: Vyber | undefined) {
    if (jeCast(id)) filter.hladane = ''
    if (id === zAdresy) return
    // Späť na všetko je krok späť, aby tlačidlo Späť v telefóne neprechádzalo cez všetky prezreté časti.
    if (id === undefined) return spat('recepty')
    miesta.delete(id)
    riadky.odZaciatku()
    if (zAdresy === undefined) chod('recepty', 'cast', id)
    else vymen('recepty', 'cast', id)
  }
  function ukazVsetky(cast: Cast, nadpis: string) {
    kCasti = true
    zaostri = nadpis
    vyberCast(cast)
  }
  function naVsetko() {
    if (jeCast(vyber)) zaostri = `${zoZbierky.length > 0 ? 'zbierka' : 'moje'}-${vyber}`
    vyberCast(undefined)
  }

  const hotovo = $derived(zdroj.nacitane && (!t || zbierka !== undefined))
  let prvyRaz = true
  // Každý zoznam si pamätá svoje miesto: po návrate z receptu aj z vybranej časti je človek tam, kde bol.
  $effect(() => {
    const miesto = miesta.get(kluc)
    if (!hotovo) return
    const [naRad, nadpis, zmena] = [kCasti, zaostri, !prvyRaz]
    kCasti = prvyRaz = false
    zaostri = undefined
    void tick().then(() => {
      if (!okno) return
      if (naRad && rad) okno.scrollTop += rad.getBoundingClientRect().top - okno.getBoundingClientRect().top - 8
      else if (miesto || zmena) okno.scrollTop = miesto?.posun ?? 0
      if (nadpis) document.getElementById(nadpis)?.focus({ preventScroll: true })
      const vybrate = rad?.querySelector<HTMLElement>('[aria-pressed=true]')
      if (rad && vybrate) rad.scrollLeft = vybrate.offsetLeft - rad.offsetLeft - (rad.clientWidth - vybrate.offsetWidth) / 2
    })
  })
</script>

<div class="posun" bind:this={okno} onscroll={() => okno && miesta.set(kluc, { posun: okno.scrollTop, kolko: riadky.kolko })}>
  <header>
    <ZnakCasti cast="recepty" hlava /><h1>{rtxt().recepty}</h1>
    <span class="len-telefon"><StavOdosielania /></span>
  </header>
  <Casti teraz="recepty" />
  <Casovace />
  {#if zdroj.nacitane}
    <div class="hore">
      {#if t || zdroj.vsetky.length >= HLADANIE_OD || filter.hladane}
        <input
          class="pole"
          type="search"
          bind:value={filter.hladane}
          oninput={() => {
            miesta.delete(HLADANIE)
            riadky.odZaciatku()
          }}
          placeholder={rtxt().zoznam.hladat}
          aria-label={rtxt().zoznam.hladat}
          autocomplete="off"
        />
      {/if}
      <button class="tl hlavne" onclick={() => chod('recepty', 'novy')}><Ikona meno="plus" velkost={22} />{rtxt().zoznam.novy}</button>
    </div>
    {#if t || delitMoje || vyber}
      <div class="stitky" role="group" aria-label={k.nadpis} bind:this={rad}>
        {#each tlacidla as m (m.id)}<button aria-pressed={vyber === m.id} onclick={() => vyberCast(m.id)}>{m.text}</button>{/each}
      </div>
    {/if}
    <div class="zoznam" bind:clientWidth={sirka}>
      {#each bloky as b (b.id)}
        {#if b.nadpis}<h2 class="nadpis-casti">{b.nadpis}</h2>{/if}
        {#each b.casti as c (c.id)}
          <CastZoznamu
            id={c.id}
            uroven={b.nadpis ? 3 : 2}
            nadpis={c.nadpis}
            cast={c.cast}
            spolu={c.spolu}
            recepty={c.recepty}
            zoZbierky={b.id === 'zbierka'}
            vsetky={prehlad && c.cast && c.recepty.length < c.spolu ? { text: k.ukazat(c.spolu), otvor: () => ukazVsetky(c.cast!, c.id) } : undefined}
          >
            {#snippet karta(r)}
              <Karta recept={r}>
                {#if 'udaje' in r}
                  {[dlzka(r.udaje.minut), r.udaje.den_vopred && t?.denVopred, rtxt().porcie(r.porcie)].filter(Boolean).join(' · ')}
                {:else}
                  {#if idRodiny && r.priestor !== idRodiny}<span class="len-ja"><Ikona meno="clovek" velkost={17} />{txt().nakupy.lenJa}</span>{/if}
                  {[rtxt().porcie(r.porcie), rtxt().surovin(r.suroviny.length)].join(' · ')}
                {/if}
              </Karta>
            {/snippet}
          </CastZoznamu>
        {/each}
      {/each}
    </div>
    {#if !prehlad && celkom > riadky.kolko}<div class="este" use:riadky.koniec></div>
    {:else if vyber && !hlada && celkom > 0}<button class="tl spat-na-vsetko" onclick={naVsetko}>{k.vsetkyRecepty}</button>{/if}
    {#if celkom === 0 && (!t || zbierka)}
      {#if t || vyber || filter.hladane}
        <p class="nic" aria-live="polite">{rtxt().zoznam.nic}</p>
      {:else}
        {@const p = rtxt().zoznam.priklad}
        <Prazdne obraz="recepty" nadpis={rtxt().zoznam.prazdnyNadpis} text={rtxt().zoznam.prazdnyText} />
        <figure class="harok">
          <figcaption class="male">{rtxt().zoznam.napriklad}</figcaption>
          <h2>{p.nazov}</h2>
          <pre>{p.suroviny}</pre>
          <pre>{p.postup}</pre>
        </figure>
      {/if}
    {/if}
  {/if}
</div>

<style>
  .zoznam {
    container: zoznam-receptov / inline-size;
  }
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
  }
  .hore {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: var(--m-3) 0;
  }
  .hore .pole {
    flex: 1 1 min(100%, 14rem);
    min-width: 0;
    width: auto;
  }
  .hore .tl {
    flex: 1 1 auto;
  }
  .stitky {
    display: flex;
    gap: 8px;
    margin: var(--m-3) calc(-1 * var(--kraj) - var(--vpravo)) 4px calc(-1 * var(--kraj) - var(--vlavo));
    padding: 4px calc(var(--kraj) + var(--vpravo)) 12px calc(var(--kraj) + var(--vlavo));
    overflow-x: auto;
    scrollbar-width: none;
  }
  /* Na telefóne sú v jednom riadku, ktorý sa posúva; recepty tak nezačínajú až v polovici obrazovky. */
  .stitky button {
    flex: none;
    min-height: var(--dotyk);
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: var(--papier);
    font-weight: 550;
    line-height: 1.2;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .stitky [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .zoznam > h2 {
    margin: var(--m-5) 0 var(--m-2);
    font-size: min(var(--p-5), 8.4vw);
  }
  .zoznam > h2:first-child {
    margin-top: var(--m-4);
  }
  .spat-na-vsetko {
    width: 100%;
    margin-top: var(--m-4);
  }
  figcaption {
    color: var(--text-3);
  }
  .len-ja {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    margin-right: 6px;
    vertical-align: bottom;
  }
  .nic {
    padding: var(--m-5) 0;
    color: var(--text-2);
    text-align: center;
  }
  figure {
    display: grid;
    gap: 8px;
    max-width: 24rem;
    margin: 0 auto;
    padding: var(--m-4) var(--m-5) var(--m-5);
  }
  pre {
    margin: 0;
    color: var(--text-2);
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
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
    .hore .tl {
      flex: none;
    }
    .spat-na-vsetko {
      width: auto;
    }
    .hore .pole {
      max-width: 30rem;
    }
    .stitky {
      flex-wrap: wrap;
      margin: var(--m-3) 0;
      padding: 0;
      overflow: visible;
    }
  }
</style>
