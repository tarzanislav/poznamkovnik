<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Úprava darčeka: cena, ako je na tom a do ktorého plánu patrí. -->
<script lang="ts">
  import { type Darcek, type Mena, type PlanDarcekov, type StavDarceka, STAVY_DARCEKA, type Zmena } from '@poznamkovnik/jadro'
  import { skus } from '../../lib/app.svelte'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { sumaDoPola } from './logika'
  import { rokZPola } from './PoleDna.svelte'
  import PoleSumy from './PoleSumy.svelte'
  import { sumaZTextu } from './rozpoznaj'
  import { dtxt } from './texty.svelte'
  import { ludia, mojaMena, zmaz } from './ukony'

  let { darcek, plany, zavri }: { darcek: Darcek; /** Plány, v ktorých ten človek je. */ plany: readonly PlanDarcekov[]; zavri: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodny = darcek
  let nazov = $state(povodny.nazov)
  let cena = $state(sumaDoPola(povodny.cena, txt().kod))
  let mena = $state<Mena>(povodny.mena ?? mojaMena())
  let stav = $state<StavDarceka>(povodny.stav)
  let rok = $state(povodny.rok === undefined ? '' : String(povodny.rok))
  let plan = $state(povodny.plan ?? '')
  let poznamka = $state(povodny.poznamka ?? '')
  let hlaska = $state('')
  let poleNazvu: HTMLInputElement

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    if (!nazov.trim()) return void poleNazvu.focus()
    const suma = cena.trim() ? sumaZTextu(cena) : undefined
    if (cena.trim() && suma === undefined) return void (hlaska = dtxt().darceky.zlaCena)
    const r = rokZPola(rok)
    if (r === null) return void (hlaska = dtxt().clovek.zlyRok)
    const zmena: Zmena<Darcek> = {
      ...(nazov.trim() !== povodny.nazov ? { nazov: velkeZaciatocne(nazov.trim()) } : {}),
      ...(suma !== povodny.cena || (suma !== undefined && mena !== povodny.mena) ? (suma === undefined ? { cena: null } : { cena: suma, mena }) : {}),
      ...(stav !== povodny.stav ? { stav } : {}),
      ...(r !== povodny.rok ? { rok: r ?? null } : stav !== povodny.stav && stav !== 'napad' && r === undefined ? { rok: new Date().getFullYear() } : {}),
      ...(plan !== (povodny.plan ?? '') ? { plan: plan || null } : {}),
      ...(poznamka.trim() !== (povodny.poznamka ?? '') ? { poznamka: poznamka.trim() || null } : {}),
    }
    zavri()
    if (Object.keys(zmena).length > 0) await skus(() => ludia().darceky.uprav(povodny.id, zmena))
  }
</script>

<Okno nadpis={dtxt().darceky.darcek} {zavri}>
  <form onsubmit={uloz} novalidate>
    <label><span class="popis-pola">{dtxt().darceky.darcek}</span><input class="pole" bind:this={poleNazvu} bind:value={nazov} maxlength="200" autocomplete="off" /></label>
    <PoleSumy nazov={dtxt().darceky.cena} bind:suma={cena} bind:mena />
    <label>
      <span class="popis-pola">{dtxt().darceky.stav}</span>
      <select class="pole" bind:value={stav}>{#each STAVY_DARCEKA as s (s)}<option value={s}>{dtxt().darceky.stavy[s]}</option>{/each}</select>
    </label>
    {#if stav === 'odovzdane'}
      <label><span class="popis-pola">{dtxt().clovek.rok}</span><input class="pole" bind:value={rok} inputmode="numeric" maxlength="4" autocomplete="off" /></label>
    {/if}
    {#if plany.length > 0}
      <label>
        <span class="popis-pola">{dtxt().darceky.kPlanu}</span>
        <select class="pole" bind:value={plan}>
          <option value="">{dtxt().darceky.bezPlanu}</option>
          {#each plany as p (p.id)}<option value={p.id}>{p.sezona}</option>{/each}
        </select>
      </label>
    {/if}
    <label><span class="popis-pola">{dtxt().darceky.poznamka}</span><input class="pole" bind:value={poznamka} maxlength="300" autocomplete="off" /></label>
    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    <button type="button" class="tl tiche dole" onclick={() => (zavri(), void zmaz(ludia().darceky, povodny.id, povodny.nazov))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>
  </form>
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .dole {
    justify-self: end;
  }
</style>
