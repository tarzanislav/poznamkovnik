<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresby titulkov v kóde (vektory a naše maľované obrázky), kým nepríde hra-titul-<id>.webp. -->
<script lang="ts">
  import { obrazok } from './obrazky'

  let { id }: { id: string } = $props()
  const u = $props.id()

  const KAMENE = [
    { x: 52, y: 92, obraz: 'symbol-duha' },
    { x: 104, y: 92, obraz: 'pochvala-srdiecka' },
    { x: 156, y: 92, obraz: 'symbol-lietadlo' },
    { x: 78, y: 32, obraz: 'symbol-lienka' },
    { x: 130, y: 32, obraz: 'clen-drak' },
  ]
  const CISLA = [
    [5, 0, 0, 25], [3, 1, 0, 230], [0, 2, 0, 0],
    [0, 0, 1, 0], [8, 1, 1, 150], [1, 2, 1, 300],
    [7, 0, 2, 85], [0, 1, 2, 0], [6, 2, 2, 350],
  ] as const
</script>

<svg viewBox="0 0 240 180" focusable="false">
  <defs>
    <linearGradient id="{u}-telo" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stop-color="#b6e36a" /><stop offset="0.5" stop-color="#6cc34f" /><stop offset="1" stop-color="#2f9d58" /></linearGradient>
    <radialGradient id="{u}-hlava" cx="0.4" cy="0.3" r="0.8"><stop offset="0" stop-color="#8fdc74" /><stop offset="1" stop-color="#2a9152" /></radialGradient>
    <radialGradient id="{u}-jablko" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#ff9d84" /><stop offset="0.45" stop-color="#e8413f" /><stop offset="1" stop-color="#a81731" /></radialGradient>
    <linearGradient id="{u}-kamen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf4" /><stop offset="1" stop-color="#f1e6cc" /></linearGradient>
    <linearGradient id="{u}-bok" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#e2d2ab" /><stop offset="0.56" stop-color="#3fae7c" /><stop offset="1" stop-color="#1f7d57" /></linearGradient>
    <linearGradient id="{u}-rub" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f7bea" /><stop offset="1" stop-color="#5a45b8" /></linearGradient>
    <linearGradient id="{u}-drevo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdca0" /><stop offset="0.5" stop-color="#e2a55c" /><stop offset="1" stop-color="#a9662d" /></linearGradient>
    <linearGradient id="{u}-mosadz" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#fff3c2" /><stop offset="0.5" stop-color="#eec05a" /><stop offset="1" stop-color="#a06c1c" /></linearGradient>
    <linearGradient id="{u}-veza" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#dcc9a5" /><stop offset="0.3" stop-color="#f3e6cb" /><stop offset="1" stop-color="#9d8669" /></linearGradient>
    <filter id="{u}-tien" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#1a2233" flood-opacity="0.32" /></filter>
  </defs>

  {#if id === 'had'}
    <g filter="url(#{u}-tien)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M34 142c26 14 52 10 58-10s-22-32-8-52 46-18 58 4-4 42 14 54 44 4 46-22" stroke="#1f7a45" stroke-width="31" />
      <path d="M34 142c26 14 52 10 58-10s-22-32-8-52 46-18 58 4-4 42 14 54 44 4 46-22" stroke="url(#{u}-telo)" stroke-width="27" />
      <path d="M36 137c24 12 46 8 51-9s-22-34-7-54 48-19 61 3-3 41 14 52 38 4 40-17" stroke="#fff" stroke-width="5" opacity="0.32" />
    </g>
    <g transform="translate(202 100)" filter="url(#{u}-tien)">
      <path d="M0-22v-9m0 0-4-5m4 5 4-5" fill="none" stroke="#e5484d" stroke-width="3.4" stroke-linecap="round" />
      <ellipse rx="21" ry="24" fill="url(#{u}-hlava)" />
      <circle cx="-10" cy="-8" r="8" fill="#fff" /><circle cx="10" cy="-8" r="8" fill="#fff" />
      <circle cx="-9" cy="-10" r="4.4" fill="#26313f" /><circle cx="11" cy="-10" r="4.4" fill="#26313f" />
      <circle cx="-7.5" cy="-11.8" r="1.5" fill="#fff" /><circle cx="12.5" cy="-11.8" r="1.5" fill="#fff" />
    </g>
    <g transform="translate(176 38) scale(0.92)" filter="url(#{u}-tien)">
      <path d="M0-8c-8-8-24-4-24 12 0 14 11 25 19 25 3 0 3-1 5-1s2 1 5 1c8 0 19-11 19-25C24-12 8-16 0-8z" transform="translate(0 -3)" fill="url(#{u}-jablko)" />
      <path d="M0-10c0-6 2-10 6-13" fill="none" stroke="#7a4a22" stroke-width="3.6" stroke-linecap="round" />
      <path d="M4-15c5-8 13-9 19-7-3 7-11 11-19 7z" fill="#5cb84c" />
      <path d="M-16 1c0-6 3-9 7-10" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" opacity="0.7" />
    </g>
  {:else if id === 'mahjong'}
    {#each KAMENE as k, i (i)}
      <g transform="translate({k.x} {k.y})" filter="url(#{u}-tien)">
        <rect x="4" y="6" width="48" height="62" rx="9" fill="url(#{u}-bok)" />
        <rect width="48" height="60" rx="8" fill="url(#{u}-kamen)" />
        <rect x="1" y="1" width="46" height="58" rx="7" fill="none" stroke="#fff" stroke-width="1.6" opacity="0.9" />
        <image href={obrazok(k.obraz)} x="4" y="10" width="40" height="40" />
      </g>
    {/each}
  {:else if id === 'sudoku'}
    <g transform="translate(120 90) rotate(-7) translate(-69 -69)" filter="url(#{u}-tien)">
      <rect x="-7" y="-7" width="152" height="152" rx="22" fill="#33507f" />
      {#each CISLA as [n, x, y, o], i (i)}
        <g transform="translate({x * 47} {y * 47})">
          <rect y="2.5" width="44" height="44" rx="11" fill={n ? `oklch(66% calc(0.12 * var(--cs)) ${o})` : '#cbd5e6'} />
          <rect width="44" height="43" rx="11" fill={n ? `oklch(88% calc(0.085 * var(--cs)) ${o})` : '#f3f6fb'} />
          {#if n}<text x="22" y="32.5" text-anchor="middle" font-size="30" font-weight="700" fill={`oklch(36% calc(0.11 * var(--cs)) ${o})`}>{n}</text>{/if}
        </g>
      {/each}
    </g>
  {:else if id === 'dielna'}
    <g filter="url(#{u}-tien)">
      <rect x="-50" y="-6" width="100" height="12" rx="4" transform="translate(74 66) rotate(18)" fill="url(#{u}-drevo)" />
      <path d="M-46-3.4h92" transform="translate(74 66) rotate(18)" stroke="#fff3cf" stroke-width="2" stroke-linecap="round" opacity="0.7" />
      {#each [[31, 52], [117, 80]] as [x, y] (x)}<circle cx={x} cy={y} r="4.4" fill="url(#{u}-mosadz)" stroke="#7a4f14" stroke-width="1" />{/each}
    </g>
    <g transform="translate(58 124)" filter="url(#{u}-tien)">
      {#each { length: 9 } as _, i (i)}<rect x="-5.5" y="-33" width="11" height="14" rx="3" transform="rotate({i * 40})" fill="url(#{u}-mosadz)" />{/each}
      <circle r="25" fill="url(#{u}-mosadz)" /><circle r="16" fill="#fff6d8" opacity="0.5" /><circle r="7" fill="#7f5517" /><circle cx="-1.5" cy="-2" r="3.4" fill="#ffe9a8" />
    </g>
    <path d="M104 52q34-34 60 18 8 18 12 34" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 10" opacity="0.9" />
    <g transform="translate(104 48)" filter="url(#{u}-tien)">
      <circle r="17" fill="url(#{u}-jablko)" />
      <path d="M-15.6-6.5Q0 4 15.6-6.5M-16.6 3Q0 14 16.6 3" fill="none" stroke="#fff3da" stroke-width="3.4" />
      <ellipse cx="-6" cy="-9" rx="4.6" ry="2.8" transform="rotate(-32 -6 -9)" fill="#fff" opacity="0.9" />
    </g>
    <g transform="translate(180 136)" filter="url(#{u}-tien)">
      <path d="M-34-26H34L28 28Q0 33-28 28Z" fill="url(#{u}-drevo)" />
      {#each [-13, -5, 18, 25] as y, i (y)}{#each { length: 7 } as _, j (j)}<ellipse cx={(j - 3 + (i % 2) * 0.5) * 9} cy={y} rx="5" ry="3.3" fill="#f6cb88" stroke="#8a5426" stroke-width="1" stroke-opacity="0.55" />{/each}{/each}
      <path d="M-30 4H30l-1 8H-29z" fill="#35b3a4" />
      <path d="M-34-26Q0-10 34-26" fill="none" stroke="#8a5426" stroke-width="8" stroke-linecap="round" /><path d="M-34-27Q0-11 34-27" fill="none" stroke="#f0c283" stroke-width="5" stroke-linecap="round" />
    </g>
  {:else if id === 'hudba'}
    <g transform="translate(120 104) rotate(-5)" filter="url(#{u}-tien)">
      <rect x="-92" y="-44" width="184" height="96" rx="20" fill="#37286b" />
      <rect x="-92" y="-44" width="184" height="40" rx="20" fill="#fff" opacity="0.1" />
      {#each { length: 21 } as _, i (i)}
        {@const [x, y] = [(i % 7) * 24 - 83, Math.floor(i / 7) * 28 - 35]}
        {@const ma = [7, 15, 9, 3, 11, 5, 20].includes(i)}
        <rect {x} {y} width="22" height="25" rx="7" fill={ma ? `oklch(74% calc(0.17 * var(--cs)) ${20 + (i % 7) * 48})` : '#fff'} opacity={ma ? 1 : 0.13} />
        {#if ma}<ellipse cx={x + 11} cy={y + 7} rx="7" ry="3.6" fill="#fff" opacity="0.6" />{/if}
      {/each}
    </g>
    <g transform="translate(66 44) rotate(-12)" filter="url(#{u}-tien)"><path d="M0 20V-14l26-7V13" fill="none" stroke="#ffcf4d" stroke-width="7" stroke-linejoin="round" /><ellipse cx="-7" cy="21" rx="9" ry="7" fill="#ffcf4d" /><ellipse cx="19" cy="14" rx="9" ry="7" fill="#ffcf4d" /></g>
    <g transform="translate(182 38) rotate(10)" filter="url(#{u}-tien)"><path d="M0 18V-16q3 11 14 13" fill="none" stroke="#ff8f86" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" /><ellipse cx="-7" cy="19" rx="9" ry="7" fill="#ff8f86" /></g>
  {:else if id === 'stavby'}
    <g filter="url(#{u}-tien)">
      <path d="M120 78 228 128 120 176 12 128Z" fill="#9ccb63" /><path d="M12 128v9l108 48v-9ZM228 128v9l-108 48v-9Z" fill="#9a6c45" />
    </g>
    <g filter="url(#{u}-tien)">
      <path d="M34 92 92 118v34L34 126Z" fill="#e0cda9" /><path d="M34 92 54 83l58 26-20 9Z" fill="#f1e2c4" />
      <path d="M34 103.5 92 129.5M34 115 92 141" stroke="#a98d62" stroke-width="1.4" opacity="0.7" />
      <path d="M54 134v-15q0-10 9-8t9 12v20Z" fill="#7a4d2a" stroke="#f4e8cd" stroke-width="2.6" />
      {#each [36, 49, 62, 75] as x (x)}<path d="M{x} {92 + (x - 34) * 0.45}v-9l8 3.6v9Z" fill="#ecdcba" />{/each}
    </g>
    <g filter="url(#{u}-tien)">
      <path d="M84 62h44v88q-22 14-44 0Z" fill="url(#{u}-veza)" />
      <path d="M84 84q22 12 44 0M84 106q22 12 44 0M84 128q22 12 44 0" fill="none" stroke="#a98d62" stroke-width="1.4" opacity="0.7" />
      <path d="M99 108V95q7-11 14 0v13Z" fill="#ffd064" stroke="#f4e8cd" stroke-width="2.4" />
      <path d="M78 66q18-14 28-40 10 26 28 40-28 15-56 0Z" fill="url(#{u}-jablko)" />
      <path d="M106 28V12" stroke="#6b4a2b" stroke-width="2.4" /><path d="M107 11q9-4 20 2-7 3-4 8-9-3-16 0Z" fill="#ffc842" />
    </g>
    <g filter="url(#{u}-tien)">
      <path d="M146 66 176 79v77l-30-13Z" fill="#7cc4dc" /><path d="M206 66 176 79v77l30-13Z" fill="#3f86ad" /><path d="M146 66 176 53l30 13-30 13Z" fill="#8fc45d" />
      {#each [0, 1, 2, 3, 4] as j (j)}{#each [0, 1] as i (i)}
        <path d="M{149 + i * 14} {73 + i * 6 + j * 14.5}l10.5 4.6v9.5l-10.5-4.6Z" fill={(i + j * 2) % 3 ? '#c6ebf3' : '#ffd983'} /><path d="M{179 + i * 14} {83.5 - i * 6 + j * 14.5}l10.5-4.6v9.5l-10.5 4.6Z" fill={(i * 2 + j) % 3 ? '#6fb0cf' : '#ffc45f'} />
      {/each}{/each}
      <circle cx="168" cy="62" r="6.5" fill="#5fa145" /><circle cx="180" cy="61" r="8" fill="#76b64e" />
    </g>
    <g filter="url(#{u}-tien)"><path d="M133 152v14" stroke="#8a5c38" stroke-width="4" /><circle cx="127" cy="147" r="9" fill="#5fa145" /><circle cx="139" cy="146" r="9.5" fill="#6fae48" /><circle cx="133" cy="138" r="10" fill="#86c258" /></g>
  {:else}
    <g transform="translate(82 94) rotate(-13)" filter="url(#{u}-tien)">
      <rect x="-42" y="-54" width="84" height="108" rx="15" fill="#fff" />
      <rect x="-36" y="-48" width="72" height="96" rx="10" fill="url(#{u}-rub)" />
      <g fill="#fff" opacity="0.85"><path d="M0-22 5.6-6.8 22 0 5.6 6.8 0 22-5.6 6.8-22 0-5.6-6.8z" /><circle cx="-24" cy="-36" r="4" /><circle cx="24" cy="-36" r="4" /><circle cx="-24" cy="36" r="4" /><circle cx="24" cy="36" r="4" /></g>
    </g>
    <g transform="translate(154 88) rotate(9)" filter="url(#{u}-tien)">
      <rect x="-45" y="-58" width="90" height="116" rx="16" fill="#fff" />
      <rect x="-38" y="-51" width="76" height="102" rx="11" fill="oklch(93% calc(0.05 * var(--cs)) 85)" />
      <image href={obrazok('clen-liska')} x="-35" y="-36" width="70" height="70" />
    </g>
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  text {
    font-family: var(--pismo);
  }
</style>
