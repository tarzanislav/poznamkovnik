<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Znak aplikácie: obálka zošita so štítkom, červeným okrajom a fajkou perom. Zhodný s public/ikona.svg. -->
<script lang="ts">
  let { velkost = 40 }: { velkost?: number } = $props()
</script>

<svg width={velkost} height={velkost} viewBox="0 0 512 512" aria-hidden="true">
  <rect width="512" height="512" rx="116" fill="#2a4bb5" />
  <rect x="104" y="112" width="304" height="288" rx="22" fill="#fff" />
  <path d="M184 112v288" stroke="#ee7b83" stroke-width="13" />
  <path d="m150 262 72 74L382 150" fill="none" stroke="#17233f" stroke-width="50" stroke-linecap="round" stroke-linejoin="round" />
  <path d="m150 262 72 74L382 150" fill="none" stroke="#ffd83d" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" />
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>
