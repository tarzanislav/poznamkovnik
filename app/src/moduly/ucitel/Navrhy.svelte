<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úlohy, ktoré sa v tomto čase školského roka zvyknú robiť. Pripomienkou sa stanú, až keď na ne človek ťukne. -->
<script lang="ts">
  import type { Datum } from '@poznamkovnik/jadro'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { denSMenom } from './slovom'
  import { jazykUdajov, utxt } from './texty.svelte'
  import { denUlohy, type UlohaSkoly } from './udaje'
  import { pripomen, skryNavrh } from './ukony'

  let { navrhy, dnes, skryte }: { navrhy: readonly UlohaSkoly[]; dnes: Datum; skryte: readonly string[] } = $props()
  const t = $derived(utxt().navrhy)
  const j = $derived(jazykUdajov())
</script>

<section class="harok" aria-label={t.nadpis}>
  <h2>{t.nadpis}</h2>
  <p class="male text">{t.text}</p>
  <ul>
    {#each navrhy as u (u.id)}
      <li data-navrh={u.id}>
        <span class="telo"><span class="nazov">{u[j]}</span><span class="male">{t.den(denSMenom(denUlohy(u, dnes), txt(), ptxt()))}</span></span>
        <span class="tlacidla">
          <button class="tl-ikona pridat" aria-label={t.pridat(u[j])} title={t.pridat(u[j])} onclick={() => void pripomen(u[j], denUlohy(u, dnes))}><Ikona meno="plus" /></button>
          <button class="tl-ikona" aria-label={t.nechcem(u[j])} title={t.nechcem(u[j])} onclick={() => void skryNavrh(u.id, skryte)}><Ikona meno="zavriet" velkost={20} /></button>
        </span>
      </li>
    {/each}
  </ul>
</section>

<style>
  .text {
    padding: 0 var(--m-4) var(--m-2);
    color: var(--text-2);
  }
  li {
    display: flex;
    align-items: center;
    padding: 6px 6px 6px var(--m-4);
    border-top: 1px solid var(--linka);
  }
  .telo {
    display: grid;
    flex: 1;
    min-width: 0;
  }
  .nazov {
    font-weight: 550;
    line-height: 1.35;
  }
  .telo .male {
    color: var(--text-2);
  }
  .tlacidla {
    display: flex;
    flex: none;
  }
  .pridat {
    color: var(--pero);
  }
</style>
