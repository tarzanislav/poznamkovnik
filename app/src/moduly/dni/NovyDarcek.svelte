<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nápad jedným riadkom, aj s cenou. Podobný darček z minulosti sa ohlási ešte pred uložením; uložiť sa dá aj tak. -->
<script lang="ts">
  import { type Darcek, type Id, podobnyDarcek } from '@poznamkovnik/jadro'
  import Ikona from '../../prvky/Ikona.svelte'
  import PoleRiadka from './PoleRiadka.svelte'
  import { rozpoznajDarcek } from './rozpoznaj'
  import { dtxt } from './texty.svelte'
  import { pridajNapad } from './ukony'

  let { osoba, darceky, plan }: { osoba: Id; /** Všetky darčeky toho človeka. */ darceky: readonly Darcek[]; plan?: Id } = $props()

  let text = $state('')
  const podobny = $derived(podobnyDarcek(rozpoznajDarcek(text).nazov, darceky))

  async function odosli() {
    const co = text
    text = ''
    return (await pridajNapad(osoba, co, plan)) !== undefined
  }
</script>

<PoleRiadka bind:text nazov={dtxt().darceky.pole} priklad={dtxt().darceky.priklad} {odosli} dole>
  {#if podobny}
    <p class="podobny" role="status"><Ikona meno="info" velkost={20} /><span>{dtxt().darceky.podobny([podobny.nazov, podobny.rok].filter(Boolean).join(', '))}</span></p>
  {/if}
</PoleRiadka>

<style>
  .podobny {
    display: flex;
    gap: 8px;
    padding: 8px 12px;
    border-radius: var(--r-ovladac);
    background: var(--pero-jemne);
    color: var(--pero);
    font-size: var(--p-2);
    font-weight: 550;
  }
</style>
