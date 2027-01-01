<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresby titulkov doskových a kartových hier, kým nepríde hra-titul-<id>.webp. -->
<script lang="ts" module>
  export const KRESLENE: readonly string[] = ['sach', 'dama', 'piskvorky', 'styri', 'pasians', 'pavuk', 'volne', 'prsi', 'sedma', 'pyramida', 'mlyn', 'kocky']
</script>

<script lang="ts">
  import { obrazokHry } from './obrazky'

  let { id }: { id: string } = $props()
  const u = $props.id()
  const SRDCE = 'M0 11C-6.5 6-11 2-11-3.5-11-7-8.5-9.5-5.3-9.5-3-9.5-1-8.2 0-6.3 1-8.2 3-9.5 5.3-9.5 8.5-9.5 11-7 11-3.5 11 2 6.5 6 0 11Z'
  const PIKA = 'M0-11.5C2-7 10.5-3.5 10.5 2c0 3-2.3 5-5 5-1.7 0-3.1-.8-4.1-2 .1 2.2 1 4.2 2.7 5.7h-8.2C-2.4 9.2-1.5 7.2-1.4 5c-1 1.2-2.4 2-4.1 2-2.7 0-5-2-5-5 0-5.5 8.5-9 10.5-13.5Z'
  const KARO = 'M0-12C2-7.5 5-3.5 9 0 5 3.5 2 7.5 0 12-2 7.5-5 3.5-9 0-5-3.5-2-7.5 0-12Z'
  const LIST = 'M0-12c6 4 9.5 8.5 9.5 13 0 4-3.7 6.3-8.7 5.2V12h-1.6V6.2C-5.8 7.3-9.5 5-9.5 1c0-4.5 3.5-9 9.5-13Z'
  interface Kar { readonly x: number; readonly y: number; readonly r: number; readonly z: string; readonly d: string; readonly f: string; readonly m?: number }
  const [C, T] = ['#d42a3c', '#26314a']
  const KARTY: Readonly<Record<string, readonly Kar[]>> = {
    pasians: [{ x: 74, y: 96, r: -17, z: 'Q', d: KARO, f: C }, { x: 118, y: 86, r: -2, z: 'K', d: SRDCE, f: C }, { x: 164, y: 95, r: 14, z: 'A', d: PIKA, f: T }],
    pavuk: [{ x: 84, y: 100, r: -12, z: '8', d: PIKA, f: T }, { x: 128, y: 98, r: 4, z: '7', d: PIKA, f: T }],
    pyramida: [[0, 0, 'K', SRDCE], [-1, 1, '5', PIKA], [1, 1, 'A', KARO], [-2, 2, '8', KARO], [0, 2, '6', PIKA], [2, 2, '7', SRDCE]].map(([x, y, z, d]) => ({ x: 120 + (x as number) * 28, y: 46 + (y as number) * 37, r: 0, z: z as string, d: d as string, f: d === PIKA ? T! : C!, m: 0.69 })),
    volne: [{ x: 66, y: 92, r: 0, z: '7', d: SRDCE, f: C }, { x: 174, y: 92, r: 0, z: 'A', d: KARO, f: C }],
    prsi: [{ x: 86, y: 104, r: -13, z: '7', d: LIST, f: '#2f8b43' }, { x: 138, y: 100, r: 9, z: '7', d: SRDCE, f: C }],
    sedma: [{ x: 66, y: 100, r: -20, z: '10', d: LIST, f: '#2f8b43' }, { x: 108, y: 90, r: -5, z: 'E', d: SRDCE, f: C }, { x: 156, y: 92, r: 11, z: '7', d: SRDCE, f: C }],
  }
</script>

<svg viewBox="0 0 240 180" focusable="false">
  <defs>
    <linearGradient id="{u}-papier" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0.3" stop-color="#fffefb" /><stop offset="1" stop-color="#f1eada" /></linearGradient>
    <linearGradient id="{u}-stena" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b97d8" /><stop offset="1" stop-color="#2b5f9f" /></linearGradient>
    <radialGradient id="{u}-svetly" cx="0.38" cy="0.28" r="0.85"><stop offset="0" stop-color="#ffeec9" /><stop offset="0.6" stop-color="#e5b777" /><stop offset="1" stop-color="#b27c43" /></radialGradient>
    <radialGradient id="{u}-tmavy" cx="0.38" cy="0.28" r="0.85"><stop offset="0" stop-color="#b87249" /><stop offset="0.6" stop-color="#7d4124" /><stop offset="1" stop-color="#4a2412" /></radialGradient>
    <radialGradient id="{u}-zlty" cx="0.36" cy="0.28" r="0.85"><stop offset="0" stop-color="#fff2b0" /><stop offset="0.55" stop-color="#fbbf2d" /><stop offset="1" stop-color="#cf8508" /></radialGradient>
    <radialGradient id="{u}-cerveny" cx="0.36" cy="0.28" r="0.85"><stop offset="0" stop-color="#ffaca0" /><stop offset="0.55" stop-color="#e23c46" /><stop offset="1" stop-color="#9d1530" /></radialGradient>
    <filter id="{u}-tien" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#1a2233" flood-opacity="0.32" /></filter>
  </defs>

  {#if id === 'sach'}
    <g filter="url(#{u}-tien)">
      <image href={obrazokHry('dama-cierna')} x="106" y="18" width="128" height="128" />
      <image href={obrazokHry('kral-biela')} x="26" y="10" width="146" height="146" />
      <image href={obrazokHry('pesiak-biela')} x="0" y="58" width="104" height="104" />
      <image href={obrazokHry('jazdec-cierna')} x="128" y="52" width="112" height="112" />
    </g>
  {:else if id === 'dama'}
    {#each [[78, 132, 0], [78, 114, 0], [162, 132, 1], [162, 114, 1], [162, 96, 1], [120, 92, 0]] as [x, y, t], i (i)}
      <g transform="translate({x} {y})" filter="url(#{u}-tien)">
        <path d="M-42 0v11a42 21 0 0 0 84 0V0Z" fill={t ? '#3d1d0e' : '#9c6934'} /><ellipse rx="42" ry="21" fill="url(#{u}-{t ? 'tmavy' : 'svetly'})" />
        <ellipse rx="28" ry="13.5" fill="none" stroke="#2a1206" stroke-opacity="0.4" stroke-width="1.8" /><ellipse rx="14" ry="6.5" fill="none" stroke="#2a1206" stroke-opacity="0.4" stroke-width="1.8" />
      </g>
    {/each}
    <path d="M95 84 88 46l18 13 14-26 14 26 18-13-7 38c-14 7-36 7-50 0Z" fill="#ffd257" stroke="#a66f10" stroke-width="2.5" stroke-linejoin="round" filter="url(#{u}-tien)" /><circle cx="120" cy="69" r="5" fill="#d63b4a" />
  {:else if id === 'mlyn'}
    <g transform="translate(120 90) rotate(-5)" filter="url(#{u}-tien)">
      <rect x="-80" y="-76" width="160" height="152" rx="9" fill="#7d4f30" /><rect x="-74" y="-70" width="148" height="140" rx="5" fill="#e2b678" />
      <path d="M-58-56H58V56H-58ZM-36-35H36V35H-36ZM-15-15H15V15H-15ZM0-56v41M0 15v41M-58 0h43M15 0h43" fill="none" stroke="#4a2410" stroke-width="3.6" stroke-linejoin="round" />
      <path d="M-58-56H58" stroke="#ffcf3d" stroke-width="7" stroke-linecap="round" />
    </g>
    {#each [[57, 39, 0], [115, 34, 0], [173, 29, 0], [102, 76, 1], [159, 88, 1], [87, 128, 1], [126, 144, 0]] as [x, y, t], i (i)}
      <g transform="translate({x} {y})" filter="url(#{u}-tien)"><path d="M-16 0v5a16 14 0 0 0 32 0V0Z" fill={t ? '#3d1d0e' : '#9c6934'} /><ellipse rx="16" ry="14" fill="url(#{u}-{t ? 'tmavy' : 'svetly'})" /><ellipse rx="9.5" ry="8" fill="none" stroke="#2a1206" stroke-opacity="0.4" stroke-width="1.6" /></g>
    {/each}
  {:else if id === 'kocky'}
    {#each [[78, 108, -14, [[0, 0], [-11, -11], [11, 11], [11, -11], [-11, 11]], 54], [158, 112, 11, [[-10, -11], [-10, 0], [-10, 11], [10, -11], [10, 0], [10, 11]], 54], [122, 56, 4, [[0, 0]], 46]] as [x, y, r, bodky, d], i (i)}
      <g transform="translate({x} {y}) rotate({r}) scale({(d as number) / 54})" filter="url(#{u}-tien)">
        <path d="M-27-22h54v40a11 11 0 0 1-11 11h-32a11 11 0 0 1-11-11Z" transform="translate(0 8)" fill="#cdb184" /><rect x="-27" y="-29" width="54" height="54" rx="11" fill="url(#{u}-papier)" />
        {#each bodky as [number, number][] as [bx, by], j (j)}<circle cx={bx} cy={by - 2} r={i === 2 ? 8 : 5} fill={i === 2 ? '#d42a3c' : '#26314a'} />{/each}
      </g>
    {/each}
  {:else if id === 'piskvorky'}
    <g transform="translate(120 90) rotate(-6)" filter="url(#{u}-tien)">
      <rect x="-76" y="-66" width="152" height="132" rx="9" fill="url(#{u}-papier)" />
      <path d="M-38-66V66M0-66V66M38-66V66M-76-33H76M-76 0H76M-76 33H76" stroke="#4680be" stroke-opacity="0.45" stroke-width="1.5" />
      <g fill="none" stroke-width="6.5" stroke-linecap="round">
        {#each [[-57, -49.5], [-19, -16.5], [19, 16.5], [57, 49.5]] as [x, y] (x)}<path d="M{x! - 10} {y! - 9}l20 18m0-18-20 18" stroke="#2f6fd0" />{/each}
        {#each [[19, -16.5], [-19, 16.5], [57, -16.5]] as [x, y], i (i)}<circle cx={x} cy={y} r="10.5" stroke="#dc3f4b" />{/each}
      </g>
    </g>
  {:else if id === 'styri'}
    <g filter="url(#{u}-tien)"><rect x="44" y="24" width="152" height="118" rx="14" fill="url(#{u}-stena)" /><rect x="34" y="138" width="172" height="13" rx="6" fill="#7d4f30" /></g>
    {#each [0, 1, 2, 2, 0, 2, 1, 1, 1, 2, 1, 2] as f, i (i)}
      {@const [x, y] = [65 + (i % 4) * 36.6, 44 + Math.floor(i / 4) * 37.5]}
      <circle cx={x} cy={y} r="15" fill={f ? `url(#${u}-${f === 1 ? 'zlty' : 'cerveny'})` : '#16304f'} stroke="#1c4479" stroke-width="2.5" />
    {/each}
  {:else}
    {#if id === 'volne'}{#each [66, 120, 174] as x (x)}<rect x={x - 25} y="56" width="50" height="72" rx="7" fill="#123" fill-opacity="0.13" stroke="#fff" stroke-opacity="0.7" stroke-width="2.5" stroke-dasharray="6 5" />{/each}{/if}
    {#each KARTY[id] ?? [] as k, i (i)}
      <g transform="translate({k.x} {id === 'volne' ? k.y - i * 18 : k.y}) rotate({k.r}) scale({k.m ?? 1})" filter="url(#{u}-tien)">
        <rect x="-37" y="-52" width="74" height="104" rx="9" fill="url(#{u}-papier)" stroke="#6e5a3c" stroke-opacity="0.35" />
        <text x="-31" y="-20" font-size="33" letter-spacing={k.z.length > 1 ? -3 : 0} fill={k.f}>{k.z}</text><path d={k.d} fill={k.f} transform="translate(21 -33) scale(0.95)" /><path d={k.d} fill={k.f} transform="translate(0 19) scale(2.1)" />
      </g>
    {/each}
    {#if id === 'pavuk'}
      <g filter="url(#{u}-tien)"><path d="M184 0v62" stroke="#fff" stroke-width="2" /><path d="M184 84c-14-14-24-12-28-2M184 84c14-14 24-12 28-2M184 90c-16-5-27 0-30 12M184 90c16-5 27 0 30 12M184 94c-12 2-20 10-20 22M184 94c12 2 20 10 20 22" fill="none" stroke="#3b3152" stroke-width="4" stroke-linecap="round" /><circle cx="184" cy="84" r="21" fill="#5d4d86" /><circle cx="177" cy="82" r="6.5" fill="#fff" /><circle cx="191" cy="82" r="6.5" fill="#fff" /><circle cx="178" cy="83.5" r="3" fill="#241b38" /><circle cx="190" cy="83.5" r="3" fill="#241b38" /><path d="M178 94c4 3.5 8 3.5 12 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" /></g>
    {:else if id === 'prsi'}
      <g fill="#5aa9ea" stroke="#fff" stroke-width="1.5">{#each [[38, 44], [70, 22], [112, 30], [158, 20], [196, 46], [206, 96], [30, 100]] as [x, y] (x)}<path d="M{x} {y}c6 8 8 12 8 15.5a8 8 0 0 1-16 0c0-3.5 2-7.5 8-15.5Z" />{/each}</g>
    {/if}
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
