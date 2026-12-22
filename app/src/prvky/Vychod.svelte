<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresba vzhľadu Východ slnka: obloha, slnko so svätožiarou a vrstvy kopcov. Vlastná kresba, len ozdoba.
     Slnko sedí v páse nad nadpisom (na telefóne) a vo voľnej ploche vpravo hore (na počítači); kopce pokračujú pod obsahom.
     Farby (--n1 až --n3 obloha, --slnko, --k1 až --k4 kopce, --hviezdy) sú v tokeny.css. -->
<script lang="ts">
  const HVIEZDY = [[38, 22, 1.3], [84, 48, 0.9], [122, 16, 1.1], [168, 38, 0.8], [206, 14, 1.2], [352, 20, 1], [330, 52, 0.8], [58, 70, 0.8]] as const
</script>

{#snippet obloha(id: string, horizont: number)}
  <defs>
    <linearGradient {id} x1="0" y1="0" x2="0" y2={horizont} gradientUnits="userSpaceOnUse">
      <stop offset="0" class="n1" /><stop offset="0.55" class="n2" /><stop offset="1" class="n3" />
    </linearGradient>
  </defs>
{/snippet}

{#snippet slnko(r: number)}
  <circle r={r * 3.1} class="slnko" opacity="0.13" />
  <circle r={r * 2.2} class="slnko" opacity="0.2" />
  <circle r={r * 1.5} class="slnko" opacity="0.32" />
  <circle {r} class="slnko" />
{/snippet}

<svg class="vyska netlacit" viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
  {@render obloha('obloha-v', 104)}
  <rect width="390" height="844" fill="url(#obloha-v)" />
  <g class="hviezdy">{#each HVIEZDY as [x, y, r] (x)}<circle cx={x} cy={y} {r} />{/each}</g>
  <g transform="translate(262 74)">{@render slnko(25)}</g>
  <path class="mrak" d="M34 46h64M58 55h72M300 30h46M322 39h52" />
  <path class="k1" d="M0 86C44 70 86 66 132 80C180 94 214 96 262 82C308 69 350 72 390 86V844H0Z" />
  <path class="k2" d="M0 112C60 94 112 104 168 120C236 139 306 124 390 100V844H0Z" />
  <path class="k3" d="M0 214C80 190 150 214 220 232C290 250 340 236 390 218V844H0Z" />
  <path class="k4" d="M0 470C90 440 190 470 260 492C320 510 360 502 390 490V844H0Z" />
</svg>

<svg class="sirka netlacit" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  {@render obloha('obloha-s', 500)}
  <rect width="1280" height="800" fill="url(#obloha-s)" />
  <g class="hviezdy" transform="translate(640 20) scale(1.6)">{#each HVIEZDY as [x, y, r] (x)}<circle cx={x} cy={y} {r} />{/each}</g>
  <g transform="translate(956 452)">{@render slnko(74)}</g>
  <path class="mrak siroky" d="M700 150h150M760 168h190M1050 96h120M1086 114h140M300 60h120" />
  <path class="k1" d="M0 520C160 470 320 486 480 512C660 541 800 500 940 494C1080 488 1190 512 1280 530V800H0Z" />
  <path class="k2" d="M0 580C140 540 300 560 470 590C680 627 860 560 1040 566C1140 570 1220 590 1280 606V800H0Z" />
  <path class="k3" d="M0 650C180 610 360 660 560 672C760 684 920 634 1100 650C1180 657 1240 672 1280 684V800H0Z" />
  <path class="k4" d="M0 730C220 690 460 742 700 742C900 742 1080 712 1280 744V800H0Z" />
</svg>

<style>
  svg {
    position: fixed;
    inset: 0;
    z-index: -1;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .sirka { display: none; }
  @media (min-width: 700px) {
    .vyska { display: none; }
    .sirka { display: block; }
  }
  .n1 { stop-color: var(--n1); }
  .n2 { stop-color: var(--n2); }
  .n3 { stop-color: var(--n3); }
  .slnko { fill: var(--slnko); }
  .k1 { fill: var(--k1); }
  .k2 { fill: var(--k2); }
  .k3 { fill: var(--k3); }
  .k4 { fill: var(--k4); }
  .hviezdy { fill: var(--slnko); opacity: var(--hviezdy); }
  .mrak {
    fill: none;
    stroke: var(--slnko);
    stroke-width: 2.4;
    stroke-linecap: round;
    opacity: 0.5;
  }
  .mrak.siroky { stroke-width: 5; }
</style>
