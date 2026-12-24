<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový človek alebo výročie jedným riadkom. Čo sa z neho rozpoznalo, svieti ako štítky; ťuknutím sa dajú zmeniť. -->
<script lang="ts">
  import type { KrajinaMenin } from './meniny'
  import PoleRiadka from './PoleRiadka.svelte'
  import Rozpoznane from './Rozpoznane.svelte'
  import { dtxt } from './texty.svelte'

  let { krajina, naPocitaci = false }: { krajina: KrajinaMenin | undefined; naPocitaci?: boolean } = $props()

  let text = $state('')
  let rozpoznane = $state<{ odosli: () => Promise<boolean> }>()
  const vycisti = () => (text = '')
</script>

<PoleRiadka bind:text nazov={dtxt().zapis.pole} priklad={dtxt().zapis.priklad} odosli={() => rozpoznane!.odosli()} dole={naPocitaci}>
  <Rozpoznane bind:this={rozpoznane} {text} {krajina} odosiela={vycisti} ulozene={vycisti} />
</PoleRiadka>
