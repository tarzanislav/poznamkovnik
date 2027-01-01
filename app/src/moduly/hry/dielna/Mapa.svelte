<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Mapa levelov: ozubené kolesá na jednom remeni. Hotové sú zelené, ďalšie v poradí sa jemne hýbe, ostatné čakajú. -->
<script lang="ts">
  import { htxt } from '../texty.svelte'
  import { nakresliIkonu } from './ikona'
  import { LEVELY } from './levely'
  import type { Druh } from './logika'
  import type { Obrazky } from './obrazky'

  let { hotove, obrazky, otvor }: { hotove: Readonly<Record<string, number>>; obrazky: Obrazky; otvor: (kde: number | 'volna') => void } = $props()

  const t = $derived(htxt().dielna)
  const u = $props.id()
  const V_RADE = 5
  const miesta = LEVELY.map((_, i) => {
    const rad = Math.floor(i / V_RADE)
    const v = i % V_RADE
    return { x: (rad % 2 ? V_RADE - 1 - v : v) * 60 + 30, y: rad * 64 + 34 }
  })
  const remen = miesta.map(({ x, y }, i) => {
    const pred = miesta[i - 1]
    return i === 0 ? `M${x} ${y}` : pred!.y === y ? `L${x} ${y}` : `C${x + (x > 150 ? 42 : -42)} ${pred!.y} ${x + (x > 150 ? 42 : -42)} ${y} ${x} ${y}`
  })
  const otvoreny = (i: number) => i === 0 || i in hotove || i - 1 in hotove
  const dalsi = $derived(LEVELY.findIndex((_, i) => !(i in hotove)))
  const posledny = $derived(Math.max(0, ...[...LEVELY.keys()].filter(otvoreny)))

  const zubov = 12
  const zuby = Array.from({ length: zubov * 4 }, (_, i) => {
    const a = ((i - 0.5) / (zubov * 4)) * Math.PI * 2
    const r = i % 4 < 2 ? 27 : 23.4
    return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
  }).join('') + 'Z'

  const ikona = (druh: Druh, uhol?: number) => (p: HTMLCanvasElement) => nakresliIkonu(p, druh, obrazky, uhol)
</script>

<div class="posuv">
  <div class="mapa">
    <div class="stena">
      <p class="pocet"><b>{t.levely}</b><span class="cisla">{t.hotovych(Object.keys(hotove).length, LEVELY.length)}</span></p>
      <div class="cesta">
        <svg viewBox="0 0 300 260" aria-hidden="true">
          <defs>
            <linearGradient id="{u}-m" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#fff3c2" /><stop offset="0.45" stop-color="#eec05a" /><stop offset="1" stop-color="#a06c1c" /></linearGradient>
            <linearGradient id="{u}-z" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#c9f7cf" /><stop offset="0.5" stop-color="#4fb477" /><stop offset="1" stop-color="#1c6a4b" /></linearGradient>
            <linearGradient id="{u}-o" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#e6edf0" /><stop offset="0.5" stop-color="#aebcc4" /><stop offset="1" stop-color="#6d7f8b" /></linearGradient>
            <radialGradient id="{u}-s" cx="0.36" cy="0.28" r="0.9"><stop offset="0" stop-color="#fffdf3" /><stop offset="1" stop-color="#f1dcae" /></radialGradient>
          </defs>
          <path class="remen tien" d={remen.join('')} transform="translate(2 4)" />
          <path class="remen" d={remen.join('')} />
          <path class="remen pruh" d={remen.slice(0, posledny + 1).join('')} />
          {#each miesta as { x, y }, i (i)}
            {@const je = i in hotove}
            <g transform="translate({x} {y})">
              <path class="tien" d={zuby} transform="translate(2.4 4.4)" />
              <g class:toci={i === dalsi && otvoreny(i)}>
                <path d={zuby} fill="url(#{u}-{je ? 'z' : otvoreny(i) ? 'm' : 'o'})" stroke="#3a2608" stroke-opacity="0.35" />
              </g>
              <circle r="18" fill={otvoreny(i) ? `url(#${u}-s)` : '#d5dee2'} stroke="#3a2608" stroke-opacity="0.25" />
            </g>
          {/each}
        </svg>
        <ol>
          {#each miesta as { x, y }, i (i)}
            {@const je = i in hotove}
            {@const novy = LEVELY[i]!.novy}
            <li style:left="{x / 3}%" style:top="{(y / 260) * 100}%">
              <button type="button" disabled={!otvoreny(i)} aria-label="{t.level(i + 1)}{je ? `, ${t.hotovy}` : otvoreny(i) ? '' : `, ${t.zamknuty}`}" onclick={() => otvor(i)}>
                <span class="cisla">{i + 1}</span>
                {#if je}<svg class="znak" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1f7a4f" stroke="#fff" stroke-width="2" /><path d="m7 12.4 3.4 3.4L17 9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
                {:else if novy && otvoreny(i)}<canvas class="novinka" {@attach ikona(novy)}></canvas>{/if}
              </button>
            </li>
          {/each}
        </ol>
      </div>
    </div>
    <button type="button" class="volna" onclick={() => otvor('volna')}>
      <span class="veci" aria-hidden="true">
        {#each [['hojdacka', 0], ['vetrak', 0], ['pruzina', 0], ['balonik', 0]] as const as [druh, uhol] (druh)}<canvas class={druh} {@attach ikona(druh, uhol)}></canvas>{/each}
      </span>
      <span class="napis"><b>{t.volna}</b><span>{t.volnaVeta}</span></span>
    </button>
  </div>
</div>

<style>
  .posuv {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    border-radius: 22px;
  }
  .mapa {
    display: grid;
    gap: 10px;
    align-content: center;
    width: min(100%, 560px);
    min-height: 100%;
    margin: 0 auto;
  }
  .stena,
  .volna {
    --s1: #d3eadd;
    --s2: #a3cdc1;
    --s3: #79aca5;
    --spara: rgb(24 74 74 / 0.3);
    border: 7px solid #8f5a37;
    border-radius: 22px;
    background:
      radial-gradient(90% 60% at 20% 0%, rgb(255 252 225 / 0.55), transparent),
      repeating-linear-gradient(90deg, var(--spara) 0 1.5px, rgb(255 255 255 / 0.22) 1.5px 3px, transparent 3px 20%),
      linear-gradient(165deg, var(--s1), var(--s2) 50%, var(--s3));
    box-shadow:
      inset 0 5px 12px rgb(10 30 40 / 0.32),
      inset 0 0 0 1px rgb(50 24 8 / 0.5),
      0 0 0 1px rgb(60 30 10 / 0.5),
      var(--tien-2);
    filter: var(--cf);
  }
  :global([data-rezim='noc']) :is(.stena, .volna) {
    --s1: #2f5f69;
    --s2: #1f4653;
    --s3: #122c3a;
    --spara: rgb(3 16 24 / 0.5);
    border-color: #57331d;
    background:
      radial-gradient(80% 60% at 20% 0%, rgb(255 200 110 / 0.4), transparent),
      repeating-linear-gradient(90deg, var(--spara) 0 1.5px, rgb(255 255 255 / 0.05) 1.5px 3px, transparent 3px 20%),
      linear-gradient(165deg, var(--s1), var(--s2) 50%, var(--s3));
  }
  .stena {
    padding: 10px 8px 12px;
  }
  /* Text stojí vždy na nepriehľadnom štítku, nikdy na doskách. */
  .pocet,
  .napis {
    border-radius: 12px;
    background: var(--papier);
    box-shadow:
      var(--hrana),
      0 2px 5px rgb(10 24 34 / 0.35);
    color: var(--text);
  }
  .pocet {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 2px 12px;
    margin: 0 4px 8px;
    padding: 6px 14px;
  }
  .pocet b {
    font-weight: 700;
  }
  .cesta {
    position: relative;
  }
  .cesta > svg {
    display: block;
    width: 100%;
    overflow: visible;
  }
  .tien {
    fill: rgb(10 24 34 / 0.26);
  }
  .remen {
    fill: none;
    stroke: #3a3540;
    stroke-width: 8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  :global([data-rezim='noc']) .remen {
    stroke: #7a7284;
  }
  .remen.tien {
    fill: none;
    stroke: rgb(10 24 34 / 0.24) !important;
  }
  .remen.pruh.pruh {
    stroke: #ffd774;
    stroke-width: 2.6;
    stroke-dasharray: 5 7;
  }
  ol {
    position: absolute;
    inset: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    position: absolute;
    width: 20%;
    aspect-ratio: 60 / 64;
    transform: translate(-50%, -50%);
  }
  li button {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: #4a2d06;
    font-size: min(1.375rem, 6vw, 34px);
    font-weight: 750;
  }
  li button:active:not(:disabled) {
    transform: scale(0.94);
  }
  li button:disabled {
    color: #4f5f69;
    cursor: default;
  }
  .znak {
    position: absolute;
    right: 8%;
    bottom: 6%;
    width: 32%;
    filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.35));
  }
  .novinka {
    position: absolute;
    right: -2%;
    bottom: -4%;
    width: 54%;
    height: 44%;
    filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.4));
    pointer-events: none;
  }
  .volna {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px 16px;
    padding: 10px 12px;
    text-align: left;
  }
  .volna:active {
    transform: scale(0.985);
  }
  .veci {
    display: flex;
    align-items: end;
    gap: 6px;
  }
  .veci canvas {
    width: 34px;
    height: 50px;
  }
  .veci .hojdacka {
    width: 78px;
  }
  .napis {
    display: grid;
    flex: 1 1 150px;
    padding: 8px 14px;
  }
  .napis b {
    font-size: var(--p-4);
    font-weight: 700;
    line-height: 1.2;
  }
  @keyframes kyv {
    from {
      transform: rotate(-9deg);
    }
    to {
      transform: rotate(9deg);
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .toci {
      animation: kyv calc(var(--pohyb) * 8) ease-in-out infinite alternate;
    }
  }
</style>
