<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Výzva na nástenke: čo je na rade, „Hotovo“ a nálepky. Žiadny dátum ani počítanie dní; po nalepení sa ďalšia úloha neponúka, kým si ju človek nevypýta alebo nepríde zajtrajšok. -->
<script lang="ts">
  import type { Datum, Karticka, Priestor } from '@poznamkovnik/jadro'
  import { tick, untrack } from 'svelte'
  import { jadro, najdiClena, skus } from '../../../lib/app.svelte'
  import { sleduj } from '../../../lib/sleduj.svelte'
  import { cesticka, inaUloha, kolkoHotovych, naRade } from '../../../lib/vyzvy'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Znak from '../../../prvky/Znak.svelte'
  import Nalepka from './Nalepka.svelte'
  import ObrazokVyzvy from './ObrazokVyzvy.svelte'
  import Oslava from './Oslava.svelte'
  import Rodina from './Rodina.svelte'
  import { nazovVyzvy, vtxt, znenieUlohy } from './texty.svelte'
  import { KLUC_DNES, type Naposledy, spln, vymenUlohu } from './ukony'

  let { karticka: k, priestor, dnes, otvor }: { karticka: Karticka; priestor: Priestor; dnes: Datum; /** Celá cestička; `miesto` otvorí rovno jednu úlohu. */ otvor: (kto: string | undefined, miesto?: string) => void } = $props()

  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const naposledy = sleduj(() => jadro().nastavenia.zariadenie<Naposledy>(KLUC_DNES, {}))
  const ja = $derived(priestor.nastenky.ja)
  const spolocna = $derived(priestor.info.hodnota().druh === 'rodina')
  const ludia = $derived(spolocna ? (clenovia.hodnota ?? []).filter((c) => c.odobrany === undefined && c.rola !== 'zariadenie') : [])
  /** Tablet v kuchyni nie je človek: najprv si niekto ťukne na seba. */
  const tablet = $derived(spolocna && najdiClena(clenovia.hodnota, ja)?.rola === 'zariadenie')
  let vybrany = $state<string>()
  const kto = $derived(tablet ? vybrany : ja)
  /** Pri mojich nálepkách je moje zvieratko, tak ako pri ostatných ich. Na mojej nástenke som len ja. */
  const clen = $derived(spolocna ? najdiClena(ludia, kto) : undefined)

  const cesta = $derived(cesticka(k, kto))
  const rada = $derived(naRade(cesta))
  const hotovych = $derived(kolkoHotovych(cesta))
  /** Práve nalepená; `dalej`: človek chce dnes ešte jednu. */
  let prave = $state<string>()
  let dalej = $state(false)
  /** Kým sa nálepka ukladá, na kartičke je stále tá istá úloha; ďalšia medzitým neblysne. */
  const posledna = $derived(prave === undefined ? cesta.findLast((m) => m.nalepka !== undefined) : cesta.find((m) => m.id === prave && m.nalepka !== undefined))
  const oddych = $derived(posledna !== undefined && (prave !== undefined || (!dalej && !tablet && naposledy.hodnota?.[k.id] === dnes)))
  // Aplikácia ostala cez noc otvorená: ráno je na rade ďalšia úloha, nie včerajšie „Na dnes stačí“.
  $effect(() => {
    void dnes
    untrack(() => ((prave = undefined), (dalej = false)))
  })
  let uklada = $state(false)
  let pokracuj = $state<HTMLButtonElement>()

  async function hotovo() {
    if (!kto || !rada || uklada) return
    uklada = true
    const { id } = rada
    const posledneMiesto = hotovych === cesta.length - 1
    prave = id
    const nalepena = await spln(priestor, k, kto, id)
    uklada = false
    if (!nalepena) return void (prave = undefined)
    if (posledneMiesto) return otvor(kto)
    await tick()
    pokracuj?.focus({ preventScroll: true })
  }
  async function esteNie() {
    const miesto = posledna?.id
    if (!kto || !miesto) return
    if (await skus(async () => (await priestor.nastenky.nalep(k.id, kto, miesto, null), true))) {
      prave = undefined
      dalej = true
    }
  }
</script>

<div class="vyzva">
  <div class="hlava">
    <span class="obraz"><ObrazokVyzvy id={k.vyzva} /></span>
    <div class="nazov">
      <small>{vtxt().vyzva}</small>
      <b>{nazovVyzvy(k)}</b>
      {#if kto && cesta.length > 0}<span class="kolko">{vtxt().hotove(hotovych, cesta.length)}</span>{/if}
    </div>
  </div>

  {#if cesta.length === 0}
    <p class="uloha">{k.text ?? vtxt().starsia}</p>
  {:else}
    {#if tablet}
      <div class="ludia" role="group" aria-label={vtxt().kto}>
        <span class="popis-pola">{vtxt().kto}</span>
        {#each ludia as c (c.id)}<button aria-pressed={vybrany === c.id} onclick={() => ((vybrany = c.id), (prave = undefined), (dalej = false))}><Znak meno={c.meno} farba={c.farba} zviera={c.zviera} velkost={28} />{c.meno}</button>{/each}
      </div>
    {/if}
    {#if kto}
      <div class="dnes" role="status">
        {#if !rada}
          <b class="velke">{vtxt().dokoncena}</b>
          <p>{vtxt().vsetkyNalepky(cesta.length)}</p>
        {:else if oddych && posledna}
          <div class="nalepena">
            {#key posledna.nalepka}
              <button class="cerstva" class:skoc={prave !== undefined} aria-label="{vtxt().zmenitNalepku}: {(vtxt().nalepky as Record<string, string>)[posledna.nalepka!] ?? vtxt().nalepka}" onclick={() => otvor(kto, posledna.id)}>
                <Nalepka id={posledna.nalepka!} miesto={posledna.id} />{#if prave !== undefined}<Oslava />{/if}
              </button>
            {/key}
            <div>
              {#if prave !== undefined}<b>{vtxt().nalepena}</b>{/if}
              <p>{vtxt().nadnes}</p>
            </div>
          </div>
        {:else}
          <small>{vtxt().naRade} · {vtxt().uloha(cesta.indexOf(rada) + 1)}</small>
          <p class="uloha">{znenieUlohy(k, rada.uloha)}</p>
        {/if}
      </div>
      <div class="tlacidla">
        {#if !rada}
          <button class="tl" onclick={() => otvor(kto)}><Ikona meno="hviezda" velkost={20} />{vtxt().cesticka}</button>
        {:else if oddych}
          <button class="tl" bind:this={pokracuj} onclick={() => ((dalej = true), (prave = undefined))}>{vtxt().dalsia}</button>
          {#if prave !== undefined}<button class="tl tiche" onclick={() => void esteNie()}>{vtxt().esteNie}</button>{/if}
        {:else}
          <button class="tl hlavne" disabled={uklada} onclick={() => void hotovo()}><Ikona meno="fajka" velkost={22} />{vtxt().hotovo}</button>
          {#if inaUloha(k, kto, rada.id) !== undefined}<button class="tl tiche" onclick={() => void vymenUlohu(priestor, k, kto!, rada!.id)}><Ikona meno="obnovit" velkost={20} />{vtxt().inu}</button>{/if}
        {/if}
      </div>
      <button class="pas" aria-label="{vtxt().cesticka}. {vtxt().hotove(hotovych, cesta.length)}" onclick={() => otvor(kto)}>
        {#if clen}<Znak meno={clen.meno} farba={clen.farba} zviera={clen.zviera} velkost={30} />{/if}
        {#each cesta as m (m.id)}<span class="miesto" class:prazdne={m.nalepka === undefined} class:rada={m === rada}>{#if m.nalepka}<Nalepka id={m.nalepka} miesto={m.id} mala />{/if}</span>{/each}
      </button>
    {/if}
    {#if spolocna}<Rodina karticka={k} ludia={ludia.filter((c) => c.id !== kto)} najviac={5} />{/if}
  {/if}
</div>

<style>
  .vyzva {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: 12px;
    min-width: 0;
  }
  .hlava {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    padding-right: 26px;
  }
  .obraz {
    flex: none;
    width: 64px;
  }
  .nazov {
    display: grid;
    flex: 1 1 7rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small,
  .kolko {
    color: var(--text-2);
    font-size: var(--p-2);
  }
  b {
    font-weight: 680;
    line-height: 1.2;
  }
  .nazov b {
    font-size: 1.12em;
  }
  p {
    margin: 0;
  }
  .dnes {
    display: grid;
    gap: 4px;
    padding: 12px 14px;
    border-radius: var(--r-ovladac);
    background: var(--pole-stol);
    box-shadow: 0 0 0 1px color-mix(in oklab, var(--f-paska) 45%, transparent);
    overflow-wrap: anywhere;
  }
  .uloha {
    font-size: 1.12em;
    font-weight: 600;
    line-height: 1.35;
  }
  .velke {
    font-size: 1.2em;
  }
  .nalepena {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
  }
  .nalepena > div {
    display: grid;
    flex: 1 1 9rem;
    gap: 2px;
    min-width: 0;
  }
  .cerstva {
    position: relative;
    flex: none;
    width: 76px;
    height: 76px;
    padding: 4px;
    border: 0;
    border-radius: 18px;
    background: none;
  }
  .tlacidla {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .tlacidla .tl {
    flex: 1 1 auto;
    max-width: 100%;
  }
  .pas {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
    min-height: var(--dotyk);
    padding: 6px 4px;
    border: 0;
    border-radius: 10px;
    background: none;
  }
  .miesto {
    display: grid;
    width: 26px;
    height: 26px;
    place-items: center;
  }
  .prazdne::before {
    width: 14px;
    height: 14px;
    border: 2px dashed var(--text-2);
    border-radius: 50%;
    content: '';
  }
  .rada::before {
    border: 3px solid var(--pero);
  }
  .ludia {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .ludia .popis-pola {
    flex: 1 0 100%;
  }
  .ludia button {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    max-width: 100%;
    min-height: var(--dotyk);
    padding: 4px 14px 4px 8px;
    border: 2px solid transparent;
    border-radius: 999px;
    background: var(--pole-stol);
    font-weight: 550;
    overflow-wrap: anywhere;
  }
  .ludia [aria-pressed='true'] {
    border-color: var(--pero);
  }
  @media (prefers-reduced-motion: no-preference) {
    .skoc > :global(.nalepka) {
      animation: prilep calc(var(--pohyb) * 2.2) cubic-bezier(0.3, 1.6, 0.5, 1) both;
    }
  }
  @keyframes prilep {
    0% {
      opacity: 0;
      transform: rotate(calc(var(--otoc) - 24deg)) scale(1.9);
    }
    55% {
      opacity: 1;
    }
  }
</style>
