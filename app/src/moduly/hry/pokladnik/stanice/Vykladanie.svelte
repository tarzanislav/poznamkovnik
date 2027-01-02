<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vykladanie: v regáli sú kusy spredu dozadu, na vozíku tie zo skladu. Čo robí ťuknutie na kus z vozíka, určuje zvolený spôsob. -->
<script lang="ts">
  import { type Odpoved, type Predajna, type Sarza, type ZadanieVykladania } from '@poznamkovnik/predajna'
  import ObrazokTovaru from '../ObrazokTovaru.svelte'
  import { nazovTovaru, slovo } from '../obsah'
  import { datum, eur, ptxt } from '../texty.svelte'
  import Pracovisko from './Pracovisko.svelte'

  let { z, o, odovzdaj }: { z: ZadanieVykladania; o: Predajna; odovzdaj: (a: Odpoved) => void } = $props()

  const t = $derived(ptxt().vykladanie)
  interface Praca { kusy: string[]; vozik: string[]; kos: string[]; vymenil: boolean | undefined }
  // svelte-ignore state_referenced_locally
  const prace = $state<Praca[]>(z.regaly.map((r) => ({ kusy: [...r.regal.kusy], vozik: [...r.dolozit], kos: [], vymenil: undefined })))
  let kolky = $state(0)
  let ako = $state<'dozadu' | 'dopredu' | 'kos'>('dozadu')
  const SPOSOBY = ['dozadu', 'dopredu', 'kos'] as const
  const r = $derived(z.regaly[kolky]!)
  const p = $derived(prace[kolky]!)
  const tovar = $derived(o.tovar.get(r.regal.tovar)!)
  const nazov = $derived(nazovTovaru(o, r.regal.tovar))
  const den = (id: string): string => {
    const s: Sarza | undefined = r.sarze[id]
    return s?.datum ? datum(s.datum, true) : '–'
  }

  function zVozika(i: number): void {
    const [id] = p.vozik.splice(i, 1)
    if (id === undefined) return
    if (ako === 'kos') p.kos.push(id)
    else if (ako === 'dozadu') p.kusy.push(id)
    else p.kusy.unshift(id)
  }
  const presun = (z1: string[], i: number, kam: string[]): void => void kam.push(...z1.splice(i, 1))
  const jednotkova = (x: { cena: number; za: string }): string => `${eur(x.cena)}/${x.za}`
  const obsah = $derived(tovar.obsah ? `${tovar.obsah.mnozstvo} ${tovar.obsah.jednotka}` : '')
  const hotove = (x: Praca): boolean => x.vozik.length === 0 && x.vymenil !== undefined
</script>

<Pracovisko
  nadpis={t.nadpis} veta={t.veta} vpravo={t.dnes(datum(z.cas.slice(0, 10)))} pata={t.odovzdat} hotovo={prace.every(hotove)}
  odovzdaj={() => odovzdaj({ stanica: 'vykladanie', regaly: prace.map((x) => ({ kusy: [...x.kusy], vyradene: [...x.kos], vymenilCenovku: x.vymenil === true })) })}
>
  <div class="karty" role="group">
    {#each z.regaly as x, i (x.regal.tovar)}<button aria-pressed={i === kolky} onclick={() => (kolky = i)}>{hotove(prace[i]!) ? '✓ ' : ''}{nazovTovaru(o, x.regal.tovar)}</button>{/each}
  </div>
  {#key kolky}
    <div class="regal">
      <span class="smer">{t.vpredu}</span>
      <div class="rad" role="group" aria-label={t.regal}>
        {#each p.kusy as id, i (`${i}-${id}`)}
          <button class="kus" onclick={() => presun(p.kusy, i, p.vozik)}><span class="obr"><ObrazokTovaru t={tovar} {nazov} /></span><small>{den(id)}</small></button>
        {/each}
      </div>
      <span class="smer">{t.vzadu}</span>
    </div>
    <p class="tichy">{t.miesto(p.kusy.length, r.regal.kapacita)} · {slovo('datumy', tovar.datum)}</p>

    <div class="vozik">
      <div class="sposoby" role="group" aria-label={t.ako}>{#each SPOSOBY as x (x)}<button class="pk-tl" class:zle={x === 'kos'} aria-pressed={ako === x} onclick={() => (ako = x)}>{t.sposoby[x]}</button>{/each}</div>
      <div class="rad" role="group" aria-label={t.vozik}>
        {#each p.vozik as id, i (`${i}-${id}`)}
          <button class="kus" onclick={() => zVozika(i)}><span class="obr"><ObrazokTovaru t={tovar} {nazov} /></span><small>{den(id)}</small></button>
        {:else}<span class="tichy">{t.prazdnyVozik}</span>{/each}
      </div>
      {#if p.kos.length > 0}
        <div class="rad kos" role="group" aria-label={t.kos}>
          <span class="tichy">{t.kos}</span>
          {#each p.kos as id, i (`${i}-${id}`)}<button class="kus" onclick={() => presun(p.kos, i, p.vozik)}><small>{den(id)}</small></button>{/each}
        </div>
      {/if}
    </div>

    <div class="cenovky">
      <div class="cenovka">
        <b>{nazov}</b><span class="cena">{eur(r.cenovka.cena)}</span><small>{obsah} · {jednotkova(r.cenovka.jednotkova)}</small>
      </div>
      <div class="pk-karta">
        <p>{t.vSysteme} <b>{eur(tovar.cena)}</b>{obsah ? `, ${obsah}` : ''}</p>
        <div class="pk-volby">
          <button class="pk-tl" aria-pressed={p.vymenil === false} onclick={() => (p.vymenil = false)}>{t.cenovkaDobra}</button>
          <button class="pk-tl pozor" aria-pressed={p.vymenil === true} onclick={() => (p.vymenil = true)}>{t.cenovkaZla}</button>
        </div>
      </div>
    </div>
  {/key}
</Pracovisko>

<style>
  .karty {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4em;
    margin-bottom: 0.6em;
  }
  .karty button {
    min-height: 2.6em;
    padding: 0 1em;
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
  .regal {
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0.6em;
    border-bottom: 0.6em solid #8d9a93;
    border-radius: 0.5em 0.5em 0 0;
    background: #dfe4de;
    color: #17201c;
  }
  .smer {
    font-weight: 700;
    writing-mode: vertical-rl;
  }
  .rad {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35em;
    min-height: 5.6em;
  }
  .kus {
    display: grid;
    justify-items: center;
    gap: 0.15em;
    width: 4.9em;
    padding: 0.35em 0.2em;
    border: 1px solid #a9b5ae;
    border-radius: 0.4em;
    background: #fff;
    color: #17201c;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .kus small {
    font-weight: 680;
    font-variant-numeric: tabular-nums;
  }
  .obr {
    height: 2.7em;
  }
  .tichy {
    color: #c9d7cf;
  }
  .vozik {
    display: grid;
    gap: 0.5em;
    margin-top: 0.6em;
    padding: 0.7em;
    border-radius: 0.7em;
    background: #3a2f22;
  }
  .sposoby {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4em;
  }
  .kos {
    min-height: 0;
  }
  .cenovky {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 18em), 1fr));
    gap: 0.7em;
    margin-top: 0.7em;
  }
  .cenovka {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    padding: 0.7em 1em;
    border: 0.3em solid #c77a12;
    border-radius: 0.3em;
    background: #fff8e6;
    color: #17201c;
  }
  .cena {
    font-size: 2.1em;
    font-weight: 780;
  }
  button:focus-visible {
    outline: 3px solid #ffd58a;
  }
</style>
