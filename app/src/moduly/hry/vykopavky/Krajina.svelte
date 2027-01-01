<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresba krajiny na celú plochu rodiča; orezáva sa zhora, zem ostáva. Pohyb je pomalý a pri obmedzenom pohybe stojí. -->
<script lang="ts">
  import { type IdKrajiny, krajina, povrch } from './krajiny'

  let { id, cela = false }: { id: IdKrajiny | 'povrch'; cela?: boolean } = $props()
  const u = $props.id()
</script>

<svg viewBox="0 0 800 500" preserveAspectRatio="{cela ? 'xMidYMid' : 'xMidYMax'} slice" aria-hidden="true">{@html id === 'povrch' ? povrch(u) : krajina(id, u)}</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  svg :global(.k-vazka) {
    animation: vznasa calc(var(--pohyb) * 20.8) ease-in-out infinite;
  }
  svg :global(.k-bubliny) {
    animation: stupa calc(var(--pohyb) * 29.2) linear infinite;
  }
  svg :global(.k-luce) {
    animation: blika calc(var(--pohyb) * 37.5) ease-in-out infinite;
  }
  svg :global(.k-lava) {
    animation: blika calc(var(--pohyb) * 16.7) ease-in-out infinite;
  }
  @keyframes vznasa {
    50% {
      transform: translate(26px, -20px);
    }
  }
  @keyframes stupa {
    from {
      opacity: 0;
      transform: translateY(60px);
    }
    30% {
      opacity: 0.8;
    }
    to {
      opacity: 0;
      transform: translateY(-190px);
    }
  }
  @keyframes blika {
    50% {
      opacity: 0.72;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    svg :global(*) {
      animation-name: none !important;
    }
  }
</style>
