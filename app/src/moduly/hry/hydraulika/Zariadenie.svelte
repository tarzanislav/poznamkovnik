<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zariadenie nad zemou; (0, 0) je prípojka na úrovni zeme, hore je záporné y. -->
<script lang="ts">
  import { DVOJCINNE, STLPCOV, type Zariadenie } from './logika'
  import { malba } from './obrazky'

  let { z, poloha, u, popis, rozbite = false }: { z: Zariadenie; poloha: number; u: string; /** hmotnosť na závaží */ popis: string; rozbite?: boolean } = $props()
  const ZDVIH = 84
  const sirka = $derived(z.plocha <= 10 ? 17 : z.plocha <= 20 ? 25 : 35)
  const y = $derived(-96 - poloha * ZDVIH)
  const M = malba.adresa
  const uhol = $derived(poloha * 1.15)
</script>

{#snippet rura(d: string)}
  <path {d} fill="none" stroke="#12263a" stroke-width="20" /><path {d} fill="none" stroke="#2f6da8" stroke-width="15" /><path {d} fill="none" stroke="#fff" stroke-width="3" opacity="0.4" transform="translate(-3 0)" />
{/snippet}

{#if malba.je && !DVOJCINNE.has(z.typ)}
  {@render rura('M0 50V-6')}
  <image href={M.valec} x={-sirka - 4} y="-92" width={sirka * 2 + 8} height="98" preserveAspectRatio="none" />
  <!-- Tyč vychádza z otvoru valca, jej spodok zakrýva predná hrana. -->
  <path d="M{-sirka * 0.34} {y + 12}V-86.500Q0-82 {sirka * 0.34}-86.500V{y + 12}Z" fill="url(#{u}-chrom)" />
  <image href={M.hlava} x={-sirka * 0.86} y={y + 7} width={sirka * 1.72} height={sirka * 0.5} preserveAspectRatio="none" />
  <rect x={-sirka * 0.42} y="-72" width={sirka * 0.84} height="60" rx="6" fill="#1a2833" stroke="#58646f" stroke-width="3" /><rect x={-sirka * 0.42 + 1.500} y={-13.500 - 57 * poloha} width={sirka * 0.84 - 3} height={57 * poloha} rx="4" fill="#f2a93b" /><path d="M{-sirka * 0.24}-66V-20" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity="0.35" />
  <g transform="translate(0 {y}){z.x === 0 || z.x === STLPCOV - 1 ? ' scale(0.79)' : ''}">
    <image href={M.plosina} x="-62" y="-7" width="124" height="24.300" />
    {#if z.typ === 'auto'}<image href={M.auto} x="-54" y="-64" width="108" height="64.300" />
    {:else if z.typ === 'zavazie'}
      {@const w = z.kg > 1000 ? 82 : 60}
      <image href={M.bremeno} x={-w / 2} y={-w - 1} width={w} height={w} />
      <rect x={z.kg > 1000 ? -37 : -25} y={z.kg > 1000 ? -31 : -25} width={z.kg > 1000 ? 74 : 50} height="19" rx="5" fill="#fffdf6" stroke="#2b3138" stroke-width="1" /><text y={z.kg > 1000 ? -16 : -10} font-size="14.500" font-weight="750" text-anchor="middle" fill="#27333d">{popis}</text>
    {:else}<image href={rozbite ? M.vajciaRozbite : M.vajcia} x="-49" y="-50" width="98" height="50" />{/if}
  </g>
{:else if malba.je && z.typ === 'koleso'}
  {@render rura('M0 50V-20Q0-34 14-34H20M100 50V-20Q100-34 86-34H80')}
  <image href={M.tyc} x="44" y="-128" width="12" height="76" preserveAspectRatio="none" />
  <image href={M.motor} x="8" y="-77" width="84" height="84" />
  <g transform="translate(50 -128) rotate({poloha * 360})"><image href={M.vrtula} x="-68.300" y="-74" width="137" height="124.400" /></g>
{:else if malba.je}
  {@render rura('M0 50V-8M100 50V12')}
  <path d="M14 0H92V22Q53 34 14 22Z" fill="#3d93d6" /><path d="M20 8q9-5 18 0t18 0 18 0 14 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.6" />
  <image href={M.veza} x="-41" y="-99" width="54" height="102" />
  <line x1="2" y1="-70" x2={6 + 84 * Math.cos(uhol)} y2={-6 - 84 * Math.sin(uhol)} stroke="#4a4f55" stroke-width="3.500" />
  <line x1="4" y1="-22" x2={6 + 46 * Math.cos(uhol)} y2={-6 - 46 * Math.sin(uhol)} stroke="url(#{u}-chromciara)" stroke-width="9" stroke-linecap="round" /><line x1="4" y1="-22" x2={5 + 24 * Math.cos(uhol)} y2={-14 - 24 * Math.sin(uhol)} stroke="#55636f" stroke-width="16" stroke-linecap="round" />
  <g transform="translate(6 -6) rotate({(-uhol * 180) / Math.PI})"><image href={M.dosky} x="-1" y="-8" width="94" height="16" /></g>
  <circle cx="6" cy="-6" r="6" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="1.500" />
  <image href={M.pilier} x="91" y="-1" width="22" height="28" />
{:else if !DVOJCINNE.has(z.typ)}
  <path d="M0 50V-6" stroke="#2a5d93" stroke-width="18" />
  <!-- piestna tyč a valec -->
  <rect x={-sirka * 0.36} y={y + 8} width={sirka * 0.72} height={Math.max(4, -y - 14)} rx="5" fill="url(#{u}-chrom)" />
  <rect x={-sirka} y="-88" width={sirka * 2} height="90" rx="8" fill="url(#{u}-valec)" stroke="#55636f" stroke-width="1.500" />
  <rect x={-sirka - 5} y="-94" width={sirka * 2 + 10} height="13" rx="6" fill="url(#{u}-ocelzvislo)" /><rect x={-sirka - 5} y="-8" width={sirka * 2 + 10} height="13" rx="6" fill="url(#{u}-ocelzvislo)" />
  <!-- okienko, v ktorom je vidieť olej -->
  <rect x={-sirka * 0.42} y="-74" width={sirka * 0.84} height="58" rx="5" fill="#122230" /><rect x={-sirka * 0.42} y={-16 - 58 * poloha} width={sirka * 0.84} height={58 * poloha} rx="4" fill="#f2a93b" />
  <!-- Pri kraji dosky je plošina užšia, aby sa celá zmestila. -->
  <g transform="translate(0 {y}){z.x === 0 || z.x === STLPCOV - 1 ? ' scale(0.79)' : ''}">
    <rect x="-62" y="-2" width="124" height="13" rx="5" fill="url(#{u}-zlta)" stroke="#8a5a0a" stroke-width="1" /><path d="M-52 9-44 0M-30 9-22 0M-8 9 0 0M14 9 22 0M36 9 44 0" stroke="#3b2a08" stroke-width="5" opacity="0.75" />
    {#if z.typ === 'auto'}
      <g filter="url(#{u}-tien)">
        <path d="M-54-14c0-12 6-17 18-19l12-16c4-6 8-8 16-8H14c8 0 12 2 16 8l8 15c10 1 16 6 16 16v7c0 3-2 5-5 5h-98c-3 0-5-2-5-5Z" fill="url(#{u}-cervena)" />
        <path d="M-21-35l8-11c2-3 4-4 8-4h3v15ZM4-50h9c5 0 7 1 9 5l6 10H4Z" fill="#cfeaf6" /><path d="M-48-22H46" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.35" />
        <circle cx="48" cy="-19" r="4" fill="#ffe9a0" /><circle cx="-50" cy="-19" r="3.500" fill="#ffb0a0" />
      </g>
      {#each [-29, 31] as x (x)}<circle cx={x} cy="-12" r="12" fill="#22282f" /><circle cx={x} cy="-12" r="5.500" fill="url(#{u}-chrom)" />{/each}
    {:else if z.typ === 'zavazie'}
      <g filter="url(#{u}-tien)"><path d="M-9-{z.kg > 1000 ? 66 : 46}a9 9 0 1 1 18 0" fill="none" stroke="#3c4650" stroke-width="7" /><path d={z.kg > 1000 ? 'M-30-64H30L44-3H-44Z' : 'M-20-44H20L29-3H-29Z'} fill="url(#{u}-zelezo)" stroke="#20272e" stroke-width="1.500" stroke-linejoin="round" /><path d={z.kg > 1000 ? 'M-25-58H8' : 'M-16-38H4'} stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.4" /></g>
      <rect x={z.kg > 1000 ? -34 : -25} y="-26" width={z.kg > 1000 ? 68 : 50} height="19" rx="5" fill="#fffdf6" /><text y="-11" font-size="15.500" font-weight="750" text-anchor="middle" fill="#27333d">{popis}</text>
    {:else}
      <g filter="url(#{u}-tien)">
        {#each [-27, -9, 9, 27] as x, i (x)}{#if rozbite}<path d="M{x - 9}-20l4 5 4-6 4 6 5-5a9 9 0 0 1-17 0Z" fill="#fbe9cf" /><ellipse cx={x} cy="-12" rx="11" ry="4" fill="#ffc93d" />{:else}<path d="M{x}-44c7 0 10 11 10 18a10 10 0 0 1-20 0c0-7 3-18 10-18Z" fill={i % 2 ? '#f6dcb8' : '#fdf0dc'} stroke="#caa777" stroke-width="1" /><ellipse cx={x - 3} cy="-34" rx="2.500" ry="5" fill="#fff" opacity="0.8" />{/if}{/each}
        <path d="M-46-22H46L38 0H-38Z" fill="url(#{u}-drevo)" stroke="#7a4f1f" stroke-width="1.500" /><path d="M-42-14H42M-40-7H40" stroke="#7a4f1f" stroke-width="2" opacity="0.5" />
      </g>
    {/if}
  </g>
{:else if z.typ === 'koleso'}
  <path d="M0 50V-30Q0-44 14-44H26M100 50V-30Q100-44 86-44H74" fill="none" stroke="#2a5d93" stroke-width="18" />
  <g filter="url(#{u}-tien)"><path d="M28 2 40-92H60L72 2Z" fill="url(#{u}-ocel)" stroke="#55636f" stroke-width="1.500" /><rect x="22" y="-60" width="56" height="34" rx="12" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="1.500" /></g>
  <g transform="translate(50 -128)">
    <g transform="rotate({poloha * 360})">
      {#each [0, 72, 144, 216, 288] as a, i (a)}<path d="M0 0C-16-16-20-50 0-74 18-60 16-22 0 0Z" transform="rotate({a})" fill={['#ff7a5c', '#ffc23d', '#4fc28a', '#4a9df0', '#a983ee'][i]} stroke="#fff" stroke-width="2" />{/each}
    </g>
    <circle r="12" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="2" /><circle cx="-3" cy="-4" r="3.500" fill="#fff" opacity="0.8" />
  </g>
{:else}
  <path d="M0 50V-8M100 50V12" stroke="#2a5d93" stroke-width="18" />
  <!-- zdvíhací most cez vodu -->
  <path d="M14 0H92V22Q53 34 14 22Z" fill="#3d93d6" /><path d="M20 8q9-5 18 0t18 0 18 0 14 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.6" />
  <g filter="url(#{u}-tien)">
    <path d="M-34 2V-84H6V2Z" fill="url(#{u}-kamen)" stroke="#6d6250" stroke-width="1.500" /><path d="M-40-84H12V-97H2v7h-9v-7h-14v7h-9v-7h-10Z" fill="url(#{u}-kamen)" stroke="#6d6250" stroke-width="1.500" /><path d="M-22-58a8 8 0 0 1 16 0v18h-16Z" fill="#2b3a46" />
  </g>
  <line x1="2" y1="-70" x2={6 + 84 * Math.cos(poloha * 1.15)} y2={-6 - 84 * Math.sin(poloha * 1.15)} stroke="#4a4f55" stroke-width="3.500" />
  <line x1="4" y1="-22" x2={6 + 46 * Math.cos(poloha * 1.15)} y2={-6 - 46 * Math.sin(poloha * 1.15)} stroke="url(#{u}-chromciara)" stroke-width="9" stroke-linecap="round" /><line x1="4" y1="-22" x2={5 + 24 * Math.cos(poloha * 1.15)} y2={-14 - 24 * Math.sin(poloha * 1.15)} stroke="#55636f" stroke-width="16" stroke-linecap="round" />
  <g transform="translate(6 -6) rotate({(-poloha * 1.15 * 180) / Math.PI})" filter="url(#{u}-tien)"><rect x="0" y="-7" width="92" height="13" rx="4" fill="url(#{u}-drevo)" stroke="#6b431a" stroke-width="1.500" />{#each [18, 36, 54, 72] as x (x)}<path d="M{x}-6V5" stroke="#6b431a" stroke-width="2" opacity="0.6" />{/each}</g>
  <circle cx="6" cy="-6" r="6" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="1.500" />
  <path d="M92 0H112V26H92Z" fill="url(#{u}-kamen)" stroke="#6d6250" stroke-width="1" />
{/if}
