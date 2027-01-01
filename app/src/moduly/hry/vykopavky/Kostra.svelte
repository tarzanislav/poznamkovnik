<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Skladanie kostry: diely sa ťahajú z police do obrysu alebo sa ťukne na diel a na miesto. Po poslednom zviera ožije
     v krajine svojho obdobia, vedľa neho stojí človek v rovnakej mierke. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuch } from '../iskry'
  import { nahodaZo, zamiesaj } from '../nahoda'
  import { obrazokHry } from '../obrazky'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { pockaj, zavibruj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { nalezId, type ObsahVykopavok } from './data'
  import { type Diel, type IdDielu, type IdKostry, kostra } from './kosti'
  import { type B, c, definicie, kosti } from './kresba'
  import Krajina from './Krajina.svelte'
  import { sadne } from './logika'
  import { clovek, zviera } from './zvierata'
  import { cvaknutie } from './zvuk'

  let { id, obsah, doMuzea }: { id: IdKostry; obsah: ObsahVykopavok; doMuzea: () => void } = $props()
  const u = $props.id()
  const t = $derived(htxt().vykopavky)
  const k = untrack(() => kostra(id))
  const n = untrack(() => nalezId(id)!)
  const zamiesane = zamiesaj(k.diely, nahodaZo(untrack(() => id.length * 7)))
  const maluj = $derived(obrazokHry(n.zivy ?? ''))
  /** Kam sa postaví človek na porovnanie: za chvost, kde je voľno. */
  const KDE_CLOVEK: Readonly<Record<IdKostry, number>> = { dimetrodon: 92, stegosaurus: 118, triceratops: 96, tyranosaurus: 130, mamut: 50 }

  let plocha = $state<SVGSVGElement>()
  let hotove = $state.raw<readonly IdDielu[]>([])
  let vybrany = $state<IdDielu>()
  let tahany = $state.raw<{ readonly d: Diel; readonly x: number; readonly y: number; readonly m: number }>()
  let rada = $state('')
  let zije = $state(false)
  let rontgen = $state(false)

  const stred = (d: Diel): B => [(d.ramec[0] + d.ramec[2]) / 2, (d.ramec[1] + d.ramec[3]) / 2]
  const nazovDielu = (d: IdDielu) => t.diely[d === 'predna' && id === 'tyranosaurus' ? 'ruky' : d]
  const vyrez = (d: Diel) => { const [a, b, e, f] = d.ramec; const o = Math.max(e - a, f - b) * 0.05 + 3; return `${c(a - o)} ${c(b - o)} ${c(e - a + o * 2)} ${c(f - b + o * 2)}` }

  function naPlochu(x: number, y: number): readonly [number, number, number] {
    const m = plocha!.getScreenCTM()!
    return [(x - m.e) / m.a, (y - m.f) / m.d, m.a]
  }
  function poloz(d: Diel) {
    hotove = [...hotove, d.id]
    vybrany = undefined
    rada = ''
    cvaknutie(hotove.length)
    zavibruj(12)
    const m = plocha!.getScreenCTM()!
    const [x, y] = stred(d)
    vybuch(x * m.a + m.e, y * m.d + m.f, { pocet: 10, sila: 120 })
    if (hotove.length === k.diely.length) void ozi()
  }
  async function ozi() {
    zbierka.objav('vykopavky', `kostra-${id}`)
    await pockaj(700)
    zije = true
    zahrajSilno('vyhra', [30, 50, 30])
    konfety()
  }
  /** Ťuknutie na miesto v obryse s vybraným dielom. */
  function miesto(d: Diel) {
    const v = k.diely.find((x) => x.id === vybrany)
    if (!v) {
      rada = t.potiahni
      return
    }
    if (v === d) poloz(d)
    else {
      rada = t.inde
      zahraj('zle')
    }
  }

  function dole(e: PointerEvent, d: Diel) {
    if (e.button !== 0) return
    const prvok = e.currentTarget as HTMLElement
    const [x0, y0] = [e.clientX, e.clientY]
    let posunul = false
    prvok.setPointerCapture(e.pointerId)
    const pohyb = (p: PointerEvent) => {
      if (!posunul && Math.hypot(p.clientX - x0, p.clientY - y0) < 7) return
      posunul = true
      vybrany = d.id
      // Diel je nad prstom, aby ho bolo vidno.
      const [, , m] = naPlochu(0, 0)
      tahany = { d, x: p.clientX, y: p.clientY - (p.pointerType === 'touch' ? 46 : 0), m }
    }
    const pusti = () => {
      prvok.removeEventListener('pointermove', pohyb)
      prvok.removeEventListener('pointerup', pusti)
      prvok.removeEventListener('pointercancel', pusti)
      if (!posunul) {
        vybrany = vybrany === d.id ? undefined : d.id
        rada = vybrany ? t.miesto : ''
        zahraj('vyber')
        return
      }
      const kam = tahany
      tahany = undefined
      if (!kam) return
      const [x, y] = naPlochu(kam.x, kam.y)
      if (sadne([x, y], stred(d))) poloz(d)
      else {
        vybrany = undefined
        rada = y < 520 && y > -20 ? t.inde : ''
        zahraj('spat')
      }
    }
    prvok.addEventListener('pointermove', pohyb)
    prvok.addEventListener('pointerup', pusti)
    prvok.addEventListener('pointercancel', pusti)
  }
</script>

<div class="kostra" class:zije>
  <div class="scena">
    <div class="svet">{#if zije}<Krajina id={n.obdobie} />{/if}</div>
    <svg class="zviera" viewBox="0 0 800 500" bind:this={plocha} role="group" aria-label={t.kostraPlocha}>
      <defs>{@html definicie(u)}</defs>
      {#if zije}
        <ellipse cx="390" cy={k.zem + 3} rx="300" ry="15" fill="#1c1408" opacity="0.3" />
        <g class="clovek">{@html clovek(KDE_CLOVEK[id], k.zem + 2, 740 / k.meter, '#27405e')}</g>
      {:else}<path d="M20 {k.zem + 5}H780" class="zem" />{/if}
      <g class="kosti" class:ukaz={!zije || rontgen}>
        {#each k.diely as d (d.id)}
          {#if hotove.includes(d.id)}<g class="sadol">{@html kosti(d.kosti, u)}</g>
          {:else}
            <g class="obrys" class:caka={vybrany !== undefined} role="button" tabindex={vybrany ? 0 : -1} aria-label={nazovDielu(d.id)} onclick={() => miesto(d)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), miesto(d))}>
              <rect x={stred(d)[0] - Math.max(40, (d.ramec[2] - d.ramec[0]) / 2)} y={stred(d)[1] - Math.max(40, (d.ramec[3] - d.ramec[1]) / 2)} width={Math.max(80, d.ramec[2] - d.ramec[0])} height={Math.max(80, d.ramec[3] - d.ramec[1])} fill="transparent" />
              {#each d.kosti.filter((x) => x.t !== 'diera' && x.t !== 'ryha' && x.t !== 'zub') as x, i (i)}<path d={x.d} />{/each}
            </g>
          {/if}
        {/each}
      </g>
      {#if zije && !maluj}<g class="telo" class:priesvitne={rontgen}>{@html zviera(id, `${u}z`)}</g>{/if}
    </svg>
    {#if zije && maluj}<img class="malovane" class:priesvitne={rontgen} src={maluj} alt="" />{/if}
    {#if zije}
      <span class="popis">{t.clovek}</span>
      <button type="button" class="ront" aria-pressed={rontgen} onclick={() => ((rontgen = !rontgen), zahraj('otoc'))}><IkonaHry meno="obrazok" velkost={20} />{t.kosti}</button>
    {/if}
  </div>

  {#if !zije}
    <p class="harok rada" role="status">{rada || (vybrany && !tahany ? t.miesto : t.potiahni)}</p>
    <div class="polica" class:sedem={k.diely.length > 6}>
      {#each zamiesane as d (d.id)}
        {@const je = hotove.includes(d.id)}
        <button type="button" class:je class:vybrany={vybrany === d.id} class:prec={tahany?.d === d} disabled={je} aria-pressed={vybrany === d.id} onpointerdown={(e) => dole(e, d)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), (vybrany = vybrany === d.id ? undefined : d.id), (rada = ''))}>
          <svg viewBox={vyrez(d)} aria-hidden="true"><defs>{@html definicie(`${u}-${d.id}`)}</defs>{@html kosti(d.kosti, `${u}-${d.id}`)}</svg>
          <span>{nazovDielu(d.id)}</span>
        </button>
      {/each}
    </div>
  {:else}
    <section class="harok vysledok" aria-live="polite">
      <h2>{t.ozil(obsah.nalezy[id].nazov)}</h2>
      <p>{obsah.kostry[id].zije} {obsah.kostry[id].porovnanie}</p>
      <button type="button" class="tl hlavne" onclick={doMuzea}>{t.doMuzea}</button>
    </section>
  {/if}

  {#if tahany}
    {@const [a, b, e, f] = tahany.d.ramec}
    <svg class="tahany" viewBox="{a - 4} {b - 4} {e - a + 8} {f - b + 8}" style:width="{(e - a + 8) * tahany.m}px" style:height="{(f - b + 8) * tahany.m}px" style:left="{tahany.x}px" style:top="{tahany.y}px" aria-hidden="true"><defs>{@html definicie(`${u}t`)}</defs>{@html kosti(tahany.d.kosti, `${u}t`)}</svg>
  {/if}
</div>

<style>
  .kostra {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .scena {
    position: relative;
    display: grid;
    flex: 0 1 auto;
    place-items: center;
    width: 100%;
    max-height: calc(100% - 300px);
    min-height: 150px;
    aspect-ratio: 8 / 6.2;
    overflow: hidden;
    border-radius: 24px;
    background:
      radial-gradient(70% 60% at 40% 30%, rgb(255 226 170 / 0.28), transparent),
      linear-gradient(#7c5f44, #4c3624);
    box-shadow: var(--tien-2);
    filter: var(--cf);
  }
  .svet {
    position: absolute;
    inset: 0;
  }
  .zije .scena {
    flex: 1;
    align-items: end;
    max-height: none;
    aspect-ratio: auto;
    container-type: size;
  }
  /* Zem pod zvieraťom je presne na zemi krajiny, ktorá sa orezáva zhora a zo strán. */
  .zije .zviera,
  .zije .malovane {
    --v: min(92cqh, 62.5cqw);
    height: var(--v);
    margin-bottom: max(0px, calc(0.115 * max(100cqh, 62.5cqw) - 0.096 * var(--v)));
  }
  .zije .svet {
    animation: ukaz 1.2s ease-out;
  }
  .zviera {
    position: relative;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
  .zem {
    stroke: #fff3d6;
    stroke-width: 2;
    stroke-dasharray: 2 9;
    stroke-linecap: round;
    opacity: 0.5;
  }
  .kosti {
    opacity: 0;
    transition: opacity 0.9s;
  }
  .ukaz {
    opacity: 1;
  }
  .obrys {
    outline: none;
  }
  .obrys path {
    fill: #2c1c0e;
    stroke: #f1d9a6;
    stroke-width: 1;
    stroke-opacity: 0.55;
    opacity: 0.55;
  }
  .caka {
    cursor: pointer;
  }
  .caka path {
    stroke: #ffd98a;
    stroke-width: 1.5;
    stroke-opacity: 0.95;
    opacity: 0.72;
  }
  .obrys:focus-visible path {
    fill: #ffd98a;
    opacity: 0.9;
  }
  .sadol {
    filter: drop-shadow(2px 4px 3px rgb(0 0 0 / 0.45));
    animation: sadni 0.32s cubic-bezier(0.3, 1.6, 0.5, 1);
    transform-box: fill-box;
    transform-origin: center;
  }
  .clovek {
    animation: ukaz 1.4s 0.8s ease-out backwards;
  }
  .telo {
    animation: ukaz 1.5s ease-out;
    transition: opacity 0.5s;
  }
  .malovane {
    position: absolute;
    bottom: 0;
    left: 6%;
    width: 88%;
    padding-bottom: calc(0.08 * var(--v));
    object-fit: contain;
    object-position: 50% 100%;
    animation: ukaz 1.5s ease-out;
    transition: opacity 0.5s;
  }
  .priesvitne {
    opacity: 0.16;
  }
  /* Živé zviera dýcha, hýbe hlavou a prednými nohami. */
  .telo :global(.v-telo),
  .telo :global(.v-hlava),
  .telo :global(.v-ruka),
  .telo :global(.v-chobot),
  .telo :global(.v-chvost) {
    transform-box: view-box;
  }
  .telo :global(.v-telo) {
    transform-origin: 400px 440px;
    animation: dych 3.6s ease-in-out infinite;
  }
  .telo :global(.v-hlava) {
    transform-origin: 560px 240px;
    animation: hlava 6.4s ease-in-out infinite;
  }
  .telo :global(.v-ruka) {
    transform-origin: 526px 250px;
    animation: ruka 2.8s ease-in-out infinite;
  }
  .telo :global(.v-chobot) {
    transform-origin: 610px 190px;
    animation: chobot 5s ease-in-out infinite;
  }
  .telo :global(.v-chvost) {
    transform-origin: 122px 250px;
    animation: chvost 4.4s ease-in-out infinite;
  }
  @keyframes dych {
    50% {
      transform: scale(1, 1.014);
    }
  }
  @keyframes hlava {
    0%,
    100% {
      transform: rotate(0);
    }
    35% {
      transform: rotate(-3deg) translateY(-2px);
    }
    70% {
      transform: rotate(2deg) translateY(2px);
    }
  }
  @keyframes ruka {
    50% {
      transform: rotate(9deg);
    }
  }
  @keyframes chobot {
    50% {
      transform: rotate(5deg);
    }
  }
  @keyframes chvost {
    50% {
      transform: rotate(-4deg);
    }
  }
  @keyframes ukaz {
    from {
      opacity: 0;
    }
  }
  @keyframes sadni {
    from {
      transform: scale(1.12);
    }
  }
  .popis,
  .ront {
    position: absolute;
    bottom: 10px;
    border-radius: 99px;
    background: var(--papier);
    color: var(--text);
    box-shadow: var(--tien-2);
    font-size: 0.8125rem;
    font-weight: 620;
  }
  .popis {
    left: 10px;
    padding: 5px 12px 6px;
  }
  .ront {
    right: 10px;
    display: flex;
    gap: 6px;
    align-items: center;
    min-height: 44px;
    padding: 4px 16px 4px 12px;
    border: 0;
    cursor: pointer;
  }
  .ront[aria-pressed='true'] {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .rada {
    flex: none;
    margin: 0;
    padding: 9px 14px 10px;
    border-radius: 16px;
    font-weight: 600;
    line-height: 1.25;
    text-align: center;
  }
  .polica {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
    grid-auto-rows: minmax(74px, 1fr);
    gap: 8px;
    min-height: 0;
    max-height: 340px;
  }
  .polica button {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: 2px;
    align-items: center;
    justify-items: center;
    min-height: 0;
    padding: 7px 5px 6px;
    border: 2px solid transparent;
    border-radius: 18px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.1;
    cursor: grab;
    touch-action: none;
  }
  .polica svg {
    width: 100%;
    height: 100%;
    filter: var(--cf) drop-shadow(1px 3px 2px rgb(0 0 0 / 0.35));
    pointer-events: none;
  }
  .polica .vybrany {
    border-color: var(--pero);
  }
  .polica .je {
    box-shadow: none;
    background: var(--papier-2);
    color: var(--text-3);
  }
  .polica .je svg {
    opacity: 0.18;
  }
  .prec svg {
    opacity: 0.2;
  }
  .tahany {
    position: fixed;
    z-index: 50;
    overflow: visible;
    filter: drop-shadow(5px 12px 8px rgb(0 0 0 / 0.45));
    transform: translate(-50%, -50%);
    pointer-events: none;
  }
  .vysledok {
    display: grid;
    flex: none;
    gap: 8px;
    width: min(100%, 640px);
    margin-inline: auto;
    padding: 16px;
    border-radius: 22px;
  }
  .vysledok h2 {
    margin: 0;
    font-size: var(--p-4);
    line-height: 1.15;
  }
  .vysledok p {
    margin: 0;
    line-height: 1.4;
  }
  .sedem {
    grid-template-columns: repeat(4, 1fr);
    max-height: 260px;
  }
  @media (max-width: 349px) {
    .polica {
      grid-template-columns: repeat(3, 1fr);
      max-height: 340px;
    }
  }
  @media (max-height: 560px) and (min-width: 600px) {
    .kostra {
      display: grid;
      grid-template: 'scena rada' auto 'scena polica' 1fr / 1fr minmax(230px, 34%);
    }
    .scena {
      grid-area: scena;
      height: 100%;
      max-height: none;
      aspect-ratio: auto;
    }
    .polica {
      grid-area: polica;
      grid-template-columns: repeat(3, 1fr);
      align-content: start;
      overflow-y: auto;
    }
    .polica {
      grid-auto-rows: 78px;
    }
    .vysledok {
      grid-area: rada / rada / polica / rada;
      align-self: start;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .telo :global(*),
    .sadol,
    .clovek,
    .telo,
    .malovane,
    .zije .svet {
      animation: none;
    }
  }
</style>
