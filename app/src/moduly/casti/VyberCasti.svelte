<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Výber ktorejkoľvek obrazovky: aplikácia, Oddych a rady. Hľadá sa vo všetkých naraz. Kto čo s vybranou urobí, povie rodič. -->
<script lang="ts">
  import { normalizuj } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { natxt } from '../nastenka/texty.svelte'
  import { type CastAplikacie, katalog, pripravRady, type Zalozka, ZALOZKY } from './katalog'
  import ObrazokCasti from './ObrazokCasti.svelte'
  import { MODULY } from '../register'

  let { jeVybrana, vyber, prepina = false, spolocna = false }: {
    jeVybrana: (kam: string) => boolean
    vyber: (cast: CastAplikacie) => void
    /** Druhé ťuknutie výber zruší (plocha); inak je vybraná len označená. */
    prepina?: boolean
    /** Na spoločnú nástenku nejdú časti, ktoré má každý len pre seba. */
    spolocna?: boolean
  } = $props()

  const t = $derived(natxt().casti)
  const lista = sledujListu()
  let zalozka = $state<Zalozka>('aplikacia')
  let hladane = $state('')
  let rady = $state<'nie' | 'ide' | 'su' | 'nejde'>('nie')
  async function nacitajRady() {
    if (rady === 'ide' || rady === 'su') return
    rady = 'ide'
    rady = await pripravRady().then(() => 'su' as const, () => 'nejde' as const)
  }
  $effect(() => {
    if (zalozka === 'rady' || hladane.trim() !== '') void nacitajRady()
  })

  const smie = (modul: string) => lista.zapnuty(modul) && !(spolocna && MODULY.find((m) => m.id === modul)?.lenSukromne)
  const vsetky = $derived((void rady, katalog().filter((c) => smie(c.modul))))
  const zalozky = $derived(ZALOZKY.filter((z) => z === 'aplikacia' || lista.zapnuty('hry')))
  const hlada = $derived(normalizuj(hladane.trim()))
  const ukazane = $derived(vsetky.filter((c) => (hlada ? normalizuj(`${c.nazov} ${c.skupina}`).includes(hlada) : c.zalozka === zalozka)))
  const skupiny = $derived([...new Set(ukazane.map((c) => c.skupina))].map((nazov) => ({ nazov, casti: ukazane.filter((c) => c.skupina === nazov) })))
</script>

<div class="hore">
  <input class="pole" type="search" bind:value={hladane} placeholder={t.hladat} aria-label={t.hladat} autocomplete="off" />
  {#if !hlada}<Segment popis={t.nadpis} hodnota={zalozka} zmena={(z) => (zalozka = z)} moznosti={zalozky.map((id) => ({ id, text: t.zalozky[id] }))} />{/if}
</div>
{#each skupiny as s (s.nazov)}
  <h3>{s.nazov}</h3>
  <ul>
    {#each s.casti as c (c.kam)}
      {@const je = jeVybrana(c.kam)}
      <li>
        <button type="button" class:je aria-pressed={prepina ? je : undefined} disabled={je && !prepina} onclick={() => vyber(c)}>
          <ObrazokCasti kam={c.kam} lenivo />
          <span>{c.nazov}{#if je && !prepina}<small>{natxt().uzJe}</small>{/if}</span>
          {#if je}<Ikona meno="fajka" velkost={20} />{/if}
        </button>
      </li>
    {/each}
  </ul>
{:else}
  {#if rady !== 'ide' && !(zalozka === 'rady' && rady === 'nejde')}<p class="tlmene">{natxt().niesuVeci}</p>{/if}
{/each}
{#if rady === 'nejde' && (zalozka === 'rady' || hlada)}<p class="tlmene">{t.radyNejdu} <button type="button" class="tl" onclick={() => void nacitajRady()}>{txt().start.skusitZnova}</button></p>{/if}

<style>
  .hore {
    display: grid;
    gap: var(--m-3);
  }
  h3 {
    margin: var(--m-4) 0 var(--m-2);
    font-size: var(--p-2);
    font-weight: 680;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 14.5rem), 1fr));
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  button:not(.tl) {
    --o: 46px;
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 58px;
    padding: 5px 10px 5px 6px;
    border: 1px solid var(--linka);
    border-radius: 12px;
    background: var(--papier);
    color: inherit;
    text-align: left;
  }
  button:not(.tl):hover:enabled {
    background: var(--papier-2);
  }
  button.je {
    border-color: var(--pero);
  }
  button:disabled {
    color: var(--text-2);
  }
  span {
    flex: 1;
    min-width: 0;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    color: var(--text-2);
  }
</style>
