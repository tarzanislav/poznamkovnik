<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fotka na celú obrazovku: priblíženie prstami, kolieskom, dvojitým ťuknutím aj tlačidlami, otočenie a uloženie. -->
<script lang="ts">
  import type { Okruh, Poznamka, Priloha } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { jadro, kodChyby, skus } from '../../../lib/app.svelte'
  import { denSuboru } from '../../../lib/cas'
  import { zaznamenajChybu } from '../../../lib/chyby'
  import { otvorVrstvu } from '../../../lib/cesta.svelte'
  import { pridajOkno } from '../../../lib/okna.svelte'
  import { pocas } from '../../../lib/pokoj'
  import { sleduj } from '../../../lib/sleduj.svelte'
  import { oznam, oznamChybu } from '../../../lib/toasty.svelte'
  import { txt } from '../../../lib/vzhlad.svelte'
  import { platforma } from '../../../platforma'
  import Ikona from '../../../prvky/Ikona.svelte'
  import { doJpeg, zmensi } from '../fotky'
  import { CELA, NAJVIAC, type Pohlad, priblizK, vojdiDo, zarovnaj } from './priblizenie'
  import { popisStavu, stavFotky } from './stav'
  import { ftxt } from './texty.svelte'

  let {
    poznamka,
    komu,
    prva,
    mozeMenit,
    zavri,
    zmaz,
  }: { /** Alebo recept. */ poznamka: Pick<Poznamka, 'id' | 'prilohy' | 'upravene'>; komu: 'ja' | Okruh; prva: string; mozeMenit: boolean; zavri: () => void; /** Chýba na nástenke: tam sa odoberá kartička, nie fotka z poznámky. */ zmaz?: (id: string) => void } = $props()

  // svelte-ignore state_referenced_locally
  let id = $state(prva)
  const kde = $derived(poznamka.prilohy.indexOf(id))
  const info = sleduj<Priloha | undefined>(() => jadro().prilohy.info(id, poznamka.id))
  const stav = $derived(info.hodnota && stavFotky(info.hodnota))
  const otocenie = $derived(info.hodnota?.otocenie ?? 0)

  let okno: HTMLDialogElement
  let plocha: HTMLElement
  let adresa = $state<string>()
  let fotka = $state.raw({ sirka: 0, vyska: 0 })
  let miesto = $state.raw({ sirka: 0, vyska: 0 })
  let pohlad = $state.raw<Pohlad>(CELA)
  /** Pohyb prstom sa kreslí hneď, krok tlačidlom plynulo. */
  let drzi = $state(false)
  let pracuje = $state(false)
  let vyskaPaty = $state(0)
  const rozmer = $derived(vojdiDo(miesto.sirka, miesto.vyska, fotka, otocenie))
  const p = $derived(zarovnaj(pohlad, rozmer))

  $effect(() => {
    const pred = document.activeElement
    okno.showModal()
    plocha.focus()
    const zrusOkno = pridajOkno(okno)
    const zrusVrstvu = untrack(() => otvorVrstvu(() => zavri()))
    const meraj = new ResizeObserver(() => (miesto = { sirka: plocha.clientWidth, vyska: plocha.clientHeight }))
    meraj.observe(plocha)
    return () => {
      meraj.disconnect()
      zrusOkno()
      zrusVrstvu()
      okno.close()
      if (pred instanceof HTMLElement && pred.matches('button, a')) pred.focus({ preventScroll: true })
    }
  })
  // Fotku odstránil človek tu alebo niekto z rodiny; niet čo ukazovať.
  $effect(() => {
    if (kde === -1) untrack(zavri)
  })

  /** Najlepšie, čo v zariadení je. */
  const najlepsia = async (f: string): Promise<Blob | undefined> => (await jadro().prilohy.obsah(f)) ?? (await jadro().prilohy.nahlad(f, poznamka.id))

  $effect(() => {
    const f = id
    let plati = true
    const adresy: string[] = []
    const ukaz = (b: Blob | undefined) => {
      if (!plati || !b) return
      adresa = URL.createObjectURL(b)
      adresy.push(adresa)
    }
    // Zmenšenina je tu hneď, väčšia sa najprv dešifruje.
    void skus(async () => {
      ukaz(await jadro().prilohy.nahlad(f, poznamka.id))
      ukaz(await jadro().prilohy.obsah(f))
    })
    return () => {
      plati = false
      adresa = undefined
      adresy.forEach((a) => URL.revokeObjectURL(a))
    }
  })

  function ina(o: number) {
    const f = poznamka.prilohy[kde + o]
    if (f === undefined) return
    pohlad = CELA
    fotka = { sirka: 0, vyska: 0 }
    id = f
  }
  const priblizTlacidlom = (k: number) => (pohlad = priblizK(p, p.mierka * k, { x: 0, y: 0 }, rozmer))

  // ── prsty, myš a koliesko ──
  const prsty = new Map<number, { x: number; y: number }>()
  let zaciatok = { x: 0, y: 0 }
  let posunute = false
  let predTym = { cas: 0, x: 0, y: 0 }
  const bod = (e: { clientX: number; clientY: number }) => {
    const r = plocha.getBoundingClientRect()
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }
  }
  function dole(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    plocha.setPointerCapture(e.pointerId)
    prsty.set(e.pointerId, bod(e))
    if (prsty.size === 1) {
      zaciatok = bod(e)
      posunute = false
    }
    drzi = true
  }
  function hybe(e: PointerEvent) {
    const stary = prsty.get(e.pointerId)
    if (!stary) return
    const novy = bod(e)
    const druhy = [...prsty].find(([k]) => k !== e.pointerId)?.[1]
    prsty.set(e.pointerId, novy)
    if (Math.hypot(novy.x - zaciatok.x, novy.y - zaciatok.y) > 8) posunute = true
    if (druhy) {
      posunute = true
      const dlzka = (a: { x: number; y: number }) => Math.max(1, Math.hypot(a.x - druhy.x, a.y - druhy.y))
      const stred = { x: (novy.x + druhy.x) / 2, y: (novy.y + druhy.y) / 2 }
      const q = priblizK(p, (p.mierka * dlzka(novy)) / dlzka(stary), stred, rozmer)
      pohlad = zarovnaj({ ...q, x: q.x + (novy.x - stary.x) / 2, y: q.y + (novy.y - stary.y) / 2 }, rozmer)
    } else if (p.mierka > 1) pohlad = zarovnaj({ ...p, x: p.x + novy.x - stary.x, y: p.y + novy.y - stary.y }, rozmer)
  }
  function hore(e: PointerEvent) {
    if (!prsty.delete(e.pointerId) || prsty.size > 0) return
    drzi = false
    if (e.type === 'pointercancel') return
    const b = bod(e)
    if (posunute) {
      // Potiahnutie do strany prejde na ďalšiu fotku, len keď je vidno celú.
      const [dx, dy] = [b.x - zaciatok.x, b.y - zaciatok.y]
      if (p.mierka === 1 && Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) ina(dx < 0 ? 1 : -1)
      return
    }
    const dvojite = e.timeStamp - predTym.cas < 350 && Math.hypot(b.x - predTym.x, b.y - predTym.y) < 30
    predTym = { cas: dvojite ? 0 : e.timeStamp, ...b }
    if (dvojite) pohlad = p.mierka > 1 ? CELA : priblizK(p, 3, b, rozmer)
  }
  /** `wheel` v Svelte je pasívny a stránka by sa približovala celá. */
  function koliesko(uzol: HTMLElement) {
    const f = (e: WheelEvent) => {
      e.preventDefault()
      pohlad = priblizK(p, p.mierka * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) / (e.ctrlKey ? 60 : 300)), bod(e), rozmer)
    }
    uzol.addEventListener('wheel', f, { passive: false })
    return { destroy: () => uzol.removeEventListener('wheel', f) }
  }
  function klaves(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const krok = 80
    const posun = (x: number, y: number) => (pohlad = zarovnaj({ ...p, x: p.x + x, y: p.y + y }, rozmer))
    if (e.key === '+' || e.key === '=') priblizTlacidlom(1.5)
    else if (e.key === '-') priblizTlacidlom(1 / 1.5)
    else if (e.key === '0') pohlad = CELA
    else if (e.key === 'ArrowLeft') p.mierka > 1 ? posun(krok, 0) : ina(-1)
    else if (e.key === 'ArrowRight') p.mierka > 1 ? posun(-krok, 0) : ina(1)
    else if (e.key === 'ArrowUp') posun(0, krok)
    else if (e.key === 'ArrowDown') posun(0, -krok)
    else return
    e.preventDefault()
  }

  // ── úkony ──
  async function uloz(hotovy?: Blob) {
    pracuje = true
    try {
      const jpeg = hotovy ?? (await najlepsia(id).then((b) => (b ? doJpeg(b, otocenie) : undefined)))
      if (!jpeg) return oznamChybu()
      const v = await platforma.ulozSubor(`fotka-${denSuboru(new Date(poznamka.upravene))}.jpg`, jpeg)
      if (v === 'hotovo') oznam(ftxt().ulozena)
      // iPhone otvorí okno na uloženie len krátko po ťuknutí; po dlhšej príprave treba ťuknúť ešte raz.
      else if (v === 'treba_tuknut') oznam(ftxt().ulozit, { trvaly: true, akcia: { text: txt().spolocne.ulozit, spusti: () => void uloz(jpeg) } })
      else if (v === 'nejde') oznamChybu()
    } catch (chyba) {
      zaznamenajChybu(chyba)
      oznamChybu()
    } finally {
      pracuje = false
    }
  }
  async function posli() {
    pracuje = true
    const f = id
    try {
      const b = await najlepsia(f)
      if (!b) return
      await pocas('fotka', async () => jadro().prilohy.zdielaj(f, await zmensi(b), poznamka.id))
      oznam(ftxt().poslana)
    } catch (chyba) {
      if (kodChyby(chyba) === 'plne') oznam(`${ftxt().plno} ${ftxt().plnoRada}`, { ms: 15_000 })
      else await skus(() => Promise.reject(chyba))
    } finally {
      pracuje = false
    }
  }
</script>

<dialog
  bind:this={okno}
  style:--pata="{vyskaPaty}px"
  aria-label={ftxt().poradie(kde + 1, poznamka.prilohy.length)}
  oncancel={(e) => {
    e.preventDefault()
    zavri()
  }}
>
  <header>
    <button class="tl-ikona" aria-label={txt().spolocne.zavriet} title={txt().spolocne.zavriet} onclick={zavri}><Ikona meno="zavriet" /></button>
    <span class="poradie cisla" aria-hidden="true">{poznamka.prilohy.length > 1 ? `${kde + 1} / ${poznamka.prilohy.length}` : ''}</span>
    <button class="tl-ikona" aria-label={ftxt().oddialit} title={ftxt().oddialit} disabled={p.mierka <= 1} onclick={() => priblizTlacidlom(1 / 1.5)}><Ikona meno="minus" /></button>
    <button class="tl-ikona" aria-label={ftxt().priblizit} title={ftxt().priblizit} disabled={p.mierka >= NAJVIAC} onclick={() => priblizTlacidlom(1.5)}><Ikona meno="plus" /></button>
    {#if mozeMenit}<button class="tl-ikona" aria-label={ftxt().otocit} title={ftxt().otocit} onclick={() => skus(() => jadro().prilohy.otoc(id, poznamka.id))}><Ikona meno="otocit" /></button>{/if}
    <button class="tl-ikona" aria-label={ftxt().ulozit} title={ftxt().ulozit} disabled={pracuje} onclick={() => uloz()}><Ikona meno="stiahnut" /></button>
    {#if mozeMenit && zmaz}<button class="tl-ikona" aria-label={ftxt().odstranit} title={ftxt().odstranit} onclick={() => zmaz(id)}><Ikona meno="kos" /></button>{/if}
  </header>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="plocha"
    role="group"
    tabindex="0"
    aria-label={ftxt().poradie(kde + 1, poznamka.prilohy.length)}
    bind:this={plocha}
    use:koliesko
    onpointerdown={dole}
    onpointermove={hybe}
    onpointerup={hore}
    onpointercancel={hore}
    onkeydown={klaves}
  >
    {#if adresa}
      <img
        src={adresa}
        alt={ftxt().poradie(kde + 1, poznamka.prilohy.length)}
        draggable="false"
        class:plynulo={!drzi}
        style:width="{otocenie % 180 ? rozmer.fotkaVyska : rozmer.fotkaSirka}px"
        style:height="{otocenie % 180 ? rozmer.fotkaSirka : rozmer.fotkaVyska}px"
        style:transform="translate(-50%, -50%) translate({p.x}px, {p.y}px) scale({p.mierka}) rotate({otocenie}deg)"
        onload={(e) => {
          const i = e.currentTarget as HTMLImageElement
          // Väčšia verzia má tie isté pomery strán; pohľad, ktorý si človek nastavil, sa nemení.
          if (fotka.sirka === 0) fotka = { sirka: i.naturalWidth, vyska: i.naturalHeight }
        }}
      />
    {/if}
  </div>

  <footer bind:offsetHeight={vyskaPaty}>
    {#if poznamka.prilohy.length > 1}<button class="tl-ikona" aria-label={ftxt().predosla} title={ftxt().predosla} disabled={kde <= 0} onclick={() => ina(-1)}><Ikona meno="dozadu" /></button>{/if}
    <div class="popis">
      {#if stav}<p class="male">{popisStavu(stav, komu, ftxt())}</p>{/if}
      {#if stav === 'lenTu' && mozeMenit && (komu !== 'ja' || jadro().sukromny)}
        <button class="tl" disabled={pracuje} onclick={posli}>{komu === 'ja' ? ftxt().poslatMne : komu === 'dospeli' ? ftxt().poslatDospelym : ftxt().poslatRodine}</button>
      {/if}
    </div>
    {#if poznamka.prilohy.length > 1}<button class="tl-ikona" aria-label={ftxt().dalsia} title={ftxt().dalsia} disabled={kde >= poznamka.prilohy.length - 1} onclick={() => ina(1)}><Ikona meno="dalej" /></button>{/if}
  </footer>
</dialog>

<style>
  dialog {
    width: 100vw;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: var(--stol);
    color: var(--text);
    overflow: hidden;
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
  }
  header,
  footer {
    display: flex;
    flex: none;
    align-items: center;
    gap: 2px;
    background: var(--papier);
  }
  header {
    flex-wrap: wrap;
    padding: calc(var(--hore) + 6px) calc(6px + var(--vpravo)) 6px calc(6px + var(--vlavo));
    border-bottom: 1px solid var(--linka);
  }
  /* Oznam inak v oknách býva hore; tu by zakryl Zavrieť. */
  dialog :global(.toasty) {
    top: auto;
    bottom: calc(var(--pata) + var(--m-3));
  }
  .poradie {
    flex: 1;
    min-width: 0;
    padding: 0 6px;
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 550;
    white-space: nowrap;
  }
  footer {
    justify-content: space-between;
    padding: 6px calc(6px + var(--vpravo)) calc(6px + var(--dole)) calc(6px + var(--vlavo));
    border-top: 1px solid var(--linka);
  }
  .popis {
    display: grid;
    flex: 1;
    gap: var(--m-2);
    justify-items: center;
    min-width: 0;
    padding: 6px;
    color: var(--text-2);
    text-align: center;
  }
  .plocha {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    /* Približuje sa fotka, nie celá stránka. */
    touch-action: none;
    cursor: grab;
    user-select: none;
  }
  .plocha:focus-visible {
    outline-offset: -3px;
  }
  .plocha:active {
    cursor: grabbing;
  }
  img {
    position: absolute;
    top: 50%;
    left: 50%;
    max-width: none;
    background: #fff;
    will-change: transform;
  }
  img.plynulo {
    transition: transform var(--rychlo) var(--krivka);
  }
</style>
