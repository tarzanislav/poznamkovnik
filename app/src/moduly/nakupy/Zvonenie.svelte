<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nová vec v spoločnom nákupe, kým je aplikácia otvorená (0019): oznam s menom, krátke pípnutie, počet pri Nákupoch na
     lište a číslo na ikone tam, kde ho telefón vie. Čo sa deje so zavretou aplikáciou, má na starosti jadro a server. -->
<script lang="ts">
  import { koniecTichychHodin, NASTAVENIE_NAKUPU, pasmoZariadenia, type VolbaNakupu } from '@poznamkovnik/jadro'
  import { jadro, najdiClena } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { jeTu, smieUpozornit } from '../../lib/pokoj'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam } from '../../lib/toasty.svelte'
  import { caka } from '../../lib/upozornenia.svelte'
  import { pipni, pripravZvuk } from '../../lib/zvuk'
  import { platforma } from '../../platforma'
  import { ptxt } from '../pripomienky/texty.svelte'

  /** Desať vecí po sebe je jeden oznam. */
  const DAVKA = 2_500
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

  // Prehliadač zahrá len to, čo sa pripravilo pri ťuknutí. Bez rodiny niet čo ohlasovať.
  $effect(() => {
    if (volba.hodnota === 'nie' || (clenovia.hodnota?.length ?? 0) < 2) return
    const priprav = () => pripravZvuk(true)
    addEventListener('pointerup', priprav, { once: true })
    return () => removeEventListener('pointerup', priprav)
  })

  /** O čom tu už oznam bol. */
  let ohlasene = $state.raw<ReadonlySet<string>>(new Set())
  $effect(() => {
    if (volba.hodnota === undefined || volba.hodnota === 'nie') return
    const ine = veci.filter((p) => !ohlasene.has(p.id))
    if (ine.length === 0) return
    let casovac: ReturnType<typeof setTimeout>
    const skus = () => {
      // Rozpísaný text ani otvorené okno sa nikomu nepohne; skrytú stránku nikto nevidí.
      if (document.visibilityState !== 'visible' || !smieUpozornit()) return void (casovac = setTimeout(skus, 1_000))
      const autori = new Set(ine.map((p) => p.pridal))
      const kto = autori.size === 1 ? (najdiClena(clenovia.hodnota ?? [], ine[0]!.pridal)?.meno ?? '') : ''
      ohlasene = new Set([...ohlasene, ...ine.map((p) => p.id)])
      const t = ptxt().nakup
      oznam(t.pribudlo(ine.slice(0, VYPISE).map((p) => p.nazov).join(', '), Math.max(0, ine.length - VYPISE), kto), {
        ms: 15_000,
        akcia: { text: t.pozriet, spusti: () => chod('nakupy', ine[0]!.zoznam) },
      })
      // Kto sedí pri otvorenej aplikácii, o nich už vie. Počítač, pri ktorom nikto nie je, telefón umlčať nesmie.
      if (jeTu()) nakup.zbadane()
      if (koniecTichychHodin(Date.now(), ucet.hodnota?.tiche_hodiny ?? [], pasmoZariadenia()) !== undefined) return
      navigator.vibrate?.([60, 80, 60])
      void pipni(2, 0.15)
    }
    casovac = setTimeout(skus, DAVKA)
    return () => clearTimeout(casovac)
  })

  // Každú polhodinu znova, kým sa človek nepozrie; len keď si to zapol.
  $effect(() => {
    if (volba.hodnota !== 'opakovane' || ohlasene.size === 0 || veci.length === 0) return
    const casovac = setTimeout(() => (ohlasene = new Set()), POLHODINA)
    return () => clearTimeout(casovac)
  })
</script>
