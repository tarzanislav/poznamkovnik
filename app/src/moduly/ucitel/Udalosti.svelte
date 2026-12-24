<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Porady, rodičovské združenia, dozory a akcie. Sú to obyčajné pripomienky; tu sú len vybrané podľa názvu. -->
<script lang="ts">
  import type { Clen, Pripomienka } from '@poznamkovnik/jadro'
  import { chod } from '../../lib/cesta.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import OknoPripomienky from '../pripomienky/OknoPripomienky.svelte'
  import Riadok from '../pripomienky/Riadok.svelte'
  import { utxt } from './texty.svelte'
  import { DRUHY_UDALOSTI } from './udaje'

  let { udalosti, clenovia, teraz }: { udalosti: readonly Pripomienka[]; clenovia: readonly Clen[]; teraz: number } = $props()

  const NAJVIAC = 5
  const t = $derived(utxt().udalosti)
  let okno = $state.raw<{ nova: string } | { id: string }>()
  const otvorena = $derived.by(() => {
    const o = okno
    return o && 'id' in o ? udalosti.find((p) => p.id === o.id) : undefined
  })
  const zavri = () => (okno = undefined)
</script>

<section class="harok" aria-label={t.nadpis}>
  <h2>{t.nadpis}</h2>
  <div class="nove" role="group" aria-label={t.nova}>
    {#each DRUHY_UDALOSTI as d (d)}<button class="tl" data-udalost={d} onclick={() => (okno = { nova: t.druhy[d] })}><Ikona meno="plus" velkost={18} />{t.druhy[d]}</button>{/each}
  </div>
  {#if udalosti.length > 0}
    <ul>{#each udalosti.slice(0, NAJVIAC) as p (p.id)}<li><Riadok uloha={p} {clenovia} {teraz} otvor={() => (okno = { id: p.id })} /></li>{/each}</ul>
    {#if udalosti.length > NAJVIAC}<button class="tl tiche siroke" onclick={() => chod('pripomienky')}>{t.vsetky}</button>{/if}
  {/if}
  <p class="male sukromie"><Ikona meno="zamok" velkost={20} /><span>{t.sukromie}</span></p>
</section>

{#if otvorena}
  {#key otvorena.id}<OknoPripomienky pripomienka={otvorena} {clenovia} {zavri} />{/key}
{:else if okno && 'nova' in okno}
  <OknoPripomienky predloha={{ nazov: okno.nova }} {clenovia} {zavri} />
{/if}

<style>
  .nove {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 4px var(--m-4) var(--m-3);
  }
  .nove .tl {
    padding: 6px 14px 6px 10px;
    font-size: var(--p-2);
  }
  li {
    border-top: 1px solid var(--linka);
  }
  .siroke {
    min-height: 52px;
    border-top: 1px solid var(--linka);
    border-radius: 0;
  }
  .sukromie {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    padding: 10px var(--m-4) 12px;
    border-top: 1px solid var(--linka);
    color: var(--text-2);
  }
</style>
