<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- QR kód. Vždy tmavý na bielom, aj v noci – opačné farby niektoré fotoaparáty neprečítajú. -->
<script lang="ts">
  import { mriezkaQr } from './qr'

  let { text, popis }: { text: string; popis: string } = $props()

  const mriezka = $derived(mriezkaQr(text) ?? [])
  const cesta = $derived(
    mriezka.flatMap((riadok, y) => riadok.flatMap((plny, x) => (plny ? [`M${x} ${y}h1v1h-1z`] : []))).join(''),
  )
</script>

<svg viewBox="0 0 {mriezka.length} {mriezka.length}" role="img" aria-label={popis} shape-rendering="crispEdges">
  <rect width="100%" height="100%" fill="#fff" />
  <path d={cesta} fill="#0c1324" />
</svg>

<style>
  svg {
    display: block;
    width: min(290px, 100%);
    margin: 0 auto;
    border-radius: 12px;
  }
</style>
