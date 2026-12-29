<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Upozornenie v otvorenej aplikácii: pruh nad obrazovkou. Odsunie obsah, nikdy ho neprekryje, a kým človek píše alebo
     má otvorené okno, počká. Kedy a na čo upozorniť, rozhoduje plán v jadre (0009 A). -->
<script lang="ts">
  import { type DenRoka, type LimitRozpoctu, oKolkoDni, type PravidelnaPlatba, type Pripomienka, type Upozornenie } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { jadro } from '../../lib/app.svelte'
  import { cesta, chod } from '../../lib/cesta.svelte'
  import { smieUpozornit } from '../../lib/pokoj'
  import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
  import { oznam } from '../../lib/toasty.svelte'
  import { caka } from '../../lib/upozornenia.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ikonaDna } from '../dni/logika'
  import { sledujLudi } from '../dni/zdroje.svelte'
  import { kedyPripomienky, meno, skupina } from './logika'
  import { ohlasUkazane } from './dorucovanie'
  import OknoOdlozenia from './OknoOdlozenia.svelte'
  import { ptxt } from './texty.svelte'
  import { jePripomienka, slovom, type Uloha, vybav } from './ukony'
  import Zvonenie from '../nakupy/Zvonenie.svelte'
  import { KLUC_ROZPOCTU } from '../rozpocet/zdroje.svelte'
  import { sledujNapady } from '../napady/zdroje.svelte'
  import { nazovLimitu, vetaDna, vetaLimitu, vetaPlatby } from './upozornenie'
  import { sledujCas, sledujUlohy } from './zdroje.svelte'

  const { upozornenia, synchronizacia, rodina } = jadro()
  const plan = sleduj(() => upozornenia.plan)
  const ulohy = sledujUlohy()
  const ludia = sledujLudi()
  const napady = sledujNapady()
  const priestory = sleduj(() => jadro().priestory)
  const platby = sledujVsetky<PravidelnaPlatba>(() => (priestory.hodnota ?? []).map((p) => p.rozpocty.platby))
  const limity = sledujVsetky<LimitRozpoctu>(() => (priestory.hodnota ?? []).map((p) => p.rozpocty.limity))
  const cas = sledujCas()

  /** Jadro berie upozornenie ako zmeškané po desiatich minútach. */
  const MESKA = 11 * 60_000

  /** Čo už zaznelo a človek na to ešte nereagoval; najnovšie prvé. */
  let ukazane = $state.raw<readonly Upozornenie[]>([])
  let odklada = $state.raw<Pripomienka>()
  /** Najprv sa treba dozvedieť, čo zatiaľ ukázal telefón sám; inak by to človek po otvorení videl druhý raz. */
  let vieOstatne = $state(false)

  // Plán sa po každom `zaznelo` prepočíta a prvé v ňom je vždy to najbližšie.
  $effect(() => {
    const dalsie = plan.hodnota?.[0]
    if (!dalsie) return
    let casovac: ReturnType<typeof setTimeout>
    const skus = () => {
      const o = dalsie.kedy - Date.now()
      // Rozpísaný text ani otvorené okno sa nikomu nepohne; skúsi sa to o chvíľu.
      // Telefón spal: z toho, čo medzitým prešlo, urobí plán jeden súhrn.
      if (o < -MESKA && dalsie.druh !== 'zmeskane') upozornenia.prepocitaj()
      else if (o > 0 || !vieOstatne || !smieUpozornit() || document.visibilityState !== 'visible') casovac = setTimeout(skus, o > 0 ? Math.min(o, 60_000) : 2000)
      else {
        ukazane = [dalsie, ...untrack(() => ukazane)]
        void upozornenia.zaznelo(dalsie.kluce).catch(() => {})
      }
    }
    skus()
    return () => clearTimeout(casovac)
  })
  $effect(() => {
    const vratil = () => {
      if (document.visibilityState !== 'visible') return
      vieOstatne = false
      void ohlasUkazane(jadro()).then(() => {
        upozornenia.prepocitaj()
        vieOstatne = true
      })
    }
    vratil()
    document.addEventListener('visibilitychange', vratil)
    return () => document.removeEventListener('visibilitychange', vratil)
  })

  /** Vec medzitým mohol niekto vybaviť, odložiť alebo zmazať, aj na inom zariadení; na takú už pruh neupozorňuje. */
  function plati(u: Upozornenie): readonly Uloha[] {
    return u.polozky.flatMap((p): readonly Uloha[] => {
      const z = [...ulohy.pripomienky, ...ulohy.terminy].find((x) => x.id === p.zaznam.id)
      if (!z || z.hotovo_kedy !== undefined) return []
      if (!jePripomienka(z)) return z.do === p.vyskyt.datum ? [z] : []
      return z.stav === 'aktivna' && z.termin.datum === p.vyskyt.datum && z.termin.cas === p.vyskyt.cas ? [z] : z.stav === 'odlozena' && u.kedy >= (z.odlozene_do ?? Infinity) ? [z] : []
    })
  }
  /** Dni ľudí, ktorí tu stále sú; zmazaný človek alebo zmenený dátum pruh zavrie. */
  const dniZ = (u: Upozornenie): readonly { readonly den: DenRoka; readonly datum: string }[] =>
    u.polozky.flatMap((p) => {
      const den = p.co === 'den' ? ludia.dni.find((d) => d.id === p.zaznam.id && d.den === p.zaznam.den) : undefined
      return den ? [{ den, datum: p.vyskyt.datum }] : []
    })
  interface Ina {
    readonly nazov: string
    readonly veta: string
    readonly ikona: 'opakovat' | 'rozpocet' | 'ziarovka'
    readonly platba?: string
    readonly limit?: string
    readonly napad?: string
  }
  /** Platby, ktoré ešte nikto nezaplatil, limity, ktoré stále platia, a nápady, ktoré stále čakajú. */
  const ineZ = (u: Upozornenie): readonly Ina[] =>
    u.polozky.flatMap((p): readonly Ina[] => {
      if (p.co === 'napad') return napady.vsetky.some((n) => n.id === p.zaznam.id && n.pripomenut === p.zaznam.kedy && n.stav !== 'hotovy') ? [{ nazov: p.zaznam.nazov, veta: ptxt().napad, ikona: 'ziarovka', napad: p.zaznam.id }] : []
      if (p.co === 'platba') return platby.hodnota.some((x) => x.id === p.zaznam.id && x.dalsia === p.vyskyt.datum) ? [{ nazov: p.zaznam.nazov, veta: vetaPlatby(oKolkoDni(p.vyskyt.datum, cas.teraz), ptxt()), ikona: 'opakovat', platba: p.zaznam.id }] : []
      if (p.co !== 'limit' || !limity.hodnota.some((l) => l.id === p.zaznam.id && l.mesiac === p.zaznam.mesiac && l.percent >= p.zaznam.percent)) return []
      return [{ nazov: nazovLimitu(p.zaznam, ptxt()), veta: vetaLimitu(p.zaznam, ptxt()), ikona: 'rozpocet', limit: p.zaznam.id }]
    })
  const pruhy = $derived(ukazane.map((u) => ({ u, veci: plati(u), dni: dniZ(u), ine: ineZ(u) })).filter((x) => x.veci.length + x.dni.length + x.ine.length > 0))
  const prvy = $derived(pruhy[0])
  const den = $derived(prvy && prvy.veci.length + prvy.ine.length === 0 && prvy.dni.length === 1 ? prvy.dni[0] : undefined)
  const sam = $derived(prvy?.veci.length === 1 && prvy.dni.length + prvy.ine.length === 0 ? prvy.veci[0] : undefined)
  const ina = $derived(prvy?.ine.length === 1 && prvy.dni.length + prvy.veci.length === 0 ? prvy.ine[0] : undefined)

  // Kto otvorí Pripomienky, vidí zmeškané priamo na zozname; súhrn nad ním by to len opakoval.
  $effect(() => {
    if (cesta.teraz.modul === 'pripomienky' && prvy && !sam && prvy.dni.length + prvy.ine.length === 0) zavri(prvy.u)
    else if (cesta.teraz.modul === 'dni' && prvy && prvy.veci.length + prvy.ine.length === 0) zavri(prvy.u)
    // Platbu na zaplatenie má Rozpočet hneď pod mesiacom; o limite pruh ostane, lebo sa mohol minúť práve tam.
    else if (cesta.teraz.modul === 'rozpocet' && prvy && prvy.veci.length + prvy.dni.length === 0 && prvy.ine.every((x) => x.platba)) zavri(prvy.u)
    // Zoznam nápadov nepovie, ktorý sa práve pripomenul, preto pruh ostane aj na ňom.
  })

  function zavri(u: Upozornenie) {
    ukazane = ukazane.filter((x) => x !== u)
    void upozornenia.odozva(u.kluce).catch(() => {})
  }
  function hotovo(u: Upozornenie, z: Uloha) {
    zavri(u)
    void vybav(z)
  }
  function otvor(u: Upozornenie, z?: Uloha) {
    zavri(u)
    chod('pripomienky', ...(z ? [z.id] : []))
  }

  function otvorDen(u: Upozornenie, d?: DenRoka) {
    zavri(u)
    chod('dni', ...(d ? [d.osoba ?? d.id] : []))
  }

  function otvorInu(u: Upozornenie, x?: Ina) {
    // Súhrn, v ktorom sú len nápady, otvorí ich zoznam.
    const kNapadom = x ? x.napad !== undefined : prvy?.ine.every((y) => y.napad)
    zavri(u)
    if (kNapadom) return chod('napady', ...(x?.napad ? [x.napad] : []))
    if (x?.platba) return chod('rozpocet', 'platby', x.platba)
    // Otvorí sa ten rozpočet, ktorého sa to týka, nie ten, ktorý bol otvorený naposledy.
    const moj = jadro().sukromny?.rozpocty.limity.hodnota().some((l) => l.id === x?.limit)
    if (x) void jadro().nastavenia.nastavZariadenie(KLUC_ROZPOCTU, moj ? 'moj' : 'spolocny').catch(() => {})
    chod('rozpocet')
  }
  /** Súhrn vedie tam, kam patrí to prvé z neho; pripomienky majú prednosť. */
  function otvorPrvy() {
    if (!prvy) return
    if (prvy.veci.length > 0) otvor(prvy.u, sam)
    else if (prvy.dni.length > 0) otvorDen(prvy.u, den?.den)
    else otvorInu(prvy.u, ina)
  }

  // Bodka na lište: niečo sa zmeškalo alebo mi niekto niečo pridelil a ešte som to nevidel.
  $effect(() => {
    const moja = (z: Uloha) => z.komu === undefined || z.komu === jadro().ja(z.priestor)
    caka.nieco =
      ulohy.pripomienky.some((p) => (p.stav === 'aktivna' || p.stav === 'odlozena') && moja(p) && skupina(p, cas.teraz) === 'zmeskane') ||
      [...ulohy.pripomienky, ...ulohy.terminy].some((z) => z.komu !== undefined && moja(z) && z.pridelil !== z.komu && z.videne === undefined && z.hotovo_kedy === undefined)
  })
  $effect(() => () => (caka.nieco = false))

  /** Čo mi niekto práve pridelil. Udalosť môže prísť skôr než samotný záznam, preto sa naň počká. */
  let pridelene = $state.raw<readonly { readonly id: string; readonly kto: string }[]>([])
  $effect(() =>
    synchronizacia.udalosti((u) => {
      if (u.druh === 'pridelene_mne' && (u.co === 'pripomienka' || u.co === 'termin')) pridelene = [...pridelene, { id: u.id, kto: u.pridelil }]
    }),
  )
  $effect(() => {
    for (const x of pridelene) {
      const z = [...ulohy.pripomienky, ...ulohy.terminy].find((v) => v.id === x.id)
      if (!z) continue
      pridelene = pridelene.filter((v) => v !== x)
      oznam(`${ptxt().komu.od(meno(rodina.clenovia.hodnota(), x.kto))}: ${z.nazov}`, { ms: 12_000, akcia: { text: ptxt().ukony.otvorit, spusti: () => chod('pripomienky', x.id) } })
      return
    }
  })
</script>

<div class="miesto netlacit" role="status">
  {#if prvy}
    {@const { u, veci, dni, ine } = prvy}
    {@const nazvy = [...dni.map((d) => d.den.nazov), ...veci.map((z) => z.nazov), ...ine.map((x) => x.nazov)]}
    <div class="pruh" class:tichy={den?.den.ticho}>
      <span class="ikona"><Ikona meno={veci.length > 0 ? 'pripomienky' : den ? ikonaDna(den.den) : dni.length > 0 ? 'darcek' : (ina?.ikona ?? 'rozpocet')} /></span>
      <button class="text" onclick={otvorPrvy}>
        {#if den}
          <b>{den.den.nazov}</b>
          <span class="male">{vetaDna(den.den, den.datum, oKolkoDni(den.datum, cas.teraz), ptxt())}{pruhy.length > 1 ? `, ${ptxt().upozornenie.este(pruhy.length - 1)}` : ''}</span>
        {:else if sam}
          <b>{sam.nazov}</b>
          <span class="male">{slovom(jePripomienka(sam) ? kedyPripomienky(sam) : { datum: sam.do })}{pruhy.length > 1 ? `, ${ptxt().upozornenie.este(pruhy.length - 1)}` : ''}</span>
        {:else if ina}
          <b>{ina.nazov}</b>
          <span class="male">{ina.veta}{pruhy.length > 1 ? `, ${ptxt().upozornenie.este(pruhy.length - 1)}` : ''}</span>
        {:else}
          <b>{dni.length + ine.length > 0 ? ptxt().balik.viac(nazvy.length) : ptxt().upozornenie.zmeskane(veci.length)}</b>
          <span class="male">{nazvy.slice(0, 2).join(', ')}{nazvy.length > 2 ? ` ${ptxt().upozornenie.este(nazvy.length - 2)}` : ''}</span>
        {/if}
      </button>
      <button class="tl-ikona" aria-label={txt().spolocne.zavriet} onclick={() => zavri(u)}><Ikona meno="zavriet" velkost={20} /></button>
      <div class="tlacidla">
        {#if sam}
          <button class="tl" onclick={() => hotovo(u, sam)}>{ptxt().komu.hotovo}</button>
          {#if jePripomienka(sam)}<button class="tl" onclick={() => ((odklada = sam as Pripomienka), zavri(u))}>{ptxt().ukony.odlozit}</button>{/if}
        {:else}
          <button class="tl" onclick={otvorPrvy}>{ptxt().upozornenie.ukazat}</button>
        {/if}
      </div>
    </div>
  {/if}
</div>

<Zvonenie />
{#if odklada}<OknoOdlozenia pripomienka={odklada} zavri={() => (odklada = undefined)} />{/if}

<style>
  .miesto {
    flex: none;
  }
  .miesto:empty {
    display: none;
  }
  .pruh {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 4px 10px;
    align-items: center;
    margin: calc(var(--hore) + 8px) calc(12px + var(--vpravo)) 0 calc(12px + var(--vlavo));
    padding: 8px 6px 10px 12px;
    border-radius: 14px;
    background: var(--papier);
    box-shadow: inset 0 0 0 2px var(--pero);
  }
  .tichy {
    box-shadow: inset 0 0 0 1px var(--obrys);
  }
  .tichy .ikona {
    color: var(--text-2);
  }
  /* Horný okraj telefónu už vynechal pruh; obrazovka pod ním ho nemá vynechať druhý raz. */
  .miesto:has(.pruh) ~ :global(*) {
    --hore: 0px;
  }
  .ikona {
    color: var(--pero);
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: var(--dotyk);
    justify-content: center;
    padding: 0;
    border: 0;
    background: none;
    line-height: 1.3;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .text .male {
    color: var(--text-2);
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    gap: 8px;
    padding-right: 6px;
  }
  .tlacidla .tl {
    flex: 1 1 auto;
  }
  @media (min-width: 900px) {
    .pruh {
      grid-template-columns: auto minmax(0, 1fr) auto auto;
      max-width: 720px;
      margin: 18px 28px 0 8px;
    }
    .tlacidla {
      grid-column: 3;
      grid-row: 1;
    }
    .tl-ikona {
      grid-column: 4;
    }
  }
</style>
