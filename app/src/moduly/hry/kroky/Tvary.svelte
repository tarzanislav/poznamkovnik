<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vykreslí kresbu rady (tvary.ts). Význam nesie text kroku vedľa, pre čítačku je kresba ozdoba. -->
<script lang="ts">
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import type { Podklad } from './malba'
  import type { Tvar } from './tvary'

  let { tvary, pod, nad, zrkadlovo = false, zive = true, vyrez = '0 0 320 220' }: { tvary: readonly Tvar[]; pod?: Podklad | undefined; nad?: Podklad | undefined; zrkadlovo?: boolean; /** Šípky sa hýbu; na kartičkách v zozname stoja, aby sa nekreslilo naprázdno. */ zive?: boolean; vyrez?: string } = $props()

  // Značky jednotiek v kresbe sú medzinárodné, azbuka má vlastné.
  const idVyrezu = $props.id()
  const AZBUKOU: Readonly<Record<string, string>> = { s: 'с', min: 'мин', h: 'ч', cm: 'см' }
  const napis = (t: string) => (vzhlad.teraz.jazyk === 'ru' ? t.replace(/(?<=\d )(?:min|cm|s|h)$/, (j) => AZBUKOU[j]!) : t)
</script>

<svg viewBox={vyrez} aria-hidden="true" focusable="false">
  <g transform={zrkadlovo ? 'translate(320 0) scale(-1 1)' : undefined}>
    {#if pod}<image href={pod.src} x={pod.x} y={pod.y} width={pod.w} height={pod.h} preserveAspectRatio="none" />{/if}
    {#each tvary as t, i (i)}
      {#if t.t !== undefined}<g transform={t.m}><text x={zrkadlovo ? -(t.x ?? 0) : t.x} y={t.y} font-size={t.v} fill={t.f} class:zlava={t.zlava} transform={zrkadlovo ? 'scale(-1 1)' : undefined}>{napis(t.t)}</text></g>
      {:else}<path d={t.d} fill={t.f ?? 'none'} stroke={t.s} stroke-width={t.w} opacity={t.o} stroke-dasharray={t.c} transform={t.m} class={zive ? t.hybe : undefined} class:ostre={t.ostre} class:sipka={zive && t.smer} style:--x={t.smer && `${t.smer[0]}px`} style:--y={t.smer && `${t.smer[1]}px`} />{/if}
    {/each}
    {#if nad}<clipPath id={idVyrezu}><path d={nad.vyrez} /></clipPath><image href={nad.src} x={nad.x} y={nad.y} width={nad.w} height={nad.h} preserveAspectRatio="none" clip-path="url(#{idVyrezu})" />{/if}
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
  .zlava {
    font-weight: 600;
    text-anchor: start;
  }
  @media (prefers-reduced-motion: no-preference) {
    .sipka {
      animation: sipka calc(var(--pohyb) * 5) ease-in-out infinite;
    }
    .blika {
      animation: blika calc(var(--pohyb) * 7) ease-in-out infinite;
    }
  }
  @keyframes sipka {
    50% {
      translate: var(--x) var(--y);
    }
  }
  @keyframes blika {
    50% {
      opacity: 0.35;
    }
  }
</style>
