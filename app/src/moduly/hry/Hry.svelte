<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Časť Hry: úvod s kartičkami a hra na adrese #/hry/<id>; praktická rada a situácia prvej pomoci majú ešte vlastnú (#/hry/akonato/kravata). -->
<script lang="ts">
  import { vymen } from '../../lib/cesta.svelte'
  import { zapisOtvorenie } from './naposledy'
  import Obal from './Obal.svelte'
  import Samostatna from './Samostatna.svelte'
  import Uvod, { ukazSkupinu } from './Uvod.svelte'
  import { najdiHru } from './zoznam'

  let { casti }: { casti: readonly string[] } = $props()

  const hra = $derived(najdiHru(casti[0]))
  // `skupina/<kategória>` je úvod s už vybranou skupinou (kartička na nástenke). Adresa hry, ktorú táto verzia nemá, skončí na úvode.
  $effect(() => {
    if (casti.length === 0 || hra) return
    if (casti[0] === 'skupina') ukazSkupinu(casti[1])
    vymen('hry')
  })
  const id = $derived(hra?.id)
  $effect(() => {
    if (id) void zapisOtvorenie(id)
  })
</script>

{#if hra}{#key hra.id}{#if hra.samostatna}<Samostatna {hra} />{:else}<Obal {hra} />{/if}{/key}{:else}<Uvod />{/if}
