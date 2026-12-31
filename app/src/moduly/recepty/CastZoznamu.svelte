<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna časť zoznamu receptov: nadpis s počtom, karty a pod nimi „Ukázať všetky“, keď ich je viac. -->
<script lang="ts" generics="T extends { readonly id: string }">
  import type { Snippet } from 'svelte'
  import Kresba from '../../prvky/Kresba.svelte'

  let {
    id,
    uroven,
    nadpis,
    cast,
    spolu,
    recepty,
    zoZbierky = false,
    vsetky,
    karta,
  }: {
    id: string
    uroven: 2 | 3
    /** Chýba, keď je na obrazovke jediný zoznam a nadpis by len opakoval nadpis stránky. */
    nadpis?: string | undefined
    /** Časť podľa kategorie.ts; má pri nadpise obrázok. */
    cast?: string | undefined
    /** Koľko ich je v časti; `recepty` sú len tie, čo sa majú vykresliť. */
    spolu: number
    recepty: readonly T[]
    zoZbierky?: boolean
    /** Chýba, keď sú na obrazovke všetky. */
    vsetky?: { readonly text: string; readonly otvor: () => void } | undefined
    karta: Snippet<[T]>
  } = $props()
</script>

{#snippet text()}{#if cast}<i aria-hidden="true"><Kresba meno="cast-{cast.replace('_', '-')}" velkost={36} /></i>{/if}{nadpis} <span>{spolu}</span>{/snippet}
<!-- Dve vetvy namiesto svelte:element: ten by pridal kilobajt a pol do prvej obrazovky. -->
{#if nadpis && uroven === 2}<h2 {id} class="nadpis-casti" tabindex="-1">{@render text()}</h2>
{:else if nadpis}<h3 {id} class="nadpis-casti" tabindex="-1">{@render text()}</h3>{/if}
<ul class="karty" class:zo-zbierky={zoZbierky}>
  {#each recepty as r (r.id)}<li>{@render karta(r)}</li>{/each}
</ul>
{#if vsetky}<button class="tl vsetky" aria-label={`${vsetky.text}: ${nadpis}`} onclick={vsetky.otvor}>{vsetky.text}</button>{/if}

<style>
  .nadpis-casti {
    margin: var(--m-4) 0 var(--m-2);
    font-size: min(var(--p-4), 7.4vw);
  }
  h3.nadpis-casti {
    margin-top: var(--m-5);
  }
  /* Prvá časť patrí k nadpisu „Moje recepty“ alebo „Zbierka receptov“ hneď nad ňou. */
  :global(h2) + h3.nadpis-casti {
    margin-top: 0;
  }
  /* Obrázok nezvýši riadok nadpisu a pri veľkom písme na malom telefóne ustúpi slovám. */
  i {
    display: inline-block;
    margin: -4px 8px -4px 0;
    vertical-align: middle;
  }
  @container zoznam-receptov (width < 17rem) {
    i {
      display: none;
    }
  }
  span {
    margin-left: 4px;
    color: var(--text-3);
    font-weight: 500;
  }
  .karty {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
    gap: 10px;
  }
  li {
    display: grid;
  }
  .vsetky {
    width: 100%;
    margin-top: 10px;
  }
  @media (min-width: 900px) {
    .vsetky {
      width: auto;
    }
  }
</style>
