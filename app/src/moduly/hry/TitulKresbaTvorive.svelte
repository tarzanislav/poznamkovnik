<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresby titulkov Mandál a Omaľovánok, kým nepríde hra-titul-<id>.webp. -->
<script lang="ts">
  let { id }: { id: string } = $props()
  const u = $props.id()
  const kolo = (n: number, posun = 0) => Array.from({ length: n }, (_, i) => ((i + posun) * 360) / n)
  const LUPEN = 'M0-34C11-44 17-58 0-77-17-58-11-44 0-34Z'
  const VNUTORNY = 'M0-12C12-20 14-36 0-47-14-36-12-20 0-12Z'
  const FARBY = ['#f2557c', '#f78b3d', '#f5c53a', '#5fbf63', '#2fb6c4', '#5b86ef', '#9a67e6', '#e564b8']
</script>

<svg viewBox="0 0 240 180" focusable="false">
  <defs>
    <radialGradient id="{u}-noc" cx="0.5" cy="0.42" r="0.62"><stop offset="0" stop-color="#3b2f72" /><stop offset="1" stop-color="#17142f" /></radialGradient>
    <linearGradient id="{u}-a" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff7ab8" /><stop offset="1" stop-color="#ffb35c" /></linearGradient>
    <linearGradient id="{u}-b" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#63e6d4" /><stop offset="1" stop-color="#7ea8ff" /></linearGradient>
    <filter id="{u}-tien" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#1a2233" flood-opacity="0.32" /></filter>
    <filter id="{u}-ziara" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.6" result="r" /><feMerge><feMergeNode in="r" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
  </defs>
  <g transform="translate(120 90)">
    {#if id === 'mandala'}
      <circle r="82" fill="url(#{u}-noc)" filter="url(#{u}-tien)" />
      <g fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#{u}-ziara)">
        {#each kolo(12) as r (r)}<path d="M0-26C22-34 21-62 0-75-21-62-22-34 0-26Z" stroke="url(#{u}-a)" stroke-width="2.4" transform="rotate({r})" />{/each}
        {#each kolo(12, 0.5) as r (r)}<path d="M0-9C15-20 13-40 0-51-13-40-15-20 0-9Z" stroke="url(#{u}-b)" stroke-width="2.2" transform="rotate({r})" />{/each}
        {#each kolo(12, 0.5) as r (r)}<circle cy="-69" r="2.9" fill="#ffe27a" transform="rotate({r})" /><circle cy="-58" r="1.7" fill="#fff" transform="rotate({r})" />{/each}
        <circle r="6" fill="#ffe27a" />
      </g>
    {:else}
      <circle r="82" fill="#fffdf8" filter="url(#{u}-tien)" />
      <g stroke="#3d3456" stroke-width="1.8" stroke-linejoin="round">
        {#each kolo(12, 0.5) as r, i (r)}<path d="M0-52C9-58 13-67 0-80-13-67-9-58 0-52Z" fill={i > 2 && i < 6 ? '#fff' : '#ffd95e'} transform="rotate({r})" />{/each}
        {#each kolo(12) as r, i (r)}<path d={LUPEN} fill={i > 2 && i < 6 ? '#fff' : FARBY[i % 8]} transform="rotate({r})" />{/each}
        <circle r="38" fill="#bfeef0" />
        {#each kolo(8) as r, i (r)}<path d={VNUTORNY} fill={i === 3 ? '#fff' : i % 2 ? '#f9a7c6' : '#f2557c'} transform="rotate({r}) scale(0.78)" />{/each}
        <circle r="10" fill="#ffd95e" />
      </g>
      <g transform="translate(37 36) rotate(-45)" filter="url(#{u}-tien)">
        <path d="M0 0-9 19H9Z" fill="#f3d3a4" /><path d="M0 0-3.6 7.6H3.6Z" fill="#9a67e6" />
        <path d="M-9 19H-3V74H-9Z" fill="#b58af0" /><path d="M-3 19H3V74H-3Z" fill="#9a67e6" /><path d="M3 19H9V74H3Z" fill="#7a49c4" />
      </g>
    {/if}
  </g>
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
