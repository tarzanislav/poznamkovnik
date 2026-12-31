<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Záver výzvy: všetky nálepky vo venci okolo jej obrázka. -->
<script lang="ts">
  import type { Karticka } from '@poznamkovnik/jadro'
  import type { Miesto } from '../../../lib/vyzvy'
  import Nalepka from './Nalepka.svelte'
  import ObrazokVyzvy from './ObrazokVyzvy.svelte'
  import Oslava from './Oslava.svelte'
  import { obsahVyzvy, vtxt } from './texty.svelte'

  let { karticka: k, cesta }: { karticka: Karticka; cesta: readonly Miesto[] } = $props()
  const nalepky = $derived(cesta.filter((m) => m.nalepka !== undefined))
  /** Šírka nálepky v percentách venca: čím ich je viac, tým sú menšie, aby sa neprekrývali. */
  const velkost = $derived(Math.min(21, (2 * Math.PI * 39.5) / Math.max(1, nalepky.length) - 0.6))
  const miesta = $derived(nalepky.map((m, i) => {
    const uhol = (2 * Math.PI * i) / nalepky.length - Math.PI / 2
    return { m, x: 50 + 39.5 * Math.cos(uhol), y: 50 + 39.5 * Math.sin(uhol) }
  }))
</script>

<div class="zaver" role="status">
  <div class="veniec pastel{k.farba ?? 2}" aria-hidden="true">
    <span class="stred"><ObrazokVyzvy id={k.vyzva} /></span>
    {#each miesta as { m, x, y }, i (m.id)}<span class="nalepka" style:left="{x}%" style:top="{y}%" style:width="{velkost}%" style:animation-delay="{i * 70}ms"><Nalepka id={m.nalepka!} miesto={m.id} /></span>{/each}
    <Oslava kolko={22} />
  </div>
  <b>{vtxt().dokoncena}</b>
  <p>{vtxt().vsetkyNalepky(nalepky.length)}</p>
  <p class="slova">{obsahVyzvy(k.vyzva)?.zaver ?? vtxt().vlastnyZaver}</p>
</div>

<style>
  .zaver {
    display: grid;
    justify-items: center;
    gap: 6px;
    text-align: center;
  }
  .veniec {
    position: relative;
    width: min(100%, 300px);
    margin-bottom: 8px;
    aspect-ratio: 1;
  }
  .veniec::before {
    position: absolute;
    inset: 10.5%;
    border-radius: 50%;
    background: var(--f-listok);
    content: '';
  }
  .stred {
    position: absolute;
    inset: 29%;
  }
  .nalepka {
    position: absolute;
    translate: -50% -50%;
  }
  b {
    font-size: var(--p-6, 1.5rem);
    font-weight: 720;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
    color: var(--text-2);
  }
  .slova {
    max-width: 24rem;
    color: var(--text);
    font-size: 1.08em;
    font-weight: 550;
    text-wrap: balance;
  }
  @media (prefers-reduced-motion: no-preference) {
    .nalepka {
      animation: pribudni calc(var(--pohyb) * 1.8) cubic-bezier(0.3, 1.6, 0.5, 1) both;
    }
  }
  @keyframes pribudni {
    from {
      opacity: 0;
      scale: 0.3;
    }
  }
</style>
