<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Sedem stĺpcov pod papierom: riadok nastavení danej časti, pod ním dvanásť pasteliek, dúha a výmena sady. -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { htxt } from '../texty.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { DUHA, farba as odtien, SADY, type Sada, V_SADE } from './farby'

  let { sada, farba, noc, zmena, nastavenia }: { sada: Sada; farba: number; noc: boolean; zmena: (z: { readonly sada?: Sada; readonly farba?: number }) => void; nastavenia: Snippet } = $props()

  const t = $derived(htxt().tvorive)
  const poradie = $derived(SADY.indexOf(sada))
  const dalsia = $derived((poradie + 1) % SADY.length)
  const vyber = (f: number) => {
    pripravZvuky()
    zahraj('vyber')
    zmena({ farba: f })
  }
  /** Nová sada nechá vybranú pastelku na tom istom mieste. */
  const vymen = () => {
    zahraj('otoc')
    zmena({ sada: SADY[dalsia]!, ...(farba === DUHA ? {} : { farba: dalsia * V_SADE + ((farba - 1) % V_SADE) + 1 }) })
  }
</script>

{#snippet pastelka(i: number)}
  {@const f = poradie * V_SADE + i + 1}
  <button type="button" class="pastelka" style:--b={odtien(f, noc)} aria-pressed={farba === f} aria-label={t.farby[`f${i === 11 ? 11 + poradie : i}` as keyof typeof t.farby]} onclick={() => vyber(f)}><span></span></button>
{/snippet}

<div class="paleta harok">
  {@render nastavenia()}
  {#each { length: 6 } as _, i (i)}{@render pastelka(i)}{/each}
  <button type="button" class="pastelka duha" aria-pressed={farba === DUHA} aria-label={t.duha} onclick={() => vyber(DUHA)}><span></span></button>
  {#each { length: 6 } as _, i (i)}{@render pastelka(i + 6)}{/each}
  <button type="button" class="sada" aria-label={t.sada(t.sady[sada], t.sady[SADY[dalsia]!])} onclick={vymen}>
    <svg viewBox="0 0 36 36" aria-hidden="true">
      {#each [[18, 11.5, 1], [11.5, 23, 8], [24.5, 23, 4]] as const as [x, y, f] (f)}<circle cx={x} cy={y} r="7.6" fill={odtien(dalsia * V_SADE + f, noc)} />{/each}
    </svg>
  </button>
</div>

<style>
  .paleta {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    grid-auto-rows: clamp(44px, 7.6cqh, 54px);
    padding: 5px 0;
    border-radius: 20px;
    box-shadow: var(--hrana), var(--tien-1);
  }
  .paleta :global(button) {
    display: grid;
    place-items: center;
    min-width: 0;
    min-height: 44px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 14px;
    background: none;
    background-clip: padding-box;
    color: var(--text-2);
  }
  .paleta :global(button:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: -2px;
  }
  /* Zapnutá voľba v riadku nastavení. */
  .paleta :global(.volba[aria-pressed='true']) {
    background: var(--pero-jemne) padding-box;
    box-shadow: inset 0 0 0 2px var(--pero);
    color: var(--text);
  }
  .pastelka span {
    width: clamp(34px, 5.4cqh, 38px);
    height: clamp(34px, 5.4cqh, 38px);
    border-radius: 50%;
    background: radial-gradient(circle at 34% 26%, oklch(100% 0 0 / 0.42), transparent 46%), var(--b);
    box-shadow:
      inset 0 0 0 1px oklch(0% 0 0 / 0.14),
      0 2px 4px oklch(0% 0 0 / 0.2);
    forced-color-adjust: none;
    transition: transform var(--rychlo) var(--krivka);
  }
  .duha span {
    background:
      radial-gradient(circle at 34% 26%, oklch(100% 0 0 / 0.42), transparent 46%),
      conic-gradient(#f0526b, #f59331, #ecc92c, #57bf5f, #2cb5c9, #5b7cf0, #b061e0, #f0526b);
  }
  .pastelka[aria-pressed='true'] span {
    box-shadow:
      0 0 0 3px var(--papier),
      0 0 0 6px var(--text);
    transform: scale(0.86);
  }
  .sada svg {
    width: 38px;
    height: 38px;
    filter: drop-shadow(0 1px 2px oklch(0% 0 0 / 0.22));
  }
  @media (prefers-reduced-motion: reduce) {
    .pastelka span {
      transition: none;
    }
  }
</style>
