<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Plán darčekov: ako sa volá, rozpočet a pre koho. Pri novom sú vopred označení ľudia z minulého roka. -->
<script lang="ts">
  import { type Mena, minulyPlan, type PlanDarcekov, type Zmena } from '@poznamkovnik/jadro'
  import { skus } from '../../lib/app.svelte'
  import { chod } from '../../lib/cesta.svelte'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Stvorcek from '../../prvky/Stvorcek.svelte'
  import { celeMeno, sumaDoPola } from './logika'
  import PoleSumy from './PoleSumy.svelte'
  import { sumaZTextu } from './rozpoznaj'
  import { dtxt } from './texty.svelte'
  import { ludia as kolekcie, mojaMena, pridajPlan, zmaz } from './ukony'
  import type { SledovaniLudia } from './zdroje.svelte'

  let { plan, ludia, zavri, zmazane }: { plan?: PlanDarcekov; ludia: SledovaniLudia; zavri: () => void; zmazane?: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodny = plan
  const teraz = new Date()
  let sezona = $state(povodny?.sezona ?? dtxt().plan.navrh(teraz.getFullYear()))
  let rozpocet = $state(sumaDoPola(povodny?.rozpocet, txt().kod))
  let mena = $state<Mena>(povodny?.mena ?? mojaMena())
  /* svelte-ignore state_referenced_locally */
  const na_vyber = ludia.osoby.filter((o) => o.pamiatka !== true || povodny?.osoby[o.id]).toSorted((a, b) => celeMeno(a).localeCompare(celeMeno(b), txt().kod))
  /* svelte-ignore state_referenced_locally */
  const minuly = povodny ?? minulyPlan(sezona, ludia.plany)
  let vybrani = $state<readonly string[]>(na_vyber.filter((o) => (minuly ? minuly.osoby[o.id] : na_vyber.length <= 8)).map((o) => o.id))
  let hlaska = $state('')
  let poleNazvu: HTMLInputElement

  const prepni = (id: string) => (vybrani = vybrani.includes(id) ? vybrani.filter((x) => x !== id) : [...vybrani, id])

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const nazov = velkeZaciatocne(sezona.trim())
    if (!nazov) return void poleNazvu.focus()
    const suma = rozpocet.trim() ? sumaZTextu(rozpocet) : undefined
    if (rozpocet.trim() && suma === undefined) return void (hlaska = dtxt().darceky.zlaCena)
    zavri()
    if (!povodny) {
      const p = await pridajPlan({ sezona: nazov, rozpocet: suma, mena: suma === undefined ? undefined : mena, osoby: Object.fromEntries(vybrani.map((id) => [id, 'bez' as const])) })
      if (p) chod('dni', 'plan', p.id)
      return
    }
    const zmena: Zmena<PlanDarcekov> = {
      ...(nazov !== povodny.sezona ? { sezona: nazov } : {}),
      ...(suma !== povodny.rozpocet || (suma !== undefined && mena !== povodny.mena) ? (suma === undefined ? { rozpocet: null } : { rozpocet: suma, mena }) : {}),
    }
    // Po jednom človeku a len čo sa zmenilo: iné zariadenie mohlo medzitým pridať ďalšieho.
    const osoby = Object.fromEntries(na_vyber.filter((o) => (povodny.osoby[o.id] !== undefined) !== vybrani.includes(o.id)).map((o) => [o.id, vybrani.includes(o.id) ? ('bez' as const) : null]))
    await skus(async () => {
      if (Object.keys(zmena).length > 0) await kolekcie().plany.uprav(povodny.id, zmena)
      if (Object.keys(osoby).length > 0) await kolekcie().plany.zmenOsoby(povodny.id, osoby)
    })
  }
</script>

<Okno nadpis={povodny ? dtxt().plan.upravit : dtxt().plan.novy} {zavri}>
  <form onsubmit={uloz} novalidate>
    <label><span class="popis-pola">{dtxt().den.nazov}</span><input class="pole" bind:this={poleNazvu} bind:value={sezona} maxlength="80" autocomplete="off" /></label>
    <PoleSumy nazov={dtxt().plan.rozpocet} bind:suma={rozpocet} bind:mena popis={dtxt().plan.rozpocetPopis} />
    <fieldset>
      <legend class="popis-pola">{dtxt().plan.preKoho}</legend>
      {#each na_vyber as o (o.id)}
        <button type="button" role="checkbox" aria-checked={vybrani.includes(o.id)} onclick={() => prepni(o.id)}><Stvorcek zaskrtnuty={vybrani.includes(o.id)} /><span>{celeMeno(o)}{#if o.vztah}<span class="male tlmene">{o.vztah}</span>{/if}</span></button>
      {/each}
    </fieldset>
    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if povodny}<button type="button" class="tl tiche dole" onclick={() => (zavri(), zmazane?.(), void zmaz(kolekcie().plany, povodny.id, povodny.sezona))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>{/if}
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
  fieldset button {
    display: flex;
    align-items: center;
    gap: var(--m-3);
    width: 100%;
    min-height: 48px;
    padding: 4px 0;
    border: 0;
    background: none;
    text-align: left;
  }
  fieldset button > span {
    display: grid;
    min-width: 0;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .dole {
    justify-self: end;
  }
</style>
