<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pridať moje zariadenie alebo člena: ukáž kód, alebo nasnímaj kód druhej strany. -->
<script lang="ts">
  import type { Parovanie as TypParovania, UcelParovania } from '@poznamkovnik/jadro'
  import { jadro, kodChyby } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import { cestaStranky } from '../../texty/jazyky'
  import Parovanie from './Parovanie.svelte'
  import Skener from './Skener.svelte'

  let { ucel, spolocne = false, zavri }: { ucel: UcelParovania; /** Tablet v kuchyni namiesto človeka; líšia sa len vety. */ spolocne?: boolean; zavri: () => void } = $props()

  let sposob = $state<'ukaz' | 'snimaj'>('ukaz')
  let parovanie = $state.raw<TypParovania>()
  let chyba = $state('')
  let pokus = $state(0)
  /** Kód je prečítaný a čaká sa na spojenie so serverom; prázdne, keď sa nečaká. */
  let caka = $state.raw<object>()

  $effect(() => {
    void pokus
    if (sposob !== 'ukaz') return
    let plati = true
    parovanie = undefined
    chyba = ''
    jadro()
      .ucet.ukazQr(ucel)
      .then(
        (p) => (plati ? (parovanie = p) : void p.zrus()),
        (e) => plati && (chyba = kodChyby(e) === 'offline' ? txt().pripojenie.netrebaSiet : txt().spolocne.nepodariloSa),
      )
    return () => {
      plati = false
    }
  })

  async function nasnimane(text: string) {
    chyba = ''
    const toto = {}
    caka = toto
    try {
      const p = await jadro().ucet.prijmiQr(text, ucel)
      // Človek medzitým okno zavrel alebo prešiel na iný spôsob.
      if (caka !== toto) return void p.zrus()
      parovanie = p
    } catch (e) {
      if (caka !== toto) return
      const c = txt().parovanie.chyby
      const kod = kodChyby(e) ?? 'ine'
      chyba = kod in c ? c[kod as keyof typeof c] : c.ine
    }
    caka = undefined
  }
  $effect(() => () => void (caka = undefined))

  function znova() {
    parovanie = undefined
    pokus++
  }
  function prepni(na: 'ukaz' | 'snimaj') {
    parovanie = undefined
    chyba = ''
    caka = undefined
    sposob = na
  }
  /** Nový člen aplikáciu ešte nemá: pošle sa mu odkaz na stránku, kde ju nájde pre každý telefón. */
  async function posliOdkaz() {
    const text = `${txt().rodina.odkazText}\n${__STRANKA__}${cestaStranky(vzhlad.teraz.jazyk)}`
    const v = await platforma.zdielaj({ nazov: txt().aplikacia, text })
    if (v !== 'nejde') return
    if ((await platforma.skopiruj(text)) === 'hotovo') oznam(txt().rodina.odkazSkopirovany)
    else oznamChybu()
  }
  const stav = sleduj(() => parovanie?.stav)
  // Keď sa druhá strana ozve, iný spôsob už neponúkame.
  const naZaciatku = $derived(!parovanie || (parovanie.qr !== undefined && stav.hodnota?.krok === 'caka_na_druhu_stranu'))
</script>

<Okno nadpis={spolocne ? txt().rodina.pridatSpolocne : ucel === 'clen' ? txt().rodina.pridatClena : txt().rodina.pridatZariadenie} {zavri}>
  {#if spolocne && naZaciatku && !chyba}<p class="vidi">{txt().rodina.spolocneVidi}</p>{/if}
  {#if chyba}
    <div class="chyba">
      <p role="alert">{chyba}</p>
      <button class="tl" onclick={() => (sposob === 'ukaz' ? znova() : (chyba = ''))}>{txt().start.skusitZnova}</button>
    </div>
  {:else if parovanie}
    {#key parovanie}
      <Parovanie {parovanie} {ucel} navod={spolocne ? txt().rodina.pridatSpolocneText : ucel === 'clen' ? txt().rodina.pridatClenaText : txt().rodina.pridatZariadenieText} {znova} koniec={zavri} />
    {/key}
  {:else if sposob === 'snimaj' && caka === undefined}
    <Skener nacitane={nasnimane} />
  {:else}
    <p class="tlmene">{txt().spolocne.nacitavaSa}…</p>
  {/if}
  {#if naZaciatku && ucel === 'clen' && !spolocne}
    <p class="nema"><span>{txt().rodina.nemaAplikaciu}</span><button class="tl" onclick={posliOdkaz}><Ikona meno="zdielat" velkost={20} />{txt().rodina.poslatOdkaz}</button></p>
  {/if}
  {#if naZaciatku}
    <button class="tl tiche siroke" onclick={() => prepni(sposob === 'ukaz' ? 'snimaj' : 'ukaz')}>
      <Ikona meno={sposob === 'ukaz' ? 'fotka' : 'qr'} velkost={22} />{sposob === 'ukaz' ? txt().pripojenie.nasnimat : txt().pripojenie.ukazat}
    </button>
  {/if}
</Okno>

<style>
  .chyba {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
    justify-items: start;
    padding-bottom: var(--m-3);
  }
  .vidi {
    margin-bottom: var(--m-4);
    padding: 12px 14px;
    border-radius: 10px;
    background: var(--papier-2);
    font-size: var(--p-2);
    line-height: 1.45;
  }
  .nema {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px var(--m-3);
    margin-top: var(--m-4);
    padding-top: var(--m-3);
    border-top: 1px solid var(--linka);
  }
  .siroke {
    margin-top: var(--m-3);
  }
</style>
