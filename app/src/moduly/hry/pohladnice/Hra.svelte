<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Pohľadnice: výber predlohy alebo rozrobenej pohľadnice a dielňa, v ktorej sa upravuje. Všetko ostáva v zariadení. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { otvorVrstvu, spat } from '../../../lib/cesta.svelte'
  import { oznam } from '../../../lib/toasty.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import { htxt } from '../texty.svelte'
  import Ram from '../tvorive/Ram.svelte'
  import { nacitaj, ukladac } from '../tvorive/ulozenie'
  import { pripravZvuky, zahraj } from '../zvuky.svelte'
  import Dielna from './Dielna.svelte'
  import { pripravPismo, vmestnaj } from './kresli'
  import { type Karta, type Prilezitost, PRILEZITOSTI, rozbalKarty, rozbalNalepky, upracNalepky, type VlastnaNalepka, zarad, zbalKarty } from './logika'
  import { drobny } from './nahlady'
  import { PREDLOHY, zPredlohy } from './predlohy'
  import { Stav } from './stav.svelte'
  import { zabudniKvety } from './viazanie'
  import Vyber from './Vyber.svelte'

  const t = $derived(htxt().pohladnice)
  let karty = $state.raw<readonly Karta[]>([])
  let vlastne = $state.raw<readonly VlastnaNalepka[]>([])
  let stav = $state.raw<Stav>()
  let nacitane = $state(false)

  // Nálepky sú zvlášť, aby sa pri každej zmene pohľadnice nezapisovali kresby, ktoré sa nezmenili.
  const uklad = ukladac('pohladnice')
  const ukladN = ukladac('pohladnice.nalepky')
  const hned = () => (uklad.hned(), ukladN.hned())
  const noveId = () => crypto.randomUUID().slice(0, 13)
  const zPredloh = (pre: Prilezitost, i: number, id: string): Karta => vmestnaj(zPredlohy(pre, i, t.priania[pre], id, Date.now()))

  void Promise.all([nacitaj('pohladnice'), nacitaj('pohladnice.nalepky')]).then(async ([a, b]) => {
    karty = rozbalKarty(a)
    vlastne = upracNalepky(rozbalNalepky(b), karty)
    await pripravPismo([...karty, ...PRILEZITOSTI.flatMap((p) => PREDLOHY[p].map((_, i) => zPredloh(p, i, '')))])
    drobny.zabudni()
    nacitane = true
  })
  $effect(() => () => (hned(), drobny.zabudni(), zabudniKvety()))

  const ulozKartu = (k: Karta) => {
    karty = zarad(karty, k)
    uklad.zmena(() => zbalKarty(karty))
  }
  const ulozNalepky = (n: readonly VlastnaNalepka[]) => {
    vlastne = n
    drobny.zabudni('v')
    ukladN.zmena(() => ({ nalepky: vlastne }))
  }

  function otvor(k: Karta) {
    pripravZvuky()
    zahraj('otoc')
    stav = new Stav(k, ulozKartu)
  }
  const zavri = () => {
    stav = undefined
    hned()
  }
  // Späť v telefóne sa vráti na výber, nie z celej aktivity.
  const otvorena = $derived(stav !== undefined)
  $effect(() => (otvorena ? untrack(() => otvorVrstvu(zavri)) : undefined))

  function zmazKartu(k: Karta) {
    const pred = karty
    karty = karty.filter((x) => x.id !== k.id)
    uklad.zmena(() => zbalKarty(karty))
    zahraj('spat')
    oznam(t.zmazanaKarta, { ms: 8000, akcia: { text: txt().spolocne.vziatSpat, spusti: () => ((karty = pred), uklad.zmena(() => zbalKarty(karty))) } })
  }
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && hned()} />

{#snippet obsah()}
  {#if stav}{#key stav}<Dielna {stav} {vlastne} {ulozNalepky} {karty} />{/key}
  {:else if nacitane}<Vyber {karty} {vlastne} predloha={zPredloh} zacni={(p, i) => otvor(zPredloh(p, i, noveId()))} {otvor} zmaz={zmazKartu} />{/if}
{/snippet}

<Ram id="pohladnice" nazov={stav ? t.prilezitosti[stav.karta.pre] : htxt().hry['pohladnice']!.nazov} spat={stav ? zavri : () => spat('hry')} children={obsah} />
