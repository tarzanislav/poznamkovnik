<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nenápadný údaj o odosielaní. Ťuknutím sa rozbalí vysvetlenie jednou-dvoma vetami. -->
<script lang="ts">
  import { getContext } from 'svelte'
  import { AKTUALIZUJ, type Aktualizovanie, jadro } from '../lib/app.svelte'
  import { kedy } from '../lib/cas'
  import { sleduj } from '../lib/sleduj.svelte'
  import { popisStavu } from '../lib/sync'
  import { txt } from '../lib/vzhlad.svelte'
  import Ikona from '../prvky/Ikona.svelte'
  import Okno from '../prvky/Okno.svelte'
  import Predzvesti from './Predzvesti.svelte'

  let { textom = false }: { textom?: boolean } = $props()

  const stav = sleduj(() => jadro().synchronizacia.stav)
  const predzvesti = sleduj(() => jadro().synchronizacia.predzvesti)
  const ine = $derived((predzvesti.hodnota ?? []).filter((p) => !p.ticha))
  let otvorene = $state(false)
  const { najdi } = getContext<Aktualizovanie>(AKTUALIZUJ)
  /** Koľko z miesta na fotky je preč. Kým žiadne nie sú, niet o čom hovoriť. */
  const miesto = $derived.by((): readonly string[] => {
    void stav.hodnota
    if (!otvorene) return []
    return jadro().priestory.hodnota().flatMap((p) => {
      const { id, druh } = p.info.hodnota()
      const { pouzite, najviac } = jadro().prilohy.miesto(id)
      if (pouzite === 0) return []
      const percent = Math.min(100, Math.max(1, Math.round((100 * pouzite) / najviac)))
      return [druh === 'rodina' ? txt().sync.fotkyMiestoRodiny(percent) : txt().sync.fotkyMiesto(percent)]
    })
  })
  const popis = $derived(stav.hodnota ? popisStavu(stav.hodnota, Date.now(), txt()) : undefined)
</script>

{#if popis && stav.hodnota}
  <button class:textom class={popis.druh} aria-label="{txt().sync.nadpis}: {popis.kratko}{ine.length > 0 ? `. ${txt().sync.ine.znacka}` : ''}" onclick={() => (otvorene = true)}>
    <span class="ikona" class:bodka={ine.length > 0}><Ikona meno={popis.ikona} velkost={textom ? 20 : 24} /></span>
    {#if textom || popis.druh === 'pozor' || stav.hodnota.stav === 'pozastavene'}<span>{popis.kratko}</span>
    {:else if stav.hodnota.caka > 0}<span class="cisla">{stav.hodnota.caka}</span>{/if}
  </button>

  {#if otvorene}
    <Okno nadpis={txt().sync.nadpis} zavri={() => (otvorene = false)}>
      <div class="vysvetlenie">
        <p class="hlavna">{popis.dlho}{#if stav.hodnota.kod}{' '}<small>({txt().sync.ine.kod(stav.hodnota.kod)})</small>{/if}</p>
        {#if ine.length > 0}
          <h3>{txt().sync.ine.nadpis}</h3>
          <Predzvesti predzvesti={ine} />
        {/if}
        {#if stav.hodnota.cakaNaKluc}<p>{txt().sync.cakaNaKluc}</p>{/if}
        {#if stav.hodnota.nezobrazitelneZmeny}<p>{txt().sync.nezobrazitelne}</p>{/if}
        <p class="tlmene">{txt().sync.vysvetlenie}</p>
        {#if !stav.hodnota.prilohyNaServeri}<p class="tlmene">{[txt().sync.fotky, ...miesto].join(' ')}</p>{/if}
        {#if stav.hodnota.naposledy}<p class="male tlmene">{txt().sync.naposledy(kedy(stav.hodnota.naposledy, Date.now(), txt()))}</p>{/if}
        {#if stav.hodnota.stav === 'stara_verzia'}
          <button class="tl hlavne" onclick={() => ((otvorene = false), void najdi())}><Ikona meno="obnovit" velkost={20} />{txt().verzia.skontrolovat}</button>
        {:else if popis.druh !== 'vsetko'}
          <button class="tl" onclick={() => jadro().synchronizacia.teraz()}><Ikona meno="obnovit" velkost={20} />{txt().sync.teraz}</button>
        {/if}
      </div>
    </Okno>
  {/if}
{/if}

<style>
  button:not(.tl) {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: var(--dotyk);
    min-height: var(--dotyk);
    padding: 0 10px;
    border: 0;
    border-radius: var(--r-ovladac);
    background: none;
    color: var(--text-3);
    font-size: var(--p-1);
    font-weight: 550;
    line-height: 1.25;
    text-align: left;
    overflow-wrap: break-word;
  }
  button:not(.tl):hover {
    background: var(--stlacene);
  }
  .textom:not(.tl) {
    width: 100%;
    font-size: var(--p-2);
    font-weight: 500;
  }
  .pozor:not(.tl) {
    color: var(--text);
  }
  .ikona {
    position: relative;
    display: grid;
  }
  /* Niečo z iného zariadenia ešte neprišlo; podrobnosti sú v okne. */
  .bodka::after {
    position: absolute;
    top: -2px;
    right: -3px;
    width: 9px;
    height: 9px;
    border: 2px solid var(--papier);
    border-radius: 50%;
    background: var(--text);
    content: '';
  }
  h3 {
    font-size: var(--p-3);
    font-weight: 590;
  }
  small {
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 400;
    white-space: nowrap;
  }
  .vysvetlenie {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    justify-items: start;
  }
  .hlavna {
    font-size: var(--p-4);
    font-weight: 590;
    line-height: 1.35;
  }
</style>
