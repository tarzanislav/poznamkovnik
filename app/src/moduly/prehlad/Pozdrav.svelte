<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrázok pri pozdrave: maľovaná kresba pozdrav-<čas>.webp (rano, den, vecer, noc, sviatok, oslava). Kým niektorá chýba,
     ukáže sa najbližšia iná, a keď nie je žiadna, farebná dlaždica s dennou dobou. Stačí ju vložiť do priečinka obrazky. -->
<script lang="ts" module>
  const KRESBY = import.meta.glob<string>('../../obrazky/pozdrav-*.webp', { eager: true, query: '?url', import: 'default' })
</script>

<script lang="ts">
  import { ulozNaNeskor } from '../../lib/pismo'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { hodina, sviatok, oslava }: { hodina: number; sviatok: boolean; /** Dnes má niekto z blízkych svoj deň. */ oslava: boolean } = $props()

  /** Rovnaké hranice má slovo pozdravu (texty/prehlad). */
  const cas = $derived(hodina >= 5 && hodina < 9 ? 'rano' : hodina >= 9 && hodina < 18 ? 'den' : 'vecer')
  const kresba = $derived([oslava && 'oslava', sviatok && 'sviatok', (hodina >= 22 || hodina < 5) && 'noc', cas].map((x) => KRESBY[`../../obrazky/pozdrav-${x}.webp`]).find(Boolean))
  let chyba = $state<string>()
</script>

{#if kresba && chyba !== kresba}
  <img src={kresba} alt="" decoding="async" onload={() => ulozNaNeskor(kresba)} onerror={() => (chyba = kresba)} />
{:else}
  <ZnakCasti cast={cas} obraz="blok-{cas}" velkost={56} />
{/if}

<style>
  img {
    flex: none;
    width: clamp(56px, 26%, 104px);
    aspect-ratio: 1;
    object-fit: contain;
  }
</style>
