<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo z vety vzniklo: deň, čas, opakovanie a komu, so štítkami a oknom na zmenu. Pod poľom obrazovky aj v rýchlom zápise. -->
<script lang="ts">
  import { casTerminu, type Clen, koniecTichychHodin, pasmoZariadenia } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { hodina } from '../../lib/cas'
  import { chod } from '../../lib/cesta.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Stitky, { type Stitok } from '../../prvky/Stitky.svelte'
  import { denSlovom, hodinaSlovom, kategoriaPodlaNazvu, type Komu, opakovanieSlovom, uzBolo } from './logika'
  import { zostavNavrh } from './navrh'
  import OknoPripomienky, { type Predloha } from './OknoPripomienky.svelte'
  import OknoTerminu from './OknoTerminu.svelte'
  import { rozpoznaj } from './rozpoznaj'
  import { ptxt } from './texty.svelte'
  import { predvolenyKomu, pridajPripomienku, pridajTermin, slovom } from './ukony'

  let {
    text, druh = 'pripomienka', clenovia, odosiela, ulozene, otvorit = false,
  }: {
    text: string
    druh?: 'pripomienka' | 'termin'
    clenovia: readonly Clen[]
    /** Ukladá sa a text už netreba. */
    odosiela?: () => void
    /** Uložené z okna. */
    ulozene: () => void
    /** V ozname je aj Otvoriť. */
    otvorit?: boolean
  } = $props()

  let hlaska = $state('')
  let okno = $state.raw<Predloha>()
  $effect(() => {
    void text
    hlaska = ''
  })
  const nastavenia = sleduj(() => jadro().nastavenia.ucet)

  const n = $derived(zostavNavrh(text, rozpoznaj(text, vzhlad.teraz.jazyk, new Date()), vzhlad.teraz.jazyk, Date.now(), druh === 'termin'))
  const kategoria = $derived(druh === 'termin' ? kategoriaPodlaNazvu(n.nazov) : undefined)
  const termin = $derived(n.datum ? { datum: n.datum, cas: n.cas, pasmo: pasmoZariadenia() } : undefined)
  const tichoDo = $derived(druh === 'pripomienka' && termin?.cas && nastavenia.hodnota ? koniecTichychHodin(casTerminu(termin), nastavenia.hodnota.tiche_hodiny, pasmoZariadenia()) : undefined)

  const stitky = $derived.by((): readonly Stitok[] => [
    ...(n.datum ? [{ ikona: 'kalendar' as const, text: denSlovom(n.datum, Date.now(), txt().kod, ptxt()) }] : []),
    ...(druh === 'pripomienka' && (n.datum || n.cas) ? [{ ikona: 'hodiny' as const, text: n.cas ? hodinaSlovom(n.cas, txt().kod) : ptxt().cas.celyDen }] : []),
    ...(n.opakovanie ? [{ ikona: 'opakovat' as const, text: opakovanieSlovom(termin ?? { datum: '2026-01-01', pasmo: 'UTC' }, n.opakovanie, ptxt()) }] : []),
    ...(kategoria ? [{ ikona: 'stitok' as const, text: ptxt().kategorie[kategoria] }] : []),
    ...(clenovia.length > 0 && n.datum ? [{ ikona: 'rodina' as const, text: `${ptxt().komu.nadpis}: ${predvolenyKomu() === 'ja' ? ptxt().komu.lenJa : ptxt().komu.rodina}` }] : []),
  ])

  const uprav = () => (okno = { nazov: n.nazov, datum: n.datum, cas: n.cas, opakovanie: n.opakovanie })

  /** Vráti `false`, keď sa neuložilo a text má ostať. */
  export async function odosli(): Promise<boolean> {
    if (!n.nazov) return ((hlaska = ptxt().zapis.chybaNazov), false)
    // Bez dňa sa nič neuloží; okno sa naň opýta.
    if (!n.datum) return (uprav(), false)
    if (druh === 'pripomienka' && uzBolo(n.datum, n.cas, Date.now())) return ((hlaska = ptxt().zapis.uzBolo), false)
    const { nazov, datum, cas, opakovanie } = n
    // Po vyčistení poľa sa zmení aj to, čo je z textu odvodené.
    const [druhTerminu, sOtvorenim] = [kategoria, otvorit]
    odosiela?.()
    const komu: Komu = predvolenyKomu()
    const vec = druhTerminu ? await pridajTermin({ nazov, kategoria: druhTerminu, do: datum }, komu) : await pridajPripomienku({ nazov, termin: { datum, cas }, opakovanie }, komu)
    if (!vec) return false
    const { pripomienky, terminy } = jadro().priestor(vec.priestor)!
    oznamSoSpat(druhTerminu ? ptxt().zapis.terminUlozeny(slovom({ datum })) : ptxt().zapis.ulozene(slovom({ datum, cas })), { vrat: async () => void (await (druhTerminu ? terminy : pripomienky).zmaz(vec.id)) }, 'pridane', undefined, sOtvorenim ? () => chod('pripomienky', vec.id) : undefined)
    return true
  }
</script>

<Stitky {stitky} zmenit={ptxt().zapis.zmenit} otvor={uprav} chyba={n.datum ? undefined : { ikona: 'kalendar', text: ptxt().zapis.kedy }} {hlaska}>
  {#if tichoDo}<p class="male">{ptxt().ticho.prideAz(hodina(tichoDo, txt()))}</p>{/if}
</Stitky>

{#if okno && druh === 'termin'}
  <OknoTerminu predloha={okno} {clenovia} zavri={() => (okno = undefined)} ulozena={ulozene} />
{:else if okno}
  <OknoPripomienky predloha={okno} {clenovia} zavri={() => (okno = undefined)} ulozena={ulozene} />
{/if}
