<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nákupný zoznam na lístku: odškrtávanie a pridávanie. Poradie je rovnaké ako v Nákupoch. -->
<script lang="ts">
  import type { Polozka, Zoznam } from '@poznamkovnik/jadro'
  import { SvelteMap } from 'svelte/reactivity'
  import { jadro } from '../../lib/app.svelte'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import { poradieOddeleni, rozober, zorad } from '../nakupy/logika'
  import { pridajNaZoznam } from '../nakupy/pridanie'
  import Vec from '../nakupy/Vec.svelte'
  import { spojDvojnikov } from '../nakupy/veci'

  let { zoznam, zlyhalo }: { zoznam: Zoznam; zlyhalo: () => void } = $props()

  const priestor = $derived(jadro().priestor(zoznam.priestor))
  const polozky = sleduj<readonly Polozka[]>(() => priestor?.zoznamy.polozky(zoznam.id))
  const pamat = sleduj(() => priestor?.zoznamy.pamat)
  const obchody = sleduj(() => priestor?.zoznamy.obchody.vsetky)
  const obchod = $derived(obchody.hodnota?.find((o) => o.id === zoznam.obchod))

  /** Práve odškrtnutá vec chvíľu ostane na mieste, aby sa dal opraviť preklik (rovnako v Nakupy.svelte). */
  const drzane = new SvelteMap<string, ReturnType<typeof setTimeout>>()
  const spojene = $derived(spojDvojnikov((polozky.hodnota ?? []).map((p) => (drzane.has(p.id) ? { ...p, odskrtnute: false } : p))))
  const rozdelene = $derived(zorad(spojene.polozky, zoznam.triedenie, poradieOddeleni(obchod?.poradie_kategorii), pamat.hodnota, vzhlad.teraz.jazyk))
  const skutocne = $derived(new Map((polozky.hodnota ?? []).map((p) => [p.id, p])))
  const kupit = $derived(rozdelene.kupit.flatMap((s) => s.polozky))

  let text = $state('')

  const skus = (praca: Promise<unknown> | undefined) => void praca?.catch(zlyhalo)
  function prepni(p: Polozka) {
    const nove = !p.odskrtnute
    const ids = [p.id, ...(spojene.dvojnici.get(p.id) ?? [])]
    for (const id of ids) {
      clearTimeout(drzane.get(id))
      if (nove) drzane.set(id, setTimeout(() => drzane.delete(id), 650))
      else drzane.delete(id)
    }
    skus(Promise.all(ids.map((id) => priestor!.zoznamy.odskrtni(zoznam.id, id, nove))))
  }
  function pridaj(e: Event) {
    e.preventDefault()
    const napisane = text
    const nove = rozober(napisane, vzhlad.teraz.jazyk)
    if (nove.length === 0 || !priestor) return
    text = ''
    pridajNaZoznam(priestor, zoznam.id, nove).catch(() => {
      // Čo sa neuložilo, ostane napísané.
      text ||= napisane
      zlyhalo()
    })
  }
</script>

<div class="posun">
  {#if polozky.nacitane && spojene.polozky.length === 0}<p class="prazdny">{txt().nakupy.prazdnyNadpis}</p>{/if}
  <ul>
    {#each kupit as p (p.id)}
      {@const q = skutocne.get(p.id) ?? p}
      <li><Vec polozka={q} clenovia={[]} prepni={() => prepni(q)} /></li>
    {/each}
  </ul>
  {#if rozdelene.kupene.length > 0}
    <ul class="kupene" aria-label={txt().nakupy.odskrtnute}>
      {#each rozdelene.kupene as p (p.id)}<li><Vec polozka={p} clenovia={[]} prepni={() => prepni(p)} /></li>{/each}
    </ul>
  {/if}
</div>
<form onsubmit={pridaj}>
  <input class="pole" bind:value={text} placeholder={txt().nakupy.pridat} aria-label={txt().nakupy.pridat} autocomplete="off" />
  <button class="tl-ikona" aria-label={txt().spolocne.pridat}><Ikona meno="plus" velkost={20} /></button>
</form>

<style>
  .posun {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .prazdny {
    padding: 4px 14px;
    color: var(--text-2);
  }
  .kupene {
    margin-top: 4px;
    border-top: 1px solid var(--linka);
  }
  form {
    display: flex;
    gap: 4px;
    align-items: center;
    padding: 6px 6px 8px 10px;
  }
  .pole {
    flex: 1;
    min-width: 0;
    min-height: 36px;
    padding: 6px 10px;
  }
</style>
