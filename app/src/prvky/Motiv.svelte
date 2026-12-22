<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Abstraktné tvary v pozadí vzhľadu Pastel. Vlastná kresba, len ozdoba: čítačka ju nevidí a ťuknutia prepúšťa.
     Sú to veľké pokojné tvary, aby dávali zmysel, aj keď z nich spoza kariet vidno len kúsok.
     Farby sú v tokeny.css (--t1 až --t4). Text nad nimi musí ostať čitateľný, stráži to kontrast.test.ts. -->
<script lang="ts"></script>

<svg class="hore netlacit" viewBox="0 0 390 420" preserveAspectRatio="xMaxYMin meet" aria-hidden="true" focusable="false">
  <path class="t4" d="M-20 -20H250C262 40 214 78 158 88C92 100 74 150 18 158C-2 161 -20 154 -20 154Z" />
  <path class="t1" d="M176 -20H410V214C372 236 330 220 300 184C268 146 236 142 208 104C182 70 170 24 176 -20Z" />
  <path class="t3" d="M420 122V404C396 400 384 368 356 346C326 322 298 306 304 262C309 224 334 206 354 178C372 152 392 130 420 122Z" />
  <g class="linky">
    <path d="M232 -20C230 30 252 70 290 96C330 124 362 128 410 118" />
    <path d="M252 -20C251 22 270 56 302 78C336 101 366 105 410 97" />
    <path d="M272 -20C272 14 288 42 314 60C342 79 370 83 410 76" />
    <path d="M292 -20C293 6 306 28 326 42C348 57 374 61 410 55" />
  </g>
</svg>
<svg class="dole netlacit" viewBox="0 0 390 300" preserveAspectRatio="xMinYMax meet" aria-hidden="true" focusable="false">
  <path class="t2" d="M-20 96C40 84 82 112 96 156C110 200 164 190 206 214C246 236 262 276 258 320H-20Z" />
  <path class="t1" d="M-20 188C24 184 58 206 72 240C84 270 82 300 78 320H-20Z" />
</svg>

<style>
  svg {
    position: fixed;
    z-index: -1;
    pointer-events: none;
    width: min(390px, 100vw);
  }
  .hore {
    top: 0;
    right: 0;
  }
  .dole {
    bottom: 0;
    left: 0;
  }
  .t1 { fill: var(--t1); }
  .t2 { fill: var(--t2); }
  .t3 { fill: var(--t3); }
  .t4 { fill: var(--t4); }
  /* Na širokej obrazovke by ľavý tvar končil rovným rezom uprostred plochy. */
  @media (min-width: 600px) {
    .hore .t4 { display: none; }
  }
  .linky {
    fill: none;
    stroke: var(--stol);
    stroke-width: 1.6;
  }
</style>
