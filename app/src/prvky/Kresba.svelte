<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľovaná kresba na priehľadnom pozadí: znak oddelenia, kategórie, dňa či termínu a obrázok prázdnej obrazovky. Je to
     ozdoba, vedľa vždy stojí slovo a čítačka ju preskočí. Bez internetu ostane jej miesto prázdne alebo naň príde `inak`. -->
<script lang="ts" module>
  const SUBORY = import.meta.glob<string>('../obrazky/kresba-*.webp', { eager: true, query: '?url', import: 'default' })
  /** Adresa kresby pre toho, kto ju kreslí sám (hry). */
  export const suborKresby = (meno: string): string | undefined => SUBORY[`../obrazky/kresba-${meno}.webp`]
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'
  import { ulozNaNeskor } from '../lib/pismo'

  let { meno, velkost = 36, scena = false, inak }: { /** Skupina a id, napríklad `nakup-ovocie`. */ meno: string; velkost?: number; /** Väčší obrázok, širší než vyšší. */ scena?: boolean; inak?: Snippet } = $props()
  const subor = $derived(suborKresby(meno))
  let chyba = $state<string>()
</script>

{#if subor && chyba !== subor}
  <img class="kresba" class:scena src={subor} alt="" width={velkost} height={velkost} style:--k="{velkost}px" loading={scena ? 'eager' : 'lazy'} decoding="async" onload={() => ulozNaNeskor(subor)} onerror={() => (chyba = subor)} />
{:else if inak}
  {@render inak()}
{:else}
  <span class="kresba" style:--k="{velkost}px"></span>
{/if}

<style>
  .kresba {
    display: block;
    flex: none;
    width: var(--k);
    height: var(--k);
    object-fit: contain;
  }
  .scena {
    width: auto;
    max-width: 100%;
  }
  /* Čiernobiely vzhľad je naozaj čiernobiely. */
  :global([data-farba='klasik']) .kresba {
    filter: grayscale(1);
  }
</style>
