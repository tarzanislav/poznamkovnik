<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- „Kam to dáme?“ (0025): čo prišlo zvonku, malý náhľad a veľké dlaždice. Ťuknutie na dlaždicu hneď uloží. -->
<script lang="ts">
  import { kamVedieOdkaz } from '@poznamkovnik/jadro/nastenka'
  import { tick, untrack } from 'svelte'
  import { jadro } from '../../lib/app.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { pocas } from '../../lib/pokoj'
  import { prijmi } from '../../lib/prijate.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznam, oznamChybu } from '../../lib/toasty.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { zameraj } from '../../lib/zameraj'
  import { predvolenyZoznam } from '../../moduly/nakupy/pridanie'
  import { menoWifi } from '../../moduly/nastenka/logika'
  import { videna } from '../../moduly/nastenka/videna'
  import { obrazky } from '../../moduly/poznamky/fotky'
  import { ftxt, pripravTexty as pripravTextyFotiek } from '../../moduly/poznamky/fotky/texty.svelte'
  import type { Prijate } from '../../platforma/rozhranie'
  import Ikona from '../../prvky/Ikona.svelte'
  import Symbol from '../../prvky/Symbol.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import { kodyZObrazka } from './kod-z-obrazka'
  import { pdtxt } from './texty.svelte'
  import { hlavna, type MiestoNastenky, naNastenku, navrhPripomienky, uloz } from './uloz'
  import { type Ciel, kamMoze, type Vec, vecZKodu, vecZTextu } from './veci'

  let { co, hotovo, pis }: { co: Prijate; /** Vybavené, okno sa má zavrieť. */ hotovo: () => void; /** Text chce človek najprv upraviť. */ pis: (text: string) => void } = $props()

  const MODUL = { spolocna: 'nastenka', moja: 'nastenka', nakup: 'nakupy', poznamka: 'poznamky', pripomienka: 'pripomienky', recept: 'recepty' } as const
  const lista = sledujListu()
  const rodina = sleduj(() => jadro().rodina.priestor)

  /** Okno sa mohlo zavrieť, kým sa fotka čítala alebo ukladala; druhý raz by zavretie patrilo už ďalšej veci. */
  let skoncene = false
  function skonci() {
    if (skoncene) return
    skoncene = true
    hotovo()
  }

  // ── čo to je ──
  const prislo = untrack(() => co)
  const zTextu = vecZTextu(prislo.text)
  /** `undefined`, kým sa fotka číta a hľadá sa na nej kód. */
  let veci = $state.raw<readonly Vec[] | undefined>(prislo.fotky ? undefined : zTextu ? [zTextu] : [])
  let ktora = $state(0)
  const vec = $derived(veci?.[ktora])
  let fotka = $state.raw<File>()
  let adresa = $state<string>()
  $effect(() => {
    if (!fotka) return
    const a = (adresa = URL.createObjectURL(fotka))
    return () => URL.revokeObjectURL(a)
  })
  async function pozri(cakaju: NonNullable<Prijate['fotky']>) {
    const [prisli] = await Promise.all([Promise.resolve(cakaju).catch(() => []), pripravTextyFotiek().catch(() => {})])
    const fotky = obrazky(prisli).filter((f) => f.size > 0)
    // Kód sa hľadá len na jednej fotke: kto posiela album, chce fotky.
    fotka = fotky[0]
    const kody = fotky.length === 1 ? await kodyZObrazka(fotky[0]!) : fotky.length > 1 ? [] : undefined
    if (prisli.length > fotky.length || !kody) oznamChybu(prisli.length > 0 && obrazky(prisli).length === 0 ? ftxt().lenObrazky : ftxt().neotvorila)
    if (!kody) {
      fotka = undefined
      if (!zTextu) return skonci()
      return void (veci = [zTextu])
    }
    veci = [...kody.flatMap((k) => vecZKodu(k.text, k.typ) ?? []), { druh: 'fotka', text: zTextu?.text ?? '', fotky }, ...(zTextu?.druh === 'odkaz' ? [zTextu] : [])]
  }
  if (prislo.fotky) void pozri(prislo.fotky)

  // ── kam s tým ──
  const smie = (c: Ciel): boolean => lista.zapnuty(MODUL[c]) && (c === 'spolocna' ? rodina.hodnota !== undefined : c !== 'moja' || jadro().sukromny !== undefined)
  const ciele = $derived(vec ? kamMoze(vec, { jazyk: vzhlad.teraz.jazyk, teraz: new Date() }, smie) : [])
  /** Ďalšia nástenka (napríklad 7. B), na ktorú sa človek práve pozerá. */
  const ina = videna.teraz && !['moja', 'spolocna'].includes(videna.teraz.kluc) ? videna.teraz : undefined
  const obe = $derived(ciele.includes('spolocna') && ciele.includes('moja'))
  const nazov = (c: Ciel): string => ((c === 'spolocna' || c === 'moja') && !obe ? pdtxt().ciele.nastenka : pdtxt().ciele[c])
  function kto(c: Ciel): string {
    if (c === 'pripomienka') return navrhPripomienky(vec!).kedy
    const priestor = c === 'nakup' ? predvolenyZoznam()?.priestor : c === 'recept' ? (rodina.hodnota ?? jadro().sukromny) : c === 'spolocna' ? rodina.hodnota : (jadro().sukromny ?? rodina.hodnota)
    return rodina.hodnota && priestor === rodina.hodnota ? pdtxt().vidi.rodina : rodina.hodnota ? pdtxt().vidi.ja : ''
  }

  let uklada = $state<string>()
  async function daj(id: string, praca: (v: Vec) => Promise<boolean>) {
    if (uklada || !vec) return
    uklada = id
    try {
      if (await pocas('zapis', () => praca(vec))) skonci()
    } catch {
      oznamChybu()
    } finally {
      uklada = undefined
    }
  }
  const na = (m: MiestoNastenky | undefined) => async (v: Vec) => m !== undefined && naNastenku(v, m)
  const dajCiel = (c: Ciel) => void daj(c, c === 'spolocna' || c === 'moja' ? na(hlavna(c === 'spolocna')) : (v) => uloz(v, c))

  /** Zavreté bez výberu: nič sa neuložilo a dá sa to vziať späť. */
  export function zahod(): void {
    skonci()
    // Ukladanie už beží a povie o sebe samo.
    if (uklada !== undefined) return
    oznam(pdtxt().nic, { akcia: { text: pdtxt().otvoritZnova, spusti: () => prijmi(prislo) } })
  }

  let dlazdice = $state<HTMLElement>()
  let nahlad: HTMLElement
  let zaostrene = false
  $effect(() => {
    if (!vec || zaostrene) return
    zaostrene = true
    // S klávesnicou stačí Enter. V telefóne by bol okolo dlaždice len zbytočný rám; čítačka tam začne náhľadom.
    void tick().then(() => {
      if (matchMedia('(pointer: fine)').matches) dlazdice?.querySelector('button')?.focus({ preventScroll: true })
      else if (nahlad.isConnected) zameraj(nahlad)
    })
  })
  const skupina = $props.id()
  /** Riadok pri voľbe medzi kódmi a fotkou. */
  function popisVeci(v: Vec): string {
    if (v.druh === 'kod') return menoWifi(v.text) ?? v.text.slice(0, 40)
    if (v.druh !== 'odkaz') return ''
    const kam = kamVedieOdkaz(v.odkaz.adresa)
    // Dva odkazy na tú istú stránku rozlíši až to, čo je za ňou.
    const rovnake = veci!.filter((x) => x.druh === 'odkaz' && kamVedieOdkaz(x.odkaz.adresa) === kam).length > 1
    const cesta = rovnake ? new URL(v.odkaz.adresa).pathname : ''
    return kam + (cesta.length > 24 ? `${cesta.slice(0, 23)}…` : cesta)
  }
</script>

<div class="kam" aria-busy={vec === undefined || uklada !== undefined}>
  <div class="nahlad" role="group" bind:this={nahlad}>
    {#if adresa && (vec === undefined || vec.druh === 'fotka' || veci!.length > 1)}<img src={adresa} alt="" draggable="false" onerror={() => (adresa = undefined)} />{/if}
    <div class="slova">
      {#if vec?.druh === 'odkaz'}
        {#if !adresa}<span class="symbol"><Symbol meno={vec.odkaz.symbol} farba={vec.odkaz.farba} /></span>{/if}
        <p><b>{vec.odkaz.nazov}</b><span class="male tlmene">{kamVedieOdkaz(vec.odkaz.adresa)}</span></p>
      {:else if vec?.druh === 'kod'}
        <p><b>{menoWifi(vec.text) ?? pdtxt().formy.kod}</b><span class="male tlmene obsah">{vec.text}</span></p>
      {:else if vec?.druh === 'text'}
        <p class="obsah">{vec.text.slice(0, 400)}</p>
      {:else if vec?.druh === 'fotka'}
        <p>{#if vec.text}<b class="obsah">{vec.text.slice(0, 200)}</b>{/if}<span class="male tlmene">{pdtxt().fotiek(vec.fotky.length)}</span></p>
      {:else}
        <p class="tlmene" role="status">{pdtxt().pozera}</p>
      {/if}
    </div>
  </div>

  {#if veci && veci.length > 1}
    <fieldset>
      <legend class="len-citacka">{pdtxt().coZToho}</legend>
      {#each veci as v, i (i)}
        <label class:vybrane={ktora === i}>
          <input type="radio" name={skupina} checked={ktora === i} onchange={() => (ktora = i)} />
          <Ikona meno={v.druh === 'odkaz' ? 'odkaz' : v.druh === 'kod' ? 'qr' : 'fotka'} velkost={20} />
          <span>{pdtxt().formy[v.druh]}{#if popisVeci(v)}<small>{popisVeci(v)}</small>{/if}</span>
        </label>
      {/each}
    </fieldset>
  {/if}

  {#if vec}
    <ul bind:this={dlazdice}>
      {#if ina}
        {@render dlazdica(ina.kluc, 'nastenka', ina.nazov, ina.spolocna ? pdtxt().vidi.rodina : pdtxt().vidi.ja, true, () => void daj(ina.kluc, na({ priestor: ina.priestor, nastenka: ina.nastenka.id, spolocna: ina.spolocna })))}
      {/if}
      {#each ciele as c, i (c)}
        {@render dlazdica(c, MODUL[c], nazov(c), kto(c), i === 0 && !ina, () => dajCiel(c))}
      {/each}
    </ul>
    {#if vec.druh === 'text' || (vec.druh === 'odkaz' && !prislo.fotky)}
      <button class="tl tiche" disabled={uklada !== undefined} onclick={() => pis(vec.text)}><Ikona meno="pero" velkost={20} />{pdtxt().upravitText}</button>
    {/if}
  {/if}
</div>

{#snippet dlazdica(id: string, cast: string, slovo: string, podslovo: string, prva: boolean, tuk: () => void)}
  <li class:prva>
    <button data-kam={id} disabled={uklada !== undefined && uklada !== id} onclick={tuk}>
      <ZnakCasti {cast} velkost={prva ? 52 : 38} />
      <span><b>{slovo}</b>{#if uklada === id}<small role="status">{pdtxt().uklada}</small>{:else if podslovo}<small>{podslovo}</small>{/if}</span>
    </button>
  </li>
{/snippet}

<style>
  .kam {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4, 16px);
  }
  .nahlad {
    display: flex;
    align-items: center;
    min-height: 64px;
    padding: 10px 12px;
    border-radius: 14px;
    background: var(--papier-2);
    gap: 12px;
  }
  img {
    flex: none;
    width: 76px;
    height: 76px;
    border-radius: 10px;
    background: var(--stlacene);
    object-fit: cover;
  }
  .slova {
    display: flex;
    flex: 1;
    align-items: center;
    min-width: 0;
    gap: 12px;
  }
  .symbol {
    flex: none;
    width: 44px;
  }
  p {
    display: grid;
    flex: 1;
    min-width: 0;
    margin: 0;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .obsah,
  p > b {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    white-space: pre-line;
  }
  p > b {
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  fieldset {
    display: flex;
    flex-wrap: wrap;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
    gap: 8px;
  }
  label {
    position: relative;
    display: flex;
    align-items: center;
    min-height: var(--dotyk);
    max-width: 100%;
    padding: 4px 14px 4px 10px;
    border: 2px solid transparent;
    border-radius: 22px;
    background: var(--stlacene);
    font-size: var(--p-2);
    font-weight: 550;
    line-height: 1.15;
    cursor: pointer;
    gap: 7px;
  }
  label > :global(svg) {
    flex: none;
  }
  label span {
    display: grid;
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
  }
  label:has(:focus-visible) {
    outline: 3px solid var(--pero);
    outline-offset: 1px;
  }
  small {
    color: var(--text-2);
    font-size: var(--p-1);
    font-weight: 450;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    gap: 10px;
  }
  .prva {
    grid-column: 1 / -1;
  }
  li button {
    display: flex;
    align-items: center;
    width: 100%;
    height: 100%;
    min-height: 68px;
    padding: 10px;
    border: 2px solid var(--linka);
    border-radius: 16px;
    background: var(--papier);
    box-shadow: var(--tien-2);
    text-align: left;
    gap: 9px;
  }
  /* Na bežnom telefóne je znak nad slovom, vedľa neho sa „Pripomienka“ ani „Напоминание“ nezmestí v celku.
     V em, aby pri dvojnásobnom písme, kde je dlaždica na celú šírku, ostal znak vedľa. */
  @media (min-width: 20em) and (max-width: 27em) {
    li:not(.prva) button {
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
    }
  }
  .prva button {
    min-height: 80px;
    gap: 14px;
    border-color: var(--pero);
    background: var(--pero-jemne);
  }
  li span:last-child {
    display: grid;
    min-width: 0;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  /* „Напоминание“ sa vedľa znaku pri dvojnásobnom písme na úzkom telefóne inak nezmestí v celku. */
  li b {
    font-size: min(var(--p-2), 7vw);
    font-weight: 620;
  }
  .prva b {
    font-size: min(var(--p-3), 7.4vw);
  }
  li button:disabled {
    opacity: 0.5;
  }
  li button:active:enabled {
    transform: scale(0.98);
  }
  @media (hover: hover) {
    li:not(.prva) button:hover:enabled {
      background: var(--papier-2);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    li button:active:enabled {
      transform: none;
    }
  }
</style>
