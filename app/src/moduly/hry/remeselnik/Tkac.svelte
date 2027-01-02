<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tkáč: osnova, útok a väzba. Látka rastie na krosnách po riadkoch a hneď vidno, čo väzba urobí. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { rozrobene } from '../objavy/rozrobene'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { dielna, ziveplatno } from './platno'
  import { drzi, kresliLatku, type Latka, MENA_NITI, MENA_VAZIEB, NITE, PREDLOHY, type Predloha, rovnake, type Vazba, VAZBY } from './tkanie'

  let { predloha, splnil, dalej }: { predloha: Predloha | undefined; splnil: (p: Predloha) => void; dalej: () => void } = $props()
  const t = $derived(htxt().remeselnik)
  const ciel = untrack(() => (predloha ? PREDLOHY[predloha] : undefined))
  interface NaKrosnach {
    readonly vazba: Vazba
    readonly vlastna: boolean
    readonly osnova: readonly number[]
    readonly utok: readonly number[]
    readonly vybrate: readonly ['osnova' | 'utok', number]
    readonly riadkov: number
  }
  const kluc = untrack(() => `tkac-${predloha ?? 'volne'}`)
  const minule = rozrobene.vezmi<NaKrosnach>(kluc)
  let vazba = $state.raw<Vazba>(minule?.vazba ?? VAZBY.platno)
  let vlastna = $state(minule?.vlastna ?? false)
  let osnova = $state.raw<readonly number[]>(untrack(() => minule?.osnova ?? (ciel ? [0, 0, 0, 0] : [2, 2, 1, 5])))
  let utok = $state.raw<readonly number[]>(untrack(() => minule?.utok ?? (ciel ? [1, 1, 1, 1] : [0, 2, 1, 5])))
  let vybrate = $state.raw<readonly ['osnova' | 'utok', number]>(minule?.vybrate ?? ['osnova', 0])
  const latka = $derived<Latka>({ vazba, osnova, utok })
  const pevna = $derived(drzi(vazba))
  let riadkov = $state(minule?.riadkov ?? 0)
  let tka = $state(false)
  let vyhra = $state(false)
  /** Predloha je splnená; kto tká ďalej, tomu sa lístok už neukazuje po každom riadku. */
  let splnene = false
  onDestroy(() => rozrobene.nechaj(kluc, splnene ? undefined : ({ vazba, vlastna, osnova, utok, vybrate, riadkov } satisfies NaKrosnach)))

  // ── Krosná ──
  let clnok = 0
  const pripoj = (p: HTMLCanvasElement) =>
    ziveplatno(p, (c, w, h, dt) => {
      const noc = document.documentElement.dataset['rezim'] === 'noc'
      dielna(c, w, h, 0.9, noc, ['#efe3cf', '#c9ae86'])
      const N = Math.max(5, Math.round(Math.min(w / 46, h / 34)))
      const stlpcov = Math.floor((w * 0.8) / N)
      const sir = stlpcov * N
      const [x, dole, vrch] = [(w - sir) / 2, h - 22, h * 0.16]
      if (tka && pevna) {
        clnok += dt * (malyPohyb() ? 2 : 5.5)
        if (clnok >= 1) {
          clnok = 0
          riadkov++
          if (riadkov % 2) zahraj('poloz')
          if (ciel && predloha && riadkov >= 16 && !splnene && rovnake(latka, ciel)) hotovo()
        }
      }
      // Osnova napnutá nahor; nite, ktoré sú v ďalšom riadku navrchu, sú nadvihnuté.
      const viditelne = Math.min(riadkov, Math.floor((dole - vrch - h * 0.2) / N))
      const celo = dole - viditelne * N
      const zdvih = latka.vazba[riadkov % 8]!
      for (const navrchu of [false, true])
        for (let i = 0; i < stlpcov; i++) {
          if (zdvih[i % 8] !== navrchu) continue
          const f = NITE[osnova[(i >> 1) % 4]!]!
          const nx = x + (i + 0.5) * N
          c.strokeStyle = f
          c.lineWidth = N * 0.42
          c.beginPath()
          c.moveTo(nx, celo)
          c.lineTo(nx, navrchu ? celo - h * 0.07 : celo - h * 0.05)
          c.lineTo(nx, vrch)
          c.stroke()
          c.strokeStyle = navrchu ? 'rgb(255 255 255 / 0.22)' : 'rgb(0 0 0 / 0.24)'
          c.stroke()
        }
      // Hotová látka.
      c.save()
      c.translate(0, dole)
      c.scale(1, -1)
      const od = riadkov - viditelne
      kresliLatku(c, { vazba: latka.vazba.map((_, i) => latka.vazba[(i + od) % 8]!), osnova, utok: od % 2 === 0 ? utok.map((_, i) => utok[(i + (od >> 1)) % 4]!) : utok.map((_, i) => utok[(i + ((od + 1) >> 1)) % 4]!) }, x, 0, stlpcov, viditelne, N)
      c.restore()
      // Brdo s očkami a bidlo, ktoré prirazí nový riadok.
      const drevo = (y: number, v: number, s = 0) => {
        const g = c.createLinearGradient(0, y, 0, y + v)
        g.addColorStop(0, noc ? '#8a6444' : '#d9a86c')
        g.addColorStop(1, noc ? '#4c3222' : '#96643a')
        c.fillStyle = 'rgb(40 20 6 / 0.25)'
        c.fillRect(x - 24 - s, y + 4, sir + 48 + 2 * s, v)
        c.fillStyle = g
        c.beginPath()
        c.roundRect(x - 24 - s, y, sir + 48 + 2 * s, v, 5)
        c.fill()
      }
      const priraz = tka ? Math.max(0, Math.sin(clnok * Math.PI * 2 - Math.PI * 0.5)) * h * 0.05 : 0
      const by = Math.max(vrch + 30, celo - h * 0.17) + priraz
      c.strokeStyle = 'rgb(90 60 30 / 0.55)'
      c.lineWidth = 1
      for (let i = 0; i < stlpcov; i++) (c.beginPath(), c.moveTo(x + i * N, by), c.lineTo(x + i * N, by + h * 0.055), c.stroke())
      drevo(by - 10, 11)
      drevo(by + h * 0.055, 9)
      drevo(vrch - 14, 20, 10)
      drevo(dole - 1, 18, 10)
      // Člnok s niťou.
      if (tka && pevna) {
        const smer = riadkov % 2 === 0
        const k = smer ? clnok : 1 - clnok
        const [cx, cy] = [x - 30 + k * (sir + 60), celo - N * 0.5 - h * 0.018]
        c.strokeStyle = NITE[utok[(riadkov >> 1) % 4]!]!
        c.lineWidth = N * 0.5
        c.beginPath()
        c.moveTo(smer ? x : x + sir, celo - N * 0.5)
        c.lineTo(Math.min(x + sir, Math.max(x, cx)), cy)
        c.stroke()
        const g = c.createLinearGradient(0, cy - 9, 0, cy + 9)
        g.addColorStop(0, '#f0cf9a')
        g.addColorStop(1, '#8a5628')
        c.fillStyle = g
        c.beginPath()
        c.moveTo(cx - 34, cy)
        c.quadraticCurveTo(cx, cy - 15, cx + 34, cy)
        c.quadraticCurveTo(cx, cy + 15, cx - 34, cy)
        c.fill()
        c.fillStyle = NITE[utok[(riadkov >> 1) % 4]!]!
        c.beginPath()
        c.ellipse(cx, cy, 14, 5, 0, 0, 7)
        c.fill()
      }
    }, () => tka, 30)

  function hotovo() {
    tka = false
    vyhra = splnene = true
    splnil(predloha!)
    zahrajSilno('vyhra', [30, 50])
    konfety()
  }
  const nahlad = (l: () => Latka, dielov: number) => (p: HTMLCanvasElement) => {
    p.width = p.height = 96
    const c = p.getContext('2d')!
    $effect(() => {
      kresliLatku(c, l(), 0, 0, dielov, dielov, 96 / dielov)
    })
  }
  function daj(f: number) {
    const [kde, i] = vybrate
    const nove = (r: readonly number[]) => r.map((x, k) => (k === i ? f : x))
    if (kde === 'osnova') osnova = nove(osnova)
    else utok = nove(utok)
    vybrate = [kde, (i + 1) % 4]
    zahraj('vyber')
  }
  const vsade = () => {
    const [kde, i] = vybrate
    if (kde === 'osnova') osnova = osnova.map(() => osnova[i]!)
    else utok = utok.map(() => utok[i]!)
    zahraj('poloz')
  }
</script>

<div class="tkac">
  <div class="okno">
    <canvas class="krosna" {@attach pripoj} aria-hidden="true"></canvas>
    <p class="harok stitok" role="status">
      {#if !pevna}{t.nedrzi}{:else if ciel}{rovnake(latka, ciel) ? t.sedi : t.tkajPodla}{:else}{t.tkajRada}{/if}
    </p>
    {#if ciel}<div class="predloha"><canvas {@attach nahlad(() => ciel, 16)} aria-hidden="true"></canvas><span>{t.predloha}</span></div>{/if}
  </div>
  <div class="harok paky">
    <div class="rad vazby" role="radiogroup" aria-label={t.vazba}>
      {#each MENA_VAZIEB as v (v)}
        <button type="button" role="radio" aria-checked={!vlastna && vazba === VAZBY[v]} aria-label={t.vazby[v]} onclick={() => ((vazba = VAZBY[v]), (vlastna = false), zahraj('vyber'))}><canvas {@attach nahlad(() => ({ vazba: VAZBY[v], osnova: [1], utok: [0] }), 8)} aria-hidden="true"></canvas><span>{t.vazby[v]}</span></button>
      {/each}
      <button type="button" role="radio" aria-checked={vlastna} aria-label={t.vlastna} onclick={() => ((vlastna = true), zahraj('vyber'))}><canvas {@attach nahlad(() => ({ vazba, osnova: [1], utok: [0] }), 8)} aria-hidden="true"></canvas><span>{t.vlastna}</span></button>
    </div>
    {#if vlastna}
      <div class="mriezka" role="group" aria-label={t.vlastna}>{#each vazba as r, y (y)}{#each r as o, x (x)}<button type="button" class:o aria-pressed={o} aria-label="{y + 1}, {x + 1}" onclick={() => ((vazba = vazba.map((q, j) => (j === y ? q.map((z, i) => (i === x ? !z : z)) : q))), zahraj('vyber'))}></button>{/each}{/each}</div>
    {/if}
    <div class="nite">
      {#each [['osnova', osnova, t.osnova], ['utok', utok, t.utok]] as const as [kde, r, nazov] (kde)}
        <div class="rad"><span>{nazov}</span>{#each r as f, i (i)}<button type="button" class="cievka" class:teraz={vybrate[0] === kde && vybrate[1] === i} aria-pressed={vybrate[0] === kde && vybrate[1] === i} aria-label="{nazov} {i + 1}: {htxt().tvorive.farby[MENA_NITI[f]!]}" style:--f={NITE[f]} onclick={() => ((vybrate = [kde, i]), zahraj('vyber'))}></button>{/each}</div>
      {/each}
    </div>
    <div class="rad farby">{#each NITE as f, i (f)}<button type="button" class="farba" aria-label="{t.farbaNite}: {htxt().tvorive.farby[MENA_NITI[i]!]}" style:--f={f} onclick={() => daj(i)}></button>{/each}</div>
    <div class="rad"><button type="button" class="tl" onclick={vsade}>{t.vsade}</button><button type="button" class="tl hlavne" disabled={!pevna} aria-pressed={tka} onclick={() => ((tka = !tka), zahraj('vyber'))}><IkonaHry meno={tka ? 'pauza' : 'hraj'} />{tka ? t.stat : t.tkat}</button></div>
  </div>
  {#if vyhra && predloha}<Vyhra nadpis={t.latky[predloha].nazov} text={t.latky[predloha].text} pozriet={{ text: t.tkatDalej, klik: () => ((vyhra = false), (tka = true)) }} dalej={{ text: htxt().objavy.dalej, klik: dalej }} />{/if}
</div>

<style>
  .tkac {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
  }
  .okno {
    position: relative;
    flex: 1;
    min-height: 230px;
    border-radius: 24px;
    box-shadow: var(--tien-2);
    overflow: hidden;
  }
  .krosna {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .stitok {
    position: absolute;
    top: 10px;
    right: 10px;
    left: 10px;
    width: fit-content;
    max-width: calc(100% - 20px);
    margin: 0 auto;
    padding: 8px 16px;
    border-radius: 18px;
    font-size: 0.9375rem;
    line-height: 1.3;
    text-align: center;
  }
  .predloha {
    position: absolute;
    right: 10px;
    bottom: 10px;
    display: grid;
    gap: 2px;
    justify-items: center;
    padding: 6px 6px 4px;
    border-radius: 16px;
    background: var(--papier);
    box-shadow: var(--tien-2);
    color: var(--text);
    font-size: 0.75rem;
    font-weight: 600;
  }
  .predloha canvas {
    display: block;
    width: 78px;
    height: 78px;
    border-radius: 11px;
  }
  .paky {
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    padding: 10px 12px;
    border-radius: 22px;
  }
  .rad {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .rad > span {
    flex: none;
    width: 3.9em;
    font-size: 0.875rem;
  }
  .vazby {
    overflow-x: auto;
    scrollbar-width: none;
  }
  .vazby button {
    display: grid;
    flex: 1 0 56px;
    gap: 2px;
    justify-items: center;
    padding: 4px;
    border: 3px solid transparent;
    border-radius: 16px;
    background: var(--papier-2);
    color: var(--text);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.1;
  }
  .vazby canvas {
    display: block;
    width: 44px;
    height: 44px;
    border-radius: 9px;
  }
  [aria-checked='true'] {
    border-color: var(--pero) !important;
  }
  .mriezka {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: 3px;
    width: min(100%, 300px);
    margin: 0 auto;
  }
  .mriezka button {
    aspect-ratio: 1;
    padding: 0;
    border: 1px solid var(--linka, #8886);
    border-radius: 6px;
    background: #f4ecdc;
  }
  .mriezka .o {
    background: #2c3550;
  }
  .nite {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
    gap: 6px 14px;
  }
  .cievka,
  .farba {
    flex: 1 1 0;
    min-width: 0;
    height: 44px;
    padding: 0;
    border: 3px solid transparent;
    border-radius: 12px;
    background:
      repeating-linear-gradient(90deg, rgb(0 0 0 / 0.16) 0 2px, transparent 2px 6px),
      linear-gradient(rgb(255 255 255 / 0.35), transparent 40%, rgb(0 0 0 / 0.2)),
      var(--f);
    background-clip: padding-box;
  }
  .teraz {
    border-color: var(--pero);
  }
  .farba {
    display: grid;
    place-items: center;
    max-width: 48px;
    background: none;
  }
  .farba::before {
    width: min(100%, 40px);
    border-radius: 50%;
    background:
      radial-gradient(circle at 32% 26%, #ffffffa0, transparent 45%),
      var(--f);
    box-shadow: 0 2px 4px rgb(0 0 0 / 0.22);
    aspect-ratio: 1;
    content: '';
  }
  /* Na telefóne sa riadok farieb posúva, aby mala každá 44 bodov. */
  .farby {
    justify-content: space-between;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .farby .farba {
    flex: 1 0 44px;
  }
  .rad .tl {
    flex: 1 1 0;
    min-width: 0;
    padding-inline: 8px;
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .tkac {
      flex-direction: row;
    }
    .okno {
      min-height: 0;
    }
    .paky {
      align-content: center;
      width: min(430px, 50%);
      overflow-y: auto;
    }
  }
  /* Naležato sa má zmestiť aj Tkať. Posúvané riadky by inak mriežka stlačila a odrezala. */
  @media (orientation: landscape) and (max-height: 520px) {
    .paky {
      grid-auto-rows: max-content;
      gap: 4px;
      align-content: start;
      padding: 4px 8px;
    }
    .nite {
      gap: 3px;
    }
    .vazby canvas {
      width: 38px;
      height: 38px;
    }
    .vazby span {
      display: none;
    }
  }
</style>
