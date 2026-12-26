<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedálniček na chladničku, jedna strana A4; vidno ho, len keď sa tlačí. -->
<script lang="ts">
  import type { Clen, Datum, JedloVPlane, Recept } from '@poznamkovnik/jadro'
  import { najdiClena } from '../../lib/app.svelte'
  import Prenos from '../../lib/Prenos.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { rtxt } from './texty.svelte'
  import { kratkyDatum, menoDna, nazovJedla, rozsahTyzdna } from './tyzden'

  let { dni, jedla, recept, clenovia }: { dni: readonly Datum[]; jedla: readonly JedloVPlane[]; recept: (id: string | undefined) => Recept | undefined; clenovia: readonly Clen[] } = $props()
</script>

<Prenos>
  <article class="na-tlac" aria-hidden="true">
    <h1>{rtxt().jedalnicek}</h1>
    <p>{rozsahTyzdna(dni[0]!, txt().kod)}</p>
    <table>
      <tbody>
        {#each dni as d (d)}
          <tr>
            <th scope="row"><b>{menoDna(d, txt().kod)}</b><span>{kratkyDatum(d, txt().kod)}</span></th>
            <td>
              {#each jedla.filter((j) => j.datum === d) as j (j.jedlo)}
                {@const vari = najdiClena(clenovia, j.komu)}
                <div><b>{nazovJedla(j, recept(j.recept))}</b> <span>{[rtxt().jedla[j.jedlo], vari && rtxt().plan.vari(vari.meno)].filter(Boolean).join(', ')}</span></div>
              {/each}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </article>
</Prenos>

<style>
  .na-tlac {
    display: none;
  }
  @page jedalnicek {
    size: A4 portrait;
    margin: 15mm;
  }
  @media print {
    :global(#app),
    :global(dialog) {
      display: none !important;
    }
    .na-tlac {
      page: jedalnicek;
      display: block;
      font: 13pt/1.4 var(--pismo);
      color: #000;
    }
    h1 {
      font-size: 24pt;
    }
    p {
      margin: 1mm 0 6mm;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    tr {
      height: 30mm;
      border-top: 0.3mm solid #000;
      break-inside: avoid;
    }
    th {
      width: 42mm;
      padding: 3mm 4mm 3mm 0;
      font-weight: 400;
      text-align: left;
      vertical-align: top;
    }
    th b {
      display: block;
    }
    th b::first-letter {
      text-transform: uppercase;
    }
    td {
      padding: 3mm 0;
      vertical-align: top;
    }
    td div {
      padding-bottom: 1.5mm;
    }
    td b {
      font-size: 15pt;
    }
    td span,
    th span {
      font-size: 11pt;
    }
  }
</style>
