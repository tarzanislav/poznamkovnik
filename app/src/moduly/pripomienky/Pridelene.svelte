<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo mi niekto z rodiny práve pridelil, kým je aplikácia otvorená (0022): oznam s menom a krátke pípnutie. Čo sa deje so
     zavretou aplikáciou, má na starosti jadro a server. -->
<script lang="ts">
  import { NASTAVENIE_PRIDELENYCH, type VolbaNakupu } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { ohlas, pripravOhlas } from '../../lib/ohlas'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam } from '../../lib/toasty.svelte'
  import { meno } from './logika'
  import { ptxt } from './texty.svelte'
  import type { Uloha } from './ukony'

  let { ulohy }: { ulohy: { readonly pripomienky: readonly Uloha[]; readonly terminy: readonly Uloha[] } } = $props()

  const VYPISE = 3

  const { pridelene, nastavenia, rodina, synchronizacia } = jadro()
  const volba = sleduj(() => nastavenia.zariadenie<VolbaNakupu>(NASTAVENIE_PRIDELENYCH, 'raz'))
  const ucet = sleduj(() => nastavenia.ucet)
  const clenovia = sleduj(() => rodina.clenovia)

  /** Id toho, čo mi niekto pridelil a oznam o tom ešte nebol. */
  let nove = $state.raw<readonly string[]>([])
  $effect(() =>
    synchronizacia.udalosti((u) => {
      if (u.druh === 'pridelene_mne' && (u.co === 'pripomienka' || u.co === 'termin')) nove = [...new Set([...nove, u.id])]
    }),
  )
  // Udalosť môže prísť skôr než samotný záznam, preto sa naň počká. Čo som už videl na zozname, vybavil alebo je zmazané, o tom netreba hovoriť.
  const veci = $derived([...ulohy.pripomienky, ...ulohy.terminy].filter((z) => nove.includes(z.id) && z.komu === jadro().ja(z.priestor) && z.videne === undefined && z.hotovo_kedy === undefined))

  $effect(() => {
    if (volba.hodnota !== 'nie' && (clenovia.hodnota?.length ?? 0) > 1) return pripravOhlas()
  })

  $effect(() => {
    if (veci.length === 0 || volba.hodnota === undefined || volba.hodnota === 'nie') return
    const ine = veci
    return ohlas(
      () => {
        nove = nove.filter((id) => !ine.some((z) => z.id === id))
        const od = [...new Set(ine.map((z) => meno(rodina.clenovia.hodnota(), z.pridelil)))]
        const nazvy = ine.slice(0, VYPISE).map((z) => (od.length > 1 ? `${z.nazov} (${meno(rodina.clenovia.hodnota(), z.pridelil)})` : z.nazov))
        const este = ine.length > VYPISE ? ` ${ptxt().upozornenie.este(ine.length - VYPISE)}` : ''
        oznam(`${od.length > 1 ? '' : `${ptxt().komu.od(od[0]!)}: `}${nazvy.join(', ')}${este}`, {
          ms: 12_000,
          akcia: { text: ptxt().ukony.otvorit, spusti: () => chod('pripomienky', ...(ine.length === 1 ? [ine[0]!.id] : [])) },
        })
      },
      () => pridelene.zbadane(),
      () => ucet.hodnota?.tiche_hodiny ?? [],
    )
  })
</script>
