<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Školský rok na nástenku, jedna strana A4: dvanásť mesiacov a pod nimi dátumy. Vidno ho, len keď sa tlačí.
     Prázdniny, sviatok a koniec polroka sa odlíšia aj na čiernobielej tlačiarni. -->
<script lang="ts">
  import { denSlovne, mesiacSRokom } from '../../lib/cas'
  import Prenos from '../../lib/Prenos.svelte'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { jePrazdninami, menoOblasti, mesiaceRoka, obdobia, ROK } from './skola'
  import { denSMenom, overeneDna, rozsah, trvanie } from './slovom'
  import { jazykUdajov, utxt, zUdajov } from './texty.svelte'
  import { TERMINY } from './udaje'
  import type { ZdrojOblasti } from './zdroje.svelte'

  let { zdroj }: { zdroj: ZdrojOblasti } = $props()

  const t = $derived(utxt())
  const j = $derived(jazykUdajov())
  const mesiace = $derived(mesiaceRoka(zdroj.krajina, zdroj.oblast?.oblast))
  const vsetky = $derived(obdobia(zdroj.krajina, zdroj.oblast?.oblast).filter((o) => o.druh !== 'zaciatok'))
  const dolezite = $derived(zdroj.krajina === TERMINY.krajina ? TERMINY.terminy.filter((x) => x.dolezite) : [])
</script>

<Prenos>
  <article class="na-tlac" aria-hidden="true">
    <h1>{t.rok.nadpis(ROK.nazov)}{#if zdroj.oblast}<span>{menoOblasti(zdroj.oblast)}</span>{/if}</h1>
    <div class="mesiace">
      {#each mesiace as m (m.prvy)}
        <table>
          <caption>{velkeZaciatocne(mesiacSRokom(m.prvy, txt()))}</caption>
          <thead><tr>{#each ptxt().cas.dniSkratky as d (d)}<th scope="col">{d}</th>{/each}</tr></thead>
          <tbody>
            {#each m.tyzdne as tyzden, i (i)}
              <tr>{#each tyzden as d, k (k)}<td class:prazdniny={d?.prazdniny} class:volno={d?.volno} class:vikend={k > 4} class:vyznacny={d?.vyznacny}>{d?.den ?? ''}</td>{/each}</tr>
            {/each}
          </tbody>
        </table>
      {/each}
    </div>
    <p class="legenda"><span><i class="prazdniny">1</i> {t.rok.vysvetlivky.prazdniny}</span><span><i class="volno">1</i> {t.rok.vysvetlivky.volno}</span><span><i class="vyznacny">1</i> {t.rok.vysvetlivky.vyznacne}</span></p>
    <div class="zoznamy">
      <dl>
        {#each vsetky as o (o.druh)}<div><dt>{jePrazdninami(o) ? t.prazdniny.druhy[o.druh] : t.prazdniny.dni[o.druh as 'polrok']}</dt><dd>{o.od === o.do ? denSMenom(o.od, txt(), ptxt()) : trvanie(o, txt())}</dd></div>{/each}
      </dl>
      {#if dolezite.length > 0}
        <dl>
          {#each dolezite as x (x.id)}<div><dt>{zUdajov(x[j].nazov)}</dt><dd>{x.od === undefined ? t.terminy.dokedy(denSlovne(x.do, txt())) : x.od === x.do ? denSMenom(x.od, txt(), ptxt()) : rozsah(x.od, x.do, txt())}</dd></div>{/each}
        </dl>
      {/if}
    </div>
    <p class="pata">
      {t.platnost.prazdniny(overeneDna(ROK.overene, txt()))}{#if dolezite.length > 0}{' '}{t.platnost.terminy(overeneDna(TERMINY.overene, txt()))}{/if}{#if !zdroj.oblast}{' '}{t.rok.bezOblasti}{/if} {txt().aplikacia}
    </p>
  </article>
</Prenos>

<style>
  .na-tlac {
    display: none;
  }
  @page skolsky-rok {
    size: A4 portrait;
    margin: 11mm 13mm;
  }
  @media print {
    :global(#app),
    :global(dialog) {
      display: none !important;
    }
    .na-tlac {
      page: skolsky-rok;
      display: block;
      font: 9.5pt/1.35 var(--pismo);
      color: #000;
    }
    h1 {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 4mm;
      font-size: 20pt;
    }
    h1 span {
      font-size: 13pt;
      font-weight: 500;
    }
    .mesiace {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 5mm 8mm;
      align-items: start;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      break-inside: avoid;
    }
    caption {
      padding-bottom: 0.6mm;
      font-size: 10.5pt;
      font-weight: 640;
      text-align: left;
    }
    th {
      font-size: 7.5pt;
      font-weight: 500;
      color: #444;
    }
    th,
    td {
      height: 5.5mm;
      padding: 0;
      text-align: center;
      line-height: 1;
    }
    .vikend {
      color: #555;
    }
    td.prazdniny,
    i.prazdniny {
      background: #d5d5d5;
      color: #000;
      font-weight: 640;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    td.volno,
    i.volno {
      color: #000;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 0.6mm;
      text-decoration-thickness: 0.4mm;
    }
    td.vyznacny,
    i.vyznacny {
      box-shadow: inset 0 0 0 0.45mm #000;
      font-weight: 700;
    }
    i {
      display: inline-block;
      width: 6mm;
      font-style: normal;
      line-height: 4.6mm;
      text-align: center;
    }
    .legenda {
      display: flex;
      gap: 7mm;
      margin: 3mm 0;
      padding: 1.5mm 0;
      border: solid #000;
      border-width: 0.2mm 0;
    }
    .zoznamy {
      display: grid;
      grid-template-columns: 1fr 1.4fr;
      gap: 8mm;
      font-size: 9pt;
    }
    dl {
      margin: 0;
    }
    dl div {
      display: flex;
      justify-content: space-between;
      gap: 3mm;
      padding: 0.55mm 0;
    }
    dt {
      font-weight: 600;
    }
    dd {
      margin: 0;
      text-align: right;
      white-space: nowrap;
    }
    .pata {
      margin-top: 3mm;
      font-size: 7.5pt;
      color: #444;
    }
  }
</style>
