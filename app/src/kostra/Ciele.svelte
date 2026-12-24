<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kam rýchly zápis patrí: predvybraný návrh, čo sa z textu rozpoznalo, a uloženie. Načíta sa až s oknom zápisu. -->
<script lang="ts">
  import { mesiacRozpoctu, posunMesiac } from '@poznamkovnik/jadro'
  import { denSuboru } from '../lib/cas'
  import { chod } from '../lib/cesta.svelte'
  import { skus } from '../lib/app.svelte'
  import { sledujListu } from '../lib/lista.svelte'
  import { oznam, oznamSoSpat } from '../lib/toasty.svelte'
  import { txt, vzhlad } from '../lib/vzhlad.svelte'
  import { jeKrstneMeno, type KrajinaMenin } from '../moduly/dni/meniny'
  import RozpoznanyDen from '../moduly/dni/Rozpoznane.svelte'
  import { mojaKrajina } from '../moduly/dni/ukony'
  import { rozober } from '../moduly/nakupy/logika'
  import { predvolenyZoznam, pridajNaZoznam } from '../moduly/nakupy/pridanie'
  import Diktovat from '../moduly/napady/Diktovat.svelte'
  import NavodDiktovania from '../moduly/napady/NavodDiktovania.svelte'
  import Podobne from '../moduly/napady/Podobne.svelte'
  import { ntxt } from '../moduly/napady/texty.svelte'
  import { pridajNapad } from '../moduly/napady/ukony'
  import { sledujNapady } from '../moduly/napady/zdroje.svelte'
  import RozpoznanaPripomienka from '../moduly/pripomienky/Rozpoznane.svelte'
  import { sledujClenov } from '../moduly/pripomienky/zdroje.svelte'
  import RozpoznanyVydavok from '../moduly/rozpocet/Rozpoznane.svelte'
  import { sledujRozpocet, sledujZapisy } from '../moduly/rozpocet/zdroje.svelte'
  import Ikona from '../prvky/Ikona.svelte'
  import type { MenoIkony } from '../prvky/ikony'
  import { CIELE, type Kam, kamPatri, textNakupu, textNapadu } from './kam'
  import OknoDoplnenia from './OknoDoplnenia.svelte'

  let {
    text,
    pole,
    doPoznamok,
    uloz,
    hotovo,
  }: {
    text: string
    pole: () => HTMLElement
    doPoznamok: () => Promise<boolean | undefined>
    /** Spustí uloženie najviac raz naraz; `undefined`, keď už jedno beží. */
    uloz: (praca: () => Promise<boolean>) => Promise<boolean | undefined>
    /** Text je uložený inde; okno sa má vyprázdniť a zavrieť. */
    hotovo: () => void
  } = $props()

  const lista = sledujListu()
  const MODUL: Readonly<Record<Exclude<Kam, 'poznamka'>, string>> = { pripomienka: 'pripomienky', nakup: 'nakupy', napad: 'napady', den: 'dni', vydavok: 'rozpocet' }
  const IKONY: Readonly<Record<Kam, MenoIkony>> = { poznamka: 'poznamky', pripomienka: 'pripomienky', nakup: 'nakupy', napad: 'ziarovka', den: 'darcek', vydavok: 'rozpocet' }
  const zapnute = (k: Kam): boolean => k === 'poznamka' || lista.zapnuty(MODUL[k])
  const ciele = $derived(CIELE.filter(zapnute))

  const navrh = $derived(kamPatri(text, { jazyk: vzhlad.teraz.jazyk, teraz: new Date(), jeMeno: jeKrstneMeno, mesiacPrvy: txt().kod === 'en-US' }, zapnute))
  /** Na čo človek ťukol; platí, kým okno nezavrie. */
  let zvolene = $state<Kam>()
  const kam = $derived(zvolene && zapnute(zvolene) ? zvolene : navrh)

  const napady = sledujNapady(lista.zapnuty('napady'))
  const clenovia = sledujClenov()
  const zdroj = sledujRozpocet()
  const dnes = denSuboru(new Date())
  const mesiac = $derived(mesiacRozpoctu(dnes, zdroj.hlavicka?.zaciatok_mesiaca ?? 1))
  /** Podľa posledných mesiacov sa pamätá, do ktorej kategórie čo patrí. */
  const zapisy = sledujZapisy(() => (kam === 'vydavok' ? zdroj.otvoreny : undefined), () => posunMesiac(mesiac, -3).od, () => mesiac.po)
  let krajina = $state<KrajinaMenin>()
  void mojaKrajina().then((k) => (krajina = k), () => {})

  /** Pripomienka z dlhšieho textu má v názve len riadok, v ktorom je povedané kedy; celý text ostane aj ako poznámka. */
  const riadok = $derived.by(() => {
    const riadky = text.split('\n').filter((r) => r.trim())
    return riadky.length < 2 ? text.trim() : (riadky.slice(0, 20).find((r) => kamPatri(r, { jazyk: vzhlad.teraz.jazyk, teraz: new Date(), jeMeno: jeKrstneMeno }, (k) => k === 'pripomienka') === 'pripomienka') ?? riadky[0]!).trim()
  })
  const jedenRiadok = $derived(!text.trim().includes('\n'))

  const veci = $derived(kam === 'nakup' ? rozober(textNakupu(text, vzhlad.teraz.jazyk), vzhlad.teraz.jazyk) : [])
  const nazvyVeci = $derived([...veci.slice(0, 4).map((v) => v.nazov), ...(veci.length > 4 ? ['…'] : [])].join(', '))

  async function doNakupu(): Promise<boolean> {
    const zoznam = predvolenyZoznam()
    if (!zoznam || veci.length === 0) return false
    const v = await skus(() => pridajNaZoznam(zoznam.priestor, zoznam.zoznam, veci, 'zachytenie'))
    if (!v) return false
    const otvor = () => chod('nakupy', zoznam.zoznam)
    if (v.pridane === 0 && v.uzBoli[0]) oznam(txt().nakupy.uzJe(v.uzBoli[0]), { akcia: { text: txt().zapis.otvorit, spusti: otvor } })
    else oznamSoSpat(txt().nakupy.pridane(v.pridane), v, 'pridane', undefined, otvor)
    return true
  }

  let rozpoznane = $state<{ odosli: () => Promise<boolean> }>()
  let navod = $state(false)
  let doplna = $state(false)

  /** Dlhší text by pripomienka, deň ani výdavok celý neuniesli, preto z neho ostane aj poznámka. */
  const poUlozeni = () => (jedenRiadok ? hotovo() : void doPoznamok())
  export async function odosli(): Promise<void> {
    if (!text.trim()) return
    if (kam === 'poznamka') return void (await doPoznamok())
    const cely = kam === 'nakup' || kam === 'napad'
    const ulozene = await uloz(() => (kam === 'nakup' ? doNakupu() : kam === 'napad' ? pridajNapad(textNapadu(text, vzhlad.teraz.jazyk), true).then(Boolean) : (rozpoznane?.odosli() ?? Promise.resolve(false))))
    if (ulozene) cely ? hotovo() : poUlozeni()
  }

  const meno = $props.id()
</script>

<div class="ciele">
  {#if navod}<NavodDiktovania zavri={() => (navod = false)} />{/if}
  <div class="hore">
    {#if ciele.length > 1}
      <fieldset>
        <legend class="len-citacka">{ntxt().rychly.kam}</legend>
        {#each ciele as k (k)}
          <label class:vybrane={kam === k}>
            <!-- Bez `onmousedown` by ťuknutie vzalo poľu fokus a klávesnica telefónu by sa schovala. -->
            <input type="radio" name={meno} value={k} checked={kam === k} onmousedown={(e) => e.preventDefault()} onclick={() => (zvolene = k)} />
            <Ikona meno={IKONY[k]} velkost={20} /><span>{ntxt().rychly.ciele[k]}</span>
          </label>
        {/each}
      </fieldset>
    {/if}
    <Diktovat {pole} bind:navod />
  </div>

  {#if text.trim()}
    <div class="rozpoznane">
      {#if kam === 'pripomienka'}
        <RozpoznanaPripomienka bind:this={rozpoznane} text={riadok} clenovia={clenovia.hodnota} ulozene={poUlozeni} otvorit />
      {:else if kam === 'den'}
        <RozpoznanyDen bind:this={rozpoznane} text={riadok} {krajina} ulozene={poUlozeni} otvorit />
      {:else if kam === 'vydavok' && zdroj.nacitane}
        <RozpoznanyVydavok bind:this={rozpoznane} text={riadok} {zdroj} zapisy={zapisy.hodnota ?? []} {dnes} ulozene={poUlozeni} otvorit />
      {:else if kam === 'nakup' && veci.length > 0}
        <p class="male veci" aria-live="polite">{ntxt().rychly.veci(veci.length)}: {nazvyVeci}</p>
      {:else if kam === 'napad'}
        <Podobne text={textNapadu(text, vzhlad.teraz.jazyk)} {napady} />
      {/if}
    </div>
  {/if}

  <div class="dole">
    <button class="tl hlavne" disabled={!text.trim()} onclick={() => void odosli()}>{ciele.length > 1 ? txt().spolocne.ulozit : txt().zapis.doPoznamok}</button>
    <button class="tl tiche" disabled={!text.trim()} onclick={() => (doplna = true)}><Ikona meno="poznamky" velkost={20} />{ntxt().rychly.doplnit}</button>
  </div>
</div>

{#if doplna}<OknoDoplnenia {text} zavri={() => (doplna = false)} doplnene={hotovo} />{/if}

<style>
  .ciele {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
    margin-top: var(--m-3);
  }
  .hore {
    display: flex;
    gap: 4px;
    align-items: flex-start;
    justify-content: flex-end;
  }
  fieldset {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  label {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: var(--dotyk);
    max-width: 100%;
    padding: 4px 14px 4px 11px;
    border: 2px solid transparent;
    border-radius: 999px;
    background: var(--stlacene);
    font-size: var(--p-2);
    font-weight: 550;
    line-height: 1.15;
    cursor: pointer;
  }
  label span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .vybrane {
    border-color: var(--pero);
    background: var(--pero-jemne);
    color: var(--pero);
    font-weight: 620;
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 1px;
  }
  /* Štítky modulov majú vlastnú plochu na obrazovke; v okne ju netreba. */
  .rozpoznane > :global(.stitky),
  .rozpoznane > :global(.podobne) {
    max-height: none;
    padding: 0;
  }
  .rozpoznane:empty {
    display: none;
  }
  .veci {
    overflow-wrap: anywhere;
  }
  .dole {
    display: grid;
    gap: 4px;
  }
  .hlavne {
    min-height: 52px;
  }
</style>
