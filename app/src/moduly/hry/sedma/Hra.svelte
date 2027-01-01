<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Sedma: jeden proti jednému, alebo dva páry; spoluhráč sedí oproti. Hotová kôpka chvíľu ostane na stole, aby bolo vidno,
     kto ju berie. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import { vybuch } from '../iskry'
  import { nahodaZo, novyZarodok } from '../nahoda'
  import Nastroj from '../Nastroj.svelte'
  import type { Stol } from '../rozhranie'
  import { zorad } from '../sedmove/karty'
  import StolSedmy from '../sedmove/Stol.svelte'
  import { poChvili, superi } from '../sedmove/super.svelte'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { body, hratelne, jeStav, koniec as jeKoniec, kopaHotova, najdiTah, odnes, par, rozdaj, rozhodujeSa, type Stav, type Tah, urob } from './logika'

  let { stol }: { stol: Stol<Stav> } = $props()
  const t = $derived(htxt().sedma)
  const { ulozene, volby, hraci } = untrack(() => stol)
  const n = volby['superi'] === 'pary' ? 4 : 2
  const ludia = [hraci[0]!, ...superi(n - 1)]
  const r = nahodaZo(novyZarodok())

  let s = $state.raw<Stav>(jeStav(ulozene, n) ? ulozene : rozdaj(n, r))
  let stredok = $state<HTMLElement>()

  const koniec = $derived(jeKoniec(s))
  const hotova = $derived(!koniec && kopaHotova(s))
  const mojTah = $derived(s.naTahu === 0 && !koniec && !hotova)
  const mozne = $derived(mojTah ? hratelne(s) : [])
  const rozhodujem = $derived(mojTah && rozhodujeSa(s))

  function po(x: Stav) {
    s = x
    if (!koniec) return stol.uloz(s)
    const [my, oni] = [body(s, 0), body(s, 1)]
    stol.koniec({ vyhra: my > oni, ...(my > oni ? {} : my === oni ? { nadpis: htxt().stol.remiza } : {}), text: t.vysledok(my, oni) }, 1200)
  }
  function zoberKopu(x: Stav) {
    const [kto, bodov] = [s.drzi, body(x, par(s.drzi)) - body(s, par(s.drzi))]
    po(x)
    if (bodov === 0) return zahraj('otoc')
    if (par(kto) === 0) {
      zahrajSilno('hviezda')
      const o = stredok?.getBoundingClientRect()
      if (o) vybuch(o.left + o.width / 2, o.top - 50, { pocet: 18, sila: 190 })
    } else zahraj('spat')
  }
  function zahrajTah(x: Tah) {
    if (x === 'nechaj') return zoberKopu(urob(s, x))
    const drzal = s.drzi
    po(urob(s, x))
    if (s.kopa.length > 1 && s.drzi !== drzal) zahrajSilno('dvojica', 12, s.kopa.length)
    else zahraj('poloz')
  }
  function hraj(k: number) {
    if (!mojTah) return
    if (mozne.includes(k)) zahrajTah(k)
    else zahraj('zle')
  }

  poChvili(() => (stol.bezi && hotova ? 1250 : undefined), () => zoberKopu(odnes(s)))
  poChvili(() => (stol.bezi && !koniec && !hotova && s.naTahu !== 0 ? 950 : undefined), () => zahrajTah(najdiTah(s, r)))

  // Kto sa rozhoduje, tomu sa ukáže len výzva; kto kôpku drží, vidno podľa zlatej karty.
  const drzi = $derived(s.kopa.length === 0 || rozhodujem ? '' : s.drzi === 0 ? t.drzisTy : t.drzi(ludia[s.drzi]!.meno))
</script>

<StolSedmy
  hraci={ludia.map((h, i) => ({ ...h, karty: i === 0 ? zorad(s.ruky[0]!) : s.ruky[i]!, udaj: i === 0 || n === 2 ? htxt().obal.bodov(body(s, par(i))) : i === 1 ? String(body(s, 1)) : '', poznamka: n === 4 && i === 2 ? t.spoluhrac : '', ...(i < 2 ? { zobrate: s.zobrate[i]! } : {}) }))}
  zasoba={s.zasoba} kopa={s.kopa} hratelne={mozne} {hraj} naTahu={koniec || hotova ? -1 : s.naTahu} kopaPodlaHraca zlata={s.kopa.length > 1 ? s.kopa.filter((x) => x.kto === s.drzi).at(-1)?.k : undefined}
>
  {#snippet stred()}<div bind:this={stredok}>{#if drzi}{#key drzi}<p class="drzi" class:nase={par(s.drzi) === 0} role="status">{drzi}</p>{/key}{/if}</div>{/snippet}
  {#snippet podKartami()}{#if rozhodujem}<p class="pokyn" role="status">{t.prebi}</p>{:else if mojTah && s.kopa.length === 0}<p class="pokyn" role="status">{t.zacinas}</p>{/if}{/snippet}
  {#snippet nastroje()}<Nastroj ikona="dole" text={t.nechat} klik={() => rozhodujem && zahrajTah('nechaj')} vypnute={!rozhodujem} />{/snippet}
</StolSedmy>

<style>
  p {
    padding: 5px 14px;
    border-radius: 999px;
    font-size: min(var(--p-2), 4.2vw);
    font-weight: 620;
    text-align: center;
  }
  .drzi {
    background: #fffdf6;
    box-shadow: 0 3px 8px rgb(8 20 16 / 0.35);
    color: #2a2a2a;
    animation: poskoc calc(var(--pohyb) * 1.3) cubic-bezier(0.2, 1.6, 0.4, 1);
  }
  .nase {
    box-shadow: 0 0 0 3px #ffd257, 0 3px 10px rgb(8 20 16 / 0.4);
  }
  .pokyn {
    background: rgb(10 26 22 / 0.72);
    color: #fffdf6;
  }
  @keyframes poskoc {
    from {
      opacity: 0;
      transform: scale(0.7);
    }
  }
</style>
