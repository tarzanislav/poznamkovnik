<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Poznámka na zozname: na okraji dátum, vpravo názov a začiatok textu. -->
<script lang="ts">
  import type { Poznamka, Stitok, VysledokHladania } from '@poznamkovnik/jadro'
  import { datum, naOkraj } from '../../lib/cas'
  import { useky } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { nahlad } from './logika'
  import MalaFotka from './MalaFotka.svelte'

  let {
    poznamka,
    teraz,
    stitky,
    rodinna,
    otvorena,
    dotaz = '',
    najdene,
    otvor,
  }: {
    poznamka: Poznamka
    teraz: number
    stitky: ReadonlyMap<string, Stitok>
    rodinna: boolean
    otvorena: boolean
    dotaz?: string
    najdene?: VysledokHladania
    otvor: (klavesou: boolean) => void
  } = $props()

  const n = $derived(nahlad(poznamka, txt()))
  const riadky = $derived(najdene?.uryvok ? [{ druh: 'text' as const, text: najdene.uryvok.replace(/\s+/g, ' ') }] : n.riadky)
  const menovky = $derived(poznamka.stitky.map((id) => stitky.get(id)).filter((s) => s !== undefined))
</script>

{#snippet oznacene(text: string)}
  {#if dotaz}{#each useky(text, dotaz) as u, i (i)}{#if u.zhoda}<mark>{u.text}</mark>{:else}{u.text}{/if}{/each}{:else}{text}{/if}
{/snippet}

<button class="riadok" class:otvorena class:sFotkou={poznamka.prilohy.length > 0} aria-current={otvorena || undefined} data-poznamka={poznamka.id} onclick={(e) => otvor(e.detail === 0)}>
  <span class="okraj">
    <time datetime={new Date(poznamka.upravene).toISOString()} title={datum(poznamka.upravene, txt())}>{naOkraj(poznamka.upravene, teraz, txt())}</time>
    {#if poznamka.pripnuta}<span class="pripnute"><Ikona meno="pripnute" velkost={18} /><span class="len-citacka">{txt().poznamky.pripnute}</span></span>{/if}
  </span>
  <span class="obsah">
    <span class="nazov">{@render oznacene(n.nazov)}</span>
    {#each riadky as r, i (i)}
      <span class="ukazka" class:hotovo={r.druh === 'hotovo'}>
        {#if r.druh === 'caka' || r.druh === 'hotovo'}<i class="stvorcek" class:plny={r.druh === 'hotovo'}></i>{:else if r.druh === 'bod'}<i class="bodka"></i>{/if}
        <span>{@render oznacene(r.text)}</span>
      </span>
    {/each}
    {#if rodinna || menovky.length > 0}
      <span class="menovky">
        {#if rodinna}<span class="menovka"><Ikona meno="rodina" velkost={16} />{poznamka.okruh === 'dospeli' ? txt().poznamky.lenDospeli : txt().poznamky.rodinne}</span>{/if}
        {#each menovky as s (s.id)}<span class="menovka"><Ikona meno="stitok" velkost={15} />{s.nazov}</span>{/each}
      </span>
    {/if}
  </span>
  {#if poznamka.prilohy[0]}<span class="fotka"><span class="len-citacka">{txt().poznamky.sFotkou}</span><MalaFotka id={poznamka.prilohy[0]} poznamka={poznamka.id} strana={52} /></span>{/if}
</button>

<style>
  .riadok {
    align-items: stretch;
    /* Pri veľkom písme je čas širší než okraj; stĺpec sa roztiahne podľa neho, aby neprešiel cez názov. */
    grid-template-columns: minmax(var(--okraj), max-content) minmax(0, 1fr);
  }
  .riadok.sFotkou {
    grid-template-columns: minmax(var(--okraj), max-content) minmax(0, 1fr) auto;
  }
  .riadok.otvorena {
    background: var(--pero-jemne);
  }
  .okraj {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    padding: calc(var(--rv) + 7px) 6px 0 0;
    color: var(--text-3);
    font-size: var(--p-1);
    font-weight: 550;
    line-height: 1.3;
    white-space: nowrap;
  }
  /* Na sfarbenej ploche otvorenej poznámky by bol dátum v noci slabo čitateľný. */
  .otvorena .okraj {
    color: var(--text-2);
  }
  .pripnute {
    color: var(--pero);
  }
  .fotka {
    align-self: center;
    margin-right: var(--m-4);
  }
  .riadok > .obsah {
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    gap: 1px;
    min-height: var(--riadok-2);
    padding: calc(var(--rv) + 2px) var(--m-4) calc(var(--rv) + 3px) 0;
  }
  .nazov {
    display: -webkit-box;
    overflow: hidden;
    font-weight: 620;
    line-height: 1.27;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow-wrap: anywhere;
  }
  .ukazka {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    color: var(--text-2);
    font-size: var(--p-2);
    line-height: 1.35;
  }
  .ukazka span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ukazka.hotovo span {
    color: var(--text-3);
    text-decoration: line-through;
  }
  .stvorcek {
    flex: none;
    width: 12px;
    height: 12px;
    border: 1.6px solid var(--obrys);
    border-radius: 3px;
  }
  .stvorcek.plny {
    border-color: var(--pero);
    background: var(--pero);
  }
  .bodka {
    flex: none;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--text-3);
  }
  .menovky {
    display: flex;
    flex-wrap: wrap;
    gap: 4px var(--m-3);
    margin-top: 5px;
  }
  .menovka {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--text-3);
    font-size: var(--p-1);
    font-weight: 550;
    line-height: 1.4;
  }
</style>
