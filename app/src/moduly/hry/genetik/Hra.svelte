<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Genetik: chov chlpáčikov s ozajstnou dedičnosťou, oprava DNA a kvíz. Dedičnosť je v logika.ts. -->
<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuchZ } from '../iskry'
  import { cele, nahodaZo, novyZarodok } from '../nahoda'
  import Kviz from '../objavy/Kviz.svelte'
  import type { Otazka } from '../objavy/kviz'
  import MapaUloh from '../objavy/MapaUloh.svelte'
  import { Obsah } from '../objavy/obsah.svelte'
  import Obrazovka from '../objavy/Obrazovka.svelte'
  import Odznova from '../objavy/Odznova.svelte'
  import { rozrobene } from '../objavy/rozrobene'
  import Vyhra from '../objavy/Vyhra.svelte'
  import { animuj, pockaj } from '../pohyb'
  import { htxt } from '../texty.svelte'
  import { uklad } from '../ulozene'
  import { pripravZvuky, zahraj, zahrajSilno } from '../zvuky.svelte'
  import Chlpacik from './Chlpacik.svelte'
  import Luka from './Luka.svelte'
  import { type Chlpacik as Zviera, type Gen, GENY, hviezdy, kolkoZoStyroch, kriz, MIEST, najlepsiPar, overStado, PAR, PISMENA, type Pismeno, potomok, sedi, sPreklepmi, ULOHY_G, vlakno, VRH, vyberChov, type Vzhlad, vzhlad, zoSkratky } from './logika'

  interface ObsahGenetika {
    readonly kviz: readonly Otazka[]
    readonly karty: readonly { readonly id: string; readonly nazov: string; readonly text: string }[]
  }
  const obsah = new Obsah<ObsahGenetika>('genetik')
  const t = $derived(htxt().genetik)

  type Kde = 'uvod' | 'ulohy' | 'chov' | 'dna' | 'kviz' | 'karty'
  let kde = $state<Kde>('uvod')
  let kvizPripraveny = $state<'nie' | 'ano' | 'zlyhalo'>('nie')
  let uloha = $state<number>()
  let hotove = $state.raw<Readonly<Record<string, number>>>({})
  let stado = $state.raw<readonly Zviera[]>([])
  let vybrani = $state.raw<readonly number[]>([])
  let mladata = $state.raw<readonly Zviera[]>([])
  let vylihnute = $state(0)
  let vrhov = $state(0)
  let gen = $state<Gen>('farba')
  let prepustit = $state(false)
  let vyhra = $state<1 | 2 | 3>()
  let sprava = $state('')
  let dalsieId = 100
  let r = nahodaZo(novyZarodok())

  const u = $derived(uloha === undefined ? undefined : ULOHY_G[uloha])
  const rodicia = $derived(vybrani.map((id) => stado.find((c) => c.id === id)).filter((c) => c !== undefined))
  const par = $derived(rodicia.length === 2 ? ([rodicia[0]!, rodicia[1]!] as const) : undefined)
  /** Vlastnosti, na ktorých v úlohe záleží; vo voľnom chove všetky. */
  const geny = $derived<readonly Gen[]>(u ? (Object.keys(u.chcem) as Gen[]) : GENY)
  const nadej = $derived(par && u ? geny.reduce((p, g) => p * (kolkoZoStyroch(par[0].g, par[1].g, g, u.chcem[g]!) / 4), 1) : undefined)

  onMount(() => {
    pripravZvuky()
    // Kvíz a kartičky sa stiahnu hneď s aktivitou, aby potom išli aj bez internetu; neúspech povie až ich otvorenie.
    void obsah.priprav().catch(() => {})
    void postup.nacitaj()
  })
  /** Stádo voľného chovu ostáva v zariadení. */
  let volne: readonly Zviera[] = ['MM Rr Bb Uu CC Hh', 'mm Rr bb Uu Cc HH', 'Mm RR Bb UU Cc Hh'].map((s, id) => ({ id, g: zoSkratky(s), generacia: 0 }))
  const postup = uklad('m17.genetik', (ulozene) => {
    const x = ulozene as { hotove?: unknown; stado?: unknown } | null
    const stare = Object.entries(x?.hotove && typeof x.hotove === 'object' ? x.hotove : {}).filter((y): y is [string, number] => ULOHY_G.some((q) => q.id === y[0]) && [1, 2, 3].includes(y[1] as number))
    hotove = { ...hotove, ...Object.fromEntries(stare.map(([id, h]) => [id, Math.max(h, hotove[id] ?? 0)])) }
    const moje = overStado(x?.stado)
    if (!moje) return
    volne = moje
    // Kto otvoril voľný chov skôr, než sa stádo dočítalo, dostane svoje.
    if (kde === 'chov' && uloha === undefined) otvorUlohu(undefined)
  })
  const uloz = () => void postup.uloz(() => ({ hotove, stado: volne }))

  let splnena = false
  /** Rozrobená úloha: stádo, rodičia, mláďatá, o ktorých sa ešte nerozhodlo, a koľko vrhov už bolo. */
  interface Chov {
    readonly stado: readonly Zviera[]
    readonly vybrani: readonly number[]
    readonly mladata: readonly Zviera[]
    readonly vrhov: number
  }
  function chov(): Chov {
    // Vrh, ktorý sa nestihol vyliahnuť, akoby nebol.
    const cely = mladata.length === 0 || vylihnute >= VRH
    return { stado, vybrani, mladata: cely ? mladata : [], vrhov: cely ? vrhov : vrhov - 1 }
  }
  function obnov(c: Chov | undefined) {
    if (!c) return
    ;({ stado, vybrani, mladata, vrhov } = c)
    vylihnute = mladata.length > 0 ? VRH : 0
  }
  /** Úlohu nechá tak, ako je; splnená alebo nezačatá sa nabudúce začne odznova. */
  const odlozUlohu = () => void (u && kde === 'chov' && rozrobene.nechaj(`genetik-${u.id}`, splnena || vrhov === 0 ? undefined : chov()))
  onDestroy(odlozUlohu)
  function odznova() {
    const pred = chov()
    const [moja, id] = [uloha, `genetik-${u!.id}`]
    rozrobene.nechaj(id, undefined)
    otvorUlohu(uloha)
    return () => {
      if (kde !== 'chov' || uloha !== moja) return rozrobene.nechaj(id, pred)
      obnov(pred)
    }
  }
  function otvorUlohu(i: number | undefined) {
    uloha = i
    const zo = i === undefined ? undefined : ULOHY_G[i]
    stado = zo ? zo.stado.map((s, id) => ({ id, g: zoSkratky(s), generacia: 0 })) : volne
    vybrani = []
    mladata = []
    vylihnute = 0
    vrhov = 0
    splnena = false
    if (zo) obnov(rozrobene.vezmi<Chov>(`genetik-${zo.id}`))
    dalsieId = Math.max(99, ...stado.map((c) => c.id), ...mladata.map((c) => c.id)) + 1
    vyhra = undefined
    prepustit = false
    sprava = ''
    gen = zo ? (Object.keys(zo.chcem)[0] as Gen) : 'farba'
    kde = 'chov'
  }
  function vyber(c: Zviera) {
    if (mladata.length > 0) return
    if (prepustit) {
      if (stado.length <= 2) {
        sprava = t.aspon
        return
      }
      stado = stado.filter((x) => x !== c)
      vybrani = vybrani.filter((id) => id !== c.id)
      prepustit = false
      zapamataj()
      zahraj('spat')
      return
    }
    vybrani = vybrani.includes(c.id) ? vybrani.filter((id) => id !== c.id) : [...vybrani.slice(-1), c.id]
    sprava = ''
    zahraj('vyber')
  }
  function zapamataj() {
    if (u) return
    volne = stado
    uloz()
  }
  let hniezdo = $state<HTMLElement>()
  async function krizit() {
    if (!par || mladata.length > 0) return
    const [a, b] = par
    sprava = ''
    vrhov++
    vylihnute = 0
    mladata = Array.from({ length: VRH }, (): Zviera => ({ id: dalsieId++, g: potomok(a.g, b.g, r), generacia: Math.max(a.generacia, b.generacia) + 1 }))
    // Kto medzitým odíde alebo otvorí inú úlohu, tomu sa už nič neliahne.
    const moje = mladata
    zahraj('zamiesaj')
    await pockaj(500)
    for (let i = 1; i <= VRH; i++) {
      const vajce = hniezdo?.children[i - 1]
      await animuj(vajce?.querySelector('.vajce'), [{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '9deg' }, { rotate: '-6deg' }, { rotate: '0deg' }], { duration: 300 })
      if (mladata !== moje) return
      vylihnute = i
      zahraj('otoc')
      vybuchZ(vajce, { pocet: 8, sila: 110 })
      const m = mladata[i - 1]
      if (u && m && sedi(vzhlad(m.g), u.chcem)) zahraj('bod', i)
      await pockaj(220)
    }
    if (u && mladata === moje && mladata.filter((m) => sedi(vzhlad(m.g), u.chcem)).length >= u.naraz) void splnene()
  }
  async function splnene() {
    if (!u) return
    const h = hviezdy(u, vrhov)
    if (h > (hotove[u.id] ?? 0)) {
      hotove = { ...hotove, [u.id]: h }
      uloz()
    }
    splnena = true
    const moja = mladata
    await pockaj(500)
    // Kto medzitým odišiel na zoznam, tomu sa lístok neukáže inde.
    if (mladata !== moja || kde !== 'chov') return
    vyhra = h
    zahrajSilno('vyhra', [30, 50, 30])
    konfety()
  }
  /** Mláďa ide do stáda; keď je plno, uvoľní miesto ten, kto sa na cieľ hodí najmenej, alebo sa človek rozhodne sám. */
  function nechaj(m: Zviera) {
    if (stado.length >= MIEST) {
      sprava = t.plno
      return
    }
    stado = [...stado, m]
    mladata = mladata.filter((x) => x !== m)
    zahraj('poloz')
    zapamataj()
    if (mladata.length === 0) vylihnute = 0
  }
  function pustOstatne() {
    mladata = []
    vylihnute = 0
    zahraj('spat')
  }
  function porad() {
    if (!u) return
    if (mladata.length > 0) {
      const nechat = vyberChov([...stado, ...mladata], u.chcem)
      stado = nechat
      vybrani = vybrani.filter((id) => nechat.some((c) => c.id === id))
      mladata = []
      vylihnute = 0
      sprava = t.vybrate
    } else {
      const p = najlepsiPar(stado, u.chcem)
      if (p) vybrani = [p[0].id, p[1].id]
      sprava = t.skusPar
    }
    zahraj('pomoc')
  }
  const slova = (v: Vzhlad): string => [t.farby[v.farba], ...(['rohy', 'bodky', 'usi', 'chvost', 'srst'] as const).filter((g) => (g === 'usi' || g === 'chvost' ? true : v[g])).map((g) => t.podoby[g][v[g] ? 'ano' : 'nie'])].join(', ')
  const podoba = (g: Gen, hodnota: Vzhlad[Gen]): string => (g === 'farba' ? t.farby[hodnota as Vzhlad['farba']] : t.podoby[g][hodnota ? 'ano' : 'nie'])

  // ── DNA ──
  let dnaKolo = $state(0)
  let horne = $state.raw<readonly Pismeno[]>([])
  let dolne = $state.raw<readonly (Pismeno | undefined)[]>([])
  let chyby = $state.raw<readonly number[]>([])
  let kurzor = $state(0)
  let triasa = $state<number>()
  let dnaHotovo = $state(false)
  const preklepy = $derived(dnaKolo % 2 === 1)
  function dna(kolo: number) {
    r = nahodaZo(novyZarodok())
    dnaKolo = kolo
    dnaHotovo = false
    sprava = ''
    horne = vlakno(8 + Math.min(4, kolo) * 2, r)
    if (kolo % 2 === 1) {
      const p = sPreklepmi(horne, 1 + Math.min(3, Math.floor(kolo / 2) + 1), r)
      dolne = p.dolne
      chyby = p.chyby
      kurzor = -1
    } else {
      dolne = horne.map(() => undefined)
      chyby = []
      kurzor = 0
    }
    kde = 'dna'
  }
  let zips = $state<HTMLElement>()
  function daj(p: Pismeno) {
    if (dnaHotovo || kurzor < 0 || kurzor >= horne.length) return
    if (PAR[horne[kurzor]!] !== p) {
      triasa = kurzor
      zahraj('zle')
      setTimeout(() => (triasa = undefined), 350)
      return
    }
    dolne = dolne.map((x, i) => (i === kurzor ? p : x))
    chyby = chyby.filter((i) => i !== kurzor)
    zahraj('bod', kurzor % 7)
    vybuchZ(zips?.children[kurzor], { pocet: 6, sila: 90 })
    if (preklepy) kurzor = -1
    else kurzor++
    zips?.children[Math.min(horne.length - 1, kurzor + 1)]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
    if (preklepy ? chyby.length === 0 : kurzor >= horne.length) void dnaKoniec()
  }
  function tukniPar(i: number) {
    if (!preklepy || dnaHotovo) return
    if (chyby.includes(i)) ((kurzor = i), zahraj('vyber'))
    else {
      triasa = i
      zahraj('zle')
      setTimeout(() => (triasa = undefined), 350)
    }
  }
  async function dnaKoniec() {
    await pockaj(350)
    dnaHotovo = true
    zahrajSilno('vyhra', [30, 50])
    konfety()
  }

  async function otvorObsah(kam: 'kviz' | 'karty') {
    kde = kam
    try {
      await obsah.priprav()
      kvizPripraveny = 'ano'
    } catch (chyba) {
      console.error(chyba)
      kvizPripraveny = 'zlyhalo'
    }
  }
  const spat = () => {
    if (kde === 'chov') {
      zapamataj()
      odlozUlohu()
      mladata = []
    }
    kde = kde === 'chov' && uloha !== undefined ? 'ulohy' : 'uvod'
  }
  const UKAZKY: readonly Vzhlad[] = untrack(() => Array.from({ length: 3 }, (_, i) => vzhlad(zoSkratky(['MM rr bb UU CC HH', 'mm RR BB uu cc HH', 'Mm RR bb UU CC hh'][i]!))))
  const perly = (g: Gen, a: boolean) => ({ farba: a ? '#5fb3ee' : '#fbc63f', rohy: a ? '#8d9aa6' : '#f0d9a6', bodky: a ? '#2c72b8' : '#dfe6ea', usi: a ? '#ffb9b0' : '#ff7a5c', chvost: a ? '#7fcb62' : '#c7ecb0', srst: a ? '#b9a6f0' : '#7a5bd0' })[g]
</script>

{#snippet alely(g: Gen, a: readonly [boolean, boolean])}<span class="alely" aria-hidden="true">{#each a as x, i (i)}<i class:skryta={!x && g !== 'farba'} style:--p={perly(g, x)}></i>{/each}</span>{/snippet}

<Obrazovka id="genetik" spat={kde === 'uvod' ? undefined : spat} nazov={kde === 'ulohy' || kde === 'chov' ? t.chov : kde === 'dna' ? t.dna : kde === 'kviz' ? htxt().objavy.kviz : kde === 'karty' ? t.karty : undefined} podnadpis={kde === 'chov' ? (u ? t.ulohy[u.id as keyof typeof t.ulohy].nazov : t.volny) : undefined} pevna={kde === 'ulohy' || kde === 'chov' || kde === 'dna'}>
  {#if kde === 'uvod'}
    <section class="harok hlavna">
      <div class="trojica"><Luka />{#each UKAZKY as v, i (i)}<span><Chlpacik {v} mlada={i === 1} /></span>{/each}</div>
      <div><h2>{t.chov}</h2><p>{t.chovVeta}</p></div>
      <div class="dvojica"><button type="button" class="tl hlavne" onclick={() => (kde = 'ulohy')}>{t.ulohyNadpis}</button><button type="button" class="tl" onclick={() => otvorUlohu(undefined)}>{t.volny}</button></div>
    </section>
    <div class="rad">
      <button type="button" class="harok dlazdica" onclick={() => dna(0)}>
        <svg viewBox="0 0 120 70" aria-hidden="true">{#each { length: 9 } as _, i (i)}{@const a = i * 0.72}<path d="M{12 + i * 12} {35 + Math.sin(a) * 22}V{35 - Math.sin(a) * 22}" stroke={['#ff7a5c', '#ffc23d', '#4fc28a', '#4a9df0'][i % 4]} stroke-width="5" stroke-linecap="round" /><circle cx={12 + i * 12} cy={35 + Math.sin(a) * 22} r="6" fill="#7a5bd0" /><circle cx={12 + i * 12} cy={35 - Math.sin(a) * 22} r="6" fill="#2fa39a" />{/each}</svg>
        <span><b>{t.dna}</b><span>{t.dnaVeta}</span></span>
      </button>
      <button type="button" class="harok dlazdica" onclick={() => void otvorObsah('karty')}>
        <svg viewBox="0 0 120 70" aria-hidden="true"><path d="M60 66C58 46 60 34 62 22" stroke="#3f8a3c" stroke-width="5" fill="none" stroke-linecap="round" /><path d="M60 52C44 54 36 46 34 36 48 34 58 42 60 52ZM61 44C76 46 84 38 86 28 72 27 62 34 61 44Z" fill="#7fcb62" /><path d="M62 24C50 22 46 12 54 6 60 2 66 6 66 12 72 6 80 10 78 18 76 24 68 26 62 24Z" fill="#c68cf0" /><path d="M61 23c-4-4-2-10 3-11 5 1 6 7 2 11Z" fill="#fff" opacity="0.8" /></svg>
        <span><b>{t.karty}</b><span>{t.kartyVeta}</span></span>
      </button>
      <button type="button" class="harok dlazdica" onclick={() => void otvorObsah('kviz')}><span class="otaznik" aria-hidden="true">?</span><span><b>{htxt().objavy.kviz}</b><span>{t.kvizVeta}</span></span></button>
    </div>
  {:else if kde === 'ulohy'}
    <MapaUloh nadpis={t.ulohyNadpis} hotovych={t.hotovych(Object.keys(hotove).length, ULOHY_G.length)} ulohy={ULOHY_G.map((x) => ({ id: x.id, nazov: t.ulohy[x.id as keyof typeof t.ulohy].nazov }))} hotove={Object.keys(hotove)} otvor={(i) => (zahraj('vyber'), otvorUlohu(i))} volny={{ nazov: t.volny, veta: t.volnyVeta, otvor: () => otvorUlohu(undefined) }} />
  {:else if kde === 'chov'}
    <div class="chov">
      <div class="lava">
        {#if u}<p class="harok zadanie"><span>{t.ulohy[u.id as keyof typeof t.ulohy].co}</span><span class="chcem">{#each geny as g (g)}<b>{podoba(g, u.chcem[g]!)}</b>{/each}</span></p>{/if}
        <div class="luka"><Luka />
          {#if u}<span class="znovu"><Odznova zacate={vrhov > 0} zacni={odznova} vypnute={vyhra !== undefined || (mladata.length > 0 && vylihnute < VRH)} /></span>{/if}
          <p class="sprava" role="status">{#if sprava}<span class="stitok">{sprava}</span>{/if}</p>
          {#if mladata.length > 0}
            <div class="vrh" bind:this={hniezdo}>
              {#each mladata as m, i (m.id)}
                {@const v = vzhlad(m.g)}
                <div class="mlada" class:dobra={i < vylihnute && u && sedi(v, u.chcem)}>
                  {#if i < vylihnute}<button type="button" disabled={vylihnute < VRH || vyhra !== undefined} aria-label="{slova(v)}. {t.nechat}" onclick={() => nechaj(m)}><span class="obr"><Chlpacik {v} mlada skace={!!u && sedi(v, u.chcem)} /></span>{@render alely(gen, m.g[gen])}</button>
                  {:else}<svg class="vajce" viewBox="0 0 100 120" aria-hidden="true"><path d="M50 8C72 8 90 46 90 72a40 40 0 0 1-80 0C10 46 28 8 50 8Z" fill="#fdf3e0" stroke="#d9bd8e" stroke-width="3" /><ellipse cx="36" cy="44" rx="8" ry="14" fill="#fff" opacity="0.8" transform="rotate(18 36 44)" />{#each [[62, 40, 5], [40, 80, 6], [70, 74, 7], [54, 98, 5]] as const as [x, y, q] (y)}<circle cx={x} cy={y} r={q} fill="#8fd0c4" />{/each}</svg>{/if}
                </div>
              {/each}
            </div>
            {#if vylihnute >= VRH && !vyhra}<div class="rozhodnutie"><p class="stitok">{t.komuNechat(stado.length, MIEST)}</p><button type="button" class="tl" onclick={pustOstatne}>{mladata.length < VRH ? t.ostatne : t.ziadne}</button></div>{/if}
          {:else}
            <div class="rodicia">
              {#each [0, 1] as i (i)}
                {@const c = rodicia[i]}
                <div class="miesto" class:prazdne={!c}>{#if c}<span class="obr"><Chlpacik v={vzhlad(c.g)} /></span>{:else}<span class="stitok">{i === 0 ? t.prvy : t.druhy}</span>{/if}</div>
                {#if i === 0}<svg class="srdce" class:ma={!!par} viewBox="0 0 40 36" aria-hidden="true"><path d="M20 34C4 22 2 14 4 8 7 1 16 1 20 8 24 1 33 1 36 8 38 14 36 22 20 34Z" /></svg>{/if}
              {/each}
            </div>
          {/if}
        </div>
      </div>
      <div class="prava">
        {#if par && mladata.length === 0}
          <section class="harok tabulka">
            <div class="volba" role="radiogroup" aria-label={t.vlastnost}>{#each geny as g (g)}<button type="button" role="radio" aria-checked={gen === g} onclick={() => ((gen = g), zahraj('vyber'))}>{t.geny[g]}</button>{/each}</div>
            <div class="punnett">
              <div class="stvorec" role="img" aria-label={kriz(par[0].g, par[1].g, gen).map((a) => podoba(gen, vzhlad({ ...par[0].g, [gen]: a })[gen])).join(', ')}>
                <span></span>{#each par[1].g[gen] as a, i (i)}<span class="hlava"><i class:skryta={!a && gen !== 'farba'} style:--p={perly(gen, a)}></i></span>{/each}
                {#each par[0].g[gen] as a, i (i)}
                  <span class="hlava"><i class:skryta={!a && gen !== 'farba'} style:--p={perly(gen, a)}></i></span>
                  {#each par[1].g[gen] as b, j (j)}<span class="bunka" class:chcena={u && vzhlad({ ...par[0].g, [gen]: [a, b] })[gen] === u.chcem[gen]}>{@render alely(gen, [a, b])}</span>{/each}
                {/each}
              </div>
              <ul>{#each [...new Set(kriz(par[0].g, par[1].g, gen).map((a) => vzhlad({ ...par[0].g, [gen]: a })[gen]))] as h (String(h))}<li><b class="cisla">{kolkoZoStyroch(par[0].g, par[1].g, gen, h)}/4</b> {podoba(gen, h)}</li>{/each}</ul>
            </div>
          </section>
        {/if}
        <div class="stado" role="group" aria-label={t.stado}>
          {#each stado as c (c.id)}
            <button type="button" class:vybrany={vybrani.includes(c.id)} class:pustit={prepustit} aria-pressed={vybrani.includes(c.id)} aria-label={slova(vzhlad(c.g))} onclick={() => vyber(c)}><span class="obr"><Chlpacik v={vzhlad(c.g)} /></span>{@render alely(gen, c.g[gen])}</button>
          {/each}
          {#each { length: (MIEST - stado.length) % 4 } as _, i (i)}<span class="volne" aria-hidden="true"></span>{/each}
        </div>
        <div class="ovladanie">
          <button type="button" class="tl hlavne" disabled={!par || mladata.length > 0} onclick={() => void krizit()}><IkonaHry meno="hviezdicka" />{nadej === 0 ? t.krizitNic : t.krizit}</button>
          <button type="button" class="tl" aria-pressed={prepustit} disabled={mladata.length > 0} onclick={() => ((prepustit = !prepustit), (sprava = prepustit ? t.komuPustit : ''))}>{t.pustit}</button>
          {#if u}<button type="button" class="tl" disabled={vyhra !== undefined || (mladata.length > 0 && vylihnute < VRH)} onclick={porad}><IkonaHry meno="pomoc" />{htxt().stol.pomoc}</button>{/if}
        </div>
      </div>
      {#if vyhra && u}
        <Vyhra nadpis={'★'.repeat(vyhra) + '☆'.repeat(3 - vyhra)} text={t.ulohy[u.id as keyof typeof t.ulohy].preco} pozriet={{ text: htxt().objavy.esteRaz, klik: () => otvorUlohu(uloha) }} dalej={uloha! + 1 < ULOHY_G.length ? { text: htxt().objavy.dalej, klik: () => otvorUlohu(uloha! + 1) } : { text: t.volny, klik: () => otvorUlohu(undefined) }} />
      {/if}
    </div>
  {:else if kde === 'dna'}
    <div class="dna">
      <p class="harok zadanie"><span>{preklepy ? t.najdiPreklep(chyby.length) : t.dopln}</span></p>
      <div class="javisko">
        <svg class="pozadie" viewBox="0 0 800 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{#each [[110, 0], [400, 2.1], [690, 4]] as const as [y, f] (y)}{#each { length: 34 } as _, i (i)}{@const a = i * 0.4 + f}{@const x = 8 + i * 24}<path d="M{x} {y + Math.sin(a) * 62}V{y - Math.sin(a) * 62}" stroke="#ffffff" stroke-opacity="0.07" stroke-width="5" /><circle cx={x} cy={y + Math.sin(a) * 62} r={7 + Math.cos(a) * 2.5} fill="#8f7bff" fill-opacity={0.26 + Math.cos(a) * 0.13} /><circle cx={x} cy={y - Math.sin(a) * 62} r={7 - Math.cos(a) * 2.5} fill="#3fd0c0" fill-opacity={0.26 - Math.cos(a) * 0.13} />{/each}{/each}</svg>
        <ol bind:this={zips}>
          {#each horne as p, i (i)}
            {@const d = dolne[i]}
            <li class:teraz={i === kurzor} class:triasa={i === triasa} style:--i={i}>
              <button type="button" disabled={!preklepy || dnaHotovo} tabindex={preklepy ? 0 : -1} onclick={() => tukniPar(i)} aria-label="{t.pismena[p]} {d ? t.pismena[d] : ''}"><b class={p}>{t.pismena[p]}</b><span class="most" class:pevny={d !== undefined && PAR[p] === d}></span><b class={d ?? 'nic'}>{d ? t.pismena[d] : ''}</b></button>
            </li>
          {/each}
        </ol>
      </div>
      {#if dnaHotovo}
        <div class="harok zaver"><h2>{preklepy ? t.opravene : t.skopirovane}</h2><p>{preklepy ? t.opraveneVeta : t.skopirovaneVeta}</p><button type="button" class="tl hlavne siroke" {@attach (b: HTMLElement) => b.focus({ preventScroll: true })} onclick={() => dna(dnaKolo + 1)}>{htxt().objavy.dalej}</button></div>
      {:else}
        <div class="pismena">{#each PISMENA as p (p)}<button type="button" class={p} disabled={kurzor < 0} onclick={() => daj(p)}><b>{t.pismena[p]}</b><span>{t.bazy[p]}</span></button>{/each}</div>
      {/if}
    </div>
  {:else if kvizPripraveny === 'zlyhalo'}
    <p class="harok zadanie" role="alert">{htxt().objavy.nestiahlo}</p>
  {:else if kvizPripraveny === 'ano' && kde === 'kviz'}
    <Kviz otazky={obsah.teraz.kviz} hotovo={() => (kde = 'uvod')} />
  {:else if kvizPripraveny === 'ano'}
    {#each obsah.teraz.karty as k (k.id)}<section class="harok karta"><h2>{k.nazov}</h2><p>{k.text}</p></section>{/each}
  {/if}
</Obrazovka>

<style>
  h2,
  p {
    margin: 0;
  }
  h2 {
    font-size: var(--p-4);
  }
  .hlavna {
    display: grid;
    gap: var(--m-3);
    justify-items: center;
    padding: var(--m-4);
    border-radius: 26px;
    text-align: center;
  }
  .trojica {
    position: relative;
    display: flex;
    justify-content: center;
    width: 100%;
    padding: 34px 8px 8px;
    border-radius: 20px;
  }
  .trojica span {
    position: relative;
    flex: 0 1 190px;
    aspect-ratio: 1;
  }
  .dvojica {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    width: min(100%, 420px);
  }
  .dvojica .tl {
    flex: 1 1 130px;
  }
  .rad {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: var(--m-3);
  }
  .dlazdica {
    display: flex;
    gap: 14px;
    align-items: center;
    min-height: 92px;
    padding: 12px 16px;
    border: 0;
    border-radius: 22px;
    color: var(--text);
    text-align: left;
  }
  .dlazdica > span:last-child {
    display: grid;
    line-height: 1.3;
  }
  .dlazdica svg,
  .otaznik {
    flex: none;
    width: 96px;
    height: 60px;
    filter: var(--cf);
  }
  .otaznik {
    display: grid;
    place-items: center;
    width: 60px;
    margin: 0 18px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 28%, #fff0c0, #ffc23d 60%, #d08a12);
    color: #5a3a06;
    font-size: 2rem;
    font-weight: 800;
  }
  .chov {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .lava {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-height: 150px;
  }
  .prava {
    display: grid;
    flex: none;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
  .zadanie {
    display: grid;
    flex: none;
    gap: 6px;
    padding: 10px 16px;
    border-radius: 18px;
    line-height: 1.3;
  }
  .chcem {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chcem b {
    padding: 3px 12px;
    border-radius: 99px;
    background: var(--pero);
    color: var(--na-pere);
    font-size: 0.875rem;
    font-weight: 640;
  }
  .luka {
    position: relative;
    display: grid;
    flex: 1;
    align-content: end;
    container-type: size;
    min-height: 150px;
    padding: 8px 8px 12px;
    border-radius: 22px;
    box-shadow: var(--tien-1);
  }
  .rodicia {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    gap: 4px;
    align-items: center;
    justify-items: center;
    position: relative;
    width: min(100%, 560px);
    margin: 0 auto;
  }
  .miesto {
    display: grid;
    place-items: center;
    width: min(100%, 92cqh, 240px);
    aspect-ratio: 1;
  }
  .prazdne {
    border: 3px dashed rgb(255 255 255 / 0.85);
    border-radius: 28px;
  }
  .stitok {
    padding: 6px 12px;
    border-radius: 12px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    color: var(--text);
    font-size: 0.875rem;
    font-weight: 580;
    line-height: 1.25;
    text-align: center;
  }
  .srdce {
    width: 34px;
    fill: #ffffffb0;
    stroke: #ffffff;
    stroke-width: 2;
  }
  .srdce.ma {
    fill: #ff5f6b;
  }
  .obr {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
  .vrh {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
    position: relative;
    width: min(100%, 720px, max(200px, (100cqh - 92px) * 3.4));
    margin: 0 auto;
  }
  @container (max-aspect-ratio: 9/10) {
    .vrh {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      width: min(100%, 100cqh - 190px);
    }
  }
  .mlada {
    display: grid;
    place-items: center;
    min-width: 0;
  }
  .mlada button {
    display: grid;
    gap: 2px;
    justify-items: center;
    width: 100%;
    padding: 2px 2px 6px;
    border: 3px solid transparent;
    border-radius: 20px;
    background: none;
  }
  .mlada button:not(:disabled):hover {
    background: #ffffff40;
  }
  .dobra button {
    border-color: #ffd54a;
    background: #ffffff59;
  }
  .vajce {
    width: 62%;
    filter: drop-shadow(0 4px 4px rgb(20 50 30 / 0.35));
    transform-origin: 50% 90%;
  }
  .rozhodnutie {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: center;
    padding-top: 6px;
  }
  .alely {
    display: inline-flex;
    gap: 2px;
    padding: 3px 5px;
    border-radius: 99px;
    background: var(--papier);
    box-shadow: var(--tien-1);
  }
  i {
    display: block;
    width: 14px;
    height: 14px;
    border: 2px solid rgb(20 40 50 / 0.35);
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #fff, var(--p) 55%);
  }
  i.skryta {
    border-style: dashed;
    border-color: rgb(20 40 50 / 0.6);
  }
  /* V rohu lúky, kde nezaberá miesto tlačidlám ani na úzkom telefóne. */
  .znovu {
    position: absolute;
    top: 8px;
    left: 8px;
    z-index: 3;
  }
  .znovu:not(:empty) + .sprava {
    left: 64px;
  }
  .sprava {
    position: absolute;
    top: 10px;
    right: 8px;
    left: 8px;
    z-index: 2;
    display: grid;
    justify-items: center;
    pointer-events: none;
  }
  .tabulka {
    display: grid;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 20px;
  }
  .volba {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .volba button {
    flex: none;
    min-height: 44px;
    padding: 4px 14px;
    border: 0;
    border-radius: 99px;
    background: var(--papier-2);
    color: var(--text);
    font-size: 0.875rem;
    font-weight: 600;
  }
  .volba [aria-checked='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .punnett {
    display: flex;
    gap: 16px;
    align-items: center;
  }
  .stvorec {
    display: grid;
    flex: none;
    grid-template-columns: 26px 56px 56px;
    gap: 3px;
    align-items: center;
    justify-items: center;
  }
  .bunka {
    display: grid;
    place-items: center;
    width: 100%;
    height: 32px;
    border: 2px solid transparent;
    border-radius: 9px;
    background: var(--papier-2);
  }
  .bunka .alely {
    box-shadow: none;
  }
  .chcena {
    border-color: #e3a613;
  }
  .punnett ul {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    font-size: 0.9375rem;
    line-height: 1.2;
    list-style: none;
  }
  .stado {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .stado button,
  .volne {
    min-width: 0;
    min-height: 74px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--papier);
  }
  .stado button {
    display: grid;
    justify-items: center;
    padding: 2px 4px 6px;
    box-shadow: var(--hrana), var(--tien-1);
  }
  .stado .obr {
    width: min(100%, 9.5vh, 84px);
  }
  .stado .vybrany {
    border-color: #ff5f6b;
  }
  .stado .pustit {
    border-color: var(--text-3);
    border-style: dashed;
  }
  .volne {
    background: none;
    border: 2px dashed var(--linka, #8884);
  }
  .ovladanie {
    position: sticky;
    bottom: 0;
    z-index: 3;
    display: flex;
    gap: 8px;
  }
  .ovladanie .tl {
    flex: 1 1 auto;
    min-width: 0;
    padding-inline: 8px;
    font-size: min(1rem, 4.2vw);
  }
  .ovladanie .hlavne {
    flex-grow: 2;
  }
  /* Na najužšom telefóne majú prednosť slová. */
  @media (max-width: 340px) {
    .ovladanie :global(svg) {
      display: none;
    }
  }
  .dna {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .javisko {
    position: relative;
    display: grid;
    flex: 1;
    align-items: center;
    min-height: 220px;
    border-radius: 24px;
    background: radial-gradient(80% 60% at 30% 0%, oklch(46% calc(0.12 * var(--cs)) 265), transparent), linear-gradient(160deg, oklch(30% calc(0.09 * var(--cs)) 275), oklch(20% calc(0.06 * var(--cs)) 255));
    box-shadow: inset 0 1px 0 #ffffff40, var(--tien-2);
    container-type: size;
    overflow: hidden;
  }
  .pozadie {
    position: absolute;
    width: 100%;
    height: 100%;
    rotate: -8deg;
    scale: 1.25;
  }
  .dna ol {
    position: relative;
    box-sizing: border-box;
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
    display: flex;
    gap: 7px;
    width: max-content;
    margin: 0 auto;
    padding: 30px 22px;
    list-style: none;
  }
  .dna li {
    transform: translateY(calc(sin(var(--i) * 0.62rad) * 15px));
  }
  .dna li button {
    display: grid;
    justify-items: center;
    padding: 2px;
    border: 0;
    border-radius: 16px;
    background: none;
    color: inherit;
  }
  .dna li b {
    display: grid;
    place-items: center;
    width: clamp(44px, 13cqh, 60px);
    height: clamp(44px, 13cqh, 60px);
    border-radius: 16px;
    box-shadow: inset 0 2px 0 #ffffff80, inset 0 -3px 0 #0003, 0 3px 6px #0006;
    color: #1d2b38;
    font-size: 1.25rem;
    font-weight: 800;
  }
  .most {
    width: 10px;
    height: clamp(40px, 17cqh, 96px);
    border-radius: 4px;
    background: #ffffff38;
  }
  .most.pevny {
    background: linear-gradient(#fff3c4, #ffd54a);
    box-shadow: 0 0 10px #ffd54a90;
  }
  .A {
    background: #ff8a70;
  }
  .T {
    background: #ffcf4d;
  }
  .C {
    background: #63cf98;
  }
  .G {
    background: #64b2f5;
  }
  .dna li .nic {
    border: 3px dashed #ffffff80;
    box-shadow: none;
  }
  .teraz .nic,
  .teraz button {
    outline: 3px solid #fff;
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .triasa {
      animation: tras var(--pohyb) linear;
    }
  }
  @keyframes tras {
    25% {
      margin-inline: -5px 5px;
    }
    75% {
      margin-inline: 5px -5px;
    }
  }
  .pismena {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    width: min(100%, 520px);
    margin: 0 auto;
  }
  .pismena button {
    display: grid;
    justify-items: center;
    min-height: 74px;
    padding: 8px 4px;
    border: 0;
    border-radius: 20px;
    box-shadow: inset 0 2px 0 #ffffff80, inset 0 -4px 0 #0002, var(--tien-2);
    color: #1d2b38;
  }
  .pismena button:disabled {
    filter: saturate(0.35);
    opacity: 0.7;
  }
  .pismena b {
    font-size: 1.6rem;
    font-weight: 800;
    line-height: 1.1;
  }
  .pismena span {
    font-size: min(0.8125rem, 3.4vw);
    font-weight: 600;
  }
  .zaver {
    display: grid;
    gap: 8px;
    width: min(100%, 480px);
    margin: 0 auto;
    padding: 16px;
    border-radius: 22px;
    text-align: center;
  }
  .karta {
    display: grid;
    gap: 6px;
    width: min(100%, 720px);
    margin-inline: auto;
    padding: 16px 18px;
    border-radius: 20px;
    line-height: 1.45;
  }
  @media (max-height: 640px) {
    .chov,
    .dna {
      overflow-y: auto;
    }
    .lava {
      flex: 1 0 auto;
      min-height: 240px;
    }
  }
  @media (min-width: 900px), (orientation: landscape) and (max-height: 520px) {
    .chov {
      flex-direction: row;
      gap: 18px;
    }
    .prava {
      flex: 0 1 420px;
      align-content: center;
      overflow-y: auto;
    }
  }
  @media (orientation: landscape) and (max-height: 520px) {
    .chov {
      gap: 10px;
    }
    .lava {
      flex: 1 1 0;
      min-width: 0;
      min-height: 0;
    }
    .prava {
      flex: 0 0 min(50%, 400px);
      align-content: start;
    }
    .zadanie {
      padding: 6px 14px;
    }
    .luka {
      min-height: 120px;
    }
    .stado button {
      min-height: 60px;
    }
    .rozhodnutie .stitok {
      display: none;
    }
    .dna {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      grid-template-columns: minmax(0, 1fr) 200px;
    }
    .dna .zadanie {
      grid-column: 1 / -1;
    }
    .dna .javisko {
      min-height: 0;
    }
    .pismena {
      grid-template-columns: 1fr 1fr;
      width: 100%;
    }
    .zaver {
      align-self: center;
      padding: 10px;
      font-size: 0.875rem;
    }
    .dna ol {
      padding-block: 18px;
    }
  }
</style>
