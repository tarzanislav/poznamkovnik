<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kresby titulkov Mandál, Omaľovánok a Návrhu izby, kým nepríde hra-titul-<id>.webp. -->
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
    {:else if id === 'izba'}
      <g transform="translate(-120 -92)">
        <g filter="url(#{u}-tien)">
          <path d="M26 60 120 13 214 60v61l-94 47-94-47Z" fill="#fbf6ea" />
          <path d="M31 62.500 120 18v56L31 118.500Z" fill="#8fb0c4" /><path d="M209 62.500 120 18v56l89 44.500Z" fill="#b4cfdd" />
          <path d="M120 74 209 118.500 120 163 31 118.500Z" fill="#e6b87c" />
        </g>
        <path d="M97.800 85.100 186.800 129.600M75.500 96.300l89 44.500M53.300 107.400l89 44.500" stroke="#c08a4c" stroke-width="1.300" opacity="0.600" />
        <path d="M120 74 209 118.500v-4L120 70 31 114.500v4Z" fill="#fffdf6" />
        <path d="M48 66 84 48v34l-36 18Z" fill="#fffdf6" /><path d="M51.500 67.500 64.500 61v28.500l-13 6.500ZM67.500 59.500l13-6.500v28.500l-13 6.500Z" fill="#8ed0f2" /><path d="M51.500 84.500l13-9v14l-13 6.500ZM67.500 78l13-3v6.500l-13 6.500Z" fill="#7dba66" />
        <path d="M168 62l20 10v20l-20-10Z" fill="#b97a48" /><path d="M170.500 66.500l15 7.500v14l-15-7.500Z" fill="#fff3dc" /><path d="M170.500 77l6-2 9 9v4l-15-7.500Z" fill="#e0785a" />
        <ellipse cx="112" cy="133" rx="35" ry="17" fill="#eebb4e" /><ellipse cx="112" cy="133" rx="25" ry="12" fill="none" stroke="#fff3cf" stroke-width="3.500" /><ellipse cx="112" cy="133" rx="11" ry="5" fill="#fff3cf" />
        <g filter="url(#{u}-tien)">
          <path d="M116 88q0-9 9-5l49 24.500q8 4 8 12v9l-66-33Z" fill="#6fa578" />
          <path d="M113 99q6-9 13-4l42 21q5 3 3 11l-15 9-45-22Z" fill="#8cc093" /><path d="M141 102.500v11" stroke="#5c8f66" stroke-width="1.600" />
          <path d="M104 104q0-8 7-8t7 9v17l-14-7ZM152 128q0-8 7-8t7 9v17l-14-7Z" fill="#7bb284" /><path d="M118 105l14-7v13l-14 11ZM166 129l15-8v14l-15 11Z" fill="#5c8f66" /><path d="M104 115l48 24v7l-48-24Z" fill="#6fa578" />
          <path d="M124 93l13 2 2 13-13-2Z" fill="#f0a24a" />
        </g>
        <g filter="url(#{u}-tien)"><path d="M62 122 66 94M66 94l5 29M66 94v34" stroke="#a9713f" stroke-width="2.600" stroke-linecap="round" /><path d="M57.500 74h17l5 21q-13.500 6-27 0Z" fill="#ffe9ad" /><ellipse cx="66" cy="74" rx="8.500" ry="2.800" fill="#fffbe8" /></g>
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
