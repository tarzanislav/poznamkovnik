<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úvod jednej hry: obrázok, voľby, pravidlá v troch vetách a tlačidlo Hrať. Rozohraná hra má prednosť. -->
<script lang="ts">
  import type { Clen } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { obrazokZvierata } from '../../lib/zvierata'
  import Segment from '../../prvky/Segment.svelte'
  import IkonaHry from './IkonaHry.svelte'
  import { obrazok } from './obrazky'
  import type { Hra } from './rozhranie'
  import { htxt } from './texty.svelte'
  import Titulok from './Titulok.svelte'
  import { casom, klucVysledku, type Rozohrana, type ZaznamHry } from './zaznam'

  let {
    hra, zaznam, rodina, nacitava, zlyhalo, hraj, pokracuj,
  }: {
    hra: Hra; zaznam: ZaznamHry; rodina: readonly Clen[]; nacitava: boolean; zlyhalo: boolean
    hraj: (obtaznost: string, volby: Readonly<Record<string, string>>, hraci: readonly string[]) => void
    pokracuj: (r: Rozohrana) => void
  } = $props()

  const t = $derived({ ...htxt().obal, ...htxt().hry[hra.id]!.slova })
  const nazvy = $derived(htxt().hry[hra.id]!)
  const id = $props.id()

  let obtaznost = $state(untrack(() => zaznam.obtaznost ?? hra.predvolena ?? hra.obtaznosti?.[0] ?? ''))
  let volby = $state<Record<string, string>>(untrack(() => Object.fromEntries((hra.volby ?? []).map((v) => [v.id, zaznam.volby?.[v.id] ?? v.moznosti[0]!]))))
  const naposledy = untrack(() => zaznam.hraci ?? [])
  let kolko = $state(untrack(() => (hra.hraci?.includes(naposledy.length) ? naposledy.length : (hra.hraci?.[0] ?? 1))))
  /** Id člena na každom mieste; prázdne = Hráč 1, Hráč 2… */
  let miesta = $state<string[]>([0, 1, 2, 3].map((i) => naposledy[i] ?? ''))

  // Kto ešte nevyberal, tomu sa ponúkne rodina v poradí, on sám prvý.
  $effect(() => {
    if (naposledy.length > 0 || rodina.length === 0) return
    const poradie = [...rodina].sort((a, b) => Number(b.somToJa) - Number(a.somToJa))
    untrack(() => (miesta = miesta.map((m, i) => m || (poradie[i]?.id ?? ''))))
  })

  const najlepsi = $derived(zaznam.najlepsie?.[klucVysledku(hra, obtaznost, volby)])
  const slovom = (n: number) => (hra.vysledok === 'cas' ? casom(n) : hra.vysledok === 'tahy' ? t.tahov(n) : t.bodov(n))
  /** Pri jednom telefóne sedia viacerí, preto mená a nie „ja“. */
  const meno = (c: Clen) => c.meno || txt().spolocne.ja
  const zviera = (i: number) => obrazokZvierata(rodina.find((c) => c.id === miesta[i])?.zviera)

  /** Obťažnosť a voľby, ktoré majú zmysel len proti počítaču, sa pri dvoch hráčoch neponúkajú. */
  const plati = (id: string) => kolko === 1 || !hra.lenSam?.includes(id)

  const spusti = () => hraj(obtaznost, { ...volby }, (hra.hraci ? miesta.slice(0, kolko) : ['']).map((m) => (rodina.some((c) => c.id === m) ? m : '')))
</script>

{#snippet kolkoHracov()}
  {#if hra.hraci && hra.hraci.length > 1}
    <div>
      <p class="popis-pola">{t.hraci}</p>
      <Segment popis={t.hraci} hodnota={String(kolko)} zmena={(v) => (kolko = Number(v))} moznosti={hra.hraci.map((n) => ({ id: String(n), text: n === 1 ? (nazvy.sam ?? t.sam) : String(n) }))} />
    </div>
  {/if}
  {#if kolko > 1}
    <ul class="miesta">
      {#each { length: kolko } as _, i (i)}
        <li>
          <span class="tvar f{[4, 6, 2, 0][i]}">{#if zviera(i)}<img src={zviera(i)} alt="" />{:else}{i + 1}{/if}</span>
          {#if rodina.length > 0}
            <select class="pole" aria-label={t.hrac(i + 1)} bind:value={miesta[i]}>
              <option value="">{t.hrac(i + 1)}</option>
              {#each rodina as c (c.id)}<option value={c.id} disabled={miesta.slice(0, kolko).includes(c.id) && miesta[i] !== c.id}>{meno(c)}</option>{/each}
            </select>
          {:else}<span>{t.hrac(i + 1)}</span>{/if}
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}

<div class="vstup">
  <div class="posuv">
    <div class="harok list">
      <div class="pas"><Titulok {hra} siroky /></div>
      <p class="veta">{nazvy.veta}</p>

      {#if hra.lenSam}{@render kolkoHracov()}{/if}
      {#if hra.obtaznosti && nazvy.obtaznosti && plati('obtaznost')}
        <div>
          <p class="popis-pola">{nazvy.obtaznost ?? t.obtaznost}</p>
          <Segment popis={nazvy.obtaznost ?? t.obtaznost} hodnota={obtaznost} zmena={(v) => (obtaznost = v)} moznosti={hra.obtaznosti.map((o) => ({ id: o, text: nazvy.obtaznosti![o]! }))} />
        </div>
      {/if}

      {#each (hra.volby ?? []).filter((v) => plati(v.id)) as v (v.id)}
        {@const n = nazvy.volby![v.id]!}
        <div>
          <p class="popis-pola">{n['nazov']}</p>
          {#if v.obrazky}
            <fieldset class="obrazkove">
              <legend class="len-citacka">{n['nazov']}</legend>
              {#each v.moznosti as m (m)}
                <label class:vybrane={volby[v.id] === m}>
                  <input type="radio" name="{id}-{v.id}" value={m} checked={volby[v.id] === m} onchange={() => (volby[v.id] = m)} />
                  <img src={obrazok(v.obrazky[m] ?? '')} alt="" draggable="false" />
                  <span>{n[m]}</span>
                </label>
              {/each}
            </fieldset>
          {:else}
            <Segment popis={n['nazov']!} hodnota={volby[v.id]!} zmena={(x) => (volby[v.id] = x)} moznosti={v.moznosti.map((m) => ({ id: m, text: n[m]! }))} />
          {/if}
        </div>
      {/each}

      {#if !hra.lenSam}{@render kolkoHracov()}{/if}

      {#if najlepsi !== undefined}
        <p class="najlepsi cisla"><img src={obrazok('pochvala-super')} alt="" /><span>{t.najlepsi(slovom(najlepsi))}</span></p>
      {/if}

      <div>
        <p class="popis-pola">{t.pravidla}</p>
        <ol>{#each nazvy.pravidla as p, i (p)}<li><span class="poradie" aria-hidden="true">{i + 1}</span><span>{p}</span></li>{/each}</ol>
      </div>
    </div>
  </div>

  <div class="dole harok">
    {#if zlyhalo}<p class="chyba" role="alert">{t.nestiahla}</p>{/if}
    {#if zaznam.rozohrana}
      {@const r = zaznam.rozohrana}
      <button class="tl hlavne" disabled={nacitava} onclick={() => pokracuj(r)}><IkonaHry meno="hrat" />{t.pokracovat}<span class="cisla cas">{casom(r.sekund)}</span></button>
      <button class="tl" disabled={nacitava} onclick={spusti}>{t.novaHra}</button>
    {:else}
      <button class="tl hlavne" disabled={nacitava} onclick={spusti}><IkonaHry meno="hrat" />{t.hrat}</button>
    {/if}
  </div>
</div>

<style>
  .vstup {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    max-width: 620px;
    min-height: 0;
    margin: 8px auto 0;
  }
  .posuv {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    border-radius: 22px;
    overscroll-behavior: contain;
  }
  .list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
    padding: 0 var(--m-4) var(--m-5);
    border-radius: 22px;
    overflow: hidden;
  }
  .pas {
    height: clamp(120px, 25vh, 230px);
    margin: 0 calc(-1 * var(--m-4));
  }
  .veta {
    font-size: min(var(--p-4), 8vw);
    font-weight: 590;
    line-height: 1.35;
    text-align: center;
    text-wrap: balance;
  }
  ol {
    display: grid;
    gap: var(--m-2);
  }
  ol li {
    display: grid;
    grid-template-columns: 1.9rem minmax(0, 1fr);
    gap: var(--m-2);
    align-items: start;
    color: var(--text-2);
  }
  .poradie {
    display: grid;
    place-items: center;
    width: 1.7rem;
    height: 1.7rem;
    border-radius: 50%;
    background: var(--pero-jemne);
    color: var(--pero);
    font-size: var(--p-2);
    font-weight: 700;
  }
  .obrazkove {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 4rem), 1fr));
    gap: 5px;
    margin: 0;
    padding: 0;
    border: 0;
  }
  /* Šesť volieb na telefóne v dvoch plných radoch, nie päť a jedna. */
  @media (max-width: 559px) {
    .obrazkove:has(label:nth-of-type(6)) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  .obrazkove label {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 10px 1px 8px;
    border-radius: 16px;
    background: var(--lesk), var(--papier-2);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text-2);
    font-size: min(var(--p-2), 3.9vw);
    font-weight: 550;
    letter-spacing: -0.015em;
    line-height: 1.15;
    text-align: center;
    cursor: pointer;
  }
  .obrazkove input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .obrazkove img {
    width: 52px;
    aspect-ratio: 1;
    object-fit: contain;
    filter: var(--cf);
  }
  .obrazkove .vybrane {
    box-shadow: inset 0 0 0 2.5px var(--pero), var(--tien-2);
    color: var(--text);
    font-weight: 660;
  }
  .obrazkove label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 1px;
  }
  .miesta {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
    gap: var(--m-2) var(--m-3);
  }
  .miesta li {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .tvar {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--f-plocha);
    box-shadow: inset 0 0 0 2px var(--f-chrbat);
    font-size: min(1em, 22px);
    font-weight: 700;
    line-height: 1;
  }
  .tvar img {
    width: 38px;
    filter: var(--cf);
  }
  .miesta .pole {
    min-width: 0;
  }
  .najlepsi {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-weight: 620;
  }
  .najlepsi img {
    width: 34px;
    filter: var(--cf);
  }
  .dole {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: var(--m-2);
    padding: 10px;
    border-radius: 22px;
  }
  .dole .tl {
    flex: 1 1 9rem;
    min-height: 54px;
    border-radius: 16px;
    font-size: min(var(--p-4), 7vw);
  }
  .cas {
    font-size: 0.85em;
    opacity: 0.9;
  }
  .chyba {
    flex: 1 1 100%;
    padding: 4px 8px;
    color: var(--chyba);
    text-align: center;
  }
  /* Telefón naležato: tlačidlá vedľa a nižší obrázok, inak by voľby nebolo vôbec vidieť. */
  @media (max-height: 500px) and (min-width: 560px) {
    .vstup {
      flex-direction: row;
      max-width: 900px;
    }
    .pas {
      height: 84px;
    }
    .list {
      gap: var(--m-3);
    }
    .dole {
      flex-flow: column nowrap;
      justify-content: center;
      width: clamp(170px, 27%, 240px);
    }
    .dole .tl,
    .chyba {
      flex: none;
    }
  }
</style>
