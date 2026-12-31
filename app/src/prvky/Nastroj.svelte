<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Maľovaný obrázok pri riadku v Nastaveniach a oknách: nástroj (kresba-nastroj-<meno>) alebo symbol zo zásoby symbolov.
     Vedľa vždy stojí slovo. Na malé ovládacie tlačidlá nepatrí, tam ostávajú čiarové ikony. -->
<script lang="ts">
  import Ikona from './Ikona.svelte'
  import type { MenoIkony } from './ikony'
  import Kresba from './Kresba.svelte'
  import Symbol from './Symbol.svelte'

  let { meno, symbol, farba = 7, ikona = 'info', velkost = 32 }: { meno?: string; symbol?: string; /** Farba bielosivého symbolu. */ farba?: number; /** Zastúpi obrázok, ktorý ešte nie je v zariadení. */ ikona?: MenoIkony; velkost?: number } = $props()
</script>

<span class="nastroj" style:--n="{velkost}px" aria-hidden="true">
  {#if symbol}<Symbol meno={symbol} {farba} />{:else}<Kresba meno="nastroj-{meno}" {velkost}>{#snippet inak()}<Ikona meno={ikona} />{/snippet}</Kresba>{/if}
</span>

<style>
  .nastroj {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--n);
    height: var(--n);
  }
  :global([data-farba='klasik']) .nastroj {
    filter: grayscale(1);
  }
</style>
