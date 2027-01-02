<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Premietať nástenku: na celú obrazovku (projektor, interaktívna tabuľa, televízor na kábli) alebo bez kábla na televízor.
     Obraz na televízor posiela zariadenie samo po domácej Wi-Fi; na náš server nejde nič (0033). -->
<script lang="ts">
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { platforma } from '../../platforma'
  import { jeIphone } from '../../platforma/web'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Segment from '../../prvky/Segment.svelte'
  import { KLUC_STRIEDANIA, STRIEDANIE, striedanie } from './logika'
  import { natxt } from './texty.svelte'

  let { spolocna, spusti, zavri }: { /** Uvidia ju všetci pred tabuľou, preto sa to povie vopred. */ spolocna: boolean; spusti: () => void; zavri: () => void } = $props()

  const t = $derived(natxt().premietanie)
  const ulozene = sleduj(() => jadro().nastavenia.zariadenie<unknown>(KLUC_STRIEDANIA, 0))
  const navod = platforma.platforma === 'windows' ? 'windows' : platforma.platforma === 'android' ? 'android' : jeIphone() ? 'apple' : /Android/.test(navigator.userAgent) ? 'telefon' : 'pocitac'
  let nejde = $state(false)
  const vyberTelevizor = async () => (nejde = (await platforma.televizor!().catch(() => 'nejde')) !== 'hotovo')
</script>

<Okno nadpis={t.nadpis} {zavri}>
  {#if spolocna}<p class="pozor">{natxt().rodinnaText}</p>{/if}
  <!-- Najprv premietanie, kým trvá ťuknutie: celú obrazovku inak prehliadač nedovolí. -->
  <button class="tl hlavne siroke" onclick={() => (spusti(), zavri())}><Ikona meno="premietat" velkost={24} />{t.cela}</button>
  <p class="male tlmene">{t.celaPopis}</p>

  {#if ulozene.nacitane}
    <h3>{t.striedat}</h3>
    <Segment popis={t.striedat} hodnota={String(striedanie(ulozene.hodnota))} zmena={(s) => void skus(() => jadro().nastavenia.nastavZariadenie(KLUC_STRIEDANIA, Number(s)))} moznosti={STRIEDANIE.map((s) => ({ id: String(s), text: s === 0 ? t.nie : t.sekund(s) }))} />
  {/if}

  <h3>{t.televizor}</h3>
  {#if platforma.televizor}<button class="tl siroke" onclick={() => void vyberTelevizor()}><Ikona meno="premietat" velkost={22} />{t.vybrat}</button>{/if}
  {#if nejde}<p class="chyba" role="alert">{t.nejde}</p>{/if}
  <p>{t.ako[navod]}</p>
  <p class="male tlmene">{t.wifi} {t.sukromie}</p>
</Okno>

<style>
  .siroke {
    width: 100%;
    min-height: 56px;
  }
  h3 {
    margin: var(--m-4) 0 var(--m-2);
    font-size: var(--p-3);
    font-weight: 660;
  }
  p {
    margin: var(--m-2) 0;
  }
  .pozor {
    margin-bottom: var(--m-3);
  }
  .chyba {
    color: var(--chyba);
  }
</style>
