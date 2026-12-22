<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Znak aplikácie: zošit so štítkom a fajkou. Berie si farbu zvoleného vzhľadu; súbor ikony je v public/ikona.svg. -->
<script lang="ts">
  let { velkost = 40 }: { velkost?: number } = $props()
</script>

<svg width={velkost} height={velkost} viewBox="0 0 512 512" aria-hidden="true">
  <rect class="obalka" width="512" height="512" rx="116" />
  <path class="chrbat" d="M116 0h-4C50 0 0 50 0 116v280c0 66 50 116 112 116h4z" />
  <rect class="stitok" x="172" y="112" width="268" height="288" rx="36" />
  <path class="fajka" d="m240 262 46 48 88-108" />
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
  .obalka {
    fill: var(--pero);
  }
  .chrbat {
    fill: oklch(15% 0.01 260 / 0.28);
  }
  .stitok {
    fill: var(--na-pere);
  }
  .fajka {
    fill: none;
    stroke: var(--pero);
    stroke-width: 40;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
