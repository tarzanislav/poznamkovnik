<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- QR alebo čiarový kód na čítanie druhým telefónom či pokladňou. Vždy čierny na bielom, aj v noci. -->
<script lang="ts">
  import type { TypKodu } from '@poznamkovnik/jadro'
  import Qr from '../rodina/Qr.svelte'
  import { mriezkaQr } from '../rodina/qr'
  import { ciary } from './kody'
  import { natxt } from './texty.svelte'

  let { text, typ, popis }: { text: string; typ: TypKodu; popis: string } = $props()

  const kod = $derived(typ === 'qr' ? undefined : ciary(text, typ))
  const sirka = $derived((kod ?? []).reduce((a, b) => a + b, 0))
  const cesta = $derived.by(() => {
    let x = 0
    return (kod ?? []).map((s, i) => ((x += s), i % 2 === 0 ? `M${x - s} 0h${s}v1h-${s}z` : '')).join('')
  })
</script>

{#if kod}
  <div class="ciarovy">
    <!-- Okraj desiatich čiarok po stranách čítačka potrebuje, aby našla začiatok. -->
    <svg viewBox="-10 0 {sirka + 20} 1" preserveAspectRatio="none" role="img" aria-label={popis} shape-rendering="crispEdges"><path d={cesta} fill="#000" /></svg>
    <span class="cisla">{text}</span>
  </div>
{:else if mriezkaQr(text)}
  <Qr {text} {popis} />
{:else}
  <p class="ciarovy">{natxt().dlhyKod}</p>
{/if}

<style>
  .ciarovy {
    display: grid;
    gap: 6px;
    width: 100%;
    padding: 14px 6px 10px;
    border-radius: 12px;
    background: #fff;
    color: #111;
    text-align: center;
    overflow-wrap: anywhere;
  }
  svg {
    display: block;
    width: 100%;
    height: clamp(80px, 22vmin, 220px);
  }
</style>
