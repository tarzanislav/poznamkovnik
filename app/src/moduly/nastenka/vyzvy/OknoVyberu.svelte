<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Výber výzvy podľa toho, čo človeka baví, náhľad pred začatím a vlastná výzva. Vlastnú to isté okno aj upraví. -->
<script lang="ts">
  import type { Karticka, Priestor } from '@poznamkovnik/jadro'
  import { NAJDLHSI_TEXT_KARTICKY } from '@poznamkovnik/jadro/nastenka'
  import { untrack } from 'svelte'
  import { skus } from '../../../lib/app.svelte'
  import { rastie } from '../../../lib/rastie'
  import { type IdVyzvy, NAJVIAC_ULOH, riadkyUloh, SKUPINY_VYZIEV, VLASTNA, VYZVY } from '../../../lib/vyzvy'
  import { txt } from '../../../lib/vzhlad.svelte'
  import Ikona from '../../../prvky/Ikona.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import { natxt } from '../texty.svelte'
  import ObrazokVyzvy from './ObrazokVyzvy.svelte'
  import { obsahVyzvy, vtxt } from './texty.svelte'
  import { vlastnaZTextu, zacni, zacniVlastnu } from './ukony'

  let { priestor, nastenka, karticka, spolocna, zavri }: { priestor: Priestor; nastenka: string; /** Vlastná výzva, ktorá sa upravuje. */ karticka?: Karticka | undefined; spolocna: boolean; zavri: () => void } = $props()

  const stara = untrack(() => karticka)
  let vybrana = $state<IdVyzvy | typeof VLASTNA | undefined>(stara ? VLASTNA : undefined)
  let nazov = $state(stara?.nazov ?? '')
  let ulohy = $state(stara?.text ?? '')
  const kolko = $derived(riadkyUloh(ulohy).length)
  const SKUPINY = Object.entries(SKUPINY_VYZIEV) as unknown as readonly (readonly [keyof typeof SKUPINY_VYZIEV, readonly IdVyzvy[]])[]

  /** Po prepnutí medzi zoznamom a náhľadom pokračuje čítačka aj klávesnica na začiatku nového obsahu. */
  let zaciatok = $state<HTMLElement>()
  let prvy = true
  $effect(() => {
    void vybrana
    if (prvy) return void (prvy = false)
    zaciatok?.focus({ preventScroll: true })
    zaciatok?.closest('.telo')?.scrollTo({ top: 0 })
  })

  async function zacniVybranu(id: IdVyzvy) {
    zavri()
    await zacni(priestor, nastenka, id)
  }
  async function ulozVlastnu(e: Event) {
    e.preventDefault()
    const co = vlastnaZTextu(nazov, ulohy)
    if (!co.nazov || !co.text) return
    zavri()
    if (stara) await skus(() => priestor.nastenky.karticky.uprav(stara.id, co))
    else await zacniVlastnu(priestor, nastenka, co)
  }
</script>

{#snippet riadok(id: string, meno: string, veta: string, navyse: string, akcia: () => void)}
  <li>
    <button class="vyzva" onclick={akcia}>
      <span class="obraz"><ObrazokVyzvy {id} /></span>
      <span class="slova"><b>{meno}</b><span class="veta">{veta}</span>{#if navyse}<small>{navyse}</small>{/if}</span>
      <Ikona meno="dalej" velkost={20} />
    </button>
  </li>
{/snippet}

<Okno nadpis={vybrana === undefined ? vtxt().vyber : vybrana === VLASTNA ? vtxt().vlastna : obsahVyzvy(vybrana)!.nazov} {zavri} siroke>
  <div class="obsah" bind:this={zaciatok} tabindex="-1">
    {#if vybrana === undefined}
      <p class="uvod">{vtxt().uvod}</p>
      {#each SKUPINY as [skupina, vyzvy] (skupina)}
        <section>
          <h3>{vtxt().skupiny[skupina]}</h3>
          <ul>{#each vyzvy as id (id)}{@const o = obsahVyzvy(id)!}{@render riadok(id, o.nazov, o.veta, vtxt().uloh(VYZVY[id].ulohy.length), () => (vybrana = id))}{/each}</ul>
        </section>
      {/each}
      <section>
        <ul class="vlastna">{@render riadok(VLASTNA, vtxt().vlastna, vtxt().vlastnaVeta, '', () => (vybrana = VLASTNA))}</ul>
      </section>
    {:else if vybrana === VLASTNA}
      <form onsubmit={ulozVlastnu}>
        <label><span class="popis-pola">{natxt().nazov}</span><input class="pole" bind:value={nazov} maxlength="80" autocomplete="off" required /></label>
        <label><span class="popis-pola">{vtxt().ulohyPole}</span><textarea class="pole" rows="6" bind:value={ulohy} use:rastie={ulohy} maxlength={NAJDLHSI_TEXT_KARTICKY} placeholder={vtxt().priklad} required></textarea></label>
        {#if kolko > 0}<p class="male tlmene">{vtxt().uloh(kolko)}{kolko === NAJVIAC_ULOH ? ' (max.)' : ''}</p>{/if}
        <button class="tl hlavne siroke" disabled={!nazov.trim() || kolko === 0}>{stara ? txt().spolocne.ulozit : vtxt().zacat}</button>
        {#if !stara}<button class="tl siroke tiche" type="button" onclick={() => (vybrana = undefined)}>{vtxt().vsetky}</button>{/if}
      </form>
    {:else}
      {@const id = vybrana}
      {@const o = obsahVyzvy(id)!}
      <div class="nahlad">
        <span class="velky pastel{VYZVY[id].farba}"><ObrazokVyzvy {id} /></span>
        <div class="popis">
          <p class="hlavna">{o.veta}</p>
          <p class="tlmene">{vtxt().uloh(VYZVY[id].ulohy.length)}</p>
        </div>
        <section class="ukazka">
          <h3>{vtxt().ukazka}</h3>
          <ul>{#each VYZVY[id].ulohy.slice(0, 3) as u (u)}<li>{o.ulohy[u]}</li>{/each}</ul>
        </section>
        <p class="male tlmene">{vtxt().tempo} {spolocna ? vtxt().spolocna : vtxt().moja}</p>
        <button class="tl hlavne siroke" onclick={() => void zacniVybranu(id)}>{vtxt().zacat}</button>
        <button class="tl siroke tiche" onclick={() => (vybrana = undefined)}>{vtxt().vsetky}</button>
      </div>
    {/if}
  </div>
</Okno>

<style>
  .obsah {
    container: vyzvy / inline-size;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  p,
  h3,
  ul {
    margin: 0;
  }
  h3 {
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 650;
  }
  ul {
    padding: 0;
    list-style: none;
  }
  .uvod {
    color: var(--text-2);
  }
  section {
    display: grid;
    gap: 4px;
  }
  .vyzva {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    min-height: 76px;
    padding: 8px 4px;
    border: 0;
    border-radius: var(--r-ovladac);
    background: none;
    color: var(--text);
    text-align: left;
  }
  .vyzva:hover {
    background: var(--papier-2);
  }
  .vyzva :global(svg) {
    flex: none;
    color: var(--text-2);
  }
  .obraz {
    flex: none;
    /* Pri veľkom písme je riadok vysoký; obrázok ostane pri názve. */
    align-self: start;
    width: min(60px, 20vw);
  }
  /* Dvojnásobné písmo na telefóne: slová dostanú celú šírku, inak by sa dlhé lámali uprostred. */
  @container vyzvy (width < 12rem) {
    .vyzva {
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
    }
    .vyzva > :global(svg) {
      display: none;
    }
  }
  .vlastna {
    padding-top: var(--m-3);
    border-top: 1px solid var(--linka);
  }
  .slova {
    display: grid;
    flex: 1;
    gap: 1px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .slova b {
    font-weight: 680;
  }
  .veta {
    color: var(--text-2);
    font-size: var(--p-2);
    line-height: 1.3;
  }
  small {
    color: var(--text-2);
    font-size: var(--p-1);
  }
  form,
  .nahlad {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .nahlad {
    text-align: center;
  }
  .velky {
    justify-self: center;
    width: min(60%, 176px);
    padding: 22px;
    border-radius: 34% 38% 36% 40% / 38% 34% 40% 36%;
    background: var(--f-listok);
  }
  /* Na nižšom telefóne má byť „Začať“ vidno bez posúvania. */
  @media (max-height: 820px) {
    .velky {
      width: min(40%, 112px);
      padding: 14px;
    }
  }
  .popis {
    display: grid;
    gap: 2px;
  }
  .hlavna {
    font-size: var(--p-4);
    font-weight: 600;
    line-height: 1.3;
    text-wrap: balance;
  }
  .ukazka {
    gap: 8px;
    text-align: left;
  }
  .ukazka ul {
    display: grid;
    gap: 8px;
  }
  .ukazka li {
    padding: 11px 14px;
    border-radius: var(--r-ovladac);
    background: var(--papier-2);
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
</style>
