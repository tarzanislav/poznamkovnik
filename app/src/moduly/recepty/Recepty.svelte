<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recepty a jedálniček: #/recepty, /novy, /zbierka, /jedalnicek/<pondelok>, /<id>, /<id>/upravit, /<id>/varit. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { skus } from '../../lib/app.svelte'
  import { vymen } from '../../lib/cesta.svelte'
  import { vzhlad } from '../../lib/vzhlad.svelte'
  import type { Jazyk } from '../../texty/jazyky'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Detail from './Detail.svelte'
  import Formular from './Formular.svelte'
  import Jedalnicek from './Jedalnicek.svelte'
  import { rtxt } from './texty.svelte'
  import Varenie from './Varenie.svelte'
  import { pripravVarenie } from './varenie.svelte'
  import { jeZoZbierky, maZbierku, type ReceptZbierky } from './zbierka'
  import { nacitajZbierku, ztxt } from './zbierka.svelte'
  import Zbierka from './Zbierka.svelte'
  import { sledujRecepty } from './zdroje.svelte'
  import Zoznam from './Zoznam.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  untrack(pripravVarenie)
  const zdroj = sledujRecepty()
  let zbierka = $state.raw<{ readonly jazyk: Jazyk; readonly recepty: readonly ReceptZbierky[] }>()
  const zoZbierky = $derived(casti[0] === 'zbierka' || jeZoZbierky(casti[0]))
  $effect(() => {
    const { jazyk } = vzhlad.teraz
    if (zoZbierky && maZbierku(jazyk)) void skus(() => nacitajZbierku(jazyk)).then((recepty) => recepty && (zbierka = { jazyk, recepty }))
  })
  /** Po zmene jazyka sa počká na jeho znenie. */
  const hotova = $derived(zbierka?.jazyk === vzhlad.teraz.jazyk ? zbierka.recepty : undefined)
  const recept = $derived(zoZbierky ? hotova?.find((r) => r.id === casti[0]) : zdroj.recept(casti[0]))
</script>

{#if casti[0] === undefined}
  <Zoznam {zdroj} />
{:else if casti[0] === 'jedalnicek'}
  <Jedalnicek {zdroj} tyzden={casti[1]} />
{:else if casti[0] === 'zbierka' && ztxt()}
  {#if hotova}<Zbierka recepty={hotova} />{/if}
{:else if casti[0] === 'novy'}
  <Formular {zdroj} />
{:else if recept}
  {#key recept.id}
    {#if casti[1] === 'upravit' && !zoZbierky}<Formular {zdroj} {recept} />
    {:else if casti[1] === 'varit' && recept.kroky.length > 0}<Varenie {recept} />
    {:else}<Detail {zdroj} {recept} />{/if}
  {/key}
{:else if zoZbierky && ztxt() ? hotova : zdroj.nacitane}
  <div class="niet">
    <Prazdne nadpis={rtxt().detail.niet}><button class="tl" onclick={() => vymen('recepty')}>{rtxt().recepty}</button></Prazdne>
  </div>
{/if}

<style>
  .niet {
    margin: auto;
  }
</style>
