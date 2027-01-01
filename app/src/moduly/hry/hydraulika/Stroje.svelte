<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pumpa s tlakomerom a nádrž na olej pod potrubím. Ručička ukazuje skutočný tlak, hladina skutočný zvyšok oleja. -->
<script lang="ts">
  import { malba } from './obrazky'

  let { pumpa, nadrz, tlak, hladina, ide, u }: { /** prípojka */ pumpa: readonly [number, number]; nadrz: readonly [number, number]; /** v baroch */ tlak: number; /** 0 až 1 */ hladina: number; ide: boolean; u: string } = $props()
  const M = malba.adresa
  // Stred farebného oblúka je nad osou ručičky, preto sa jej uhol počíta z bodu na oblúku. Zelená siaha do 90, žltá do 210 barov.
  const naObluku = $derived(((-110 + Math.min(1, tlak / 300) * 220) * Math.PI) / 180)
  const rucicka = $derived((Math.atan2(70 * Math.sin(naObluku), 70 * Math.cos(naObluku) + 21) * 180) / Math.PI)
</script>

{#snippet rura(d: string)}
  <path {d} fill="none" stroke="#12263a" stroke-width="20" /><path {d} fill="none" stroke="#2f6da8" stroke-width="15" /><path {d} fill="none" stroke="#fff" stroke-width="3" opacity="0.4" transform="translate(-3 0)" />
{/snippet}

{#if malba.je}
  <g transform="translate({pumpa[0]} {pumpa[1]})">
    {@render rura('M0 0V36')}<path d="M31 62V80H-26" fill="none" stroke="#8a5f1c" stroke-width="8" stroke-linejoin="round" /><path d="M31 62V80H-26" fill="none" stroke="#e0aa45" stroke-width="4.500" stroke-linejoin="round" />
    <g filter="url(#{u}-tien)"><image href={M.pumpa} x="-61.800" y="12.900" width="70.100" height="81" /><image href={M.tlakomer} x="9.400" y="16" width="44" height="51.500" /></g>
    <g class="rucka" class:ide><image href={M.rucka} x="-81.300" y="10" width="46.100" height="62.100" /></g>
    <g transform="translate(31 42) rotate({rucicka})"><image href={M.rucicka} x="-4.100" y="-15" width="8.500" height="19.400" /></g>
  </g>
  <g transform="translate({nadrz[0]} {nadrz[1]})">
    {@render rura('M0 0V34')}
    <rect x="-40" y="32" width="80" height="52" fill="#dfeaef" />
    <svg x="-39" y="33" width="78" height="50"><image href={M.olej} y={49 - 44 * hladina} width="78" height="53" preserveAspectRatio="none" /></svg>
    <path d="M-30 38-36 56M-20 37-32 76" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity="0.5" />
    <g filter="url(#{u}-tien)"><image href={M.nadrz} x="-49" y="23" width="98" height="67.800" /></g>
  </g>
{:else}
  <g transform="translate({pumpa[0]} {pumpa[1]})">
    <path d="M0 0V24" stroke="#2a5d93" stroke-width="18" /><g filter="url(#{u}-tien)"><rect x="-50" y="20" width="100" height="66" rx="16" fill="url(#{u}-valec)" stroke="#274b6d" stroke-width="1.500" /><rect x="-43" y="26" width="86" height="8" rx="4" fill="#fff" opacity="0.4" /></g>
    <circle cx="-22" cy="56" r="19" fill="#fffdf6" stroke="url(#{u}-mosadz)" stroke-width="5" /><path d="M-22 56V43" stroke="#d8303c" stroke-width="3.500" stroke-linecap="round" transform="rotate({-120 + Math.min(1, tlak / 300) * 240} -22 56)" /><circle cx="-22" cy="56" r="3" fill="#27333d" />
    <g class="motor" class:ide><circle cx="24" cy="56" r="18" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="1.500" /><path d="M24 42V70M10 56H38" stroke="#7a4f14" stroke-width="5" stroke-linecap="round" /></g>
  </g>
  <g transform="translate({nadrz[0]} {nadrz[1]})">
    <path d="M0 0V34" stroke="#2a5d93" stroke-width="18" /><g filter="url(#{u}-tien)"><rect x="-52" y="22" width="104" height="66" rx="12" fill="#e6f2f8" stroke="#8fa9b8" stroke-width="3" /></g>
    <rect x="-48" y={84 - 54 * hladina} width="96" height={54 * hladina} rx="8" fill="#f2a93b" /><path d="M-44 {84 - 54 * hladina}H44" stroke="#ffe0a3" stroke-width="4" stroke-linecap="round" /><path d="M-42 30V76" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.7" />
  </g>
{/if}

<style>
  .rucka {
    transform-origin: -42.6px 17.7px;
  }
  .motor {
    transform-origin: 24px 56px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .rucka.ide {
      animation: pumpuj calc(var(--pohyb) * 2.2) ease-in-out infinite alternate;
    }
    .motor.ide {
      animation: toc calc(var(--pohyb) * 4) linear infinite;
    }
  }
  @keyframes pumpuj {
    to {
      transform: rotate(26deg);
    }
  }
  @keyframes toc {
    to {
      transform: rotate(360deg);
    }
  }
</style>
