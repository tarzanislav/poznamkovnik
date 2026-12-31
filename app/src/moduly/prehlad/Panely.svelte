<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Panely v stĺpcoch: telefón jeden, tablet dva, počítač tri. Kým nie sú načítané všetky, vidno len „Dnes“; ostatné sa
     ukážu naraz pod ním, aby pod prstom nič neposkočilo. -->
<script lang="ts">
  import { type Snippet, untrack } from 'svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { doStlpcov } from './logika'
  import type { Panel } from './panely'
  import { sledujPochvaly } from './pochvaly.svelte'
  import { sledujVyzvu } from './vyzva.svelte'
  import { htxt } from './texty.svelte'
  import Zaciatok from './Zaciatok.svelte'
  import { sledujZahradku } from './zahradka.svelte'
  import { sledujSpolocne } from './zdroje.svelte'

  let { panely, children }: { panely: readonly Panel[]; /** Pod panelmi; ukáže sa až s nimi. */ children: Snippet } = $props()

  const lista = sledujListu()
  const spolocne = untrack(() => sledujSpolocne((id) => panely.some((p) => p.id === id), lista.zapnuty('pripomienky'), lista.zapnuty('dni')))
  const zdroje = untrack(() => new Map(panely.map((p) => [p.id, p.sleduj(spolocne)])))
  const pochvaly = sledujPochvaly(() => spolocne.dnes)
  const vyzva = sledujVyzvu(() => spolocne.dnes)
  const zahradka = sledujZahradku(() => lista.zapnuty('hry'))
  const vsetky = $derived(pochvaly.nacitane && vyzva.nacitane && zahradka.nacitane && [...zdroje.values()].every((z) => z.nacitane))
  /** Čo sa raz ukázalo, už neskryje ani čítanie iného zoznamu. */
  let ukazane = $state(false)
  $effect.pre(() => {
    if (vsetky) ukazane = true
  })
  const vidno = $derived(ukazane ? panely.filter((p) => !zdroje.get(p.id)!.prazdny) : panely.slice(0, 1).filter((p) => p.id === 'dnes'))
  /** Kto ešte nič nemá, uvidí hneď pod dneškom, čím začať. */
  const karty = $derived.by((): readonly (Panel | 'zaciatok' | 'pochvaly' | 'vyzva' | 'zahradka')[] => {
    const navyse = [...(ukazane && pochvaly.nove.length > 0 ? ['pochvaly' as const] : []), ...(ukazane && vyzva.nadnes ? ['vyzva' as const] : []), ...(ukazane && zahradka.Obsah ? ['zahradka' as const] : []), ...(ukazane && [...zdroje.values()].every((z) => !z.svoje) ? ['zaciatok' as const] : [])]
    const zaDneskom = vidno[0]?.id === 'dnes' ? 1 : 0
    return [...vidno.slice(0, zaDneskom), ...navyse, ...vidno.slice(zaDneskom)]
  })

  /** Šírka stĺpca sa ráta v písme, takže pri dvojnásobnom je aj na počítači stĺpcov menej. */
  let sirka = $state(0)
  const kolko = $derived(sirka === 0 ? 1 : Math.min(3, Math.max(1, Math.floor(sirka / (18 * parseFloat(getComputedStyle(document.documentElement).fontSize))))))
</script>

<div class="stlpce" bind:clientWidth={sirka}>
  {#each doStlpcov(karty, kolko) as stlpec, i (i)}
    <div>
      {#each stlpec as p (typeof p === 'string' ? p : p.id)}
        {#if p === 'zaciatok'}<Zaciatok />{:else if p === 'pochvaly'}<pochvaly.Obsah pochvaly={pochvaly.nove} zavri={pochvaly.zavri} />{:else if p === 'vyzva'}<vyzva.Obsah {...vyzva.nadnes!} otvor={vyzva.otvor} />{:else if p === 'zahradka'}<zahradka.Obsah />{:else}<p.Obsah zdroj={zdroje.get(p.id)!} {spolocne} nazov={p.nazov(htxt())} />{/if}
      {/each}
    </div>
  {/each}
</div>
{#if ukazane}{@render children()}{/if}

<style>
  .stlpce {
    display: flex;
    gap: var(--m-4);
    align-items: flex-start;
  }
  .stlpce > div {
    display: grid;
    flex: 1 1 0;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    min-width: 0;
  }
  .stlpce :global(section) {
    overflow: hidden;
  }
  .stlpce :global(section > h2:first-child) {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: calc(var(--rv) + 8px) var(--m-4) 4px var(--vnutro);
  }
  /* Riadok s ikonou (`.riadok`) má čiaru vlastnú. */
  .stlpce :global(section > ul > li:not(:last-child, :has(> .riadok))) {
    border-bottom: 1px solid var(--linka);
  }
</style>
