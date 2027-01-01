<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nástroje dvanástich remesiel; svetlo ide zľava zhora. -->
<script module lang="ts">
  export const REMESLA = ['kovac', 'hrnciar', 'tkac', 'stolar', 'vcelar', 'mlynar', 'rezbar', 'kosikar', 'pekar', 'debnar', 'sklar', 'obuvnik'] as const
  export type Remeslo = (typeof REMESLA)[number]
</script>

<script lang="ts">
  let { co }: { co: Remeslo } = $props()
  const u = $props.id()
</script>

<svg viewBox="0 0 200 160" aria-hidden="true">
  <defs>
    <linearGradient id="{u}d" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#f0c68a" /><stop offset="0.5" stop-color="#c98f52" /><stop offset="1" stop-color="#83512a" /></linearGradient>
    <linearGradient id="{u}k" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#eef2f6" /><stop offset="0.45" stop-color="#9ba5b1" /><stop offset="1" stop-color="#4d5662" /></linearGradient>
    <linearGradient id="{u}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8e97a3" /><stop offset="1" stop-color="#2f353e" /></linearGradient>
    <linearGradient id="{u}h" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" stop-color="#e5a67c" /><stop offset="0.35" stop-color="#c8764c" /><stop offset="1" stop-color="#7d3f22" /></linearGradient>
    <linearGradient id="{u}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2fbff" stop-opacity="0.95" /><stop offset="0.5" stop-color="#7fd0e0" stop-opacity="0.75" /><stop offset="1" stop-color="#2f8ba6" stop-opacity="0.9" /></linearGradient>
  </defs>
  <ellipse cx="102" cy="142" rx="72" ry="9" fill="#3a200c" opacity="0.2" />
  {#if co === 'kovac'}
    <path d="M40 92h74c18 0 36 4 46 10-12 9-30 12-46 12-8 2-12 6-12 12l16 14H62l16-14c0-8-6-12-14-14-10-2-20-8-24-20Z" fill="url(#{u}t)" /><path d="M40 92h74c18 0 36 4 46 10H42Z" fill="#c5ccd5" opacity="0.75" />
    <g transform="rotate(-32 96 56)"><rect x="52" y="50" width="104" height="11" rx="5.500" fill="url(#{u}d)" /><rect x="36" y="34" width="30" height="44" rx="5" fill="url(#{u}k)" /></g>
    <g fill="#ffb13d"><circle cx="30" cy="84" r="3" /><circle cx="22" cy="70" r="2.200" /><circle cx="44" cy="74" r="2" /></g>
  {:else if co === 'hrnciar'}
    <ellipse cx="100" cy="126" rx="66" ry="15" fill="#5d646e" /><ellipse cx="100" cy="121" rx="66" ry="15" fill="url(#{u}k)" /><ellipse cx="100" cy="121" rx="44" ry="9.500" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="1.500" />
    <path d="M76 120c-20-18-24-44-6-62 4-5 4-12 2-20h56c-2 8-2 15 2 20 18 18 14 44-6 62-12 5-36 5-48 0Z" fill="url(#{u}h)" /><ellipse cx="100" cy="38" rx="28" ry="7.500" fill="#e9b48e" /><ellipse cx="100" cy="39" rx="22" ry="5" fill="#4a2312" /><g fill="none" stroke="#fff" stroke-opacity="0.25" stroke-width="2"><path d="M62 78c22 9 54 9 76 0M62 92c22 9 54 9 76 0" /></g>
  {:else if co === 'tkac'}
    <g transform="rotate(-12 100 84)"><path d="M16 84C48 54 152 54 184 84 152 114 48 114 16 84Z" fill="url(#{u}d)" /><path d="M58 84c10-14 74-14 84 0-10 14-74 14-84 0Z" fill="#53301a" /><rect x="64" y="75" width="72" height="18" rx="8" fill="#c33f38" /><g stroke="#8c2320" stroke-width="1.600">{#each [70, 76, 82, 88, 94, 100, 106, 112, 118, 124, 130] as x (x)}<path d="M{x} 75l3 18" />{/each}</g><path d="M28 80c30-20 110-24 142 0" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round" /></g>
    <path d="M150 92c22 14 20 34-8 38-30 4-66-6-104 6" fill="none" stroke="#c33f38" stroke-width="3.500" stroke-linecap="round" />
  {:else if co === 'stolar'}
    <path d="M26 104h132c12 0 20 6 22 18v12H26c-6 0-8-3-8-9v-12c0-6 3-9 8-9Z" fill="url(#{u}d)" /><path d="M22 110h134" stroke="#fff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round" /><path d="M128 104c-4-20 2-38 16-42 8-2 14 4 12 12-8 4-8 16-4 30Z" fill="url(#{u}d)" /><path d="M44 104c0-16 6-26 16-26s16 10 16 26Z" fill="url(#{u}d)" /><path d="M84 104l22-44 14 6-16 38Z" fill="url(#{u}k)" /><path d="M76 66l34-10 4 12-34 10Z" fill="url(#{u}t)" />
    <path d="M92 104c-10-20-30-30-44-24 10 2 12 12 4 16-8 3-14-6-8-14" fill="none" stroke="#f2d3a0" stroke-width="6" stroke-linecap="round" />
  {:else if co === 'vcelar'}
    <rect x="62" y="60" width="62" height="74" rx="9" fill="url(#{u}k)" /><path d="M62 60h62c-4-22-18-34-44-40l-10 12c10 6 14 14 12 28Z" fill="url(#{u}t)" /><path d="M66 20l16-2-8 18Z" fill="#2f353e" /><path d="M66 72v50" stroke="#fff" stroke-opacity="0.6" stroke-width="4" stroke-linecap="round" /><path d="M128 70l38-10v66l-38-6Z" fill="url(#{u}h)" /><path d="M134 72v46M142 70v50M150 68v54M158 66v58" stroke="#5c2b14" stroke-width="2" /><path d="M166 58l8-3v74l-8-3Z" fill="url(#{u}d)" />
    <g fill="#eef1f5" opacity="0.85"><circle cx="58" cy="22" r="8" /><circle cx="44" cy="16" r="11" /><circle cx="26" cy="18" r="9" /></g><g transform="translate(34 74)"><ellipse rx="10" ry="7" fill="#f2b02e" /><path d="M-3-7v14M3-7v14" stroke="#3a2408" stroke-width="3" /><ellipse cx="-2" cy="-9" rx="5" ry="6" fill="#fff" opacity="0.8" /></g>
  {:else if co === 'mlynar'}
    <ellipse cx="100" cy="122" rx="68" ry="17" fill="#77716a" /><path d="M32 102v20h136v-20Z" fill="#8f887f" /><ellipse cx="100" cy="102" rx="68" ry="17" fill="#b9b2a8" /><path d="M40 72v22h120V72Z" fill="#a39c92" /><ellipse cx="100" cy="94" rx="60" ry="15" fill="#8f887f" /><path d="M40 72v20c14 18 106 18 120 0V72Z" fill="#aaa399" /><ellipse cx="100" cy="72" rx="60" ry="15" fill="#d6d0c6" /><ellipse cx="100" cy="72" rx="13" ry="4" fill="#4a453e" /><g stroke="#8f887f" stroke-width="2">{#each [0, 40, 80, 120, 160, 200, 240, 280, 320] as a (a)}<path d="M{100 + Math.cos(a / 57.3) * 20} {72 + Math.sin(a / 57.3) * 5.500}L{100 + Math.cos((a + 16) / 57.3) * 52} {72 + Math.sin((a + 16) / 57.3) * 13}" />{/each}</g><rect x="140" y="38" width="9" height="36" rx="4" fill="url(#{u}d)" /><path d="M36 118c-12 4-14 16-2 18h34c8-2 6-12-4-14Z" fill="#fbf5e6" />
  {:else if co === 'rezbar'}
    <g transform="rotate(-38 92 82)"><rect x="96" y="70" width="82" height="25" rx="12" fill="url(#{u}d)" /><rect x="88" y="73" width="12" height="19" rx="3" fill="#d8ad4a" /><path d="M88 76H30c-12 0-18 4-22 8 6 4 12 6 22 6h58Z" fill="url(#{u}k)" /><path d="M104 76h62" stroke="#fff" stroke-opacity="0.5" stroke-width="3" stroke-linecap="round" /></g>
    <path d="M20 132c14-18 44-20 60-6 12-10 34-8 42 6Z" fill="url(#{u}d)" /><path d="M34 118c-10-12 4-26 14-18 6 6-2 14-8 10" fill="none" stroke="#f2d3a0" stroke-width="5" stroke-linecap="round" />
  {:else if co === 'kosikar'}
    <path d="M44 78h112l-14 56H58Z" fill="#8a5a2c" />{#each [0, 1, 2, 3, 4] as r (r)}{#each [0, 1, 2, 3, 4, 5, 6] as s (s)}<rect x={46 + r * 2.600 + s * (15.600 - r * 0.7)} y={80 + r * 10.600} width={15.400 - r * 0.7} height="9.600" rx="4.800" fill={(r + s) % 2 ? '#e0ac66' : '#b9793a'} />{/each}{/each}<path d="M40 80c10-7 110-7 120 0" stroke="#d99f58" stroke-width="9" fill="none" stroke-linecap="round" /><path d="M58 78c0-70 84-70 84 0" fill="none" stroke="#a66a30" stroke-width="8" /><path d="M58 78c0-70 84-70 84 0" fill="none" stroke="#e7ba7a" stroke-width="2.500" stroke-dasharray="7 7" /><g stroke="#8a5a2c" stroke-width="3.500" stroke-linecap="round"><path d="M158 128l26-70M164 130l26-58M152 130l20-80" /></g>
  {:else if co === 'pekar'}
    <g transform="rotate(-20 100 90)"><rect x="92" y="84" width="100" height="10" rx="5" fill="url(#{u}d)" /><path d="M6 89c0-26 14-36 40-36h34c14 0 20 12 20 36s-6 36-20 36H46C20 125 6 115 6 89Z" fill="url(#{u}d)" /></g><path d="M22 96c0-24 20-36 42-36s44 12 40 32c-2 16-20 20-42 20s-40-2-40-16Z" fill="#c77d34" /><path d="M24 92c2-20 20-30 40-30s40 10 38 26c-10-10-66-10-78 4Z" fill="#eab063" /><g stroke="#f8dcae" stroke-width="4" stroke-linecap="round"><path d="M42 72l8 16M60 67l6 17M78 69l5 15" /></g><g fill="none" stroke="#d8c8b4" stroke-width="3" stroke-linecap="round" opacity="0.8"><path d="M46 48c-6-8 6-12 0-22M66 44c-6-8 6-12 0-22M86 48c-6-8 6-12 0-22" /></g>
  {:else if co === 'debnar'}
    <path d="M52 30h96c16 32 16 74 0 104H52c-16-30-16-72 0-104Z" fill="url(#{u}d)" /><g stroke="#6a3f1e" stroke-width="2" fill="none" opacity="0.7"><path d="M70 30c-10 34-10 70 0 104M88 30c-4 34-4 70 0 104M112 30c4 34 4 70 0 104M130 30c10 34 10 70 0 104" /></g><g fill="url(#{u}t)"><path d="M48 42h104l3 10H45ZM42 66h116v10H42ZM42 90h116v10H42ZM45 114h110l-3 10H48Z" /></g><ellipse cx="100" cy="30" rx="48" ry="9" fill="#e5b679" /><ellipse cx="100" cy="30" rx="41" ry="6.500" fill="#b9793f" /><circle cx="100" cy="83" r="6" fill="#4a2812" /><path d="M60 38v88" stroke="#fff" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round" />
  {:else if co === 'sklar'}
    <rect x="86" y="18" width="106" height="8" rx="4" transform="rotate(20 86 18)" fill="url(#{u}k)" /><path d="M92 26c-10 2-16 8-18 16-26 8-42 28-40 52 2 26 24 42 50 40 30-2 48-26 42-54-4-18-16-30-32-34 2-6 4-12 2-20Z" fill="url(#{u}s)" stroke="#d8f6fb" stroke-width="2" /><path d="M50 74c6-12 16-18 26-20" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" /><circle cx="52" cy="90" r="4.500" fill="#fff" opacity="0.9" /><path d="M106 110c6-6 10-14 10-22" stroke="#fff" stroke-opacity="0.6" stroke-width="4" stroke-linecap="round" fill="none" /><path d="M80 32c8-4 12-4 16-2l-4 12c-6-2-10-2-16 2Z" fill="#ffb054" opacity="0.85" />
  {:else}
    <path d="M40 46c20-8 36-4 40 8 4 18 16 28 40 34 30 6 48 16 48 32 0 6-4 8-10 8H52c-10 0-14-6-14-16 2-22-4-44 2-66Z" fill="url(#{u}d)" /><path d="M46 52c12-4 22-2 24 6 6 22 22 32 46 38" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="5" stroke-linecap="round" /><path d="M38 128h130v6H42c-3 0-4-2-4-6Z" fill="#6a3f1e" /><circle cx="56" cy="62" r="5" fill="#5c351a" />
    <g transform="rotate(24 142 50)"><rect x="136" y="42" width="11" height="58" rx="5" fill="url(#{u}d)" /><path d="M118 28c16-6 34-6 46 0v16c-14 4-30 4-46 0Z" fill="url(#{u}k)" /></g>
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
