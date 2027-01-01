<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vlastná nálepka: malý papier a pastelky. Uložia sa ťahy, nie obrázok, preto je ostrá v každej veľkosti. -->
<script lang="ts">
  import { oznam } from '../../../lib/toasty.svelte'
  import Okno from '../../../prvky/Okno.svelte'
  import IkonaHry from '../IkonaHry.svelte'
  import { htxt } from '../texty.svelte'
  import { DUHA, type Sada } from '../tvorive/farby'
  import Paleta from '../tvorive/Paleta.svelte'
  import { zahraj } from '../zvuky.svelte'
  import { kresliVlastnu, OKRAJ_NALEPKY } from './kresli'
  import { HRUBKY, NAJVIAC_BODOV, type TahNalepky, type VlastnaNalepka, vyrez } from './logika'
  import { odtlac, poloz } from './stetec'

  let { zavri, hotova }: { zavri: () => void; hotova: (n: VlastnaNalepka) => void } = $props()

  const t = $derived(htxt().pohladnice)
  const tt = $derived(htxt().tvorive)
  let sada = $state<Sada>('ziarive')
  let farba = $state(1)
  let hrubka = $state(1)
  let plocha = $state(false)
  let guma = $state(false)
  let tahy = $state.raw<readonly TahNalepky[]>([])
  let teraz = $state.raw<TahNalepky>()
  const bodov = $derived(tahy.reduce((n, x) => n + x.b.length / 2, 0))
  const prazdna = $derived(!tahy.some((x) => x.f > 0))

  let platno = $state<HTMLCanvasElement>()
  let strana = $state(0)
  $effect(() => {
    const p = platno
    if (!p) return
    const o = new ResizeObserver(() => (strana = Math.round(p.clientWidth * Math.min(3, devicePixelRatio || 1))))
    o.observe(p)
    return () => o.disconnect()
  })
  let ramec = 0
  $effect(() => {
    const [p, v, n] = [platno, strana, { id: '', o: [0, 0, 1] as const, t: teraz ? [...tahy, teraz] : tahy }]
    if (!p || v === 0) return
    cancelAnimationFrame(ramec)
    ramec = requestAnimationFrame(() => {
      p.width = p.height = v
      // Rovno ako nálepka: biely okraj rastie pri kreslení.
      const k = v / 116
      poloz(p.getContext('2d')!, odtlac((s) => kresliVlastnu(s, n), k, 50, 50, OKRAJ_NALEPKY, 2.6, true), v / 2, v / 2, k, 0)
    })
  })

  let prst: number | undefined
  const miesto = (e: PointerEvent): readonly [number, number] => {
    const b = platno!.getBoundingClientRect()
    const os = (q: number) => Math.round(Math.max(-960, Math.min(960, (q - 0.5) * 2 * 1160)))
    return [os((e.clientX - b.left) / b.width), os((e.clientY - b.top) / b.height)]
  }
  function zacni(e: PointerEvent) {
    if (prst !== undefined || e.button !== 0) return
    if (bodov >= NAJVIAC_BODOV - 4) return void oznam(tt.plna.split('.')[0]!)
    platno!.setPointerCapture(e.pointerId)
    prst = e.pointerId
    teraz = { f: guma ? 0 : farba, h: hrubka, p: plocha && !guma, b: [...miesto(e)] }
  }
  function tahaj(e: PointerEvent) {
    if (e.pointerId !== prst || !teraz) return
    let b = [...teraz.b]
    for (const q of e.getCoalescedEvents?.() ?? [e]) {
      const [x, y] = miesto(q)
      // Bod len každých 26 jednotiek, krivka cez ne je hladká.
      if (Math.hypot(x - b.at(-2)!, y - b.at(-1)!) >= 26 && bodov + b.length / 2 < NAJVIAC_BODOV) b = [...b, x, y]
    }
    teraz = { ...teraz, b }
  }
  function pust(e: PointerEvent) {
    if (e.pointerId !== prst) return
    prst = undefined
    if (teraz && e.type === 'pointerup') tahy = [...tahy, teraz]
    teraz = undefined
  }
  /** Dúha na nálepke je obyčajný rad farieb, preto sa jej číslo pri každom ťahu posunie. */
  const zmena = (z: { readonly sada?: Sada; readonly farba?: number }) => {
    if (z.sada) sada = z.sada
    if (z.farba) ((farba = z.farba === DUHA ? DUHA + Math.floor(Math.random() * 24) : z.farba), (guma = false))
  }
</script>

<Okno nadpis={t.nakreslit} {zavri}>
  <div class="kreslenie">
    <div class="list">
      <canvas bind:this={platno} aria-label={t.kresliPlatno} onpointerdown={zacni} onpointermove={tahaj} onpointerup={pust} onpointercancel={pust}></canvas>
      {#if tahy.length === 0 && !teraz}<p>{t.kresliZacni}</p>{/if}
    </div>
    <Paleta {sada} farba={guma ? 0 : farba > DUHA ? DUHA : farba} noc={false} {zmena}>
      {#snippet nastavenia()}
        {#each HRUBKY as _, i (i)}<button type="button" class="volba" aria-label={tt.ciary[`c${i}` as keyof typeof tt.ciary]} aria-pressed={hrubka === i} onclick={() => ((hrubka = i), zahraj('vyber'))}><span class="ciara" style:--v="{[5, 9, 15, 23][i]}px"></span></button>{/each}
        <button type="button" class="volba" aria-label={t.vyplnit} title={t.vyplnit} aria-pressed={plocha} onclick={() => ((plocha = !plocha), (guma = false), zahraj('vyber'))}><IkonaHry meno="vypln" /></button>
        <button type="button" class="volba" aria-label={t.guma} title={t.guma} aria-pressed={guma} onclick={() => ((guma = !guma), zahraj('vyber'))}><IkonaHry meno="guma" /></button>
        <button type="button" class="volba" aria-label={htxt().stol.vratit} title={htxt().stol.vratit} disabled={tahy.length === 0} onclick={() => ((tahy = tahy.slice(0, -1)), zahraj('spat'))}><IkonaHry meno="spat" /></button>
      {/snippet}
    </Paleta>
    <button type="button" class="tl hlavne siroke" disabled={prazdna} onclick={() => hotova({ id: crypto.randomUUID().slice(0, 13), t: tahy, o: vyrez(tahy) })}>{t.hotovaNalepka}</button>
  </div>
</Okno>

<style>
  .kreslenie {
    display: grid;
    gap: 10px;
    justify-items: center;
  }
  .kreslenie > :global(.paleta) {
    width: 100%;
  }
  .list {
    position: relative;
    width: min(100%, 44dvh);
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 18px;
    background:
      radial-gradient(circle, #d9cfe6 1.2px, transparent 1.6px) 0 0 / 18px 18px,
      #efe9f5;
    box-shadow: inset 0 0 0 1px oklch(20% 0.03 300 / 0.14);
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: crosshair;
  }
  .list p {
    position: absolute;
    inset: auto 0 10px;
    width: fit-content;
    max-width: 92%;
    margin: 0 auto;
    padding: 6px 14px;
    border-radius: 18px;
    background: var(--papier);
    box-shadow: var(--tien-1);
    color: var(--text);
    font-size: 0.875rem;
    text-align: center;
    pointer-events: none;
  }
  .ciara {
    width: var(--v);
    height: var(--v);
    border-radius: 50%;
    background: currentColor;
  }
  button:disabled {
    opacity: 0.45;
  }
</style>
