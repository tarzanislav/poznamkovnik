<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Drevená miska so zobratými kameňmi; priletia do nej z dosky. -->
<script lang="ts">
  let { f, pocet, popis }: { /** Farba kameňov v miske. */ f: number; pocet: number; popis: string } = $props()
  const u = $props.id()
  /** Kôpka: miesta od dna po vrch. */
  const KOPKA = [[24, 17], [35, 17], [29.5, 15], [18, 15], [41, 15], [24, 11.5], [35, 11.5], [29.5, 8.5]] as const
</script>

<span class="miska" role="img" aria-label={popis}>
  <svg viewBox="0 0 59 36" aria-hidden="true">
    <defs>
      <linearGradient id="{u}-d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c4a28" /><stop offset="0.28" stop-color="#c98a52" /><stop offset="0.55" stop-color="#a8693c" /><stop offset="1" stop-color="#5a3119" /></linearGradient>
      <radialGradient id="{u}-k" cx="0.34" cy="0.28" r="0.85">
        {#if f === 2}<stop offset="0" stop-color="#fff" /><stop offset="0.6" stop-color="#e2eaee" /><stop offset="1" stop-color="#9db0bb" />{:else}<stop offset="0" stop-color="#8b959f" /><stop offset="0.4" stop-color="#343a41" /><stop offset="1" stop-color="#0e1013" />{/if}
      </radialGradient>
    </defs>
    <ellipse cx="29.5" cy="13" rx="26" ry="8.5" fill="#3a1d0d" />
    {#each KOPKA.slice(0, pocet) as [x, y], i (i)}<ellipse class="kamen" cx={x} cy={y} rx="6.6" ry="5" fill="url(#{u}-k)" stroke="#000" stroke-opacity="0.25" stroke-width="0.5" />{/each}
    <path d="M3.5 13c0 4.7 11.6 8.5 26 8.5s26-3.8 26-8.5c0 12.5-9 21.5-26 21.5S3.5 25.5 3.5 13Z" fill="url(#{u}-d)" />
    <path d="M3.5 13c0 4.7 11.6 8.5 26 8.5s26-3.8 26-8.5" fill="none" stroke="#f0c690" stroke-opacity="0.75" stroke-width="1.3" />
  </svg>
  <b class="cisla">{pocet}</b>
</span>

<style>
  .miska {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  svg {
    display: block;
    width: 54px;
    height: 33px;
    filter: drop-shadow(0 2px 2px rgb(30 15 0 / 0.35));
  }
  .kamen {
    animation: padne calc(var(--pohyb) * 1.1) var(--krivka) backwards;
  }
  b {
    min-width: 1.2em;
    font-size: var(--p-3);
    font-weight: 700;
    text-align: right;
  }
  @keyframes padne {
    from {
      opacity: 0;
      transform: translateY(-9px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .kamen {
      animation-name: none;
    }
  }
</style>
