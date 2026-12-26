<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kategória: vlastná má názov, limit môže mať každá kategória výdavkov. -->
<script lang="ts">
  import { type KategoriaRozpoctu, OSTATNE, type Zmena } from '@poznamkovnik/jadro'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { sumaDoPola } from '../dni/logika'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { jeVstavana, nazovKategorie } from './logika'
  import PoleSumy from './PoleSumy.svelte'
  import { sumaZCisla } from './rozpoznaj'
  import { btxt } from './texty.svelte'
  import { zapisDo, zmazKategoriu } from './ukony'
  import type { ZdrojRozpoctu } from './zdroje.svelte'

  let { zdroj, kategoria, zavri }: { zdroj: ZdrojRozpoctu; /** Chýba pri novej. */ kategoria?: KategoriaRozpoctu; zavri: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodna = kategoria
  const vstavana = povodna !== undefined && jeVstavana(povodna.id)
  let nazov = $state(povodna?.nazov ?? '')
  let druh = $state<KategoriaRozpoctu['druh']>(povodna?.druh ?? 'vydavok')
  let limit = $state(sumaDoPola(povodna?.limit, txt().kod))
  let hlaska = $state('')
  let poleNazvu = $state<HTMLInputElement>()

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    const meno = velkeZaciatocne(nazov.trim())
    if (!vstavana && !meno) return void poleNazvu?.focus()
    const suma = druh === 'vydavok' && limit.trim() ? sumaZCisla(limit) : null
    if (suma === undefined) return void (hlaska = btxt().okno.zlaSuma)
    zavri()
    if (!povodna) return void (await zapisDo(zdroj, (r) => r.kategorie.pridaj({ nazov: meno, druh, ...(suma ? { limit: suma } : {}) })))
    const zmena: Zmena<KategoriaRozpoctu> = { ...(!vstavana && meno !== povodna.nazov ? { nazov: meno } : {}), ...(suma !== (povodna.limit ?? null) ? { limit: suma } : {}) }
    if (Object.keys(zmena).length > 0) await zapisDo(zdroj, (r) => r.kategorie.uprav(povodna.id, zmena))
  }
</script>

<Okno nadpis={povodna ? nazovKategorie(povodna, ptxt()) : btxt().kategorie.nova} {zavri}>
  <form onsubmit={uloz} novalidate>
    {#if !povodna}<Segment popis={btxt().okno.druh} hodnota={druh} zmena={(d) => (druh = d)} moznosti={(['vydavok', 'prijem'] as const).map((id) => ({ id, text: btxt().okno[id] }))} />{/if}
    {#if !vstavana}<label><span class="popis-pola">{txt().spolocne.nazov}</span><input class="pole" bind:this={poleNazvu} bind:value={nazov} maxlength="60" autocomplete="off" /></label>{/if}
    {#if druh === 'vydavok'}<PoleSumy nazov={btxt().kategorie.limit} bind:suma={limit} mena={zdroj.mena} popis={btxt().kategorie.limitPopis} zmena={() => (hlaska = '')} />{/if}
    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if povodna && !Object.values<string>(OSTATNE).includes(povodna.id)}<button type="button" class="tl tiche dole" onclick={() => (zavri(), void zmazKategoriu(zdroj, povodna, nazovKategorie(povodna, ptxt())))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>{/if}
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
