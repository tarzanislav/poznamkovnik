<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Cestička úloh, ktorá sa kľukatí okienkom: kde je hotovo, je nálepka, inde číslo. Úlohu ukáže ten, kto cestičku použil. -->
<script lang="ts">
  import type { Miesto } from '../../../lib/vyzvy'
  import Nalepka from './Nalepka.svelte'
  import { vtxt } from './texty.svelte'

  let { cesta, rada, odkryte, vybrane, vyber }: { cesta: readonly Miesto[]; rada: string | undefined; /** Úlohy, ktoré si človek odkryl dopredu. */ odkryte: ReadonlySet<string>; vybrane: string | undefined; vyber: (id: string) => void } = $props()

  let sirka = $state(0)
  /** Miesto rastie s písmom, aby sa doň číslo zmestilo; aspoň štvoro vedľa seba, na úzkom telefóne s veľkým písmom troje. */
  const pismo = $derived(sirka === 0 ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize))
  const uzol = $derived(Math.min(Math.max(58, pismo * 2.7), Math.max(48, sirka / 3 - 10)))
  const stlpcov = $derived(Math.max(3, Math.min(7, Math.floor(sirka / (uzol * 1.25)))))
  const riadok = $derived(uzol * 1.42)
  const body = $derived(
    cesta.map((_, i) => {
      const r = Math.floor(i / stlpcov)
      const c = r % 2 === 0 ? i % stlpcov : stlpcov - 1 - (i % stlpcov)
      return { x: ((c + 0.5) * sirka) / stlpcov, y: uzol * 0.72 + r * riadok + Math.sin(i * 1.9) * uzol * 0.13, r }
    }),
  )
  const vyska = $derived(uzol * 1.44 + Math.floor((cesta.length - 1) / stlpcov) * riadok)
  const useky = $derived(
    body.slice(1).map((b, i) => {
      const a = body[i]!
      if (a.r === b.r) return `M${a.x} ${a.y}C${(a.x + b.x) / 2} ${a.y} ${(a.x + b.x) / 2} ${b.y} ${b.x} ${b.y}`
      const von = a.r % 2 === 0 ? sirka - 2 : 2
      return `M${a.x} ${a.y}C${von} ${a.y} ${von} ${b.y} ${b.x} ${b.y}`
    }),
  )
  const stav = (m: Miesto): string => {
    const nalepka = m.nalepka === undefined ? '' : `, ${vtxt().nalepka}: ${(vtxt().nalepky as Record<string, string>)[m.nalepka] ?? '★'}`
    return m.nalepka !== undefined ? vtxt().stav.hotova + nalepka : m.id === rada ? vtxt().stav.naRade : odkryte.has(m.id) ? '' : vtxt().stav.zakryta
  }
</script>

<div class="cesticka" bind:clientWidth={sirka} style:height="{vyska}px" style:--uzol="{uzol}px">
  {#if sirka > 0}
    <svg width={sirka} height={vyska} aria-hidden="true">
      {#each useky as d, i (i)}<path {d} class:hotovy={cesta[i]!.nalepka !== undefined} />{/each}
    </svg>
    <ol aria-label={vtxt().cesticka}>
      {#each cesta as m, i (m.id)}
        <li style:left="{body[i]!.x}px" style:top="{body[i]!.y}px">
          <button class:hotove={m.nalepka !== undefined} class:rada={m.id === rada} aria-pressed={vybrane === m.id} aria-label={[vtxt().uloha(i + 1), stav(m)].filter(Boolean).join(', ')} onclick={() => vyber(m.id)}>
            {#if m.nalepka !== undefined}{#key m.nalepka}<Nalepka id={m.nalepka} miesto={m.id} />{/key}{:else}{i + 1}{/if}
          </button>
        </li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  .cesticka {
    position: relative;
    min-height: 90px;
  }
  svg {
    position: absolute;
    inset: 0;
  }
  path {
    fill: none;
    stroke: var(--linka);
    stroke-width: 6;
    stroke-dasharray: 0.1 13;
    stroke-linecap: round;
  }
  .hotovy {
    stroke: var(--f-paska);
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    position: absolute;
    width: var(--uzol);
    height: var(--uzol);
    transform: translate(-50%, -50%);
  }
  button {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 2px solid var(--linka);
    border-radius: 50%;
    background: var(--papier);
    color: var(--text-2);
    font-size: 1.05rem;
    font-weight: 650;
  }
  .rada {
    border: 3px solid var(--pero);
    background: var(--pero-jemne);
    color: var(--text);
  }
  .hotove {
    padding: 2px;
    border-color: transparent;
    background: none;
  }
  [aria-pressed='true'] {
    box-shadow: 0 0 0 3px var(--papier), 0 0 0 6px var(--pero);
  }
  button:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 7px;
  }
</style>
