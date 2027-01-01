<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vykreslí kresbu rady (tvary.ts). Význam nesie text kroku vedľa, pre čítačku je kresba ozdoba. -->
<script lang="ts">
  import type { Tvar } from './tvary'

  let { tvary, zrkadlovo = false, vyrez = '0 0 320 220' }: { tvary: readonly Tvar[]; zrkadlovo?: boolean; vyrez?: string } = $props()
</script>

<svg viewBox={vyrez} aria-hidden="true" focusable="false">
  <g transform={zrkadlovo ? 'translate(320 0) scale(-1 1)' : undefined}>
    {#each tvary as t, i (i)}
      {#if t.t !== undefined}<g transform={t.m}><text x={zrkadlovo ? -(t.x ?? 0) : t.x} y={t.y} font-size={t.v} fill={t.f} transform={zrkadlovo ? 'scale(-1 1)' : undefined}>{t.t}</text></g>
      {:else}<path d={t.d} fill={t.f ?? 'none'} stroke={t.s} stroke-width={t.w} opacity={t.o} stroke-dasharray={t.c} transform={t.m} class={t.hybe} class:ostre={t.ostre} />{/if}
    {/each}
  </g>
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  path {
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .ostre {
    stroke-linecap: butt;
    stroke-linejoin: miter;
  }
  text {
    font-weight: 750;
    text-anchor: middle;
  }
  @media (prefers-reduced-motion: no-preference) {
    .dole {
      animation: dole 1.1s ease-in-out infinite;
    }
    .blika {
      animation: blika 1.5s ease-in-out infinite;
    }
    .pulz {
      animation: blika 1.1s ease-in-out infinite;
    }
  }
  @keyframes dole {
    50% {
      translate: 0 5px;
    }
  }
  @keyframes blika {
    50% {
      opacity: 0.35;
    }
  }
</style>
