<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vták na mieru: k potrave a miestu treba vybrať správny zobák a nohy. Keď sedia, ukáže sa skutočný vták, ktorý ich má. -->
<script lang="ts">
  import { zbierka } from '../objavy/zbierka.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { konfety, vybuchZ } from '../iskry'
  import { htxt } from '../texty.svelte'
  import { zahraj, zahrajSilno } from '../zvuky.svelte'
  import { kresliNohu, kresliZobak, model, spodok } from './mieru'
  import { PLOCHA } from './stetec'
  import Vtak from './Vtak.svelte'
  import { kresliNakres } from './vtak'
  import { NOHY_ULOHY, type NohyUlohy, type ObsahOrnitologa, ULOHY, ZOBAKY_ULOHY, type ZobakUlohy } from './vtaky'

  let { obsah, hotovo }: { obsah: ObsahOrnitologa; hotovo: () => void } = $props()
  const t = $derived(htxt().ornitolog)
  const o = $derived(htxt().objavy)
  const splnena = (id: string) => zbierka.ma('ornitolog', `mieru-${id}`)
  let kde = $state(Math.max(0, ULOHY.findIndex((u) => !zbierka.ma('ornitolog', `mieru-${u.id}`))))
  let z = $state<ZobakUlohy>('kuzel')
  let n = $state<NohyUlohy>('konar')
  let stav = $state<'sklada' | 'nie' | 'ano'>('sklada')
  /** Na telefóne sa vyberá najprv zobák, potom nohy, aby bolo vtáka stále vidno. */
  let co = $state<'zobak' | 'nohy'>('zobak')
  let scena = $state<HTMLElement>()
  const u = $derived(ULOHY[kde]!)
  const text = $derived(obsah.ulohy[u.id]!)

  function skus() {
    const dobre = z === u.zobak && n === u.nohy
    stav = dobre ? 'ano' : 'nie'
    if (!dobre) {
      co = z === u.zobak ? 'nohy' : 'zobak'
      return zahraj('vyber')
    }
    zahrajSilno('hviezda')
    vybuchZ(scena)
    scena?.scrollIntoView({ block: 'nearest' })
    zbierka.objav('ornitolog', `mieru-${u.id}`)
    if (ULOHY.every((x) => splnena(x.id))) konfety()
  }
  function vyber(i: number) {
    kde = i
    z = 'kuzel'
    n = 'konar'
    // Predvolený vták nesmie byť rovno riešením.
    if (ULOHY[i]!.zobak === 'kuzel') [z, n] = ['plochy', 'brod']
    stav = 'sklada'
    co = 'zobak'
  }
  function platno(w: number, h: number, kresli: (k: CanvasRenderingContext2D) => void) {
    return (c: HTMLCanvasElement) => {
      const r = new ResizeObserver(() => {
        const s = c.clientWidth
        if (!s) return
        const d = Math.min(3, devicePixelRatio || 1)
        ;[c.width, c.height] = [Math.round(s * d), Math.round((s * d * h) / w)]
        const k = c.getContext('2d')!
        k.scale((s * d) / w, (s * d) / w)
        kresli(k)
      })
      r.observe(c)
      return () => r.disconnect()
    }
  }
  const celok = (a: ZobakUlohy, b: NohyUlohy) =>
    platno(PLOCHA, PLOCHA, (k) => {
      const y = spodok(b)
      const g = k.createRadialGradient(0, 0, 0, 0, 0, 84)
      g.addColorStop(0, 'rgba(60,82,36,0.5)')
      g.addColorStop(1, 'rgba(60,82,36,0)')
      k.save()
      k.translate(0, 226 - y)
      k.save()
      k.translate(118, y)
      k.scale(1, 0.13)
      k.fillStyle = g
      k.fillRect(-90, -90, 180, 180)
      k.restore()
      kresliNakres(k, model(a, b), Math.min(2.4, k.getTransform().a))
      k.restore()
    })
</script>

<div class="mieru">
  <div class="ulohy" role="group" aria-label={t.mieru}>
    {#each ULOHY as x, i (x.id)}<button type="button" class:teraz={i === kde} aria-current={i === kde ? 'step' : undefined} onclick={() => vyber(i)}>{#if splnena(x.id)}<IkonaHry meno="hviezdicka" velkost={20} />{:else}{i + 1}{/if}</button>{/each}
  </div>

  <div class="dva">
    <section class="harok zadanie" bind:this={scena}>
      <h2>{text.zadanie}</h2>
      <div class="obraz {u.kde}" role={stav === 'ano' ? undefined : 'img'} aria-label={stav === 'ano' ? undefined : `${obsah.zobaky[z].nazov}, ${obsah.nohy[n].nazov}`}>
        {#if stav === 'ano'}<Vtak id={u.id} popis={obsah.vtaky[u.id].nazov} />
        {:else}{#key `${z}${n}`}<canvas class="model" {@attach celok(z, n)}></canvas>{/key}{/if}
      </div>
      <div class="odpoved" aria-live="polite">
        {#if stav === 'ano'}<p><b>{t.tak(obsah.vtaky[u.id].nazov)}</b> {text.preco}</p>
        {:else if stav === 'nie'}
          <p>{#if z !== u.zobak}{t.zobakNie} {obsah.zobaky[z].preco}{:else}{t.nohyNie} {obsah.nohy[n].preco}{/if}</p>
        {/if}
      </div>
      {#if stav === 'ano'}
        {#if ULOHY.every((x) => splnena(x.id)) && kde === ULOHY.length - 1}<button type="button" class="tl hlavne" onclick={hotovo}>{o.hotovo}</button>
        {:else}<button type="button" class="tl hlavne" onclick={() => vyber((kde + 1) % ULOHY.length)}>{o.dalej}</button>{/if}
      {:else}<button type="button" class="tl hlavne" onclick={skus}>{t.skusit}</button>{/if}
    </section>

    <section class="harok vyber">
      <div class="prepinac" role="group" aria-label={t.mieru}>
        <button type="button" aria-pressed={co === 'zobak'} onclick={() => (co = 'zobak')}>{t.zobak}</button>
        <button type="button" aria-pressed={co === 'nohy'} onclick={() => (co = 'nohy')}>{t.nohy}</button>
      </div>
      <h3 id="o-zobak">{t.zobak}</h3>
      <div class="cast" class:skryte={co !== 'zobak'} role="group" aria-labelledby="o-zobak">
        {#each ZOBAKY_ULOHY as x (x)}<button type="button" aria-pressed={z === x} disabled={stav === 'ano'} onclick={() => ((z = x), (stav = 'sklada'), zahraj('poloz'))}><canvas {@attach platno(100, 64, (k) => kresliZobak(k, x))} aria-hidden="true"></canvas><span>{obsah.zobaky[x].nazov}</span></button>{/each}
      </div>
      <h3 id="o-nohy">{t.nohy}</h3>
      <div class="cast" class:skryte={co !== 'nohy'} role="group" aria-labelledby="o-nohy">
        {#each NOHY_ULOHY as x (x)}<button type="button" aria-pressed={n === x} disabled={stav === 'ano'} onclick={() => ((n = x), (stav = 'sklada'), zahraj('poloz'))}><canvas {@attach platno(100, 64, (k) => kresliNohu(k, x))} aria-hidden="true"></canvas><span>{obsah.nohy[x].nazov}</span></button>{/each}
      </div>
    </section>
  </div>
</div>

<style>
  .mieru {
    display: grid;
    gap: 10px;
  }
  .ulohy {
    display: flex;
    gap: 6px;
    justify-content: center;
  }
  .ulohy button {
    display: grid;
    flex: 0 1 48px;
    place-items: center;
    min-width: 44px;
    height: 44px;
    border: 0;
    border-radius: 14px;
    background: var(--papier);
    box-shadow: var(--hrana), var(--tien-1);
    color: var(--text);
    font-weight: 650;
    cursor: pointer;
  }
  .ulohy .teraz {
    background: var(--pero);
    color: var(--na-pere);
  }
  .dva {
    display: grid;
    gap: 10px;
  }
  section {
    display: grid;
    gap: 10px;
    align-content: start;
    padding: 12px;
    border-radius: 24px;
  }
  h2,
  h3,
  p {
    margin: 0;
  }
  h2 {
    font-size: var(--p-3);
    line-height: 1.3;
    text-align: center;
    text-wrap: balance;
  }
  h3 {
    font-size: 0.9375rem;
  }
  .prepinac {
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: 16px;
    background: var(--papier-2);
  }
  .prepinac button {
    flex: 1;
    min-height: 44px;
    border: 0;
    border-radius: 12px;
    background: none;
    color: var(--text);
    font-weight: 600;
    cursor: pointer;
  }
  .prepinac [aria-pressed='true'] {
    background: var(--pero);
    color: var(--na-pere);
  }
  .obraz {
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: 20px;
    background:
      radial-gradient(60% 50% at 30% 12%, rgb(255 255 255 / 0.75), transparent),
      linear-gradient(#bfe0f2, #e5f0d2 66%, #b9d48a);
    filter: var(--cf);
  }
  .obraz.voda {
    background:
      radial-gradient(60% 50% at 30% 12%, rgb(255 255 255 / 0.7), transparent),
      linear-gradient(#cbe6f0, #d3ecec 62%, #7fbccb);
  }
  .obraz.hory {
    background:
      radial-gradient(60% 50% at 30% 12%, rgb(255 255 255 / 0.7), transparent),
      linear-gradient(#c3d6ea, #e6ebee 64%, #b6ab98);
  }
  .obraz.les {
    background:
      radial-gradient(60% 50% at 30% 12%, rgb(255 255 255 / 0.6), transparent),
      linear-gradient(#cfe6b8, #e6f0c6 64%, #8fae5c);
  }
  .obraz > :global(*) {
    width: min(54%, 196px);
    aspect-ratio: 1;
  }
  .model {
    animation: prisiel var(--pohyb) var(--krivka);
  }
  @keyframes prisiel {
    from {
      transform: scale(0.94);
    }
  }
  .odpoved {
    display: grid;
    gap: 2px;
    line-height: 1.35;
    text-align: center;
  }
  .cast {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 7px;
  }
  .cast button {
    display: grid;
    grid-template-rows: auto 1fr;
    padding: 0;
    overflow: hidden;
    border: 3px solid transparent;
    border-radius: 16px;
    background: var(--papier-2);
    color: var(--text);
    cursor: pointer;
  }
  .cast canvas {
    display: block;
    width: 100%;
    aspect-ratio: 100 / 64;
    background: linear-gradient(#dbeaf0, #eef2dd);
    filter: var(--cf);
  }
  .cast span {
    display: grid;
    place-items: center;
    min-height: 38px;
    padding: 3px 1px;
    font-size: min(0.7875rem, 3.5vw);
    font-weight: 570;
    line-height: 1.12;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .cast [aria-pressed='true'] {
    border-color: var(--pero);
    background: var(--pero-jemne);
  }
  @media (max-width: 719.9px) {
    h3,
    .cast.skryte {
      display: none;
    }
  }
  @media (min-width: 720px) {
    .prepinac {
      display: none;
    }
    .obraz > :global(*) {
      width: min(70%, 290px);
    }
    .dva {
      grid-template-columns: 1fr 1fr;
      align-items: start;
    }
    .zadanie {
      position: sticky;
      top: 0;
    }
  }
</style>
