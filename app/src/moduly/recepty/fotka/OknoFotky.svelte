<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Recept z fotky: text sa prečíta v zariadení a človek ho skontroluje vedľa fotky. Do receptu ide až jeho ťuknutím. -->
<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import { pocas } from '../../../lib/pokoj'
  import { vzhlad } from '../../../lib/vzhlad.svelte'
  import { zameraj } from '../../../lib/zameraj'
  import { platforma } from '../../../platforma'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import { fotka as texty } from '../../../texty/recepty/fotka'
  import { sNezlomitelnymi } from '../../../texty/medzery'
  import { rtxt } from '../texty.svelte'
  import { MENA, navody } from './navod'
  import { Citacka, jePripravene, type Stav } from './rozpoznaj'
  import { STIAHNE_MB } from './velkost'

  let { rozdel, vlozText, zavri }: { rozdel: (text: string) => void; /** Otvorí okno na skopírovaný text. */ vlozText: () => void; zavri: () => void } = $props()

  const jazyk = vzhlad.teraz.jazyk
  /** V ostatných jazykoch je tu len návod, slovníky na ne nie sú. */
  const t = jazyk === 'sk' || jazyk === 'cs' ? sNezlomitelnymi(texty[jazyk], jazyk) : undefined
  const navod = navody(navigator.userAgent, navigator.maxTouchPoints)
  /**
   * Prehliadač v telefóne vie otvoriť fotoaparát priamo. Aplikácia pre Android nie: práve odfotená fotka by po nej ostala v
   * pamäti telefónu, a okno hovorí, že sa neukladá. Tam sa odfotí fotoaparátom a tu vyberie.
   */
  const vieFotit = platforma.platforma !== 'android' && navod.length === 1 && navod[0] !== 'windows'
  /** Pod touto istotou je v texte viac chýb, než je bežné. */
  const NEJASNA = 80
  /** Menej písmen je len šum: fotka bez textu. */
  const MALO = 12

  let vyber = $state<HTMLInputElement>()
  let adresa = $state<string>()
  let stav = $state<Stav>()
  let vysledok = $state<'text' | 'nic' | 'siet'>()
  let text = $state('')
  let nejasna = $state(false)
  let velka = $state(false)
  let kontrola = $state<HTMLElement>()
  /** Netreba nič sťahovať. */
  let pripravene = $state(false)
  if (t) void jePripravene().then((je) => (pripravene = je))
  const citacka = new Citacka()
  let zavrete = false

  function zahod() {
    if (adresa) URL.revokeObjectURL(adresa)
    adresa = undefined
  }
  onDestroy(() => {
    zavrete = true
    citacka.zavri()
    zahod()
  })

  function otvorVyber(odfotit: boolean) {
    if (odfotit) vyber!.setAttribute('capture', 'environment')
    else vyber!.removeAttribute('capture')
    vyber!.click()
  }
  async function vybrana() {
    const subor = vyber?.files?.[0]
    if (!subor) return
    vyber!.value = ''
    zahod()
    adresa = URL.createObjectURL(subor)
    vysledok = undefined
    stav = { krok: pripravene ? 'cita' : 'stahuje', podiel: 0 }
    const fotka = new Image()
    fotka.src = adresa
    const v = await pocas('fotka_receptu', async () => {
      try {
        await fotka.decode()
      } catch {
        return { chyba: 'nejde' as const }
      }
      return citacka.precitaj(fotka, (s) => {
        // Čo už v zariadení je, sa len načíta; o sťahovaní by sa nemalo hovoriť.
        if (s.krok === 'cita' || !pripravene) stav = s
      })
    })
    if (zavrete) return
    stav = undefined
    if ('chyba' in v || (v.text.match(/\p{L}/gu) ?? []).length < MALO) {
      vysledok = 'chyba' in v && v.chyba === 'siet' ? 'siet' : 'nic'
      zahod()
      return
    }
    pripravene = true
    text = v.text
    nejasna = v.istota < NEJASNA
    vysledok = 'text'
    await tick()
    // Do poľa nie: v telefóne by vyskočila klávesnica a zakryla fotku.
    if (kontrola) zameraj(kontrola)
  }
  const otazniky = $derived(/^\? /m.test(text))
</script>

<Okno nadpis={rtxt().fotka.nadpis} {zavri} siroke>
  {#if t && stav}
    <div class="cita">
      {#if adresa}<img class="nahlad" src={adresa} alt="" />{/if}
      <p role="status">{stav.krok === 'stahuje' ? t.stahuje : t.cita}</p>
      <div class="priebeh" role="progressbar" aria-label={stav.krok === 'stahuje' ? t.stahuje : t.cita} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(stav.podiel * 100)}><span style:--podiel={stav.podiel}></span></div>
    </div>
  {:else if t && vysledok === 'text'}
    <div class="vysledok">
      <div class="kontrola" bind:this={kontrola} role="note">
        <p><b>{t.skontroluj}</b>{#if otazniky}{' '}{t.otaznik}{/if}{#if nejasna}{' '}{t.nejasna}{/if}</p>
      </div>
      <div class="foto">
        <!-- Posúva sa aj klávesmi, preto má fokus. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="posun" class:velka role="group" aria-label={t.foto} tabindex="0"><img src={adresa} alt={t.foto} /></div>
        <button class="tl-ikona lupa" aria-label={velka ? t.zmensit : t.zvacsit} onclick={() => (velka = !velka)}><Ikona meno={velka ? 'minus' : 'plus'} /></button>
      </div>
      <textarea class="pole" bind:value={text} aria-label={t.pole} spellcheck="true" lang={jazyk}></textarea>
    </div>
    <div class="tlacidla">
      <button class="tl" onclick={() => otvorVyber(false)}>{t.ina}</button>
      <button class="tl hlavne" disabled={text.trim() === ''} onclick={() => rozdel(text)}>{rtxt().zapis.rozdelit}</button>
    </div>
  {:else}
    {#if t}
      {#if vysledok}<p class="nepodarilo" role="alert">{vysledok === 'siet' ? t.siet : t.nic}</p>{/if}
      <p>{t.uvod}</p>
      <p>{t.sukromie}</p>
      <div class="tlacidla">
        {#if vieFotit}<button class="tl hlavne" onclick={() => otvorVyber(true)}><Ikona meno="fotka" velkost={22} />{t.odfotit}</button>{/if}
        <button class="tl" class:hlavne={!vieFotit} onclick={() => otvorVyber(false)}>{#if !vieFotit}<Ikona meno="fotka" velkost={22} />{/if}{t.vybrat}</button>
      </div>
      {#if !pripravene}<p class="male tlmene">{t.prvyRaz(STIAHNE_MB)}</p>{/if}
      <h3>{t.inak}</h3>
    {/if}
    {#each navod as n (n)}
      <p>{#if navod.length > 1}<b>{MENA[n]}:</b>{' '}{/if}{rtxt().fotka[n]}</p>
    {/each}
    <p>{rtxt().fotka.potom}</p>
    <button class="tl siroke" onclick={vlozText}><Ikona meno="poznamky" velkost={22} />{rtxt().zapis.vlozit}</button>
  {/if}
  <input class="len-citacka" type="file" accept="image/*" tabindex="-1" aria-hidden="true" bind:this={vyber} onchange={vybrana} />
</Okno>

<style>
  p {
    margin: 0 0 var(--m-3);
  }
  h3 {
    margin: var(--m-5) 0 var(--m-2);
    font-size: var(--p-3);
  }
  .tlacidla + p {
    margin-top: var(--m-2);
  }
  .nepodarilo {
    padding: 10px 14px;
    border-radius: 12px;
    background: var(--chyba-jemne);
    color: var(--chyba);
  }
  .cita {
    display: grid;
    gap: var(--m-3);
    justify-items: center;
  }
  .cita p {
    margin: 0;
  }
  .nahlad {
    max-width: 100%;
    max-height: 34vh;
    border-radius: 12px;
  }
  .priebeh {
    width: 100%;
    height: 8px;
    border-radius: 4px;
    background: var(--linka);
    overflow: hidden;
  }
  .priebeh span {
    display: block;
    height: 100%;
    background: var(--pero);
    transform: scaleX(var(--podiel));
    transform-origin: left;
  }
  .vysledok {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-3);
  }
  .kontrola p {
    margin: 0;
  }
  .foto {
    position: relative;
    min-width: 0;
  }
  .posun {
    height: 28vh;
    min-height: 9rem;
    border-radius: 12px;
    background: var(--papier-2);
    overflow: auto;
    overscroll-behavior: contain;
  }
  .posun img {
    display: block;
    width: 100%;
  }
  .posun.velka img {
    width: 260%;
    max-width: none;
  }
  .lupa {
    position: absolute;
    right: 8px;
    bottom: 8px;
    background: var(--papier);
    box-shadow: var(--tien-2);
  }
  textarea {
    display: block;
    width: 100%;
    height: 30vh;
    min-height: 9rem;
    line-height: 1.6;
    resize: vertical;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: var(--m-3);
  }
  .tlacidla .tl {
    flex: 1 1 8rem;
  }
  /* Na širokej obrazovke fotka a text vedľa seba, nech sa čísla dajú porovnať pohľadom. */
  @media (min-width: 900px) {
    :global(dialog.siroke:has(.vysledok .posun)) {
      width: min(1040px, calc(100vw - 32px));
      max-height: 92dvh;
    }
    .vysledok {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
    .kontrola {
      grid-column: 1 / -1;
    }
    .posun,
    textarea {
      height: min(60vh, 640px);
    }
  }
</style>
