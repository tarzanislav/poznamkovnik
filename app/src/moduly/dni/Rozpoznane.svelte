<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo z riadka vzniklo: človek alebo výročie, so štítkami a oknom na zmenu. Pod poľom obrazovky aj v rýchlom zápise. -->
<script lang="ts">
  import { denSlovne } from '../../lib/cas'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Stitky, { type Stitok } from '../../prvky/Stitky.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { jeKrstneMeno, type KrajinaMenin } from './meniny'
  import OknoDna from './OknoDna.svelte'
  import OknoOsoby from './OknoOsoby.svelte'
  import { rozpoznajRiadok } from './rozpoznaj'
  import { dtxt } from './texty.svelte'
  import { novyClovek, pridajCloveka, pridajDen, zoRiadka } from './ukony'

  let { text, krajina, odosiela, ulozene, otvorit = false }: { text: string; krajina: KrajinaMenin | undefined; /** Ukladá sa a text už netreba. */ odosiela?: () => void; /** Uložené z okna. */ ulozene: () => void; /** V ozname je aj Otvoriť. */ otvorit?: boolean } = $props()

  let hlaska = $state('')
  let okno = $state(false)
  $effect(() => {
    void text
    hlaska = ''
  })

  const r = $derived(rozpoznajRiadok(text, { jazyk: vzhlad.teraz.jazyk, dnes: new Date(), mesiacPrvy: txt().kod === 'en-US', jeMeno: jeKrstneMeno }))
  const clovek = $derived(r.co === 'clovek' ? novyClovek(r, krajina) : undefined)

  /** Rok len v jedinom prípade, keď ho vieme; 2024 je priestupný, takže 29. február ostane 29. */
  const den = (d: string, rok?: number) => denSlovne(`${rok ?? 2024}-${d}`, txt(), rok !== undefined)
  const stitky = $derived.by((): readonly Stitok[] => {
    const { druhy } = ptxt().den
    if (r.co === 'den') return r.den ? [{ ikona: 'kalendar', text: `${druhy[r.druh]} ${den(r.den, r.rok)}` }] : []
    const meniny = clovek?.meniny_rucne?.[0] ?? clovek?.meniny
    return [
      ...(r.narodeniny ? [{ ikona: 'kalendar' as const, text: `${druhy.narodeniny} ${den(r.narodeniny, r.rok)}` }] : []),
      ...(r.vztah ? [{ ikona: 'clovek' as const, text: r.vztah }] : []),
      ...(meniny ? [{ ikona: 'hviezda' as const, text: `${druhy.meniny} ${den(meniny)}` }] : []),
    ]
  })

  /** Vráti `false`, keď sa neuložilo a text má ostať. */
  export async function odosli(): Promise<boolean> {
    if (r.co === 'den') {
      // Bez dňa sa výročie nemá kedy pripomenúť; človek sa uloží aj bez neho.
      if (!r.den || !r.nazov) return ((okno = true), false)
      // Po vyčistení poľa sa zmení aj to, čo je z textu odvodené.
      const [novy, sOtvorenim] = [zoRiadka(r), otvorit]
      odosiela?.()
      return (await pridajDen(novy, sOtvorenim)) !== undefined
    }
    if (!r.meno) return ((hlaska = dtxt().zapis.chybaMeno), false)
    const [novy, sOtvorenim] = [clovek!, otvorit]
    odosiela?.()
    return (await pridajCloveka(novy, sOtvorenim)) !== undefined
  }
</script>

<Stitky {stitky} zmenit={dtxt().zapis.zmenit} otvor={() => (okno = true)} chyba={r.co === 'den' && !r.den ? { ikona: 'kalendar', text: dtxt().zapis.kedy } : undefined} {hlaska} />

{#if okno && r.co === 'den'}
  <OknoDna predloha={r} zavri={() => (okno = false)} {ulozene} />
{:else if okno && clovek}
  <OknoOsoby predloha={clovek} zavri={() => (okno = false)} {ulozene} />
{/if}
