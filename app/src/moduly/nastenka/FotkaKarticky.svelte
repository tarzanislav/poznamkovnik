<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Kartička s fotkou z poznámky (0025). Názov je pod fotkou, nikdy na nej. Kým fotka nepríde, je na jej mieste ikona. Text
     poznámky sa tu neukáže ani vtedy, keď fotku z poznámky niekto odstránil. -->
<script lang="ts">
  import type { Id, Okruh, Poznamka, Priloha } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import { nacitajPrezerac } from '../poznamky/fotky/nacitaj'
  import { pomerFotky } from './logika'
  import { natxt } from './texty.svelte'

  let { fotka, poznamka, nazov: vlastny, komu, otvor, naTabuli, velka }: { fotka: Id; poznamka: Poznamka; /** Názov kartičky; prázdny = názov poznámky. */ nazov: string; komu: 'ja' | Okruh; /** Na nástenke poznámku, na tabuli veľkú kartičku. */ otvor: (() => void) | undefined; naTabuli: boolean; velka: boolean } = $props()

  const prilohy = $derived(poznamka.prilohy.filter((f) => f === fotka))
  const info = sleduj<Priloha | undefined>(() => (prilohy.length === 0 ? undefined : jadro().prilohy.info(fotka, poznamka.id)))
  const jeTu = $derived(prilohy.length > 0 && info.hodnota !== undefined && (info.hodnota.zdielana || info.hodnota.originalTu))
  const otocenie = $derived(info.hodnota?.otocenie ?? 0)
  const nazov = $derived(vlastny || poznamka.nazov.trim())

  let adresa = $state<string>()
  let nejde = $state(false)
  let cela = $state(false)
  $effect(() => {
    const [f, p] = [fotka, poznamka.id]
    nejde = false
    if (!jeTu) return
    let plati = true
    let a: string | undefined
    const { prilohy: z } = jadro()
    void (velka ? z.obsah(f).then((b) => b ?? z.nahlad(f, p)) : z.nahlad(f, p))
      .catch(() => undefined)
      .then((b) => {
        if (!plati) return
        if (b) adresa = a = URL.createObjectURL(b)
        else nejde = true
      })
    return () => {
      plati = false
      adresa = undefined
      if (a) URL.revokeObjectURL(a)
    }
  })
  const ukazana = $derived(jeTu && !nejde && adresa !== undefined)
  /** Bez obrázka niet čo zväčšiť, otvorí sa aspoň poznámka. */
  const tuknute = () => (naTabuli || !ukazana ? otvor?.() : (cela = true))
</script>

{#snippet obsah()}
  <span class="ram" class:naTabuli style:aspect-ratio={velka ? undefined : pomerFotky(info.hodnota, naTabuli)}>
    {#if ukazana}
      <span class="vyrez"><img src={adresa} alt="" loading="lazy" decoding="async" draggable="false" class:nabok={otocenie % 180 !== 0} style:rotate="{otocenie}deg" onerror={() => (nejde = true)} /></span>
    {:else if !jeTu || nejde}
      <Ikona meno="obrazok" velkost={velka ? 96 : 40} />
    {/if}
  </span>
  {#if nazov || !ukazana}<b>{nazov || natxt().fotka}</b>{/if}
{/snippet}

{#if otvor}
  <button class="fotka" aria-label={nazov ? `${natxt().fotka}: ${nazov}` : natxt().fotka} onclick={tuknute}>{@render obsah()}</button>
{:else}
  <div class="fotka" class:velka role="img" aria-label={nazov ? `${natxt().fotka}: ${nazov}` : natxt().fotka}>{@render obsah()}</div>
{/if}
{#if cela && prilohy.length > 0}
  <Lenivo nacitaj={nacitajPrezerac} vlastnosti={{ poznamka: { id: poznamka.id, prilohy, upravene: poznamka.upravene }, komu, prva: fotka, mozeMenit: true, zavri: () => (cela = false) }} />
{/if}

<style>
  .fotka {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 7px;
    background: none;
    color: inherit;
    text-align: left;
  }
  .ram {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    overflow: hidden;
    border-radius: 7px;
    background: var(--papier-2);
    color: var(--text-3);
  }
  .vyrez {
    position: absolute;
    inset: 0;
    container-type: size;
  }
  /* Otočená fotka má šírku podľa výšky miesta a naopak. */
  img {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 100cqw;
    max-width: none;
    height: 100cqh;
    object-fit: cover;
    translate: -50% -50%;
  }
  img.nabok {
    width: 100cqh;
    height: 100cqw;
  }
  /* Na tabuli musí byť vidno celú, aj okraj oznamu; vysoká sa zmenší, nie oreže. */
  .naTabuli {
    max-height: 72vh;
  }
  .naTabuli:has(img) {
    background: none;
  }
  .naTabuli img {
    object-fit: contain;
  }
  :global([data-rezim='noc']) .ram:not(.naTabuli) img {
    filter: brightness(0.88);
  }
  .velka {
    flex: 1;
    min-height: 0;
  }
  .velka .ram {
    flex: 1;
    min-height: 55vh;
    max-height: none;
    background: none;
  }
  b {
    font-weight: 680;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .velka b {
    font-size: 1.4em;
    text-align: center;
  }
  button:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 2px;
  }
</style>
