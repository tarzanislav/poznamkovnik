<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Doklad na papierovej páske. Má všetky údaje skutočného dokladu, ale hore aj dole je, že je cvičný. -->
<script lang="ts">
  import { type Doklad, type Predajna, vypisDokladu } from '@poznamkovnik/predajna'
  import { mriezkaQr } from '../../rodina/qr'
  import { nazovTovaru } from './obsah'
  import { eur, kg, ptxt, suma } from './texty.svelte'

  let { d, o }: { d: Doklad; o: Predajna } = $props()

  const t = $derived(ptxt().paragon)
  const v = $derived(vypisDokladu(d, o))
  const qr = $derived(mriezkaQr(v.qr))
  const cas = $derived(`${v.cas.slice(8, 10)}. ${v.cas.slice(5, 7)}. ${v.cas.slice(0, 4)} ${v.cas.slice(11)}`)
</script>

<article class="paragon">
  <h3>{v.predajna}</h3>
  <p>{v.adresa}</p>
  <p class="cvicny">{ptxt().cvicny}</p>
  <dl>
    <dt>{t.cislo}</dt><dd>{v.cislo}</dd>
    <dt>{t.pokladnik}</dt><dd>{v.pokladnik}</dd>
    {#if v.povodny}<dt>{t.povodny}</dt><dd>{v.povodny}</dd>{/if}
    <dt>{t.kod}</dt><dd>{v.kodPokladnice}</dd>
  </dl>
  <p>{cas}</p>
  {#if v.druh === 'vratenie'}<p class="cvicny">{t.vratenie}</p>{/if}
  <hr />
  {#each v.riadky as r (r.riadok)}
    <div class="par">
      <span>{r.druh === 'obal' ? ptxt().doklad.obal[r.tovar as 'plast'] : nazovTovaru(o, r.tovar)}</span><span>{suma(r.suma)}</span>
      <small>{r.vaha ? `${kg(r.mnozstvo)} × ${suma(r.cena)} €/kg` : `${r.mnozstvo} × ${suma(r.cena)}`}{r.dph > 0 ? `, ${r.dph} %` : ''}</small>
      {#if r.zlava !== 0}<small>{ptxt().doklad.zlava}</small><small class="vpravo">{suma(-r.zlava)}</small>{/if}
      {#if r.zaloha !== 0}<small>{ptxt().doklad.zaloha}</small><small class="vpravo">{suma(r.zaloha)}</small>{/if}
    </div>
  {/each}
  <hr />
  <div class="par"><span>{ptxt().doklad.spolu}</span><span>{suma(v.spolu)}</span></div>
  {#if v.zaokruhlenie !== 0}<div class="par"><span>{t.zaokruhlenie}</span><span>{suma(v.zaokruhlenie)}</span></div>{/if}
  <div class="par velke"><span>{t.naUhradu}</span><span>{eur(v.naUhradu)}</span></div>
  {#each v.platby as p, i (i)}<div class="par"><span>{t[p.sposob]}</span><span>{suma(p.suma)}</span></div>{/each}
  {#if v.prijate > 0}
    <div class="par"><span>{t.prijate}</span><span>{suma(v.prijate)}</span></div>
    <div class="par"><span>{t.vydavok}</span><span>{suma(v.vydavok)}</span></div>
  {/if}
  <hr />
  <table>
    <thead><tr><th>{t.sadzba}</th><th>{t.zaklad}</th><th>{t.dan}</th><th>{ptxt().doklad.spolu}</th></tr></thead>
    <tbody>{#each v.dph as x (x.sadzba)}<tr><td>{x.sadzba} %</td><td>{suma(x.zaklad)}</td><td>{suma(x.dan)}</td><td>{suma(x.spolu)}</td></tr>{/each}</tbody>
  </table>
  {#if qr}
    <svg viewBox="0 0 {qr.length} {qr.length}" shape-rendering="crispEdges" aria-hidden="true">
      <path d={qr.flatMap((r, y) => r.flatMap((c, x) => (c ? [`M${x} ${y}h1v1h-1z`] : []))).join('')} />
    </svg>
  {/if}
  <p>{t.dovidenia}</p>
  <p class="cvicny">{ptxt().cvicny}</p>
</article>

<style>
  .paragon {
    display: grid;
    gap: 0.25em;
    width: min(100%, 22em);
    margin: 0 auto;
    padding: 1.2em 1em 1.6em;
    background: #fdfdfa;
    color: #1b1f1d;
    font-size: 0.92em;
    line-height: 1.3;
    text-align: center;
    box-shadow: 0 0.3em 1em rgb(0 0 0 / 0.45);
    /* zúbky, ako keď sa papier odtrhne */
    clip-path: polygon(0 0, 100% 0, 100% calc(100% - 0.45em), 95% 100%, 90% calc(100% - 0.45em), 85% 100%, 80% calc(100% - 0.45em), 75% 100%, 70% calc(100% - 0.45em), 65% 100%, 60% calc(100% - 0.45em), 55% 100%, 50% calc(100% - 0.45em), 45% 100%, 40% calc(100% - 0.45em), 35% 100%, 30% calc(100% - 0.45em), 25% 100%, 20% calc(100% - 0.45em), 15% 100%, 10% calc(100% - 0.45em), 5% 100%, 0 calc(100% - 0.45em));
  }
  h3 {
    font-size: 1.35em;
  }
  .cvicny {
    font-weight: 750;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  dl {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: space-between;
    margin: 0;
    text-align: left;
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  hr {
    width: 100%;
    margin: 0.3em 0;
    border: 0;
    border-top: 1px dashed #6a746e;
  }
  .par {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0 0.8em;
    font-variant-numeric: tabular-nums;
    text-align: left;
  }
  .par > small:not(.vpravo) {
    grid-column: 1;
    color: #47514b;
  }
  .velke {
    font-size: 1.3em;
    font-weight: 720;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.92em;
    font-variant-numeric: tabular-nums;
  }
  th,
  td {
    padding: 0.05em 0;
    font-weight: 500;
    text-align: right;
  }
  th:first-child,
  td:first-child {
    text-align: left;
  }
  svg {
    width: 8.5em;
    margin: 0.5em auto;
    fill: #111;
  }
</style>
