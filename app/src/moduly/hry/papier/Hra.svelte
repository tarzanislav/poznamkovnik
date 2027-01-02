<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Skladanie z papiera: výber modelu a skladanie krok po kroku. Postup sa dá uložiť a skladať podľa neho naozaj. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { otvorVrstvu, spat } from '../../../lib/cesta.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import { htxt } from '../texty.svelte'
  import Ram from '../tvorive/Ram.svelte'
  import { nacitaj, ukladac } from '../tvorive/ulozenie'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import { kresliUkazku, type Vzhlad, VZORY } from './kresli'
  import { MODELY, type Model, najdiModel } from './modely'
  import Skladanie from './Skladanie.svelte'

  const t = $derived(htxt().papier)
  let model = $state.raw<Model>()
  let poskladane = $state.raw<readonly string[]>([])
  let vzhlad = $state.raw<Vzhlad>({ farba: 1, vzor: 'hladky' })
  const uklad = ukladac('papier')
  const uloz = () => uklad.zmena(() => ({ v: 1, poskladane, vzor: vzhlad.vzor }))
  void nacitaj('papier').then((x) => {
    const o = (x ?? {}) as { poskladane?: unknown; vzor?: unknown }
    poskladane = Array.isArray(o.poskladane) ? o.poskladane.filter((i): i is string => typeof i === 'string' && !!najdiModel(i)) : []
    const vzor = VZORY.find((v) => v === o.vzor)
    if (vzor) vzhlad = { ...vzhlad, vzor }
  })
  $effect(() => () => uklad.hned())

  // Tlačidlo späť v telefóne ide na výber modelu, nie preč z aktivity.
  const jeOtvoreny = $derived(model !== undefined)
  $effect(() => (jeOtvoreny ? untrack(() => otvorVrstvu(() => (model = undefined))) : undefined))

  function otvor(m: Model) {
    pripravZvuky()
    zahraj('vyber')
    vzhlad = { ...vzhlad, farba: m.farba }
    model = m
  }
  const ukazka = (m: Model) => (c: HTMLCanvasElement) => {
    const s = Math.round(150 * Math.min(2, devicePixelRatio || 1))
    c.width = s
    c.height = s
    kresliUkazku(c, m)
  }
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && uklad.hned()} />

<Ram id="papier" nazov={model ? t.mena[model.id as keyof typeof t.mena] : htxt().hry['papier']!.nazov} spat={() => (model ? (model = undefined) : spat('hry'))}>
  {#if model}
    {#key model.id}
      <Skladanie {model} {vzhlad} zmen={(v) => ((vzhlad = { ...vzhlad, ...v }), uloz())} hotovo={() => model && !poskladane.includes(model.id) && ((poskladane = [...poskladane, model.id]), uloz())} dalsi={() => ((model = undefined), zahraj('vyber'))} />
    {/key}
  {:else}
    <ul>
      {#each MODELY as m (m.id)}
        <li>
          <button type="button" class="harok" onclick={() => otvor(m)}>
            <canvas {@attach ukazka(m)} aria-hidden="true"></canvas>
            <b>{t.mena[m.id as keyof typeof t.mena]}</b>
            <span>{t.krokov(m.kroky.length)}</span>
            {#if poskladane.includes(m.id)}<span class="fajka" role="img" aria-label={t.hotovo}><Ikona meno="fajka" velkost={18} /></span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</Ram>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.4rem), 1fr));
    gap: 12px;
    max-width: 980px;
    margin: 0 auto;
    padding: 2px 2px 12px;
    list-style: none;
  }
  button {
    position: relative;
    display: grid;
    gap: 2px;
    justify-items: center;
    width: 100%;
    padding: 12px 10px 14px;
    border: 0;
    border-radius: 22px;
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text);
    transition: transform var(--rychlo) var(--krivka);
  }
  button:active {
    transform: scale(0.98);
  }
  canvas {
    display: block;
    width: min(100%, 150px);
    aspect-ratio: 1;
  }
  b {
    font-size: 1.0625rem;
  }
  span {
    color: var(--text-2);
    font-size: 0.875rem;
  }
  .fajka {
    position: absolute;
    top: 10px;
    right: 10px;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--pero);
    color: var(--na-pere);
  }
</style>
