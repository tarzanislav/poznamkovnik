<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Výročie, deň spomienky alebo iný deň, aj pri človeku. -->
<script lang="ts">
  import type { Id, Novy, Prilezitost, Zmena } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import PoleDna, { denZPola, rokZPola } from './PoleDna.svelte'
  import type { RozpoznanyDen } from './rozpoznaj'
  import { dtxt } from './texty.svelte'
  import { ludia, pridajDen, zmaz } from './ukony'
  import VyberKrokov from './VyberKrokov.svelte'

  let { den: zaznam, predloha, osoba, zavri, ulozene }: { den?: Prilezitost; predloha?: RozpoznanyDen; /** Človek, ku ktorému nový deň patrí. */ osoba?: Id; zavri: () => void; ulozene?: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodny = zaznam
  /* svelte-ignore state_referenced_locally */
  const z: Partial<Prilezitost> = povodny ?? predloha ?? {}
  const lista = sledujListu()
  const nastavenia = sleduj(() => jadro().nastavenia.ucet)

  let nazov = $state(z.nazov ?? '')
  let druh = $state<Prilezitost['druh']>(z.druh ?? 'vyrocie')
  let den = $state<string>(z.den ?? '')
  let rok = $state(z.rok === undefined ? '' : String(z.rok))
  let kroky = $state<readonly number[] | undefined>(z.kroky_dni)
  let hlaska = $state('')
  let poleNazvu: HTMLInputElement

  const DRUHY = ['vyrocie', 'pamiatka', 'vlastna'] as const

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    if (!nazov.trim()) return void ((hlaska = dtxt().zapis.chybaMeno), poleNazvu.focus())
    const [d, r] = [denZPola(den), rokZPola(rok)]
    if (!d) return void (hlaska = d === null ? dtxt().clovek.zlyDen : dtxt().zapis.kedy)
    if (r === null) return void (hlaska = dtxt().clovek.zlyRok)
    const nove = { nazov: velkeZaciatocne(nazov.trim()), druh, den: d, rok: r, kroky_dni: kroky, osoba: povodny ? povodny.osoba : osoba } satisfies Novy<Prilezitost>
    const poUlozeni = ulozene
    zavri()
    if (!povodny) {
      if (await pridajDen(nove)) poUlozeni?.()
      return
    }
    const zmena = Object.fromEntries(Object.entries(nove).flatMap(([k, h]) => (JSON.stringify(h) === JSON.stringify(povodny[k as keyof typeof nove]) ? [] : [[k, h ?? null]]))) as Zmena<Prilezitost>
    if (Object.keys(zmena).length > 0) await skus(() => ludia().prilezitosti.uprav(povodny.id, zmena))
  }
</script>

<Okno nadpis={dtxt().den.nadpis} {zavri}>
  <form onsubmit={uloz} novalidate>
    <label><span class="popis-pola">{dtxt().den.nazov}</span><input class="pole" bind:this={poleNazvu} bind:value={nazov} maxlength="120" autocomplete="off" oninput={() => (hlaska = '')} /></label>
    <label>
      <span class="popis-pola">{dtxt().den.druh}</span>
      <select class="pole" bind:value={druh} onchange={() => (kroky = undefined)}>
        {#each DRUHY as d (d)}<option value={d}>{dtxt().den[d]}</option>{/each}
      </select>
    </label>
    <PoleDna nazov={dtxt().clovek.den} bind:den bind:rok popisRoku={dtxt().den.rokPopis} />
    <div class="skupina">
      {#if druh === 'pamiatka'}
        <Prepinac nazov={dtxt().kroky.zapnute} popis={dtxt().kroky.ticho} zapnute={kroky?.length !== 0} zmena={(ano) => (kroky = ano ? undefined : [])} />
      {:else}
        <Prepinac nazov={dtxt().kroky.akoVsetci} popis={dtxt().kroky.nadpis} zapnute={kroky === undefined} zmena={(ano) => (kroky = ano ? undefined : nastavenia.hodnota?.kroky_narodenin)} />
        {#if kroky}<VyberKrokov nazov={dtxt().kroky.nadpis} {kroky} zmena={(k) => (kroky = k)} />{/if}
      {/if}
    </div>
    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if povodny && lista.zapnuty('nastenka')}<button type="button" class="tl tiche dole" onclick={() => (zavri(), void import('../nastenka/nacitaj').then((m) => m.nacitajUkony()).then((m) => m.pripni(povodny, 'osoba')))}><Ikona meno="nastenka" velkost={20} />{txt().moduly.pripnutNaNastenku}</button>{/if}
    {#if povodny}<button type="button" class="tl tiche dole" onclick={() => (zavri(), void zmaz(ludia().prilezitosti, povodny.id, povodny.nazov))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>{/if}
  </form>
</Okno>

<style>
  form,
  .skupina {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .skupina {
    gap: var(--m-3);
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .dole {
    justify-self: end;
  }
</style>
