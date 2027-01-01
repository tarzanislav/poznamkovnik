<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresby titulkov hier zo sadu a zo záhrady, kým nepríde hra-titul-<id>.webp. -->
<script lang="ts" module>
  export const KRESLENE_SADU: readonly string[] = ['ovocie', 'krtko', 'potrubie']
</script>

<script lang="ts">
  let { id }: { id: string } = $props()
  const u = $props.id()
</script>

<svg viewBox="0 0 240 180" focusable="false">
  <defs>
    <linearGradient id="{u}-drevo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8bd84" /><stop offset="1" stop-color="#b9824a" /></linearGradient>
    <linearGradient id="{u}-list" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b4e86e" /><stop offset="1" stop-color="#2f8238" /></linearGradient>
    <filter id="{u}-tien" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#1a2233" flood-opacity="0.32" /></filter>
    <radialGradient id="{u}-jablko" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffb196" /><stop offset="0.45" stop-color="#e63a3a" /><stop offset="1" stop-color="#96112d" /></radialGradient>
    <radialGradient id="{u}-pomaranc" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffdf9a" /><stop offset="0.45" stop-color="#fb9a2c" /><stop offset="1" stop-color="#c8550c" /></radialGradient>
    <radialGradient id="{u}-hrozno" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#dcb9ff" /><stop offset="0.45" stop-color="#8a52d0" /><stop offset="1" stop-color="#431b7e" /></radialGradient>
    <radialGradient id="{u}-melon" cx="0.36" cy="0.28" r="0.82"><stop offset="0" stop-color="#8be07a" /><stop offset="0.45" stop-color="#3da24a" /><stop offset="1" stop-color="#135a2d" /></radialGradient>
  </defs>

  {#if id === 'ovocie'}
    <g filter="url(#{u}-tien)">
      <circle cx="122" cy="68" r="46" fill="url(#{u}-melon)" />
      <g stroke="#14522a" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.6"><path d="M98 32c-9 14-13 30-10 50M120 24c-6 16-8 34-6 56M142 28c-3 16-3 34 0 52M158 42c0 12 1 24 4 36" /></g>
      <ellipse cx="102" cy="44" rx="14" ry="8" fill="#fff" opacity="0.5" transform="rotate(-34 102 44)" />
    </g>
    <g filter="url(#{u}-tien)">
      {#each [[38, 66], [60, 64], [82, 68], [48, 84], [71, 85], [60, 102]] as [x, y], i (i)}<circle cx={x} cy={y} r="14" fill="url(#{u}-hrozno)" /><circle cx={x! - 5} cy={y! - 5} r="3" fill="#fff" opacity="0.6" />{/each}
      <path d="M62 52c0-10 2-15 6-20" fill="none" stroke="#6f4a25" stroke-width="4" stroke-linecap="round" /><path d="M66 44c4-13 17-18 32-15-3 13-17 21-32 15z" fill="url(#{u}-list)" />
    </g>
    <g transform="translate(168 88)" filter="url(#{u}-tien)">
      <path d="M0-16C-11-28-36-23-36 4c0 23 17 39 27 39 5 0 6-2 9-2s4 2 9 2c10 0 27-16 27-39 0-27-25-32-36-20z" fill="url(#{u}-jablko)" />
      <path d="M0-12c0-10 2-16 8-22" fill="none" stroke="#6f4a25" stroke-width="4.6" stroke-linecap="round" /><path d="M4-23c4-12 16-17 30-14-3 12-16 19-30 14z" fill="url(#{u}-list)" />
      <path d="M-25 2c0-9 4-14 10-16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.6" />
    </g>
    <g transform="translate(104 108)" filter="url(#{u}-tien)"><circle r="31" fill="url(#{u}-pomaranc)" /><ellipse cx="-11" cy="-13" rx="9" ry="5.5" fill="#fff" opacity="0.6" transform="rotate(-34 -11 -13)" /><path d="M0-28c5-10 16-14 28-11-3 11-15 17-28 11z" fill="url(#{u}-list)" /></g>
    <g filter="url(#{u}-tien)">
      <path d="M22 112h196l-12 50a8 8 0 0 1-8 6H42a8 8 0 0 1-8-6z" fill="url(#{u}-drevo)" />
      <path d="M27 131h186M31 149h178" stroke="#8c5b2c" stroke-width="2.4" opacity="0.55" />
      <path d="M22 112h196" stroke="#fff" stroke-width="2.4" opacity="0.55" />
      <g fill="#8c5b2c"><circle cx="38" cy="122" r="2.2" /><circle cx="202" cy="122" r="2.2" /><circle cx="41" cy="140" r="2.2" /><circle cx="199" cy="140" r="2.2" /></g>
      <path d="M120 127c-7 7-9 13-4 20 3 3 7 2 8-2 3 4 8 3 9-2 1-7-6-13-13-16z" fill="#8c5b2c" opacity="0.5" />
    </g>
  {:else if id === 'krtko'}
    <defs>
      <radialGradient id="{u}-krt" cx="0.38" cy="0.26" r="0.85"><stop offset="0" stop-color="#8e8aa6" /><stop offset="0.5" stop-color="#56516e" /><stop offset="1" stop-color="#2c2840" /></radialGradient>
      <radialGradient id="{u}-nos" cx="0.38" cy="0.26" r="0.85"><stop offset="0" stop-color="#ffc4c2" /><stop offset="0.5" stop-color="#f4808a" /><stop offset="1" stop-color="#c04a60" /></radialGradient>
      <radialGradient id="{u}-hlina" cx="0.4" cy="0.1" r="1"><stop offset="0" stop-color="#c08a56" /><stop offset="0.55" stop-color="#8a5732" /><stop offset="1" stop-color="#54301a" /></radialGradient>
      <linearGradient id="{u}-vlajka" x1="0" y1="0" x2="1" y2="0.5"><stop offset="0" stop-color="#ff7a6b" /><stop offset="0.55" stop-color="#e5383f" /><stop offset="1" stop-color="#b01a33" /></linearGradient>
    </defs>
    <g filter="url(#{u}-tien)">
      <rect x="183" y="42" width="7" height="112" rx="3.5" fill="#d9a868" /><circle cx="186.5" cy="42" r="5.5" fill="#ffd24d" />
      <path d="M190 48c14-7 22 6 40 0-3 7-7 11-7 16s4 8 7 14c-18 6-26-7-40 0z" fill="url(#{u}-vlajka)" />
    </g>
    <g filter="url(#{u}-tien)">
      <path d="M62 142C56 72 72 22 104 22s48 50 42 120z" fill="url(#{u}-krt)" />
      <path d="M72 70c3-20 13-33 27-36" stroke="#b9b5cf" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.5" />
      <ellipse cx="104" cy="97" rx="28" ry="20" fill="#cfc6d6" opacity="0.9" />
      <g fill="#fff"><circle cx="85" cy="65" r="11.5" /><circle cx="123" cy="65" r="11.5" /></g><g fill="#1d1a2b"><circle cx="88" cy="66" r="6.6" /><circle cx="120" cy="66" r="6.6" /></g><g fill="#fff"><circle cx="90.5" cy="63.4" r="2.4" /><circle cx="122.5" cy="63.4" r="2.4" /></g>
      <ellipse cx="104" cy="84" rx="13" ry="10" fill="url(#{u}-nos)" /><ellipse cx="100" cy="80.5" rx="4.2" ry="2.6" fill="#fff" opacity="0.8" />
      <path d="M92 102c5 8 19 8 24 0" stroke="#4b2a3c" stroke-width="3.8" stroke-linecap="round" fill="none" /><path d="M99.500 106.500h9v7.500h-9z" fill="#fff" />
      <g stroke="#2c2840" stroke-width="2" stroke-linecap="round" opacity="0.6"><path d="M76 90 55 84M76 97l-22 3M132 90l21-6M132 97l22 3" /></g>
    </g>
    <g filter="url(#{u}-tien)">
      <path d="M14 166c4-24 26-32 46-26 14-12 74-12 90 0 20-6 50 2 62 26z" fill="url(#{u}-hlina)" />
      <g fill="#dcae7c" opacity="0.7"><circle cx="42" cy="154" r="3.5" /><circle cx="92" cy="146" r="3" /><circle cx="132" cy="156" r="4" /><circle cx="172" cy="152" r="3" /><circle cx="68" cy="158" r="2.6" /></g>
      <g fill="#f9b0a5"><path d="M50 141c-4-13 4-21 13-21s16 8 13 21c-2 6-24 6-26 0z" /><path d="M132 141c-4-13 4-21 13-21s16 8 13 21c-2 6-24 6-26 0z" /></g>
      <g stroke="#a94f55" stroke-width="2.4" stroke-linecap="round"><path d="M58 130v11M67 130v11M140 130v11M149 130v11" /></g>
      <path d="M26 166c0-10-3-15-7-19M33 166c0-12 4-17 9-20M196 166c0-10-3-14-7-18M204 166c0-12 4-16 9-19" stroke="#3f9440" stroke-width="5" stroke-linecap="round" fill="none" />
    </g>
  {:else if id === 'potrubie'}
    <g filter="url(#{u}-tien)" fill="none" stroke-linejoin="round">
      {#each [['#4a566d', 31], ['#c3cddd', 26], ['#e9eef6', 19], ['#3d9be6', 14]] as const as [farba, hrubka] (farba)}
        <path d="M42 40v38q0 24 24 24h94q24 0 24 24v24M116 102q24 0 24-24v-22M100 102v42" stroke={farba} stroke-width={hrubka} stroke-linecap="round" />
      {/each}
      <path d="M42 42v36q0 24 24 24h94q24 0 24 24v18M140 90v-20M100 110v26" stroke="#fff" stroke-width="3.5" stroke-dasharray="9 16" stroke-linecap="round" opacity="0.85" />
      <path d="M26 80h32M84 86v32M152 86v32" stroke="#4a566d" stroke-width="6" stroke-linecap="round" />
    </g>
    <g transform="translate(42 42)" filter="url(#{u}-tien)">
      <circle r="31" fill="#8b92a2" />
      {#each { length: 10 } as _, i (i)}<rect x="-8" y="-31.5" width="16" height="12" rx="4" fill={['#dfe2e9', '#c6cad5', '#b3b8c6'][i % 3]} stroke="#6f7686" stroke-width="1.3" transform="rotate({i * 36})" />{/each}
      <circle r="20" fill="#3b4760" /><circle cy="1" r="18" fill="#4db6ef" /><path d="M-11-4c3-5 8-7 13-6M5 10c4-1 6-3 7-6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.8" />
    </g>
    {#each [[140, 46, '#ff85b0', '#cf3f78'], [100, 144, '#ffc62e', '#e08a0c'], [184, 146, '#a493f2', '#5a45b8']] as const as [x, y, f1, f2] (f1)}
      <g transform="translate({x} {y})" filter="url(#{u}-tien)">
        {#each { length: 7 } as _, i (i)}<ellipse cy="-16" rx="8" ry="12" fill={f1} stroke={f2} stroke-width="1.2" transform="rotate({i * 51.43})" />{/each}
        <circle r="9" fill="#fff0a0" stroke="#d98a10" stroke-width="1.6" />
      </g>
    {/each}
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
