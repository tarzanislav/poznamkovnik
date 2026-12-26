<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový výdavok alebo príjem jedným riadkom. Čo sa z neho rozpoznalo, svieti ako štítky. Na nič sa nepýta. -->
<script lang="ts">
  import type { Datum, Transakcia } from '@poznamkovnik/jadro'
  import PoleRiadka from '../dni/PoleRiadka.svelte'
  import Rozpoznane from './Rozpoznane.svelte'
  import { btxt } from './texty.svelte'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, zapisy, dnes, naPocitaci = false }: { zdroj: ZdrojRozpoctu; zapisy: readonly Transakcia[]; dnes: Datum; naPocitaci?: boolean } = $props()

  let text = $state('')
  let rozpoznane = $state<{ odosli: () => Promise<boolean> }>()
  const vycisti = () => (text = '')
</script>

<PoleRiadka bind:text nazov={btxt().zapis.pole} priklad={btxt().zapis.priklad} odosli={() => rozpoznane!.odosli()} dole={naPocitaci}>
  <Rozpoznane bind:this={rozpoznane} {text} {zdroj} {zapisy} {dnes} odosiela={vycisti} ulozene={vycisti} />
</PoleRiadka>
