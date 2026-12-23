<!-- SPDX-License-Identifier: MPL-2.0 -->
<!--
  Jedno párovanie od QR kódu po hotovo (0003 §5.2). Obrazovka len ukazuje, čo jadro hlási,
  a posiela potvrdenie. Čísla opisujú obe strany: najprv z pripájaného zariadenia sem, potom naopak;
  inak by sa nové zariadenie dalo pripojiť k účtu niekoho, kto kód len odfotil.
-->
<script lang="ts">
  import type { Parovanie, Rola } from '@poznamkovnik/jadro'
  import { tick } from 'svelte'
  import { kodChyby } from '../../lib/app.svelte'
  import { odpocet } from '../../lib/cas'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { strateny, zameraj } from '../../lib/zameraj'
  import Ikona from '../../prvky/Ikona.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import Qr from './Qr.svelte'

  let {
    parovanie,
    navod,
    kMomuUctu = false,
    nadpis = 'h3',
    ucel,
    znova,
    koniec,
  }: {
    parovanie: Parovanie
    /** Veta nad QR kódom. */
    navod: string
    /** Toto zariadenie sa pripája (prijíma), nie odovzdáva. */
    kMomuUctu?: boolean
    /** Úroveň nadpisu kroku: v okne je nad ním nadpis okna (h2), na prvom spustení nadpis stránky (h1). */
    nadpis?: 'h2' | 'h3'
    ucel: 'zariadenie' | 'clen'
    znova: () => void
    koniec: () => void
  } = $props()

  const stav = sleduj(() => parovanie.stav)
  let teraz = $state(Date.now())
  let kod = $state('')
  let zlyKod = $state(false)
  let posiela = $state(false)
  let rola = $state<'dospely' | 'dieta' | undefined>()

  const s = $derived(stav.hodnota)
  const ostava = $derived(parovanie.plati_do - teraz)
  const cista = $derived(kod.replace(/\D/g, ''))
  const zvolenaRola = $derived<Rola>(rola ?? (s?.krok === 'caka_na_potvrdenie' ? s.navrhovanaRola : undefined) ?? 'dospely')

  /** Pripája sa tablet v kuchyni, nie človek; kto to je, povedal už na svojej strane. */
  const spolocne = $derived(s?.krok === 'caka_na_potvrdenie' && s.navrhovanaRola === 'zariadenie')

  $effect(() => {
    const casovac = setInterval(() => (teraz = Date.now()), 1000)
    return () => clearInterval(casovac)
  })
  // Odchod z obrazovky párovanie zruší, aby kód neostal platiť bez dozoru.
  $effect(() => {
    const p = parovanie
    return () => {
      const krok = p.stav.hodnota().krok
      if (krok !== 'hotovo' && krok !== 'zlyhalo') void p.zrus().catch(() => {})
    }
  })

  async function potvrd(bezZlucenia = false) {
    posiela = true
    zlyKod = false
    try {
      await parovanie.potvrd({
        kod: cista,
        ...(ucel === 'clen' && !kMomuUctu ? { rola: zvolenaRola as 'dospely' | 'dieta' | 'zariadenie' } : {}),
        ...(bezZlucenia ? { bezZlucenia } : {}),
      })
    } catch (chyba) {
      if (kodChyby(chyba) === 'neplatne') {
        zlyKod = true
        kod = ''
      }
    } finally {
      posiela = false
    }
  }

  /**
   * Kroky sa menia aj samy, podľa druhého zariadenia. Kto má fokus inde (na tlačidle Zavrieť), tomu ich čítačka povie;
   * komu tlačidlo práve zmizlo, tomu sa fokus presunie na nový krok, a ten sa tým prečíta. Nikdy nie oboje.
   */
  let hlas = $state('')
  function ohlasKrok(prvok: HTMLElement) {
    void tick().then(() => {
      if (strateny()) zameraj(prvok)
      else hlas = prvok.ariaLabel ?? prvok.innerText
    })
  }

  const chyba = $derived.by(() => {
    if (s?.krok !== 'zlyhalo') return ''
    const c = txt().parovanie.chyby
    return s.kod in c ? c[s.kod as keyof typeof c] : c.ine
  })
</script>

{#snippet cislice(co: string, sest: string)}
  <div class="kod">
    <p>{co}</p>
    <p class="cislice cisla" role="img" aria-label={[...sest].join(' ')}><span>{sest.slice(0, 3)}</span><span>{sest.slice(3)}</span></p>
  </div>
{/snippet}

<div class="len-citacka" aria-live="polite">{hlas}</div>
<div class="parovanie">
  {#if !s || s.krok === 'caka_na_druhu_stranu'}
    {#if parovanie.qr && ostava > 0}
      <p use:ohlasKrok>{navod}</p>
      <Qr text={parovanie.qr} popis={txt().parovanie.qrPopis} />
      <p class="male tlmene stred cisla">{txt().parovanie.platiEste(odpocet(ostava))}</p>
    {:else if parovanie.qr}
      <p class="velke" use:ohlasKrok>{txt().parovanie.vyprsalo}</p>
      <button class="tl hlavne" onclick={znova}>{txt().parovanie.novyKod}</button>
    {:else}
      <p class="velke" use:ohlasKrok>{txt().parovanie.caka}</p>
    {/if}
  {:else if s.krok === 'caka_na_potvrdenie'}
    <svelte:element this={nadpis} class="krok" use:ohlasKrok>{kMomuUctu ? (ucel === 'clen' ? txt().parovanie.pripajasSaRodina(s.popis) : txt().parovanie.pripajasSaUcet(s.popis)) : txt().parovanie.pripajaSa(s.popis)}</svelte:element>

    {#if s.odovzdava}
      <p class="pozor"><Ikona meno="pozor" velkost={22} /><span>{s.odovzdava === 'cely_ucet' ? txt().parovanie.varovanieUcet : spolocne ? txt().parovanie.varovanieSpolocne : zvolenaRola === 'dieta' ? txt().parovanie.varovanieRodina : txt().parovanie.varovanieDospeli}</span></p>
    {/if}
    {#if ucel === 'clen' && !kMomuUctu && !spolocne}
      <div>
        <span class="popis-pola">{txt().parovanie.rola}</span>
        <Segment
          popis={txt().parovanie.rola}
          hodnota={zvolenaRola === 'dieta' ? 'dieta' : 'dospely'}
          zmena={(r) => (rola = r)}
          moznosti={[
            { id: 'dospely', text: txt().rodina.rolyDlhe.dospely },
            { id: 'dieta', text: txt().rodina.rolyDlhe.dieta },
          ]}
        />
      </div>
    {/if}
    {#if s.zluciDoterajsiUcet}<p>{txt().parovanie.zlucenie}</p>{/if}
    {#if s.kontrolnyKod}{@render cislice(txt().parovanie.ukazKod, s.kontrolnyKod)}{/if}

    <form
      onsubmit={(e) => {
        e.preventDefault()
        void potvrd()
      }}
    >
      <label>
        <span class="popis-pola">{s.kontrolnyKod ? txt().parovanie.opisPotom : txt().parovanie.opisKod}</span>
        <input class="pole opis cisla" bind:value={kod} inputmode="numeric" autocomplete="off" maxlength="7" aria-invalid={zlyKod} aria-describedby={zlyKod ? 'zly-kod' : undefined} />
      </label>
      {#if zlyKod}<p class="chybny" id="zly-kod" role="alert">{txt().parovanie.zlyKod}</p>{/if}
      <button class="tl hlavne siroke" disabled={posiela || cista.length !== 6}>{kMomuUctu ? txt().parovanie.potvrdit : txt().spolocne.dalej}</button>
      {#if s.zluciDoterajsiUcet}<button type="button" class="tl tiche siroke" disabled={posiela || cista.length !== 6} onclick={() => potvrd(true)}>{txt().parovanie.bezZlucenia}</button>{/if}
    </form>
  {:else if s.krok === 'caka_na_opisanie'}
    <svelte:element this={nadpis} class="krok">{txt().parovanie.pripajaSa(s.popis)}</svelte:element>
    <div role="group" aria-label="{txt().parovanie.ukazDruhyKod}: {[...s.kontrolnyKod].join(' ')}" use:ohlasKrok>{@render cislice(txt().parovanie.ukazDruhyKod, s.kontrolnyKod)}</div>
    <p class="tlmene stred">{txt().parovanie.dokonciSa}</p>
  {:else if s.krok === 'prenasa_sa'}
    <p class="velke" use:ohlasKrok>{txt().parovanie.prenasaSa}</p>
  {:else if s.krok === 'hotovo'}
    <div class="hotovo">
      <span><Ikona meno="fajka" velkost={44} /></span>
      <svelte:element this={nadpis} class="krok" use:ohlasKrok>{txt().parovanie.hotovo}</svelte:element>
      <p>{txt().parovanie.hotovoText}</p>
      <button class="tl hlavne" onclick={koniec}>{txt().spolocne.hotovo}</button>
    </div>
  {:else}
    <svelte:element this={nadpis} class="krok" use:ohlasKrok>{txt().parovanie.zlyhalo}</svelte:element>
    <p role="alert">{chyba}</p>
    <button class="tl hlavne" onclick={znova}>{txt().start.skusitZnova}</button>
  {/if}
</div>

<style>
  .parovanie,
  form,
  .hotovo {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .krok {
    font-size: var(--p-4);
  }
  .stred {
    text-align: center;
  }
  .velke {
    padding: var(--m-5) 0;
    font-size: var(--p-4);
    font-weight: 590;
    text-align: center;
  }
  .kod {
    padding: var(--m-4) var(--m-2);
    border-radius: 12px;
    background: var(--papier-2);
    text-align: center;
  }
  .cislice {
    display: flex;
    justify-content: center;
    gap: 0.4em;
    /* Šesť číslic ostane na jednom riadku aj pri najväčšom písme. */
    font-size: min(2.9rem, 17vw);
    font-weight: 640;
    line-height: 1.25;
    letter-spacing: 0.06em;
  }
  .opis {
    font-size: min(1.7rem, 9vw);
    font-weight: 620;
    letter-spacing: 0.22em;
    text-align: center;
  }
  .chybny {
    color: var(--chyba);
    font-weight: 550;
  }
  .pozor {
    display: flex;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 10px;
    background: var(--papier-2);
    line-height: 1.4;
  }
  .pozor :global(svg) {
    color: var(--text);
  }
  .hotovo {
    justify-items: center;
    padding: var(--m-3) 0;
    text-align: center;
  }
  .hotovo span {
    display: grid;
    place-items: center;
    width: 76px;
    height: 76px;
    border-radius: 50%;
    background: var(--pero);
    color: var(--na-pere);
  }
</style>
