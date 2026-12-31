<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nový recept a úprava. Ukladá sa samo aj pri odchode ktorýmkoľvek spôsobom; nič sa nepýta a prázdny recept nevznikne. -->
<script lang="ts">
  import type { NovyRecept, Recept } from '@poznamkovnik/jadro'
  import { onDestroy, untrack } from 'svelte'
  import { jadro, skus } from '../../lib/app.svelte'
  import { spat, vymen } from '../../lib/cesta.svelte'
  import { rastie } from '../../lib/rastie'
  import { strazRozpisane } from '../../lib/rozpisane'
  import { oznam, oznamSoSpat, zavriToast } from '../../lib/toasty.svelte'
  import { normalizuj } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { type Cast, CASTI, castVlastneho, sCastou, zvolenaCast } from './kategorie'
  import OknoFotky from './OknoFotky.svelte'
  import OknoVlozenia from './OknoVlozenia.svelte'
  import Porcie from './Porcie.svelte'
  import { rozoberSuroviny, textSurovin } from './suroviny'
  import { jeCelyRecept, krokyZTextu, rozdelText } from './text-receptu'
  import { rtxt } from './texty.svelte'
  import { priradId, zmenaReceptu } from './uprava'
  import type { ZdrojReceptov } from './zdroje.svelte'

  let { zdroj, recept }: { zdroj: ZdrojReceptov; /** Chýba pri novom. */ recept?: Recept } = $props()

  /** Čo mal človek pred sebou, keď začal písať, a po uložení čo má v poliach. Cudzie zmeny v ňom nie sú, inak by ich ďalšie uloženie vzalo za moje. */
  let zaklad = untrack(() => recept)
  const pred = untrack(() => recept)
  const PORCIE = 4
  let nazov = $state(untrack(() => recept?.nazov ?? ''))
  let suroviny = $state(untrack(() => (recept ? textSurovin(recept.suroviny, rtxt().jednotky, txt().kod) : '')))
  let postup = $state(untrack(() => recept?.kroky.map((k) => k.text).join('\n\n') ?? ''))
  let porcie = $state(untrack(() => recept?.porcie ?? PORCIE))
  let odkaz = $state(untrack(() => recept?.zdroj_odkaz ?? ''))
  /** Bez voľby človeka ukazuje odhad, ktorý sa mení s tým, čo píše, a nikam sa neukladá. */
  let zvolena = $state<Cast | undefined>(untrack(() => recept && zvolenaCast(recept.stitky)))
  let komu = $state<'rodina' | 'ja'>('rodina')
  let vklada = $state<'text' | 'fotka'>()
  let pole = $state<HTMLInputElement>()
  $effect(() => {
    if (!untrack(() => recept)) pole?.focus()
  })

  const prazdny = $derived([nazov, suroviny, postup, odkaz].every((x) => x.trim() === ''))
  const naVyber = $derived(!recept && zdroj.rodina !== undefined && zdroj.priestory.length > 1)

  const odhadnuta = $derived(castVlastneho({ nazov, suroviny: rozoberSuroviny(suroviny).map((s) => ({ ...s, id: '' })), stitky: [] }))

  /** Otvoriť sa smie len webová adresa. */
  const adresa = (t: string): string | undefined => (/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(t.trim()) && URL.canParse(t.trim()) ? t.trim() : undefined)

  function zPoli(): Pick<NovyRecept, 'nazov' | 'porcie' | 'suroviny' | 'kroky' | 'stitky' | 'zdroj_odkaz'> {
    const url = adresa(odkaz)
    return {
      nazov: nazov.trim() || rtxt().zapis.bezNazvu,
      porcie,
      suroviny: priradId(zaklad?.suroviny ?? [], rozoberSuroviny(suroviny), (s) => normalizuj(s.nazov)),
      kroky: priradId(zaklad?.kroky ?? [], krokyZTextu(postup).map((text): NovyRecept['kroky'][number] => ({ text })), (k) => k.text),
      stitky: sCastou(zaklad?.stitky ?? [], zvolena),
      ...(url ? { zdroj_odkaz: url } : {}),
    }
  }

  async function zapis(): Promise<void> {
    if (prazdny) return
    const nove = zPoli()
    if (!zaklad) {
      const kam = (naVyber && komu === 'ja' ? zdroj.priestory.find((p) => p !== zdroj.rodina) : zdroj.rodina) ?? jadro().sukromny!
      zaklad = await kam.recepty.vytvor({ ...nove, jedla_dna: [] })
      return
    }
    const { recepty } = jadro().priestor(zaklad.priestor)!
    const teraz = await recepty.jeden(zaklad.id).pripravene()
    // Medzitým ho niekto zmazal; čo človek napísal, sa nesmie stratiť, preto sa recept vráti.
    if (!teraz || teraz.zmazane !== undefined) await recepty.obnov(zaklad.id)
    const zmena = zmenaReceptu(zaklad, nove, teraz ?? zaklad)
    if (zmena) {
      await recepty.uprav(zaklad.id, zmena)
      zmenene = true
    }
    zaklad = { ...zaklad, zdroj_odkaz: undefined, ...nove } as Recept
  }
  let zmenene = false
  let rad: Promise<unknown> = Promise.resolve()
  /** Uloženia idú po jednom: odchod do pozadia a zavretie môžu prísť hneď za sebou a nový recept má vzniknúť raz. */
  const uloz = (): Promise<unknown> => (rad = rad.catch(() => {}).then(zapis))

  $effect(() => strazRozpisane(uloz))
  let odisiel = false
  onDestroy(() => void (odisiel || ukonci()))

  /** Uloží a pri úprave ponúkne vrátenie. */
  async function ukonci(): Promise<string | undefined> {
    odisiel = true
    if (oRozdeleni !== undefined) zavriToast(oRozdeleni)
    if ((await skus(() => uloz().then(() => true))) === undefined) return undefined
    if (zmenene && pred) {
      const [{ recepty }, moje] = [jadro().priestor(pred.priestor)!, zaklad!]
      const vrat = async () => {
        const zmena = zmenaReceptu(moje, pred, (await recepty.jeden(pred.id).pripravene()) ?? moje)
        if (zmena) await recepty.uprav(pred.id, zmena)
      }
      oznamSoSpat(rtxt().zapis.ulozene, { vrat }, 'pridane')
    }
    return zaklad?.id
  }
  async function hotovo() {
    const id = await ukonci()
    if (recept) spat('recepty', recept.id)
    else if (id) vymen('recepty', id)
    else if (prazdny) spat('recepty')
    else odisiel = false
  }

  let oRozdeleni: number | undefined
  function rozdel(text: string) {
    const r = rozdelText(text)
    vklada = undefined
    nazov = r.nazov
    suroviny = r.suroviny.join('\n')
    postup = r.kroky.join('\n\n')
    if (r.porcie) porcie = r.porcie
    if (r.odkaz) odkaz = r.odkaz
    oRozdeleni = oznam(rtxt().zapis.rozdelene, { ms: 6000 })
  }
  /** Celý recept vložený do ktoréhokoľvek poľa prázdneho formulára sa rozdelí sám. */
  function vlozene(e: ClipboardEvent) {
    const text = e.clipboardData?.getData('text/plain') ?? ''
    if (!prazdny || !jeCelyRecept(text)) return
    e.preventDefault()
    rozdel(text)
  }
</script>

<div class="posun">
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.spat} onclick={hotovo}><Ikona meno="dozadu" /></button>
    <h1>{recept ? rtxt().zapis.upravit : rtxt().zoznam.novy}</h1>
    <button class="tl hlavne" onclick={hotovo}>{txt().spolocne.hotovo}</button>
  </header>
  <form data-uklada-sa onsubmit={(e) => e.preventDefault()} onpaste={vlozene}>
    {#if !recept && prazdny}
      <div class="vlozit">
        <button type="button" class="tl" onclick={() => (vklada = 'text')}><Ikona meno="poznamky" velkost={22} />{rtxt().zapis.vlozit}</button>
        <button type="button" class="tl" onclick={() => (vklada = 'fotka')}><Ikona meno="fotka" velkost={22} />{rtxt().fotka.nadpis}</button>
      </div>
    {/if}
    <label><span class="popis-pola">{txt().spolocne.nazov}</span><input class="pole nazov" bind:this={pole} bind:value={nazov} maxlength="120" autocomplete="off" enterkeyhint="next" /></label>
    <div>
      <span class="popis-pola">{rtxt().zapis.porcie}</span>
      <Porcie {porcie} zmen={(n) => (porcie = n)} />
    </div>
    <label>
      <span class="popis-pola">{rtxt().zapis.suroviny}</span>
      <textarea class="pole" rows="6" bind:value={suroviny} use:rastie={suroviny} placeholder={rtxt().zoznam.priklad.suroviny}></textarea>
      <span class="male tlmene">{rtxt().zapis.surovinyPopis}</span>
    </label>
    <label>
      <span class="popis-pola">{rtxt().zapis.postup}</span>
      <textarea class="pole" rows="7" bind:value={postup} use:rastie={postup} placeholder={rtxt().zoznam.priklad.postup}></textarea>
      <span class="male tlmene">{rtxt().zapis.postupPopis}</span>
    </label>
    {#if odkaz || recept?.zdroj_odkaz}
      <label><span class="popis-pola">{rtxt().zapis.odkaz}</span><input class="pole" type="url" bind:value={odkaz} autocomplete="off" /></label>
    {/if}
    {#if !prazdny}
      <div>
        <span class="popis-pola">{rtxt().kategorie.nadpis}</span>
        <Segment popis={rtxt().kategorie.nadpis} hodnota={zvolena ?? odhadnuta} zmena={(v) => (zvolena = v)} moznosti={CASTI.map((id) => ({ id, text: rtxt().kategorie.casti[id] }))} />
      </div>
    {/if}
    {#if naVyber}
      <div>
        <span class="popis-pola">{rtxt().detail.komu}</span>
        <Segment
          popis={rtxt().detail.komu}
          hodnota={komu}
          zmena={(v) => (komu = v)}
          moznosti={[
            { id: 'rodina', text: txt().nakupy.vidiRodina, ikona: 'rodina' },
            { id: 'ja', text: txt().nakupy.lenJa, ikona: 'clovek' },
          ]}
        />
      </div>
    {/if}
  </form>
</div>

{#if vklada === 'text'}<OknoVlozenia {rozdel} zavri={() => (vklada = undefined)} />{/if}
{#if vklada === 'fotka'}<OknoFotky vlozText={() => (vklada = 'text')} zavri={() => (vklada = undefined)} />{/if}

<style>
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 6px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-6), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  /* Pri veľkom písme na úzkej obrazovke prejde „Hotovo“ pod nadpis, aby sa v ňom nelámali slová. */
  header {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin: 0 0 var(--m-3) -10px;
  }
  h1 {
    flex: 1;
    min-width: min-content;
    font-size: min(var(--p-5), 7.4vw);
  }
  header .hlavne {
    margin-left: auto;
  }
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-5);
  }
  .vlozit {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .nazov {
    font-size: var(--p-4);
    font-weight: 600;
  }
  textarea {
    display: block;
    field-sizing: content;
    min-height: 9.5rem;
    margin-bottom: 4px;
    line-height: 1.6;
    resize: none;
  }
  @media (min-width: 900px) {
    .posun {
      padding: 14px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 720px;
    }
    header {
      margin-left: -6px;
    }
  }
</style>
