<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Malý štvorec z fotky, vypočítaný v zariadení. Kým obrázok nie je, je na jeho mieste ikona, aby sa nič neposúvalo. -->
<script lang="ts" module>
  import { stvorec } from './fotky'

  /** Hotové štvorce; posúvanie zoznamom hore a dole ich nepočíta znova. */
  const hotove = new Map<string, Promise<string | undefined>>()
  const NAJVIAC = 80

  function maly(kluc: string, strana: number, otocenie: number, nacitaj: () => Promise<Blob | undefined>): Promise<string | undefined> {
    const je = hotove.get(kluc)
    if (je) {
      hotove.delete(kluc)
      hotove.set(kluc, je)
      return je
    }
    const nove = nacitaj()
      .then(async (b) => (b ? URL.createObjectURL(await stvorec(b, otocenie, strana)) : undefined))
      .catch(() => undefined)
      .then((adresa) => {
        // Fotka ešte neprišla; nabudúce sa skúsi znova.
        if (!adresa) hotove.delete(kluc)
        return adresa
      })
    hotove.set(kluc, nove)
    if (hotove.size > NAJVIAC) {
      const [stary, adresa] = hotove.entries().next().value!
      hotove.delete(stary)
      // Ešte ho môže ukazovať riadok, ktorý je na obrazovke.
      void adresa.then((a) => a && setTimeout(() => URL.revokeObjectURL(a), 60_000))
    }
    return nove
  }
</script>

<script lang="ts">
  import type { Id, Priloha } from '@poznamkovnik/jadro'
  import type { Snippet } from 'svelte'
  import { jadro } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import Ikona from '../../prvky/Ikona.svelte'

  let { id, poznamka, strana, children }: { id: string; /** Alebo recept. */ poznamka: Id; strana: number; /** Čo ukázať namiesto ikony, keď fotka chýba. */ children?: Snippet } = $props()

  const info = sleduj<Priloha | undefined>(() => jadro().prilohy.info(id, poznamka))
  let adresa = $state<string>()
  let chyba = $state(false)
  // Objekt so záznamom je po každej zmene poznámky nový; štvorec sa mení, len keď fotka príde alebo sa otočí.
  const otocenie = $derived(info.hodnota?.otocenie ?? 0)
  const zdielana = $derived(info.hodnota?.zdielana ?? false)

  $effect(() => {
    void zdielana
    let plati = true
    const bodov = Math.round(strana * Math.min(3, window.devicePixelRatio || 1))
    void maly(`${id}|${otocenie}|${bodov}`, bodov, otocenie, () => jadro().prilohy.nahlad(id, poznamka)).then((a) => {
      if (plati) [adresa, chyba] = [a, !a]
    })
    return () => (plati = false)
  })
</script>

<span class="mala" style:--strana="{strana}px">{#if adresa}<img src={adresa} alt="" draggable="false" />{:else if !children}<Ikona meno="obrazok" velkost={22} />{:else if chyba}{@render children()}{/if}</span>

<style>
  .mala {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--strana);
    height: var(--strana);
    overflow: hidden;
    border-radius: 6px;
    background: var(--papier-2);
    color: var(--text-3);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
