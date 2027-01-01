<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Chlpáčik: vymyslené zvieratko, ktoré vyzerá presne podľa svojich génov. Kreslí sa do štvorca 200 × 200. -->
<script lang="ts">
  import type { Vzhlad } from './logika'

  let { v, mlada = false, spi = false, skace = false }: { v: Vzhlad; mlada?: boolean; spi?: boolean; /** radosť po splnení */ skace?: boolean } = $props()
  const u = $props.id()
  const FARBY = {
    modra: { s: '#bfe6ff', f: '#5fb3ee', t: '#2c72b8', b: '#e6f6ff', x: '#1f5a98' },
    zelena: { s: '#d3f5b8', f: '#7fcb62', t: '#3f8a3c', b: '#f0fbe2', x: '#2f6d30' },
    zlta: { s: '#fff0b0', f: '#fbc63f', t: '#c4821a', b: '#fff9df', x: '#a5660f' },
  } as const
  const f = $derived(FARBY[v.farba])
  /** Strapatý obrys: špičky srsti dookola tela. */
  const strapy = Array.from({ length: 56 }, (_, i) => {
    const a = (i / 56) * Math.PI * 2
    const r = i % 2 ? 1.19 - (i % 3) * 0.035 : 1.0
    // Špička je trochu pootočená, aby srsť padala nadol.
    const uhol = a + (i % 2 ? 0.07 * Math.sign(Math.cos(a) || 1) : 0)
    return `${i ? 'L' : 'M'}${(100 + Math.cos(uhol) * 63 * r).toFixed(1)} ${(118 + Math.sin(uhol) * 59 * r).toFixed(1)}`
  }).join('') + 'Z'
  const SKVRNY = [[62, 92, 9, 7], [141, 96, 10, 8], [52, 124, 8, 9], [150, 130, 9, 10], [122, 72, 7, 5.5], [82, 70, 6, 5], [66, 150, 7, 6], [137, 156, 8, 6]] as const
</script>

<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="{u}-t" cx="0.36" cy="0.26" r="0.86"><stop offset="0" stop-color={f.s} /><stop offset="0.5" stop-color={f.f} /><stop offset="1" stop-color={f.t} /></radialGradient>
    <radialGradient id="{u}-b" cx="0.45" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff" /><stop offset="1" stop-color={f.b} /></radialGradient>
    <linearGradient id="{u}-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe9" /><stop offset="0.5" stop-color="#f0d9a6" /><stop offset="1" stop-color="#b58a4a" /></linearGradient>
  </defs>
  <ellipse cx="100" cy="185" rx={mlada ? 48 : 60} ry="8" fill="#0b1a24" opacity="0.16" />
  <g transform={mlada ? 'translate(21 42) scale(0.79)' : ''}>
    <g class:skace>
      {#if v.chvost}<path d="M152 142C186 146 196 112 178 88 190 120 172 128 146 122Z" fill={f.f} stroke={f.t} stroke-width="2.500" stroke-linejoin="round" /><circle cx="179" cy="88" r="11" fill={f.s} stroke={f.t} stroke-width="2.500" />
      {:else}<path d="M152 140c13 2 24-5 22-16-2-9-15-10-16-1-1 7 8 9 10 4" fill="none" stroke={f.t} stroke-width="9" stroke-linecap="round" /><path d="M152 140c13 2 24-5 22-16-2-9-15-10-16-1-1 7 8 9 10 4" fill="none" stroke={f.f} stroke-width="5" stroke-linecap="round" />{/if}

      {#if v.usi}<g>{#each [-1, 1] as s (s)}<circle cx={100 + s * 44} cy="66" r="21" fill="url(#{u}-t)" stroke={f.t} stroke-width="2.500" /><circle cx={100 + s * 45} cy="68" r="11" fill="#ffb9b0" opacity="0.85" />{/each}</g>
      {:else}<g stroke-linejoin="round">{#each [1, -1] as s (s)}<g transform={s < 0 ? 'translate(200 0) scale(-1 1)' : ''}><path d="M56 88C44 62 40 40 45 22 66 32 82 50 88 70Z" fill="url(#{u}-t)" stroke={f.t} stroke-width="2.500" /><path d="M60 78C54 60 51 48 52 36 65 45 74 58 78 69Z" fill="#ffb9b0" opacity="0.85" /></g>{/each}</g>{/if}

      {#if v.srst}<path d={strapy} fill={f.f} stroke={f.t} stroke-width="1.500" stroke-linejoin="round" />{/if}
      <ellipse cx="72" cy="176" rx="19" ry="11" fill={f.t} /><ellipse cx="128" cy="176" rx="19" ry="11" fill={f.t} /><ellipse cx="71" cy="173" rx="17" ry="9" fill={f.f} /><ellipse cx="127" cy="173" rx="17" ry="9" fill={f.f} />
      <ellipse cx="100" cy="118" rx="62" ry="58" fill="url(#{u}-t)" stroke={f.t} stroke-width="2.500" />
      <ellipse cx="100" cy="142" rx="36" ry="29" fill="url(#{u}-b)" opacity="0.92" />
      {#if v.bodky}{#each SKVRNY as [x, y, rx, ry] (x)}<ellipse cx={x} cy={y} {rx} {ry} fill={f.x} opacity="0.72" />{/each}{/if}
      <path d="M58 86C66 70 82 63 98 63" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.5" />
      {#if v.srst}<path d="M84 64 90 46 98 60 104 42 109 60 119 47 118 66Z" fill={f.f} stroke={f.t} stroke-width="2" stroke-linejoin="round" />{/if}
      {#if v.rohy}<g stroke="#96703a" stroke-width="2" stroke-linejoin="round"><path d="M70 72C58 62 54 46 60 32 66 46 78 54 88 62Z" fill="url(#{u}-r)" /><path d="M130 72C142 62 146 46 140 32 134 46 122 54 112 62Z" fill="url(#{u}-r)" /><path d="M62 52 70 50M67 62 77 57M138 52 130 50M133 62 123 57" fill="none" opacity="0.55" /></g>{/if}

      {#if spi}<path d="M70 106q9 8 18 0M112 106q9 8 18 0" fill="none" stroke="#1d2b38" stroke-width="4.500" stroke-linecap="round" />
      {:else}<g class="oci">{#each [79, 121] as x (x)}<ellipse cx={x} cy="103" rx="13" ry="15" fill="#fff" /><ellipse cx={x + 1} cy="105" rx="8" ry="10" fill="#1d2b38" /><circle cx={x - 2} cy="100" r="3.600" fill="#fff" /><circle cx={x + 4} cy="109" r="1.800" fill="#fff" opacity="0.8" />{/each}</g>{/if}
      <ellipse cx="62" cy="121" rx="8" ry="5" fill="#ff8f86" opacity="0.5" /><ellipse cx="138" cy="121" rx="8" ry="5" fill="#ff8f86" opacity="0.5" />
      <path d="M94 119q6-5 12 0-1 6-6 6t-6-6Z" fill="#1d2b38" /><path d="M88 129q12 11 24 0" fill="none" stroke="#1d2b38" stroke-width="3.500" stroke-linecap="round" />
    </g>
  </g>
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
    filter: var(--cf);
  }
  .oci {
    transform-origin: 100px 104px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .oci {
      animation: zmurk calc(var(--pohyb) * 19) infinite;
    }
    .skace {
      animation: skok calc(var(--pohyb) * 2.4) var(--krivka) infinite alternate;
    }
  }
  @keyframes zmurk {
    0%,
    95%,
    100% {
      transform: none;
    }
    97.5% {
      transform: scaleY(0.08);
    }
  }
  @keyframes skok {
    to {
      transform: translateY(-14px);
    }
  }
</style>
