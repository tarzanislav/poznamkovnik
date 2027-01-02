<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tlačidlá volania. Odkaz `tel:` len otvorí telefón s číslom, zavolá až človek. -->
<script lang="ts">
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import { htxt } from '../texty.svelte'
  import { cislaVolania } from './logika'

  let { velke = false, nereaguje }: { velke?: boolean; /** Tlačidlo na oživovanie, stále po ruke. */ nereaguje?: { text: string; klik: () => void } | undefined } = $props()
  const cisla = $derived(cislaVolania(vzhlad.teraz.jazyk))
</script>

<div class="volanie" class:velke>
  {#each cisla as c (c)}<a href="tel:{c}" class:druhe={c === '155'} aria-label={htxt().prvapomoc.zavolat(c)}><svg width={velke ? 28 : 21} viewBox="0 0 24 24" aria-hidden="true"><path d="M7.600 3.400 9.900 8.500 7.700 10.500c1.100 2.400 2.900 4.300 5.700 5.700l2-2.300 5.200 2.300c0 2.700-2 4.600-4.700 4.500C9.300 20.300 3.600 14.600 3.200 8.100 3.100 5.400 5 3.400 7.600 3.400Z" /></svg><span>{#if velke}{htxt().prvapomoc.zavolatSlovo}{/if} <b class="cisla">{c}</b></span></a>{/each}
  {#if nereaguje}<button type="button" onclick={nereaguje.klik}>{nereaguje.text}</button>{/if}
</div>

<style>
  .volanie {
    display: flex;
    gap: 8px;
  }
  a {
    --v: #c9212f;
    display: flex;
    flex: 1;
    gap: 8px;
    align-items: center;
    justify-content: center;
    min-height: 46px;
    padding: 4px 12px;
    border-radius: 14px;
    background: linear-gradient(color-mix(in oklab, var(--v) 88%, #fff), var(--v) 55%, color-mix(in oklab, var(--v) 88%, #000));
    box-shadow:
      inset 0 1px 0 oklch(100% 0 0 / 0.3),
      var(--tien-2);
    color: #fff;
    font-size: var(--p-3);
    font-weight: 600;
    line-height: 1.1;
    text-align: center;
    text-decoration: none;
  }
  button {
    flex: 1.15;
    min-width: 0;
    min-height: 46px;
    padding: 4px 8px;
    border: 2px solid #8a5200;
    border-radius: 14px;
    background: #ffcf4a;
    color: #3b2400;
    font-size: min(var(--p-2), 4.2vw);
    font-weight: 720;
    line-height: 1.1;
    hyphens: auto;
    overflow-wrap: anywhere;
  }
  a:active,
  button:active {
    transform: translateY(1px);
  }
  .druhe {
    --v: #1f5ea6;
  }
  svg {
    flex: none;
    fill: currentColor;
  }
  b {
    font-size: 1.25em;
    font-weight: 780;
  }
  .velke {
    flex-wrap: wrap;
  }
  .velke a {
    flex: 1 1 130px;
    min-height: 74px;
    border-radius: 20px;
    font-size: var(--p-4);
  }
</style>
