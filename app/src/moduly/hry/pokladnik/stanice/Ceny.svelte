<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ceny: príklady zo skutočnej práce, jeden po druhom, s číselným blokom. Kalkulačka je dovolená, v predajni ju má každý. -->
<script lang="ts">
  import type { Odpoved, Predajna, PrikladCeny, ZadanieCien } from '@poznamkovnik/predajna'
  import Ciselnik from '../Ciselnik.svelte'
  import ObrazokTovaru from '../ObrazokTovaru.svelte'
  import { nazovTovaru, slovo } from '../obsah'
  import { datum, eur, percenta, ptxt, suma } from '../texty.svelte'
  import Pracovisko from './Pracovisko.svelte'

  let { z, o, odovzdaj }: { z: ZadanieCien; o: Predajna; odovzdaj: (a: Odpoved) => void } = $props()

  const t = $derived(ptxt().ceny)
  let kolky = $state(0)
  // svelte-ignore state_referenced_locally
  let vstupy = $state<string[]>(z.priklady.map(() => ''))
  const p = $derived(z.priklady[kolky]!)
  const tovar = $derived(o.tovar.get(p.tovar)!)
  /** V čom sa výsledok píše: eurá a percentá s desatinou sa píšu bez čiarky, doplní ju displej. */
  const merka = (x: PrikladCeny): 'eur' | 'desatiny' | 'percenta' => (x.druh === 'marza' || x.druh === 'prirazka' ? 'desatiny' : x.druh === 'zlava' ? 'percenta' : 'eur')
  const ukaz = (x: PrikladCeny, v: string): string => (v === '' ? '–' : merka(x) === 'eur' ? `${suma(Number(v))} €` : merka(x) === 'desatiny' ? percenta(Number(v)) : `${Number(v)} %`)

  const udaje = $derived.by((): readonly (readonly [string, string])[] => {
    switch (p.druh) {
      case 'predajna_cena': return [[t.nakup, eur(p.nakup)], [t.prirazka, `${p.prirazka} %`], [t.dph, `${p.dph} %`]]
      case 'dan': return [[t.cena, eur(p.cena)], [t.dph, `${p.dph} %`]]
      case 'marza':
      case 'prirazka': return [[t.nakup, eur(p.nakup)], [t.cena, eur(p.cena)], [t.dph, `${p.dph} %`]]
      case 'jednotkova': return [[t.cena, eur(p.cena)], [t.balenie, `${tovar.obsah?.mnozstvo ?? 1} ${tovar.obsah?.jednotka ?? 'ks'}`]]
      case 'zlava': return [...p.historia.map((h) => [t.od(datum(h.od)), eur(h.cena)] as const), [t.zlacnenie(datum(p.zlacnenie)), eur(p.nova)]]
    }
  })
  const pomoc = $derived(t.pomoc[p.druh])

  function cislica(c: string): void {
    vstupy[kolky] = (vstupy[kolky]! + c).replace(/^0+(?=\d)/, '').slice(0, 7)
  }
  const dalej = (): void => void (kolky = Math.min(kolky + 1, z.priklady.length - 1))
  function klaves(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (/^\d$/.test(e.key)) cislica(e.key)
    else if (e.key === 'Backspace') vstupy[kolky] = vstupy[kolky]!.slice(0, -1)
    else if (e.key === 'Enter') dalej()
    else return
    e.preventDefault()
  }
</script>

<svelte:window onkeydown={klaves} />

<Pracovisko nadpis={t.nadpis} veta={t.veta} vpravo={`${kolky + 1}/${z.priklady.length}`} pata={t.odovzdat} hotovo={vstupy.every((v) => v !== '')} odovzdaj={() => odovzdaj({ stanica: 'ceny', vysledky: vstupy.map(Number) })}>
  <div class="karty" role="group">
    {#each z.priklady as x, i (i)}<button aria-pressed={i === kolky} aria-label={`${i + 1}`} onclick={() => (kolky = i)}>{vstupy[i] === '' ? i + 1 : ukaz(x, vstupy[i]!)}</button>{/each}
  </div>
  <div class="dva">
    <article class="pk-karta">
      <div class="pk-hlava"><span><ObrazokTovaru t={tovar} nazov={nazovTovaru(o, p.tovar)} /></span><span>{nazovTovaru(o, p.tovar)}</span></div>
      <h3>{slovo('priklady', p.druh)}</h3>
      <dl class="pk-udaje">{#each udaje as [co, kolko] (co)}<dt>{co}</dt><dd>{kolko}</dd>{/each}</dl>
      <details><summary>{t.ako}</summary><p>{pomoc}</p></details>
    </article>
    <div class="pocitaj">
      <output>{ukaz(p, vstupy[kolky]!)}</output>
      <p>{merka(p) === 'percenta' ? t.celePercenta : merka(p) === 'desatiny' ? t.desatiny : t.centy}</p>
      <Ciselnik {cislica} uber={() => (vstupy[kolky] = vstupy[kolky]!.slice(0, -1))} vymaz={() => (vstupy[kolky] = '')} potvrd={dalej} />
    </div>
  </div>
</Pracovisko>

<style>
  .karty {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4em;
    margin-bottom: 0.7em;
  }
  .karty button {
    min-width: 3em;
    min-height: 2.6em;
    padding: 0 0.8em;
    border: 0;
    border-radius: 0.5em;
    background: #34413b;
    color: #e6efe9;
    font: 620 1em var(--pismo);
    cursor: pointer;
  }
  .karty button[aria-pressed='true'] {
    background: #f6c071;
    color: #2a1c05;
  }
  .dva {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 22em), 1fr));
    gap: 0.9em;
  }
  h3 {
    font-size: 1.25em;
  }
  .pk-udaje {
    font-size: 1.1em;
  }
  details {
    color: #47514b;
  }
  summary {
    min-height: 2.2em;
    color: #17201c;
    font-weight: 620;
    cursor: pointer;
  }
  .pocitaj {
    display: grid;
    align-content: start;
    gap: 0.5em;
  }
  output {
    padding: 0.3em 0.7em;
    border-radius: 0.5em;
    background: #0e1412;
    color: #8ff0bd;
    font-size: 2em;
    font-weight: 680;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  p {
    color: #c9d7cf;
  }
  details p {
    color: #47514b;
  }
  button:focus-visible,
  summary:focus-visible {
    outline: 3px solid #ffd58a;
  }
</style>
