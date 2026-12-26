<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Posledných šesť mesiacov: vľavo obrys, čo prišlo, vpravo plný stĺpec, čo sa minulo. Rozlišuje ich výplň, nielen farba.
     Čítačka má namiesto obrázka tabuľku tých istých hodnôt. -->
<script lang="ts">
  import type { Mena, MesiacGrafu } from '@poznamkovnik/jadro'
  import { menoMesiaca } from '../../lib/cas'
  import { txt } from '../../lib/vzhlad.svelte'
  import { menoObdobia, sumaSoZnamienkom } from './logika'
  import { btxt } from './texty.svelte'

  let { mesiace, mena }: { mesiace: readonly MesiacGrafu[]; mena: Mena } = $props()

  const najviac = $derived(Math.max(1, ...mesiace.flatMap((m) => [m.prijate, m.minute])))
  const vyska = (suma: number) => `${(Math.max(0, suma) / najviac) * 100}%`
  const suma = (n: number) => sumaSoZnamienkom(n, mena, txt().kod)
  const cele = $derived(new Intl.NumberFormat(txt().kod, { maximumFractionDigits: 0 }))
  const kratko = (m: MesiacGrafu) => menoMesiaca(Number(m.od.slice(5, 7)), txt(), true)
</script>

<div class="obal">
  <div class="graf" aria-hidden="true">
    {#each mesiace as m, i (m.od)}
      <div class="mesiac" class:teraz={i === mesiace.length - 1} title="{menoObdobia(m, txt())}: {btxt().mesiac.prijate} {suma(m.prijate)}, {btxt().mesiac.minute} {suma(m.minute)}">
        <div class="stlpce">
          <span class="prijate" style:height={vyska(m.prijate)}></span>
          <span class="minute" style:height={vyska(m.minute)}></span>
        </div>
        <span class="cislo cisla">{m.minute === 0 ? '' : cele.format(m.minute / 100)}</span>
        <span class="kto">{kratko(m)}</span>
      </div>
    {/each}
  </div>
  <p class="legenda male" aria-hidden="true"><span><i class="prijate"></i>{btxt().mesiac.prijate}</span><span><i class="minute"></i>{btxt().mesiac.minute} ({mena === 'EUR' ? '€' : 'Kč'})</span></p>
</div>
<table class="len-citacka">
  <caption>{btxt().graf.nadpis}</caption>
  <thead><tr><th scope="col">{btxt().graf.mesiac}</th><th scope="col">{btxt().mesiac.prijate}</th><th scope="col">{btxt().mesiac.minute}</th></tr></thead>
  <tbody>{#each mesiace as m (m.od)}<tr><th scope="row">{menoObdobia(m, txt())}</th><td>{suma(m.prijate)}</td><td>{suma(m.minute)}</td></tr>{/each}</tbody>
</table>

<style>
  .obal {
    container-type: inline-size;
    padding: 8px var(--m-4) var(--m-4);
  }
  .graf {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 6px;
  }
  .mesiac {
    display: grid;
    justify-items: center;
    min-width: 0;
    color: var(--text-2);
    font-size: 0.8125rem;
    line-height: 1.4;
    text-align: center;
  }
  .stlpce {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 2px;
    width: 100%;
    height: 120px;
    border-bottom: 1px solid var(--obrys);
  }
  .stlpce > span {
    flex: 0 1 16px;
    border-radius: 4px 4px 0 0;
  }
  .prijate {
    background: var(--papier);
    box-shadow: inset 0 0 0 2px var(--text-3);
  }
  .minute {
    background: var(--pero);
  }
  .cislo {
    min-height: 1.4em;
    white-space: nowrap;
  }
  .teraz {
    color: var(--text);
    font-weight: 640;
  }
  .legenda {
    display: flex;
    flex-wrap: wrap;
    gap: 4px var(--m-4);
    margin-top: 10px;
    color: var(--text-2);
  }
  .legenda span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }
  i {
    width: 14px;
    height: 14px;
    border-radius: 3px;
  }
  /* Pri veľkom písme by sa čísla pod stĺpcami prekrývali; hodnoty sú aj na obrazovke mesiaca. */
  @container (max-width: 17rem) {
    .cislo {
      display: none;
    }
    .kto {
      font-size: min(0.8125rem, 3.4cqw);
    }
  }
  @media (forced-colors: active) {
    .minute {
      background: CanvasText;
    }
  }
</style>
