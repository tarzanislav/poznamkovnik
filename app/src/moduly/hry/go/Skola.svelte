<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Prvé kroky pre toho, kto Go nikdy nehral: chyť kameň, zachráň svoj, obkľúč územie. Zlý ťah nič nepokazí. -->
<script lang="ts">
  import { onDestroy } from 'svelte'
  import Stolik from '../doska/Stolik.svelte'
  import { vybuch } from '../iskry'
  import Nastroj from '../Nastroj.svelte'
  import { pockaj } from '../pohyb'
  import type { Stol } from '../rozhranie'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import DoskaGo from './DoskaGo.svelte'
  import { type KamenGo, poloz, skupina, zrataj } from './logika'
  import { kameneUlohy, ULOHY } from './skola'

  interface Stav {
    readonly uloha: number
  }
  let { stol }: { stol: Stol<Stav> } = $props()
  const t = $derived(htxt().go)
  const s = $derived(htxt().stol)

  // svelte-ignore state_referenced_locally
  let cislo = $state(Math.min(ULOHY.length - 1, Math.max(0, Number(stol.ulozene?.uloha) || 0)))
  const u = $derived(ULOHY[cislo]!)
  const text = $derived(t.skola.ulohy[u.id])
  // svelte-ignore state_referenced_locally
  let kamene = $state.raw<KamenGo[]>(kameneUlohy(ULOHY[cislo]!))
  let tah = $state(0)
  let chyb = $state(0)
  let hotova = $state(false)
  let stolik: HTMLElement
  let zije = true
  onDestroy(() => (zije = false))

  const stav = $derived.by(() => {
    const d = new Uint8Array(u.n * u.n)
    for (const k of kamene) if (k.prec === undefined) d[k.pole] = k.f
    return d
  })
  const pan = $derived(hotova && cislo === 2 ? zrataj(stav, u.n, new Set(), 0).pan : undefined)
  const ohrozene = $derived(new Set(hotova ? [] : kamene.filter((k) => k.prec === undefined && skupina(stav, u.n, k.pole).volnosti.size === 1).map((k) => k.pole)))

  async function tukni(p: number) {
    if (hotova || !stol.bezi) return
    const v = poloz(stav, u.n, p, 1)
    if (p !== u.riesenie || !v) {
      chyb++
      return zahrajSilno('zle', 30)
    }
    hotova = true
    tah = 1
    kamene = [...kamene.map((k) => (v.zobrate.includes(k.pole) ? { ...k, prec: 1 } : k)), { id: 1, pole: p, f: 1 }]
    await pockaj(200)
    zahraj('kamen')
    await pockaj(160)
    if (!zije) return
    const o = stolik.querySelector(`[data-pole="${v.zobrate[0] ?? p}"]`)?.getBoundingClientRect()
    if (o) vybuch(o.left + o.width / 2, o.top + o.height / 2, { pocet: 20, sila: 200 })
    zahrajSilno('hviezda')
  }
  function dalej() {
    if (cislo === ULOHY.length - 1) return stol.koniec({ vyhra: true, nadpis: t.skola.koniec, text: t.skola.koniecText }, 100)
    cislo++
    kamene = kameneUlohy(ULOHY[cislo]!)
    tah = 0
    chyb = 0
    hotova = false
    zahraj('zamiesaj')
    stol.uloz({ uloha: cislo })
  }
</script>

<div class="hra" bind:this={stolik}>
  <Stolik pomer={0.955} najviac={480}>
    {#snippet hore()}
      <div class="karta" aria-live="polite">
        <span class="kroky" aria-hidden="true">{#each ULOHY as _, i (i)}<i class:bola={i < cislo || (i === cislo && hotova)} class:teraz={i === cislo}></i>{/each}</span>
        <b>{text.nazov}</b>
        <p>{hotova ? text.hotovo : chyb > 0 ? text.rada : text.text}</p>
      </div>
    {/snippet}
    {#snippet doska()}
      <div class:pryc={hotova && cislo === 0}>
        {#key cislo}
          <DoskaGo n={u.n} {kamene} {tah} farba={1} {tukni} {ohrozene} {pan} posledny={hotova ? u.riesenie : undefined} rada={chyb > 1 && !hotova ? u.riesenie : undefined} nedotykat={hotova} nazov={t.doska} popis={(p) => `${t.pole(Math.floor(p / u.n) + 1, (p % u.n) + 1)}, ${stav[p] === 1 ? t.cierny : stav[p] === 2 ? t.biely : t.prazdne}`} />
        {/key}
      </div>
    {/snippet}
    {#snippet dole()}{/snippet}
    {#snippet nastroje()}
      {#if hotova}<button type="button" class="tl hlavne dalej" onclick={dalej}>{cislo === ULOHY.length - 1 ? t.skola.hotovo : t.skola.dalej}</button>
      {:else}<Nastroj ikona="pomoc" text={s.pomoc} klik={() => ((chyb = 2), zahraj('pomoc'))} />{/if}
    {/snippet}
  </Stolik>
</div>

<style>
  .hra {
    isolation: isolate;
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .karta {
    display: grid;
    gap: 3px;
    min-height: 92px;
    padding: 10px 14px 12px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .karta b {
    font-size: var(--p-3);
    font-weight: 680;
  }
  .karta p {
    font-size: var(--p-2);
    line-height: 1.35;
  }
  .kroky {
    display: flex;
    gap: 5px;
  }
  .kroky i {
    width: 22px;
    height: 5px;
    border-radius: 3px;
    background: var(--papier-2);
    box-shadow: inset 0 0 0 1px rgb(128 128 128 / 0.3);
  }
  .kroky .teraz {
    box-shadow: inset 0 0 0 1.5px var(--pero);
  }
  .kroky .bola {
    background: var(--pero);
  }
  .dalej {
    min-width: 180px;
    min-height: 52px;
  }
  /* Zobratý kameň sa v úlohe rozplynie, miska tu nie je. */
  .pryc :global(.prec .telo) {
    opacity: 0;
    transform: translateY(-60%) scale(1.3);
    transition-delay: 200ms;
  }
</style>
