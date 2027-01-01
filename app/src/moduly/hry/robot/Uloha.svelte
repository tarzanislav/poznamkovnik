<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Jedna úloha: ostrov, program a ovládanie. Beh sa spočíta naraz (beh.ts) a tu sa prehráva krok za krokom. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety } from '../iskry'
  import { naEsc } from '../objavy/listok'
  import { malyPohyb } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { type MenoZvuku, pripravZvuky, zahraj, zahrajSilno } from '../zvuky.svelte'
  import { type Beh, spusti } from './beh'
  import { type Dej, type Okraje, sirkaPolicka } from './kresli'
  import Kocky from './Kocky.svelte'
  import { dopln, type ObsahRobota } from './obsah'
  import Pisanie from './Pisanie.svelte'
  import { hviezd, jeKarta, type Karta, miera, naucil, type Postup, RYCHLOSTI, UKAZKY } from './postup'
  import { klucRiadka, naPython, pocet, PRAZDNY, type Program, riadky, zPythonu } from './program'
  import type { Krok } from './python'
  import Scena from './Scena.svelte'
  import { jeVoda, kusov, policko, riadkov, type Stav, type Udalost, VPRED, zMapy } from './svet'
  import type { Uloha } from './urovne'
  import Zvyraznene from './Zvyraznene.svelte'

  let { uloha, obsah, postup, zmenPostup, novaKarta, dalej, naMapu }: {
    uloha: Uloha
    obsah: ObsahRobota
    postup: Postup
    zmenPostup: (co: Partial<Postup>) => void
    /** Zapíše do zbierky a povie, či je karta nová. */
    novaKarta: (k: Karta) => boolean
    /** Ďalšia úloha; `undefined`, keď táto bola posledná. */
    dalej: (() => void) | undefined
    naMapu: () => void
  } = $props()

  const t = $derived(htxt().robot)
  // Úloha je pre každé id nový komponent, preto sa číta raz.
  const u = untrack(() => uloha)
  const sVlastnym = u.bloky?.includes('zavolaj') ?? false
  const stavy = u.mapy.map((m) => zMapy(m, u.podRobotom))
  const zTextu = (x: string | undefined): Program => zPythonu(x ?? '') ?? PRAZDNY
  const ulozeny = untrack(() => postup.programy[u.id])

  let program = $state.raw<Program>(u.bloky ? zTextu(ulozeny ?? u.zaciatok) : PRAZDNY)
  let text = $state(u.bloky ? '' : (ulozeny ?? u.zaciatok ?? ''))
  let predtym = $state.raw<readonly (Program | string)[]>([])
  const zdroj = $derived(u.bloky ? naPython(program, sVlastnym) : text)
  const m = $derived(miera(u, zdroj, u.bloky && u.cast !== 'chyby' ? program : undefined))
  let sRiesenim = false

  let ostrov = $state(0)
  let rezim = $state<'uprava' | 'bezi' | 'stoji' | 'koniec'>('uprava')
  let beh = $state.raw<Beh>()
  /** Posledný vykonaný krok; −1 je začiatok. */
  let kde = $state(-1)
  let dej = $state.raw<Omit<Dej, 't'>>({ pred: stavy[0]!, stav: stavy[0]! })
  let trvanie = $state(0)
  let vyhra = $state.raw<{ readonly hviezd: 1 | 2 | 3; readonly kolko: number; readonly karta: Karta | undefined }>()
  let pomoc = $state(false)
  /** Krátky oznam nad ovládaním: plný alebo prázdny program. */
  let oznam = $state('')
  let splnene = $state.raw<readonly number[]>([])
  let casovac: ReturnType<typeof setTimeout> | undefined
  $effect(() => () => (clearTimeout(casovac), clearTimeout(skry)))

  const krok = $derived<Krok | undefined>(beh?.kroky[kde])
  const upravuje = $derived(rezim === 'uprava')
  const nehoda = $derived(rezim === 'koniec' && beh && beh.koniec.druh !== 'hotovo' ? beh.koniec : undefined)
  const zlyRiadok = $derived(nehoda?.druh === 'chyba' ? nehoda.chyba.riadok : nehoda?.druh === 'nehoda' ? krok?.riadok : undefined)
  const naRiadku = (r: number | undefined) => (r === undefined ? undefined : klucRiadka(riadky(program, sVlastnym), r))
  const premenne = $derived(Object.entries(krok?.premenne ?? {}).filter(([k]) => !/^[ijkm]$/.test(k)).slice(0, 3))

  function zmen(nove: Program | string, historia = true) {
    if (historia) predtym = [...predtym.slice(-79), u.bloky ? program : text]
    if (typeof nove === 'string') text = nove
    else program = nove
    oznam = ''
    zmenPostup({ programy: { ...postup.programy, [u.id]: typeof nove === 'string' ? nove : naPython(nove) } })
  }
  function vrat() {
    const p = predtym.at(-1)
    if (p === undefined) return
    if (!upravuje) naStart()
    predtym = predtym.slice(0, -1)
    zmen(p, false)
    zahraj('spat')
  }

  let skry: ReturnType<typeof setTimeout> | undefined
  function povedz(co: string) {
    oznam = co
    zahraj('zle')
    clearTimeout(skry)
    skry = setTimeout(() => (oznam = ''), 6000)
  }

  function naStart() {
    clearTimeout(casovac)
    rezim = 'uprava'
    beh = undefined
    kde = -1
    splnene = []
    vyhra = undefined
    oznam = ''
    trvanie = 0
    dej = { pred: stavy[ostrov]!, stav: stavy[ostrov]! }
  }
  function ukazOstrov(i: number) {
    ostrov = i
    zahraj('vyber')
    naStart()
  }
  function zacniOstrov(i: number) {
    ostrov = i
    beh = spusti(zdroj, stavy[i]!)
    kde = -1
    trvanie = 0
    dej = { pred: stavy[i]!, stav: stavy[i]! }
  }
  /** Ako dlho krok trvá pri rýchlosti 1×. Rozhodnutia sú kratšie než chôdza, aby cyklus nenudil. */
  const dlzka = (k: Krok) => (({ prikaz: 540, podmienka: 620, cyklus: 260, prirad: 420, volanie: 300 })[k.druh] * (k.udalost === 'voda' || k.udalost === 'kaluz' || k.udalost === 'naraz' ? 2.6 : 1)) / (k.udalost === 'voda' || k.udalost === 'kaluz' || k.udalost === 'naraz' ? 1 : RYCHLOSTI[postup.rychlost]!)
  const ZVUK: Partial<Readonly<Record<Udalost, MenoZvuku>>> = { krok: 'vyber', otoc: 'otoc', vezmi: 'bod', kluc: 'pomoc', vloz: 'poloz', otvor: 'hviezda', voda: 'voda', kaluz: 'bzuk', naraz: 'zle', nicTu: 'zle', nicMas: 'zle', bezDebny: 'zle', bezBrany: 'zle', bezKluca: 'zle' }

  function dalsiKrok() {
    clearTimeout(casovac)
    const k = beh?.kroky[kde + 1]
    if (!k) return dobehol()
    const pred = kde >= 0 ? beh!.kroky[kde]!.stav : stavy[ostrov]!
    kde++
    trvanie = dlzka(k)
    dej = { pred, stav: k.stav, udalost: k.udalost, podmienka: k.druh === 'podmienka' ? k.ano : undefined }
    if (k.udalost) zahraj(ZVUK[k.udalost]!, k.stav.ma)
    const posledny = kde === beh!.kroky.length - 1
    if (rezim === 'bezi') casovac = setTimeout(dalsiKrok, trvanie + (malyPohyb() ? 60 : 0))
    else if (posledny && beh!.koniec.druh !== 'hotovo') casovac = setTimeout(dobehol, trvanie)
  }
  function dobehol() {
    if (!beh) return
    if (beh.koniec.druh !== 'hotovo') {
      rezim = 'koniec'
      if (beh.koniec.druh !== 'nehoda') zahrajSilno('zle', 60)
      return
    }
    splnene = [...splnene, ostrov]
    const dalsi = stavy.findIndex((_, i) => !splnene.includes(i))
    if (dalsi < 0) return vyhral()
    zahraj('dvojica', splnene.length)
    const krokuje = rezim === 'stoji'
    casovac = setTimeout(() => {
      zacniOstrov(dalsi)
      if (!krokuje) casovac = setTimeout(dalsiKrok, 700)
    }, 700)
  }
  function vyhral() {
    rezim = 'koniec'
    const h = sRiesenim ? 1 : hviezd(u, m)
    const nove = { ...postup, hviezdy: { ...postup.hviezdy, [u.id]: Math.max(h, postup.hviezdy[u.id] ?? 0) } }
    zmenPostup({ hviezdy: nove.hviezdy })
    const karta = jeKarta(u.pojem) && naucil(nove, u) && novaKarta(u.pojem) ? u.pojem : undefined
    vyhra = { hviezd: h, kolko: m, karta }
    zahrajSilno('vyhra', [30, 50, 30])
    konfety()
  }
  const prazdny = $derived(zdroj.replace(/#.*$/gm, '').trim() === '' || (u.bloky !== undefined && pocet(program) === 0))
  function pustit() {
    pripravZvuky()
    if (prazdny) return povedz(t.prazdny)
    if (rezim === 'bezi') {
      clearTimeout(casovac)
      rezim = 'stoji'
      return
    }
    if (rezim !== 'stoji') {
      naStart()
      zacniOstrov(ostrov)
    }
    rezim = 'bezi'
    casovac = setTimeout(dalsiKrok, 180)
  }
  function krokuj() {
    pripravZvuky()
    if (prazdny) return povedz(t.prazdny)
    if (rezim === 'uprava' || rezim === 'koniec') {
      naStart()
      zacniOstrov(ostrov)
    }
    rezim = 'stoji'
    dalsiKrok()
  }
  function ukazRiesenie() {
    pomoc = false
    naStart()
    sRiesenim = true
    zmen(u.bloky ? zTextu(u.riesenie) : u.riesenie)
  }
  function odznova() {
    pomoc = false
    naStart()
    sRiesenim = false
    zmen(u.bloky ? zTextu(u.zaciatok) : (u.zaciatok ?? ''))
    zahraj('zamiesaj')
  }

  /** Čo sa práve deje, jednou vetou. */
  const coRobi = $derived.by(() => {
    if (!krok) return ''
    if (krok.druh === 'podmienka') return krok.ano ? t.ano : t.nie
    if (krok.druh === 'cyklus') return t.opakovanie(krok.kolky![0], krok.kolky![1])
    if (krok.druh === 'volanie') return t.vola
    if (krok.druh === 'prirad') return t.pocita
    return t.deje[krok.udalost!]
  })
  const preco = $derived.by(() => {
    if (!nehoda) return ''
    if (nehoda.druh === 'chyba') return `${t.riadok(nehoda.chyba.riadok)}: ${dopln(obsah.kod[nehoda.chyba.kod], nehoda.chyba.hodnoty)}`
    return nehoda.druh === 'dookola' ? t.dookola : nehoda.druh === 'nehoda' ? t.deje[nehoda.co] : t.nesplnene[nehoda.co]
  })

  const VECI: Readonly<Record<string, keyof typeof t.veci>> = { T: 'strom', R: 'skala', o: 'kaluz', B: 'brana', D: 'debna', C: 'ciel', N: 'ciel', k: 'kluc', '=': 'most' }
  const vec = (z: string) => t.veci[jeVoda(z) ? 'voda' : kusov(z) ? 'suciastka' : (VECI[z] ?? 'trava')]
  const popis = $derived.by(() => {
    const s: Stav = dej.stav
    const [dx, dy] = VPRED[s.smer]!
    return `${t.stoji(s.y + 1, s.x + 1)} ${t.hladi(t.smery[s.smer]!, vec(policko(s, s.x + dx, s.y + dy)))}`
  })
  const pomer = Math.max(...stavy.map((s) => (riadkov(s) * 0.76 + 1.31) / (s.stlpcov + 1.1)))
  const nesie = $derived(dej.stav)
  const maSuciastky = stavy.some((s) => [...s.zem].some((z) => kusov(z) > 0))
  const maKluce = stavy.some((s) => s.zem.includes('k'))
  const sNakladom = maSuciastky || maKluce || (u.bloky ? u.bloky.includes('nula') : true)

  // Štítky na scéne stoja tam, kde ostrovu uberú menej: po bokoch, alebo nad ním.
  let sirka = $state(0)
  let vyska = $state(0)
  const PO_BOKOCH: Okraje = { hore: 0, vlavo: stavy.length > 1 ? 50 : 0, vpravo: sNakladom ? 58 : 0 }
  const NAD: Okraje = { hore: stavy.length > 1 ? 44 : sNakladom ? 34 : 0, vlavo: 0, vpravo: 0 }
  const najmensie = (o: Okraje) => Math.min(...stavy.map((s) => sirkaPolicka(s, sirka, vyska, o)))
  const bokom = $derived(najmensie(PO_BOKOCH) >= najmensie(NAD))
</script>

{#snippet sprava()}
  <div class="harok hlaska" class:zle={nehoda} role={nehoda ? 'alert' : undefined}>
    {#if nehoda}<p>{preco}</p><button type="button" class="tl hlavne" onclick={naStart}>{t.opravit}</button>
    {:else}<p>{coRobi}</p>{/if}
  </div>
{/snippet}

<div class="uloha">
  <div class="lava">
    <div class="harok zadanie"><p>{obsah.ulohy[u.id]!.co}{#if stavy.length > 1}{' '}<b>{t.vsade(stavy.length)}</b>{/if}</p>
      <button type="button" aria-label={htxt().stol.pomoc} onclick={() => ((pomoc = true), zahraj('pomoc'))}><IkonaHry meno="pomoc" velkost={26} /></button>
    </div>
    <div class="scena" class:bokom style:--pomer={pomer} bind:clientWidth={sirka} bind:clientHeight={vyska}>
      <Scena ostrov={stavy[ostrov]!} okraje={bokom ? PO_BOKOCH : NAD} {dej} {trvanie} oslava={vyhra !== undefined} {popis} />
      {#if stavy.length > 1}
        <div class="ostrovy" role="group" aria-label={t.ostrovy}>
          {#each stavy as _, i (i)}<button type="button" aria-pressed={ostrov === i} aria-label={t.ostrov(i + 1, stavy.length)} disabled={rezim === 'bezi'} onclick={() => ukazOstrov(i)}><span class:ma={splnene.includes(i) || vyhra}>{i + 1}</span></button>{/each}
        </div>
      {/if}
      <div class="nesie cisla">
        {#if maSuciastky}<span aria-label={t.suciastok(nesie.ma)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l1.7 3 3.4-.4.4 3.4 3 1.7-1.9 2.8 1.3 3.2-3.3 1-.9 3.3-3.3-.9L12 22l-2.4-2.4-3.3.9-.9-3.3-3.3-1L3.4 13 1.5 10.2l3-1.7.4-3.4 3.4.4 1.7-3Z" /><circle cx="12" cy="12" r="3.4" /></svg>{nesie.ma}</span>{/if}
        {#if maKluce}<span aria-label={t.klucov(nesie.kluce)}><svg viewBox="0 0 24 24" aria-hidden="true" class="kluc"><circle cx="8" cy="12" r="4.3" /><path d="M12.3 12H21M17.5 12v4M21 12v3" /></svg>{nesie.kluce}</span>{/if}
        {#each premenne as [k, v] (k)}<span><code>{k} = {v}</code></span>{/each}
      </div>
    </div>
  </div>

  <div class="prava">
    <div class="harok program">
      <div class="hlava">
        <p class="cisla" class:nad={u.strop !== undefined && m > u.strop}>
          <span class:uzke={postup.kod && u.bloky}>{#if u.cast === 'chyby'}{t.zmien(m)}{:else if u.bloky}{u.strop ? t.kociekZ(m, u.strop) : t.kociek(m)}{:else}{u.strop ? t.riadkovZ(m, u.strop) : t.riadkov(m)}{/if}</span>
          {#if postup.kod && u.bloky}<span class="kratke" aria-hidden="true">{m}{u.strop && u.cast !== 'chyby' ? `/${u.strop}` : ''}</span>{/if}
          <span class="len-citacka">{t.najmenej(u.najlepsie)}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 14.9 8.7l6.7.9-4.9 4.6 1.2 6.6L12 17.6l-5.9 3.2 1.2-6.6L2.4 9.6l6.7-.9Z" /></svg>{u.najlepsie}
        </p>
        {#if u.bloky}
          {#if postup.kod}
            <div class="jazyk" role="group" aria-label={t.ukazKod}>{#each [['py', 'Python', 'Py'], ['js', 'JavaScript', 'JS']] as const as [j, meno, krat] (j)}<button type="button" aria-pressed={postup.jazyk === j} aria-label={meno} onclick={() => (zmenPostup({ jazyk: j }), zahraj('vyber'))}><span class="dlhe">{meno}</span><span class="kratke">{krat}</span></button>{/each}</div>
          {/if}
          <button type="button" class="kod" aria-pressed={postup.kod} aria-label={t.ukazKod} onclick={() => (zmenPostup({ kod: !postup.kod }), zahraj('otoc'))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.7 5l-3.4 14" /></svg><span>{t.ukazKod}</span></button>
        {/if}
        <button type="button" class="ikona" aria-label={htxt().stol.vratit} disabled={predtym.length === 0} onclick={vrat}><IkonaHry meno="spat" /></button>
      </div>
      {#if u.bloky}<Kocky uloha={u} {program} zmena={zmen} {upravuje} aktivny={rezim === 'uprava' || nehoda ? undefined : naRiadku(krok?.riadok)} zly={naRiadku(zlyRiadok)} jazyk={postup.kod ? postup.jazyk : undefined} naUpravu={naStart} plne={() => povedz(t.plno(u.strop!))} sprava={sprava} />
      {:else}<Pisanie {text} zmena={zmen} {upravuje} aktivny={rezim === 'uprava' || nehoda ? undefined : krok?.riadok} zly={zlyRiadok} naUpravu={naStart} spusti={pustit} {sprava} />{/if}
    </div>
    {#if oznam}<p class="harok oznam" role="status">{oznam}</p>{/if}

    <div class="ovladanie">
      <button type="button" class="pustit" class:bezi={rezim === 'bezi'} disabled={u.strop !== undefined && m > u.strop} onclick={pustit}><IkonaHry meno={rezim === 'bezi' ? 'prestavka' : 'hrat'} velkost={26} /><span>{rezim === 'bezi' ? t.prestavka : rezim === 'stoji' ? t.pokracovat : t.pustit}</span></button>
      <button type="button" class="maly" disabled={rezim === 'bezi' || (u.strop !== undefined && m > u.strop)} onclick={krokuj}><svg viewBox="0 0 24 24" aria-hidden="true"><path class="plna" d="M5 6.2v11.6a1 1 0 0 0 1.5.9l9-5.8a1 1 0 0 0 0-1.7l-9-5.9a1 1 0 0 0-1.5.9Z" /><path d="M19 5.8v12.4" /></svg><span>{t.krok}</span></button>
      <button type="button" class="maly" aria-label={t.rychlost(RYCHLOSTI[postup.rychlost]!)} onclick={() => (zmenPostup({ rychlost: (postup.rychlost + 1) % RYCHLOSTI.length }), zahraj('vyber'))}><b class="cisla">{RYCHLOSTI[postup.rychlost]}×</b><span>{t.tempo}</span></button>
      <button type="button" class="maly" disabled={upravuje} onclick={() => (naStart(), zahraj('spat'))}><IkonaHry meno="znova" /><span>{t.naStart}</span></button>
    </div>

    {#if vyhra}
      <div class="zaclona">
        <div class="harok vysledok" role="dialog" aria-label={t.hotovo} {@attach naEsc(naStart)}>
          <p class="hviezdy" aria-label={t.hviezd(vyhra.hviezd)}>{#each [1, 2, 3] as h (h)}<svg viewBox="0 0 24 24" class:ma={vyhra.hviezd >= h} style:animation-delay="{h * 130}ms"><path d="M12 2.6 14.9 8.7l6.7.9-4.9 4.6 1.2 6.6L12 17.6l-5.9 3.2 1.2-6.6L2.4 9.6l6.7-.9Z" /></svg>{/each}</p>
          {#if vyhra.karta}
            {@const k = vyhra.karta}
            <div class="karta">
              <h2>{t.naucil}: {obsah.pojmy[k].nazov}</h2>
              <p>{obsah.karty[k]}</p>
              <pre><Zvyraznene text={UKAZKY[k][postup.jazyk]} jazyk={postup.jazyk} /></pre>
            </div>
          {:else}
            <h2>{t.hotovo}</h2>
            <p>{u.cast === 'chyby' ? t.zmenilSi(vyhra.kolko, u.najlepsie) : u.bloky ? t.pouzilSi(vyhra.kolko, u.najlepsie) : t.napisalSi(vyhra.kolko, u.najlepsie)}</p>
          {/if}
          <div class="dvojica">
            <button type="button" class="tl" onclick={naStart}>{vyhra.hviezd < 3 ? t.lepsie : t.esteRaz}</button>
            <button type="button" class="tl hlavne" {@attach (b: HTMLElement) => b.focus({ preventScroll: true })} onclick={dalej ?? naMapu}>{dalej ? t.dalsia : t.naMapu}</button>
          </div>
        </div>
      </div>
    {/if}
  </div>
</div>

{#if pomoc}
  <Okno nadpis={obsah.ulohy[u.id]!.nazov} zavri={() => (pomoc = false)}>
    <div class="pomoc">
      <p>{obsah.ulohy[u.id]!.tip}</p>
      <button type="button" class="tl siroke" onclick={odznova}>{t.odznova}</button>
      <button type="button" class="tl tiche siroke" onclick={ukazRiesenie}>{t.riesenie}</button>
    </div>
  </Okno>
{/if}

<style>
  .uloha {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    container: uloha / size;
  }
  .lava {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
  }
  .zadanie {
    display: flex;
    flex: none;
    gap: 4px;
    align-items: center;
    padding: 4px 4px 4px 14px;
    border-radius: 18px;
  }
  .zadanie p {
    flex: 1;
    margin: 0;
    font-size: min(1rem, 4.2vw);
    line-height: 1.3;
    text-wrap: pretty;
  }
  .zadanie button {
    display: grid;
    flex: none;
    place-items: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border: 0;
    border-radius: 14px;
    background: linear-gradient(oklch(93% calc(0.1 * var(--cs)) 92), oklch(84% calc(0.15 * var(--cs)) 84));
    box-shadow: var(--hrana), var(--tien-1);
    color: #4a3205;
  }
  .scena {
    position: relative;
    flex: none;
    height: clamp(128px, calc(var(--pomer) * 100cqw + 30px), 31cqh);
    overflow: hidden;
    border-radius: 22px;
    box-shadow: inset 0 0 0 1px oklch(0% 0 0 / 0.1), var(--tien-2);
  }
  .ostrovy {
    position: absolute;
    top: 6px;
    left: 6px;
    display: flex;
    border-radius: 14px;
    background: var(--papier);
    box-shadow: var(--tien-2);
  }
  .bokom .ostrovy {
    flex-direction: column;
  }
  .bokom .nesie {
    flex-direction: column;
    align-items: flex-end;
  }
  .ostrovy button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin: -1px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
  }
  .ostrovy span {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 2px solid transparent;
    border-radius: 11px;
    background: var(--papier-2);
    font-weight: 680;
  }
  .ostrovy [aria-pressed='true'] span {
    border-color: var(--pero);
  }
  .ostrovy .ma {
    background: #2b8a55;
    color: #fff;
  }
  .nesie {
    position: absolute;
    top: 8px;
    right: 8px;
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    justify-content: flex-end;
    max-width: 62%;
    pointer-events: none;
  }
  .nesie span {
    display: flex;
    gap: 5px;
    align-items: center;
    min-height: 30px;
    padding: 2px 10px 2px 7px;
    border-radius: 11px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    font-weight: 680;
  }
  .nesie svg {
    width: 20px;
    height: 20px;
    fill: #e9ae35;
    stroke: #9a6510;
    stroke-width: 1.3;
  }
  .nesie circle {
    fill: #5fa8e8;
  }
  .nesie .kluc {
    fill: none;
    stroke: #d7931a;
    stroke-width: 3;
  }
  .nesie .kluc circle {
    fill: none;
  }
  .nesie code {
    font: 650 0.9375rem ui-monospace, 'Cascadia Mono', Consolas, Menlo, 'Roboto Mono', monospace;
  }
  .prava {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
  }
  .program {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: 4px;
    border-radius: 20px;
  }
  .hlava {
    display: flex;
    flex: none;
    gap: 4px;
    align-items: center;
    container-type: inline-size;
  }
  .hlava p {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 2px 4px;
    align-items: center;
    min-width: 0;
    margin: 0;
    padding-left: 8px;
    font-size: 0.875rem;
    font-weight: 620;
    line-height: 1.15;
  }
  .hlava p svg {
    width: 17px;
    height: 17px;
    margin-left: 4px;
    fill: #ffc93d;
    stroke: #c98a0b;
    stroke-width: 1.2;
  }
  .hlava .nad {
    color: var(--chyba);
  }
  .hlava button {
    display: flex;
    flex: none;
    gap: 7px;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    height: 44px;
    padding: 0 10px;
    border: 0;
    border-radius: 13px;
    background: var(--papier-2);
    color: var(--text);
    font-size: 0.875rem;
    font-weight: 620;
  }
  .hlava button:disabled {
    opacity: 0.45;
  }
  .hlava .ikona {
    padding: 0;
  }
  .hlava [aria-pressed='true'] {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .kod svg {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.1;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .jazyk {
    display: flex;
  }
  .jazyk button:first-child {
    border-radius: 13px 0 0 13px;
  }
  .jazyk button:last-child {
    border-radius: 0 13px 13px 0;
  }
  .kratke {
    display: none;
  }
  @container (max-width: 470px) {
    .dlhe,
    .kod span {
      display: none;
    }
    .kratke {
      display: inline;
    }
    .uzke {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }
  @container uloha (max-height: 560px) {
    .scena {
      height: clamp(112px, calc(var(--pomer) * 100cqw + 10px), 29cqh);
    }
  }
  .oznam {
    position: absolute;
    right: 6px;
    bottom: 70px;
    left: 6px;
    z-index: 4;
    pointer-events: none;
    margin: 0;
    padding: 12px 16px;
    border-radius: 16px;
    box-shadow: var(--hrana), var(--tien-3);
    font-weight: 590;
    line-height: 1.3;
  }
  .hlaska {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    min-height: 0;
    margin: 3px 2px 5px;
    padding: 6px 8px 6px 14px;
    overflow: auto;
    border-radius: 16px;
    background-color: var(--papier-2);
  }
  .hlaska p {
    flex: 1;
    margin: auto 0;
    font-size: min(1rem, 4.2vw);
    font-weight: 590;
    line-height: 1.28;
  }
  .hlaska .tl {
    flex: none;
  }
  .hlaska.zle {
    box-shadow: inset 5px 0 0 oklch(62% calc(0.2 * var(--cs)) 28), var(--hrana), var(--tien-1);
  }
  .ovladanie {
    display: flex;
    flex: none;
    gap: 6px;
  }
  .ovladanie button {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
    height: 56px;
    border: 0;
    border-radius: 18px;
  }
  .ovladanie button:active:not(:disabled) {
    transform: translateY(1px) scale(0.98);
  }
  .pustit {
    flex: 1.7 1 0;
    gap: 7px;
    padding: 0 10px;
    background: linear-gradient(oklch(64% calc(0.15 * var(--cs)) 150), oklch(47% calc(0.13 * var(--cs)) 152));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.45), inset 0 -3px 0 oklch(37% calc(0.11 * var(--cs)) 152), var(--tien-2);
    color: #fff;
    font-size: min(1.125rem, 4.6vw);
    font-weight: 700;
  }
  .pustit.bezi {
    background: linear-gradient(oklch(62% calc(0.15 * var(--cs)) 55), oklch(50% calc(0.13 * var(--cs)) 50));
    box-shadow: inset 0 1px 0 oklch(100% 0 0 / 0.4), inset 0 -3px 0 oklch(40% calc(0.11 * var(--cs)) 50), var(--tien-2);
  }
  .pustit:disabled,
  .maly:disabled {
    background: var(--papier-2);
    box-shadow: none;
    color: var(--text-3);
  }
  .maly {
    flex: 1 1 0;
    flex-direction: column;
    gap: 1px;
    padding: 3px 2px;
    background: var(--lesk), var(--papier);
    box-shadow: var(--hrana), var(--tien-2);
    color: var(--text-2);
  }
  .maly svg {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
  }
  .maly .plna {
    fill: currentColor;
    stroke: none;
  }
  .maly b {
    font-size: 1.0625rem;
    line-height: 24px;
  }
  .maly span {
    max-width: 100%;
    overflow: hidden;
    font-size: min(0.8125rem, 3.5vw);
    font-weight: 590;
    line-height: 1.15;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .zaclona {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: flex;
    overflow: auto;
    padding: 6px 2px;
    border-radius: 20px;
    background: color-mix(in oklab, var(--stol) 72%, transparent);
  }
  .vysledok {
    display: grid;
    gap: 10px;
    justify-items: center;
    width: min(100%, 460px);
    margin: auto;
    padding: 14px 16px 16px;
    border-radius: 24px;
    box-shadow: var(--hrana), var(--tien-3);
    text-align: center;
  }
  .vysledok h2 {
    margin: 0;
    font-size: min(1.375rem, 5.6vw);
    line-height: 1.2;
  }
  .vysledok p {
    margin: 0;
    line-height: 1.4;
  }
  .hviezdy {
    display: flex;
    gap: 6px;
  }
  .hviezdy svg {
    width: 50px;
    height: 50px;
    fill: var(--papier-2);
    stroke: var(--text-3);
    stroke-width: 1;
    stroke-linejoin: round;
  }
  .hviezdy .ma {
    fill: #ffc93d;
    stroke: #c98a0b;
    animation: hviezda calc(var(--pohyb) * 2) cubic-bezier(0.2, 1.6, 0.4, 1) backwards;
  }
  @keyframes hviezda {
    from {
      opacity: 0;
      transform: scale(0.2) rotate(-40deg);
    }
  }
  .karta {
    display: grid;
    gap: 8px;
    justify-items: center;
    width: 100%;
  }
  pre {
    max-width: 100%;
    margin: 0;
    padding: 10px 16px;
    overflow-x: auto;
    border-radius: 14px;
    background: var(--papier-2);
    box-shadow: var(--vtlacene);
    font: 500 0.9375rem / 1.5 ui-monospace, 'Cascadia Mono', Consolas, Menlo, 'Roboto Mono', monospace;
    text-align: left;
  }
  .dvojica {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    width: 100%;
  }
  .dvojica .tl {
    flex: 1 1 120px;
  }
  .pomoc {
    display: grid;
    gap: var(--m-3);
  }
  .pomoc p {
    margin: 0 0 var(--m-2);
    font-size: 1.0625rem;
    line-height: 1.45;
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .uloha {
      flex-direction: row;
      gap: 14px;
    }
    .lava {
      flex: 1 1 0;
      min-width: 0;
    }
    .scena {
      flex: 1;
      height: auto;
      min-height: 0;
    }
    .prava {
      flex: 0 0 min(50%, 600px);
      min-width: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .hviezdy .ma {
      animation-name: none;
    }
  }
</style>
