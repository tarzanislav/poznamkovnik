<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pár papierikov, ktoré vyletia okolo novej nálepky. Kto má v zariadení vypnuté pohyby, ich neuvidí. -->
<script lang="ts">
  let { kolko = 14 }: { kolko?: number } = $props()
  const papieriky = $derived(Array.from({ length: kolko }, (_, i) => ({ uhol: (360 / kolko) * i + (i % 3) * 9, dalej: 74 + ((i * 37) % 46), farba: i % 7, cas: (i * 53) % 120 })))
</script>

<span class="oslava" aria-hidden="true">
  {#each papieriky as p, i (i)}<i class="pastel{p.farba}" style:--uhol="{p.uhol}deg" style:--dalej="{p.dalej}%" style:animation-delay="{p.cas}ms"></i>{/each}
</span>

<style>
  .oslava {
    position: absolute;
    inset: 0;
    display: none;
    pointer-events: none;
  }
  i {
    position: absolute;
    inset: 0;
    opacity: 0;
    animation: vylet calc(var(--pohyb) * 4) cubic-bezier(0.16, 0.8, 0.4, 1) both;
  }
  i::before {
    position: absolute;
    top: calc(50% - 5px);
    left: calc(50% - 4px);
    width: 8px;
    height: 10px;
    border-radius: 3px;
    background: var(--f-symbol);
    content: '';
  }
  i:nth-child(3n)::before {
    height: 8px;
    border-radius: 50%;
  }
  @media (prefers-reduced-motion: no-preference) {
    .oslava {
      display: block;
    }
  }
  @keyframes vylet {
    0% {
      opacity: 0;
      transform: rotate(var(--uhol)) translateY(-20%);
    }
    25% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: rotate(var(--uhol)) translateY(calc(-1 * var(--dalej)));
    }
  }
</style>
