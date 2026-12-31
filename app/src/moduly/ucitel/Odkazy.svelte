<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odkazy na vzdelávacie zdroje: hľadanie, oblasť a krátky vlastný opis. Obsah stránok sa nepreberá. -->
<script lang="ts">
  import { spat } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Kde from './Kde.svelte'
  import type { KrajinaSkoly } from './skola'
  import { overeneDna } from './slovom'
  import { jazykUdajov, utxt, zUdajov } from './texty.svelte'
  import { najdiOdkazy, OBLASTI_ODKAZOV, ODKAZY, type OblastOdkazu } from './udaje'

  let { krajina }: { krajina: KrajinaSkoly } = $props()

  const t = $derived(utxt().odkazy)
  const j = $derived(jazykUdajov())
  let hladane = $state('')
  let oblast = $state<OblastOdkazu>()
  const najdene = $derived(najdiOdkazy(hladane, oblast, krajina, j, t))
</script>

<div class="posun">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => spat('ucitel')}><Ikona meno="dozadu" /></button>
    <h1>{t.nadpis}</h1>
  </header>
  <input class="pole" type="search" bind:value={hladane} placeholder={t.hladat} aria-label={t.hladat} autocomplete="off" />
  <div class="oblasti">
    <button aria-pressed={oblast === undefined} onclick={() => (oblast = undefined)}>{t.vsetko}</button>
    {#each OBLASTI_ODKAZOV as o (o)}<button aria-pressed={oblast === o} onclick={() => (oblast = o)}>{t.oblasti[o]}</button>{/each}
  </div>
  {#if najdene.length > 0}
    <ul>
      {#each najdene as o (o.id)}
        <li>
          <a class="harok" href={o.url} target="_blank" rel="noopener noreferrer" data-odkaz={o.id}>
            <span class="nazov"><span>{zUdajov(o.nazov)}</span><Ikona meno="von" velkost={18} /></span>
            <span>{zUdajov(o[j])}</span>
            <span class="male"><Kde url={o.url} />{#if o.jazyk !== j}{' '}· {t.jazyky[o.jazyk]}{/if}</span>
          </a>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="harok nic" aria-live="polite">{t.nic}</p>
  {/if}
  <p class="harok male pata">{t.von} {utxt().platnost.odkazy(overeneDna(ODKAZY.overene, txt()))}</p>
</div>

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-width: 0;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    min-height: var(--dotyk);
    margin-left: -10px;
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
    font-size: min(var(--p-5), 9vw);
  }
  /* Na telefóne sú v jednom riadku, ktorý sa posúva; odkazy tak nezačínajú až v polovici obrazovky. */
  .oblasti {
    display: flex;
    gap: 8px;
    margin: var(--m-3) calc(-1 * var(--kraj) - var(--vpravo)) var(--m-3) calc(-1 * var(--kraj) - var(--vlavo));
    padding: 4px calc(var(--kraj) + var(--vpravo)) 4px calc(var(--kraj) + var(--vlavo));
    overflow-x: auto;
    scrollbar-width: none;
  }
  .oblasti button {
    flex: none;
    min-height: var(--dotyk);
    padding: 6px 14px;
    border: 0;
    border-radius: 999px;
    background: var(--papier);
    font-weight: 550;
    line-height: 1.2;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .oblasti [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
    gap: 10px;
  }
  li,
  li a {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  li a {
    align-content: start;
    gap: 3px;
    padding: 12px var(--m-4);
    color: var(--text);
    line-height: 1.4;
    text-decoration: none;
  }
  .nazov {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: space-between;
    color: var(--pero);
    /* Pri dvojnásobnom písme sa na úzky telefón musí zmestiť celé „pedagogických“. */
    font-size: min(1em, 8vw);
    font-weight: 620;
  }
  .nazov > span {
    min-width: 0;
  }
  .nazov > :global(svg) {
    flex: none;
  }
  .male {
    color: var(--text-2);
  }
  .nic,
  .pata {
    padding: var(--m-3) var(--m-4);
  }
  .pata {
    margin-top: var(--m-3);
  }
  @media (hover: hover) {
    /* Tónovaný papier má farbu plochy pod ním, karta by akoby zmizla. */
    li a:hover {
      box-shadow: inset 0 0 0 2px var(--pero);
    }
  }
  @media (min-width: 900px) {
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 1080px;
    }
    .oblasti {
      flex-wrap: wrap;
      margin: var(--m-3) 0;
      padding: 0;
      overflow: visible;
    }
    .pole {
      max-width: 30rem;
    }
  }
</style>
