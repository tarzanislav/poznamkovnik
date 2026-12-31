<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľovaný symbol odkazu, súboru alebo kartičky. Bielosivé dostanú farbu: pod obrázkom je plocha orezaná tým istým obrázkom a obrázok sa na ňu vynásobí (0024). -->
<script lang="ts">
  import { jeNaZafarbenie, jeSymbol } from '../lib/symboly'
  import { SUBORY_SYMBOLOV } from '../lib/symboly-subory'

  let { meno, farba = 7 }: { /** Neznáme meno (z novšej verzie) sa ukáže ako obyčajný odkaz. */ meno: string | undefined; /** 0–7 */ farba?: number } = $props()
  const platne = $derived(jeSymbol(meno) ? meno : 'glob')
  const subor = $derived(SUBORY_SYMBOLOV[platne])
</script>

<span class="symbol pastel{farba}" aria-hidden="true">
  {#if jeNaZafarbenie(platne)}<i style:mask-image="url({subor})"></i>{/if}
  <img src={subor} alt="" loading="lazy" decoding="async" draggable="false" class:nasob={jeNaZafarbenie(platne)} />
</span>

<style>
  .symbol {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 1;
    isolation: isolate;
  }
  i,
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  i {
    background: var(--f-symbol);
    mask: center / contain no-repeat;
  }
  img {
    object-fit: contain;
  }
  .nasob {
    mix-blend-mode: multiply;
  }
</style>
