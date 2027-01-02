<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jediná obrazovka pred písaním. V prehliadači ju predchádza pridanie na plochu, bez neho sa nezačína (0018). -->
<script lang="ts">
  import type { Jadro, Rozbeh, Zaciatok } from '@poznamkovnik/jadro'
  import { oznam, oznamChybu } from '../lib/toasty.svelte'
  import { vymen } from '../lib/cesta.svelte'
  import { nastavVzhlad, txt, vzhlad } from '../lib/vzhlad.svelte'
  import Kroky from '../moduly/nastavenia/Kroky.svelte'
  import { krokyNaPlochu } from '../moduly/nastavenia/na-plochu'
  import { nadpisKroku } from '../lib/zameraj'
  import { platforma } from '../platforma'
  import { menoProstredia } from '../platforma/web'
  import Ikona from '../prvky/Ikona.svelte'
  import Logo from '../prvky/Logo.svelte'
  import Menu from '../prvky/Menu.svelte'
  import { type Jazyk, JAZYKY, MENA_JAZYKOV } from '../texty/jazyky'

  // Tí, čo začínajú odznova, túto časť nikdy nepotrebujú; ostatným sa načíta, kým čítajú úvod.
  const modulPripojenia = import('./Pripojenie.svelte')
  modulPripojenia.catch(() => {})

  let { zaciatok, zPlochy, hotovo, rozbehnute }: {
    /** Chýba, kým aplikácia nie je na ploche. */
    zaciatok?: Zaciatok
    zPlochy: () => void
    hotovo: (j: Jadro) => void
    rozbehnute: (r: Rozbeh) => Promise<void>
  } = $props()

  let ukazat = $state<'uvod' | 'pripojenie'>('uvod')
  // „Už Poznámkovník používam“ je naspodku; ďalšia obrazovka sa má začať hore, nie tam, kde sa ťuklo.
  let plocha = $state<HTMLElement>()
  $effect(() => {
    void ukazat
    if (plocha) plocha.scrollTop = 0
  })
  let instalacia = $state(platforma.instalacia())
  $effect(() => platforma.priInstalacii(() => {
    instalacia = platforma.instalacia()
    // V počítači sa karta po pridaní sama zmenila na okno aplikácie.
    if (!zaciatok && instalacia === 'netreba') zPlochy()
  }))
  /** Pozvaný do rodiny ide rovno na svoje meno, na otázku „Čie je toto zariadenie?“ už odpovedal. */
  let rovnoClen = $state(false)
  let bezi = $state(false)
  let chyba = $state(false)
  /** Na pomalej sieti sa po ťuknutí ešte dlho sťahuje; človek má vedieť, že sa niečo deje a že je to len raz. */
  let dlho = $state(false)

  async function zmenJazyk(jazyk: Jazyk) {
    if (!(await nastavVzhlad({ jazyk }))) oznamChybu()
  }

  async function skopirujAdresu() {
    if ((await platforma.skopiruj(location.origin)) === 'hotovo') oznam(txt().spolocne.skopirovane)
    else oznamChybu()
  }

  async function zacni() {
    bezi = true
    chyba = false
    const casovac = setTimeout(() => (dlho = true), 3000)
    try {
      await rozbehnute(await zaciatok!.rozbehni())
    } catch {
      chyba = true
      bezi = false
    } finally {
      clearTimeout(casovac)
      dlho = false
    }
  }
</script>

<main bind:this={plocha}>
  <div class="harok">
    <div class="hlava">
      {#if ukazat === 'pripojenie'}
        <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={() => (ukazat = 'uvod')}><Ikona meno="dozadu" /></button>
      {:else}
        <Logo velkost={40} />
      {/if}
      {#if ukazat === 'pripojenie'}<h1 class="meno mensie">{txt().pripojenie.nadpis}</h1>{:else}<span class="meno">{txt().aplikacia}</span>{/if}
      <span class="jazyky">
        <Menu
          popis={txt().nastavenia.jazyk}
          ikona="jazyk"
          text={ukazat === 'pripojenie' ? undefined : MENA_JAZYKOV[vzhlad.teraz.jazyk]}
          polozky={JAZYKY.map((j) => ({ text: MENA_JAZYKOV[j], lang: j, zaskrtnute: vzhlad.teraz.jazyk === j, akcia: () => void zmenJazyk(j) }))}
        />
      </span>
    </div>

    <div class="obsah" class:vyssie={ukazat === 'pripojenie' || !zaciatok}>
      {#if !zaciatok && instalacia === 'pridana'}
        <h1 use:nadpisKroku>{txt().start.plochaHotovo}</h1>
        <p>{txt().start.plochaOtvor}</p>
      {:else if !zaciatok}
        <h1>{txt().start.plochaNadpis}</h1>
        <p>{txt().start.plochaText}</p>
        {#if instalacia === 'iny_prehliadac'}
          <p>{txt().start.plochaIny}</p>
          <Kroky kroky={txt().start.plochaInyKroky(/iPhone|iPad/.test(menoProstredia(navigator.userAgent, navigator.maxTouchPoints)) ? 'Safari' : 'Chrome')} />
          <button class="tl hlavne velke" onclick={skopirujAdresu}>{txt().start.plochaAdresa}</button>
        {:else if instalacia === 'tlacidlo'}
          <button class="tl hlavne velke" onclick={() => void platforma.nainstaluj()}>{txt().nastavenia.naPlochu}</button>
        {:else}
          <Kroky kroky={[...krokyNaPlochu(instalacia), txt().start.plochaNakoniec]} />
        {/if}
        <p class="tlmene">{txt().start.plochaUz}</p>
      {:else if ukazat === 'pripojenie'}
        {#await modulPripojenia}
          <p class="tlmene" aria-live="polite">{txt().spolocne.nacitavaSa}…</p>
        {:then { default: Pripojenie }}
          <Pripojenie
            zaciatok={() => zaciatok!}
            {rovnoClen}
            hotovo={(j, kto) => {
              if (!j) return
              // Kto sa pridal k rodine, prišiel za spoločným nákupom; medzi poznámkami by videl prázdno.
              if (kto !== 'moje') vymen('nakupy')
              hotovo(j)
            }}
          />
        {:catch}
          <p role="alert" class="chyba">{txt().pripojenie.netrebaSiet}</p>
        {/await}
      {:else}
        <div class="vitaj" aria-hidden="true">{#await import('../prvky/Kresba.svelte') then { default: Kresba }}<Kresba meno="zaciatok-vitaj" velkost={128} scena />{:catch}{/await}</div>
        <h1 use:nadpisKroku>{txt().start.nadpis}</h1>
        <p>{txt().start.text}</p>
        <p>{txt().start.kod}</p>
        {#if chyba}<p role="alert" class="chyba">{txt().start.chyba}</p>{/if}
        <p class="stahuje" role="status">{dlho ? txt().start.stahujeSa : ''}</p>
        <div class="tlacidla">
          <button class="tl hlavne velke" disabled={bezi} onclick={zacni}>{bezi ? txt().start.pripravujeSa : txt().start.zacat}</button>
          <button class="tl" disabled={bezi} onclick={() => ((rovnoClen = true), (ukazat = 'pripojenie'))}><Ikona meno="rodina" velkost={22} />{txt().pripojenie.clen}</button>
          <button class="tl tiche" disabled={bezi} onclick={() => ((rovnoClen = false), (ukazat = 'pripojenie'))}>{txt().start.uzMam}</button>
        </div>
      {/if}
    </div>
  </div>
</main>

<style>
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    height: var(--vyska, 100dvh);
    justify-items: center;
    overflow-y: auto;
  }
  .harok {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 100%;
    /* Na stred cez okraje: vyšší obsah než obrazovka sa potom začína hore a dá sa k nemu posunúť. */
    margin: auto 0;
    padding: calc(var(--hore) + 20px) 0 calc(var(--dole) + 24px);
    border-radius: 0;
  }
  .hlava {
    display: flex;
    flex-wrap: wrap;
    padding-left: var(--m-5);
    align-items: center;
    min-height: 48px;
  }
  .hlava > :global(.tl-ikona:first-child) {
    margin-left: -12px;
  }
  .meno {
    flex: 1 1 auto;
    padding-left: var(--m-3);
    font-size: min(var(--p-4), 7vw);
    font-weight: 640;
    letter-spacing: -0.01em;
  }
  .jazyky {
    padding-right: var(--m-2);
  }
  .obsah {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--m-4);
    padding: clamp(28px, 9vh, 88px) var(--m-5) 0 var(--m-5);
  }
  .meno.mensie {
    flex-basis: 0;
    font-size: min(var(--p-3), 6vw);
  }
  .obsah.vyssie {
    padding-top: var(--m-5);
  }
  /* Miesto je dané vopred, aby text neposkočil. Na nízkej obrazovke obrázok ustúpi textu. */
  .vitaj {
    height: 128px;
    margin-top: -44px;
  }
  @media (max-height: 740px) {
    .vitaj {
      display: none;
    }
  }
  .obsah h1 {
    font-size: min(2.7rem, max(9.5vw, 1.25rem));
  }
  p {
    max-width: 46ch;
    color: var(--text-2);
    font-size: 1.125rem;
  }
  .stahuje:empty {
    display: none;
  }
  .stahuje {
    padding: 12px 14px;
    border-radius: var(--r-ovladac);
    background: var(--pero-jemne);
    color: var(--text);
  }
  .chyba {
    color: var(--chyba);
  }
  .tlacidla {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    margin-top: auto;
    padding-top: var(--m-4);
  }
  .velke {
    min-height: 58px;
    font-size: 1.2rem;
  }
  /* Malý telefón: jazyk ostane vedľa názvu a „Začať písať“ sa zmestí na obrazovku aj s dlhšími slovami. */
  @media (max-width: 359px) {
    .meno {
      padding-left: 8px;
      font-size: min(1.05rem, 6vw);
    }
    .jazyky {
      padding-right: 0;
    }
  }
  @media (max-width: 420px) and (max-height: 680px) {
    .obsah {
      gap: 12px;
      padding-top: 16px;
    }
    p {
      font-size: 1rem;
    }
    .tlacidla {
      padding-top: 0;
    }
    .velke {
      min-height: 52px;
    }
  }
  @media (min-width: 700px) {
    main {
      padding: 40px 0;
    }
    .harok {
      width: 600px;
      min-height: 600px;
      padding: 32px 0 40px;
      border-radius: var(--r-harok);
      box-shadow: var(--hrana), var(--tien-3);
    }
    .hlava {
      padding: 0 40px 0 48px;
    }
    .obsah {
      padding: 48px 48px 0;
    }
    .tlacidla {
      display: flex;
      flex-wrap: wrap;
    }
    .tlacidla .tl {
      min-height: 58px;
    }
  }
</style>
