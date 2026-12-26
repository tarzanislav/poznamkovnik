<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úprava jednej veci: názov, množstvo, oddelenie, poznámka, kto ju berie. -->
<script lang="ts">
  import type { Clen, Jednotka, PamatPolozky, Polozka, Priestor } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { normalizuj } from '../../lib/text'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { citajMnozstvo, JEDNOTKY, oddeleniePolozky } from './logika'
  import { ODDELENIA, type Oddelenie } from './slovnik'
  import { cisloVJazyku } from './veci'

  let {
    polozka,
    dvojnici,
    priestor,
    zoznam,
    clenovia,
    pamat,
    zavri,
  }: {
    polozka: Polozka
    /** Rovnaké veci, ktoré na zozname zastupuje ten istý riadok. */
    dvojnici: readonly string[]
    priestor: Priestor
    zoznam: string
    clenovia: readonly Clen[]
    pamat: ReadonlyMap<string, PamatPolozky> | undefined
    zavri: () => void
  } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodna = polozka
  /* svelte-ignore state_referenced_locally */
  const zastupene = dvojnici
  let nazov = $state(povodna.nazov)
  let mnozstvo = $state(povodna.mnozstvo ? cisloVJazyku(povodna.mnozstvo, txt().kod) : '')
  let jednotka = $state<Jednotka | ''>(povodna.jednotka ?? '')
  let poznamka = $state(povodna.poznamka ?? '')
  /* svelte-ignore state_referenced_locally */
  const doteraz = oddeleniePolozky(povodna, pamat)
  let oddelenie = $state(doteraz)
  let beriem = $state(najdiJa())

  function najdiJa(): boolean {
    return povodna.beriem !== undefined && povodna.beriem === jadro().ja(priestor.info.hodnota().id)
  }

  function krok(o: number) {
    const teraz = Number(citajMnozstvo(mnozstvo) ?? 0)
    const velkost = jednotka === 'g' || jednotka === 'ml' ? 50 : 1
    const nove = Math.max(0, teraz + o * velkost)
    mnozstvo = nove === 0 ? '' : cisloVJazyku(String(Math.round(nove * 1000) / 1000), txt().kod)
  }

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const meno = nazov.trim()
    if (!meno) return
    zavri()
    const kolko = citajMnozstvo(mnozstvo)
    const z = priestor.zoznamy
    await skus(async () => {
      // Po úprave už nie sú rovnaké a na zozname by sa ukázali znova.
      if (zastupene.length > 0) await z.spojPolozky(zoznam, povodna.id, zastupene)
      await z.upravPolozku(zoznam, povodna.id, {
        nazov: meno,
        mnozstvo: kolko ?? null,
        jednotka: kolko && jednotka ? jednotka : null,
        poznamka: poznamka.trim() || null,
        ...(oddelenie !== doteraz ? { kategoria: oddelenie } : {}),
      })
      // Oddelenie zvolené rukou si zoznam zapamätá aj nabudúce.
      if (oddelenie !== doteraz) await z.zapamataj(normalizuj(meno), { ...pamat?.get(normalizuj(meno)), kategoria: oddelenie })
      if (beriem !== najdiJa()) await z.beriem(zoznam, povodna.id, beriem)
    })
  }

  async function zmaz() {
    zavri()
    const v = await skus(() => Promise.all([povodna.id, ...zastupene].map((id) => priestor.zoznamy.zmazPolozku(zoznam, id))))
    if (v) oznamSoSpat(txt().nakupy.zmazane(povodna.nazov), { vrat: async () => void (await Promise.all(v.map((x) => x.vrat()))) })
  }
</script>

<Okno nadpis={povodna.nazov} {zavri}>
  <form onsubmit={uloz}>
    <label><span class="popis-pola">{txt().spolocne.nazov}</span><input class="pole" bind:value={nazov} maxlength="120" autocomplete="off" /></label>

    <div>
      <span class="popis-pola" id="mn">{txt().nakupy.mnozstvo}</span>
      <div class="kolko">
        <button type="button" class="tl krok" aria-label={txt().nakupy.menej} onclick={() => krok(-1)}>−</button>
        <input class="pole cislo" bind:value={mnozstvo} inputmode="decimal" aria-labelledby="mn" autocomplete="off" />
        <button type="button" class="tl krok" aria-label={txt().nakupy.viac} onclick={() => krok(1)}>+</button>
        <select class="pole" bind:value={jednotka} aria-label={txt().nakupy.jednotka}>
          <option value="">{txt().nakupy.bezJednotky}</option>
          {#each JEDNOTKY as j (j)}<option value={j}>{txt().nakupy.jednotky[j]}</option>{/each}
        </select>
      </div>
    </div>

    <label>
      <span class="popis-pola">{txt().nakupy.kategoria}</span>
      <select class="pole" bind:value={oddelenie}>
        {#each ODDELENIA as o (o)}<option value={o}>{txt().nakupy.kategorie[o as Oddelenie]}</option>{/each}
      </select>
    </label>

    <label><span class="popis-pola">{txt().nakupy.poznamka}</span><input class="pole" bind:value={poznamka} placeholder={txt().nakupy.poznamkaPriklad} maxlength="200" autocomplete="off" /></label>

    {#if clenovia.length > 1}<Prepinac nazov={txt().nakupy.beriem} bind:zapnute={beriem} />{/if}

    <div class="tlacidla">
      <button class="tl hlavne" disabled={!nazov.trim()}>{txt().spolocne.ulozit}</button>
      <button type="button" class="tl tiche" onclick={zmaz}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>
    </div>
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .kolko {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .krok {
    flex: none;
    width: 48px;
    min-height: 48px;
    padding: 0;
    font-size: 1.5rem;
    line-height: 1;
  }
  .cislo {
    flex: 1 1 3.5rem;
    width: 3.5rem;
    min-width: 0;
    text-align: center;
  }
  .kolko select {
    flex: 1 1 6rem;
    width: 6rem;
    min-width: 0;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: space-between;
    margin-top: var(--m-2);
  }
</style>
