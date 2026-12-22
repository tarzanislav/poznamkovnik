<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jediná obrazovka pred písaním. Nič nevyžaduje, len povie to dôležité. -->
<script lang="ts">
  import type { Jadro, Zaciatok } from '@poznamkovnik/jadro'
  import { JAZYKY, nastavVzhlad, txt, vzhlad } from '../lib/vzhlad.svelte'
  import Kroky from '../moduly/nastavenia/Kroky.svelte'
  import { platforma } from '../platforma'
  import Ikona from '../prvky/Ikona.svelte'
  import Logo from '../prvky/Logo.svelte'
  import Pripojenie from './Pripojenie.svelte'

  let { zaciatok, hotovo }: { zaciatok: Zaciatok; hotovo: (j: Jadro) => void } = $props()

  /** Na iPhone má aplikácia na ploche iné úložisko než Safari, preto treba začať až v nej. */
  let ukazat = $state<'uvod' | 'plocha' | 'pripojenie'>(platforma.instalacia() === 'navod_iphone' ? 'plocha' : 'uvod')
  let bezi = $state(false)
  let chyba = $state(false)

  async function zacni() {
    bezi = true
    chyba = false
    try {
      hotovo(await zaciatok.novyUcet())
    } catch {
      chyba = true
      bezi = false
    }
  }
</script>

<main>
  <div class="harok">
    <div class="hlava">
      {#if ukazat === 'pripojenie'}
        <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => (ukazat = 'uvod')}><Ikona meno="dozadu" /></button>
      {:else}
        <Logo velkost={40} />
      {/if}
      <span class="meno" class:mensie={ukazat === 'pripojenie'}>{ukazat === 'pripojenie' ? txt().pripojenie.nadpis : txt().aplikacia}</span>
      <span class="jazyky">
        {#each JAZYKY as j (j)}<button aria-pressed={vzhlad.teraz.jazyk === j} aria-label={j === 'sk' ? 'Slovenčina' : 'Čeština'} onclick={() => nastavVzhlad({ jazyk: j })}>{j.toUpperCase()}</button>{/each}
      </span>
    </div>

    <div class="obsah" class:vyssie={ukazat === 'pripojenie'}>
      {#if ukazat === 'plocha'}
        <h1>{txt().start.iphoneNadpis}</h1>
        <p>{txt().start.iphoneText}</p>
        <Kroky kroky={txt().nastavenia.naPlochuIphone} />
        <button class="tl tiche" onclick={() => (ukazat = 'uvod')}>{txt().start.pokracovatTu}</button>
      {:else if ukazat === 'pripojenie'}
        <Pripojenie zaciatok={() => zaciatok} hotovo={(j) => j && hotovo(j)} />
      {:else}
        <h1>{txt().start.nadpis}</h1>
        <p>{txt().start.text}</p>
        <p>{txt().start.kod}</p>
        {#if chyba}<p role="alert" class="chyba">{txt().start.chyba}</p>{/if}
        <div class="tlacidla">
          <button class="tl hlavne velke" disabled={bezi} onclick={zacni}>{bezi ? txt().start.pripravujeSa : txt().start.zacat}</button>
          <button class="tl tiche" disabled={bezi} onclick={() => (ukazat = 'pripojenie')}>{txt().start.uzMam}</button>
        </div>
      {/if}
    </div>
  </div>
</main>

<style>
  main {
    display: grid;
    height: var(--vyska, 100dvh);
    place-items: center;
    overflow-y: auto;
  }
  .harok {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 100%;
    padding: calc(var(--hore) + 20px) 0 calc(var(--dole) + 24px);
    border-radius: 0;
  }
  .hlava {
    display: grid;
    grid-template-columns: auto 1fr auto;
    padding-left: var(--m-5);
    align-items: center;
    min-height: 48px;
  }
  .hlava > :global(.tl-ikona:first-child) {
    margin-left: -12px;
  }
  .meno {
    padding-left: var(--m-3);
    font-size: var(--p-4);
    font-weight: 640;
    letter-spacing: -0.01em;
  }
  .jazyky {
    display: flex;
    padding-right: var(--m-2);
  }
  .jazyky button {
    min-width: var(--dotyk);
    min-height: var(--dotyk);
    padding: 0;
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--text-3);
    font-size: var(--p-2);
    font-weight: 590;
  }
  .jazyky button[aria-pressed='true'] {
    color: var(--pero);
    text-decoration: underline 2.5px;
    text-underline-offset: 6px;
  }
  .obsah {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--m-4);
    padding: clamp(28px, 9vh, 88px) var(--m-5) 0 var(--m-5);
  }
  .mensie {
    font-size: var(--p-3);
  }
  .obsah.vyssie {
    padding-top: var(--m-5);
  }
  h1 {
    font-size: clamp(2.1rem, 9.5vw, 2.7rem);
  }
  p {
    max-width: 46ch;
    color: var(--text-2);
    font-size: 1.125rem;
  }
  .chyba {
    color: var(--chyba);
  }
  .tlacidla {
    display: grid;
    gap: 8px;
    margin-top: auto;
    padding-top: var(--m-4);
  }
  .velke {
    min-height: 58px;
    font-size: 1.2rem;
  }
  @media (min-width: 700px) {
    .harok {
      width: 600px;
      min-height: 600px;
      margin: 40px 0;
      padding: 32px 0 40px;
      border-radius: var(--r-harok);
      box-shadow: var(--tien-2);
    }
    .hlava {
      padding: 0 40px 0 48px;
    }
    .obsah {
      padding: 48px 48px 0;
    }
    .tlacidla {
      grid-template-columns: auto auto;
      justify-content: start;
    }
  }
</style>
