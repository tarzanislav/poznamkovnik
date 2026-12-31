<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Otvorená poznámka: názov, text, fotky a nástroje. Všetko sa ukladá samo. -->
<script lang="ts">
  import type { Napad, Okruh, OtvorenaPoznamka, Poznamka, Poznamky, Stitok, Zosit } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { jadro, kodChyby, skus } from '../../lib/app.svelte'
  import { kedy } from '../../lib/cas'
  import { cesta, chod, vymen } from '../../lib/cesta.svelte'
  import { textyDlazdic } from '../../lib/dlazdice'
  import { sledujListu } from '../../lib/lista.svelte'
  import { jeOkno, pocas, strazCinnost } from '../../lib/pokoj'
  import { strazRozpisane } from '../../lib/rozpisane'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam, oznamChybu, oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { platforma } from '../../platforma'
  import { rastie } from '../../lib/rastie'
  import Ikona from '../../prvky/Ikona.svelte'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import type { MenoIkony } from '../../prvky/ikony'
  import Menu, { type PolozkaMenu } from '../../prvky/Menu.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import type { Nastroj, StavNastrojov } from './editor/Editor.svelte'
  import { obrazky, zoSchranky } from './fotky'
  import { nacitajFotky, nacitajPridanie } from './fotky/nacitaj'
  import { vezmiPrijate } from './fotky/prijate'
  import { nahlad, nazovZosita } from './logika'
  import OknoKomu from './OknoKomu.svelte'
  import OknoStitkov from './OknoStitkov.svelte'

  let {
    id: idZAdresy,
    nova: novaZAdresy,
    zosity,
    stitky,
    dozadu,
    zmaz,
  }: {
    id: string
    nova: boolean
    zosity: readonly Zosit[]
    stitky: readonly Stitok[]
    dozadu: () => void
    zmaz: (p: Poznamka) => void
  } = $props()

  // Komponent patrí jednej poznámke a pri inej vznikne nový. Vlastnosti sa však pri odchode už čítajú
  // z novej adresy, preto si id odložíme – inak by sa pri zatváraní pracovalo s cudzou poznámkou.
  // svelte-ignore state_referenced_locally
  const id = idZAdresy
  // svelte-ignore state_referenced_locally
  const nova = novaZAdresy

  // Poznámka môže byť moja alebo rodinná.
  const priestory = sleduj(() => jadro().priestory)
  const moja = sleduj<Poznamka | undefined>(() => priestory.hodnota?.[0]?.poznamky.jedna(id))
  const ina = sleduj<Poznamka | undefined>(() => priestory.hodnota?.[1]?.poznamky.jedna(id))
  const poznamka = $derived(moja.hodnota ?? ina.hodnota)
  const hladaSa = $derived(!poznamka && !(moja.nacitane && ina.nacitane))
  const kde = $derived<Poznamky | undefined>(poznamka ? jadro().priestor(poznamka.priestor)?.poznamky : undefined)
  const rodina = sleduj(() => jadro().rodina.priestor)
  const infoRodiny = sleduj(() => rodina.hodnota?.info)
  const jeRodinna = $derived(!!poznamka && poznamka.priestor === rodina.hodnota?.info.hodnota().id)

  let otvorena = $state.raw<OtvorenaPoznamka>()
  /** `obsah`: text v zariadení chýba, jadro si ho pýta znova zo servera. */
  let chybaOtvorenia = $state<'obsah' | 'ina'>()
  let lenCitanie = $state(false)
  let nastroje = $state.raw<StavNastrojov>()
  let editor = $state<{ pouzi: (n: Nastroj) => void; zaostri: () => void }>()
  let oknoStitkov = $state(false)
  let oknoKomu = $state(false)
  /** Koľko fotiek sa ešte pridáva. */
  let pridavaSa = $state(0)
  /** Človek drží nad poznámkou súbor. */
  let taha = $state(false)
  /** Názov poznámky, na ktorú sa má pripomenúť. */
  let pripomina = $state<string>()
  /** Otvorené okno na nový odkaz. */
  let pridavaOdkaz = $state(false)
  const lista = sledujListu()
  /** Lístok na ploche má len aplikácia vo Windows. */
  let listky = $state.raw<typeof import('../windows/listky.svelte')>()
  if (__WINDOWS__) void import('../windows/nacitaj').then((m) => m.nacitajListky()).then((m) => (listky = m), () => {})
  const dotykom = matchMedia('(pointer: coarse)').matches
  let cast: HTMLDivElement
  /** Nápad, z ktorého poznámka vznikla; odkaz naň má len nápad, poznámka o ňom nevie. */
  const napady = sleduj<readonly Napad[]>(() => (lista.zapnuty('napady') ? jadro().sukromny?.napady.vsetky : undefined))
  const zNapadu = $derived(napady.hodnota?.find((n) => n.poznamka_id === id))
  let vyberFotky: HTMLInputElement
  let fotoaparat: HTMLInputElement

  const cakajuce = sleduj(() => otvorena?.cakajuceZmeny)
  // Editor je najväčšia časť aplikácie, preto sa sťahuje až pri prvej poznámke.
  const modulEditora = import('./editor/Editor.svelte')

  // ── otvorenie a zatvorenie ──
  const zije = $derived(!!poznamka && poznamka.zmazane === undefined)
  const spojenie = sleduj(() => jadro().synchronizacia.stav)
  /** Keď chýbajúci text príde zo servera, zmení sa záznam poznámky a otvorí sa sama. */
  let znova = $state(0)
  /** Rad zo servera je prečítaný a text v ňom nebol. */
  const textNikde = $derived(chybaOtvorenia === 'obsah' && spojenie.hodnota?.stav === 'synchronizovane')
  $effect(() => {
    void poznamka
    untrack(() => chybaOtvorenia === 'obsah' && znova++)
  })
  $effect(() => {
    void znova
    const kniha = zije ? untrack(() => kde) : undefined
    if (!kniha) return
    let plati = true
    let moje: OtvorenaPoznamka | undefined
    kniha.otvor(id).then(
      (o) => {
        if (!plati) return void o.zatvor()
        moje = o
        otvorena = o
        chybaOtvorenia = undefined
      },
      (chyba) => plati && (chybaOtvorenia = kodChyby(chyba) === 'offline' ? 'obsah' : 'ina'),
    )
    return () => {
      plati = false
      otvorena = undefined
      // Text, ktorý sa nedal zapísať, drží jadro v pamäti; človek o tom musí vedieť.
      void moje?.zatvor().catch((chyba) => kodChyby(chyba) !== 'zrusene' && oznamChybu(txt().editor.neulozena))
    }
  })

  // ── názov ──
  let nazov = $state('')
  let zmeneny = false
  let casovac: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const zJadra = poznamka?.nazov ?? ''
    if (!zmeneny) nazov = zJadra
  })
  async function ulozNazov() {
    clearTimeout(casovac)
    if (!zmeneny || !kde) return
    zmeneny = false
    const co = nazov.replace(/\s*\n\s*/g, ' ').trim()
    if (co !== poznamka?.nazov) await kde.uprav(id, { nazov: co })
  }
  function pisanyNazov() {
    zmeneny = true
    clearTimeout(casovac)
    casovac = setTimeout(() => void skus(ulozNazov), 500)
  }

  $effect(() => strazCinnost(() => (cakajuce.hodnota ?? 0) > 0 && 'ukladanie'))
  // Pred obnovou stránky a pri odchode sa dopíše názov; text ukladá jadro pri každej zmene.
  $effect(() => strazRozpisane(ulozNazov))
  $effect(() => () => {
    void skus(ulozNazov)
    const p = untrack(() => poznamka)
    const kniha = untrack(() => kde)
    // Nová poznámka, do ktorej nič nepribudlo, po sebe nenechá prázdny riadok. Fotky sa pridávajú aj po odchode,
    // preto sa až po nich vie, či je prázdna.
    if (!(nova || zdielane) || !p || !kniha || p.zmazane || nazov.trim()) return
    void radFotiek
      .then(async () => {
        const teraz = await kniha.jedna(id).pripravene()
        if (teraz && !teraz.zmazane && teraz.prilohy.length === 0 && !teraz.odkazy && !(await kniha.text(id)).trim()) await kniha.zmaz(id)
      })
      .catch(() => {})
  })

  let zaostrene = false
  $effect(() => {
    if (!nova || !editor || !nastroje || zaostrene) return
    zaostrene = true
    editor.zaostri()
  })

  // ── úkony ──
  async function posli() {
    if (!poznamka || !kde) return
    const text = [poznamka.nazov, await kde.text(id)].filter(Boolean).join('\n\n')
    const v = await platforma.zdielaj({ nazov: poznamka.nazov, text })
    if (v === 'nejde') await kopiruj()
  }
  async function kopiruj() {
    if (!poznamka || !kde) return
    const text = [poznamka.nazov, await kde.text(id)].filter(Boolean).join('\n\n')
    if ((await platforma.skopiruj(text)) === 'hotovo') oznam(txt().spolocne.skopirovane)
    else oznamChybu()
  }
  /** Komu poznámku ukázať. Zmena je kópia do iného priestoru alebo okruhu, preto má poznámka potom nové Id. */
  async function presun(komu: 'ja' | Okruh) {
    const ciel = komu === 'ja' ? jadro().sukromny : rodina.hodnota
    if (!ciel || !kde || !poznamka) return
    const predtym = { priestor: poznamka.priestor, ...(jeRodinna ? { okruh: poznamka.okruh } : {}) }
    await skus(ulozNazov)
    const noveId = await skus(() => kde!.presun(id, { priestor: ciel.info.hodnota().id, ...(komu === 'ja' ? {} : { okruh: komu }) }))
    if (!noveId) return
    listky?.presunuty(id, noveId)
    vymen('poznamky', noveId)
    const t = txt().editor
    const vrat = async () => {
      const spat = await ciel.poznamky.presun(noveId, predtym)
      listky?.presunuty(noveId, spat)
      if (cesta.teraz.casti[0] === noveId) vymen('poznamky', spat)
    }
    oznamSoSpat(komu === 'ja' ? t.zRodinyHotovo : komu === 'dospeli' ? t.doDospelychHotovo : t.doRodinyHotovo, { vrat }, 'pridane')
  }
  // Fotky, s ktorými túto poznámku založilo zdieľanie z inej aplikácie.
  let zdielane = false
  $effect(() => {
    const prijate = zije && !lenCitanie ? vezmiPrijate(id) : undefined
    if (!prijate) return
    zdielane = true
    untrack(() => pridajFotky(prijate))
  })
  // Čo príde, kým sa predošlé ešte pridáva, počká v rade; zahodiť to bez slova sa nesmie.
  let radFotiek: Promise<void> = Promise.resolve()
  function pridajFotky(vybrane: readonly File[] | Promise<readonly File[]>): void {
    const p = poznamka
    if (!p || lenCitanie) return
    radFotiek = radFotiek.then(() =>
      pocas('fotka', async () => {
        pridavaSa = 1
        await skus(async () => {
          const subory = await vybrane
          if (subory.length === 0) return
          pridavaSa = subory.length
          // Počet fotiek sa medzitým zmenil; poznámka však ostáva tá, do ktorej ich človek dal.
          const teraz = poznamka?.id === p.id ? poznamka : p
          await (await nacitajPridanie())(subory, teraz, (n) => (pridavaSa = n))
        })
        pridavaSa = 0
      }),
    )
  }
  function vybrane(e: Event) {
    const pole = e.currentTarget as HTMLInputElement
    const subory = [...(pole.files ?? [])]
    pole.value = ''
    pridajFotky(subory)
  }
  /** Ctrl + V: aj keď človek do textu ešte neťukol. Pole v inom mieste aplikácie si vloženie nechá. */
  function vlozene(e: ClipboardEvent) {
    const kam = e.target as Element
    if (!zije || lenCitanie || jeOkno() || !(kam === document.body || cast.contains(kam))) return
    const subory = zoSchranky(e.clipboardData)
    if (subory.length === 0) return
    e.preventDefault()
    e.stopPropagation()
    pridajFotky(subory)
  }
  const nesieSubor = (e: DragEvent) => e.dataTransfer?.types.includes('Files') === true
  function nadPoznamkou(e: DragEvent) {
    if (!nesieSubor(e)) return
    // Bez toho by prehliadač súbor otvoril namiesto aplikácie.
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer) e.dataTransfer.dropEffect = lenCitanie ? 'none' : 'copy'
    taha = !lenCitanie
  }
  function pustene(e: DragEvent) {
    taha = false
    if (!nesieSubor(e)) return
    e.preventDefault()
    e.stopPropagation()
    const subory = [...(e.dataTransfer?.files ?? [])]
    pridajFotky(obrazky(subory).length > 0 ? obrazky(subory) : subory)
  }

  const menu = $derived.by((): readonly PolozkaMenu[] => {
    if (!poznamka) return []
    const p = poznamka
    const t = txt().editor
    const zmazat: PolozkaMenu = { text: txt().spolocne.zmazat, ikona: 'kos', nebezpecne: true, akcia: () => zmaz(p) }
    // Bez textu by sa skopíroval, poslal alebo rodine ukázal len názov. Zmazať sa dá, až keď je isté, že text nemá ani server.
    if (chybaOtvorenia === 'obsah') return textNikde ? [zmazat] : []
    const v: PolozkaMenu[] = lenCitanie ? [] : [{ text: t.fotka, ikona: 'obrazok', akcia: () => vyberFotky.click() }]
    // Výber súboru na Androide fotoaparát už neponúka, preto má vlastnú položku. Na počítači by otvorila to isté okno.
    if (!lenCitanie && dotykom) v.unshift({ text: t.odfotit, ikona: 'fotka', akcia: () => fotoaparat.click() })
    if (!lenCitanie) v.push({ text: textyDlazdic(vzhlad.teraz.jazyk).pridatOdkaz, ikona: 'odkaz', akcia: () => (pridavaOdkaz = true) })
    if (rodina.hodnota && jadro().sukromny) {
      const lenDospeli = jeRodinna && p.okruh === 'dospeli'
      if (!jeRodinna || lenDospeli) v.push({ text: lenDospeli ? t.zDospelych : t.doRodiny, ikona: 'rodina', akcia: () => void presun('vsetci') })
      // Kto kľúč dospelých nemá (dieťa), tomu sa táto voľba ani neukáže.
      if (!lenDospeli && infoRodiny.hodnota?.okruhy.includes('dospeli')) v.push({ text: t.doDospelych, ikona: 'zamok', akcia: () => void presun('dospeli') })
      if (jeRodinna) v.push({ text: t.zRodiny, ikona: 'clovek', akcia: () => void presun('ja') })
    }
    if (lista.zapnuty('nastenka')) v.push({ text: txt().moduly.pripnutNaNastenku, ikona: 'nastenka', akcia: () => void import('../nastenka/nacitaj').then((m) => m.nacitajUkony()).then((m) => m.pripni(p, 'poznamka')) })
    if (listky) v.push(listky.polozkaMenu('poznamka', id))
    if (lista.zapnuty('pripomienky')) v.push({ text: txt().zapis.pripomenut, ikona: 'pripomienky', akcia: () => (pripomina = nazov.trim() || nahlad(p, txt()).nazov) })
    if (platforma.vieZdielat) v.push({ text: t.zdielat, ikona: 'zdielat', akcia: () => void posli() })
    v.push({ text: t.kopirovat, ikona: 'poznamky', akcia: () => void kopiruj() })
    v.push(zmazat)
    return v
  })

  /** Komu sa poznámka ukazuje; bez rodiny sa o tom nehovorí. */
  const komu = $derived<'ja' | Okruh>(jeRodinna && poznamka ? poznamka.okruh : 'ja')
  const zositPoznamky = $derived(zosity.find((z) => z.id === poznamka?.zosit))
  const stitkyPoznamky = $derived(stitky.filter((s) => poznamka?.stitky.includes(s.id)))
  /** Štítky sa zakladajú v tom istom priestore ako poznámka. */
  const stitkyPriestoru = $derived(stitky.filter((s) => s.priestor === poznamka?.priestor))

  const nastrojov = $derived.by((): readonly { id: Nastroj; ikona: MenoIkony; text: string; zapnute?: boolean; vypnute?: boolean }[] => {
    const s = nastroje
    const t = txt().editor
    if (!s) return []
    return [
      { id: 'krokSpat', ikona: 'krokSpat', text: t.krokSpat, vypnute: !s.krokSpat },
      { id: 'uloha', ikona: 'ulohy', text: t.ulohy, zapnute: s.druh === 'uloha' },
      { id: 'bod', ikona: 'odrazky', text: t.odrazky, zapnute: s.druh === 'bod' },
      { id: 'cislo', ikona: 'cisla', text: t.cisla, zapnute: s.druh === 'cislo' },
      { id: 'nadpis', ikona: 'nadpis', text: t.nadpis, zapnute: s.druh === 'nadpis' },
      { id: 'tucne', ikona: 'tucne', text: t.tucne, zapnute: s.tucne },
      { id: 'kurziva', ikona: 'kurziva', text: t.kurziva, zapnute: s.kurziva },
      ...(s.vZozname
        ? [
            { id: 'predsadit' as const, ikona: 'predsadit' as const, text: t.predsadit },
            { id: 'odsadit' as const, ikona: 'odsadit' as const, text: t.odsadit },
          ]
        : []),
      { id: 'krokZnova', ikona: 'krokZnova', text: t.krokZnova, vypnute: !s.krokZnova },
    ]
  })
</script>

<svelte:document onpastecapture={vlozene} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="detail"
  class:taha
  bind:this={cast}
  ondragovercapture={nadPoznamkou}
  ondragleave={(e) => !cast.contains(e.relatedTarget as Node | null) && (taha = false)}
  ondropcapture={pustene}
  role="region" aria-label={nazov.trim() || (poznamka ? nahlad(poznamka, txt()).nazov : txt().poznamky.bezNazvu)}
  data-zaciatok
>
  <!-- Na telefóne je zoznam aj s nadpisom stránky skrytý; čítačka sa podľa nadpisu dozvie, kde je. -->
  <h1 class="len-citacka len-telefon">{nazov.trim() || (poznamka ? nahlad(poznamka, txt()).nazov : txt().poznamky.bezNazvu)}</h1>
  <header class="horna">
    <button class="tl-ikona dozadu" aria-label={txt().spolocne.spat} onclick={dozadu}><Ikona meno="dozadu" /></button>
    {#if poznamka}
      <button class="zaradenie" onclick={() => (oknoStitkov = true)}>
        <Ikona meno="zosit" velkost={20} />
        <span>{[zositPoznamky ? nazovZosita(zositPoznamky, txt()) : txt().poznamky.bezZosita, ...stitkyPoznamky.map((s) => s.nazov)].join(', ')}</span>
      </button>
      <button
        class="tl-ikona pripnut"
        aria-pressed={!!poznamka.pripnuta}
        aria-label={poznamka.pripnuta ? txt().editor.odopnut : txt().editor.pripnut}
        onclick={() => skus(() => kde!.uprav(id, { pripnuta: !poznamka.pripnuta }))}><Ikona meno={poznamka.pripnuta ? 'pripnute' : 'pripnut'} /></button
      >
      {#if menu.length > 0}<Menu popis={txt().spolocne.viac} polozky={menu} />{/if}
    {/if}
  </header>

  {#if poznamka && zije}
    <div class="papier">
      <div class="harok">
        {#if lenCitanie}<p class="oznam"><Ikona meno="info" velkost={22} />{txt().editor.lenNaCitanie}</p>{/if}
        <textarea
          class="nazov"
          rows="1"
          data-uklada-sa
          bind:value={nazov}
          use:rastie={nazov}
          placeholder={txt().editor.nazov}
          aria-label={txt().editor.nazov}
          readonly={lenCitanie || chybaOtvorenia === 'obsah'}
          maxlength="300"
          enterkeyhint="next"
          oninput={pisanyNazov}
          onblur={() => skus(ulozNazov)}
          onkeydown={(e) => {
            if (e.key === 'Enter' && !e.isComposing) {
              e.preventDefault()
              editor?.zaostri()
            }
          }}></textarea>
        <p class="upravene male">
          {#if rodina.hodnota && jadro().sukromny}
            <button class="komu" onclick={() => (oknoKomu = true)}
              ><Ikona meno={komu === 'ja' ? 'clovek' : 'rodina'} velkost={18} />{komu === 'ja' ? txt().nakupy.lenJa : komu === 'dospeli' ? txt().poznamky.lenDospeli : txt().poznamky.rodinne}<Ikona meno="nadol" velkost={16} /></button
            >
          {:else if jeRodinna}<Ikona meno="rodina" velkost={17} />{txt().poznamky.rodinne}.{/if}
          {txt().editor.upravene(kedy(poznamka.upravene, Date.now(), txt()))}
          {#if zNapadu}<button class="zNapadu" onclick={() => chod('napady', zNapadu!.id)}><Ikona meno="ziarovka" velkost={18} />{txt().editor.zNapadu}</button>{/if}
        </p>

        {#if poznamka.prilohy.length > 0}
          <div class="fotky">
            {#await nacitajFotky() then Fotky}<Fotky {poznamka} rodinna={jeRodinna} mozeMenit={!lenCitanie} />{:catch}<p class="male tlmene">{txt().editor.fotkaNadpis}</p>{/await}
          </div>
        {/if}
        {#if poznamka.odkazy || pridavaOdkaz}
          {#await import('./odkazy/Odkazy.svelte') then { default: Odkazy }}<div class="odkazy"><Odkazy {poznamka} mozeMenit={!lenCitanie} pridava={pridavaOdkaz} dopridane={() => (pridavaOdkaz = false)} /></div>{/await}
        {/if}
        {#if pridavaSa > 0}<p class="oznam" role="status"><Ikona meno="obrazok" velkost={22} />{txt().editor.pridavaSaFotka(pridavaSa)}</p>{/if}

        {#if chybaOtvorenia === 'obsah'}
          <p class="oznam" role="status"><Ikona meno="info" velkost={22} />{textNikde ? txt().editor.textNikde : txt().editor.textChyba}</p>
        {:else if chybaOtvorenia}
          <p class="oznam">{txt().editor.neotvorilaSa}</p>
        {:else if otvorena}
          {#await modulEditora then { default: Editor }}
            {#key otvorena}
              <Editor bind:this={editor} {otvorena} nastroje={(s) => (nastroje = s)} lenCitanie={(a) => (lenCitanie = a)} />
            {/key}
          {/await}
        {:else}
          <p class="otvara tlmene" aria-live="polite">{txt().editor.otvaraSa}</p>
        {/if}
      </div>
    </div>

    {#if (cakajuce.hodnota ?? 0) > 0}
      <button class="cakajuce" onclick={() => otvorena?.pouziCakajuce()}>{txt().editor.cakajuce(cakajuce.hodnota ?? 0)}<b>{txt().editor.ukazat}</b></button>
    {/if}

    {#if !lenCitanie && nastrojov.length > 0}
      <div class="nastroje" role="group" aria-label={txt().editor.nastroje}>
        {#each nastrojov as n (n.id)}
          <button
            class="tl-ikona"
            aria-label={n.text}
            title={n.text}
            aria-pressed={n.zapnute}
            disabled={n.vypnute}
            onpointerdown={(e) => e.preventDefault()}
            onmousedown={(e) => e.preventDefault()}
            onclick={() => editor?.pouzi(n.id)}><Ikona meno={n.ikona} /></button
          >
        {/each}
      </div>
    {/if}
  {:else if !hladaSa}
    <Prazdne nadpis={txt().editor.niet}><button class="tl" onclick={dozadu}>{txt().spolocne.spat}</button></Prazdne>
  {/if}
</div>

<input class="len-citacka" type="file" accept="image/*" multiple tabindex="-1" aria-hidden="true" bind:this={vyberFotky} onchange={vybrane} />
<input class="len-citacka" type="file" accept="image/*" capture="environment" tabindex="-1" aria-hidden="true" bind:this={fotoaparat} onchange={vybrane} />

{#if oknoStitkov && poznamka && kde}
  <OknoStitkov {poznamka} {kde} {zosity} stitky={stitkyPriestoru} zavri={() => (oknoStitkov = false)} />
{/if}
{#if oknoKomu}
  <OknoKomu teraz={komu} dospeli={infoRodiny.hodnota?.okruhy.includes('dospeli') ?? false} zavri={() => (oknoKomu = false)} zmen={(k) => void presun(k)} />
{/if}
{#if pripomina !== undefined}
  <Lenivo nacitaj={() => import('../pripomienky/nacitaj').then((m) => m.nacitajNovu())} vlastnosti={{ text: pripomina, ciel: { druh: 'poznamka', id }, zavri: () => (pripomina = undefined) }} />
{/if}

<style>
  .detail {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--papier);
  }
  .horna {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: calc(var(--hore) + 6px) calc(6px + var(--vpravo)) 6px calc(6px + var(--vlavo));
  }
  .zaradenie {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 8px;
    min-width: 0;
    min-height: var(--dotyk);
    padding: 0 10px;
    border: 0;
    border-radius: var(--r-ovladac);
    background: none;
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 550;
    text-align: left;
  }
  .zaradenie:hover {
    background: var(--papier-2);
  }
  .zaradenie span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pripnut[aria-pressed='true'] {
    color: var(--pero);
  }
  .papier {
    flex: 1;
    min-height: 0;
    padding: 0 var(--vpravo) var(--pod-oznamom, 0px) var(--vlavo);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .harok {
    display: flex;
    flex-direction: column;
    --okraj: 48px;
    min-height: 100%;
    padding-top: var(--m-2);
    border-radius: 0;
    box-shadow: none;
  }
  .nazov {
    display: block;
    field-sizing: content;
    width: 100%;
    min-height: 2.75rem;
    padding: 0 var(--m-4) 0 calc(var(--okraj) + var(--m-2));
    border: 0;
    outline: none;
    background: none;
    color: var(--text);
    font-size: min(1.72rem, max(9.5vw, 1.2rem));
    overflow-wrap: anywhere;
    font-weight: 640;
    line-height: 1.2;
    letter-spacing: -0.018em;
    resize: none;
  }
  .nazov::placeholder {
    color: var(--text-3);
    opacity: 1;
  }
  .upravene {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    margin-bottom: var(--m-3);
    padding: 0 var(--m-4) 0 calc(var(--okraj) + var(--m-2));
    color: var(--text-3);
  }
  .komu,
  .zNapadu {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: var(--dotyk);
    margin: -8px 4px -8px -10px;
    padding: 0 10px;
    border: 0;
    border-radius: var(--r-ovladac);
    background: none;
    color: var(--pero);
    font: inherit;
    font-weight: 590;
  }
  .zNapadu {
    margin-left: 0;
  }
  .komu:hover,
  .zNapadu:hover {
    background: var(--papier-2);
  }
  .fotky,
  .odkazy {
    padding: 0 var(--m-4) var(--m-3) calc(var(--okraj) + var(--m-2));
  }
  /* Kam sa dá súbor pustiť. Slovami to netreba: prehliadač pri kurzore ukáže, že sa súbor skopíruje. */
  .taha {
    outline: 3px dashed var(--pero);
    outline-offset: -6px;
  }
  .oznam,
  .otvara {
    margin: 0 var(--m-4) var(--m-3) calc(var(--okraj) + var(--m-2));
  }
  .oznam {
    display: flex;
    gap: 10px;
    padding: 12px;
    border-radius: 8px;
    background: var(--papier-2);
    font-size: var(--p-2);
  }
  .cakajuce {
    position: absolute;
    bottom: calc(66px + var(--dole));
    left: 50%;
    display: flex;
    gap: 10px;
    align-items: center;
    min-height: var(--dotyk);
    padding: 0 16px;
    border: 0;
    border-radius: 999px;
    background: var(--text);
    color: var(--papier);
    box-shadow: var(--tien-3);
    font-size: var(--p-2);
    width: max-content;
    max-width: calc(100% - 24px);
    transform: translateX(-50%);
  }
  .nastroje {
    display: flex;
    gap: 2px;
    padding: 4px calc(8px + var(--vpravo)) calc(4px + var(--dole)) calc(8px + var(--vlavo));
    overflow-x: auto;
    border-top: 1px solid var(--linka);
    scrollbar-width: none;
  }
  .nastroje .tl-ikona[aria-pressed='true'] {
    background: var(--pero-jemne);
    color: var(--pero);
  }

  @media (max-width: 899px) {
    :global([data-klavesnica]) .nastroje {
      padding-bottom: 4px;
    }
  }
  @media (min-width: 900px) {
    .len-telefon {
      display: none;
    }
    .detail {
      overflow: hidden;
      border-radius: var(--r-harok);
      box-shadow: var(--hrana), var(--tien-1);
    }
    .dozadu {
      display: none;
    }
    .papier {
      padding: 0 0 var(--pod-oznamom, 0px);
    }
    .horna {
      padding: 6px 10px 6px calc(var(--okraj) + 2px);
      border-bottom: 0;
    }
    .harok {
      --okraj: 76px;
      max-width: 860px;
      padding-top: var(--m-3);
    }
    .nastroje {
      order: -1;
      padding: 0 8px 6px calc(76px + 4px);
      border-top: 0;
      border-bottom: 1px solid var(--linka);
    }
    .horna {
      order: -2;
      padding-left: calc(76px + 2px);
    }
  }
</style>
