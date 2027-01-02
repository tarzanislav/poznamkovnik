<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tie isté moduly: na telefóne spodná lišta s prvými štyrmi a „Viac“, na počítači bočný panel so všetkými. -->
<script lang="ts">
  import { jadro } from '../lib/app.svelte'
  import { chod, zloz } from '../lib/cesta.svelte'
  import { NA_LISTE, sledujListu } from '../lib/lista.svelte'
  import { sleduj } from '../lib/sleduj.svelte'
  import { caka } from '../lib/upozornenia.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import type { Modul } from '../moduly/register'
  import Ikona from '../prvky/Ikona.svelte'
  import Logo from '../prvky/Logo.svelte'
  import Okno from '../prvky/Okno.svelte'
  import ZnakCasti from '../prvky/ZnakCasti.svelte'
  import StavOdosielania from './StavOdosielania.svelte'

  let { modul, zapisat, bezListy }: { modul: Modul; zapisat: () => void; bezListy: boolean } = $props()

  const novinky = sleduj(() => jadro().odkazy.novinky)

  const lista = sledujListu()
  const naListe = $derived(lista.moduly.slice(0, NA_LISTE))
  const dalsie = $derived(lista.moduly.slice(NA_LISTE))
  let viac = $state(false)

  /** Odhad šírky názvov na lište spolu v em (azbuka a vyznačený názov sú najširšie); podľa neho sa jej písmo zmestí na šírku telefónu. */
  const sirkaNazvov = $derived([...naListe.map((m) => m.nazov(txt())), txt().moduly.viac].reduce((n, x) => n + x.length, 0) * 0.64)

  /** Prečo má časť bodku; prázdne = nemá. */
  const bodka = (m: Modul) => (m.id === 'nastavenia' && novinky.hodnota ? txt().odkazy.novinka : m.id === 'pripomienky' && caka.nieco ? txt().moduly.caka : m.id === 'nakupy' && caka.nakup > 0 ? txt().nakupy.noveVeci(caka.nakup) : '')
  /** Pri Nákupoch je v bodke počet. */
  const cislo = (m: Modul) => (m.id === 'nakupy' && caka.nakup > 0 ? (caka.nakup > 99 ? '99' : String(caka.nakup)) : '')
  const bodkaDalsich = $derived(dalsie.map(bodka).find(Boolean))

  function prejdi(e: MouseEvent, id: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    viac = false
    chod(id)
  }
</script>

<nav class="netlacit" class:bez-listy={bezListy} style:--sirka-nazvov={sirkaNazvov} aria-label={txt().moduly.navigacia}>
  <div class="znacka len-siroke"><Logo velkost={34} /><span>{txt().aplikacia}</span></div>
  <button class="zapis len-siroke" onclick={zapisat}><Ikona meno="pero" />{txt().zapis.tlacidlo}</button>
  <ul>
    {#each lista.moduly as m, i (m.id)}
      <li class:len-siroke={i >= NA_LISTE}>{@render odkaz(m)}</li>
    {/each}
    {#if dalsie.length > 0}
      <li class="len-uzke">
        <button class="polozka c-viac" aria-haspopup="dialog" aria-current={dalsie.some((m) => m.id === modul.id) ? 'true' : undefined} onclick={() => (viac = true)}>
          <span class="ikona"><ZnakCasti cast="viac" />{#if bodkaDalsich}<span class="bodka"></span>{/if}</span>
          <span class="nazov">{txt().moduly.viac}</span>
          {#if bodkaDalsich}<span class="len-citacka">{bodkaDalsich}</span>{/if}
        </button>
      </li>
    {/if}
  </ul>
  <div class="stav len-siroke"><StavOdosielania textom /></div>
</nav>

{#snippet odkaz(m: Modul)}
  <a class="polozka c-{m.id}" href={zloz(m.id)} aria-current={m.id === modul.id ? 'page' : undefined} onclick={(e) => prejdi(e, m.id)}>
    <span class="ikona"><ZnakCasti cast={m.id} />{#if bodka(m)}<span class="bodka" class:s-cislom={cislo(m) !== ''} aria-hidden="true">{cislo(m)}</span>{/if}</span>
    <span class="nazov">{m.nazov(txt())}</span>
    {#if bodka(m)}<span class="len-citacka">{bodka(m)}</span>{/if}
  </a>
{/snippet}

{#if viac}
  <Okno nadpis={txt().moduly.viac} zavri={() => (viac = false)}>
    <ul class="dalsie">
      {#each dalsie as m (m.id)}<li>{@render odkaz(m)}</li>{/each}
    </ul>
  </Okno>
{/if}

<style>
  nav {
    flex: none;
    background: var(--papier);
    padding: 0 var(--vpravo) var(--dole) var(--vlavo);
  }
  nav ul {
    display: flex;
    max-width: 560px;
    margin: 0 auto;
  }
  li {
    flex: 1 1 auto;
    min-width: 0;
  }
  .polozka {
    position: relative;
    display: flex;
    width: 100%;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px 1px 7px;
    border: 0;
    background: none;
    color: var(--text-2);
    /* Názvy musia ostať vedľa seba celé aj pri dvojnásobnom písme na úzkom telefóne. */
    font-size: min(0.8125rem, calc((100vw - 34px) / var(--sirka-nazvov, 17)));
    font-weight: 550;
    line-height: 1.2;
    text-decoration: none;
  }
  .ikona {
    position: relative;
    flex: none;
    transition: transform var(--rychlo) var(--krivka);
  }
  .bodka {
    position: absolute;
    top: -4px;
    right: -4px;
    width: 13px;
    height: 13px;
    border: 2px solid var(--papier);
    border-radius: 50%;
    background: var(--chyba);
  }
  .s-cislom {
    top: -7px;
    right: -9px;
    display: grid;
    place-items: center;
    width: auto;
    min-width: 1.375rem;
    height: 1.375rem;
    padding: 0 4px;
    border-radius: 999px;
    color: var(--papier);
    font-size: 0.6875rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }
  .polozka[aria-current] {
    color: var(--text);
    font-weight: 700;
  }
  /* Vybraná časť sa pozná aj bez farby: tučný názov, prúžok a dlaždica, ktorá vystúpi. */
  .polozka[aria-current]::before {
    position: absolute;
    border-radius: 999px;
    background: oklch(var(--cl3) calc(var(--cc3) * var(--cs) * var(--cn, 1)) var(--hc));
    content: '';
  }
  .polozka:active .ikona {
    transform: scale(0.92);
  }
  .len-siroke {
    display: none;
  }
  .dalsie {
    display: grid;
    gap: 2px;
  }
  .dalsie .polozka {
    flex-direction: row;
    gap: var(--m-3);
    min-height: 50px;
    padding: 4px var(--m-3);
    border-radius: var(--r-ovladac);
    color: var(--text);
    font-size: var(--p-3);
    text-align: left;
  }
  .dalsie .polozka[aria-current] {
    background: var(--papier-2);
  }
  .dalsie .nazov {
    min-width: 0;
  }

  @media (max-width: 899px) {
    nav {
      position: relative;
      box-shadow: 0 -1px 0 var(--linka), 0 -10px 24px -14px oklch(20% 0.03 var(--h) / 0.28);
    }
    /* Bodka na poslednej dlaždici sa musí zmestiť na obrazovku. */
    nav ul {
      padding: 0 5px;
    }
    nav .polozka[aria-current]::before {
      top: 0;
      width: 34px;
      height: 3px;
      border-radius: 0 0 3px 3px;
    }
    nav .polozka[aria-current] .ikona {
      transform: translateY(-1px) scale(1.09);
    }
    .bez-listy,
    :global([data-klavesnica]) nav {
      display: none;
    }
  }

  .dalsie .polozka[aria-current]::before {
    left: 0;
    width: 4px;
    height: 26px;
  }

  @media (min-width: 900px) {
    nav {
      display: flex;
      flex-direction: column;
      gap: var(--m-4);
      width: calc(236px + var(--vlavo));
      padding: calc(var(--m-4) + var(--hore)) var(--m-3) calc(var(--m-3) + var(--dole)) calc(var(--m-3) + var(--vlavo));
      background: none;
    }
    .znacka {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 0 var(--m-2);
      font-size: 1.16rem;
      font-weight: 640;
      letter-spacing: -0.015em;
    }
    .zapis {
      display: flex;
      align-items: center;
      gap: var(--m-3);
      min-height: 50px;
      padding: 0 var(--m-4);
      border: 0;
      border-radius: var(--r-ovladac);
      color: var(--na-pere);
      font-size: var(--p-3);
      font-weight: 640;
    }
    nav ul {
      flex-direction: column;
      gap: 2px;
      width: 100%;
      margin: 0;
    }
    nav li:not(.len-uzke) {
      display: block;
      flex: none;
      min-width: auto;
    }
    .len-uzke {
      display: none;
    }
    nav .polozka {
      flex-direction: row;
      gap: var(--m-3);
      min-height: var(--riadok-2);
      padding: 5px var(--m-3);
      border-radius: var(--r-ovladac);
      font-size: var(--p-3);
    }
    .bodka {
      border-color: var(--stol);
    }
    nav .polozka:hover {
      background: var(--stlacene);
    }
    nav .polozka[aria-current] {
      background: var(--vystupena);
      box-shadow: var(--hrana), var(--tien-1);
    }
    nav .polozka[aria-current]::before {
      left: 0;
      width: 4px;
      height: 26px;
    }
    .stav {
      display: block;
      margin-top: auto;
    }
  }
</style>
