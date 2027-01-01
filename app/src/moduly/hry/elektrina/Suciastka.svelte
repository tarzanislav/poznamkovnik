<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna súčiastka kreslená vodorovne od (0, 0) po (100, 0), prepínač po (200, 0): ako vyzerá naozaj, alebo ako značka v schéme. -->
<script lang="ts">
  import type { Prvok } from './logika'
  import { MALBA, malba } from './obrazky.svelte'

  let { p, sila = 0, schema = false, u }: { p: Prvok; /** `cinnost` súčiastky */ sila?: number; schema?: boolean; /** predpona id prechodov, ktoré má doska */ u: string } = $props()
  const svetlo = $derived(Math.min(1, Math.abs(sila)))
  const os = $derived(p.druh === 'prepinac' ? 100 : 50)
</script>

<g transform="translate({p.x * 100 + 50} {p.y * 100 + 50}) rotate({p.smer * 90}){p.otocene ? ` rotate(180 ${os} 0)` : ''}" class="suciastka">
  {#if schema}
    <g class="znacka">
      {#if p.druh === 'bateria'}
        <path d="M0 0H41M59 0H100" /><path d="M43-13V13" class="hruba" /><path d="M57-27V27" />
        <text x="76" y="-14" font-size="28">+</text>
      {:else if p.druh === 'ziarovka'}
        <path d="M0 0H26M74 0H100" /><circle cx="50" r="24" style:fill="oklch(92% 0.17 95 / {svetlo})" /><path d="m33-17 34 34M67-17 33 17" />
      {:else if p.druh === 'vypinac'}
        <path d="M0 0H28M72 0H100" /><path d={p.zapnute ? 'M28 0H72' : 'M28 0 68-24'} /><circle cx="28" r="4.5" class="plna" /><circle cx="72" r="4.5" class="plna" />
      {:else if p.druh === 'prepinac'}
        <path d="M0 0H52M148 0H200M100 0V-2" /><path d={p.zapnute ? 'M100 0 146-5' : 'M100 0 54-5'} /><circle cx="100" r="4.5" class="plna" /><circle cx="52" r="4.5" class="plna" /><circle cx="148" r="4.5" class="plna" />
      {:else if p.druh === 'odpor'}
        <path d="M0 0H22M78 0H100" /><rect x="22" y="-11" width="56" height="22" />
      {:else if p.druh === 'led'}
        <path d="M0 0H34M66 0H100" /><path d="M34-19V19L66 0Z" style:fill="oklch(68% 0.22 27 / {svetlo})" /><path d="M66-19V19" /><path d="M48-24 58-37M60-22 70-35M52.5-36 58-37 58.5-31.500M64.500-34 70-35 70.500-29.500" class="tenka" />
      {:else if p.druh === 'motor'}
        <path d="M0 0H26M74 0H100" /><circle cx="50" r="24" /><g transform="rotate({-p.smer * 90 - (p.otocene ? 180 : 0)} 50 0)"><text x="50" y="9.500" font-size="28">M</text></g>
      {:else if p.druh === 'bzuciak'}
        <path d="M0 0H30M70 0H100" /><path d="M30 8A20 20 0 0 1 70 8ZM30 0V8M70 0V8" />
      {:else if p.druh === 'poistka'}
        <path d="M0 0H22M78 0H100" /><rect x="22" y="-11" width="56" height="22" />{#if p.spalene}<path d="M22 0H42M58 0H78" />{:else}<path d="M22 0H78" />{/if}
      {/if}
      {#if p.spalene && p.druh !== 'poistka'}<path d="m30-30 40 60M70-30 30 30" class="zle" />{/if}
    </g>
  {:else if malba.je}
    <!-- Maľované súčiastky. Vývody sú v osi y = 0 od 0 po 100, tam ich čaká drôt. -->
    <path d={p.druh === 'prepinac' ? 'M0 0H42M158 0H200M100 0V-2' : 'M0 0H100'} class="vyvod" /><path d={p.druh === 'prepinac' ? 'M0-2H42M158-2H200' : 'M0-2H100'} class="vyvod lesk" />
    <g filter="url(#{u}-tien)">
      {#if p.druh === 'bateria'}
        <image href={MALBA.bateria} x="5" y="-45" width="90" height="90" /><path d="M21 0H37" class="znamienko" /><path d="M60 0H76M68-8V8" class="znamienko plus" />
      {:else if p.druh === 'ziarovka'}
        <image href={MALBA.ziarovka} x="15" y="-34.500" width="70" height="70" />
        {#if p.spalene}<ellipse cx="50" cy="-1.500" rx="22.500" ry="23.500" fill="#241f1c" opacity="0.66" /><path d="M43 12 45 1M57 12 56 5" stroke="#8d7a5c" stroke-width="2.200" stroke-linecap="round" />
        {:else}<image href={MALBA['ziarovka-svieti']} x="15" y="-34.500" width="70" height="70" opacity={Math.min(1, svetlo * 1.25)} class="svetlo" />{/if}
      {:else if p.druh === 'vypinac'}
        <image href={MALBA['vypinac-podlozka']} x="6.500" y="-21.300" width="87" height="42.600" />
        <g style:transform="rotate({p.zapnute ? 0 : -36}deg)" class="paka mala"><image href={MALBA['paka-vypnuta']} x="17.600" y="-12" width="68.900" height="25.100" class="stav" class:skryte={p.zapnute} /><image href={MALBA['paka-zapnuta']} x="17.600" y="-12" width="68.900" height="25.100" class="stav" class:skryte={!p.zapnute} /></g>
      {:else if p.druh === 'prepinac'}
        <image href={MALBA['prepinac-podlozka']} x="25" y="-21.300" width="150" height="42.700" />
        <g style:transform="rotate({p.zapnute ? 0 : 180}deg)" class="paka stred"><image href={MALBA['paka-modra']} x="91.100" y="-13.800" width="81" height="29.500" class="stav" class:skryte={!p.zapnute} /><!-- Otočená páka je zrkadlová, aby lesk gule ostal hore. --><image href={MALBA['paka-modra']} x="91.100" y="-13.800" width="81" height="29.500" transform="scale(1 -1)" class="stav" class:skryte={p.zapnute} /></g>
      {:else if p.druh === 'odpor'}<image href={MALBA.odpor} x="0" y="-17.300" width="100" height="34.600" />
      {:else if p.druh === 'led'}
        <image href={MALBA.led} x="23" y="-22.200" width="52" height="44.400" />
        {#if p.spalene}<path d="M24-21.500h9.500v4.500H58a17 17 0 0 1 0 34H33.500v4.500H24Z" fill="#241b1a" opacity="0.68" />
        {:else}<image href={MALBA['led-svieti']} x="23" y="-22.200" width="52" height="44.400" opacity={svetlo} class="svetlo" />{/if}
        <path d="M42-8V8L56 0ZM57-8V8" fill="#fff" stroke="#fff" stroke-width="2.500" stroke-linejoin="round" opacity={p.spalene ? 0.4 : 0.95} />
      {:else if p.druh === 'motor'}<image href={MALBA.motor} x="7" y="-42" width="86" height="86" />
      {:else if p.druh === 'bzuciak'}<image href={MALBA.bzuciak} x="19" y="-31" width="62" height="62" />
      {:else if p.druh === 'poistka'}
        <image href={MALBA.poistka} x="8" y="-42" width="84" height="84" />
        {#if p.spalene}<rect x="31" y="-12" width="39.500" height="24" rx="2" fill="#211a17" opacity="0.72" /><path d="M33 0h7l3-4M68 0h-6l-3 5" fill="none" stroke="#c9b58c" stroke-width="2.400" stroke-linecap="round" />{/if}
      {/if}
    </g>
    <!-- Vrtuľa je mimo tieňa, aby sa pri točení neprepočítaval. -->
    {#if p.druh === 'motor'}<g class="vrtula" class:toci={Math.abs(sila) > 0.05} style:animation-duration="{(0.9 / Math.max(0.3, Math.abs(sila))).toFixed(2)}s" style:animation-direction={sila < 0 ? 'reverse' : 'normal'}><image href={MALBA.vrtula} x="14.900" y="-41.100" width="70.200" height="70.200" /></g>{/if}
    {#if p.druh === 'bzuciak' && sila > 0}<g class="vlny">{#each [38, 48] as r, i (r)}<circle cx="50" r={r} style:animation-delay="{i * 0.14}s" />{/each}</g>{/if}
  {:else}
    {#if p.druh !== 'prepinac'}<path d="M0 0H100" stroke="#c9ced6" stroke-width="7" stroke-linecap="round" /><path d="M0-2H100" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.7" />{/if}
    <g filter="url(#{u}-tien)">
      {#if p.druh === 'bateria'}
        <rect x="9" y="-24" width="76" height="48" rx="9" fill="url(#{u}-bat)" /><path d="M58-24H76a9 9 0 0 1 9 9V15a9 9 0 0 1-9 9H58Z" fill="url(#{u}-med)" />
        <rect x="85" y="-10" width="8" height="20" rx="3" fill="url(#{u}-kov)" /><path d="M14-18H80" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.28" />
        <path d="M21 0H35" stroke="#fff" stroke-width="5" stroke-linecap="round" /><path d="M64.500 0H78.500M71.500-7V7" stroke="#3b2405" stroke-width="5" stroke-linecap="round" />
      {:else if p.druh === 'ziarovka'}
        <circle cx="50" r="33" fill="#37424d" /><circle cx="50" r="33" fill="none" stroke="#5c6a77" stroke-width="2" />
        <circle cx="50" r="27" fill={p.spalene ? '#4a4640' : `url(#${u}-sklo)`} />
        {#if !p.spalene}<circle cx="50" r="27" fill="url(#{u}-vlakno)" opacity={Math.min(1, svetlo * 1.5)} />{/if}
        <path d={p.spalene ? 'M37 9V2l6-7M63 9V2l-3-4' : 'M37 9V1l5-7 5 9 6-9 5 9 5-5V9'} fill="none" stroke={svetlo > 0.05 ? '#fff8d6' : '#6b5a36'} stroke-width="2.800" stroke-linejoin="round" stroke-linecap="round" />
        <ellipse cx="40" cy="-14" rx="9" ry="5" transform="rotate(-35 40 -14)" fill="#fff" opacity={p.spalene ? 0.25 : 0.85} />
      {:else if p.druh === 'vypinac'}
        <rect x="12" y="-21" width="76" height="42" rx="12" fill="url(#{u}-plast)" /><circle cx="27" r="7" fill="url(#{u}-kov)" /><circle cx="73" r="7" fill="url(#{u}-kov)" />
        <g style:transform="rotate({p.zapnute ? 0 : -34}deg)" class="paka"><rect x="23" y="-5.500" width="56" height="11" rx="5.500" fill="url(#{u}-med)" stroke="#7a4f14" stroke-width="1" /><circle cx="78" r="9" fill={p.zapnute ? '#35b36b' : '#e2574c'} stroke="#fff" stroke-width="2.500" /></g>
      {:else if p.druh === 'prepinac'}
        <path d="M0 0H42M158 0H200" stroke="#c9ced6" stroke-width="7" stroke-linecap="round" />
        <rect x="26" y="-23" width="148" height="46" rx="14" fill="url(#{u}-plast)" />
        {#each [42, 100, 158] as x (x)}<circle cx={x} r="8" fill="url(#{u}-kov)" />{/each}
        <g style:transform="rotate({p.zapnute ? 180 : 0}deg)" class="paka stred"><rect x="38" y="-5.500" width="68" height="11" rx="5.500" fill="url(#{u}-med)" stroke="#7a4f14" stroke-width="1" /><circle cx="46" r="10" fill="#4a8fe0" stroke="#fff" stroke-width="2.500" /></g>
        <circle cx="100" r="5" fill="#7a4f14" />
      {:else if p.druh === 'odpor'}
        <path d="M17 0c0-16 14-15 20-12H63c6-3 20-4 20 12S69 15 63 12H37C31 15 17 16 17 0Z" fill="#e9cf9d" /><path d="M24-9c4-3 9-2 13 0H63c4-2 9-3 13 0" fill="none" stroke="#fff" stroke-width="3" opacity="0.6" stroke-linecap="round" />
        <path d="M29-13V13" stroke="#8a4b1f" stroke-width="6" /><path d="M43-12V12" stroke="#20242a" stroke-width="6" /><path d="M56-12V12" stroke="#8a4b1f" stroke-width="6" /><path d="M71-13V13" stroke="#d8a423" stroke-width="5" />
      {:else if p.druh === 'led'}
        <path d="M26-20H56a20 20 0 0 1 0 40H26Z" fill={p.spalene ? '#5b4a48' : `url(#${u}-led)`} /><path d="M26-23h7V23h-7Z" fill={p.spalene ? '#4a3c3a' : '#b32330'} />
        {#if !p.spalene}<path d="M33-20H56a20 20 0 0 1 0 40H33Z" fill="url(#{u}-ledsvet)" opacity={svetlo} />{/if}
        <path d="M42-9V9L58 0ZM59-9V9" fill="#fff" stroke="#fff" stroke-width="2.500" stroke-linejoin="round" opacity={p.spalene ? 0.4 : 0.95} />
        <path d="M38-15h17" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity="0.6" />
      {:else if p.druh === 'motor'}
        <rect x="15" y="-27" width="70" height="54" rx="16" fill="url(#{u}-kov)" /><rect x="15" y="-27" width="17" height="54" rx="8" fill="#3c4a5a" /><path d="M36-20H78" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.6" />
        <g class="vrtula" class:toci={Math.abs(sila) > 0.05} style:animation-duration="{(0.9 / Math.max(0.3, Math.abs(sila))).toFixed(2)}s" style:animation-direction={sila < 0 ? 'reverse' : 'normal'}>
          {#each [0, 120, 240] as a (a)}<path d="M50 0C40-12 42-34 54-38 64-32 60-12 50 0Z" transform="rotate({a} 50 0)" fill={a ? '#ff9a3d' : '#ffc14d'} stroke="#b35c12" stroke-width="1.500" />{/each}
        </g>
        <circle cx="50" r="6.500" fill="#fff3d0" stroke="#7a4f14" stroke-width="2" />
      {:else if p.druh === 'bzuciak'}
        <circle cx="50" r="28" fill="#2b323b" /><circle cx="50" r="28" fill="none" stroke="#56616d" stroke-width="3" /><circle cx="50" r="17" fill="none" stroke="#454f5a" stroke-width="3" /><circle cx="50" r="6" fill="#0d1014" /><path d="M33-17a24 24 0 0 1 20-7" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round" opacity="0.5" />
      {:else if p.druh === 'poistka'}
        <rect x="18" y="-12" width="64" height="24" rx="6" fill="#dff1f6" fill-opacity="0.92" stroke="#9fc0cb" stroke-width="1.500" /><path d={p.spalene ? 'M28 0h9l3-4M72 0h-9l-3 5' : 'M28 0H72'} stroke={p.spalene ? '#3b2d28' : '#8b6b2c'} stroke-width="3" stroke-linecap="round" fill="none" />
        {#if p.spalene}<ellipse cx="50" rx="15" ry="8" fill="#2d2522" opacity="0.5" />{/if}
        <rect x="12" y="-14" width="17" height="28" rx="4" fill="url(#{u}-kov)" /><rect x="71" y="-14" width="17" height="28" rx="4" fill="url(#{u}-kov)" /><path d="M32-7H68" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.8" />
      {/if}
    </g>
    {#if p.druh === 'bzuciak' && sila > 0}<g class="vlny">{#each [38, 48] as r, i (r)}<circle cx="50" r={r} style:animation-delay="{i * 0.14}s" />{/each}</g>{/if}
  {/if}
</g>

<style>
  .znacka {
    fill: none;
    stroke: currentColor;
    stroke-width: 4.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .znacka .hruba {
    stroke-width: 9;
  }
  .znacka .tenka {
    stroke-width: 3;
  }
  .znacka .plna {
    fill: currentColor;
  }
  .znacka .zle {
    stroke: #e2574c;
  }
  .znacka text {
    fill: currentColor;
    stroke: none;
    font-weight: 700;
    text-anchor: middle;
  }
  .paka {
    transform-origin: 27px 0;
    transition: transform var(--rychlo) var(--krivka);
  }
  .stred {
    transform-origin: 100px 0;
  }
  .mala {
    transform-origin: 25.2px 0;
  }
  .vyvod {
    fill: none;
    stroke: #aeb6bf;
    stroke-width: 7;
    stroke-linecap: round;
  }
  .lesk {
    stroke: #f4f7fa;
    stroke-width: 2;
  }
  .znamienko {
    fill: none;
    stroke: #fff;
    stroke-width: 5;
    stroke-linecap: round;
  }
  .plus {
    stroke: #2b1703;
  }
  .stav,
  .svetlo {
    transition: opacity var(--rychlo) var(--krivka);
  }
  .skryte {
    opacity: 0;
  }
  .vrtula {
    transform-origin: 50px 0;
  }
  @media (prefers-reduced-motion: no-preference) {
    .toci {
      animation: toc calc(var(--pohyb) * 4) linear infinite;
    }
  }
  @keyframes toc {
    to {
      transform: rotate(360deg);
    }
  }
  .vlny circle {
    fill: none;
    stroke: #ffd34d;
    stroke-width: 4;
    animation: vlna calc(var(--pohyb) * 1.6) ease-out infinite;
  }
  @keyframes vlna {
    from {
      opacity: 1;
    }
    to {
      opacity: 0.1;
    }
  }
</style>
