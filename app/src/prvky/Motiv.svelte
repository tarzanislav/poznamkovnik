<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresba v pozadí vzhľadu Pastel: vlastná geometrická kompozícia v duchu abstraktného umenia zo začiatku
     20. storočia (sústredné kruhy, trojuholníky, šachovnica, oblúky, križujúce sa priamky). Nie je to kópia obrazu.
     Je to len ozdoba: čítačka ju nevidí, ťuknutia prepúšťa. Karty nad ňou sú priesvitné, aby bola vidno po celej ploche;
     farby (--t1 až --t5, --linia) sú v tokeny.css a čitateľnosť textu nad nimi stráži kontrast.test.ts. -->
<script lang="ts">
  const mriezka = Array.from({ length: 15 }, (_, i) => ({ x: (i % 5) * 17, y: Math.floor(i / 5) * 17, f: ['t2', 't0', 't3', 't0', 't1', 't0', 't4'][i % 7]! }))
</script>

{#snippet kruhy(a: string, b: string, c: string)}
  <circle r="74" class={a} />
  <circle r="74" class="l" />
  <circle cx="7" cy="-6" r="51" class={b} />
  <circle cx="13" cy="-11" r="31" class={c} />
  <circle cx="13" cy="-11" r="31" class="l" />
  <circle cx="18" cy="-15" r="11" class="plne" />
  <circle r="90" class="l tenka" />
  <circle cx="-83" cy="35" r="8" class="t5" />
  <circle cx="-83" cy="35" r="8" class="l" />
{/snippet}

{#snippet trojuholniky()}
  <path d="M-58 44L4 -62L62 38Z" class="t4" />
  <path d="M-58 44L4 -62L62 38Z" class="l" />
  <path d="M-22 58L36 -28L78 62Z" class="t3" />
  <path d="M-22 58L36 -28L78 62Z" class="l tenka" />
  <circle cx="4" cy="4" r="13" class="t1" />
  <circle cx="4" cy="4" r="13" class="l" />
{/snippet}

{#snippet sachovnica()}
  <g transform="rotate(-14) skewX(-12)">
    {#each mriezka as s (`${s.x}-${s.y}`)}<rect x={s.x} y={s.y} width="17" height="17" class={s.f} />{/each}
    <path d="M0 0H85M0 17H85M0 34H85M0 51H85M0 0V51M17 0V51M34 0V51M51 0V51M68 0V51M85 0V51" class="l tenka" />
  </g>
{/snippet}

{#snippet obluky()}
  <path d="M-58 0A58 58 0 0 1 58 0H42A42 42 0 0 0 -42 0Z" class="t2" />
  <path d="M-42 0A42 42 0 0 1 42 0H27A27 27 0 0 0 -27 0Z" class="t3" />
  <path d="M-27 0A27 27 0 0 1 27 0H12A12 12 0 0 0 -12 0Z" class="t1" />
  <path d="M-58 0A58 58 0 0 1 58 0M-27 0A27 27 0 0 1 27 0M-74 0H74" class="l" />
  <path d="M-66 14H-30M-66 22H-40M-66 30H-48" class="l" />
{/snippet}

{#snippet luce()}
  <path d="M0 0L96 -58M0 0L108 -34M0 0L114 -8M0 0L112 18M0 0L102 44" class="l tenka" />
  <path d="M74 -72A104 104 0 0 1 84 62" class="l" />
  <path d="M0 -30A30 30 0 0 1 0 30Z" class="t2" />
  <path d="M0 -30A30 30 0 0 0 0 30Z" class="t4" />
  <circle r="30" class="l" />
{/snippet}

{#snippet pilky()}
  <path d="M-70 0A35 35 0 0 1 0 0Z" class="t1" />
  <path d="M0 0A35 35 0 0 0 70 0Z" class="t3" />
  <path d="M-92 0H92M-70 0A35 35 0 0 1 0 0A35 35 0 0 0 70 0" class="l" />
  <circle cx="4" cy="-46" r="6" class="t5" />
  <circle cx="4" cy="-46" r="6" class="l" />
  <circle cx="35" cy="52" r="9" class="t2" />
  <circle cx="35" cy="52" r="9" class="l" />
{/snippet}

{#snippet vlnovka()}
  <path d="M-90 0q15 -26 30 0t30 0t30 0t30 0t30 0t30 0" class="l" />
  <path d="M-84 24l12 26M-66 24l12 26M-48 24l12 26M-30 24l12 26" class="l" />
{/snippet}

<svg class="vyska netlacit" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <ellipse cx="40" cy="300" rx="190" ry="170" class="t1 hmla" />
  <ellipse cx="330" cy="560" rx="190" ry="160" class="t3 hmla" />
  <path d="M-20 262L410 34M96 -20L372 402M-20 470L410 604M40 870L352 520M-20 96L230 -20" class="l tenka" />
  <g transform="translate(296 104)">{@render kruhy('t1', 't3', 't2')}</g>
  <g transform="translate(70 88) scale(.78)">{@render trojuholniky()}</g>
  <g transform="translate(22 316) scale(1.15)">{@render sachovnica()}</g>
  <g transform="translate(300 350) rotate(18)">{@render obluky()}</g>
  <g transform="translate(122 486) rotate(-20)">{@render pilky()}</g>
  <g transform="translate(320 612) scale(.86)">{@render kruhy('t2', 't4', 't3')}</g>
  <g transform="translate(40 742) scale(.9)">{@render luce()}</g>
  <g transform="translate(150 240) rotate(-6) scale(.7)">{@render vlnovka()}</g>
</svg>

<svg class="sirka netlacit" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <ellipse cx="160" cy="640" rx="360" ry="260" class="t1 hmla" />
  <ellipse cx="980" cy="230" rx="380" ry="260" class="t3 hmla" />
  <path d="M-20 560L1300 60M180 -20L760 820M-20 120L620 820M700 820L1180 -20M560 500L1300 690" class="l tenka" />
  <g transform="translate(1080 170) scale(1.55)">{@render kruhy('t1', 't3', 't2')}</g>
  <g transform="translate(96 452) scale(1.05)">{@render trojuholniky()}</g>
  <g transform="translate(560 60) scale(1.5)">{@render sachovnica()}</g>
  <g transform="translate(800 330) rotate(18) scale(1.5)">{@render obluky()}</g>
  <g transform="translate(1000 520) rotate(-20) scale(1.4)">{@render pilky()}</g>
  <g transform="translate(120 660) scale(1.05)">{@render kruhy('t2', 't4', 't3')}</g>
  <g transform="translate(700 640) scale(1.3)">{@render luce()}</g>
  <g transform="translate(400 420) rotate(-8) scale(1.2)">{@render vlnovka()}</g>
  <g transform="translate(1130 700) rotate(-6) scale(1.2)">{@render vlnovka()}</g>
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
  .t0 { fill: none; }
  .t1 { fill: var(--t1); }
  .t2 { fill: var(--t2); }
  .t3 { fill: var(--t3); }
  .t4 { fill: var(--t4); }
  .t5 { fill: var(--t5); }
  .hmla { opacity: 0.6; }
  .plne { fill: var(--linia); opacity: 0.38; }
  .l {
    fill: none;
    stroke: var(--linia);
    stroke-width: 1.6;
    stroke-linecap: round;
    opacity: 0.44;
  }
  .l.tenka {
    stroke-width: 1;
    opacity: 0.26;
  }
</style>
