<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Malý obrázok suroviny: drevo, kameň, chlieb, minca a človek. -->
<script lang="ts">
  import type { Surovina } from './logika'
  let { co, v = 24 }: { co: Surovina | 'ludia'; v?: number } = $props()
  const uid = $props.id()
</script>

<svg width={v} height={v} viewBox="0 0 24 24" aria-hidden="true">
  {#if co === 'drevo'}
    <defs><linearGradient id="{uid}a" x2="0" y2="1"><stop stop-color="#b98050" /><stop offset="1" stop-color="#6b4226" /></linearGradient></defs>
    <path d="M7.6 4.2 19.4 2.6a4 4 0 0 1 1 7.800L8.800 13Z" fill="url(#{uid}a)" />
    <path d="M6.200 11.600 18 10a4.400 4.400 0 0 1 1.200 8.700L7.400 21.200Z" fill="url(#{uid}a)" />
    <ellipse cx="7.800" cy="8.600" rx="3.300" ry="4.400" fill="#e9c795" stroke="#8a5a34" stroke-width="1.200" />
    <ellipse cx="6.500" cy="16.400" rx="3.700" ry="4.900" fill="#f0d2a4" stroke="#8a5a34" stroke-width="1.200" />
    <ellipse cx="6.500" cy="16.400" rx="1.700" ry="2.400" fill="none" stroke="#b98050" stroke-width="1" />
  {:else if co === 'kamen'}
    <defs><linearGradient id="{uid}b" x2="1" y2="1"><stop stop-color="#e2ddd5" /><stop offset="1" stop-color="#a8a1a0" /></linearGradient></defs>
    <path d="M3 13.600 7.200 6l7.400-2.200 6 5.800.8 7.200-5.200 4H6.600Z" fill="url(#{uid}b)" />
    <path d="m14.600 3.800 6 5.800.8 7.200-5.200 4-1.700-7.200Z" fill="#8c8695" />
    <path d="m7.200 6 7.400-2.200-.1 9.800-7-1.200Z" fill="#f2eee8" />
  {:else if co === 'jedlo'}
    <defs><linearGradient id="{uid}c" x2="0" y2="1"><stop stop-color="#f6c26a" /><stop offset="1" stop-color="#c47a2c" /></linearGradient></defs>
    <path d="M2.600 13.400C2.600 8.400 7 5.400 12 5.400s9.400 3 9.400 8c0 3.700-2.200 5.400-4 5.400H6.600c-1.800 0-4-1.700-4-5.400Z" fill="url(#{uid}c)" />
    <path d="M7.400 8.200c1.400.8 2.200 2.300 2.300 4M11.700 7.200c1.400 1 2.200 2.700 2.300 4.600M16 8.200c1.200.9 1.900 2.200 2.100 3.800" stroke="#fbe2ac" stroke-width="1.700" stroke-linecap="round" fill="none" />
  {:else if co === 'mince'}
    <circle cx="12" cy="12" r="9.400" fill="#d9951f" />
    <circle cx="12" cy="11.400" r="9" fill="#ffd257" />
    <circle cx="12" cy="11.400" r="6.300" fill="none" stroke="#e0a02c" stroke-width="1.300" />
    <path d="M12 7.200 13.300 10l3 .3-2.300 2 .7 3-2.700-1.600-2.700 1.600.7-3-2.300-2 3-.3Z" fill="#e0a02c" />
  {:else}
    <circle cx="12" cy="7.600" r="4.300" fill="#f3c49c" />
    <path d="M7.600 7.200c-.3-3.300 1.700-5 4.400-5s4.700 1.700 4.400 5c-1.400-.4-2-1.400-2.400-2.500-1.400 1.400-3.800 2.200-6.400 2.500Z" fill="#7a4a2c" />
    <path d="M4 21.400c0-5 3.300-8 8-8s8 3 8 8Z" fill="#3f9a86" />
    <path d="M9.400 13.700 12 16.600l2.600-2.900Z" fill="#fffaf0" />
  {/if}
</svg>

<style>
  svg {
    flex: none;
    display: block;
    filter: var(--cf);
  }
</style>
