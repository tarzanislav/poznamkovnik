<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Tie isté moduly: na telefóne spodná lišta, na počítači bočný panel. -->
<script lang="ts">
  import { jadro } from '../lib/app.svelte'
  import { chod, zloz } from '../lib/cesta.svelte'
  import { sleduj } from '../lib/sleduj.svelte'
  import { txt } from '../lib/vzhlad.svelte'
  import { MODULY, type Modul } from '../moduly/register'
  import Ikona from '../prvky/Ikona.svelte'
  import Logo from '../prvky/Logo.svelte'
  import StavOdosielania from './StavOdosielania.svelte'

  let { modul, zapisat, bezListy }: { modul: Modul; zapisat: () => void; bezListy: boolean } = $props()

  const novinky = sleduj(() => jadro().odkazy.novinky)

  /** Odhad šírky všetkých názvov spolu v em; podľa neho sa písmo spodnej lišty zmestí na šírku telefónu. */
  const sirkaNazvov = $derived(MODULY.reduce((n, m) => n + m.nazov(txt()).length, 0) * 0.56)

  function prejdi(e: MouseEvent, id: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    chod(id)
  }
</script>

<nav class="netlacit" class:bez-listy={bezListy} style:--sirka-nazvov={sirkaNazvov} aria-label={txt().moduly.navigacia}>
  <div class="znacka len-siroke"><Logo velkost={34} /><span>{txt().aplikacia}</span></div>
  <button class="zapis len-siroke" onclick={zapisat}><Ikona meno="pero" />{txt().zapis.tlacidlo}</button>
  <ul>
    {#each MODULY as m (m.id)}
      <li>
        <a href={zloz(m.id)} aria-current={m.id === modul.id ? 'page' : undefined} onclick={(e) => prejdi(e, m.id)}>
          <span class="ikona"><Ikona meno={m.ikona} />{#if m.id === 'nastavenia' && novinky.hodnota}<span class="bodka"></span>{/if}</span>
          <span class="nazov">{m.nazov(txt())}</span>
          {#if m.id === 'nastavenia' && novinky.hodnota}<span class="len-citacka">{txt().odkazy.novinka}</span>{/if}
        </a>
      </li>
    {/each}
  </ul>
  <div class="stav len-siroke"><StavOdosielania textom /></div>
</nav>

<style>
  nav {
    flex: none;
    background: var(--stol);
    padding: 0 var(--vpravo) var(--dole) var(--vlavo);
  }
  ul {
    display: flex;
    max-width: 560px;
    margin: 0 auto;
  }
  li {
    flex: 1 1 auto;
    min-width: 0;
  }
  a {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 6px 2px 7px;
    color: var(--text-3);
    /* Štyri názvy musia ostať vedľa seba celé aj pri dvojnásobnom písme na úzkom telefóne. */
    font-size: min(0.8125rem, calc((100vw - 24px) / var(--sirka-nazvov, 17)));
    font-weight: 550;
    line-height: 1.2;
    text-decoration: none;
  }
  .ikona {
    position: relative;
    display: grid;
    place-items: center;
    width: 60px;
    height: 32px;
    border-radius: 999px;
    transition: background-color var(--rychlo);
  }
  .bodka {
    position: absolute;
    top: 3px;
    left: calc(50% + 7px);
    width: 11px;
    height: 11px;
    border: 2px solid var(--stol);
    border-radius: 50%;
    background: var(--chyba);
  }
  a[aria-current] {
    color: var(--pero);
    font-weight: 680;
  }
  a[aria-current] .ikona {
    background: var(--pero-jemne);
  }
  .len-siroke {
    display: none;
  }

  @media (max-width: 899px) {
    .bez-listy,
    :global([data-klavesnica]) nav {
      display: none;
    }
  }

  @media (min-width: 900px) {
    nav {
      display: flex;
      flex-direction: column;
      gap: var(--m-4);
      width: calc(236px + var(--vlavo));
      padding: calc(var(--m-4) + var(--hore)) var(--m-3) calc(var(--m-3) + var(--dole)) calc(var(--m-3) + var(--vlavo));
      border-top: 0;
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
      min-height: 48px;
      padding: 0 var(--m-4);
      border: 0;
      border-radius: var(--r-ovladac);
      background: var(--pero);
      color: var(--na-pere);
      font-size: var(--p-3);
      font-weight: 620;
      transition: background-color var(--rychlo);
    }
    .zapis:hover {
      background: var(--pero-silne);
    }
    ul {
      flex-direction: column;
      gap: 2px;
      width: 100%;
      margin: 0;
    }
    li {
      flex: none;
      min-width: auto;
    }
    a {
      flex-direction: row;
      gap: var(--m-3);
      min-height: 48px;
      padding: 0 var(--m-4);
      border-radius: var(--r-ovladac);
      color: var(--text-2);
      font-size: var(--p-3);
    }
    .ikona {
      width: 24px;
    }
    a:hover {
      background: var(--stlacene);
    }
    a[aria-current] {
      background: var(--pero-jemne);
      color: var(--pero);
    }
    .stav {
      display: block;
      margin-top: auto;
    }
  }
</style>
