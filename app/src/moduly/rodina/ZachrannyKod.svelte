<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Záchranný kód: ukázať, vytlačiť, uložiť, vymeniť za nový. Nič nevynucuje, len poradí. -->
<script lang="ts">
  import { jadro, kodChyby, skus } from '../../lib/app.svelte'
  import Prenos from '../../lib/Prenos.svelte'
  import { datum } from '../../lib/cas'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { nadpisKroku } from '../../lib/zameraj'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Kresba from '../../prvky/Kresba.svelte'

  let { zavri }: { zavri: () => void } = $props()

  const odlozeny = sleduj(() => jadro().ucet.kodJeOdlozeny)
  let kod = $state('')
  let krok = $state<'kod' | 'otazka' | 'vydava' | 'novy'>('kod')
  let chyba = $state('')
  $effect(() => {
    void skus(() => jadro().ucet.zachrannyKod()).then((k) => k && (kod = k))
    // Kód môže v tej istej chvíli vymeniť iné moje zariadenie; neplatný nesmie ostať na obrazovke, aby ho niekto neodpísal.
    const casovac = setInterval(async () => {
      if (krok === 'vydava') return
      const terajsi = await jadro().ucet.zachrannyKod().catch(() => undefined)
      if (!terajsi || terajsi === kod || (krok as string) === 'vydava') return
      // Bez doterajšieho kódu nejde o výmenu: účet ho len dostal zo servera, kým je okno otvorené.
      if (kod) krok = 'novy'
      kod = terajsi
    }, 2000)
    return () => clearInterval(casovac)
  })
  const skupiny = $derived(kod.split('-'))

  async function uloz() {
    const subor = new Blob([txt().rodina.kodDokument(kod, datum(Date.now(), txt()))], { type: 'text/plain;charset=utf-8' })
    const v = await platforma.ulozSubor(txt().rodina.kodSubor, subor)
    if (v === 'nejde' || v === 'treba_tuknut') oznamChybu()
  }
  async function kopiruj() {
    if ((await platforma.skopiruj(kod)) === 'hotovo') oznam(txt().spolocne.skopirovane)
    else oznamChybu()
  }
  /** Jadro najprv uloží nový kód a až potom ruší starý; kým sa to nepodarí, platí doterajší. */
  async function vydajNovy() {
    krok = 'vydava'
    chyba = ''
    try {
      kod = await jadro().ucet.novyZachrannyKod()
      krok = 'novy'
    } catch (e) {
      chyba = kodChyby(e) === 'offline' ? txt().rodina.kodNovyOffline : txt().spolocne.nepodariloSa
      krok = 'otazka'
    }
  }
  async function mamHo() {
    zavri()
    await skus(() => jadro().ucet.potvrdOdlozenieKodu())
  }
</script>

<Okno nadpis={krok === 'otazka' || krok === 'vydava' ? txt().rodina.kodNovyOtazka : txt().rodina.kodNadpis} {zavri}>
  {#if krok === 'otazka' || krok === 'vydava'}
    <div class="obsah">
      <p use:nadpisKroku>{txt().rodina.kodNovyText}</p>
      <p class="pozor"><Ikona meno="pozor" velkost={22} /><span>{txt().rodina.kodNovyPozor}</span></p>
      {#if chyba}<p class="chyba" role="alert">{chyba}</p>{/if}
      <div class="tlacidla">
        <button class="tl hlavne" disabled={krok === 'vydava'} onclick={vydajNovy}>{krok === 'vydava' ? txt().rodina.kodNovyVydavaSa : txt().rodina.kodNovy}</button>
        <button class="tl tiche" disabled={krok === 'vydava'} onclick={() => ((chyba = ''), (krok = 'kod'))}>{txt().spolocne.zrusit}</button>
      </div>
    </div>
  {:else}
    <div class="obsah">
      {#if krok === 'novy'}
        <p class="novy" use:nadpisKroku><Ikona meno="fajka" velkost={22} /><span>{txt().rodina.kodNovyHotovo}</span></p>
      {:else}
        <div class="uvod"><p>{txt().rodina.kodText}</p><span><Kresba meno="zaciatok-kod" velkost={96} scena /></span></div>
      {/if}
      <div class="kod" role="group" aria-label={txt().rodina.kodNadpis}>
        {#each skupiny as s, i (i)}<span class="cisla">{s}</span>{/each}
      </div>
      <p class="pozor"><Ikona meno="pozor" velkost={22} /><span>{txt().rodina.kodPozor} {txt().rodina.kodKam}</span></p>
      <div class="tlacidla">
        <button class="tl" disabled={!kod} onclick={() => platforma.vytlac()}><Ikona meno="tlacit" velkost={22} />{txt().rodina.kodVytlacit}</button>
        <button class="tl" disabled={!kod} onclick={uloz}><Ikona meno="ulozit" velkost={22} />{txt().rodina.kodUlozit}</button>
        <button class="tl" disabled={!kod} onclick={kopiruj}><Ikona meno="poznamky" velkost={22} />{txt().rodina.kodSkopirovat}</button>
      </div>
      {#if odlozeny.hodnota === false}<button class="tl hlavne siroke" disabled={!kod} onclick={mamHo}>{txt().rodina.kodOdlozilSom}</button>{/if}
      {#if krok === 'novy'}
        <p class="male tlmene">{txt().rodina.kodNovyStary}</p>
      {:else}
        <button class="tl tiche vymenit" disabled={!kod} onclick={() => (krok = 'otazka')}><Ikona meno="obnovit" velkost={22} />{txt().rodina.kodNovy}</button>
      {/if}
    </div>
  {/if}
</Okno>

<!-- Tlačí sa len tento list, nie celá aplikácia. -->
<Prenos>
  <pre class="na-tlac" aria-hidden="true">{kod ? txt().rodina.kodDokument(kod, datum(Date.now(), txt())) : ''}</pre>
</Prenos>

<style>
  .uvod {
    display: flex;
    gap: var(--m-3);
    align-items: center;
    justify-content: space-between;
  }
  .uvod p {
    min-width: 0;
  }
  /* Kde by textu nenechala dosť miesta, tam kresba nie je. */
  .uvod span {
    flex: none;
    width: clamp(0px, calc((100% - 17rem) * 1000), 116px);
    overflow: hidden;
  }
  .obsah {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .kod {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(3.4em, 1fr));
    gap: 10px 4px;
    padding: var(--m-4) var(--m-2);
    border-radius: 12px;
    background: var(--papier-2);
    font-size: min(1.32rem, 9vw);
    font-weight: 640;
    letter-spacing: 0.05em;
    text-align: center;
    user-select: all;
    -webkit-user-select: all;
  }
  .pozor {
    display: flex;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 10px;
    background: var(--papier-2);
    font-size: var(--p-2);
    line-height: 1.45;
  }
  .pozor :global(svg) {
    color: var(--text);
  }
  .novy {
    display: flex;
    gap: 10px;
    font-weight: 590;
  }
  .novy :global(svg) {
    color: var(--pero);
  }
  .chyba {
    color: var(--chyba);
    font-weight: 550;
  }
  .vymenit {
    justify-self: start;
    margin-left: -18px;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .na-tlac {
    display: none;
  }
  @media print {
    :global(#app),
    :global(dialog) {
      display: none !important;
    }
    .na-tlac {
      display: block;
      padding: 20mm;
      font: 14pt/1.7 var(--pismo);
      white-space: pre-wrap;
    }
  }
</style>
