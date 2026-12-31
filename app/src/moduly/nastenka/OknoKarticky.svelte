<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nová kartička z jedného poľa: čo z toho bude, sa rozozná samo a dá sa zmeniť. To isté okno mení starú. -->
<script lang="ts">
  import { type Karticka, type Novy, poradieMedzi, type Priestor, type TypKodu } from '@poznamkovnik/jadro'
  import { adresaOdkazu } from '@poznamkovnik/jadro/nastenka'
  import { untrack } from 'svelte'
  import { skus } from '../../lib/app.svelte'
  import { denSuboru } from '../../lib/cas'
  import { nazovDlazdice, odkazZTextu } from '../../lib/dlazdice'
  import { rastie } from '../../lib/rastie'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import Symbol from '../../prvky/Symbol.svelte'
  import VyberFarby from '../../prvky/VyberFarby.svelte'
  import VyberSymbolu from '../../prvky/VyberSymbolu.svelte'
  import { mriezkaQr } from '../rodina/qr'
  import Skener from '../rodina/Skener.svelte'
  import { ciary, typKodu } from './kody'
  import { castiOznamu, type DruhZapisu, druhZapisu, inaFarba, menoWifi, symbolKodu, VZHLAD_VECI } from './logika'
  import { natxt } from './texty.svelte'
  import { pridajKarticku } from './ukony'

  let { priestor, nastenka, karticka, najvyssie, zVeci, zFotky, zPochvaly, zVyzvy, otvorVec, zavri }: { priestor: Priestor; nastenka: string; /** Chýba pri novej. */ karticka?: Karticka | undefined; /** Poradie prvej kartičky. */ najvyssie: string | undefined; zVeci: () => void; zFotky: (subor: File) => void; /** Len na spoločnej, keď je v rodine aj niekto ďalší. */ zPochvaly?: (() => void) | undefined; zVyzvy: () => void; otvorVec: () => void; zavri: () => void } = $props()

  const stara = untrack(() => karticka)
  let text = $state(stara?.druh === 'odkaz' ? stara.adresa! : stara?.druh === 'kod' ? (stara.text ?? '') : [stara?.nazov, stara?.text].filter(Boolean).join('\n'))
  let nazov = $state(stara && stara.druh !== 'oznam' ? stara.nazov : '')
  let dokedy = $state(stara?.do ?? '')
  let symbol = $state(stara?.symbol)
  let farba = $state(stara?.farba)
  const navrhFarby = inaFarba(undefined)
  let zvolene = $state<DruhZapisu>()
  let naskenovany = $state<TypKodu>()
  let skenuje = $state(false)
  let vzhladOtvoreny = $state(false)
  let chyba = $state('')
  let pole = $state<HTMLTextAreaElement>()
  $effect(() => {
    if (!stara) untrack(() => pole?.focus())
  })

  const jeVec = stara?.druh === 'vec'
  /** Výber súboru na Androide fotoaparát už neponúka, preto sa v telefóne vyberá medzi dvoma; v počítači sa otvorí rovno výber. */
  const dotykom = matchMedia('(pointer: coarse)').matches
  let foti = $state(false)
  let vyber = $state<HTMLInputElement>()
  let fotoaparat = $state<HTMLInputElement>()
  function vybrana(e: Event) {
    const poleSuboru = e.currentTarget as HTMLInputElement
    const subor = poleSuboru.files?.[0]
    poleSuboru.value = ''
    if (subor) zFotky(subor)
  }
  const druh = $derived<DruhZapisu>(stara && stara.druh !== 'vec' && stara.druh !== 'pochvala' && stara.druh !== 'vyzva' ? stara.druh : (zvolene ?? druhZapisu(text, naskenovany !== undefined)))
  const typ = $derived<TypKodu>(naskenovany ?? (stara?.druh === 'kod' && stara.text === text.trim() ? stara.typ_kodu! : typKodu(text)))
  const odkaz = $derived(druh === 'odkaz' ? odkazZTextu(nazovDlazdice(nazov) && adresaOdkazu(text) ? `${nazov} ${adresaOdkazu(text)}` : text) : undefined)
  const navrh = $derived(jeVec ? VZHLAD_VECI[stara.vec_druh!] : odkaz ? odkaz : druh === 'kod' ? { symbol: symbolKodu(text, typ), farba: 4 } : { symbol: undefined, farba: navrhFarby })
  const terajsi = $derived(symbol ?? navrh.symbol)
  const terajsia = $derived(farba ?? navrh.farba)
  const nahradnyNazov = $derived(odkaz?.nazov ?? (druh === 'kod' ? (menoWifi(text) ?? natxt().druhy.kod) : ''))

  function precitane(co: string, format: string) {
    skenuje = false
    text = co
    // Stránku z QR kódu si človek chce otvoriť, všetko ostatné zasa ukázať ako kód.
    if (druhZapisu(co) === 'odkaz') return
    naskenovany = ({ ean_13: 'ean13', ean_8: 'ean8', code_128: 'code128' } as Record<string, TypKodu>)[format] ?? 'qr'
  }

  /** `undefined`: ešte to nie je hotové, človek vie prečo. */
  function zloz(): Partial<Novy<Karticka>> | undefined {
    const spolocne = { symbol: terajsi, farba: terajsia, do: dokedy || undefined }
    if (jeVec) return { ...spolocne, nazov: nazovDlazdice(nazov) }
    const t = text.trim()
    if (!t) return undefined
    if (druh === 'odkaz') {
      if (!odkaz) return void (chyba = natxt().zlaAdresa)
      return { druh, ...spolocne, adresa: odkaz.adresa, nazov: nazovDlazdice(nazov) || odkaz.nazov }
    }
    if (druh === 'kod') {
      if (typ !== 'qr' && !ciary(t, typ)) return void (chyba = natxt().zlyKod)
      if (typ === 'qr' && !mriezkaQr(t)) return void (chyba = natxt().dlhyKod)
      return { druh, ...spolocne, text: t, typ_kodu: typ, nazov: nazovDlazdice(nazov) }
    }
    const casti = castiOznamu(t)
    return { druh, ...spolocne, nazov: casti.nazov, text: casti.text || undefined }
  }
  async function uloz(e: Event) {
    e.preventDefault()
    const co = zloz()
    if (!co) return
    zavri()
    if (stara) {
      // Vyprázdnené pole sa musí zapísať, chýbajúce by ostalo po starom.
      const { druh: _, ...zmena } = co
      return void (await skus(() => priestor.nastenky.karticky.uprav(stara.id, Object.fromEntries(Object.entries(zmena).map(([k, h]) => [k, h ?? null])) as never)))
    }
    const bez = Object.fromEntries(Object.entries(co).filter(([, h]) => h !== undefined))
    await pridajKarticku(priestor, nastenka, bez as never)
  }
  async function odober() {
    const id = stara!.id
    zavri()
    const spat = await skus(() => priestor.nastenky.karticky.zmaz(id))
    if (spat) oznamSoSpat(natxt().odobrata, spat, 'zmazane')
  }
  async function navrch() {
    const id = stara!.id
    zavri()
    await skus(() => priestor.nastenky.karticky.uprav(id, { poradie: poradieMedzi(najvyssie) }))
  }
</script>

<Okno nadpis={stara ? stara.nazov || (stara.fotka ? natxt().fotka : natxt().nastenka) : foti ? natxt().fotka : natxt().nova} {zavri}>
  <form onsubmit={uloz}>
    {#if skenuje}
      <Skener nacitane={precitane} prijmi={() => true} ciarove />
      <button class="tl" type="button" onclick={() => (skenuje = false)}>{txt().spolocne.spat}</button>
    {:else if foti}
      <div class="odkial foti">
        <button class="tl hlavne" type="button" onclick={() => fotoaparat?.click()}><Ikona meno="fotka" velkost={22} />{txt().editor.odfotit}</button>
        <button class="tl" type="button" onclick={() => vyber?.click()}><Ikona meno="obrazok" velkost={22} />{natxt().vybratFotku}</button>
      </div>
      <button class="tl" type="button" onclick={() => (foti = false)}>{txt().spolocne.spat}</button>
    {:else}
      {#if !jeVec}
        <textarea class="pole" rows="2" bind:this={pole} bind:value={text} use:rastie={text} oninput={() => ((chyba = ''), (naskenovany = undefined))} maxlength="2000" placeholder={natxt().pole} aria-label={natxt().pole}></textarea>
        {#if chyba}<p class="chyba" role="alert">{chyba}</p>{/if}
      {/if}
      {#if !stara && !text.trim()}
        <div class="odkial">
          <button class="tl" type="button" onclick={() => (dotykom ? (foti = true) : vyber?.click())}><Ikona meno="fotka" velkost={22} />{natxt().fotka}</button>
          <button class="tl" type="button" onclick={() => (skenuje = true)}><Ikona meno="qr" velkost={22} />{natxt().naskenovat}</button>
          <button class="tl" type="button" onclick={zVeci}><Ikona meno="pripnut" velkost={22} />{natxt().zVeci}</button>
          <button class="tl" type="button" onclick={zVyzvy}><Ikona meno="hviezda" velkost={22} />{natxt().vyzva}</button>
          {#if zPochvaly}<button class="tl" type="button" onclick={zPochvaly}><Ikona meno="srdce" velkost={22} />{natxt().pochvala.nadpis}</button>{/if}
        </div>
      {:else}
        {#if !stara}
          <Segment popis={natxt().coToBude} hodnota={druh} zmena={(d) => ((zvolene = d), (chyba = ''))} moznosti={(['oznam', 'odkaz', 'kod'] as const).map((id) => ({ id, text: natxt().druhy[id] }))} />
        {/if}
        {#if druh !== 'oznam' || jeVec}
          <label><span class="popis-pola">{natxt().nazov}</span><input class="pole" bind:value={nazov} maxlength="120" placeholder={nahradnyNazov} autocomplete="off" /></label>
        {/if}
        <div class="vedla">
          <button class="tl vzhlad" type="button" aria-expanded={vzhladOtvoreny} onclick={() => (vzhladOtvoreny = !vzhladOtvoreny)}>
            <span class="vzorka pastel{terajsia}">{#if terajsi}<Symbol meno={terajsi} farba={terajsia} />{/if}</span>{natxt().vzhlad}
          </button>
          <label class="do"><span class="popis-pola">{natxt().do}</span><input class="pole" type="date" bind:value={dokedy} min={stara ? undefined : denSuboru(new Date())} /></label>
        </div>
        {#if vzhladOtvoreny}
          <VyberSymbolu symbol={terajsi} farba={terajsia} popis={natxt().symbol} zmena={(s) => (symbol = s)} />
          <VyberFarby pastel farba={terajsia} zmena={(f) => (farba = f)} />
        {/if}
        <button class="tl hlavne">{txt().spolocne.ulozit}</button>
        {#if stara}
          <div class="odkial">
            {#if stara.fotka}<button class="tl" type="button" onclick={() => (otvorVec(), zavri())}><Ikona meno="poznamky" velkost={20} />{natxt().otvoritPoznamku}</button>{/if}
            {#if stara.poradie !== najvyssie}<button class="tl" type="button" onclick={() => void navrch()}><Ikona meno="nahor" velkost={20} />{natxt().navrch}</button>{/if}
            <button class="tl" type="button" onclick={() => void odober()}><Ikona meno="kos" velkost={20} />{natxt().odobrat}</button>
          </div>
        {/if}
      {/if}
    {/if}
  </form>
  {#if !stara}
    <input class="len-citacka" type="file" accept="image/*" tabindex="-1" aria-hidden="true" bind:this={vyber} onchange={vybrana} />
    {#if dotykom}<input class="len-citacka" type="file" accept="image/*" capture="environment" tabindex="-1" aria-hidden="true" bind:this={fotoaparat} onchange={vybrana} />{/if}
  {/if}
</Okno>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
  }
  label {
    display: grid;
    gap: 4px;
    min-width: 0;
  }
  textarea {
    display: block;
    min-height: 76px;
    max-height: 34dvh;
    line-height: 1.4;
    resize: none;
  }
  .odkial,
  .vedla {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 10px;
  }
  .odkial {
    align-items: stretch;
  }
  .odkial > *,
  .vedla > * {
    flex: 1 1 9.5rem;
    min-width: 0;
  }
  /* „Сфотографировать“ sa pri dvojnásobnom písme na úzkom telefóne inak nezmestí. */
  .foti:lang(ru) .tl {
    font-size: min(1em, 6.5vw);
  }
  /* Pole s dátumom má v Chrome vlastnú najmenšiu šírku a na úzkom telefóne by vyčnievalo. */
  .do input {
    width: 100%;
    min-width: 0;
  }
  .vzhlad {
    justify-content: start;
    min-height: 54px;
  }
  .vzorka {
    display: block;
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 9px;
    background: var(--f-listok);
    box-shadow: inset 0 0 0 1px var(--linka);
  }
  .chyba {
    margin: 0;
    color: var(--chyba);
  }
</style>
