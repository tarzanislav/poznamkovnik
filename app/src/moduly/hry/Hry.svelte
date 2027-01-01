<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Časť Hry: úvod s kartičkami a hra na adrese #/hry/<id>. -->
<script lang="ts">
  import { vymen } from '../../lib/cesta.svelte'
  import { zapisOtvorenie } from './naposledy'
  import Obal from './Obal.svelte'
  import Samostatna from './Samostatna.svelte'
  import Uvod from './Uvod.svelte'
  import { najdiHru } from './zoznam'

  let { casti }: { casti: readonly string[] } = $props()

  const hra = $derived(najdiHru(casti[0]))
  // Adresa hry, ktorú táto verzia nemá, skončí na úvode.
  $effect(() => {
    if (casti.length > 0 && !hra) vymen('hry')
  })
  const id = $derived(hra?.id)
  $effect(() => {
    if (id) void zapisOtvorenie(id)
  })
</script>

{#if hra}{#key hra.id}{#if hra.samostatna}<Samostatna {hra} />{:else}<Obal {hra} />{/if}{/key}{:else}<Uvod />{/if}
