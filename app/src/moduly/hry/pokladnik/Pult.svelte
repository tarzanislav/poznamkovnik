<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pult nad pokladnicou: zákazník a čo povedal, veci na páse, vec v ruke alebo na váhe a taška. Ťuknutie na vec ju pošle
     cez čítačku; čo sa s ňou stane ďalej, rozhodne pokladník na pokladnici. -->
<script lang="ts">
  import { flip } from 'svelte/animate'
  import { fade } from 'svelte/transition'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Klaves from './Klaves.svelte'
  import ObrazokTovaru from './ObrazokTovaru.svelte'
  import { obrazokPredajne } from './obrazky'
  import { nazovTovaru, vetaRec } from './obsah'
  import { malyPohyb } from '../pohyb'
  import type { Pult, Vec } from './pult.svelte'
  import type { Stanica } from './stanica.svelte'
  import { kg, ptxt } from './texty.svelte'

  let { s, pult, poradie, vsetkych }: { s: Stanica; pult: Pult; poradie: number; vsetkych: number } = $props()

  const t = $derived(ptxt().pult)
  const naPase = $derived(pult.veci.filter((v) => v.kde === 'pas'))
  const vybavene = $derived(pult.veci.filter((v) => v.kde === 'taska' || v.kde === 'bokom'))
  const vec = $derived(pult.vRuke)
  const podoba = $derived(obrazokPredajne(pult.z.obraz))
  const trva = malyPohyb() ? 0 : 220
  const ks = (v: Vec): string => (s.o.tovar.get(v.tovar)?.predaj === 'vaha' ? '' : v.ostava > 1 ? `${v.ostava}×` : '')
  const obaly = $derived(pult.z.obaly.flatMap((b) => Array.from({ length: b.ks }, (_, i) => ({ druh: b.druh, stlaceny: i < b.stlacene }))))
</script>

<section aria-label={t.pult} class:plati={s.p.stav !== 'nakup' && s.p.stav !== 'vek'}>
  <div class="zakaznik" class:prec={pult.odisiel}>
    <span class="podoba">{#if podoba}<img src={podoba} alt="" draggable="false" />{:else}<Ikona meno="clovek" velkost={44} />{/if}</span>
    <small>{t.zakaznik(poradie, vsetkych)}</small>
  </div>
  <div class="stred">
    <p class="bublina" class:ticho={!pult.odisiel && !pult.povie} role="status">{pult.odisiel ? t.odisiel : pult.povie ? vetaRec(pult.povie) : ''}{#if pult.povie === 'toto_nechcem' && pult.rozmyslel}{' '}<b>({nazovTovaru(s.o, pult.rozmyslel.tovar)})</b>{/if}</p>
    <div class="pas" role="group" aria-label={t.pas}>
      {#each naPase as v (v.cislo)}
        {@const tovar = s.o.tovar.get(v.tovar)!}
        {@const nazov = nazovTovaru(s.o, v.tovar)}
        <button class="vec" animate:flip={{ duration: trva }} out:fade={{ duration: trva / 2 }} onmousedown={(e) => e.preventDefault()} onclick={() => pult.vezmi(v)} disabled={pult.odisiel}>
          <span class="obr"><ObrazokTovaru t={tovar} {nazov} /></span>
          <span>{nazov}</span>
          {#if ks(v)}<b>{ks(v)}</b>{/if}
        </button>
      {/each}
      {#if obaly.length > 0}
        <div class="obaly" role="img" aria-label={t.obaly(obaly.length, obaly.filter((b) => b.stlaceny).length)}>
          {#each obaly as b, i (i)}<span class="obal {b.druh}" class:stlaceny={b.stlaceny}></span>{/each}
        </div>
      {/if}
      {#if pult.prazdny}<span class="hotovo">{t.prazdny}</span>{/if}
    </div>
  </div>
  <div class="ruka" class:plna={vec !== undefined}>
    {#if vec}
      {@const tovar = s.o.tovar.get(vec.tovar)!}
      {@const nazov = nazovTovaru(s.o, vec.tovar)}
      <span class="obr"><ObrazokTovaru t={tovar} {nazov} /></span>
      <span class="popis">
        <b>{ks(vec)} {nazov}</b>
        {#if vec.kde === 'vaha'}<small>{t.naVahe(kg(vec.mnozstvo))}</small>
        {:else if vec.ako === 'vyber'}<small>{t.bezKodu}</small>
        {:else if vec.kod}<small class="kod">{vec.kod.replace(/^(\d)(\d{6})(\d{6})$/, '$1 $2 $3')}</small>{/if}
      </span>
      <span class="bokom"><Klaves stlac={() => pult.odloz(vec)}>{t.bokom}</Klaves></span>
    {:else}
      {#if naPase.length > 0}<small>{t.ruka}</small>{/if}
    {/if}
  </div>
  <div class="taska">
    <Ikona meno="nakupy" velkost={26} />
    <b>{vybavene.filter((v) => v.kde === 'taska').length}</b>
    {#if vybavene.some((v) => v.kde === 'bokom')}<small>{t.odlozene(vybavene.filter((v) => v.kde === 'bokom').length)}</small>{/if}
  </div>
</section>

<style>
  section {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) minmax(20em, 25%) auto;
    gap: 0.6em;
    padding: 0.5em;
    border-radius: 0.6em;
    background: #26312c;
  }
  .zakaznik {
    display: grid;
    align-content: center;
    justify-items: center;
    width: 6.5em;
    text-align: center;
    transition: opacity var(--pohyb);
  }
  .prec {
    opacity: 0.25;
  }
  .podoba {
    display: grid;
    place-items: center;
    width: 5.2em;
    height: 6.2em;
    color: #c9d7cf;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  small {
    color: #c9d7cf;
  }
  .stred {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.4em;
    min-width: 0;
  }
  .bublina {
    position: relative;
    justify-self: start;
    min-height: 2.3em;
    max-width: 100%;
    padding: 0.4em 0.9em;
    border-radius: 0.9em 0.9em 0.9em 0.2em;
    background: #fbfbf8;
    color: #17201c;
    font-weight: 600;
  }
  .ticho {
    visibility: hidden;
  }
  .pas {
    display: flex;
    align-items: stretch;
    gap: 0.45em;
    min-height: 6.4em;
    padding: 0.4em;
    overflow-x: auto;
    border-radius: 0.5em;
    /* gumový pás */
    background: repeating-linear-gradient(90deg, #10161300 0 2.4em, #2f3a35 2.4em 2.5em), #141b18;
  }
  .vec {
    position: relative;
    display: grid;
    flex: 0 0 auto;
    grid-template-rows: minmax(0, 1fr) auto;
    justify-items: center;
    width: 6.4em;
    padding: 0.3em;
    border: 0;
    border-radius: 0.5em;
    background: #fbfbf8;
    color: #17201c;
    font: 600 0.86em/1.15 var(--pismo);
    text-align: center;
    cursor: pointer;
    touch-action: manipulation;
  }
  .vec:disabled {
    opacity: 0.4;
  }
  .vec:focus-visible {
    outline: 3px solid #ffd58a;
  }
  .vec b {
    position: absolute;
    top: 0.2em;
    right: 0.35em;
    padding: 0 0.35em;
    border-radius: 0.5em;
    background: #1f4d3a;
    color: #fff;
  }
  .obr {
    display: grid;
    place-items: center;
    height: 3.4em;
  }
  .hotovo {
    margin: auto;
    color: #c9d7cf;
  }
  .obaly {
    display: flex;
    align-items: flex-end;
    gap: 0.2em;
    padding: 0.3em 0.6em;
    border: 2px solid #8a6a3c;
    border-radius: 0.4em;
    background: #4a3a22;
  }
  .obal {
    width: 1.1em;
    height: 3.6em;
    border-radius: 0.45em 0.45em 0.2em 0.2em;
    background: linear-gradient(90deg, #9fd0ee, #d9effb 40%, #8cc0e2);
  }
  .plech {
    height: 2.2em;
    border-radius: 0.2em;
    background: linear-gradient(90deg, #a9b1ad, #e6eae8 40%, #98a19c);
  }
  .sklo {
    background: linear-gradient(90deg, #6b4a22, #a87a3e 40%, #5d3f1b);
  }
  .stlaceny {
    height: 1.5em;
    transform: rotate(-14deg) skewX(18deg);
    filter: brightness(0.8);
  }
  .ruka {
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0.5em 0.6em;
    border: 2px dashed #5c6e65;
    border-radius: 0.5em;
  }
  .ruka.plna {
    border: 2px solid #ffc987;
    background: #1b2420;
  }
  .popis {
    display: grid;
    flex: 1;
    min-width: 0;
  }
  .kod {
    color: #fff;
    font-size: 1.05em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .bokom {
    display: grid;
    width: 5em;
  }
  .taska {
    display: grid;
    align-content: center;
    justify-items: center;
    min-width: 4.2em;
  }
  .taska b {
    font-size: 1.5em;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 759px) {
    section {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.4em;
    }
    .zakaznik {
      display: none;
    }
    .pas {
      min-height: 5.6em;
    }
    .ruka {
      grid-row: 2;
      grid-column: 1 / -1;
      min-height: 3.6em;
    }
    .ruka:not(.plna),
    .plati .pas,
    .plati .taska,
    .ticho {
      display: none;
    }
    .plati:has(.ticho) {
      display: none;
    }
  }
</style>
