<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Lístok na konci úlohy: po činnostiach, nikdy jedným číslom. Najprv čo sa nepodarilo a ako to malo byť. -->
<script lang="ts">
  import { CINNOSTI, type Odpoved, ohodnot, type Predajna, type RiadokListka, type Zadanie } from '@poznamkovnik/predajna'
  import Klaves from './Klaves.svelte'
  import { nazovTovaru, situacia, slovo, vetaKontroly } from './obsah'
  import { eur, kg, percenta, ptxt } from './texty.svelte'

  let { z, odpoved, o, znova, nova, domov }: { z: Zadanie; odpoved: Odpoved; o: Predajna; znova: () => void; nova: () => void; domov: () => void } = $props()

  const t = $derived(ptxt().uloha)
  const h = $derived(ohodnot(z, odpoved, o))
  const zle = $derived(h.listok.filter((r) => !r.dobre))
  const dobre = $derived(h.listok.filter((r) => r.dobre))

  function pri(r: RiadokListka): string {
    const { pri: co } = r
    if (co === undefined) return ''
    if (r.kontrola === 'krok' || r.kontrola === 'zly_krok') return slovo('kroky', co)
    if (r.kontrola === 'poradie_krokov') return situacia(co).nazov
    if (r.kontrola === 'teplota') return slovo('zariadenia', co)
    return o.tovar.has(co) ? nazovTovaru(o, co) : slovo('nebezpecenstva', co)
  }
  /** Ako to malo byť, v jednotkách, v akých sa to na stanici píše. */
  function malo(r: RiadokListka): string {
    const { malo: m, pri: co = '' } = r
    if (m === undefined) return ''
    switch (r.kontrola) {
      case 'vydavok': case 'napocitane': case 'cenovka': return eur(Number(m))
      case 'prijate_mnozstvo': case 'spocitane': case 'objednavka': return o.tovar.get(co)?.predaj === 'vaha' ? kg(Number(m)) : `${m} ks`
      case 'vyradenie': case 'dolozenie': case 'obaly': return `${m} ks`
      case 'rozhodnutie': case 'chladny_retazec': return slovo('rozhodnutia', String(m))
      case 'miesto': case 'oddelenie_potravin': return slovo('skladovanie', String(m))
      case 'pricina': return slovo('priciny', String(m))
      case 'vek': return m === 'predat' ? t.predat : t.nepredat
      case 'teplota': return ptxt().prijem.stupne(Number(m))
      case 'cas': return t.sekund(Number(m))
      case 'priklad': {
        const p = z.stanica === 'ceny' ? z.priklady.find((x) => x.tovar === co) : undefined
        return p?.druh === 'marza' || p?.druh === 'prirazka' ? percenta(Number(m)) : p?.druh === 'zlava' ? `${m} %` : eur(Number(m))
      }
      default: return ''
    }
  }
</script>

{#snippet riadok(r: RiadokListka)}
  <li class:dobre={r.dobre}>
    {#if r.zakaznik}<small>{z.stanica === 'zakaznik' ? situacia(z.situacie[r.zakaznik - 1]?.id ?? '').nazov : t.zakaznik(r.zakaznik)}</small>{/if}
    <span>{vetaKontroly(r.kontrola, r.dobre)}{#if pri(r)}{' '}<b>{pri(r)}</b>{/if}</span>
    {#if malo(r)}<em>{t.malo(malo(r))}</em>{/if}
  </li>
{/snippet}

<div class="vysledok">
  <h2>{t.hotovo}</h2>
  <div class="cinnosti">
    {#each CINNOSTI as c (c)}
      {@const x = h.cinnosti[c]}
      {#if x}<div class:plne={x.spravne === x.spolu}><b>{t.vSmene(x.spravne, x.spolu)}</b><span>{slovo('cinnosti', c)}</span></div>{/if}
    {/each}
  </div>
  {#if zle.length === 0}<p class="super">{t.bezChyby}</p>{:else}<ul>{#each zle as r, i (i)}{@render riadok(r)}{/each}</ul>{/if}
  {#if dobre.length > 0}<details><summary>{t.ukazDobre} ({dobre.length})</summary><ul>{#each dobre as r, i (i)}{@render riadok(r)}{/each}</ul></details>{/if}
  <div class="tlacidla">
    <Klaves stlac={znova}>{t.znova}</Klaves>
    <Klaves farba="zelena" velky stlac={nova}>{t.nova}</Klaves>
    <Klaves stlac={domov}>{ptxt().spat}</Klaves>
  </div>
</div>

<style>
  .vysledok {
    display: grid;
    gap: 0.9em;
    width: min(100%, 46em);
    margin: auto;
    padding: 1em;
  }
  h2 {
    font-size: 1.8em;
  }
  .cinnosti {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9em, 1fr));
    gap: 0.6em;
  }
  .cinnosti div {
    display: grid;
    gap: 0.1em;
    padding: 0.8em;
    border-radius: 0.6em;
    background: #4a3a22;
    text-align: center;
  }
  .cinnosti .plne {
    background: #1f4d3a;
  }
  .cinnosti b {
    font-size: 1.6em;
  }
  ul {
    display: grid;
    gap: 0.4em;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    gap: 0.1em;
    padding: 0.6em 0.9em;
    border-left: 0.35em solid #ff9d8e;
    border-radius: 0.4em;
    background: #2b3531;
  }
  li.dobre {
    border-color: #6fd19c;
  }
  small {
    color: #c9d7cf;
  }
  em {
    color: #ffd58a;
    font-style: normal;
  }
  .super {
    padding: 1em;
    border-radius: 0.6em;
    background: #c9f2da;
    color: #0e3d25;
    font-size: 1.3em;
    text-align: center;
  }
  summary {
    padding: 0.5em 0;
    cursor: pointer;
  }
  .tlacidla {
    display: grid;
    grid-template-columns: 1fr 1.6fr 1fr;
    gap: 0.5em;
  }
</style>
