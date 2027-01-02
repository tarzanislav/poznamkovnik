<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Astronóm: skutočná dnešná obloha, spájanie súhvezdí, fázy Mesiaca, slnečná sústava a kvíz. -->
<script lang="ts">
  import { onMount } from 'svelte'
  import { jadro } from '../../../lib/app.svelte'
  import { htxt } from '../texty.svelte'
  import { type Otazka } from '../objavy/kviz'
  import Kviz from '../objavy/Kviz.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import { zbierka } from '../objavy/zbierka.svelte'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import Fazy from './Fazy.svelte'
  import { MENA_SUHVEZDI, type Suhvezdie } from './hviezdy'
  import { kresliMalbu, kresliMesiac, kresliOblohu, kresliPlanetu, najviac, pripojPlatno } from './kresli'
  import MesiacDisk from './MesiacDisk.svelte'
  import { dniOd2000, menoFazy, mesiac } from './obloha'
  import Obloha from './Obloha.svelte'
  import Planety from './Planety.svelte'
  import Spajanie from './Spajanie.svelte'
  import type { ObsahAstronoma } from './typy'

  const obsah = new Obsah<ObsahAstronoma>('astronom')
  const t = $derived(htxt().astronom)
  type Kde = 'uvod' | 'obloha' | 'spoj' | 'fazy' | 'planety' | 'kviz'
  let kde = $state<Kde>('uvod')
  let stav = $state<'caka' | 'je' | 'zlyhalo'>('caka')
  let suhvezdie = $state<Suhvezdie>()
  let ukaz = $state<Suhvezdie>()
  /** Obec z Prehľadu, ak ju má človek vybranú; inak stred Slovenska. */
  let miesto = $state.raw({ sirka: 48.7, dlzka: 19.5, nazov: '' })
  const faza = mesiac(dniOd2000(Date.now())).faza

  onMount(() => {
    pripravZvuky()
    obsah.priprav().then(() => (stav = 'je'), (chyba: unknown) => (console.error(chyba), (stav = 'zlyhalo')))
    void jadro().nastavenia.nacitajZariadenie<{ nazov?: unknown; sirka?: unknown; dlzka?: unknown } | null>('m15.obec', null).then((o) => {
      if (o && typeof o.sirka === 'number' && typeof o.dlzka === 'number') miesto = { sirka: o.sirka, dlzka: o.dlzka, nazov: String(o.nazov ?? '') }
    }).catch(() => {})
  })
  /** Obrázok je len pri otázke, ktorej odpoveď neprezradí (nie: ktorá planéta je najväčšia). */
  const OBRAZKY_KVIZU: Readonly<Record<string, string>> = { q1: 'vesmir-mesiac', q3: 'vesmir-zem', q5: 'vesmir-saturn', q7: 'vesmir-slnko' }
  const sObrazkami = (otazky: readonly Otazka[]) => otazky.map((q) => (OBRAZKY_KVIZU[q.id] ? { ...q, obrazok: OBRAZKY_KVIZU[q.id] } : q))
  const otvor = (k: Kde) => ((kde = k), zahraj('vyber'))
  const spat = () => {
    if (kde === 'spoj' && suhvezdie) suhvezdie = undefined
    else kde = 'uvod'
  }
  const spojenych = $derived(MENA_SUHVEZDI.filter((s) => zbierka.ma('astronom', `spojene-${s}`)).length)
  const titulok = $derived(({ uvod: undefined, obloha: t.obloha, spoj: t.spoj, fazy: t.fazy, planety: t.planety, kviz: htxt().objavy.kviz } as const)[kde])

  // Kresba na úvode: noc s Mesiacom, planétami a padajúcou hviezdou.
  const uvodne = (p: HTMLCanvasElement) =>
    pripojPlatno(p, (c, w, h) => {
      const malba = kresliOblohu(c, w, h)
      if (!malba) {
        const g = c.createLinearGradient(0, 0, 0, h)
        for (const [k, f] of [[0, '#0a1036'], [0.55, '#2a2f78'], [0.85, '#7a4b96'], [1, '#e08a72']] as const) g.addColorStop(k, f)
        c.fillStyle = g
        c.fillRect(0, 0, w, h)
      }
      for (let i = 0; i < 150; i++) {
        const [x, y, q] = [((i * 97.31) % 100) / 100, (((i * 53.77) % 100) / 100) ** 1.3, 0.5 + ((i * 31) % 10) / 9]
        c.fillStyle = `rgb(240 244 255 / ${(0.25 + q * 0.4) * (1 - y * 0.8)})`
        c.beginPath()
        c.arc(x * w, y * h, q * 0.8, 0, 7)
        c.fill()
      }
      if (!kresliMalbu(c, 'kometa', w * 0.53, h * 0.18, Math.min(h * 0.32, w * 0.2, 120))) {
        const l = c.createLinearGradient(w * 0.34, h * 0.1, w * 0.52, h * 0.3)
        l.addColorStop(0, 'rgb(255 255 255 / 0)')
        l.addColorStop(1, 'rgb(255 255 255 / 0.95)')
        c.strokeStyle = l
        c.lineWidth = 2.4
        c.lineCap = 'round'
        c.beginPath()
        c.moveTo(w * 0.34, h * 0.1)
        c.lineTo(w * 0.52, h * 0.3)
        c.stroke()
      }
      kresliPlanetu(c, 'saturn', w * 0.2, h * 0.36, h * 0.13)
      kresliPlanetu(c, 'mars', w * 0.64, h * 0.6, h * 0.055)
      kresliMesiac(c, w * 0.8, h * 0.32, Math.min(h * 0.17, najviac(c, 'mesiac')), faza, 0, true)
      kresliMalbu(c, 'dalekohlad', w * 0.4, h * 0.65, Math.min(h * 0.32, 120))
      if (malba) return
      for (const [k, f, v] of [[0, '#3b3470', 0.2], [1.7, '#1c1f4a', 0.12]] as const) {
        c.fillStyle = f
        c.beginPath()
        c.moveTo(0, h)
        for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, h - h * v - Math.sin(x / (w * 0.14) + k) * h * 0.05 - Math.sin(x / (w * 0.05) + k * 2) * h * 0.018)
        c.lineTo(w, h)
        c.fill()
      }
    }).zrus
</script>

<Obrazovka id="astronom" spat={kde === 'uvod' ? undefined : spat} nazov={titulok} podnadpis={kde === 'spoj' && suhvezdie && stav === 'je' ? obsah.teraz.suhvezdia[suhvezdie].nazov : undefined} pevna={kde === 'obloha' || kde === 'fazy' || kde === 'planety' || (kde === 'spoj' && !!suhvezdie)}>
  {#if stav === 'zlyhalo'}
    <p class="harok sprava" role="alert">{htxt().objavy.nestiahlo}</p>
  {:else if stav === 'je'}
    {@const o = obsah.teraz}
    {#if kde === 'uvod'}
      <section class="harok hlavna">
        <div class="obraz"><canvas {@attach uvodne} aria-hidden="true"></canvas></div>
        <div class="popis"><h2>{t.obloha}</h2><p>{t.oblohaVeta}</p><p class="male tlmene">{t.dnesMesiac} <b>{o.fazy[menoFazy(faza)].nazov}</b></p></div>
        <button type="button" class="tl hlavne" onclick={() => ((ukaz = undefined), otvor('obloha'))}>{t.otvor}</button>
      </section>
      <div class="rad">
        <button type="button" class="harok dlazdica" onclick={() => otvor('spoj')}>
          <svg viewBox="0 0 96 72" aria-hidden="true"><rect width="96" height="72" rx="16" fill="#18225a" /><path d="M12 20 30 26 42 36 58 42 62 58 84 56 82 38 58 42" fill="none" stroke="#ffd65a" stroke-width="2.500" stroke-linejoin="round" />{#each [[12, 20], [30, 26], [42, 36], [58, 42], [62, 58], [84, 56], [82, 38]] as const as [x, y] (x)}<circle cx={x} cy={y} r="4" fill="#fffaee" />{/each}</svg>
          <span><b>{t.spoj}</b><span>{t.spojVeta}</span><span class="cisla">{spojenych}/{MENA_SUHVEZDI.length}</span></span>
        </button>
        <button type="button" class="harok dlazdica" onclick={() => otvor('fazy')}><span class="mala"><MesiacDisk faza={300} malovany /></span><span><b>{t.fazy}</b><span>{t.fazyVeta}</span></span></button>
        <button type="button" class="harok dlazdica" onclick={() => otvor('planety')}><span class="mala"><MesiacDisk teleso="saturn" /></span><span><b>{t.planety}</b><span>{t.planetyVeta}</span></span></button>
        <button type="button" class="harok dlazdica" onclick={() => otvor('kviz')}><span class="mala otaznik" aria-hidden="true">?</span><span><b>{htxt().objavy.kviz}</b><span>{t.kvizVeta}</span></span></button>
      </div>
    {:else if kde === 'obloha'}<Obloha obsah={o} {miesto} kde={miesto.nazov || t.stredSlovenska} {ukaz} />
    {:else if kde === 'spoj'}<Spajanie obsah={o} bind:kde={suhvezdie} ukaz={() => ((ukaz = suhvezdie), otvor('obloha'))} />
    {:else if kde === 'fazy'}<Fazy obsah={o} />
    {:else if kde === 'planety'}<Planety obsah={o} />
    {:else}<div class="s-obrazkami"><Kviz otazky={sObrazkami(o.kviz)} hotovo={() => (kde = 'uvod')} /></div>{/if}
  {/if}
</Obrazovka>

<style>
  h2,
  p {
    margin: 0;
  }
  h2 {
    font-size: var(--p-4);
  }
  .sprava {
    padding: 16px;
    border-radius: 20px;
  }
  .hlavna {
    display: grid;
    gap: 12px;
    padding: 12px 12px 16px;
    border-radius: 26px;
    text-align: center;
  }
  .obraz {
    position: relative;
    height: clamp(170px, 30vh, 300px);
    border-radius: 18px;
    overflow: hidden;
  }
  .obraz canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    filter: var(--cf);
  }
  .popis {
    display: grid;
    gap: 4px;
    line-height: 1.35;
  }
  .hlavna .tl {
    justify-self: center;
    min-width: min(100%, 260px);
  }
  .rad {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
    gap: 12px;
  }
  .dlazdica {
    display: flex;
    gap: 14px;
    align-items: center;
    min-height: 96px;
    padding: 12px 16px 12px 12px;
    border: 0;
    border-radius: 22px;
    color: var(--text);
    text-align: left;
  }
  .dlazdica > span:last-child {
    display: grid;
    line-height: 1.3;
  }
  .dlazdica svg,
  .mala {
    flex: none;
    width: 96px;
    height: 72px;
    border-radius: 16px;
    background: radial-gradient(90% 90% at 30% 10%, #2c3c86, #0d1538 75%);
    filter: var(--cf);
    overflow: hidden;
  }
  .otaznik {
    display: grid;
    place-items: center;
    color: #ffd65a;
    font-size: 2.25rem;
    font-weight: 800;
  }
  /* Obrázky k otázkam majú 256 bodov, väčšie by sa na telefóne rozmazali. */
  .s-obrazkami {
    display: contents;
  }
  .s-obrazkami :global(section > img) {
    width: min(36%, 112px);
    filter: var(--cf);
  }
  @media (max-height: 520px) {
    .s-obrazkami :global(section > img) {
      width: 64px;
    }
  }
</style>
