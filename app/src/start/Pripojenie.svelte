<!-- SPDX-License-Identifier: MPL-2.0 -->
<!--
  Pripojenie tohto zariadenia: k môjmu účtu, k rodine, alebo obnova záchranným kódom.
  Vždy jedna otázka na obrazovke. Používa ho prvé spustenie aj Rodina a Nastavenia.
-->
<script lang="ts">
  import type { CieZariadenie, Jadro, Parovanie as TypParovania, Zaciatok } from '@poznamkovnik/jadro'
  import { kodChyby } from '../lib/app.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import { nadpisKroku } from '../lib/zameraj'
  import Parovanie from '../moduly/rodina/Parovanie.svelte'
  import Skener from '../moduly/rodina/Skener.svelte'
  import Ikona from '../prvky/Ikona.svelte'
  import type { MenoIkony } from '../prvky/ikony'
  import Segment from '../prvky/Segment.svelte'
  import Kresba from '../prvky/Kresba.svelte'

  let {
    zaciatok,
    len,
    rovnoClen = false,
    bezKodu = false,
    meno: povodneMeno = '',
    hotovo,
  }: {
    /** Volá sa až pri prvom kroku; môže hodiť `bez_prava`, ak je účet už v rodine. */
    zaciatok: () => Zaciatok
    /** Ak je jasné, čie zariadenie to je, obrazovka sa na to nepýta. */
    len?: 'moje' | 'clen'
    /** Prvé spustenie: človeka pozvali do rodiny a ťukol na to hneď na úvode. */
    rovnoClen?: boolean
    bezKodu?: boolean
    meno?: string
    /** Jadro príde len pri prvom spustení; inak sa aplikácia otvorí znova po udalosti `ucet_zmeneny`. */
    hotovo: (jadro: Jadro | undefined, kto: 'moje' | 'clen' | 'spolocne') => void
  } = $props()

  type Krok = 'cie' | 'meno' | 'sposob' | 'ukaz' | 'snimaj' | 'kod'
  // svelte-ignore state_referenced_locally
  let krok = $state<Krok>(len === 'clen' || rovnoClen ? 'meno' : len === 'moje' ? 'sposob' : 'cie')
  // svelte-ignore state_referenced_locally
  let kto = $state<'moje' | 'clen' | 'spolocne'>(len ?? (rovnoClen ? 'clen' : 'moje'))
  // svelte-ignore state_referenced_locally
  let meno = $state(povodneMeno)
  let rola = $state<'dospely' | 'dieta'>('dospely')
  let kod = $state('')
  let bezi = $state(false)
  let chyba = $state('')
  let parovanie = $state.raw<TypParovania>()
  let vysledok: Jadro | undefined

  const ucel = $derived(kto === 'moje' ? ('zariadenie' as const) : ('clen' as const))
  const cie = (): CieZariadenie => (kto === 'moje' ? { kto } : kto === 'spolocne' ? { kto, nazov: meno.trim() } : { kto, meno: meno.trim(), rola })

  function povedz(e: unknown) {
    const c = txt().parovanie.chyby
    const k = kodChyby(e) ?? 'ine'
    chyba = k in c ? c[k as keyof typeof c] : c.ine
  }

  async function zacni(ako: 'ukaz' | 'snimaj', text = '') {
    krok = ako
    chyba = ''
    parovanie = undefined
    try {
      const z = zaciatok()
      const v = ako === 'ukaz' ? await z.ukazQr(cie()) : await z.prijmiQr(text, ucel, cie())
      parovanie = v.parovanie
      v.dokoncene.then(
        (j) => (vysledok = j),
        () => {},
      )
    } catch (e) {
      povedz(e)
    }
  }

  async function obnov(e: SubmitEvent) {
    e.preventDefault()
    bezi = true
    chyba = ''
    try {
      hotovo(await zaciatok().obnovZKodu(kod), 'moje')
    } catch (x) {
      const k = kodChyby(x)
      chyba = k === 'neplatne' ? txt().pripojenie.obnovaZle : k === 'offline' ? txt().pripojenie.netrebaSiet : txt().spolocne.nepodariloSa
    } finally {
      bezi = false
    }
  }

  const ZNAKOV = 32
  const napisane = $derived(kod.replace(/[\s-]/g, '').length)
  /** Kód sa pri písaní delí po štyroch ako na papieri, aby sa dalo sledovať, kde človek je. Do textu pred kurzorom sa nezasahuje. */
  function pisanyKod(e: Event) {
    const pole = e.currentTarget as HTMLTextAreaElement
    const maze = (e as InputEvent).inputType?.startsWith('delete')
    if (maze || pole.selectionStart !== pole.value.length) return
    kod = (kod.replace(/[\s-]/g, '').match(/.{1,4}/g) ?? []).join('-')
  }

  const moznosti = $derived<readonly { ikona: MenoIkony; kresba: string; nazov: string; popis: string; akcia: () => void }[]>([
    { ikona: 'telefon', kresba: 'moje', nazov: txt().pripojenie.moje, popis: txt().pripojenie.mojePopis, akcia: () => ((kto = 'moje'), (krok = 'sposob')) },
    { ikona: 'rodina', kresba: 'rodina', nazov: txt().pripojenie.clen, popis: txt().pripojenie.clenPopis, akcia: () => ((kto = 'clen'), (krok = 'meno')) },
    { ikona: 'tablet', kresba: 'spolocne', nazov: txt().pripojenie.spolocne, popis: txt().pripojenie.spolocnePopis, akcia: () => ((kto = 'spolocne'), (krok = 'meno')) },
    ...(bezKodu ? [] : [{ ikona: 'kluc' as const, kresba: 'kluc', nazov: txt().pripojenie.kod, popis: txt().pripojenie.kodPopis, akcia: () => (krok = 'kod') }]),
  ])
</script>

<div class="pripojenie">
  {#if chyba && krok !== 'kod'}
    <p role="alert">{chyba}</p>
    <button class="tl" onclick={() => ((chyba = ''), (parovanie = undefined), (krok = 'sposob'))}>{txt().start.skusitZnova}</button>
  {:else if krok === 'cie'}
    <div class="kresba"><Kresba meno="zaciatok-pripojit" velkost={132} scena /></div>
    <h2 use:nadpisKroku>{txt().pripojenie.otazka}</h2>
    <ul>
      {#each moznosti as m (m.nazov)}
        <li>
          <button class="volba" onclick={m.akcia}>
            <span class="obraz"><Kresba meno="zaciatok-{m.kresba}" velkost={72} scena>{#snippet inak()}<span class="ikona"><Ikona meno={m.ikona} /></span>{/snippet}</Kresba></span>
            <span class="text"><b>{m.nazov}</b><span class="male tlmene">{m.popis}</span></span>
            <Ikona meno="dalej" velkost={20} />
          </button>
        </li>
      {/each}
    </ul>
  {:else if krok === 'meno'}
    <form
      onsubmit={(e) => {
        e.preventDefault()
        if (meno.trim()) krok = 'sposob'
      }}
    >
      <label><span class="popis-pola" use:nadpisKroku>{kto === 'spolocne' ? txt().pripojenie.menoZariadenia : txt().pripojenie.meno}</span><input class="pole" bind:value={meno} placeholder={kto === 'spolocne' ? txt().pripojenie.menoZariadeniaPriklad : txt().pripojenie.menoPriklad} maxlength="40" autocomplete="off" /></label>
      {#if kto === 'clen'}<Segment popis={txt().rodina.rolaNadpis} hodnota={rola} zmena={(r) => (rola = r)} moznosti={[{ id: 'dospely', text: txt().pripojenie.somDospely }, { id: 'dieta', text: txt().pripojenie.somDieta }]} />{/if}
      <button class="tl hlavne siroke" disabled={!meno.trim()}>{txt().spolocne.dalej}</button>
    </form>
  {:else if krok === 'sposob'}
    <p use:nadpisKroku>{kto === 'moje' ? txt().pripojenie.snimajZariadenie : kto === 'spolocne' ? txt().pripojenie.snimajSpolocne : txt().pripojenie.snimajClena}</p>
    <button class="tl hlavne siroke" onclick={() => ((parovanie = undefined), (krok = 'snimaj'))}><Ikona meno="fotka" velkost={22} />{txt().pripojenie.nasnimat}</button>
    <button class="tl siroke" onclick={() => zacni('ukaz')}><Ikona meno="qr" velkost={22} />{txt().pripojenie.ukazat}</button>
  {:else if krok === 'kod'}
    <h2 use:nadpisKroku>{txt().pripojenie.obnovaNadpis}</h2>
    <p>{txt().pripojenie.obnovaText}</p>
    <form onsubmit={obnov}>
      <textarea class="pole kod" rows="3" bind:value={kod} aria-label={txt().pripojenie.obnovaPole} aria-invalid={!!chyba} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" spellcheck="false" oninput={pisanyKod}></textarea>
      {#if napisane > 0 && napisane !== ZNAKOV}<p class="male tlmene cisla">{txt().pripojenie.obnovaPocet(napisane)}</p>{/if}
      {#if chyba}<p class="zle" role="alert">{chyba}</p>{/if}
      <button class="tl hlavne siroke" disabled={bezi || napisane < ZNAKOV}>{bezi ? txt().pripojenie.obnovaBeziac : txt().pripojenie.obnovaHotovo}</button>
    </form>
  {:else if parovanie}
    {#key parovanie}
      <Parovanie {parovanie} {ucel} kMomuUctu nadpis={len ? 'h3' : 'h2'} navod={kto === 'moje' ? txt().pripojenie.ukazZariadenie : kto === 'spolocne' ? txt().pripojenie.ukazSpolocne : txt().pripojenie.ukazClena} znova={() => (krok === 'ukaz' ? zacni('ukaz') : ((parovanie = undefined), (krok = 'snimaj')))} koniec={() => hotovo(vysledok, kto)} />
    {/key}
  {:else if krok === 'snimaj'}
    <Skener nacitane={(text) => zacni('snimaj', text)} />
    <button class="tl tiche siroke" onclick={() => zacni('ukaz')}><Ikona meno="qr" velkost={22} />{txt().pripojenie.ukazat}</button>
  {:else}
    <p class="tlmene">{txt().spolocne.nacitavaSa}…</p>
  {/if}
</div>

<style>
  .kresba {
    height: 132px;
  }
  @media (max-height: 640px) {
    .kresba {
      display: none;
    }
  }
  .pripojenie,
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  ul {
    border-top: 1px solid var(--linka);
  }
  .volba {
    display: flex;
    align-items: center;
    gap: var(--m-4);
    width: 100%;
    min-height: 76px;
    padding: 10px 4px;
    border: 0;
    border-bottom: 1px solid var(--linka);
    background: none;
    text-align: left;
  }
  .volba:hover {
    background: var(--papier-2);
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: break-word;
  }
  /* Najdlhšie názvy (ruština) sa pri dvojnásobnom písme zmestia celé. */
  .text b {
    font-size: min(1em, 6.2vw);
  }
  .text .male {
    font-size: min(var(--p-2), 8vw);
  }
  .obraz {
    display: grid;
    flex: none;
    place-items: center;
    width: clamp(44px, 62vw - 176px, 84px);
    min-height: clamp(44px, 62vw - 176px, 72px);
  }
  .obraz :global(img) {
    max-width: 100%;
    height: auto;
  }
  .ikona {
    display: grid;
    flex: none;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: var(--pero-jemne);
    color: var(--pero);
  }
  .kod {
    font-size: 1.2rem;
    font-weight: 590;
    letter-spacing: 0.06em;
    line-height: 1.5;
    text-transform: uppercase;
    resize: none;
  }
  .kod::placeholder {
    font-weight: 400;
    letter-spacing: 0.02em;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
</style>
