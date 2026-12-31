<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nová vec v spoločnom nákupe, kým je aplikácia otvorená (0019): oznam s menom, krátke pípnutie, počet pri Nákupoch na
     lište a číslo na ikone tam, kde ho telefón vie. Čo sa deje so zavretou aplikáciou, má na starosti jadro a server. -->
<script lang="ts">
  import { NASTAVENIE_NAKUPU, type VolbaNakupu } from '@poznamkovnik/jadro'
  import { jadro, najdiClena } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { ohlas, pripravOhlas } from '../../lib/ohlas'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam } from '../../lib/toasty.svelte'
  import { caka } from '../../lib/upozornenia.svelte'
  import { platforma } from '../../platforma'
  import { ptxt } from '../pripomienky/texty.svelte'

  const POLHODINA = 30 * 60_000
  const VYPISE = 3

  const { nakup, nastavenia, rodina } = jadro()
  const nove = sleduj(() => nakup.nove)
  const volba = sleduj(() => nastavenia.zariadenie<VolbaNakupu>(NASTAVENIE_NAKUPU, 'raz'))
  const ucet = sleduj(() => nastavenia.ucet)
  const clenovia = sleduj(() => rodina.clenovia)
  const lista = sledujListu()

  const veci = $derived(lista.zapnuty('nakupy') ? (nove.hodnota ?? []).flatMap((n) => n.polozky.map((p) => ({ ...p, zoznam: n.zoznam }))) : [])

  $effect(() => {
    caka.nakup = veci.length
    if (nove.nacitane) platforma.odznak?.(veci.length)
  })
  $effect(() => () => (caka.nakup = 0))

  // Bez rodiny niet čo ohlasovať.
  $effect(() => {
    if (volba.hodnota !== 'nie' && (clenovia.hodnota?.length ?? 0) > 1) return pripravOhlas()
  })

  /** O čom tu už oznam bol. */
  let ohlasene = $state.raw<ReadonlySet<string>>(new Set())
  $effect(() => {
    if (volba.hodnota === undefined || volba.hodnota === 'nie') return
    const ine = veci.filter((p) => !ohlasene.has(p.id))
    if (ine.length === 0) return
    return ohlas(
      () => {
        const autori = new Set(ine.map((p) => p.pridal))
        const kto = autori.size === 1 ? (najdiClena(clenovia.hodnota ?? [], ine[0]!.pridal)?.meno ?? '') : ''
        ohlasene = new Set([...ohlasene, ...ine.map((p) => p.id)])
        const t = ptxt().nakup
        oznam(t.pribudlo(ine.slice(0, VYPISE).map((p) => p.nazov).join(', '), Math.max(0, ine.length - VYPISE), kto), {
          ms: 15_000,
          akcia: { text: t.pozriet, spusti: () => chod('nakupy', ine[0]!.zoznam) },
        })
      },
      // Kto sedí pri otvorenej aplikácii, o nich už vie.
      () => nakup.zbadane(),
      () => ucet.hodnota?.tiche_hodiny ?? [],
    )
  })

  // Každú polhodinu znova, kým sa človek nepozrie; len keď si to zapol.
  $effect(() => {
    if (volba.hodnota !== 'opakovane' || ohlasene.size === 0 || veci.length === 0) return
    const casovac = setTimeout(() => (ohlasene = new Set()), POLHODINA)
    return () => clearTimeout(casovac)
  })
</script>
