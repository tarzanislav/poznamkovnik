<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vlastná fotka v otvorenom recepte (0021). Leží na maľovanom obrázku: kým nepríde alebo keď chýba, vidno ten. -->
<script lang="ts">
  import type { Priloha, Recept } from '@poznamkovnik/jadro'
  import type { Snippet } from 'svelte'
  import { jadro, skus } from '../../lib/app.svelte'
  import { pocas } from '../../lib/pokoj'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import Menu, { type PolozkaMenu } from '../../prvky/Menu.svelte'
  import Otazka from '../../prvky/Otazka.svelte'
  import { nacitajPrezerac } from '../poznamky/fotky/nacitaj'
  import { popisStavu, stavFotky } from '../poznamky/fotky/stav'
  import { ftxt } from '../poznamky/fotky/texty.svelte'
  import { ulozFotku } from './fotka'

  let { recept, komu, children }: { recept: Recept; komu: 'ja' | 'vsetci'; /** Maľovaný obrázok. */ children: Snippet } = $props()

  /** Hlavná je posledná. Dve sú tu, len keď ich naraz pridali dvaja; na obrazovke sa dá listovať medzi oboma. */
  const id = $derived(recept.prilohy.at(-1))
  const info = sleduj<Priloha | undefined>(() => (id === undefined ? undefined : jadro().prilohy.info(id, recept.id)))
  const stav = $derived(info.hodnota && stavFotky(info.hodnota))
  const jeTu = $derived(info.hodnota !== undefined && (info.hodnota.zdielana || info.hodnota.originalTu))
  const otocenie = $derived(info.hodnota?.otocenie ?? 0)
  /** O fotke, ktorá je u všetkých, stačí povedať na celej obrazovke. */
  const veta = $derived(stav === undefined || stav === 'ostatni' || stav === 'zmensena' ? undefined : popisStavu(stav, komu, ftxt()))

  let adresa = $state<string>()
  let nejde = $state(false)
  let pridava = $state(false)
  let cela = $state<string>()
  let naZmazanie = $state<string>()
  /** Vybraná fotka, ktorá čaká na súhlas s výmenou. */
  let nova = $state.raw<File>()
  let vyber: HTMLInputElement
  let fotoaparat = $state<HTMLInputElement>()
  const dotykom = matchMedia('(pointer: coarse)').matches

  $effect(() => {
    const f = id
    nejde = false
    if (f === undefined || !jeTu) return
    let plati = true
    let a: string | undefined
    void jadro()
      .prilohy.nahlad(f, recept.id)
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

  async function uloz(subor: File) {
    const [r, stara] = [recept, id]
    pridava = true
    await pocas('fotka', () => skus(() => ulozFotku(subor, r, stara)))
    pridava = false
  }
  function vybrane(e: Event) {
    const pole = e.currentTarget as HTMLInputElement
    const subor = pole.files?.[0]
    pole.value = ''
    if (subor && id === undefined) void uloz(subor)
    else nova = subor
  }

  const ponuka = $derived.by((): readonly PolozkaMenu[] => {
    const [f, t] = [id, ftxt()]
    return [
      // Výber súboru na Androide fotoaparát už neponúka, preto má vlastnú položku.
      ...(dotykom ? [{ text: f ? t.odfotitInu : txt().editor.odfotit, ikona: 'fotka' as const, akcia: () => fotoaparat?.click() }] : []),
      { text: f ? t.vybratInu : t.vybrat, ikona: 'obrazok', akcia: () => vyber.click() },
      ...(f && adresa ? [{ text: t.otocit, ikona: 'otocit' as const, akcia: () => void skus(() => jadro().prilohy.otoc(f, recept.id)) }] : []),
      ...(f ? [{ text: t.odstranit, ikona: 'kos' as const, nebezpecne: true, akcia: () => (naZmazanie = f) }] : []),
    ]
  })
</script>

<div class="obraz">
  <div class="ram" class:caka={jeTu && !nejde}>
    {@render children()}
    {#if adresa && !nejde}
      <button class="fotka" aria-label={ftxt().otvorit(recept.prilohy.length, recept.prilohy.length)} onclick={() => (cela = id)}>
        <span class="vyrez"><img src={adresa} alt="" draggable="false" class:nabok={otocenie % 180 !== 0} style:rotate="{otocenie}deg" onerror={() => (nejde = true)} /></span>
      </button>
    {/if}
    {#if !pridava}
      <div class="ponuka">
        {#if ponuka.length > 1}<Menu popis={ftxt().fotkaReceptu} ikona="fotka" polozky={ponuka} />
        {:else}<button class="tl-ikona" aria-label={ftxt().pridat} title={ftxt().pridat} onclick={() => vyber.click()}><Ikona meno="fotka" /></button>{/if}
      </div>
    {/if}
  </div>
  {#if pridava}<p class="male tlmene" role="status"><Ikona meno="obrazok" velkost={18} />{txt().editor.pridavaSaFotka(1)}</p>
  {:else if veta}<p class="male tlmene"><Ikona meno="info" velkost={18} />{veta}</p>{/if}
</div>

<input class="len-citacka" type="file" accept="image/*" tabindex="-1" aria-hidden="true" bind:this={vyber} onchange={vybrane} />
{#if dotykom}<input class="len-citacka" type="file" accept="image/*" capture="environment" tabindex="-1" aria-hidden="true" bind:this={fotoaparat} onchange={vybrane} />{/if}

{#if cela !== undefined && recept.prilohy.includes(cela)}
  <Lenivo nacitaj={nacitajPrezerac} vlastnosti={{ poznamka: recept, komu, prva: cela, mozeMenit: true, zavri: () => (cela = undefined), zmaz: (f: string) => (naZmazanie = f) }} />
{/if}
{#if nova}
  {@const subor = nova}
  <Otazka nadpis={ftxt().vymenitOtazka} text={ftxt().vymenitText} tlacidlo={ftxt().vymenit} zavri={() => (nova = undefined)} ano={() => void uloz(subor)} />
{/if}
{#if naZmazanie !== undefined}
  {@const f = naZmazanie}
  <Otazka nadpis={ftxt().odstranitOtazka} text={ftxt().odstranitText} tlacidlo={ftxt().odstranit} zavri={() => (naZmazanie = undefined)} ano={() => void skus(() => jadro().prilohy.zmaz(f, recept.id))} />
{/if}

<style>
  .obraz {
    display: grid;
    gap: 8px;
  }
  .ram {
    position: relative;
  }
  /* Kým sa fotka otvára, ostane farba; maľovaný obrázok by len preblikol. */
  .caka > :global(.obrazok-jedla img) {
    visibility: hidden;
  }
  .fotka,
  .vyrez {
    position: absolute;
    inset: 0;
    border-radius: var(--r-harok);
  }
  .fotka {
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
  }
  /* Otočená fotka má šírku podľa výšky miesta a naopak. */
  .vyrez {
    overflow: hidden;
    container-type: size;
  }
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
  :global([data-rezim='noc']) img {
    filter: brightness(0.88);
  }
  .ponuka {
    position: absolute;
    right: 8px;
    bottom: 8px;
    border-radius: var(--r-ovladac);
    background: var(--papier);
    box-shadow: var(--tien-2);
  }
  p {
    display: flex;
    gap: 6px;
    max-width: 24rem;
  }
  @media (min-width: 48rem) {
    .obraz {
      width: var(--strana, 240px);
    }
    /* Obrázok je tu úzky a vľavo; ponuka sa rozbalí tam, kde je miesto. */
    .ponuka :global(.zoznam) {
      right: auto;
      left: 0;
      transform-origin: top left;
    }
  }
  @media print {
    .obraz {
      display: none;
    }
  }
</style>
