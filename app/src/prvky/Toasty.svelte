<!-- SPDX-License-Identifier: MPL-2.0
     Podľa projektu Kometa, © 2026 tarzanislav, licencia MIT (ui/src/components/Toasty.svelte). -->
<script lang="ts">
  import { vrchneOkno } from '../lib/okna.svelte'
  import { oznamy, podrzToast, pustToast, type Toast, zavriToast } from '../lib/toasty.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import Ikona from './Ikona.svelte'

  let miesto: HTMLElement
  let toasty: HTMLElement

  // Pod otvoreným oknom by oznam nebolo vidieť, nedalo by sa naň ťuknúť a čítačka by ho neprečítala.
  $effect(() => {
    const kam = vrchneOkno() ?? miesto
    if (toasty.parentElement !== kam) kam.append(toasty)
  })
</script>

{#snippet toast(t: Toast)}
  <div class="toast" class:chyba={t.druh === 'chyba'} role="presentation" onpointerenter={() => podrzToast(t.id)} onpointerleave={() => pustToast(t.id)} onfocusin={() => podrzToast(t.id)} onfocusout={() => pustToast(t.id)}>
    {#if t.druh === 'chyba'}<Ikona meno="pozor" velkost={22} />{/if}
    <!-- Percentá len pre oči: čítačka by inak čítala každú zmenu. Text povie, čo sa deje. -->
    <p>{t.text}{#if t.podiel !== undefined}&nbsp;<span class="podiel" aria-hidden="true">{Math.floor(t.podiel * 100)} %</span>{/if}</p>
    {#if t.akcia}
      <button
        class="akcia"
        onclick={() => {
          t.akcia?.spusti()
          zavriToast(t.id)
        }}>{t.akcia.text}</button
      >
    {/if}
    {#if t.podiel !== undefined}<i class="ciara" aria-hidden="true" style:width="{t.podiel * 100}%"></i>{/if}
    <button class="zavri" aria-label={txt().spolocne.zavrietOznam} onclick={() => zavriToast(t.id)}><Ikona meno="zavriet" velkost={18} /></button>
  </div>
{/snippet}

<div class="miesto" bind:this={miesto}>
  <div class="toasty netlacit" class:v-okne={vrchneOkno() !== undefined} bind:this={toasty}>
    <!-- Čítačka ohlási, čo do oblasti pribudne: bežný oznam počká, chyba nie. Každý oznam je len v jednej z nich, takže ho prečíta raz. -->
    <div aria-live="polite">{#each oznamy.vsetky.filter((t) => t.druh !== 'chyba') as t (t.id)}{@render toast(t)}{/each}</div>
    <div aria-live="assertive">{#each oznamy.vsetky.filter((t) => t.druh === 'chyba') as t (t.id)}{@render toast(t)}{/each}</div>
  </div>
</div>

<style>
  .miesto {
    display: contents;
  }
  .toasty > div {
    display: contents;
  }
  .toasty {
    position: fixed;
    right: 0;
    bottom: calc(var(--nad-listou, 0px) + var(--dole) + var(--m-3) + var(--klavesnica, 0px));
    left: 0;
    z-index: 50;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--m-2);
    padding: 0 var(--m-3);
    pointer-events: none;
  }
  /* Okno na telefóne vychádza zdola a tlačidlá má dole, preto je v ňom oznam hore. */
  .v-okne {
    top: calc(var(--hore) + var(--m-3));
    bottom: auto;
  }
  .toast {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    width: min(440px, 100%);
    min-height: 52px;
    padding: 4px 4px 4px var(--m-4);
    border-radius: 14px;
    background: var(--opak);
    color: var(--na-opaku);
    box-shadow: var(--tien-2);
    pointer-events: auto;
    animation: prilet var(--pohyb) var(--krivka);
  }
  p {
    flex: 1;
    min-width: 0;
    font-size: var(--p-2);
    font-weight: 500;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .podiel {
    font-variant-numeric: tabular-nums;
  }
  .ciara {
    position: absolute;
    bottom: 0;
    left: 0;
    height: 3px;
    background: currentColor;
    transition: width var(--pohyb) linear;
  }
  .toast button {
    display: grid;
    flex: none;
    place-items: center;
    min-width: var(--dotyk);
    min-height: var(--dotyk);
    border: 0;
    border-radius: 10px;
    background: none;
    color: inherit;
  }
  .toast > :global(svg) {
    flex: none;
    margin-right: 10px;
  }
  .toast .akcia {
    padding: 0 var(--m-3);
    text-decoration: underline;
    text-underline-offset: 4px;
    font-weight: 620;
    font-size: var(--p-2);
  }
  .toast button:focus-visible {
    outline-color: currentColor;
  }
  .chyba {
    background: var(--chyba);
    color: var(--papier);
  }
  @keyframes prilet {
    from {
      opacity: 0;
      transform: translateY(16px);
    }
  }
  @media (min-width: 900px) {
    .toasty {
      align-items: flex-end;
      padding-right: var(--m-5);
    }
  }
</style>
