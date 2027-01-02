<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odkaz, súbor alebo fotka: symbol, pod ním názov a malým, kam naozaj vedie. V úzkom mieste je to riadok (rozloženie určuje rodič cez `.dlazdice`). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import Symbol from './Symbol.svelte'

  let {
    nazov,
    popis,
    symbol,
    farba,
    obrazok,
    cely = false,
    href,
    klik,
    navyse,
  }: { nazov: string; popis: string; symbol?: string | undefined; farba?: number | undefined; /** Fotka namiesto symbolu. */ obrazok?: string | undefined; /** Maľovaný obrázok aplikácie sa na rozdiel od fotky neoreže. */ cely?: boolean; href?: string; klik?: () => void; /** Tlačidlo na úpravu. */ navyse?: Snippet } = $props()
</script>

{#snippet obsah()}
  {#if obrazok}<img class="fotka" class:cely src={obrazok} alt="" draggable="false" />{:else}<span class="znak"><Symbol meno={symbol} {farba} /></span>{/if}
  <span class="slova"><b>{nazov}</b><small>{popis}</small></span>
{/snippet}

<li class="dlazdica">
  {#if href}
    <!-- E-mail a telefón otvorí zariadenie samo, prázdna karta by po nich ostala visieť. -->
    <a {href} target={/^https?:/.test(href) ? '_blank' : undefined} rel="noopener noreferrer" title={href}>{@render obsah()}</a>
  {:else}
    <button onclick={klik}>{@render obsah()}</button>
  {/if}
  {@render navyse?.()}
</li>

<style>
  .dlazdica {
    position: relative;
    display: grid;
    min-width: 0;
  }
  a,
  button {
    display: grid;
    align-content: start;
    justify-items: center;
    gap: 2px;
    min-width: 0;
    padding: 6px 4px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--text);
    text-align: center;
    text-decoration: none;
    -webkit-user-drag: none;
  }
  a:hover,
  button:hover {
    background: var(--papier-2);
  }
  a:active,
  button:active {
    background: var(--stlacene, var(--papier-2));
  }
  a:focus-visible,
  button:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: -2px;
  }
  .znak {
    display: block;
    width: var(--velkost-znaku, 60px);
  }
  .fotka {
    width: calc(var(--velkost-znaku, 60px) + 12px);
    height: var(--velkost-znaku, 60px);
    border-radius: 9px;
    object-fit: cover;
  }
  .slova {
    display: grid;
    width: 100%;
    min-width: 0;
  }
  b {
    display: -webkit-box;
    overflow: hidden;
    font-weight: 620;
    line-height: 1.18;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  /* Kam odkaz vedie, musí byť vidno do konca: „banka.sk.podvod.example“ by odrezané klamalo (0024). */
  small {
    color: var(--text-2);
    font-size: 0.82em;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .fotka.cely {
    border-radius: 0;
    object-fit: contain;
  }
</style>
