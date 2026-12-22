<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pridať moje zariadenie alebo člena: ukáž kód, alebo nasnímaj kód druhej strany. -->
<script lang="ts">
  import type { Parovanie as TypParovania, UcelParovania } from '@poznamkovnik/jadro'
  import { jadro, kodChyby } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Parovanie from './Parovanie.svelte'
  import Skener from './Skener.svelte'

  let { ucel, spolocne = false, zavri }: { ucel: UcelParovania; /** Tablet v kuchyni namiesto človeka; líšia sa len vety. */ spolocne?: boolean; zavri: () => void } = $props()

  let sposob = $state<'ukaz' | 'snimaj'>('ukaz')
  let parovanie = $state.raw<TypParovania>()
  let chyba = $state('')
  let pokus = $state(0)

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
    try {
      parovanie = await jadro().ucet.prijmiQr(text, ucel)
    } catch (e) {
      const c = txt().parovanie.chyby
      const kod = kodChyby(e) ?? 'ine'
      chyba = kod in c ? c[kod as keyof typeof c] : c.ine
    }
  }

  function znova() {
    parovanie = undefined
    pokus++
  }
  function prepni(na: 'ukaz' | 'snimaj') {
    parovanie = undefined
    chyba = ''
    sposob = na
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
  {:else if sposob === 'snimaj'}
    <Skener nacitane={nasnimane} />
  {:else}
    <p class="tlmene">{txt().spolocne.nacitavaSa}…</p>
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
  .siroke {
    margin-top: var(--m-3);
  }
</style>
