<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Krížik modrou a krúžok červenou pastelkou; `kresli` ich nakreslí ťahom. Dva posunuté ťahy pôsobia ako ceruzka. -->
<script lang="ts">
  let { f, pootoc = 0, kresli = false }: { f: number; pootoc?: number; kresli?: boolean } = $props()
</script>

<svg viewBox="0 0 24 24" class:kresli class:kruzok={f < 0} style:transform="rotate({pootoc}deg)" aria-hidden="true">
  {#if f > 0}
    <path pathLength="1" d="M5.2 5.4C9.5 9 14.2 14 18.9 18.8" /><path class="druha" pathLength="1" d="M18.7 5C14.3 9.7 9.8 14.4 5 18.9" />
    <path class="tenka" pathLength="1" d="M6 4.9C10 9 14.8 13.2 19.3 18" /><path class="tenka druha" pathLength="1" d="M19.2 5.7C15 9.9 10.3 14.9 5.8 19.3" />
  {:else}
    <path pathLength="1" d="M13.2 4.7C8.5 4.2 4.9 7.7 4.9 12.2s3.4 7.3 7.3 7.2 7.2-3.3 7-7.5-3.2-7-6.9-7.2" /><path class="tenka" pathLength="1" d="M12 5.3C8 5.5 5.6 8.5 5.7 12.3s3 6.4 6.7 6.3 6-3 6-6.6-2.9-6.3-6.9-6.5" />
  {/if}
</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  path {
    fill: none;
    stroke: #2f6fd0;
    stroke-width: 3.1;
    stroke-linecap: round;
    stroke-dasharray: 1;
    opacity: 0.86;
  }
  .kruzok path {
    stroke: #dc3f4b;
  }
  path.tenka {
    stroke-width: 1.2;
    opacity: 0.55;
  }
  .kresli path {
    animation: tahaj calc(var(--pohyb) * 0.83) ease-out backwards;
  }
  .kresli .druha {
    animation-delay: 130ms;
  }
  .kresli.kruzok path {
    animation-duration: calc(var(--pohyb) * 1.4);
  }
  @keyframes tahaj {
    from {
      stroke-dashoffset: 1;
    }
  }
</style>
