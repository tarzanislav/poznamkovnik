<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kreslená lúka za chlpáčikmi: obloha, kopce, stromy a kvety. Vypĺňa celého rodiča, ten musí mať position: relative. -->
<script lang="ts">
  const KVETY = [[42, 168, '#ff8fb1'], [96, 226, '#ffd54a'], [170, 190, '#ffffff'], [236, 262, '#ff8fb1'], [318, 214, '#ffd54a'], [396, 270, '#ffffff'], [470, 196, '#ff8fb1'], [548, 250, '#c9a2ff'], [622, 182, '#ffd54a'], [704, 236, '#ff8fb1'], [770, 176, '#ffffff'], [40, 276, '#c9a2ff'], [660, 282, '#ffffff'], [150, 284, '#ffd54a']] as const
  const STROMY = [[70, 74, 1], [128, 82, 0.72], [560, 66, 0.8], [690, 70, 1.1], [744, 80, 0.7]] as const
</script>

<div class="luka" aria-hidden="true">
  <svg class="nebo" viewBox="0 0 800 200" preserveAspectRatio="xMidYMin slice">
    <circle cx="640" cy="52" r="30" class="slnko" />
    {#each [[150, 60, 1], [430, 40, 0.7], [330, 104, 0.55]] as const as [x, y, m] (x)}
      <g transform="translate({x} {y}) scale({m})" class="oblak"><ellipse cx="0" cy="12" rx="62" ry="18" /><circle cx="-22" cy="0" r="22" /><circle cx="12" cy="-10" r="28" /><circle cx="38" cy="4" r="18" /></g>
    {/each}
  </svg>
  <svg class="zem" viewBox="0 0 800 300" preserveAspectRatio="xMidYMin slice">
    <path class="daleko" d="M0 60C90 10 190 6 290 44 380 78 440 20 540 14 660 8 730 40 800 56V300H0Z" />
    <path class="stred" d="M0 92C140 50 250 60 380 84 520 110 650 56 800 78V300H0Z" />
    {#each STROMY as [x, y, m] (x)}
      <g transform="translate({x} {y}) scale({m})"><path d="M-4 0h8l2 30h-12Z" fill="#9a6a3f" /><circle cx="0" cy="-16" r="24" class="koruna" /><circle cx="-7" cy="-23" r="12" class="svetlo" /></g>
    {/each}
    <path class="blizko" d="M0 128C160 98 300 104 430 118 570 133 690 104 800 116V300H0Z" />
    {#each [30, 118, 205, 290, 372, 440, 528, 600, 690, 762] as x, i (x)}<path class="trava" d="M{x} {150 + ((i * 53) % 130)}q-3-14-9-18M{x} {150 + ((i * 53) % 130)}q0-16 1-22M{x} {150 + ((i * 53) % 130)}q4-13 10-16" />{/each}
    {#each KVETY as [x, y, f] (x)}<g transform="translate({x} {y})">{#each [0, 72, 144, 216, 288] as u (u)}<ellipse cx="0" cy="-5" rx="3.400" ry="5" fill={f} transform="rotate({u})" />{/each}<circle r="2.800" fill="#f2a516" /></g>{/each}
  </svg>
</div>

<style>
  .luka {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: linear-gradient(#9fd6f2, #e4f5ec 46%);
    filter: var(--cf);
    overflow: hidden;
  }
  svg {
    position: absolute;
    left: 0;
    width: 100%;
  }
  .nebo {
    top: 0;
    height: 46%;
  }
  .zem {
    bottom: 0;
    height: 66%;
  }
  @container (max-aspect-ratio: 11/10) {
    .zem {
      height: 80%;
    }
    .nebo {
      height: 30%;
    }
  }
  .slnko {
    fill: #ffe27a;
    stroke: #fff6cf;
    stroke-width: 14;
    stroke-opacity: 0.6;
  }
  .oblak {
    fill: #ffffff;
    opacity: 0.9;
  }
  .daleko {
    fill: #bfe3b4;
  }
  .stred {
    fill: #a2d68c;
  }
  .blizko {
    fill: #84c56c;
  }
  .koruna {
    fill: #5fae5a;
  }
  .svetlo {
    fill: #86cc74;
  }
  .trava {
    fill: none;
    stroke: #5da24d;
    stroke-width: 3;
    stroke-linecap: round;
  }
  :global([data-rezim='noc']) .luka {
    background: linear-gradient(#131f3f, #2d5566 46%);
  }
  :global([data-rezim='noc']) .slnko {
    fill: #f4ecd0;
    stroke: #f4ecd055;
  }
  :global([data-rezim='noc']) .oblak {
    fill: #55708a;
    opacity: 0.5;
  }
  :global([data-rezim='noc']) .daleko {
    fill: #2c5a55;
  }
  :global([data-rezim='noc']) .stred {
    fill: #28543f;
  }
  :global([data-rezim='noc']) .blizko {
    fill: #224a33;
  }
  :global([data-rezim='noc']) .koruna {
    fill: #1f4a37;
  }
  :global([data-rezim='noc']) .svetlo {
    fill: #2f6549;
  }
  :global([data-rezim='noc']) .trava {
    stroke: #3f7a51;
  }
</style>
