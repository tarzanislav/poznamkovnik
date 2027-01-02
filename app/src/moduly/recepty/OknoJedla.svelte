<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedlo v jedálničku: napísané, alebo vybraný recept. Deň a chod sú vyplnené, kto varí, je voliteľné. -->
<script lang="ts">
  import type { Datum, JedloDna, JedloVPlane, Priestor, Recept } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { denSuboru } from '../../lib/cas'
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { obsahuje, normalizuj } from '../../lib/text'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Znak from '../../prvky/Znak.svelte'
  import { rtxt } from './texty.svelte'
  import { dniTyzdna, JEDLA, kratkyDatum, menoDna, nazovJedla, pondelok, posun, volneJedlo } from './tyzden'
  import { ulozJedlo } from './ukony'
  import { type ReceptZbierky, zoZbierky } from './zbierka'
  import { pridajZoZbierky } from './zbierka.svelte'
  import type { ZdrojReceptov } from './zdroje.svelte'

  let {
    zdroj,
    priestor: danyPriestor,
    datum: danyDatum,
    bolo,
    vybrany,
    zavri,
  }: {
    zdroj: ZdrojReceptov
    /** Jedálniček; chýba pri „Dať do jedálnička“, vtedy spoločný, ak nejaký je. */
    priestor?: Priestor
    datum?: Datum
    /** Upravované jedlo. */
    bolo?: JedloVPlane
    /** Recept, z ktorého sa okno otvorilo. */
    vybrany?: Recept | ReceptZbierky
    zavri: () => void
  } = $props()

  const NAVRHOV = 6
  const dnes = denSuboru(new Date())
  const priestor = untrack(() => danyPriestor ?? zdroj.rodina ?? zdroj.priestory[0]!)
  const povodny = untrack(() => vybrany ?? zdroj.recept(bolo?.recept))
  let datum = $state(untrack(() => danyDatum ?? dnes))
  let text = $state(untrack(() => (bolo ? nazovJedla(bolo, povodny) : (vybrany?.nazov ?? ''))))
  let recept = $state.raw<Recept | ReceptZbierky | undefined>(povodny)
  let komu = $state(untrack(() => bolo?.komu ?? ''))
  let pole = $state<HTMLInputElement>()
  $effect(() => {
    if (!untrack(() => vybrany || bolo)) pole?.focus()
  })

  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const ludia = $derived(priestor === zdroj.rodina ? (clenovia.hodnota ?? []).filter((c) => c.rola !== 'zariadenie' && c.odobrany === undefined) : [])
  /** Týždeň, z ktorého sa okno otvorilo; pri recepte najbližšie dva týždne. */
  const dni = untrack(() => (danyDatum ? dniTyzdna(pondelok(danyDatum)) : Array.from({ length: 14 }, (_, i) => posun(dnes, i))))
  const tyzden = sleduj(() => priestor.recepty.tyzden(datum))
  /** Miesta, na ktorých už niečo je; to moje sa neráta. */
  const obsadene = $derived((tyzden.hodnota ?? []).filter((j) => j.datum === datum && !(j.datum === bolo?.datum && j.jedlo === bolo.jedlo)).map((j) => j.jedlo))
  const ponuka = $derived<readonly JedloDna[]>(bolo && !JEDLA.includes(bolo.jedlo) ? [...JEDLA, bolo.jedlo] : JEDLA)
  let zvolene = $state<JedloDna | undefined>(untrack(() => bolo?.jedlo))
  const jedlo = $derived(zvolene && !obsadene.includes(zvolene) ? zvolene : volneJedlo(obsadene))

  const navrhy = $derived(
    recept && recept.nazov === text
      ? []
      : zdroj.vsetky
          .filter((r) => obsahuje(r.nazov, text))
          .sort((a, b) => b.upravene - a.upravene)
          .slice(0, NAVRHOV),
  )
  /** Recept, ktorý v spoločnom jedálničku nikto iný neotvorí. */
  const lenJa = $derived(recept !== undefined && !zoZbierky(recept) && priestor === zdroj.rodina && recept.priestor !== priestor.info.hodnota().id)

  function vyber(r: Recept) {
    recept = r
    text = r.nazov
  }
  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const napisane = text.trim()
    if (!napisane || !jedlo) return
    // Kto napíše presný názov receptu, myslel ho.
    const r = recept && recept.nazov === napisane ? recept : zdroj.vsetky.find((x) => normalizuj(x.nazov) === normalizuj(napisane))
    const poznamka = bolo?.recept !== undefined && bolo.poznamka ? { poznamka: bolo.poznamka } : {}
    const [kam, kto, pred, zRecepta] = [{ datum, jedlo }, komu || undefined, bolo, vybrany !== undefined]
    zavri()
    const v = await skus(async () => {
      // Recept zo zbierky sa tým pridá medzi vlastné: jedálniček tak vedie na recept aj u ostatných v rodine.
      const vlastny = zoZbierky(r) ? await pridajZoZbierky(r, priestor) : r
      return ulozJedlo(priestor, kam, vlastny ? { recept: vlastny.id, nazov: vlastny.nazov, ...poznamka } : { poznamka: napisane }, kto, pred)
    })
    // V jedálničku je nové jedlo hneď vidieť; z receptu treba povedať, kam prišlo.
    if (v && zRecepta) oznamSoSpat(rtxt().plan.pridane(`${menoDna(kam.datum, txt().kod)}, ${rtxt().jedla[kam.jedlo].toLocaleLowerCase()}`), v, 'pridane')
  }
  async function odstran() {
    const j = bolo!
    const nazov = nazovJedla(j, povodny)
    zavri()
    const v = await skus(() => priestor.recepty.nastavJedlo(j.datum, j.jedlo, null))
    if (v) oznamSoSpat(rtxt().plan.odstranene(nazov), v)
  }
</script>

<Okno nadpis={rtxt().plan.nadpis} {zavri}>
  <form onsubmit={uloz}>
    <div>
      <label><span class="popis-pola">{rtxt().plan.pole}</span><input class="pole" bind:this={pole} bind:value={text} maxlength="120" autocomplete="off" /></label>
      {#if navrhy.length > 0}
        <ul class="navrhy">
          {#each navrhy as r (r.id)}<li><button type="button" onclick={() => vyber(r)}><Ikona meno="recepty" velkost={20} /><span>{r.nazov}</span></button></li>{/each}
        </ul>
      {/if}
      {#if lenJa}<p class="male">{rtxt().plan.lenJa}</p>{/if}
    </div>
    <label><span class="popis-pola">{rtxt().plan.den}</span>
      <select class="pole" bind:value={datum}>
        {#each dni as d (d)}<option value={d}>{menoDna(d, txt().kod)} {kratkyDatum(d, txt().kod)}{d === dnes ? `, ${rtxt().plan.dnes.toLocaleLowerCase()}` : ''}</option>{/each}
      </select>
    </label>
    <fieldset>
      <legend class="popis-pola">{rtxt().plan.kedy}</legend>
      <div class="volby">
        {#each ponuka as j (j)}
          <label class="volba"><input type="radio" name="jedlo" value={j} checked={jedlo === j} disabled={obsadene.includes(j)} onchange={() => (zvolene = j)} /><span>{rtxt().jedla[j]}</span></label>
        {/each}
      </div>
    </fieldset>
    {#if ludia.length > 1}
      <fieldset>
        <legend class="popis-pola">{rtxt().plan.kto}</legend>
        <div class="volby">
          <label class="volba"><input type="radio" name="komu" checked={komu === ''} onchange={() => (komu = '')} /><span>{rtxt().plan.nikto}</span></label>
          {#each ludia as c (c.id)}
            <label class="volba"><input type="radio" name="komu" checked={komu === c.id} onchange={() => (komu = c.id)} /><Znak meno={c.meno} farba={c.farba} zviera={c.zviera} velkost={24} /><span>{c.meno}</span></label>
          {/each}
        </div>
      </fieldset>
    {/if}
    <button class="tl hlavne" disabled={!text.trim() || !jedlo}>{txt().spolocne.ulozit}</button>
    {#if bolo}<button type="button" class="tl nebezpecne" onclick={odstran}>{rtxt().plan.odstranit}</button>{/if}
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .navrhy {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .navrhy li {
    max-width: 100%;
  }
  .navrhy button {
    display: flex;
    gap: 6px;
    align-items: center;
    max-width: 100%;
    min-height: var(--dotyk);
    padding: 6px 14px 6px 10px;
    border: 0;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font-weight: 550;
    line-height: 1.2;
    text-align: left;
  }
  .navrhy span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  p {
    margin-top: 8px;
    color: var(--text-2);
  }
  .volby {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .volba {
    position: relative;
    display: flex;
    gap: 8px;
    align-items: center;
    max-width: 100%;
    min-height: 46px;
    padding: 4px 14px 4px 12px;
    border: 2px solid transparent;
    border-radius: var(--r-ovladac);
    background: var(--stlacene);
    font-weight: 550;
    cursor: pointer;
  }
  .volba:has(:checked) {
    border-color: var(--pero);
    background: none;
  }
  .volba:has(:disabled) {
    color: var(--text-3);
    text-decoration: line-through;
    cursor: default;
  }
  .volba:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
  .volba input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }
  .volba span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
