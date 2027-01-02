<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Začiatok smeny: číslo a kód pokladníka, potom prepočet počiatočného stavu. -->
<script lang="ts">
  import type { Hotovost } from '@poznamkovnik/predajna'
  import Ciselnik from './Ciselnik.svelte'
  import Klaves from './Klaves.svelte'
  import Prepocet from './Prepocet.svelte'
  import { type Stanica, VKLAD } from './stanica.svelte'
  import { vetaPreco } from './obsah'
  import { ptxt } from './texty.svelte'

  let { s, hotovo }: { s: Stanica; hotovo: () => void } = $props()

  const t = $derived(ptxt().prihlasenie)
  const pokladnici = $derived(Object.entries(s.o.nastavenie.pokladnici))
  // Prvý pokladník je predvolený; sledovať netreba, zoznam sa za behu nemení.
  let kto = $state('1')
  let kod = $state('')
  let prepocet = $state(false)
  let napocitane = $state.raw<Hotovost>(VKLAD)

  function dalej(): void {
    if (s.o.nastavenie.pokladnici[kto] === kod) prepocet = true
    else s.ohlas('zly_kod')
    kod = ''
  }
  function klaves(e: KeyboardEvent): void {
    if (prepocet || e.ctrlKey || e.metaKey || e.altKey) return
    if (/^\d$/.test(e.key)) kod = (kod + e.key).slice(0, 4)
    else if (e.key === 'Backspace') kod = kod.slice(0, -1)
    else if (e.key === 'Enter') dalej()
    else return
    e.preventDefault()
  }
</script>

<svelte:window onkeydown={klaves} />

<div class="prihlasenie">
  {#if !prepocet}
    <h2>{t.nadpis}</h2>
    <p>{t.kto}</p>
    <div class="kto" role="group" aria-label={t.kto}>
      {#each pokladnici as [c] (c)}<Klaves farba={kto === c ? 'jantar' : 'siva'} velky stlac={() => ((kto = c), (kod = ''))}>{c}</Klaves>{/each}
    </div>
    <output aria-label={t.kod}>{#each { length: 4 } as _, i (i)}<i class:plny={i < kod.length}></i>{/each}</output>
    <Ciselnik cislica={(c) => (kod = (kod + c).slice(0, 4))} uber={() => (kod = kod.slice(0, -1))} vymaz={() => (kod = '')} potvrd={dalej} dvojnula={false} />
    <p class="napoveda" role="status">{s.chyba ? vetaPreco(s.chyba.dovod) : t.napoveda(kto, s.o.nastavenie.pokladnici[kto] ?? '')}</p>
  {:else}
    <h2>{t.vklad}</h2>
    <p>{t.vkladVeta}</p>
    <Prepocet zasuvka={VKLAD} bind:napocitane />
    <Klaves farba="zelena" velky stlac={() => s.prihlas(kto, s.o.nastavenie.pokladnici[kto] ?? '', napocitane) && hotovo()}>{t.sedi}</Klaves>
  {/if}
</div>

<style>
  .prihlasenie {
    display: grid;
    gap: 0.8em;
    width: min(100%, 34em);
    margin: auto;
    padding: 1em;
  }
  h2 {
    font-size: 1.7em;
  }
  .kto {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5em;
  }
  output {
    display: flex;
    justify-content: center;
    gap: 0.9em;
    padding: 0.9em;
    border-radius: 0.5em;
    background: #0e1412;
  }
  i {
    width: 0.9em;
    height: 0.9em;
    border: 2px solid #8ff0bd;
    border-radius: 50%;
  }
  .plny {
    background: #8ff0bd;
  }
  .napoveda {
    min-height: 2.8em;
    color: #ffd58a;
    text-align: center;
  }
</style>
