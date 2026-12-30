<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prázdna obrazovka: maľovaný obrázok a jedna veta, čo urobiť. Bez obrázka (a bez internetu) je na jeho mieste otvorený zošit. Myšlienka komponentu z projektu Kometa (MIT), kresba vlastná. -->
<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    nadpis,
    text,
    obraz,
    uroven = 'h2',
    children,
  }: {
    nadpis: string
    text?: string
    /** Kresba zo skupiny `prazdne`. */
    obraz?: string
    /** Samostatná obrazovka nemá iný nadpis, tam je to `h1`. */
    uroven?: 'h1' | 'h2'
    children?: Snippet
  } = $props()
</script>

<div class="prazdne">
  {#if obraz}
    <div class="obraz">{#await import('./Kresba.svelte') then { default: Kresba }}<Kresba meno="prazdne-{obraz}" velkost={150} scena inak={zosit} />{:catch}{@render zosit()}{/await}</div>
  {:else}{@render zosit()}{/if}
  <svelte:element this={uroven} class="nadpis">{nadpis}</svelte:element>
  {#if text}<p>{text}</p>{/if}
  {@render children?.()}
</div>

{#snippet zosit()}
  <svg viewBox="0 0 160 104" aria-hidden="true">
    <path class="list" d="M80 22C64 12 36 10 14 15v72c22-5 50-3 66 7V22Z" />
    <path class="list" d="M80 22c16-10 44-12 66-7v72c-22-5-50-3-66 7V22Z" />
    <path class="linky" d="M40 32c12-.6 23 .9 32 4M40 46c12-.6 23 .9 32 4M40 60c12-.6 23 .9 32 4M104 33c12-3 22-3.800 34-3.300M104 47c12-3 22-3.800 34-3.300" />
    <path class="zapis" d="M103 66c4-7 8-7 7 0-.8 5 3 5 6-1 3-6 7-5 6 0-.7 4 3 4 6 0s6-4 10-3" />
  </svg>
{/snippet}

<style>
  .prazdne {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--m-2);
    max-width: 340px;
    margin: 0 auto;
    padding: var(--m-6) var(--m-4);
    text-align: center;
  }
  .nadpis {
    font-size: min(var(--p-4), 10.4vw);
    font-weight: 620;
    letter-spacing: -0.008em;
    text-wrap: wrap;
  }
  /* Miesto je dané vopred, aby text pod obrázkom neposkočil. */
  .obraz {
    display: grid;
    place-items: center;
    height: 150px;
    margin-bottom: var(--m-2);
  }
  .obraz svg {
    margin: 0;
  }
  svg {
    width: 168px;
    margin-bottom: var(--m-2);
  }
  path {
    fill: none;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .list {
    fill: var(--papier);
    stroke: var(--linka);
  }
  .linky {
    stroke: var(--linka);
  }
  .zapis {
    stroke: var(--pero);
    stroke-width: 3;
  }
  p {
    color: var(--text-2);
  }
</style>
