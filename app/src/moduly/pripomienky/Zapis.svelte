<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zápis jedným riadkom: na telefóne dole pri palci, na počítači nad zoznamom. Čo sa z vety rozpoznalo, svieti ako
     štítky ešte pred uložením; ťuknutím sa dajú zmeniť. -->
<script lang="ts">
  import type { Clen } from '@poznamkovnik/jadro'
  import PoleRiadka from '../dni/PoleRiadka.svelte'
  import Rozpoznane from './Rozpoznane.svelte'
  import { ptxt } from './texty.svelte'

  let {
    druh,
    clenovia,
    naPocitaci = false,
  }: {
    druh: 'pripomienka' | 'termin'
    clenovia: readonly Clen[]
    naPocitaci?: boolean
  } = $props()

  let text = $state('')
  let rozpoznane = $state<{ odosli: () => Promise<boolean> }>()
  const vycisti = () => (text = '')
</script>

<PoleRiadka
  bind:text
  nazov={druh === 'termin' ? ptxt().zapis.termin : ptxt().zapis.pripomienka}
  priklad={druh === 'termin' ? ptxt().zapis.prikladTerminu : ptxt().zapis.prikladPripomienky}
  odosli={() => rozpoznane!.odosli()}
  dole={naPocitaci}
>
  <Rozpoznane bind:this={rozpoznane} {text} {druh} {clenovia} odosiela={vycisti} ulozene={vycisti} />
</PoleRiadka>
