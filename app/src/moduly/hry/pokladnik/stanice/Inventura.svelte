<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Inventúra: najprv spočítať, potom porovnať s evidenciou a príčinu rozdielu nájsť v papieroch. -->
<script lang="ts">
  import { type Odpoved, porovnaj, type Predajna, type Pricina, PRICINY, skladovaKarta, skutocnyStav, stavSarzi, sucetInventury, type ZadanieInventury } from '@poznamkovnik/predajna'
  import ObrazokTovaru from '../ObrazokTovaru.svelte'
  import { nazovTovaru, slovo } from '../obsah'
  import { datum, eur, kg, ptxt } from '../texty.svelte'
  import Mnozstvo from './Mnozstvo.svelte'
  import Pracovisko from './Pracovisko.svelte'

  let { z, o, odovzdaj }: { z: ZadanieInventury; o: Predajna; odovzdaj: (a: Odpoved) => void } = $props()

  const t = $derived(ptxt().inventura)
  // svelte-ignore state_referenced_locally
  const je = Object.entries(skutocnyStav(z.zasoby))
  let napocitane = $state<Record<string, number | undefined>>({})
  let priciny = $state<Record<string, Pricina>>({})
  let porovnane = $state(false)
  const spocitane = $derived(je.every(([id]) => napocitane[id] !== undefined))
  const cisla = $derived(Object.fromEntries(je.map(([id]) => [id, napocitane[id] ?? 0])))
  const rozdiely = $derived(porovnaj(z.zasoby, cisla, o))
  const ine = $derived(rozdiely.filter((r) => r.rozdiel !== 0))
  const spolu = $derived(sucetInventury(rozdiely))
  const kolko = (id: string, n: number): string => (o.tovar.get(id)?.predaj === 'vaha' ? kg(n) : `${n} ks`)
  const so = (n: string): string => (n.startsWith('-') ? n.replace('-', '−') : `+${n}`)
  const doklady = (id: string) => z.doklady.filter((d) => d.riadky.some((r) => r.druh === 'tovar' && r.tovar === id))
  const prijemky = (id: string) => z.prijemky.flatMap((p) => p.riadky.filter((r) => r.tovar === id).map((r) => ({ ...r, cislo: p.cislo, cas: p.cas })))
</script>

<Pracovisko
  nadpis={t.nadpis} veta={porovnane ? t.vetaPricina : t.veta} vpravo={porovnane ? `${t.dnes(datum(z.cas.slice(0, 10)))} · ${t.spolu(eur(spolu.predaj))}` : t.dnes(datum(z.cas.slice(0, 10)))} pata={porovnane ? t.odovzdat : t.porovnat} hotovo={porovnane ? ine.every((r) => priciny[r.tovar]) : spocitane}
  odovzdaj={() => (porovnane ? odovzdaj({ stanica: 'inventura', napocitane: cisla, priciny: $state.snapshot(priciny) }) : (porovnane = true))}
>
  {#if !porovnane}
    <div class="pk-mriezka">
      {#each je as [id, n] (id)}
        {@const tovar = o.tovar.get(id)!}
        {@const nazov = nazovTovaru(o, id)}
        <article class="pk-karta">
          <div class="pk-hlava"><span><ObrazokTovaru t={tovar} {nazov} /></span><span>{nazov}</span><Mnozstvo bind:hodnota={napocitane[id]} vaha={tovar.predaj === 'vaha'} popis={t.napocitane} /></div>
          {#if tovar.predaj === 'vaha'}<p class="vaha">{t.naVahe(kg(n))}</p>
          {:else}<div class="kusy" aria-hidden="true">{#each { length: n } as _, i (i)}<i></i>{/each}</div>{/if}
        </article>
      {/each}
    </div>
  {:else}
    <button class="pk-tl spat" onclick={() => (porovnane = false)}>{t.znova}</button>
    {#if ine.length === 0}<p>{t.sedi}</p>{/if}
    <div class="pk-mriezka siroka">
      {#each ine as r (r.tovar)}
        {@const nazov = nazovTovaru(o, r.tovar)}
        <article class="pk-karta">
          <div class="pk-hlava"><span><ObrazokTovaru t={o.tovar.get(r.tovar)!} {nazov} /></span><span>{nazov}</span><b class:chyba={r.rozdiel < 0}>{so(kolko(r.tovar, r.rozdiel))}</b></div>
          <dl class="pk-udaje"><dt>{t.evidencia}</dt><dd>{kolko(r.tovar, r.evidencia)}</dd><dt>{t.napocitane}</dt><dd>{kolko(r.tovar, r.napocitane)}</dd><dt>{t.hodnota}</dt><dd>{eur(r.predaj)}</dd></dl>
          <details>
            <summary>{t.karta}</summary>
            <table><tbody>{#each skladovaKarta(z.zasoby, r.tovar) as k, i (i)}<tr><td>{datum(k.cas.slice(0, 10), true)}</td><td>{slovo('pohyby', k.druh)} {k.doklad ?? ''}</td><td>{so(kolko(r.tovar, k.mnozstvo))}</td><td>{kolko(r.tovar, k.zostatok)}</td></tr>{/each}</tbody></table>
          </details>
          <details>
            <summary>{t.sarze}</summary>
            <table><tbody>{#each stavSarzi(z.zasoby, r.tovar, 'evidencia') as x (x.sarza.id)}<tr><td>{x.sarza.datum ? `${slovo('datumy', o.tovar.get(r.tovar)!.datum)} ${datum(x.sarza.datum)}` : slovo('datumy', 'bez')}</td><td></td><td>{kolko(r.tovar, x.mnozstvo)}</td></tr>{/each}</tbody></table>
          </details>
          <details>
            <summary>{t.papiere}</summary>
            {#each prijemky(r.tovar) as p (p.cislo)}<p>{t.prijemka(p.cislo)}: {slovo('rozhodnutia', p.rozhodnutie)}, {t.list} {kolko(r.tovar, p.podlaListu)}, {t.zapisane} {kolko(r.tovar, p.zapisane)}</p>{/each}
            {#each doklady(r.tovar) as d (d.cislo)}<p>{t.doklad(d.cislo)}: {d.riadky.filter((x) => x.druh === 'tovar').map((x) => `${nazovTovaru(o, x.tovar)} ${kolko(x.tovar, x.mnozstvo)}`).join('; ')}</p>{/each}
          </details>
          <div class="priciny" role="group" aria-label={t.pricina}>{#each PRICINY as p (p)}<button class="pk-tl" aria-pressed={priciny[r.tovar] === p} onclick={() => (priciny[r.tovar] = p)}>{slovo('priciny', p)}</button>{/each}</div>
        </article>
      {/each}
    </div>
  {/if}
</Pracovisko>

<style>
  .kusy {
    display: grid;
    grid-template-columns: repeat(10, 1fr);
    gap: 0.25em;
    padding: 0.5em;
    border-radius: 0.4em;
    background: #dfe4de;
  }
  i {
    aspect-ratio: 0.8;
    border-radius: 0.2em;
    background: #c77a12;
    box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.25);
  }
  .vaha {
    padding: 0.4em 0.7em;
    border-radius: 0.4em;
    background: #0e1412;
    color: #8ff0bd;
    font-size: 1.2em;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .siroka {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 30em), 1fr));
  }
  .spat {
    margin-bottom: 0.6em;
  }
  .chyba {
    color: #9c2a20;
  }
  summary {
    min-height: 2.2em;
    font-weight: 620;
    cursor: pointer;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.92em;
    font-variant-numeric: tabular-nums;
  }
  td {
    padding: 0.15em 0.3em;
    border-top: 1px solid #d5dbd4;
  }
  td:nth-child(n + 3) {
    text-align: right;
    white-space: nowrap;
  }
  details p {
    padding: 0.25em 0;
    border-top: 1px solid #d5dbd4;
    font-size: 0.92em;
  }
  .priciny {
    display: grid;
    gap: 0.3em;
  }
  .priciny .pk-tl {
    text-align: left;
  }
</style>
