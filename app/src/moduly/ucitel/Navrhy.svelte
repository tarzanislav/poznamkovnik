<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úlohy, ktoré sa v tomto čase školského roka zvyknú robiť. Pripomienkou sa stanú, až keď na ne človek ťukne. -->
<script lang="ts">
  import type { Datum } from '@poznamkovnik/jadro'
  import { tick } from 'svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { strateny, zameraj } from '../../lib/zameraj'
  import Ikona from '../../prvky/Ikona.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { denSMenom } from './slovom'
  import { jazykUdajov, utxt, zUdajov } from './texty.svelte'
  import { denUlohy, type UlohaSkoly } from './udaje'
  import { pripomen, skryNavrh } from './ukony'

  let { navrhy, dnes, skryte }: { navrhy: readonly UlohaSkoly[]; dnes: Datum; skryte: readonly string[] } = $props()
  const t = $derived(utxt().navrhy)
  const j = $derived(jazykUdajov())

  let zoznam: HTMLElement
  /** Riadok po ťuknutí zmizne; kto ide klávesnicou alebo čítačkou, pokračuje na ďalšom, po poslednom od nadpisu obrazovky. */
  async function potom(uloha: Promise<void>) {
    const obrazovka = zoznam.closest('.posun')
    await uloha
    await tick()
    if (!strateny()) return
    const kam = obrazovka?.querySelector<HTMLElement>('[data-navrh] button') ?? obrazovka?.querySelector<HTMLElement>('h1')
    if (kam) zameraj(kam)
  }
</script>

<section class="harok" aria-label={t.nadpis}>
  <h2>{t.nadpis}</h2>
  <p class="male text">{t.text}</p>
  <ul bind:this={zoznam}>
    {#each navrhy as u (u.id)}
      <li data-navrh={u.id}>
        <span class="telo"><span class="nazov">{zUdajov(u[j])}</span><span class="male">{t.den(denSMenom(denUlohy(u, dnes), txt(), ptxt()))}</span></span>
        <span class="tlacidla">
          <button class="tl-ikona pridat" aria-label={t.pridat(u[j])} title={t.pridat(u[j])} onclick={() => void potom(pripomen(u[j], denUlohy(u, dnes)))}><Ikona meno="plus" /></button>
          <button class="tl-ikona" aria-label={t.nechcem(u[j])} title={t.nechcem(u[j])} onclick={() => void potom(skryNavrh(u.id, skryte))}><Ikona meno="zavriet" velkost={20} /></button>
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
    /* Pri veľkom písme prejdú tlačidlá pod text, aby sa slová nelámali. */
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    padding: 6px 6px 6px var(--m-4);
    border-top: 1px solid var(--linka);
  }
  .telo {
    display: grid;
    flex: 1 1 10rem;
    grid-template-columns: minmax(0, 1fr);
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
