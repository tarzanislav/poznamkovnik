<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Čo pribudne na nákupný zoznam. Všetko je zaškrtnuté; čo je doma, človek odškrtne. -->
<script lang="ts">
  import type { Polozka, Zoznam } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Stvorcek from '../../prvky/Stvorcek.svelte'
  import { predvolenyZoznam } from '../nakupy/pridanie'
  import { nazovZoznamu, textMnozstva, zoradZoznamy } from '../nakupy/veci'
  import { type PlanVeci, planReceptov, scitajSuroviny, type VarenyRecept } from './nakup'
  import { posliNaZoznam } from './posli'
  import { rtxt } from './texty.svelte'
  import Kresba from '../../prvky/Kresba.svelte'

  let { recepty, zavri }: { recepty: readonly VarenyRecept[]; zavri: () => void } = $props()

  const priestory = sleduj(() => jadro().priestory)
  const rodina = sleduj(() => jadro().rodina.priestor)
  const hlavicky = sledujVsetky<Zoznam>(() => (priestory.hodnota ?? []).map((p) => p.zoznamy.hlavicky.vsetky))
  const zoznamy = $derived(zoradZoznamy(hlavicky.hodnota, priestory.hodnota ?? [], rodina.hodnota))
  let zvoleny = $state(untrack(() => predvolenyZoznam()?.zoznam))
  const zoznam = $derived(zoznamy.find((z) => z.id === zvoleny) ?? zoznamy[0])
  const polozky = sleduj<readonly Polozka[]>(() => (zoznam ? jadro().priestor(zoznam.priestor)?.zoznamy.polozky(zoznam.id) : undefined))

  const veci = $derived(scitajSuroviny(recepty, vzhlad.teraz.jazyk, rtxt().jednotky, txt().kod))
  const plan = $derived(planReceptov(polozky.hodnota ?? [], veci, Date.now()))
  const ponuka = $derived(plan.filter((p) => p.stav !== 'uz_je'))
  const uzSu = $derived(plan.filter((p) => p.stav === 'uz_je'))
  /** Čo človek prepol oproti predvolenému: nedávno kúpené je odškrtnuté, ostatné zaškrtnuté. */
  const prepnute = new SvelteSet<string>()
  const zaskrtnuta = (p: PlanVeci) => (p.stav !== 'kupena') !== prepnute.has(p.vec.kluc)
  const vybrane = $derived(ponuka.filter(zaskrtnuta))

  async function pridaj() {
    if (!zoznam) return
    const [{ zoznamy: kam }, id, co] = [jadro().priestor(zoznam.priestor)!, zoznam.id, vybrane]
    zavri()
    const v = await skus(() => posliNaZoznam(kam, id, co))
    if (v) oznamSoSpat(txt().nakupy.pridane(co.length), v, 'pridane')
  }
</script>

{#snippet obsah(p: PlanVeci)}
  <span class="telo"><span class="nazov">{p.vec.nazov}</span>{#if p.vec.poznamka || p.stav === 'kupena'}<span class="male">{[p.vec.poznamka, p.stav === 'kupena' && rtxt().nakup.kupene].filter(Boolean).join(', ')}</span>{/if}</span>
  <span class="cisla">{textMnozstva(p.vec, txt())}</span>
{/snippet}

<Okno nadpis={rtxt().nakup.nadpis} {zavri}>
  {#if veci.length === 0}
    <p>{rtxt().nakup.bezReceptov}</p>
  {:else}
    {#if zoznamy.length > 1}
      <label class="kam"><span class="popis-pola">{rtxt().nakup.kam}</span>
        <select class="pole" bind:value={zvoleny}>
          {#each zoznamy as z (z.id)}<option value={z.id}>{nazovZoznamu(z, rodina.hodnota, txt())}</option>{/each}
        </select>
      </label>
    {/if}
    {#if polozky.nacitane}
      {#if ponuka.length > 0}
        <div class="doma"><Kresba meno="cast-chladnicka" velkost={56} /><p class="tlmene">{rtxt().nakup.text}</p></div>
        <ul>
          {#each ponuka as p (p.vec.kluc)}
            <li>
              <button role="checkbox" aria-checked={zaskrtnuta(p)} onclick={() => (prepnute.has(p.vec.kluc) ? prepnute.delete(p.vec.kluc) : prepnute.add(p.vec.kluc))}>
                <Stvorcek zaskrtnuty={zaskrtnuta(p)} />{@render obsah(p)}
              </button>
            </li>
          {/each}
        </ul>
        <button class="tl hlavne siroke" disabled={vybrane.length === 0} onclick={pridaj}>{rtxt().nakup.pridat(vybrane.length)}</button>
      {:else}
        <p>{rtxt().nakup.nic}</p>
      {/if}
      {#if uzSu.length > 0 && ponuka.length > 0}
        <h3>{rtxt().nakup.uzJe}</h3>
        <ul class="su">
          {#each uzSu as p (p.vec.kluc)}<li>{@render obsah(p)}</li>{/each}
        </ul>
      {/if}
    {/if}
  {/if}
</Okno>

<style>
  .doma {
    display: flex;
    gap: var(--m-3);
    align-items: center;
  }
  .doma p {
    min-width: 0;
  }
  .kam {
    display: block;
    margin-bottom: var(--m-4);
  }
  ul {
    --vnutro: 0px;
    margin: var(--m-2) 0 var(--m-4);
  }
  li:not(:last-child) {
    border-bottom: 1px solid var(--linka);
  }
  li > button,
  .su li {
    display: grid;
    grid-template-columns: 42px minmax(0, 1fr) auto;
    align-items: center;
    gap: 0 8px;
    width: 100%;
    min-height: var(--riadok);
    padding: var(--rv) 0;
    border: 0;
    background: none;
    line-height: 1.25;
    text-align: left;
  }
  .su li {
    grid-template-columns: minmax(0, 1fr) auto;
    min-height: var(--riadok);
    color: var(--text-2);
  }
  .telo {
    display: grid;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .nazov {
    font-weight: 550;
  }
  .male,
  .cisla {
    color: var(--text-2);
  }
  [aria-checked='false'] .nazov {
    color: var(--text-2);
    font-weight: 450;
  }
  h3::first-letter {
    text-transform: uppercase;
  }
  @media (max-width: 24em) {
    li > button {
      grid-template-columns: 42px minmax(0, 1fr);
    }
    li > button .cisla {
      grid-column: 2;
    }
  }
</style>
