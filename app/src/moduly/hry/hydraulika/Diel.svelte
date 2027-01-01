<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Súčiastka potrubia vodorovne od (0, 0) po (100, 0); rozvádzač je štvorec 100 × 95 od ľavého horného uzla. -->
<script lang="ts">
  import { type Druh, POISTNY_TLAK } from './logika'
  import { malba } from './obrazky'

  let { druh, zapnute = false, u }: { druh: Druh; zapnute?: boolean; u: string } = $props()
  const M = malba.adresa
</script>

{#if malba.je}
  <g filter="url(#{u}-tien)">
    {#if druh === 'hadica'}<image href={M.hadica} x="0" y="-34" width="100" height="67.400" />
    {:else if druh === 'rozvadzac'}
      <image href={M.rozvadzac} x="-12" y="-12" width="124" height="119" />
      <g fill="none" stroke-width="7" stroke-linecap="round"><path d={zapnute ? 'M26 72 74 23' : 'M26 72V23'} stroke="#ff7a5c" /><path d={zapnute ? 'M26 23 74 72' : 'M74 23V72'} stroke="#5aa9ff" /></g>
      <g style:transform="translateX({zapnute ? 48 : 0}px)" class="posuvnik"><image href={M.gula} x="12" y="33" width="28" height="28" /></g>
    {:else}
      <rect x="-4" y="-9" width="108" height="18" rx="7" fill="url(#{u}-ocel)" />
      {#if druh === 'ventil'}<image href={M.ventil} x="8" y="-39.400" width="84" height="53.200" />
      {:else if druh === 'skrtenie'}<image href={M.skrtenie} x="8" y="-38.800" width="84" height="52.500" />
      {:else if druh === 'spatny'}<image href={M.spatny} x="8" y="-12.800" width="84" height="26.600" />
      {:else}<image href={M.poistny} x="12" y="-52.300" width="76" height="64.900" />{/if}
    {/if}
  </g>
  {#if druh === 'ventil'}
    <!-- Otvorený ventil má koliesko vytočené vyššie a zelené. -->
    <g style:transform="translateY({zapnute ? -7 : 0}px)" class="posuvnik">
      <image href={M.koliesko} x="20.200" y="-49.800" width="59.600" height="22" class="stav" class:skryte={zapnute} /><image href={M.kolieskoOtvorene} x="20.200" y="-49.800" width="59.600" height="22" class="stav" class:skryte={!zapnute} />
    </g>
  {:else if druh !== 'hadica' && druh !== 'rozvadzac'}
    <rect x={druh === 'poistny' ? 28 : 34} y="-9" width={druh === 'poistny' ? 46 : 32} height="18" rx="5" fill="#fffaf0" stroke="#6b4512" stroke-width="1.500" />
    {#if druh === 'skrtenie'}<path d="M39-6Q50 2 61-6M39 6Q50-2 61 6" class="znak" />
    {:else if druh === 'spatny'}<path d="M39-5.500V5.500M39 0H55" class="znak" /><path d="M52-6 62 0 52 6Z" fill="#3c2506" />
    {:else}<text x="45" y="5.500" font-size="15" font-weight="800" text-anchor="middle" fill="#3c2506">{POISTNY_TLAK}</text><path d="M61-6 71 0 61 6Z" fill="#3c2506" />{/if}
  {/if}
{:else}
<g filter="url(#{u}-tien)">
  {#if druh === 'hadica'}
    <path d="M6 14C24-24 54 34 94-12" fill="none" stroke="#0f2f52" stroke-width="20" stroke-linecap="round" /><path d="M6 14C24-24 54 34 94-12" fill="none" stroke="#3f86cf" stroke-width="14" stroke-linecap="round" /><path d="M9 7C26-22 54 26 90-14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.55" />
  {:else if druh === 'rozvadzac'}
    <rect x="-16" y="-15" width="132" height="125" rx="18" fill="url(#{u}-ocel)" stroke="#55636f" stroke-width="2" /><path d="M-4-7H92" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.6" />
    <rect x="12" y="13" width="76" height="69" rx="10" fill="#1c2a36" />
    <g class="sipky" fill="none" stroke-width="7" stroke-linecap="round">
      <path d={zapnute ? 'M26 72 74 23' : 'M26 72V23'} stroke="#ff7a5c" /><path d={zapnute ? 'M26 23 74 72' : 'M74 23V72'} stroke="#5aa9ff" />
    </g>
    {#each [[0, 0], [100, 0], [0, 95], [100, 95]] as [x, y] (`${x}${y}`)}<circle cx={x} cy={y} r="12" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="1.500" />{/each}
    <g transform="translate({zapnute ? 74 : 26} 47)"><circle r="13" fill="url(#{u}-cervena)" stroke="#fff" stroke-width="2.500" /><circle cx="-4" cy="-5" r="3.500" fill="#fff" opacity="0.7" /></g>
  {:else}
    <rect x="0" y="-9" width="100" height="18" rx="7" fill="url(#{u}-ocel)" />
    <rect x="18" y="-17" width="64" height="34" rx="10" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="1.500" /><path d="M26-11H74" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.6" />
    {#if druh === 'ventil'}
      <g class="koliesko" style:transform="rotate({zapnute ? 90 : 0}deg)">
        <circle cx="50" r="25" fill="none" stroke={zapnute ? '#1f8d52' : '#a81f2c'} stroke-width="11" /><circle cx="50" r="25" fill="none" stroke={zapnute ? '#43c27f' : '#ee5560'} stroke-width="7" />
        <path d="M27 0H73M50-23V23" stroke={zapnute ? '#43c27f' : '#ee5560'} stroke-width="7" stroke-linecap="round" /><circle cx="50" r="7" fill="url(#{u}-mosadz)" /><path d="M34-15A22 22 0 0 1 50-25" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.7" />
      </g>
    {:else if druh === 'skrtenie'}
      <path d="M24-10C40-10 44-3 50-3S60-10 76-10M24 10C40 10 44 3 50 3S60 10 76 10" fill="#6d4512" stroke="#3c2506" stroke-width="2" /><path d="M50-31V-17" stroke="#55636f" stroke-width="6" /><rect x="39" y="-40" width="22" height="11" rx="5" fill="url(#{u}-ocel)" />
    {:else if druh === 'spatny'}
      <path d="M32-10V10M32 0H48" stroke="#3c2506" stroke-width="5" stroke-linecap="round" /><circle cx="46" r="8" fill="url(#{u}-ocel)" stroke="#3c2506" stroke-width="1.500" /><path d="M58-9 72 0 58 9Z" fill="#fff" stroke="#3c2506" stroke-width="2" stroke-linejoin="round" />
    {:else}
      <rect x="36" y="-48" width="28" height="36" rx="7" fill="#e7eef2" stroke="#8fa2ad" stroke-width="2" /><path d="M43-17 57-22 43-27 57-32 43-37 57-42" fill="none" stroke="#55636f" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round" /><path d="M58-9 72 0 58 9Z" fill="#fff" stroke="#3c2506" stroke-width="2" stroke-linejoin="round" /><text x="38" y="6" font-size="15" font-weight="800" text-anchor="middle" fill="#3c2506">{POISTNY_TLAK}</text>
    {/if}
  {/if}
</g>
{/if}

<style>
  .posuvnik {
    transition: transform var(--pohyb) var(--krivka);
  }
  .stav {
    transition: opacity var(--pohyb) var(--krivka);
  }
  .skryte {
    opacity: 0;
  }
  .znak {
    fill: none;
    stroke: #3c2506;
    stroke-width: 3.5;
    stroke-linecap: round;
  }
  .koliesko {
    transform-origin: 50px 0;
    transition: transform var(--pohyb) var(--krivka);
  }
</style>
