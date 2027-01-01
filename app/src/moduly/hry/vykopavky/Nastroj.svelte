<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kladivko a štetec: maľované, keď prídu, dovtedy kreslené. -->
<script lang="ts">
  import { obrazokHry } from '../obrazky'

  let { druh }: { druh: 'kladivko' | 'stetec' } = $props()
  const u = $props.id()
  const maluj = $derived(obrazokHry(`nalez-${druh}`))
</script>

{#if maluj}<img src={maluj} alt="" draggable="false" />
{:else}
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="{u}-d" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stop-color="#f0b878" /><stop offset="0.5" stop-color="#c07c42" /><stop offset="1" stop-color="#7c4620" /></linearGradient>
      <linearGradient id="{u}-k" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#f4f8fb" /><stop offset="0.45" stop-color="#a9b6c0" /><stop offset="1" stop-color="#5a6872" /></linearGradient>
      <linearGradient id="{u}-s" x1="0" y1="0" x2="1" y2="0.8"><stop offset="0" stop-color="#fff0c8" /><stop offset="0.6" stop-color="#e0b468" /><stop offset="1" stop-color="#a87430" /></linearGradient>
    </defs>
    {#if druh === 'kladivko'}
      <g transform="rotate(38 50 50)">
        <path d="M45 34h10l2 54q0 6 -7 6t-7 -6Z" fill="url(#{u}-d)" /><path d="M46 62h9M45.500 68h10M45.300 74h10.400" stroke="#5c3216" stroke-width="1.600" opacity="0.5" />
        <path d="M22 18Q24 13 30 13H60Q74 14 88 27Q74 26 62 33H30Q24 33 22 28Z" fill="url(#{u}-k)" /><path d="M25 17Q27 15.500 31 15.500H60" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.9" />
        <rect x="42" y="12" width="16" height="23" rx="3" fill="#7d8b95" /><path d="M44 14v19" stroke="#dfe8ee" stroke-width="2" opacity="0.8" />
      </g>
    {:else}
      <g transform="rotate(38 50 50)">
        <path d="M44 4q6 -4 12 0l3 38h-18Z" fill="url(#{u}-d)" /><path d="M46.500 6l-2 34" stroke="#ffe3bc" stroke-width="2" opacity="0.8" stroke-linecap="round" />
        <path d="M34 42h32l2 14h-36Z" fill="url(#{u}-k)" /><path d="M33 47h34M32.600 51.500h35" stroke="#4c5962" stroke-width="1.400" opacity="0.6" />
        <path d="M32 56h36q5 18 2 36q-6 -4 -10 2q-6 -5 -10 1q-5 -6 -10 -1q-5 -6 -10 -2q-3 -18 2 -36Z" fill="url(#{u}-s)" /><path d="M39 60q-3 16 -1 28M47 60q-1 16 0 30M55 60q1 16 0 29M62 60q3 14 2 26" stroke="#8d5f22" stroke-width="1.600" fill="none" opacity="0.55" />
      </g>
    {/if}
  </svg>
{/if}

<style>
  img,
  svg {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
</style>
