<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recepty a jedálniček: #/recepty (do 0.3.0 aj /zbierka, tá je teraz na tej istej stránke), /cast/<časť>, /novy, /jedalnicek/<pondelok>, /<id>, /<id>/upravit, /<id>/varit. -->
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
  import { filter, miesta, nacitajZbierku, ztxt } from './zbierka.svelte'
  import { sledujRecepty } from './zdroje.svelte'
  import Zoznam from './Zoznam.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  untrack(pripravVarenie)
  // Hľadanie aj miesto v zozname ostáva pri návrate z receptu; kto odišiel inam a vráti sa, začína odznova.
  $effect(() => () => void ((filter.hladane = ''), miesta.clear()))
  const zdroj = sledujRecepty()
  let zbierka = $state.raw<{ readonly jazyk: Jazyk; readonly recepty: readonly ReceptZbierky[] }>()
  const zoznam = $derived(casti[0] === undefined || casti[0] === 'zbierka' || casti[0] === 'cast')
  const zoZbierky = $derived(jeZoZbierky(casti[0]))
  $effect(() => {
    const { jazyk } = vzhlad.teraz
    if ((zoznam || zoZbierky) && maZbierku(jazyk)) void skus(() => nacitajZbierku(jazyk)).then((recepty) => recepty && (zbierka = { jazyk, recepty }))
  })
  /** Po zmene jazyka sa počká na jeho znenie. */
  const hotova = $derived(zbierka?.jazyk === vzhlad.teraz.jazyk ? zbierka.recepty : undefined)
  const recept = $derived(zoZbierky ? hotova?.find((r) => r.id === casti[0]) : zdroj.recept(casti[0]))
</script>

{#if zoznam}
  <Zoznam {zdroj} zbierka={hotova} vybrane={casti[0] === 'cast' ? casti[1] : undefined} />
{:else if casti[0] === 'jedalnicek'}
  <Jedalnicek {zdroj} tyzden={casti[1]} />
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
