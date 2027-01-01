<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Odpočet na tabuli (0025). Nikam sa neukladá ani neposiela; skončí sa s premietaním. -->
<script lang="ts">
  import { odpocet } from '../../lib/cas'
  import { pipni, pripravZvuk } from '../../lib/zvuk'
  import { minutyZTextu, type Odpocet, ostavaOdpoctu, prepniOdpocet } from './logika'
  import { natxt } from './texty.svelte'

  let { vybera = $bindable() }: { /** Človek práve vyberá, koľko minút. */ vybera: boolean } = $props()

  const PONUKA = [1, 3, 5, 10, 15]
  let vlastny = $state('')
  let zle = $state(false)
  let beh = $state.raw<Odpocet>()
  let teraz = $state(Date.now())
  const ostava = $derived(beh ? ostavaOdpoctu(beh, teraz) : 0)
  const ide = $derived(beh?.koniec !== undefined)

  function zacni(minut: number | undefined) {
    if (minut === undefined) return void (zle = true)
    // Prehliadač dovolí zvuk, len keď vznikne pri ťuknutí.
    pripravZvuk()
    teraz = Date.now()
    beh = { koniec: teraz + minut * 60_000 }
    vybera = zle = false
    vlastny = ''
  }
  function prepni() {
    teraz = Date.now()
    beh = prepniOdpocet(beh!, teraz)
  }
  function tik() {
    teraz = Date.now()
    if (ostava > 0) return
    beh = { stoji: 0 }
    void pipni(3, 0.35)
  }
  $effect(() => {
    if (!ide) return
    const casovac = setInterval(tik, 200)
    // Uspané okno netiká; po zobudení je hneď správny čas.
    document.addEventListener('visibilitychange', tik)
    return () => {
      clearInterval(casovac)
      document.removeEventListener('visibilitychange', tik)
    }
  })
</script>

{#if vybera}
  <section class="vyber" aria-label={natxt().odpocet.nadpis}>
    {#each PONUKA as m (m)}<button class="tl" onclick={() => zacni(m)}>{natxt().odpocet.minut(m)}</button>{/each}
    <form onsubmit={(e) => (e.preventDefault(), zacni(minutyZTextu(vlastny)))}>
      <input class="pole" bind:value={vlastny} oninput={() => (zle = false)} inputmode="decimal" maxlength="5" autocomplete="off" placeholder={natxt().odpocet.vlastny} aria-label={natxt().odpocet.vlastny} aria-invalid={zle} />
      <button class="tl hlavne">{natxt().odpocet.spustit}</button>
    </form>
  </section>
{/if}
{#if beh}
  <section class="beh" class:koniec={ostava === 0} aria-label={natxt().odpocet.nadpis} data-odpocet>
    <span class="cas cisla" role="timer">{odpocet(ostava)}</span>
    {#if ostava === 0}<b role="alert">{natxt().odpocet.koniec}</b>{/if}
    <span class="tlacidla">
      {#if ostava > 0}<button class="tl" onclick={prepni}>{ide ? natxt().odpocet.zastavit : natxt().odpocet.pokracovat}</button>{/if}
      <button class="tl" onclick={() => (beh = undefined)}>{natxt().odpocet.zrusit}</button>
    </span>
  </section>
{/if}

<style>
  section {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 3vmin;
    border-radius: 16px;
    background: var(--papier);
  }
  .vyber {
    padding: 12px;
  }
  form {
    display: flex;
    flex: 1 1 min(100%, 16rem);
    flex-wrap: wrap;
    gap: 12px;
    min-width: 0;
    max-width: 30rem;
  }
  .pole {
    flex: 1 1 min(100%, 9rem);
    width: auto;
    min-width: 0;
  }
  /* Pri posúvaní dlhej nástenky ostáva čas na očiach. */
  .beh {
    position: sticky;
    top: var(--hore);
    z-index: 2;
    justify-content: center;
    gap: 4px 4vmin;
    padding: 1.4vmin 3vmin;
    box-shadow: 0 2px 5px oklch(0% 0 0 / 0.14);
  }
  .koniec {
    background: var(--chyba);
    color: var(--papier);
  }
  .cas {
    font-size: min(22vw, clamp(3.4rem, 17vmin, 13rem));
    font-weight: 750;
    line-height: 1;
  }
  b {
    font-size: clamp(1.3rem, 4.6vmin, 3.4rem);
    line-height: 1.15;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
  }
</style>
