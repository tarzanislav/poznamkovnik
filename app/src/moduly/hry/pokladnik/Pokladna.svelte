<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Obrazovka pokladnice: vľavo položky so súčtom, v strede to, čo sa práve robí (tovar, platba, výdavok, doklad), vpravo
     displej a klávesy. Postupy sú ako v predajni, rozloženie je naše (docs/rozhodnutia/0032). -->
<script lang="ts">
  import { daSa, type Hotovost, hodnotaHotovosti, type Povel } from '@poznamkovnik/predajna'
  import { mriezkaQr } from '../../rodina/qr'
  import Okno from '../../../prvky/Okno.svelte'
  import Ciselnik from './Ciselnik.svelte'
  import Klaves from './Klaves.svelte'
  import { nazovTovaru, vetaPreco } from './obsah'
  import Paragon from './Paragon.svelte'
  import Peniaze from './Peniaze.svelte'
  import Polozky from './Polozky.svelte'
  import RychlaVolba from './RychlaVolba.svelte'
  import type { Stanica } from './stanica.svelte'
  import { eur, ptxt, suma } from './texty.svelte'
  import Vratenie from './Vratenie.svelte'

  let { s, vytlac }: { s: Stanica; vytlac: (cislo: string) => void } = $props()

  const t = $derived(ptxt())
  const k = $derived(t.klavesy)
  const stav = $derived(s.p.stav)
  let hlada = $state(false)
  /** Na úzkej obrazovke je vidno buď klávesy, alebo tovar. */
  let strana = $state<'klavesy' | 'tovar'>('klavesy')
  let okno = $state<'obaly' | 'vyvolat' | 'kopia' | 'vratenie' | 'vklad' | 'odvod'>()
  let terminal = $state<'karta' | 'qr'>()
  let kopia = $state<string>()
  let podane = $state.raw<Hotovost>({})
  let vydane = $state.raw<Hotovost>({})
  let pohyb = $state.raw<Hotovost>({})
  let kod = $state('')

  const posledny = $derived(s.p.doklady.at(-1))
  /** Po vydaní ostane doklad na obrazovke, kým nepríde ďalší zákazník. */
  let ukazDoklad = $state(false)

  const da = (co: Povel['co']): boolean => daSa(s.p, co)
  const urob = (p: Povel): boolean => s.urob(p)

  // Čo sa týka jedného kroku, sa s novým krokom začína odznova.
  $effect(() => {
    void stav
    podane = {}
    vydane = {}
    terminal = undefined
    if (stav !== 'nakup') hlada = false
  })
  $effect(() => {
    if (s.p.nakup.polozky.length > 0) ukazDoklad = false
  })

  function hotovost(): void {
    if (s.vstup !== '') return void s.hotovostZDispleja()
    urob({ co: 'hotovost', prijate: podane })
  }
  function zlava(druh: 'percent' | 'centy'): void {
    const n = s.vezmi()
    if (n === undefined) return s.ohlas('zla_zlava')
    const z = n === 0 ? null : druh === 'percent' ? { percent: n } : { centy: n }
    urob(s.vybrany === undefined ? { co: 'zlava_nakupu', zlava: z } : { co: 'zlava_polozky', riadok: s.vybrany, zlava: z })
  }
  function zaloha(): void {
    const riadok = s.vybrany ?? s.p.nakup.polozky.findLast((x) => !x.storno && x.obal !== null && x.zaloha === 0)?.riadok
    if (riadok === undefined) s.ohlas('nema_zalohu')
    else urob({ co: 'zaloha', riadok })
  }
  function stornoRiadka(): void {
    if (s.vybrany === undefined) return s.ohlas('neznamy_riadok')
    const mnozstvo = s.vezmi()
    urob({ co: 'storno_polozky', riadok: s.vybrany, ...(mnozstvo === undefined ? {} : { mnozstvo }) })
  }
  function poukaz(): void {
    const hodnota = s.vezmi()
    if (hodnota === undefined) s.ohlas('zla_suma')
    else urob({ co: 'poukaz', hodnota })
  }
  function plat(schvalena: boolean): void {
    const sposob = terminal!
    const ciastka = s.vezmi()
    terminal = undefined
    urob({ co: sposob, schvalena, ...(ciastka === undefined ? {} : { suma: ciastka }) })
  }
  function vydajDoklad(): void {
    if (urob({ co: 'dokonci' })) ukazDoklad = true
  }
  function potvrd(): void {
    if (stav === 'hotovo') vydajDoklad()
    else if (stav === 'medzisucet') hotovost()
    else if (stav === 'vydavok') urob({ co: 'vydavok', vydane })
    else s.potvrd()
  }

  function klaves(e: KeyboardEvent): void {
    if (okno || kopia || document.querySelector('dialog[open]')) return
    const pise = e.target instanceof HTMLInputElement
    // Čítačka píše číslice; do hľadania patria písmená, potvrdenie z nej vezme prvý tovar.
    if (pise) return
    if (stav === 'zamknuta') {
      if (/^\d$/.test(e.key)) kod = (kod + e.key).slice(0, 4)
      else if (e.key === 'Enter') odomkni()
      else return
    } else if (e.key === 'Enter') potvrd()
    else if (!s.klaves(e)) return
    e.preventDefault()
  }
  function odomkni(): void {
    urob({ co: 'odomkni', kod })
    kod = ''
  }

  const veta = $derived(s.chyba ? vetaPreco(s.chyba.dovod) : undefined)
  const displej = $derived(s.vstup === '' ? '' : s.piseSumu ? suma(Number(s.vstup)) : s.vstup)
  const RYCHLE = [500, 1000, 2000, 5000, 10_000] as const
  const qr = $derived(terminal === 'qr' ? mriezkaQr(`CVICNA PLATBA;${s.ostava};EUR`) : undefined)
  const cakaVek = $derived(s.p.nakup.cakaVek)
  const roky = $derived(cakaVek ? (s.o.tovar.get(cakaVek.tovar)?.vek ?? 18) : 18)
</script>

<svelte:window onkeydown={klaves} />

<div class="pokladna" class:tovar={strana === 'tovar'}>
  <div class="lavy"><Polozky {s} /></div>

  <div class="stred">
    {#if stav === 'nakup' && ukazDoklad && posledny}
      <div class="papier"><Paragon d={posledny} o={s.o} /></div>
      <div class="dvojica">
        <Klaves stlac={() => vytlac(posledny.cislo)}>{t.kopia.tlacit}</Klaves>
        <Klaves farba="zelena" velky stlac={() => (ukazDoklad = false)}>{t.paragon.dalsi}</Klaves>
      </div>
    {:else if stav === 'nakup'}
      <RychlaVolba {s} bind:hlada />
    {:else if stav === 'vek'}
      <div class="otazka">
        <h2>{t.vek.nadpis(roky)}</h2>
        {#if cakaVek}<p class="co">{nazovTovaru(s.o, cakaVek.tovar)}</p>{/if}
        <p>{t.vek.veta}</p>
        <Klaves farba="zelena" velky stlac={() => urob({ co: 'vek', ano: true })}>{t.vek.ano(roky)}</Klaves>
        <Klaves farba="cervena" velky stlac={() => urob({ co: 'vek', ano: false })}>{t.vek.nie}</Klaves>
      </div>
    {:else if stav === 'medzisucet' && terminal}
      <div class="otazka">
        <h2>{terminal === 'karta' ? t.platba.kartaNadpis : k.qr}</h2>
        {#if qr}
          <svg class="qr" viewBox="0 0 {qr.length} {qr.length}" shape-rendering="crispEdges" aria-hidden="true"><path d={qr.flatMap((r, y) => r.flatMap((c, x) => (c ? [`M${x} ${y}h1v1h-1z`] : []))).join('')} /></svg>
        {/if}
        <p class="suma">{eur(s.vstup === '' ? s.ostava : Number(s.vstup))}</p>
        <p>{terminal === 'karta' ? t.platba.kartaVeta : t.platba.qrVeta}</p>
        <Klaves farba="zelena" velky stlac={() => plat(true)}>{t.platba.schvalena}</Klaves>
        <div class="dvojica">
          <Klaves farba="cervena" stlac={() => plat(false)}>{t.platba.zamietnuta}</Klaves>
          <Klaves stlac={() => (terminal = undefined)}>{t.zrusit}</Klaves>
        </div>
      </div>
    {:else if stav === 'medzisucet'}
      <div class="platba">
        <h2>{s.ostava < 0 ? t.doklad.vratit : t.platba.prijate}</h2>
        {#if s.ostava > 0}
          <p>{t.platba.prijateVeta}</p>
          <Peniaze bind:vRuke={podane} popisRuky={t.platba.prijate} od500 />
          <div class="rychle">
            <Klaves farba="jantar" stlac={() => urob({ co: 'hotovost', prijate: s.presne() })}>{k.presne}</Klaves>
            {#each RYCHLE as n (n)}<Klaves farba="jantar" vypnuty={n < s.ostavaHotovost} stlac={() => urob({ co: 'hotovost', prijate: { [n]: 1 } })}>{n / 100} €</Klaves>{/each}
          </div>
          <Klaves farba="zelena" velky stlac={hotovost}>{t.platba.prijat} {hodnotaHotovosti(podane) > 0 && s.vstup === '' ? eur(hodnotaHotovosti(podane)) : displej === '' ? '' : `${displej} €`}</Klaves>
        {:else}
          <Klaves farba="zelena" velky stlac={() => urob({ co: 'hotovost', prijate: {} })}>{t.platba.vydat(eur(Math.abs(s.ostavaHotovost)))}</Klaves>
        {/if}
      </div>
    {:else if stav === 'vydavok'}
      <div class="platba">
        <h2>{t.platba.vydavok} <b>{eur(s.p.nakup.vydavok)}</b></h2>
        <Peniaze bind:vRuke={vydane} zasuvka={s.p.zasuvka} popisRuky={t.platba.vRuke} />
        <Klaves farba="zelena" velky vypnuty={hodnotaHotovosti(vydane) === 0} stlac={() => urob({ co: 'vydavok', vydane })}>{t.platba.daj}</Klaves>
      </div>
    {:else if stav === 'hotovo'}
      <div class="otazka">
        <p class="suma">{eur(s.sucet.spolu + s.p.nakup.platby.reduce((n, x) => n + x.zaokruhlenie, 0))}</p>
        <Klaves farba="zelena" velky stlac={vydajDoklad}>{k.vydat}</Klaves>
      </div>
    {:else if stav === 'zamknuta'}
      <div class="otazka">
        <h2>{t.hlavicka.zamknute}</h2>
        <output class="tajne">{'●'.repeat(kod.length) || '–'}</output>
        <Ciselnik cislica={(c) => (kod = (kod + c).slice(0, 4))} uber={() => (kod = kod.slice(0, -1))} vymaz={() => (kod = '')} potvrd={odomkni} dvojnula={false} />
      </div>
    {/if}
  </div>

  <div class="pravy" inert={stav === 'zamknuta'}>
    <div class="displej" class:chyba={veta !== undefined} role="status">
      {#if veta}<span class="veta">{veta}</span>{:else}
        <span class="krat">{s.nasobok === undefined ? '' : `${s.nasobok} ×`}</span><span class="cislo">{displej}</span>
      {/if}
    </div>
    <div class="funkcie">
      <Klaves farba="cervena" vypnuty={!da('storno_poslednej')} stlac={() => urob({ co: 'storno_poslednej' })}>{k.stornoPoslednej}</Klaves>
      <Klaves farba="cervena" vypnuty={!da('storno_polozky')} stlac={stornoRiadka}>{k.stornoRiadka}</Klaves>
      <Klaves farba="cervena" vypnuty={!da('storno_nakupu')} stlac={() => urob({ co: 'storno_nakupu' })}>{k.stornoNakupu}</Klaves>
      <Klaves farba="jantar" vypnuty={!da('zlava_nakupu')} stlac={() => zlava('percent')}>{k.zlavaPercent}</Klaves>
      <Klaves farba="jantar" vypnuty={!da('zlava_nakupu')} stlac={() => zlava('centy')}>{k.zlavaEuro}</Klaves>
      <Klaves farba="jantar" vypnuty={!da('zaloha')} stlac={zaloha}>{k.zaloha}</Klaves>
      {#if stav === 'nakup'}
        <Klaves vypnuty={!da('obal')} stlac={() => (okno = 'obaly')}>{k.obaly}</Klaves>
        <Klaves vypnuty={stav !== 'nakup'} stlac={() => ((hlada = !hlada), (strana = 'tovar'), (ukazDoklad = false))}>{k.najst}</Klaves>
        <Klaves vypnuty={!da('vratenie')} stlac={() => (okno = 'vratenie')}>{k.vratenie}</Klaves>
        <Klaves vypnuty={!da('odloz') || s.p.nakup.polozky.length === 0} stlac={() => urob({ co: 'odloz' })}>{k.odlozit}</Klaves>
        <Klaves vypnuty={!da('vyvolaj') || s.p.odlozene.length === 0} stlac={() => (okno = 'vyvolat')}>{k.vyvolat}{s.p.odlozene.length > 0 ? ` (${s.p.odlozene.length})` : ''}</Klaves>
        <Klaves vypnuty={s.p.doklady.length === 0} stlac={() => (okno = 'kopia')}>{k.kopia}</Klaves>
        <Klaves vypnuty={!da('vklad')} stlac={() => ((pohyb = {}), (okno = 'vklad'))}>{k.vklad}</Klaves>
        <Klaves vypnuty={!da('odvod')} stlac={() => ((pohyb = {}), (okno = 'odvod'))}>{k.odvod}</Klaves>
        <Klaves vypnuty={!da('zamkni')} stlac={() => urob({ co: 'zamkni' })}>{k.zamknut}</Klaves>
      {/if}
    </div>
    <Ciselnik cislica={(c) => s.cislica(c)} uber={() => s.uber()} vymaz={() => s.vymaz()} {potvrd} krat={stav === 'nakup' ? () => s.krat() : undefined} />
    <div class="platby">
      {#if stav === 'medzisucet'}
        <Klaves farba="zelena" velky stlac={hotovost}>{k.hotovost}</Klaves>
        <Klaves farba="modra" velky vypnuty={s.ostava <= 0} stlac={() => (terminal = 'karta')}>{k.karta}</Klaves>
        <Klaves farba="modra" vypnuty={s.ostava <= 0} stlac={() => (terminal = 'qr')}>{k.qr}</Klaves>
        <Klaves farba="jantar" vypnuty={s.ostava <= 0} stlac={poukaz}>{k.poukaz}</Klaves>
        {#if s.p.nakup.platby.length > 0}<Klaves farba="cervena" stlac={() => urob({ co: 'zrus_platby' })}>{k.zrusPlatby}</Klaves>
        {:else}<Klaves stlac={() => urob({ co: 'spat' })}>{k.spat}</Klaves>{/if}
      {:else if stav === 'vydavok'}
        <Klaves farba="cervena" stlac={() => urob({ co: 'zrus_platby' })}>{k.zrusPlatby}</Klaves>
      {:else}
        <div class="cele"><Klaves farba="zelena" velky vypnuty={!da('medzisucet') || s.p.nakup.polozky.length === 0} stlac={() => urob({ co: 'medzisucet' })}>{k.medzisucet}</Klaves></div>
      {/if}
    </div>
  </div>

  <div class="prepinac" role="group">
    {#each ['klavesy', 'tovar'] as const as x (x)}<button aria-pressed={strana === x} onclick={() => (strana = x)}>{t.strana[x]}</button>{/each}
  </div>
</div>

{#if s.cakaVeduci}
  <Okno nadpis={t.veduci.nadpis} zavri={() => (s.cakaVeduci = undefined)}>
    <div class="okno">
      <p>{t.veduci.veta}</p>
      <button class="tl hlavne siroke" onclick={() => s.veduciPrilozil()}>{t.veduci.karta}</button>
    </div>
  </Okno>
{/if}
{#if okno === 'obaly'}
  <Okno nadpis={k.obaly} zavri={() => (okno = undefined)}>
    <div class="okno">
      {#each s.obaly as [druh, cena] (druh)}
        <button class="tl siroke" onclick={() => (urob({ co: 'obal', druh, ks: s.nasobok ?? 1 }), (okno = undefined))}>{t.doklad.obal[druh]} {eur(-cena * (s.nasobok ?? 1))}</button>
      {/each}
    </div>
  </Okno>
{:else if okno === 'vyvolat'}
  <Okno nadpis={t.vyvolat.nadpis} zavri={() => (okno = undefined)}>
    <div class="okno">
      {#each s.p.odlozene as x (x.cislo)}<button class="tl siroke" onclick={() => (urob({ co: 'vyvolaj', cislo: x.cislo }), (okno = undefined))}>{t.vyvolat.nakup(x.cislo)}</button>{/each}
    </div>
  </Okno>
{:else if okno === 'kopia'}
  <Okno nadpis={t.kopia.nadpis} zavri={() => (okno = undefined)}>
    <div class="okno">
      {#each s.p.doklady.toReversed() as d (d.cislo)}<button class="tl siroke" onclick={() => ((kopia = d.cislo), (okno = undefined))}>{d.cislo.slice(9)} · {d.cas.slice(11, 16)} · {eur(d.spolu + d.zaokruhlenie)}</button>{/each}
    </div>
  </Okno>
{:else if okno === 'vratenie'}
  <Vratenie {s} zavri={() => (okno = undefined)} />
{:else if okno === 'vklad' || okno === 'odvod'}
  {@const co = okno}
  <Okno nadpis={t.pohyb[co]} zavri={() => (okno = undefined)}>
    <div class="okno">
      {#if co === 'vklad'}<Peniaze bind:vRuke={pohyb} popisRuky={t.platba.vRuke} od500 />{:else}<Peniaze bind:vRuke={pohyb} zasuvka={s.p.zasuvka} popisRuky={t.platba.vRuke} od500 />{/if}
      <button class="tl hlavne siroke" disabled={hodnotaHotovosti(pohyb) === 0} onclick={() => urob({ co, hotovost: pohyb }) && (okno = undefined)}>{t.pohyb.potvrdit} {eur(hodnotaHotovosti(pohyb))}</button>
    </div>
  </Okno>
{/if}
{#if kopia}
  {@const d = s.p.doklady.find((x) => x.cislo === kopia)}
  <Okno nadpis={k.kopia} zavri={() => (kopia = undefined)}>
    {#if d}<div class="okno"><Paragon {d} o={s.o} /><button class="tl hlavne siroke" onclick={() => vytlac(d.cislo)}>{t.kopia.tlacit}</button></div>{/if}
  </Okno>
{/if}

<style>
  .pokladna {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr) minmax(0, 1fr);
    gap: 0.6em;
    min-height: 0;
  }
  .lavy,
  .stred,
  .pravy {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .lavy > :global(*),
  .stred > :global(section) {
    flex: 1;
  }
  .pravy {
    gap: 0.5em;
  }
  .displej {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 3.1em;
    padding: 0.2em 0.7em;
    border-radius: 0.5em;
    background: #0e1412;
    color: #8ff0bd;
  }
  .displej.chyba {
    background: #ffd9d3;
    color: #5f120b;
  }
  .veta {
    font-weight: 620;
    line-height: 1.2;
  }
  .krat {
    color: #ffd58a;
    font-size: 1.3em;
  }
  .cislo {
    min-height: 1.3em;
    font-size: 1.7em;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.03em;
  }
  .funkcie {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-auto-rows: minmax(2.5em, 3.9em);
    gap: 0.35em;
    min-height: 0;
    font-size: 0.86em;
  }
  .platby {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.4em;
  }
  .platby > :global(:last-child:nth-child(odd)),
  .cele {
    grid-column: 1 / -1;
  }
  .cele {
    display: grid;
  }
  .platba,
  .otazka {
    display: grid;
    align-content: start;
    gap: 0.7em;
    min-height: 0;
    overflow-y: auto;
  }
  .otazka {
    align-content: center;
    width: min(100%, 26em);
    height: 100%;
    margin: 0 auto;
    text-align: center;
  }
  .platba h2,
  .otazka h2 {
    font-size: 1.5em;
  }
  .co {
    font-size: 1.3em;
    font-weight: 650;
  }
  .suma {
    font-size: 2.6em;
    font-weight: 720;
    font-variant-numeric: tabular-nums;
  }
  .qr {
    width: min(60%, 14em);
    margin: 0 auto;
    background: #fff;
  }
  .rychle {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 0.35em;
  }
  .dvojica {
    display: grid;
    grid-template-columns: 1fr 2fr;
    gap: 0.4em;
  }
  .otazka .dvojica {
    grid-template-columns: 1fr 1fr;
  }
  .papier {
    flex: 1;
    min-height: 0;
    margin-bottom: 0.5em;
    overflow-y: auto;
  }
  .papier > :global(article) {
    animation: vysun 0.7s linear;
  }
  @keyframes vysun {
    from {
      transform: translateY(-60%);
      opacity: 0.4;
    }
  }
  .tajne {
    padding: 0.5em;
    border-radius: 0.5em;
    background: #0e1412;
    color: #8ff0bd;
    font-size: 1.4em;
  }
  .okno {
    display: grid;
    gap: var(--m-3);
  }
  .prepinac {
    display: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .papier > :global(article) {
      animation: none;
    }
  }
  /* Telefón na výšku: hore položky, dole buď klávesy, alebo tovar. */
  @media (max-width: 759px) {
    .pokladna {
      grid-template-rows: minmax(8.5em, 1fr) auto auto;
      grid-template-columns: minmax(0, 1fr);
    }
    .stred {
      display: none;
      max-height: 58vh;
    }
    .tovar .stred,
    .pokladna:not(.tovar) .stred:has(.otazka, .platba, .papier) {
      display: flex;
    }
    .tovar .pravy,
    .pokladna:has(.papier, .otazka) .pravy {
      display: none;
    }
    .pokladna:has(.platba) .pravy .funkcie,
    .pokladna:has(.platba) .pravy :global(.blok) {
      display: none;
    }
    .platba p {
      display: none;
    }
    .funkcie {
      flex: none;
      grid-auto-rows: minmax(2.9em, auto);
      max-height: 9.5em;
      overflow-y: auto;
    }
    .prepinac {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.3em;
    }
    .prepinac button {
      min-height: 2.8em;
      border: 0;
      border-radius: 0.5em;
      background: #34413b;
      color: #e6efe9;
      font: 600 1em var(--pismo);
    }
    .prepinac button[aria-pressed='true'] {
      background: #f6c071;
      color: #2a1c05;
    }
  }
</style>
