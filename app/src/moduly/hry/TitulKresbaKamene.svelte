<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresby titulkov Go, Reversi a hier so slovami, kým nepríde hra-titul-<id>.webp. -->
<script lang="ts" module>
  export const KAMENE: readonly string[] = ['go', 'reversi', 'slovo', 'osemsmerovka']
</script>

<script lang="ts">
  let { id }: { id: string } = $props()
  const u = $props.id()
</script>

<svg viewBox="0 0 240 180" focusable="false">
  <defs>
    <linearGradient id="{u}-doska" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3cf8c" /><stop offset="1" stop-color="#d49d4f" /></linearGradient>
    <linearGradient id="{u}-celo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b37c38" /><stop offset="1" stop-color="#6f431a" /></linearGradient>
    <radialGradient id="{u}-cierny" cx="0.34" cy="0.24" r="0.9"><stop offset="0" stop-color="#b6c0ca" /><stop offset="0.22" stop-color="#5a636d" /><stop offset="0.6" stop-color="#262b31" /><stop offset="1" stop-color="#090b0d" /></radialGradient>
    <radialGradient id="{u}-biely" cx="0.34" cy="0.24" r="0.9"><stop offset="0" stop-color="#fff" /><stop offset="0.5" stop-color="#eef3f6" /><stop offset="0.85" stop-color="#bccbd4" /><stop offset="1" stop-color="#93a7b3" /></radialGradient>
    <filter id="{u}-tien" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#1a2233" flood-opacity="0.36" /></filter>
    <filter id="{u}-maly" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="2" dy="4" stdDeviation="2.2" flood-color="#3a1c04" flood-opacity="0.55" /></filter>
  </defs>
  {#if id === 'go'}
    <g filter="url(#{u}-tien)"><path d="M58 30H182L224 132H16Z" fill="url(#{u}-doska)" /><path d="M16 132H224V150a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4Z" fill="url(#{u}-celo)" /></g>
    <g stroke="#5a300c" stroke-opacity="0.75" stroke-width="1.5">
      {#each [0, 1, 2, 3, 4] as i (i)}{@const y = 42 + i * 14 + i * i * 1.6}{@const o = ((y - 30) / 102) * 42}<path d="M{66 - o} {y}H{174 + o}" />{/each}
      {#each [0, 1, 2, 3, 4, 5, 6] as i (i)}<path d="M{61 + i * 19.7} 42L{34.5 + i * 28.5} 123.6" />{/each}
    </g>
    <g filter="url(#{u}-maly)">
      {#each [[92, 57, 12, 1], [120, 57, 12, 2], [148, 57, 12, 2], [84, 76, 14, 1], [152, 76, 14, 1], [120, 76, 14, 2], [72, 99, 16, 1], [168, 99, 16, 1]] as [x, y, r, f], i (i)}<ellipse cx={x} cy={y! - r! * 0.34} rx={r} ry={r! * 0.68} fill="url(#{u}-{f === 1 ? 'cierny' : 'biely'})" />{/each}
      <ellipse cx="103" cy="118" rx="18.5" ry="13" fill="url(#{u}-cierny)" />
    </g>
    <g transform="translate(150 30) rotate(-14)" filter="url(#{u}-tien)"><ellipse rx="27" ry="19" fill="url(#{u}-biely)" /><ellipse cx="-9" cy="-7" rx="8" ry="4" fill="#fff" /></g>
  {:else if id === 'reversi'}
    <g filter="url(#{u}-tien)">
      <rect x="45" y="17" width="150" height="150" rx="11" fill="#7a4a2a" /><rect x="52" y="24" width="136" height="136" rx="5" fill="#0f4a35" />
      {#each { length: 16 } as _, i (i)}<rect x={54 + (i % 4) * 33.5} y={26 + Math.floor(i / 4) * 33.5} width="31.5" height="31.5" rx="3.5" fill="#2f9470" />{/each}
    </g>
    <g filter="url(#{u}-maly)">
      {#each [[1, 0, 2], [2, 0, 1], [0, 1, 1], [1, 1, 2], [3, 1, 2], [1, 2, 1], [3, 2, 1], [0, 3, 2], [2, 3, 2], [3, 3, 1]] as [x, y, f] (`${x}${y}`)}<circle cx={69.7 + x! * 33.5} cy={41.7 + y! * 33.5} r="13.2" fill="url(#{u}-{f === 1 ? 'cierny' : 'biely'})" />{/each}
    </g>
    <g transform="translate(138 76) rotate(-24)" filter="url(#{u}-tien)"><ellipse cy="6" rx="31" ry="15" fill="#20262d" /><path d="M-31 0v6a31 15 0 0 0 62 0V0Z" fill="#20262d" /><ellipse rx="31" ry="15" fill="url(#{u}-biely)" /><ellipse cx="-11" cy="-5" rx="9" ry="3.4" fill="#fff" /></g>
  {:else if id === 'slovo'}
    {#each [['S', 20, 52, -7, '#6b7684', '#9aa4b1'], ['L', 61, 46, 4, '#2b8f52', '#63c980'], ['O', 102, 50, -3, '#e0920f', '#ffd05c'], ['V', 143, 45, 5, '#2b8f52', '#63c980'], ['O', 184, 51, -5, '#2b8f52', '#63c980']] as const as [z, x, y, o, dolna, horna], i (i)}
      <g transform="translate({x + 18} {y + 22}) rotate({o})" filter="url(#{u}-tien)">
        <rect x="-20" y="-20" width="40" height="40" rx="9" fill={dolna} /><rect x="-20" y="-20" width="40" height="36" rx="9" fill={horna} /><path d="M-13-16.500H13" stroke="#fff" stroke-opacity="0.7" stroke-width="2.4" stroke-linecap="round" />
        <text y="9.500" font-size="28" text-anchor="middle" fill="#fff">{z}</text>
      </g>
    {/each}
    {#each [0, 1, 2, 3, 4] as i (i)}<rect x={40 + i * 33} y="112" width="28" height="28" rx="7" fill="#fff" fill-opacity="0.72" stroke="#1d5a38" stroke-opacity="0.35" stroke-width="1.5" />{/each}
  {:else if id === 'osemsmerovka'}
    <g filter="url(#{u}-tien)"><rect x="40" y="16" width="160" height="150" rx="14" fill="#fffdf6" /></g>
    <g fill="none" stroke-width="23" stroke-linecap="round" stroke-opacity="0.85"><path d="M62 38L157 133" stroke="#8fd3a4" /><path d="M178 38V110" stroke="#ffc870" /><path d="M62 143H126" stroke="#9cc8f5" /></g>
    {#each [...'MRKAOTASLKRIOEČRAVPKOKSAIIAPLESS'].slice(0, 20) as z, i (i)}<text x={62 + (i % 5) * 29 + 0} y={47 + Math.floor(i / 5) * 32} font-size="20" text-anchor="middle" fill="#2c3550">{z}</text>{/each}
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
    font-weight: 740;
  }
</style>
