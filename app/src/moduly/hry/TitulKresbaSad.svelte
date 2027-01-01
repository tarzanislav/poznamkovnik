<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresby titulkov hier zo sadu a zo záhrady, kým nepríde hra-titul-<id>.webp. -->
<script lang="ts" module>
  export const KRESLENE_SADU: readonly string[] = ['ovocie']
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
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
