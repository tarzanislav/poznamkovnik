<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový nápad jednou vetou, bez názvu a zošita. Pri písaní vidno podobné staršie. -->
<script lang="ts">
  import { NAJDLHSI_NAPAD } from '@poznamkovnik/jadro'
  import PoleRiadka from '../dni/PoleRiadka.svelte'
  import Diktovat from './Diktovat.svelte'
  import NavodDiktovania from './NavodDiktovania.svelte'
  import Podobne from './Podobne.svelte'
  import { ntxt } from './texty.svelte'
  import { pridajNapad } from './ukony'
  import type { SledovaneNapady } from './zdroje.svelte'

  let { napady, otvor, pridany, naPocitaci = false }: { napady: SledovaneNapady; otvor: (id: string) => void; pridany: () => void; naPocitaci?: boolean } = $props()

  let text = $state('')
  let navod = $state(false)

  async function odosli(): Promise<boolean> {
    const co = text
    text = ''
    if (!(await pridajNapad(co))) return false
    pridany()
    return true
  }
</script>

<div>
  {#if navod}<NavodDiktovania zavri={() => (navod = false)} />{/if}
  <PoleRiadka bind:text nazov={ntxt().zapis.pole} priklad={ntxt().zapis.priklad} {odosli} najviac={NAJDLHSI_NAPAD} dole={naPocitaci}>
    {#snippet vPoli(pole)}<Diktovat {pole} bind:navod />{/snippet}
    <Podobne {text} {napady} {otvor} />
  </PoleRiadka>
</div>

<style>
  div {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
</style>
