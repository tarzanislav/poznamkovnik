<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Ponuky pod pohľadnicou: papier, nálepky, kytica a veniec, text a farba nálepky. Hore záložky, pod nimi dlaždice. -->
<script lang="ts" module>
  export type Cast = 'papier' | 'nalepky' | 'kytica' | 'text' | 'farba'
  /** Naposledy otvorené záložky, kým je aplikácia otvorená. */
  const kde = $state<{ papier: 'farba' | 'vzor' | 'ram' | 'trhany'; nalepky: Skupina | 'moje'; vazba: 'druhy' | 'ladenie' | 'hustota' | 'stuha'; text: 'pismo' | 'podklad' | 'farba' }>({ papier: 'farba', nalepky: 'kvety', vazba: 'druhy', text: 'pismo' })
  import type { Skupina } from './nalepky'
</script>

<script lang="ts">
  import { oznam } from '../../../lib/toasty.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj } from '../zvuky.svelte'
  import Kreslenie from './Kreslenie.svelte'
  import { vzorkaStitka } from './kresli'
  import { MENA_KVETOV, MENA_VETVICIEK } from './kvety'
  import { type Atrament, ATRAMENTY, druh, FARBY, FARBY_PAPIERA, type Karta, MENA_ATRAMENTOV, NAJVIAC_VLASTNYCH, naMedze, PAPIERE, type Papier, RAMY, REZY, STITKY, TRHANIA, type VecText, type VecVazba, type VlastnaNalepka, VZORY, ZAROVNANIA } from './logika'
  import { type IdNalepky, SKUPINY, vSkupine } from './nalepky'
  import { drobny, kedVidno } from './nahlady'
  import { kresliPapier } from './papier'
  import { HUSTOTY, LADENIA, type Rastlina, vzorkaLadenia } from './skladba'
  import type { Stav } from './stav.svelte'
  import { poloz } from './stetec'

  let { stav, cast, vlastne, ulozNalepky, karty, priania, zamiesaj, pis }: {
    stav: Stav
    cast: Cast
    vlastne: readonly VlastnaNalepka[]
    ulozNalepky: (n: readonly VlastnaNalepka[]) => void
    karty: readonly Karta[]
    priania: readonly string[]
    zamiesaj: () => void
    pis: (novy: boolean) => void
  } = $props()

  const t = $derived(htxt().pohladnice)
  const p = $derived(stav.karta.p)
  const vec = $derived(stav.vec)
  const vazba = $derived(vec?.d === 'k' || vec?.d === 'e' ? vec : undefined)
  const text = $derived<VecText | VecVazba | undefined>(vec?.d === 't' || vec?.d === 'e' ? vec : undefined)
  const moje = $derived(vlastne.filter((n) => !n.skryta))
  let kresli = $state(false)

  const nazvyFarieb = $derived.by(() => {
    const f = htxt().tvorive.farby
    return [f.f0, f.f1, f.f3, f.f4, f.f5, f.f6, f.f7, f.f8, f.f9, t.purpurova, f.f10, f.f13, f.f12, t.papiere.biela]
  })
  const klik = (co: () => void) => () => (co(), zahraj('vyber'))

  /** Výrez papiera: taký kúsok, aby bolo vidno celý vzor alebo celý rám. */
  const papier = (z: Partial<Papier>, cely: boolean) =>
    kedVidno((c, w, h) => {
      const q: Papier = { ...p, ...z }
      const k = cely ? w / 1000 : w / 330
      c.scale(k, k)
      kresliPapier(c, k, cely ? 1000 : 330, cely ? (1000 * h) / w : (330 * h) / w, q)
    })
  const nalepka = (i: IdNalepky, f = -1) =>
    kedVidno((c, w, h) => {
      const d = druh(i)
      const k = Math.min(w / 112, h / ((d.vyska ?? 50) * 2 + 12))
      poloz(c, drobny.nalepka(i, f, k), w / 2, h / 2, k, 0, false, d.bezOkraja === 'farba' ? 0 : 0.34)
    })
  const mojaNalepka = (n: VlastnaNalepka) =>
    kedVidno((c, w, h) => {
      drobny.vlastne = vlastne
      const k = Math.min(w, h) / 112
      const o = drobny.vlastna(n.id, k)
      if (o) poloz(c, o, w / 2, h / 2, k, 0)
    })
  const ukazkaVazby = (d: 'k' | 'e') =>
    kedVidno((c, w, h) => {
      const k = w / 208
      poloz(c, drobny.vazba({ d, x: 0, y: 0, v: 200, u: 0, zr: false, t: '', a: 'tmava', rez: 'silny', nadpis: true, kam: 'stred', druhy: d === 'k' ? ['ruza', 'pivonka', 'margareta', 'eukalypt', 'zavoj'] : ['slnecnica', 'margareta', 'nevadza', 'jarny'], hustota: 1, ladenie: d === 'k' ? 'ruzove' : 'prirodne', zarodok: d === 'k' ? 107 : 138, stuha: -1 }, k), w / 2, h / 2, k, 0)
    })
  const stitok = (s: VecText['p'], f: VecText['pf']) => kedVidno((c, w, h) => vzorkaStitka(c, w, h, s, f))

  function prepniDruh(d: Rastlina) {
    if (!vazba) return
    const je = vazba.druhy.includes(d)
    if (je && vazba.druhy.length === 1) return void oznam(t.asponJeden, { ms: 2500 })
    stav.zmenVybranu({ druhy: je ? vazba.druhy.filter((x) => x !== d) : [...vazba.druhy, d] })
    zahraj(je ? 'vyber' : 'poloz')
  }
  function novaNalepka() {
    if (moje.length >= NAJVIAC_VLASTNYCH) return void oznam(t.plnaPolica)
    kresli = true
  }
  function hotovaNalepka(n: VlastnaNalepka) {
    kresli = false
    ulozNalepky([...vlastne, n])
    stav.pridajVlastnu(n)
  }
  /** Zmazaná zmizne z ponuky; kým je na niektorej pohľadnici, kresba ostane uložená. */
  function zmazNalepku(n: VlastnaNalepka) {
    const pred = vlastne
    const pouzita = [stav.karta, ...karty].some((k) => k.veci.some((v) => v.d === 'v' && v.i === n.id))
    ulozNalepky(pouzita ? vlastne.map((x) => (x.id === n.id ? { ...x, skryta: true as const } : x)) : vlastne.filter((x) => x.id !== n.id))
    zahraj('spat')
    oznam(t.zmazanaNalepka, { ms: 8000, akcia: { text: txt().spolocne.vziatSpat, spusti: () => ulozNalepky(pred) } })
  }
  /** Písmo o pätinu väčšie alebo menšie; vo venci rastie s ním aj veniec. */
  const pismoKrat = (krat: number) => text && stav.zmenVybranu({ v: naMedze(text.d, text.v * krat) })
</script>

{#snippet zalozky(zoznam: readonly (readonly [string, string])[], teraz: string, zvol: (k: string) => void)}
  <div class="zalozky">{#each zoznam as [k, nazov] (k)}<button type="button" aria-pressed={k === teraz} onclick={klik(() => zvol(k))}>{nazov}</button>{/each}</div>
{/snippet}
{#snippet kolieska(zoznam: readonly string[], farby: readonly string[], mena: readonly string[], teraz: string, zvol: (k: string) => void)}
  {#each zoznam as k, i (k)}<button type="button" class="koliesko" aria-pressed={k === teraz} aria-label={mena[i]} title={mena[i]} onclick={() => zvol(k)}><span style:background={farby[i]}></span></button>{/each}
{/snippet}
{#snippet farbyPapiera(teraz: string, zvol: (k: never) => void)}
  {@render kolieska(FARBY_PAPIERA, FARBY_PAPIERA.map((f) => PAPIERE[f]), FARBY_PAPIERA.map((f) => t.papiere[f]), teraz, zvol as (k: string) => void)}
{/snippet}

{#if cast === 'papier'}
  {@render zalozky([['farba', t.papier.farba], ['vzor', t.papier.vzor], ['ram', t.papier.ram], ['trhany', t.papier.trhany]], kde.papier, (k) => (kde.papier = k as typeof kde.papier))}
  {#key kde.papier}
    <div class="obsah" class:volne={kde.papier === 'farba'}>
      {#if kde.papier === 'farba'}{@render farbyPapiera(p.f, (f) => stav.papier({ f }))}
      {:else if kde.papier === 'vzor'}
        {#each VZORY as v (v)}<button type="button" class="dlazdica" aria-pressed={p.v === v} onclick={() => stav.papier({ v })}>{#key p.f}<canvas {@attach papier({ v, r: 'ziadny', t: 'ziadny' }, false)} aria-hidden="true"></canvas>{/key}<span>{t.vzory[v]}</span></button>{/each}
      {:else if kde.papier === 'ram'}
        {#each RAMY as r (r)}<button type="button" class="dlazdica" aria-pressed={p.r === r} onclick={() => stav.papier({ r })}>{#key p.f + p.v}<canvas {@attach papier({ r, t: 'ziadny' }, true)} aria-hidden="true"></canvas>{/key}<span>{t.ramy[r]}</span></button>{/each}
      {:else}
        {#each TRHANIA as x (x)}<button type="button" class="dlazdica" aria-pressed={p.t === x} onclick={() => stav.papier({ t: x })}>{#key p.f + p.tf + p.tv}<canvas {@attach papier({ t: x, r: 'ziadny', v: 'ziadny' }, true)} aria-hidden="true"></canvas>{/key}<span>{t.trhania[x]}</span></button>{/each}
        {#if p.t !== 'ziadny'}
          <i></i>{@render farbyPapiera(p.tf, (tf) => stav.papier({ tf }))}<i></i>
          {#each VZORY as tv (tv)}<button type="button" class="dlazdica" aria-pressed={p.tv === tv} onclick={() => stav.papier({ tv })}>{#key p.tf}<canvas {@attach papier({ f: p.tf, v: tv, r: 'ziadny', t: 'ziadny' }, false)} aria-hidden="true"></canvas>{/key}<span>{t.vzory[tv]}</span></button>{/each}
        {/if}
      {/if}
    </div>
  {/key}
{:else if cast === 'nalepky'}
  {@render zalozky([...SKUPINY.map((s) => [s, t.skupiny[s]] as const), ['moje', t.skupiny.moje]], kde.nalepky, (k) => (kde.nalepky = k as typeof kde.nalepky))}
  {#key kde.nalepky}
    <div class="obsah mriezka">
      {#if kde.nalepky === 'moje'}
        <button type="button" class="nakresli" onclick={novaNalepka}><IkonaHry meno="ceruzka" /><span>{t.nakreslit}</span></button>
        {#each moje as n, i (n.id)}
          <div class="vlastna">
            <button type="button" class="nalepka" aria-label={t.vlastna(i + 1)} onclick={() => stav.pridajVlastnu(n)}><canvas {@attach mojaNalepka(n)} aria-hidden="true"></canvas></button>
            <button type="button" class="prec" aria-label="{t.zmazatNalepku}: {t.vlastna(i + 1)}" onclick={() => zmazNalepku(n)}><IkonaHry meno="kos" velkost={19} /></button>
          </div>
        {/each}
      {:else}
        {#each vSkupine(kde.nalepky) as n (n)}<button type="button" class="nalepka" class:siroka={druh(n).vyska === 13} aria-label={t.mena[n]} title={t.mena[n]} onclick={() => stav.pridajNalepku(n)}><canvas {@attach nalepka(n)} aria-hidden="true"></canvas></button>{/each}
      {/if}
    </div>
  {/key}
{:else if cast === 'farba'}
  {#if vec?.d === 'n'}
    <div class="obsah volne">
      <button type="button" class="koliesko" aria-pressed={vec.f < 0} aria-label={t.povodna} title={t.povodna} onclick={klik(() => stav.zmenVybranu({ f: -1 }))}><span class="povodna" style:background={druh(vec.i).farba}><IkonaHry meno="znova" velkost={18} /></span></button>
      {@render kolieska(FARBY.map((_, i) => String(i)), FARBY, nazvyFarieb, String(vec.f), (k) => (stav.zmenVybranu({ f: Number(k) }), zahraj('vyber')))}
    </div>
  {/if}
{:else if cast === 'kytica'}
  {#if vazba}
    {@render zalozky([['druhy', t.vazba.druhy], ['ladenie', t.vazba.ladenie], ['hustota', t.vazba.hustota], ...(vazba.d === 'k' ? [['stuha', t.vazba.stuha] as const] : [])], vazba.d === 'e' && kde.vazba === 'stuha' ? 'druhy' : kde.vazba, (k) => (kde.vazba = k as typeof kde.vazba))}
    <div class="vazba">
      <button type="button" class="zamiesat" onclick={zamiesaj}><IkonaHry meno="zamiesat" velkost={26} /><span>{t.zamiesat}</span></button>
      {#if kde.vazba === 'ladenie'}
        <div class="obsah">
          {#each LADENIA as l (l)}<button type="button" class="dlazdica ladenie" aria-pressed={vazba.ladenie === l} onclick={klik(() => stav.zmenVybranu({ ladenie: l }))}><span class="bodky">{#each vzorkaLadenia(l) as f (f)}<b style:background={f}></b>{/each}</span><span>{t.ladenia[l]}</span></button>{/each}
        </div>
      {:else if kde.vazba === 'hustota'}
        <div class="obsah volne">{#each HUSTOTY as h (h)}<button type="button" class="slovo" aria-pressed={vazba.hustota === h} onclick={klik(() => stav.zmenVybranu({ hustota: h }))}>{t.hustoty[h]}</button>{/each}</div>
      {:else if kde.vazba === 'stuha' && vazba.d === 'k'}
        <div class="obsah volne">{@render kolieska(FARBY.map((_, i) => String(i)), FARBY, nazvyFarieb, String(vazba.stuha), (k) => (stav.zmenVybranu({ stuha: Number(k) }), zahraj('vyber')))}</div>
      {:else}
        <div class="obsah mriezka">{#each [...MENA_KVETOV, ...MENA_VETVICIEK] as d (d)}<button type="button" class="nalepka druh" aria-pressed={vazba.druhy.includes(d)} aria-label={t.mena[d]} title={t.mena[d]} onclick={() => prepniDruh(d)}><canvas {@attach kedVidno((c, w, h) => { const k = Math.min(w, h) / 112; poloz(c, drobny.rastlina(d, k), w / 2, h / 2, k, 0) })} aria-hidden="true"></canvas></button>{/each}</div>
      {/if}
    </div>
  {:else}
    <div class="nove">
      <button type="button" onclick={() => stav.pridajVazbu('k', '')}><canvas {@attach ukazkaVazby('k')} aria-hidden="true"></canvas><span>{t.kytica}</span></button>
      <button type="button" onclick={() => stav.pridajVazbu('e', priania[0]!)}><canvas {@attach ukazkaVazby('e')} aria-hidden="true"></canvas><span>{t.veniec}</span></button>
      <p class="male">{t.vazbaVeta}</p>
    </div>
  {/if}
{:else if text}
  {@render zalozky([['pismo', t.text.pismo], ...(text.d === 't' ? [['podklad', t.text.podklad] as const] : []), ['farba', t.text.farba]], text.d === 'e' && kde.text === 'podklad' ? 'pismo' : kde.text, (k) => (kde.text = k as typeof kde.text))}
  {#if kde.text === 'podklad' && text.d === 't'}
    <div class="obsah">
      {#each STITKY as s (s)}<button type="button" class="dlazdica" aria-pressed={text.p === s} onclick={klik(() => stav.zmenVybranu({ p: s }))}>{#key text.pf}<canvas class="nizka" {@attach stitok(s, text.pf)} aria-hidden="true"></canvas>{/key}<span>{t.stitky[s]}</span></button>{/each}
      <i></i>{@render farbyPapiera(text.pf, (pf) => stav.zmenVybranu({ pf }))}
    </div>
  {:else if kde.text === 'farba'}
    <div class="obsah volne">{@render kolieska(MENA_ATRAMENTOV, MENA_ATRAMENTOV.map((a) => ATRAMENTY[a][0]), MENA_ATRAMENTOV.map((a) => t.atramenty[a]), text.a, (a) => (stav.zmenVybranu({ a: a as Atrament }), zahraj('vyber')))}</div>
  {:else}
    <div class="obsah volne">
      {#each REZY as r (r)}<button type="button" class="slovo {r}" aria-pressed={text.rez === r} onclick={klik(() => stav.zmenVybranu({ rez: r }))}>{t.rezy[r]}</button>{/each}
      <button type="button" class="znak" aria-label={t.mensie} title={t.mensie} onclick={klik(() => pismoKrat(1 / 1.12))}><IkonaHry meno="minus" /></button>
      <button type="button" class="znak" aria-label={t.vacsie} title={t.vacsie} onclick={klik(() => pismoKrat(1.12))}><IkonaHry meno="plus" /></button>
      <button type="button" class="znak" aria-label={t.nadpis} title={t.nadpis} aria-pressed={text.nadpis} onclick={klik(() => stav.zmenVybranu({ nadpis: !text.nadpis }))}><IkonaHry meno="nadpisText" /></button>
      {#each ZAROVNANIA as z (z)}<button type="button" class="znak" aria-label={t.zarovnania[z]} title={t.zarovnania[z]} aria-pressed={text.kam === z} onclick={klik(() => stav.zmenVybranu({ kam: z }))}><IkonaHry meno={`${z}Text`} /></button>{/each}
    </div>
  {/if}
{:else}
  <div class="obsah volne priania">
    <button type="button" class="slovo pisat" onclick={() => pis(true)}><IkonaHry meno="ceruzka" velkost={20} />{t.pridatText}</button>
    {#each priania as x (x)}<button type="button" class="slovo" onclick={() => stav.pridajText(x)}>{x.replace('\n', ' ')}</button>{/each}
  </div>
{/if}

{#if kresli}<Kreslenie zavri={() => (kresli = false)} hotova={hotovaNalepka} />{/if}

<style>
  /* Ponuka má vždy rovnakú výšku, dlhší obsah sa posúva. */
  .zalozky {
    display: flex;
    gap: 4px;
    padding: 5px 8px 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .zalozky::-webkit-scrollbar {
    display: none;
  }
  .zalozky button {
    flex: none;
    min-height: 44px;
    padding: 0 13px;
    border: 0;
    border-bottom: 3px solid transparent;
    background: none;
    color: var(--text-2);
    font-size: 0.9375rem;
    font-weight: 600;
  }
  .zalozky button[aria-pressed='true'] {
    border-bottom-color: var(--pero);
    color: var(--text);
  }
  .obsah {
    display: flex;
    flex: 1;
    gap: 8px;
    align-items: center;
    min-width: 0;
    min-height: 0;
    padding: 8px 10px;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
  .obsah::-webkit-scrollbar {
    display: none;
  }
  :global(.panel:has(> .obsah)) {
    display: flex;
    flex-direction: column;
  }
  :global(.panel:has(> .vazba)) {
    display: flex;
    flex-direction: column;
  }
  .volne {
    flex-wrap: wrap;
    align-content: safe center;
    justify-content: center;
    gap: 6px 4px;
  }
  /* Na telefóne dva rady, ktoré sa posúvajú do strany; vedľa papiera obyčajná mriežka. */
  .mriezka {
    display: grid;
    grid-template-rows: repeat(2, minmax(0, 1fr));
    grid-auto-flow: column;
    grid-auto-columns: 56px;
    gap: 2px 4px;
    padding-block: 4px 6px;
  }
  .obsah > i {
    flex: none;
    width: 1px;
    height: 60px;
    background: var(--linka);
  }
  .dlazdica {
    display: grid;
    flex: none;
    gap: 3px;
    justify-items: center;
    width: 76px;
    padding: 4px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--text-2);
    font-size: 0.75rem;
    font-weight: 560;
    line-height: 1.15;
  }
  .dlazdica canvas {
    display: block;
    width: 52px;
    height: 56px;
    border-radius: 6px;
    box-shadow: 0 0 0 1px oklch(20% 0.02 300 / 0.14);
    filter: var(--cf);
  }
  .dlazdica .nizka {
    width: 68px;
    height: 46px;
    box-shadow: none;
  }
  .dlazdica[aria-pressed='true'] {
    background: var(--pero-jemne);
    box-shadow: inset 0 0 0 2px var(--pero);
    color: var(--text);
  }
  .koliesko {
    display: grid;
    flex: none;
    place-items: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
  }
  .koliesko span {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    box-shadow:
      inset 0 0 0 1px oklch(0% 0 0 / 0.2),
      inset 0 2px 3px oklch(100% 0 0 / 0.4),
      0 1px 3px oklch(0% 0 0 / 0.2);
    color: #2b2030;
    filter: var(--cf);
  }
  .povodna :global(svg) {
    padding: 2px;
    border-radius: 50%;
    background: #ffffffd9;
  }
  .koliesko[aria-pressed='true'] span {
    box-shadow:
      0 0 0 3px var(--papier),
      0 0 0 5.5px var(--text);
  }
  .nalepka {
    position: relative;
    min-width: 0;
    min-height: 44px;
    padding: 0;
    border: 0;
    border-radius: 14px;
    background: none;
    transition: transform var(--rychlo) var(--krivka);
  }
  .nalepka:active {
    transform: scale(0.9);
  }
  .nalepka canvas {
    position: absolute;
    inset: 1px;
    width: calc(100% - 2px);
    height: calc(100% - 2px);
    filter: var(--cf);
  }
  .siroka {
    grid-column: span 2;
  }
  .druh[aria-pressed='true'] {
    background: var(--pero-jemne);
    box-shadow: inset 0 0 0 2.5px var(--pero);
  }
  .druh[aria-pressed='false'] canvas {
    opacity: 0.62;
  }
  .vlastna {
    display: grid;
    grid-template-columns: 1fr 44px;
    grid-column: span 2;
    align-items: center;
    min-height: 0;
    border-radius: 16px;
    background: var(--papier-2);
  }
  .vlastna .nalepka {
    height: 100%;
  }
  .prec {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text-2);
  }
  .nakresli {
    display: grid;
    grid-row: span 2;
    grid-column: span 2;
    gap: 2px;
    place-content: center;
    place-items: center;
    min-height: 60px;
    padding: 4px 8px;
    border: 2px dashed var(--obrys);
    border-radius: 14px;
    background: none;
    color: var(--text);
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.15;
  }
  .slovo {
    display: flex;
    flex: none;
    gap: 6px;
    align-items: center;
    min-height: 44px;
    padding: 6px 14px;
    border: 0;
    border-radius: 22px;
    background: var(--papier-2);
    color: var(--text);
    font-size: 0.9375rem;
    line-height: 1.2;
    text-align: left;
  }
  .slovo[aria-pressed='true'],
  .znak[aria-pressed='true'] {
    background: var(--pero-jemne);
    box-shadow: inset 0 0 0 2px var(--pero);
  }
  .pisat {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
    font-weight: 600;
  }
  .silny {
    font-weight: 750;
  }
  .jemny {
    font-weight: 380;
    letter-spacing: 0.03em;
  }
  .kurziva {
    font-style: italic;
    font-weight: 540;
  }
  .znak {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 14px;
    background: var(--papier-2);
    color: var(--text);
  }
  .priania {
    justify-content: flex-start;
    align-content: flex-start;
    gap: 8px;
  }
  .vazba {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .zamiesat {
    display: grid;
    flex: none;
    align-self: center;
    gap: 3px;
    place-items: center;
    width: 84px;
    margin-left: 10px;
    padding: 12px 2px 10px;
    border: 0;
    border-radius: 18px;
    background: var(--lesk-pera), var(--pero);
    box-shadow: var(--tien-2);
    color: var(--na-pere);
    font-size: 0.8125rem;
    font-weight: 620;
    line-height: 1.15;
  }
  .zamiesat:active {
    transform: scale(0.95);
  }
  .ladenie {
    gap: 6px;
    padding: 10px 2px;
  }
  .bodky {
    display: flex;
    filter: var(--cf);
  }
  .bodky b {
    width: 26px;
    height: 26px;
    margin: 0 -4px;
    border-radius: 50%;
    box-shadow:
      inset 0 0 0 1px oklch(0% 0 0 / 0.16),
      0 1px 2px oklch(0% 0 0 / 0.2);
  }
  .nove {
    display: grid;
    grid-template-columns: auto auto 1fr;
    gap: 8px;
    align-items: center;
    height: 100%;
    padding: 8px 12px;
  }
  .nove button {
    display: grid;
    gap: 2px;
    justify-items: center;
    padding: 5px 6px 7px;
    border: 0;
    border-radius: 18px;
    background: var(--papier-2);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font-size: 0.875rem;
    font-weight: 620;
  }
  .nove canvas {
    width: clamp(78px, 24vw, 112px);
    aspect-ratio: 1;
    filter: var(--cf);
  }
  .nove p {
    color: var(--text-2);
    line-height: 1.3;
  }
  button:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: -2px;
  }
  @media (orientation: landscape) and (min-width: 600px) {
    .mriezka {
      grid-template-rows: none;
      grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
      grid-auto-flow: row;
      grid-auto-columns: auto;
      align-content: start;
    }
    .nalepka {
      height: 68px;
    }
    .nakresli {
      grid-row: auto;
    }
    .vazba {
      flex-direction: column;
    }
    .zamiesat {
      display: flex;
      gap: 10px;
      align-self: stretch;
      justify-content: center;
      width: auto;
      margin: 10px 12px 2px;
      font-size: 1rem;
    }
    .nove {
      grid-template-columns: 1fr 1fr;
      align-content: start;
      height: auto;
    }
    .nove canvas {
      width: min(100%, 140px);
    }
    .nove p {
      grid-column: span 2;
    }
    .obsah:not(.mriezka) {
      flex-wrap: wrap;
      align-content: flex-start;
    }
    .obsah > i {
      width: 100%;
      height: 1px;
    }
    .priania {
      flex: 1;
    }
  }
</style>
