<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Znak aplikácie: obálka zošita so štítkom, červeným okrajom a fajkou perom. Zhodný s public/ikona.svg. -->
<script lang="ts">
  let { velkost = 40 }: { velkost?: number } = $props()
</script>

<svg width={velkost} height={velkost} viewBox="0 0 512 512" aria-hidden="true">
  <rect width="512" height="512" rx="116" fill="#2a4bb5"/>
  <path d="M116 0h-4C50 0 0 50 0 116v280c0 66 50 116 112 116h4z" fill="#1d3687"/>
  <rect x="164" y="104" width="284" height="304" rx="20" fill="#fff"/>
  <path d="M226 104v304" stroke="#f0828a" stroke-width="12"/>
  <path d="m262 268 48 50 96-118" fill="none" stroke="#17233f" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/>
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>
