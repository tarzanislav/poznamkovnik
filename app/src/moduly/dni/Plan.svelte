<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jeden plán darčekov: koľko už stojí, kto ešte nič nemá a kto bol v pláne naposledy. -->
<script lang="ts">
  import { type Osoba, type PlanDarcekov, prehladPlanu } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { skus } from '../../lib/app.svelte'
  import { chod, spat } from '../../lib/cesta.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Darcek from './Darcek.svelte'
  import { celeMeno, rozdelDarceky, sumaSlovom, sumySlovom } from './logika'
  import NovyDarcek from './NovyDarcek.svelte'
  import Obrazovka from './Obrazovka.svelte'
  import OknoDarceka from './OknoDarceka.svelte'
  import OknoPlanu from './OknoPlanu.svelte'
  import { dtxt } from './texty.svelte'
  import { ludia as kolekcie } from './ukony'
  import type { SledovaniLudia } from './zdroje.svelte'

  let { plan, ludia }: { plan: PlanDarcekov; ludia: SledovaniLudia } = $props()

  const p = $derived(prehladPlanu(plan, ludia))
  const kod = $derived(txt().kod)
  /** Kto pri otvorení ešte nič nemal, je navrchu; tam aj ostane, aby karta neušla spod ruky, keď mu pribudne nápad. */
  const mali = new Set(untrack(() => p.ludia.filter((x) => x.ma).map((x) => x.osoba.id)))
  const zoradeni = $derived(p.ludia.toSorted((a, b) => Number(mali.has(a.osoba.id)) - Number(mali.has(b.osoba.id)) || celeMeno(a.osoba).localeCompare(celeMeno(b.osoba), kod)))
  const bez = $derived(p.ludia.filter((x) => !x.ma).length)
  const mena = $derived(plan.mena ?? 'EUR')
  const minute = $derived(plan.rozpocet === undefined ? 0 : plan.rozpocet - p.ostava!)
  const kupene = $derived(sumySlovom(p.kupene, kod) || sumaSlovom(0, mena, kod))

  let okno = $state<{ co: 'plan' } | { co: 'darcek'; id: string }>()
  /** Človek, ktorému sa práve píše nápad; jedno pole naraz, aby zoznam ostal krátky. */
  let pise = $state<string>()
  const otvoreny = $derived.by(() => {
    const o = okno
    return o?.co === 'darcek' ? ludia.darceky.find((d) => d.id === o.id) : undefined
  })
  const zavri = () => (okno = undefined)
  const pridaj = (osoby: readonly Osoba[]) => void skus(() => kolekcie().plany.zmenOsoby(plan.id, Object.fromEntries(osoby.map((o) => [o.id, 'bez' as const]))))
</script>

<Obrazovka nadpis={plan.sezona} menu={[{ text: dtxt().clovek.upravit, ikona: 'pero', akcia: () => (okno = { co: 'plan' }) }]}>
  <section class="harok suhrn" aria-label={dtxt().plan.rozpocet}>
    <p class="hlavne">{plan.rozpocet === undefined ? dtxt().plan.kupene(kupene) : dtxt().plan.zRozpoctu(kupene, sumaSlovom(plan.rozpocet, mena, kod))}</p>
    {#if plan.rozpocet !== undefined}
      <progress max={Math.max(plan.rozpocet, 1)} value={Math.min(minute, plan.rozpocet)} class:cez={p.ostava! < 0} aria-hidden="true"></progress>
      <p class:zle={p.ostava! < 0}>{p.ostava! < 0 ? dtxt().plan.prekrocene(sumaSlovom(-p.ostava!, mena, kod)) : dtxt().plan.ostava(sumaSlovom(p.ostava!, mena, kod))}</p>
    {/if}
    {#if p.napady.length > 0}<p class="tlmene">{dtxt().plan.napady(sumySlovom(p.napady, kod))}</p>{/if}
    {#if p.ludia.length > 0}<p class="stav" data-bez={bez}><Ikona meno={bez === 0 ? 'fajka' : 'darcek'} velkost={20} />{bez === 0 ? dtxt().plan.vsetci : dtxt().plan.bez(bez)}</p>{/if}
  </section>

  {#each zoradeni as { osoba: o, darceky, ma } (o.id)}
    <section class="harok" aria-label={celeMeno(o)} data-ma={ma}>
      <div class="clovek">
        <button class="meno" onclick={() => chod('dni', o.id)}><h2>{celeMeno(o)}</h2>{#if darceky.length === 0}<span class="male tlmene">{dtxt().plan.nic}</span>{/if}</button>
        <button class="tl-ikona" aria-label={`${dtxt().darceky.pole}: ${celeMeno(o)}`} aria-expanded={pise === o.id} onclick={() => (pise = pise === o.id ? undefined : o.id)}><Ikona meno={pise === o.id ? 'zavriet' : 'plus'} /></button>
      </div>
      {#if pise === o.id}<div class="novy"><NovyDarcek osoba={o.id} darceky={ludia.darceky.filter((d) => d.osoba === o.id)} plan={plan.id} /></div>{/if}
      <ul>{#each [...rozdelDarceky(darceky).aktivne, ...rozdelDarceky(darceky).darovane] as d (d.id)}<li><Darcek darcek={d} otvor={() => (okno = { co: 'darcek', id: d.id })} /></li>{/each}</ul>
    </section>
  {:else}
    <section class="harok"><p class="prazdny">{dtxt().plan.prazdny}</p></section>
  {/each}

  {#if p.chybaju.length > 0}
    <section class="harok minuly" aria-label={dtxt().plan.minuly}>
      <h2>{dtxt().plan.minuly}</h2>
      <div class="chybaju">
        {#each p.chybaju as o (o.id)}<button class="tl" aria-label={dtxt().plan.pridat(celeMeno(o))} onclick={() => pridaj([o])}><Ikona meno="plus" velkost={20} />{celeMeno(o)}</button>{/each}
        {#if p.chybaju.length > 1}<button class="tl tiche" onclick={() => pridaj(p.chybaju)}>{dtxt().plan.pridatVsetkych}</button>{/if}
      </div>
    </section>
  {/if}
  <button class="tl siroke" onclick={() => (okno = { co: 'plan' })}><Ikona meno="pero" velkost={20} />{dtxt().clovek.upravit}</button>
</Obrazovka>

{#if okno?.co === 'plan'}
  <OknoPlanu {plan} {ludia} {zavri} zmazane={() => spat('dni')} />
{:else if otvoreny}
  {#key otvoreny.id}<OknoDarceka darcek={otvoreny} plany={ludia.plany.filter((x) => x.osoby[otvoreny.osoba])} {zavri} />{/key}
{/if}

<style>
  .suhrn {
    display: grid;
    gap: 6px;
    padding: var(--m-4);
  }
  .hlavne {
    font-size: 1.125rem;
    font-weight: 620;
  }
  progress {
    appearance: none;
    width: 100%;
    height: 10px;
    overflow: hidden;
    border: 0;
    border-radius: 999px;
    background: var(--papier-2);
  }
  progress::-webkit-progress-bar {
    background: var(--papier-2);
  }
  progress::-webkit-progress-value {
    border-radius: 999px;
    background: var(--pero);
  }
  progress::-moz-progress-bar {
    background: var(--pero);
  }
  .cez::-webkit-progress-value {
    background: var(--chyba);
  }
  .cez::-moz-progress-bar {
    background: var(--chyba);
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .stav {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 4px;
    font-weight: 550;
  }
  .clovek {
    display: flex;
    align-items: center;
    padding-right: 6px;
  }
  .meno {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 12px;
    min-width: 0;
    min-height: var(--riadok-2);
    align-content: center;
    padding: var(--rv) 0 var(--rv) var(--m-4);
    border: 0;
    background: none;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .meno h2 {
    font-size: var(--p-3);
  }
  .novy {
    padding: 0 var(--m-3) var(--m-3);
  }
  .prazdny {
    padding: var(--m-4);
    color: var(--text-2);
  }
  .chybaju {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 4px var(--m-4) var(--m-4);
  }
</style>
