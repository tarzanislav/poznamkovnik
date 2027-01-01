<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import type { Component } from 'svelte'
  import { jadro, jeSpolocne, skus } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { maKlavesnicu } from '../../lib/klavesy'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { pocas } from '../../lib/pokoj'
  import { ulozRozpisane } from '../../lib/rozpisane'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { FARBY, HODINY, nastavVzhlad, PISMA, REZIMY, RIADKY, txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import type { MenoIkony } from '../../prvky/ikony'
  import Segment from '../../prvky/Segment.svelte'
  import VyberJazyka from '../../prvky/VyberJazyka.svelte'
  import { cestaStranky } from '../../texty/jazyky'
  import SomAutor from '../odkazy/SomAutor.svelte'
  import ZachrannyKod from '../rodina/ZachrannyKod.svelte'
  import { denSuboru } from '../../lib/cas'
  import { nazvyExportu } from './export'
  import Licencie from './Licencie.svelte'
  import OknoListy from './OknoListy.svelte'
  import NaPlochu from './NaPlochu.svelte'
  import Ochrana from './Ochrana.svelte'
  import Skratky from './Skratky.svelte'
  import Verzia from './Verzia.svelte'
  import ZmazanieUctu from './ZmazanieUctu.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import Nastroj from '../../prvky/Nastroj.svelte'
  import { krajina } from '../../lib/krajina'

  /** Slová aj logika patria k Pripomienkam a načítajú sa s nimi. */
  let Upozornenia = $state.raw<Component>()
  void import('../pripomienky/nacitaj').then((m) => m.nacitajNastavenie()).then((o) => (Upozornenia = o), () => {})
  let Diktovanie = $state.raw<Component>()
  void import('../napady/nacitaj').then((m) => m.nacitajDiktovanie()).then((o) => (Diktovanie = o), () => {})

  let Ucitel = $state.raw<Component>()
  void import('../ucitel/nacitaj').then((m) => m.nacitajVypinac()).then((o) => (Ucitel = o), () => {})
  let Windows = $state.raw<Component>()
  if (__WINDOWS__) void import('../windows/nacitaj').then((m) => m.nacitajNastavenie()).then((o) => (Windows = o), () => {})

  let { casti: _casti }: { casti: readonly string[] } = $props()

  const IKONY_REZIMU: Readonly<Record<(typeof REZIMY)[number], MenoIkony>> = { auto: 'podla', den: 'slnko', noc: 'mesiac' }
  const meno = $props.id()

  let okno = $state<'skratky' | 'licencie' | 'zmazanie' | 'plocha' | 'kod' | 'autor' | 'lista' | 'prehlad' | 'ochrana'>()
  const { odkazy } = jadro()
  const novaOdpoved = sleduj(() => odkazy.moje)
  const odLudi = sleduj(() => odkazy.autor?.zoznam)
  const neprecitane = $derived((odLudi.hodnota ?? []).filter((x) => !x.precitane && !x.vybavene).length)

  /** Sedem ťuknutí na verziu za sebou ukáže autorovi aplikácie jeho verejný kľúč (docs/prevadzka/odkazy.md). */
  let tuknuti = 0
  let naposledy = 0
  function verzia() {
    const teraz = Date.now()
    tuknuti = teraz - naposledy < 2000 ? tuknuti + 1 : 1
    naposledy = teraz
    if (tuknuti < 7 || !odkazy.klucAutora) return
    tuknuti = 0
    okno = 'autor'
  }

  const odlozeny = sleduj(() => jadro().ucet.kodJeOdlozeny)
  const ochrana = sleduj(() => jadro().ucet.ochrana)
  let pripravuje = $state(false)
  const spolocne = jeSpolocne()
  /** Či prehliadač sľúbil, že poznámky sám nezmaže. Obal pre Android to nevie nikdy; nie je to porucha. */
  const iste = platforma.chranUlozisko()
  let instalacia = $state(platforma.instalacia())
  let vyberSuboru: HTMLInputElement

  $effect(() => platforma.priInstalacii(() => (instalacia = platforma.instalacia())))

  async function exportuj() {
    pripravuje = true
    await ulozRozpisane()
    const subor = await pocas('export', () => skus(() => jadro().zaloha.exportuj({ nazvy: nazvyExportu(txt()) })))
    pripravuje = false
    if (!subor) return
    await ulozExport(`poznamkovnik-${denSuboru(new Date())}.zip`, subor)
  }

  async function ulozExport(nazov: string, subor: Blob) {
    const v = await platforma.ulozSubor(nazov, subor)
    if (v === 'hotovo') oznam(txt().nastavenia.exportHotovo)
    // iPhone otvorí okno na uloženie len krátko po ťuknutí; po dlhšej príprave treba ťuknúť ešte raz.
    else if (v === 'treba_tuknut') oznam(txt().nastavenia.exportHotovo, { trvaly: true, akcia: { text: txt().spolocne.ulozit, spusti: () => void ulozExport(nazov, subor) } })
    else if (v === 'nejde') oznamChybu()
  }

  async function importuj(e: Event) {
    const pole = e.currentTarget as HTMLInputElement
    const subor = pole.files?.[0]
    pole.value = ''
    if (!subor) return
    try {
      const v = await pocas('dovoz', () => jadro().zaloha.importuj(subor, { zmensi: async (f) => (await import('../poznamky/fotky')).zmensi(f) }))
      if (v.pridane === 0 && v.chyby.length > 0) oznamChybu(txt().nastavenia.importZle)
      else oznam(txt().nastavenia.importHotovo(v.pridane))
    } catch {
      oznamChybu(txt().nastavenia.importZle)
    }
  }

  async function naPlochu() {
    if (instalacia === 'tlacidlo') await platforma.nainstaluj()
    else okno = 'plocha'
  }
</script>

<div class="stranka">
  <header><ZnakCasti cast="nastavenia" hlava /><h1>{txt().moduly.nastavenia}</h1></header>

  <!-- Kým sa Poznámkovník často mení, je nová verzia hneď hore (vlastník 29. 12. 2026). -->
  <ul class="harok"><Verzia /></ul>

  <section class="harok karta" aria-label={txt().nastavenia.vzhlad}>
    <div>
      <h2>{txt().nastavenia.pismo}</h2>
      <Segment popis={txt().nastavenia.pismo} hodnota={vzhlad.teraz.pismo} zmena={(pismo) => nastavVzhlad({ pismo })} moznosti={PISMA.map((id) => ({ id, text: txt().nastavenia.pisma[id] }))} />
    </div>
    <div>
      <h2>{txt().nastavenia.riadky}</h2>
      <Segment popis={txt().nastavenia.riadky} hodnota={vzhlad.teraz.riadky} zmena={(riadky) => nastavVzhlad({ riadky })} moznosti={RIADKY.map((id) => ({ id, text: txt().nastavenia.vyskyRiadkov[id] }))} />
    </div>
    <div>
      <h2>{txt().nastavenia.rezim}</h2>
      <Segment
        popis={txt().nastavenia.rezim}
        hodnota={vzhlad.teraz.rezim}
        zmena={(rezim) => nastavVzhlad({ rezim })}
        moznosti={REZIMY.map((id) => ({ id, text: txt().nastavenia.rezimy[id], ikona: IKONY_REZIMU[id] }))}
      />
    </div>
    <fieldset>
      <legend class="s-nastrojom"><Nastroj meno="vzhlad" />{txt().nastavenia.farba}</legend>
      <div class="farby">
        {#each FARBY as f (f)}
          <label data-farba={f}>
            <input type="radio" name="{meno}-farba" checked={vzhlad.teraz.farba === f} onchange={() => nastavVzhlad({ farba: f })} />
            <span class="vzorka vzorka-{f}" aria-hidden="true" style:--den={f === 'krajina' ? krajina('den', true) : undefined} style:--noc={f === 'krajina' ? krajina('noc', true) : undefined}></span>
            <span>{txt().nastavenia.farby[f]}</span>
          </label>
        {/each}
      </div>
    </fieldset>
    <div>
      <h2>{txt().nastavenia.hodiny}</h2>
      <Segment popis={txt().nastavenia.hodiny} hodnota={vzhlad.teraz.hodiny} zmena={(hodiny) => nastavVzhlad({ hodiny })} moznosti={HODINY.map((id) => ({ id, text: id === '24' ? '17:00' : '5:00 PM' }))} />
    </div>
    <VyberJazyka />
    <div class="lista">
      <h2>{txt().nastavenia.lista.nadpis}</h2>
      <div class="casti">
        <button class="tl" onclick={() => (okno = 'lista')}><Ikona meno="dalsie" velkost={22} />{txt().nastavenia.lista.upravit}</button>
        <button class="tl" onclick={() => (okno = 'prehlad')}><Ikona meno="prehlad" velkost={22} />{txt().nastavenia.lista.prehlad}</button>
      </div>
    </div>
  </section>

  {#if Upozornenia}<Upozornenia />{/if}
  {#if Diktovanie}<Diktovanie />{/if}
  {#if Ucitel}<Ucitel />{/if}
  {#if Windows}<Windows />{/if}

  {#if !['netreba', 'pridana', 'iny_prehliadac'].includes(instalacia)}
    <section class="harok karta plocha">
      <div><h2 class="s-nastrojom"><Nastroj meno="zariadenia" ikona="telefon" />{txt().nastavenia.naPlochu}</h2><p class="male tlmene">{txt().nastavenia.naPlochuText}</p></div>
      <button class="tl" onclick={naPlochu}><Ikona meno="telefon" velkost={22} />{txt().nastavenia.naPlochu}</button>
    </section>
  {/if}

  <section aria-labelledby="{meno}-data">
    <h2 id="{meno}-data">{txt().nastavenia.data}</h2>
    <ul class="harok">
      {#if !spolocne}<li>
        <button class="riadok" onclick={() => (okno = 'kod')}>
          <Nastroj meno="kluc" ikona="kluc" /><span class="obsah stlpec"><b>{txt().rodina.kodNadpis}</b><span class="male" class:tlmene={odlozeny.hodnota} class:neodlozeny={!odlozeny.hodnota}>{odlozeny.hodnota ? txt().rodina.kodOdlozeny : txt().rodina.kodNeodlozeny}</span></span>
        </button>
      </li>
      <li>
        <button class="riadok" onclick={() => (okno = 'ochrana')}>
          <Ikona meno="zamok" /><span class="obsah stlpec"><b>{txt().ochrana.nadpis}</b><span class="male tlmene">{txt().ochrana.stav[ochrana.hodnota?.ucet !== 2 ? 'vypnuta' : ochrana.hodnota.rodina?.ochrana === 1 ? 'caka' : 'zapnuta']}</span></span>
        </button>
      </li>{/if}
      <li>
        <button class="riadok" disabled={pripravuje} onclick={exportuj}>
          <Nastroj meno="zaloha" ikona="ulozit" /><span class="obsah stlpec"><b>{pripravuje ? txt().nastavenia.exportPripravuje : txt().nastavenia.export}</b><span class="male tlmene">{txt().nastavenia.exportText}</span></span>
        </button>
      </li>
      {#if !spolocne}<li>
        <button class="riadok" onclick={() => vyberSuboru.click()}><Nastroj meno="obnova" /><span class="obsah"><b>{txt().nastavenia.import}</b></span></button>
      </li>
      <li>
        <button class="riadok zmazat" onclick={() => (okno = 'zmazanie')}><Nastroj meno="kos" ikona="kos" /><span class="obsah"><b>{txt().nastavenia.zmazatUcet}</b></span></button>
      </li>{/if}
    </ul>
    <input class="len-citacka" type="file" accept=".zip,application/zip" tabindex="-1" aria-hidden="true" bind:this={vyberSuboru} onchange={importuj} />
  </section>

  {#if odkazy.dostupne}
    <section aria-label={txt().odkazy.nadpis}>
      <ul class="harok">
        <li>
          <button class="riadok" onclick={() => chod('nastavenia', 'napis')}>
            <Nastroj meno="napis" />
            <span class="obsah stlpec">
              <b>{txt().odkazy.nadpis}</b>
              {#if novaOdpoved.hodnota?.some((x) => x.odpoved?.videna === false)}<span class="male neodlozeny">{txt().odkazy.novaOdpoved}</span>{:else}<span class="male tlmene">{txt().odkazy.riadok}</span>{/if}
            </span>
          </button>
        </li>
        {#if odkazy.autor}<li>
          <button class="riadok" onclick={() => chod('nastavenia', 'odkazy')}>
            <Nastroj symbol="bublina" farba={5} />
            <span class="obsah stlpec"><b>{txt().odkazy.autor.nadpis}</b>{#if neprecitane > 0}<span class="male neodlozeny">{txt().odkazy.autor.neprecitane(neprecitane)}</span>{/if}</span>
          </button>
        </li>{/if}
      </ul>
    </section>
  {/if}

  <section aria-labelledby="{meno}-o">
    <h2 id="{meno}-o">{txt().nastavenia.oAplikacii}</h2>
    <ul class="harok">
      <li>
        <a class="riadok" href={__STRANKA__ + cestaStranky(vzhlad.teraz.jazyk)} target="_blank" rel="noopener noreferrer"><Nastroj meno="navody" /><span class="obsah"><b>{txt().nastavenia.navody}</b></span></a>
      </li>
      {#if maKlavesnicu()}<li>
        <button class="riadok" onclick={() => (okno = 'skratky')}><Nastroj meno="klavesy" /><span class="obsah"><b>{txt().skratky.nadpis}</b></span></button>
      </li>{/if}
      <li>
        <button class="riadok" onclick={() => (okno = 'licencie')}><Nastroj symbol="dokument" farba={3} /><span class="obsah"><b>{txt().nastavenia.licencie}</b></span></button>
      </li>
    </ul>
    <div class="male tlmene pata">
      {#if instalacia === 'navod_iphone'}<p>{txt().nastavenia.uloziskoIphone}</p>{/if}
      {#await iste then ano}{#if ano || !spolocne}<p>{ano ? txt().nastavenia.uloziskoIste : txt().nastavenia.ulozisko}</p>{/if}{/await}
      <p>{txt().nastavenia.zadarmo} <button class="verzia" onclick={verzia}>{txt().nastavenia.verzia(platforma.verzia)}</button></p>
    </div>
  </section>
</div>

{#if okno === 'kod'}<ZachrannyKod zavri={() => (okno = undefined)} />{/if}
{#if okno === 'autor' && odkazy.klucAutora}<SomAutor kluc={odkazy.klucAutora} zavri={() => (okno = undefined)} />{/if}
{#if okno === 'skratky'}
  <Skratky zavri={() => (okno = undefined)} />
{:else if okno === 'licencie'}<Licencie zavri={() => (okno = undefined)} />{/if}
{#if okno === 'zmazanie'}<ZmazanieUctu {exportuj} zavri={() => (okno = undefined)} />{/if}
{#if okno === 'ochrana'}<Ochrana zavri={() => (okno = undefined)} />{/if}
{#if okno === 'lista'}<OknoListy zavri={() => (okno = undefined)} />{/if}
{#if okno === 'prehlad'}<Lenivo nacitaj={() => import('../prehlad/nacitaj').then((m) => m.nacitajUpravu())} vlastnosti={{ zavri: () => (okno = undefined) }} />{/if}
{#if okno === 'plocha'}<NaPlochu zavri={() => (okno = undefined)} />{/if}

<style>
  .karta {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-5);
    padding: var(--m-4);
  }
  .karta h2,
  legend {
    margin-bottom: 8px;
    padding: 0;
    font-size: var(--p-3);
    font-weight: 620;
  }
  .s-nastrojom {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .farby {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
    gap: 8px;
  }
  label {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    padding: 6px 6px 8px;
    border: 2px solid transparent;
    border-radius: 12px;
    font-size: var(--p-2);
    font-weight: 550;
    text-align: center;
    cursor: pointer;
  }
  label:has(:checked) {
    border-color: var(--pero);
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  input[type='radio'] {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  /* Malý hárok v danom vzhľade: plocha, hlavná farba a riadky textu. */
  .vzorka {
    width: 100%;
    height: 64px;
    border-radius: 6px;
    background:
      radial-gradient(circle at 18px 18px, var(--pero) 7px, transparent 7.5px),
      linear-gradient(var(--text), var(--text)) 34px 15px / 42% 6px no-repeat,
      linear-gradient(var(--obrys), var(--obrys)) 12px 36px / 62% 4px no-repeat,
      linear-gradient(var(--obrys), var(--obrys)) 12px 47px / 40% 4px no-repeat,
      var(--stol);
    box-shadow: 0 0 0 1px var(--linka);
  }
  .vzorka-krajina {
    --dnes: var(--den);
    background:
      radial-gradient(circle at 18px 18px, var(--pero) 7px, transparent 7.5px),
      linear-gradient(var(--text), var(--text)) 34px 15px / 42% 6px no-repeat,
      var(--dnes) center / cover;
  }
  :global([data-rezim='noc']) .vzorka-krajina {
    --dnes: var(--noc);
  }
  .vzorka-pastel {
    background:
      radial-gradient(circle at 18px 18px, var(--pero) 7px, transparent 7.5px),
      linear-gradient(var(--text), var(--text)) 34px 15px / 42% 6px no-repeat,
      linear-gradient(158deg, transparent 56%, var(--text) 56.5% 58%, transparent 58.5%),
      radial-gradient(circle at 84% 36%, oklch(82% 0.15 80) 4px, oklch(62% 0.22 30) 4.5px 9px, oklch(46% 0.2 263) 9.5px 15px, var(--text) 15.5px 18px, transparent 18.5px),
      radial-gradient(circle at 24% 104%, oklch(57% 0.14 160) 20px, transparent 20.5px),
      var(--stol);
  }
  .vzorka-vychod {
    background:
      radial-gradient(circle at 18px 18px, var(--pero) 7px, transparent 7.5px),
      linear-gradient(var(--papier), var(--papier)) 34px 15px / 42% 6px no-repeat,
      radial-gradient(circle at 68% 62%, var(--slnko) 5px, oklch(from var(--slnko) l c h / 0.55) 7px, transparent 26px),
      linear-gradient(transparent 66%, var(--k1) 66.5%, var(--k3)),
      linear-gradient(oklch(52% 0.03 265), oklch(74% 0.07 35) 45%, oklch(83% 0.1 60) 66%);
  }
  .vzorka-vychod-kresba {
    background:
      radial-gradient(circle at 18px 18px, var(--pero) 7px, transparent 7.5px),
      linear-gradient(var(--text), var(--text)) 34px 15px / 42% 6px no-repeat,
      radial-gradient(ellipse at 30% 128%, var(--k3) 30px, transparent 30.5px),
      radial-gradient(ellipse at 78% 124%, var(--k2) 34px, transparent 34.5px),
      radial-gradient(circle at 60% 68%, var(--slnko) 11px, transparent 11.5px),
      linear-gradient(var(--n1), var(--n2) 45%, var(--n3));
  }
  .casti {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .plocha {
    gap: var(--m-3);
    justify-items: start;
  }
  .plocha h2 {
    margin-bottom: 2px;
  }
  ul {
    overflow: hidden;
  }
  .riadok {
    color: inherit;
    text-decoration: none;
  }
  .riadok :global(> svg) {
    color: var(--text-2);
  }
  a.riadok:hover {
    background: var(--papier-2);
  }
  .stlpec.obsah {
    flex-direction: column;
    gap: 0;
    align-items: flex-start;
  }
  b {
    font-weight: 590;
  }
  .neodlozeny {
    color: var(--text);
    font-weight: 550;
  }
  .zmazat b,
  .zmazat :global(> svg) {
    color: var(--chyba);
  }
  /* Vyzerá ako obyčajný text, ale dá sa naň pohodlne ťuknúť aj klávesnicou. */
  .verzia {
    margin: -12px -8px;
    padding: 12px 8px;
    border: 0;
    border-radius: var(--r-ovladac);
    background: none;
    touch-action: manipulation;
    user-select: none;
  }
  .pata {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-2);
    margin-top: var(--m-3);
  }
</style>
