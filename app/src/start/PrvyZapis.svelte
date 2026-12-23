<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Účet už je, zvyšok aplikácie sa ešte sťahuje: človek zatiaľ píše. „Uložené“ sa ukáže až vtedy, keď to úložisko potvrdí. -->
<script lang="ts">
  import type { Jadro, Rozbeh } from '@poznamkovnik/jadro'
  import { chod } from '../lib/cesta.svelte'
  import { zaznamenajChybu } from '../lib/chyby'
  import { KLUC_PRVEHO, ulozAkoPoznamku } from '../lib/prvy-zapis'
  import { strazRozpisane, ulozRozpisane } from '../lib/rozpisane'
  import { oznam, oznamChybu } from '../lib/toasty.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import Ikona from '../prvky/Ikona.svelte'
  import Logo from '../prvky/Logo.svelte'

  let { rozbeh, hotovo, zlyhalo }: { rozbeh: Rozbeh; hotovo: (j: Jadro) => Promise<void>; zlyhalo: () => void } = $props()

  /** Po prerušenom sťahovaní sa skúša znova aj samo; `online` prehliadač nehlási vždy. */
  const ZNOVA_PO = 15_000
  /** Človek práve píše; po takej prestávke sa už obrazovka smie vymeniť. */
  const PRESTAVKA = 2000

  let pole: HTMLTextAreaElement
  let text = $state('')
  /** Čo je naozaj v zariadení. Podľa tohto, nie podľa toho, čo sme poslali, sa píše „uložené“. */
  let vZariadeni = $state('')
  let neulozene = $state(false)
  let zvysok = $state<'stahuje' | 'preruseny' | 'hotovy'>('stahuje')
  /** Človek chce z textu poznámku; urobí sa, len čo to pôjde. */
  let chcePoznamku = $state(false)
  let konci = $state(false)
  let pisal = $state(false)
  let pokusov = 0

  let uklada: Promise<void> | undefined
  /** Zapíše posledný stav textu; čo človek dopísal počas zápisu, zapíše hneď za ním. */
  const uloz = (): Promise<void> => (uklada ??= zapis().finally(() => (uklada = undefined)))
  async function zapis() {
    try {
      while (text !== vZariadeni) {
        const teraz = text
        await rozbeh.nastavenia.nastavZariadenie(KLUC_PRVEHO, teraz)
        vZariadeni = teraz
      }
      neulozene = false
    } catch (chyba) {
      neulozene = true
      throw chyba
    }
  }

  async function stiahni() {
    zvysok = 'stahuje'
    pokusov++
    try {
      await rozbeh.pripravZvysok()
      zvysok = 'hotovy'
    } catch {
      zvysok = 'preruseny'
    }
  }
  /** Niektorý prehliadač si neúspešné načítanie kódu pamätá a pomôže až nové načítanie stránky. Text je vtedy uložený. */
  async function skusZnova() {
    if (pokusov > 1 && navigator.onLine && (await ulozRozpisane())) return location.reload()
    void stiahni()
  }

  $effect(() => {
    pole.focus()
    void stiahni()
    void rozbeh.nastavenia.zariadenie(KLUC_PRVEHO, '').pripravene().then((t) => {
      vZariadeni = t
      text = [t, text].filter(Boolean).join('\n')
    })
    return strazRozpisane(uloz)
  })
  $effect(() => {
    void text
    const casovac = setTimeout(() => void uloz().catch(() => {}), 250)
    return () => clearTimeout(casovac)
  })
  $effect(() => {
    if (zvysok !== 'preruseny') return
    const znova = () => void stiahni()
    const casovac = setTimeout(znova, ZNOVA_PO)
    addEventListener('online', znova, { once: true })
    return () => {
      clearTimeout(casovac)
      removeEventListener('online', znova)
    }
  })
  // Ďalej sa ide samo, len keď niet čo stratiť: človek to chcel, alebo nič nenapísal.
  $effect(() => {
    if (zvysok !== 'hotovy' || konci || (text.trim() && !chcePoznamku)) return
    const casovac = setTimeout(() => void dokonci(), pisal ? PRESTAVKA : 0)
    return () => clearTimeout(casovac)
  })

  async function dokonci() {
    if (konci) return
    konci = true
    let jadro: Jadro
    try {
      await uloz()
      jadro = await rozbeh.dokonci()
    } catch (chyba) {
      zaznamenajChybu(chyba)
      // Text sa neuložil: ostáva sa tu, aby si ho človek mohol aspoň skopírovať.
      if (neulozene) return void ((konci = false), (chcePoznamku = false))
      return zlyhalo()
    }
    // Keď poznámka nevznikne, text pokračuje v okne „Rýchly zápis“ (lib/prvy-zapis.ts).
    const p = chcePoznamku && text.trim() ? await ulozAkoPoznamku(jadro, text).catch((chyba: unknown) => (zaznamenajChybu(chyba), oznamChybu(), undefined)) : undefined
    await hotovo(jadro)
    if (p) oznam(txt().zapis.ulozene, { akcia: { text: txt().zapis.otvorit, spusti: () => chod('poznamky', p.id) }, ms: 6000 })
  }
  function doPoznamok() {
    chcePoznamku = true
    pisal = false
  }
</script>

<main class="prvy-zapis">
  <div class="harok">
    <div class="hlava"><Logo velkost={40} /><span class="meno">{txt().aplikacia}</span></div>
    <h1>{txt().start.pisNadpis}</h1>
    <!-- Čítačka povie zmenu stavu, nie každé uloženie písmena. -->
    <p class="stav" role="status">{zvysok === 'hotovy' ? (text.trim() ? txt().start.pisHotovo : txt().start.pripravujeSa) : zvysok === 'preruseny' ? txt().start.pisPrerusene : txt().start.pisText}</p>
    {#if zvysok === 'preruseny'}<button class="tl" onclick={skusZnova}>{txt().start.skusitZnova}</button>{/if}
    <textarea
      class="pole"
      data-uklada-sa
      bind:this={pole}
      bind:value={text}
      readonly={konci}
      oninput={() => (pisal = true)}
      placeholder={txt().zapis.pole}
      aria-label={txt().zapis.pole}
      aria-describedby="ulozene"></textarea>
    <p id="ulozene" class="ulozene" data-ulozene={text.trim() && text === vZariadeni ? '' : undefined}>
      {#if neulozene}<span class="chyba" role="alert">{txt().editor.neulozena}</span>{:else if text.trim() && text === vZariadeni}<Ikona meno="fajka" velkost={18} />{txt().start.pisUlozene}{/if}
    </p>
    {#if chcePoznamku && zvysok !== 'hotovy'}<p role="status">{txt().start.pisCaka}</p>{/if}
    <button class="tl hlavne" disabled={!text.trim() || konci || (chcePoznamku && zvysok !== 'hotovy')} onclick={doPoznamok}><Ikona meno="poznamky" velkost={22} />{konci ? txt().start.pripravujeSa : txt().zapis.doPoznamok}</button>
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
    gap: var(--m-3);
    width: 100%;
    max-width: 640px;
    min-height: 100%;
    padding: calc(var(--hore) + 20px) var(--m-5) calc(var(--dole) + 24px);
  }
  .hlava {
    display: flex;
    align-items: center;
    min-height: 48px;
  }
  .meno {
    padding-left: var(--m-3);
    font-size: min(var(--p-4), 7vw);
    font-weight: 640;
    letter-spacing: -0.01em;
  }
  h1 {
    font-size: min(2rem, max(7.5vw, 1.25rem));
  }
  p {
    max-width: 46ch;
    color: var(--text-2);
  }
  textarea {
    display: block;
    flex: 1 0 auto;
    min-height: 168px;
    line-height: 1.5;
    resize: none;
  }
  /* Miesto na jeden riadok je tu stále, aby sa tlačidlo pri písaní nehýbalo. */
  .ulozene {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 1.5em;
  }
  .chyba {
    color: var(--chyba);
  }
  .tl {
    min-height: 52px;
  }
</style>
