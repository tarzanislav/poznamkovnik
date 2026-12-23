<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odložiť jedným ťuknutím alebo na vlastný čas. Pri každej možnosti je napísané, kedy sa pripomienka ozve. -->
<script lang="ts">
  import { casTerminu, pasmoZariadenia, type Pripomienka } from '@poznamkovnik/jadro'
  import Okno from '../../prvky/Okno.svelte'
  import { datumZ } from './rozpoznaj'
  import { ptxt } from './texty.svelte'
  import { moznostiOdlozenia, najskorOdlozit, odloz, slovom } from './ukony'

  let { pripomienka, zavri }: { pripomienka: Pripomienka; zavri: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const p = pripomienka
  const moznosti = moznostiOdlozenia(p, Date.now())
  const casovo = (ms: number) => ({ datum: datumZ(new Date(ms)), cas: new Date(ms).toTimeString().slice(0, 5) })
  const zaciatok = casovo(moznosti.at(-1)?.kedy ?? casTerminu(p.termin) + 3_600_000)
  let datum = $state(zaciatok.datum)
  let cas = $state(zaciatok.cas)
  let zle = $state(false)

  function na(kedy: number) {
    zavri()
    void odloz(p, kedy)
  }
  function vlastny(e: SubmitEvent) {
    e.preventDefault()
    const kedy = datum && cas ? casTerminu({ datum, cas, pasmo: pasmoZariadenia() }) : 0
    if (kedy <= najskorOdlozit(p, Date.now())) return void (zle = true)
    na(kedy)
  }
</script>

<Okno nadpis={ptxt().ukony.odlozitCo(p.nazov)} {zavri}>
  <div class="moznosti">
    {#each moznosti as m (m.text)}
      <button class="tl" onclick={() => na(m.kedy)}><b>{m.text}</b><span>{slovom(casovo(m.kedy))}</span></button>
    {/each}
  </div>
  <form onsubmit={vlastny}>
    <h3>{ptxt().ukony.vlastny}</h3>
    <div class="polia">
      <label><span class="popis-pola">{ptxt().detail.den}</span><input class="pole" type="date" bind:value={datum} required oninput={() => (zle = false)} /></label>
      <label><span class="popis-pola">{ptxt().detail.cas}</span><input class="pole" type="time" bind:value={cas} required oninput={() => (zle = false)} /></label>
    </div>
    {#if zle}<p class="zle" role="alert">{ptxt().zapis.uzBolo}</p>{/if}
    <button class="tl hlavne siroke">{ptxt().ukony.odlozit}</button>
  </form>
</Okno>

<style>
  .moznosti {
    display: grid;
    gap: 8px;
  }
  .moznosti .tl {
    flex-wrap: wrap;
    justify-content: space-between;
    min-height: 56px;
    text-align: left;
  }
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    margin-top: var(--m-5);
  }
  .polia {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    gap: var(--m-3);
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
</style>
