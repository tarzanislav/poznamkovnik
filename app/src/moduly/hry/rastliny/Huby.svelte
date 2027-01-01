<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Huby: atlas druhov, rez hubou aj s podhubím a dvojice, ktoré sa pletú. Veta o nezbieraní je stále hore a neposúva sa. -->
<script lang="ts">
  import Okno from '../../../prvky/Okno.svelte'
  import { konfety, vybuchZ } from '../iskry'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { DVOJICE, type IdDruhu, JEDOVATE, LATINSKY, type ObsahRastlin } from './data'
  import { ANATOMIA, type Cast, HUBA, HUBY, podhubie, type Ram, RAMY } from './huby'
  import { type B, hladka, Kres, kyv, po } from './kresba'
  import Listok from './Listok.svelte'
  import { obraz, zoSvg } from './obrazy'
  import PozorHuby from './PozorHuby.svelte'

  let { obsah, ist }: { obsah: ObsahRastlin; ist: (id: IdDruhu) => void } = $props()
  const t = $derived(htxt().rastliny)
  type Karta = 'atlas' | 'casti' | 'dvojice'
  let karta = $state<Karta>('atlas')
  let otvorena = $state<IdDruhu>()
  const ma = (id: IdDruhu) => zbierka.ma('rastliny', id)

  // ── Časti huby ──
  let ktora = $state<keyof typeof ANATOMIA>('zelena')
  let odkryte = $state.raw<readonly Cast[]>([])
  let vybrana = $state<Cast>()
  /** Po objavení všetkých častí sa pýta naopak: kde je prsteň? */
  let hladam = $state<Cast>()
  let sprava = $state('')
  const casti = $derived(Object.keys(ANATOMIA[ktora]) as Cast[])
  const poradie = $derived([...casti].reverse())
  function ina(k: keyof typeof ANATOMIA) {
    zahraj('vyber')
    ktora = k
    odkryte = []
    vybrana = hladam = undefined
    sprava = ''
  }
  function cast(c: Cast, e: MouseEvent) {
    if (hladam) {
      if (c !== hladam) return void (zahraj('zle'), (sprava = obsah.casti[c].nazov))
      zahraj('bod', poradie.indexOf(c))
      vybuchZ(e.currentTarget as Element, { pocet: 10 })
      sprava = ''
      const i = poradie.indexOf(c) + 1
      hladam = poradie[i]
      if (hladam) return
      vybrana = undefined
      odkryte = [...casti]
      zbierka.objav('rastliny', `casti-${ktora}`)
      zahrajSilno('vyhra', [30, 50])
      konfety()
      return
    }
    vybrana = c
    zahraj('dvojica', odkryte.length)
    if (!odkryte.includes(c)) odkryte = [...odkryte, c]
  }
  const rez = $derived(
    zoSvg(`rez-${ktora}`, 300, 384, (k) => {
      k.daj('<g transform="translate(0 -50)">')
      k.daj(`<rect width="300" height="340" fill="${k.prechod(ktora === 'zelena' ? ['#cfe8d6', '#e9f2cf', '#c5d99b'] : ['#d3e6e4', '#eaf0d6', '#bcd09a'], 'x1="0" y1="0" x2="0" y2="1"')}"/>`)
      // kmene v hmle
      for (const [x, w, o] of [[18, 26, 0.5], [64, 14, 0.3], [236, 18, 0.34], [268, 34, 0.55]] as const) k.daj(`<rect x="${x}" y="0" width="${w}" height="336" fill="#7c8d6a" opacity="${o}"/>`)
      k.p(hladka([[-10, 326], [60, 320], [150, 328], [240, 319], [310, 326], [310, 450], [-10, 450]], true, 12), k.prechod(['#7a5232', '#5c3b22', '#3b2414'], 'x1="0" y1="0" x2="0" y2="1"'))
      for (const i of po(26)) k.kruh(150 + kyv(i) * 146, 388 + kyv(i, 2) * 46, 4 + kyv(i, 3) * 2.6, i % 3 ? '#8d6a48' : '#a89478', 0.6, 3 + kyv(i, 4) * 1.6)
      // koreň stromu, s ktorým huba obchoduje
      const koren: readonly B[][] = [[[310, 352], [262, 366], [226, 392], [190, 400], [150, 420]], [[262, 366], [240, 404], [214, 430]], [[226, 392], [206, 376], [186, 380]]]
      for (const [i, b] of koren.entries()) k.stonka(b, [i ? 7 : 15, 2.4], ['#b98a58', '#8a5c34', '#553318'])
      podhubie(k, 150, ktora === 'zelena' ? 352 : 338, 118, 8)
      HUBA[ktora](k)
      for (const i of po(34)) {
        const x = (i / 33) * 300
        if (Math.abs(x - 150) < (ktora === 'zelena' ? 56 : 58)) continue
        k.c(`M${x} 329Q${x + kyv(i) * 4} 314 ${x + kyv(i, 2) * 12} ${302 + kyv(i, 3) * 9}`, ['#5f9a3e', '#8fc052', '#477d32'][i % 3]!, 2.4)
      }
      k.daj('</g>')
    }),
  )

  // ── Dvojice ──
  let dvojica = $state(0)
  let najdene = $state.raw<readonly Cast[]>([])
  const d = $derived(DVOJICE[dvojica]!)
  const vety = $derived(obsah.dvojice[d.id])
  function porovnaj(c: Cast, e: MouseEvent) {
    if (najdene.includes(c)) return
    if (!(d.rozdiel as readonly Cast[]).includes(c)) {
      zahraj('zle')
      sprava = t.inde
      return
    }
    najdene = [...najdene, c]
    sprava = ''
    zahraj('bod', najdene.length * 2)
    vybuchZ(e.currentTarget as Element, { pocet: 12 })
    if (najdene.length === d.rozdiel.length && zbierka.objav('rastliny', `dvojica-${d.id}`)) zahrajSilno('hviezda')
  }
  function dalsia(i: number) {
    zahraj('vyber')
    dvojica = i
    najdene = []
    sprava = ''
  }
  /** Kde je na obrazovke muchotrávka zelená, tam je aj veta o nej a čísla pomoci. */
  const jeZelena = $derived(karta === 'casti' ? ktora === 'zelena' : karta === 'dvojice' ? DVOJICE[dvojica]!.b === 'zelena' : false)
  const umiestni = (r: Ram) => ({ x: r[0] / 3, y: r[1] / 4, w: (r[2] - r[0]) / 3, h: (r[3] - r[1]) / 4 })
</script>

<div class="huby">
  <div class="karty" role="tablist">
    {#each ['atlas', 'casti', 'dvojice'] as const as k (k)}<button type="button" role="tab" aria-selected={karta === k} onclick={() => (zahraj('vyber'), (sprava = ''), (karta = k))}>{t[k]}</button>{/each}
  </div>
  <PozorHuby />
  <div class="posuv">
    {#if jeZelena}<div class="smrtelna"><PozorHuby zelena /></div>{/if}
    {#if karta === 'atlas'}
      <ul class="atlas">
        {#each HUBY as id (id)}
          {@const je = ma(id)}
          <li><button type="button" class:je onclick={() => (zahraj('otoc'), (otvorena = id))}>
            <span class="obr"><img src={obraz('druh', id)} alt="" />{#if je && JEDOVATE.includes(id)}<b aria-hidden="true">!</b>{/if}</span>
            <span class="meno">{je ? obsah.druhy[id].nazov : t.hladajKde}</span>
          </button></li>
        {/each}
      </ul>
    {:else if karta === 'casti'}
      <div class="casti">
        <div class="volba">{#each ['zelena', 'hrib'] as const as k (k)}<button type="button" class="tl" class:hlavne={ktora === k} aria-pressed={ktora === k} onclick={() => ina(k)}>{obsah.druhy[k].nazov}</button>{/each}</div>
        <div class="harok vysvetlenie pevne" role="status">
          {#if hladam}<b>{t.castiKviz(obsah.casti[hladam].nazov.toLocaleLowerCase())}</b>{#if sprava}<span>{sprava}.</span>{/if}
          {:else if vybrana}<b>{obsah.casti[vybrana].nazov}</b><span>{obsah.casti[vybrana].fakt}</span>
          {:else}<span>{t.castiUloha}</span>{/if}
          {#if !hladam && odkryte.length === casti.length}<button type="button" class="tl hlavne" onclick={() => (zahraj('vyber'), (sprava = ''), (hladam = poradie[0]))}>{t.skusit}</button>{/if}
        </div>
        <div class="rez">
          <img src={rez} alt="" />
          {#each casti as c, i (c)}
            {@const [x, y] = ANATOMIA[ktora][c]!}
            <button type="button" class="bodka" class:bola={odkryte.includes(c) && !hladam} class:teraz={vybrana === c && !hladam} style:left="{x / 3}%" style:top="{(y - 50) / 3.84}%" aria-label={hladam || !odkryte.includes(c) ? `${i + 1}` : obsah.casti[c].nazov} onclick={(e) => cast(c, e)}><i></i></button>
          {/each}
        </div>
      </div>
    {:else}
      <div class="porovnanie">
        <div class="bodky">{#each DVOJICE as x, i (x.id)}<button type="button" aria-label="{obsah.druhy[x.a].nazov} – {obsah.druhy[x.b].nazov}" aria-pressed={i === dvojica} class:hotova={zbierka.ma('rastliny', `dvojica-${x.id}`)} onclick={() => dalsia(i)}>{i + 1}</button>{/each}</div>
        <div class="dve">
          {#each [d.a, d.b] as id, i (id)}
            <figure>
              <figcaption><b>{obsah.druhy[id].nazov}</b>{#if JEDOVATE.includes(id)}<span class="jed">{obsah.druhy[id].jed}</span>{/if}</figcaption>
              <div class="plocha">
                <img src={obraz('druh', id)} alt="" />
                {#if i === 1}{#each Object.entries(RAMY[d.b]) as [c, r] (c)}
                  {@const m = umiestni(r)}
                  <button type="button" class="ram" class:mam={najdene.includes(c as Cast)} style:left="{m.x}%" style:top="{m.y}%" style:width="{m.w}%" style:height="{m.h}%" aria-label={obsah.casti[c as Cast].nazov} onclick={(e) => porovnaj(c as Cast, e)}></button>
                {/each}{/if}
              </div>
            </figure>
          {/each}
        </div>
        <div class="harok vysvetlenie" class:cele={najdene.length === d.rozdiel.length} role="status">
          {#if najdene.length < d.rozdiel.length}<span>{sprava || t.dvojiceUloha}</span>{/if}
          {#each najdene as c, i (c)}<p><i>{i + 1}</i>{vety[c]}</p>{/each}
          {#if najdene.length === d.rozdiel.length}<b>{t.znalec}</b><button type="button" class="tl hlavne" {@attach (b: HTMLElement) => b.scrollIntoView({ block: 'nearest', behavior: 'smooth' })} onclick={() => dalsia((dvojica + 1) % DVOJICE.length)}>{t.dalej}</button>{/if}
        </div>
      </div>
    {/if}
  </div>
</div>

{#if otvorena}
  {@const id = otvorena}
  <Okno nadpis={ma(id) ? obsah.druhy[id].nazov : t.hladajKde} zavri={() => (otvorena = undefined)}><Listok {id} {obsah} {ist} latinsky={LATINSKY[id]} /></Okno>
{/if}

<style>
  .huby {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: min(100%, 940px) !important;
    min-height: 0;
    margin: 0 auto;
  }
  .karty {
    display: flex;
    flex: none;
    gap: 4px;
    padding: 4px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .karty button {
    flex: 1;
    min-width: 0;
    min-height: 46px;
    padding: 4px 6px;
    border: 0;
    border-radius: 14px;
    background: none;
    color: var(--text);
    font-size: min(0.9375rem, 3.9vw);
    font-weight: 620;
    line-height: 1.15;
    cursor: pointer;
  }
  .karty [aria-selected='true'] {
    background: color-mix(in oklab, var(--pero) 18%, var(--papier));
    box-shadow: inset 0 0 0 2px var(--pero);
  }
  .posuv {
    flex: 1;
    min-height: 0;
    padding-bottom: 6px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .atlas {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(46%, 150px), 1fr));
    gap: 10px;
    margin: 0;
    padding: 12px;
    border-radius: 22px;
    background:
      radial-gradient(60% 30% at 30% 0, rgb(255 240 190 / 0.35), transparent),
      linear-gradient(160deg, #5f7f45, #3c5a33);
    box-shadow: var(--tien-2);
    filter: var(--cf);
    list-style: none;
  }
  li {
    display: grid;
  }
  li button {
    display: grid;
    grid-template-rows: 1fr auto;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 16px;
    background: radial-gradient(80% 60% at 34% 20%, #fffef4, #efe6c8);
    box-shadow: 0 4px 9px rgb(10 25 5 / 0.4);
    color: #33290f;
    cursor: pointer;
    transition: transform var(--pohyb) var(--krivka);
  }
  @media (hover: hover) {
    li button:hover {
      transform: translateY(-3px);
    }
  }
  .obr {
    position: relative;
    display: block;
    height: clamp(118px, 34vw, 158px);
    padding: 6px;
  }
  .obr img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: brightness(0) opacity(0.16);
  }
  .je .obr img {
    filter: drop-shadow(2px 4px 3px rgb(50 40 10 / 0.35));
  }
  .obr b {
    position: absolute;
    top: 8px;
    right: 8px;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: #b3261e;
    color: #fff;
  }
  .meno {
    display: grid;
    place-items: center;
    min-height: 42px;
    padding: 4px 8px;
    border-top: 1px solid #d5c592;
    font-size: 0.9375rem;
    font-weight: 620;
    line-height: 1.15;
  }
  li button:not(.je) .meno {
    color: #6b5c34;
    font-weight: 500;
  }
  .casti,
  .porovnanie {
    display: grid;
    gap: 8px;
    justify-items: center;
  }
  .volba {
    display: flex;
    gap: 8px;
    width: min(100%, 460px);
  }
  .volba .tl {
    flex: 1;
    min-width: 0;
    padding-inline: 8px;
    font-size: min(0.9375rem, 4vw);
    line-height: 1.15;
  }
  .rez {
    position: relative;
    width: min(100%, 36vh, 420px);
    overflow: hidden;
    border-radius: 22px;
    box-shadow: var(--hrana), var(--tien-2);
    filter: var(--cf);
  }
  .rez img {
    display: block;
    width: 100%;
    aspect-ratio: 300 / 384;
  }
  .bodka {
    position: absolute;
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    margin: -23px 0 0 -23px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: pointer;
  }
  .bodka i {
    width: 22px;
    height: 22px;
    border: 3px solid #fff;
    border-radius: 50%;
    background: #ef7d1a;
    box-shadow:
      0 0 0 2px #7c3d00,
      0 2px 6px rgb(0 0 0 / 0.5);
    animation: dych calc(var(--pohyb) * 9) ease-in-out infinite;
  }
  .bola i {
    background: #2f9e62;
    animation-name: none;
  }
  .teraz i {
    transform: scale(1.35);
  }
  @keyframes dych {
    50% {
      transform: scale(1.18);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bodka i {
      animation-name: none;
    }
  }
  .vysvetlenie {
    display: grid;
    gap: 6px;
    width: min(100%, 560px);
    padding: 12px 16px;
    border-radius: 18px;
    font-size: var(--p-3);
    line-height: 1.35;
    text-align: center;
    text-wrap: pretty;
  }
  .smrtelna {
    margin-bottom: 8px;
  }
  .pevne {
    position: sticky;
    top: 0;
    z-index: 2;
    align-content: center;
    min-height: 5em;
  }
  .porovnanie .vysvetlenie {
    position: sticky;
    bottom: 0;
    gap: 5px;
    padding: 10px 14px;
    font-size: 0.9375rem;
    line-height: 1.28;
  }
  .porovnanie .cele {
    position: static;
  }
  .vysvetlenie p {
    display: flex;
    gap: 10px;
    align-items: center;
    margin: 0;
    text-align: left;
  }
  .vysvetlenie i {
    display: grid;
    flex: none;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: #c26a00;
    color: #fff;
    font-size: 0.875rem;
    font-style: normal;
    font-weight: 700;
  }
  .bodky {
    display: flex;
    gap: 8px;
  }
  .bodky button {
    width: 44px;
    height: 44px;
    border: 2px solid transparent;
    border-radius: 50%;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font-weight: 700;
    cursor: pointer;
  }
  .bodky .hotova {
    background: #ffd75e;
    color: #4a2c00;
  }
  .bodky [aria-pressed='true'] {
    border-color: var(--pero);
  }
  .dve {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    width: min(100%, 640px);
  }
  figure {
    display: grid;
    margin: 0;
    overflow: hidden;
    border-radius: 18px;
    background: radial-gradient(80% 60% at 34% 20%, #fffef4, #e9e0bd);
    box-shadow: var(--hrana), var(--tien-1);
    color: #33290f;
    filter: var(--cf);
  }
  .plocha {
    position: relative;
    width: min(100%, 31vh);
    margin: 0 auto;
    aspect-ratio: 3 / 4;
  }
  .plocha img {
    width: 100%;
    height: 100%;
    filter: drop-shadow(2px 4px 4px rgb(50 40 10 / 0.35));
  }
  .ram {
    position: absolute;
    padding: 0;
    border: 3px solid transparent;
    border-radius: 999px;
    background: none;
    cursor: pointer;
  }
  .mam {
    border-color: #e0701a;
    box-shadow:
      0 0 0 2px #fff,
      inset 0 0 0 2px #fff;
  }
  figcaption {
    display: grid;
    gap: 3px;
    align-content: center;
    justify-items: center;
    min-height: 50px;
    padding: 6px 6px 5px;
    border-bottom: 1px solid #d5c592;
    font-size: min(1rem, 4.1vw);
    line-height: 1.15;
    text-align: center;
    hyphens: auto;
    overflow-wrap: anywhere;
  }
  .jed {
    padding: 1px 10px 2px;
    border-radius: 99px;
    background: #b3261e;
    color: #fff;
    font-size: 0.8125rem;
    font-weight: 700;
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .huby {
      display: grid;
      grid-template-rows: auto 1fr;
      grid-template-columns: 1.1fr 1fr;
    }
    .posuv {
      grid-column: 1 / -1;
    }
    .casti,
    .porovnanie {
      grid-template-columns: auto 1fr;
      align-items: start;
    }
    .rez,
    .dve {
      grid-row: 1 / 4;
    }
    .rez {
      grid-column: 1;
      width: 220px;
    }
    .dve {
      width: 320px;
    }
    .volba {
      grid-column: 2;
    }
  }
</style>
