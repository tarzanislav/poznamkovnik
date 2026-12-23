<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recepty a jedálniček: #/recepty, /novy, /jedalnicek/<pondelok>, /<id>, /<id>/upravit, /<id>/varit. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { vymen } from '../../lib/cesta.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Detail from './Detail.svelte'
  import Formular from './Formular.svelte'
  import Jedalnicek from './Jedalnicek.svelte'
  import { rtxt } from './texty.svelte'
  import Varenie from './Varenie.svelte'
  import { pripravVarenie } from './varenie.svelte'
  import { sledujRecepty } from './zdroje.svelte'
  import Zoznam from './Zoznam.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  untrack(pripravVarenie)
  const zdroj = sledujRecepty()
  const recept = $derived(zdroj.recept(casti[0]))
</script>

{#if casti[0] === undefined}
  <Zoznam {zdroj} />
{:else if casti[0] === 'jedalnicek'}
  <Jedalnicek {zdroj} tyzden={casti[1]} />
{:else if casti[0] === 'novy'}
  <Formular {zdroj} />
{:else if recept}
  {#key recept.id}
    {#if casti[1] === 'upravit'}<Formular {zdroj} {recept} />
    {:else if casti[1] === 'varit' && recept.kroky.length > 0}<Varenie {recept} />
    {:else}<Detail {zdroj} {recept} />{/if}
  {/key}
{:else if zdroj.nacitane}
  <div class="niet">
    <Prazdne nadpis={rtxt().detail.niet}><button class="tl" onclick={() => vymen('recepty')}>{rtxt().recepty}</button></Prazdne>
  </div>
{/if}

<style>
  .niet {
    margin: auto;
  }
</style>
