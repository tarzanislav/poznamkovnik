<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Poznámky: vľavo zoznam, vpravo otvorená poznámka; na telefóne vždy len jedno z toho. -->
<script lang="ts">
  import type { Poznamka, Stitok, VysledokHladania } from '@poznamkovnik/jadro'
  import { tick } from 'svelte'
  import NovyPrehlad from '../../kostra/NovyPrehlad.svelte'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jadro, otvorenyZosit, skus } from '../../lib/app.svelte'
  import { chod, spat, vymen } from '../../lib/cesta.svelte'
  import { pismenoSkratky } from '../../lib/klavesy'
  import { pamatajMiesto } from '../../lib/miesto'
  import { postupne } from '../../lib/postupne.svelte'
  import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
  import { start } from '../../lib/start.svelte'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt } from '../../lib/vzhlad.svelte'
  import { strateny, zameraj } from '../../lib/zameraj'
  import Ikona from '../../prvky/Ikona.svelte'
  import Menu, { type PolozkaMenu } from '../../prvky/Menu.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Detail from './Detail.svelte'
  import Kos from './Kos.svelte'
  import { vyber, zlucZosity } from './logika'
  import OknoZosita from './OknoZosita.svelte'
  import PripomienkaKodu from './PripomienkaKodu.svelte'
  import Riadok from './Riadok.svelte'
  import Zosity from './Zosity.svelte'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'
  import Nastroj from '../../prvky/Nastroj.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  const priestory = sleduj(() => jadro().priestory)
  const poznamky = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.poznamky.hlavicky))
  const surove = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.poznamky.zosity.vsetky))
  const stitky = sledujVsetky(() => (priestory.hodnota ?? []).map((p) => p.poznamky.stitky.vsetky))
  const rodina = sleduj(() => jadro().rodina.priestor)

  // Vybraný zošit a štítok nie sú v adrese, po aktualizácii by sa stratili.
  const miesto = pamatajMiesto('poznamky', (): { zosit?: string; stitok?: string; riadkov?: number } => ({ zosit, stitok, riadkov: riadky.kolko }))
  $effect(() => miesto.zabudni)
  let zosit = $state<string | undefined>(miesto.predtym?.zosit)
  let stitok = $state<string | undefined>(miesto.predtym?.stitok)
  let dotaz = $state('')
  let najdene = $state.raw<readonly VysledokHladania[]>()
  /** Texty sa ešte čítajú zo zariadenia (prvé hľadanie po otvorení); výsledky zatiaľ nie sú úplné. */
  let cita = $state.raw<{ readonly hotove: number; readonly spolu: number }>()
  let okno = $state<'novy' | 'uprav'>()

  const idRodiny = $derived(rodina.hodnota?.info.hodnota().id)
  const zosity = $derived(zlucZosity(surove.hodnota))
  const mapaStitkov = $derived(new Map<string, Stitok>(stitky.hodnota.map((s) => [s.id, s])))
  const pouzite = $derived(stitky.hodnota.filter((s) => poznamky.hodnota.some((p) => p.stitky.includes(s.id))))
  const pocty = $derived.by(() => {
    const v = new Map<string, number>()
    for (const p of poznamky.hodnota) if (p.zosit && !p.archivovana) v.set(p.zosit, (v.get(p.zosit) ?? 0) + 1)
    return v
  })
  const vyfiltrovane = $derived(vyber(poznamky.hodnota, { zosit, stitok }))
  /** Zoznam nesmie závisieť od samotného textu v poli, inak by sa s každým písmenom prekreslili všetky riadky. */
  const hlada = $derived(dotaz.trim() !== '')
  const zoznam = $derived.by((): readonly { p: Poznamka; v?: VysledokHladania }[] => {
    if (!hlada || !najdene) return vyfiltrovane.map((p) => ({ p }))
    const podlaId = new Map(vyfiltrovane.map((p) => [p.id, p]))
    return najdene.flatMap((v) => {
      const p = podlaId.get(v.id)
      return p ? [{ p, v }] : []
    })
  })

  const riadky = postupne(16, miesto.predtym?.riadkov)
  // Iný zošit, štítok alebo hľadanie je iný zoznam, ten sa číta od začiatku.
  let filter = `${miesto.predtym?.zosit}|${miesto.predtym?.stitok}|false`
  $effect.pre(() => {
    const novy = `${zosit}|${stitok}|${hlada}`
    if (novy !== filter) riadky.odZaciatku()
    filter = novy
  })

  // Poznámka z rýchleho zápisu má byť hneď vidno tam, kde človek práve je.
  $effect(() => {
    otvorenyZosit.id = zosit
    return () => (otvorenyZosit.id = undefined)
  })

  const vKosi = $derived(casti[0] === 'kos')
  const otvorena = $derived(vKosi ? undefined : casti[0])
  /** Riadky z času potrebujú len dnešný deň; keby sa menil s každou zmenou, prepočítali by sa vždy všetky. */
  const teraz = $derived((void poznamky.hodnota, new Date().setHours(0, 0, 0, 0)))

  // Hľadá jadro (aj v texte poznámok); krátky odklad, aby sa pri písaní nehľadalo po každom písmene.
  $effect(() => {
    const co = dotaz.trim()
    void poznamky.hodnota
    cita = undefined
    if (!co) {
      najdene = undefined
      return
    }
    const zrus = new AbortController()
    const { signal } = zrus
    const casovac = setTimeout(async () => {
      let prve = true
      const priebezne = ({ vysledky, hotove, spolu }: { vysledky: readonly VysledokHladania[]; hotove: number; spolu: number }) => {
        najdene = vysledky
        // Čo je hotové hneď, nemá prebliknúť; priebeh sa ukáže, až keď čítanie naozaj trvá.
        if (!prve || vysledky.length === 0) cita = { hotove, spolu }
        prve = false
      }
      const v = await skus(() =>
        jadro()
          .hladanie.hladaj(co, { druhy: ['poznamka'], najviac: 200 }, { signal, priebezne })
          .catch((chyba: unknown) => {
            if (!signal.aborted) throw chyba
          }),
      )
      if (signal.aborted) return
      cita = undefined
      if (v) najdene = v
    }, 130)
    return () => {
      zrus.abort()
      clearTimeout(casovac)
    }
  })

  let detail: HTMLElement
  /** Na počítači ostáva zoznam vedľa poznámky. Kto ju otvoril klávesom, má byť hneď v nej, nie za všetkými riadkami. */
  function otvor(id: string, klavesou: boolean) {
    chod('poznamky', id)
    if (klavesou) void tick().then(() => zameraj(detail.querySelector<HTMLElement>('[data-zaciatok]') ?? detail))
  }
  const naRiadok = (id: string) => document.querySelector<HTMLElement>(`[data-poznamka="${CSS.escape(id)}"]`)
  // Po návrate zo zavretej poznámky pokračuje fokus na jej riadku.
  $effect(() => {
    const id = otvorena
    return () => {
      if (id) void tick().then(() => strateny() && naRiadok(id)?.checkVisibility() && naRiadok(id)?.focus({ preventScroll: true }))
    }
  })

  async function nova() {
    const j = jadro()
    const kam = j.sukromny ?? j.rodina.priestor.hodnota()
    const p = await skus(() => kam!.poznamky.vytvor({ zosit, stitky: stitok ? [stitok] : undefined }))
    if (p) chod('poznamky', p.id, 'nova')
  }

  async function zmaz(p: Poznamka) {
    const v = await skus(() => jadro().priestor(p.priestor)!.poznamky.zmaz(p.id))
    if (!v) return
    vymen('poznamky')
    oznamSoSpat(txt().poznamky.presunutaDoKosa, v, 'zmazane', p.id)
  }

  const vybranyZosit = $derived(zosity.find((z) => z.id === zosit))
  const menu = $derived<readonly PolozkaMenu[]>([
    ...(vybranyZosit ? [{ text: txt().poznamky.upravitZosit, ikona: 'zosit' as const, akcia: () => (okno = 'uprav') }] : []),
    { text: txt().poznamky.kos, ikona: 'kos', akcia: () => chod('poznamky', 'kos') },
  ])
</script>

<svelte:window
  onkeydown={(e) => {
    if ((e.ctrlKey || e.metaKey) && pismenoSkratky(e) === 'k') {
      e.preventDefault()
      document.querySelector<HTMLInputElement>('#hladat-poznamky')?.focus()
    }
  }}
/>

<div class="poznamky" class:detail={otvorena || vKosi}>
  <section class="zoznam" aria-label={txt().moduly.poznamky}>
    <div class="posun">
      <header>
        <ZnakCasti cast="poznamky" hlava /><h1>{txt().moduly.poznamky}</h1>
        <span class="len-telefon"><StavOdosielania /></span>
        <Menu popis={txt().spolocne.viac} polozky={menu} />
      </header>

      <div class="hladanie" role="search">
        <Nastroj meno="hladat" ikona="hladaj" velkost={26} />
        <input
          id="hladat-poznamky"
          type="search"
          bind:value={dotaz}
          placeholder={txt().poznamky.hladat}
          aria-label={txt().poznamky.hladat}
          autocomplete="off"
          enterkeyhint="search"
        />
        {#if dotaz}<button class="tl-ikona" aria-label={txt().poznamky.zmazatHladanie} onclick={() => (dotaz = '')}><Ikona meno="zavriet" velkost={20} /></button>{/if}
      </div>

      {#if !dotaz}
        <Zosity {zosity} {pocty} vybrany={zosit} vyber={(id) => (zosit = id)} novy={() => (okno = 'novy')} />
        {#if pouzite.length > 0}
          <div class="stitky" role="group" aria-label={txt().poznamky.stitky}>
            {#each pouzite as s (s.id)}
              <button aria-pressed={stitok === s.id} onclick={() => (stitok = stitok === s.id ? undefined : s.id)}>
                <Ikona meno={stitok === s.id ? 'fajka' : 'stitok'} velkost={17} />{s.nazov}
              </button>
            {/each}
          </div>
        {/if}
      {/if}

      {#if !dotaz && start.nove}<NovyPrehlad />{:else if !dotaz && poznamky.hodnota.length > 0}<PripomienkaKodu />{/if}

      {#if cita}
        <div class="cita">
          <p role="status">{txt().poznamky.hladaVTextoch}</p>
          <progress max={cita.spolu} value={cita.hotove} aria-label={txt().poznamky.hladaVTextoch}></progress>
        </div>
      {/if}

      {#if zoznam.length > 0}
        <div class="harok">
          <ul>
            {#each zoznam.slice(0, riadky.kolko) as { p, v } (p.id)}
              <li>
                <Riadok
                  poznamka={p}
                  {teraz}
                  stitky={mapaStitkov}
                  rodinna={p.priestor === idRodiny}
                  otvorena={p.id === otvorena}
                  dotaz={v ? dotaz.trim() : undefined}
                  najdene={v}
                  otvor={(klavesou) => otvor(p.id, klavesou)}
                />
              </li>
            {/each}
          </ul>
          {#if zoznam.length > riadky.kolko}<div class="este" use:riadky.koniec></div>{/if}
        </div>
      {:else if poznamky.nacitane && (!dotaz.trim() || (najdene && !cita))}
        {#if dotaz.trim()}
          <Prazdne obraz="nic-sa-nenaslo" nadpis={txt().poznamky.nicNajdene(dotaz.trim())} text={txt().poznamky.nicNajdeneText} />
        {:else}
          <Prazdne obraz="poznamky" nadpis={zosit ? txt().poznamky.prazdnyZosit : txt().poznamky.prazdneNadpis} text={txt().poznamky.prazdneText} />
        {/if}
      {/if}
    </div>
  </section>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <section
    class="obsah"
    bind:this={detail}
    onkeydown={(e) => {
      // Esc vráti z poznámky do zoznamu vedľa nej; okno a ponuka si Esc nechajú pre seba.
      const riadok = e.key === 'Escape' && !e.defaultPrevented && otvorena ? naRiadok(otvorena) : undefined
      if (riadok?.checkVisibility()) riadok.focus()
    }}
  >
    {#if vKosi}
      <Kos {priestory} dozadu={() => spat('poznamky')} />
    {:else if otvorena}
      {#key otvorena}
        <Detail id={otvorena} nova={casti[1] === 'nova'} zosity={zosity} stitky={stitky.hodnota} dozadu={() => spat('poznamky')} {zmaz} />
      {/key}
    {:else}
      <div class="nevybrate">
        <Prazdne obraz="vyber" nadpis={txt().poznamky.vyber}><button class="tl" onclick={nova}><Ikona meno="plus" velkost={20} />{txt().poznamky.nova}</button></Prazdne>
      </div>
    {/if}
  </section>
</div>

{#if okno}
  <OknoZosita
    zosit={okno === 'uprav' ? vybranyZosit : undefined}
    vsetky={zosity}
    zavri={() => (okno = undefined)}
    hotovo={(id) => (zosit = id)}
  />
{/if}

<style>
  .poznamky {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .zoznam,
  .obsah {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .posun {
    --kraj: 16px;
    flex: 1;
    min-height: 0;
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(104px, var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin-right: -10px;
    padding-bottom: 8px;
  }
  h1 {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 100%;
  }
  .hladanie {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    margin-bottom: 14px;
    padding-left: 14px;
    border-radius: var(--r-ovladac);
    background: var(--pole);
    color: var(--text-3);
    box-shadow: var(--hrana), var(--tien-1);
  }
  .hladanie:focus-within {
    outline: 2px solid var(--pero);
  }
  .hladanie input {
    flex: 1;
    min-width: 0;
    height: 48px;
    padding: 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--text);
  }
  .hladanie input::placeholder {
    color: var(--text-3);
    opacity: 1;
  }
  .hladanie input::-webkit-search-cancel-button {
    display: none;
  }
  .cita {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    margin-bottom: 14px;
    padding: 10px 14px 13px;
    border-radius: var(--r-ovladac);
    background: var(--papier);
    color: var(--text-2);
    font-size: var(--p-2);
    box-shadow: var(--hrana), var(--tien-1);
  }
  progress {
    width: 100%;
    height: 6px;
    border: 0;
    border-radius: 3px;
    overflow: hidden;
    appearance: none;
    background: var(--linka);
  }
  progress::-webkit-progress-bar {
    background: var(--linka);
  }
  progress::-webkit-progress-value {
    border-radius: 3px;
    background: var(--pero);
  }
  progress::-moz-progress-bar {
    background: var(--pero);
  }
  .stitky {
    display: flex;
    gap: 8px;
    margin: 0 calc(-1 * var(--kraj)) 4px;
    padding: 2px var(--kraj) 12px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .stitky button {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 6px;
    min-height: var(--dotyk);
    padding: 0 14px 0 11px;
    border: 0;
    border-radius: 999px;
    background: var(--pole);
    color: var(--text-2);
    font-size: var(--p-2);
    font-weight: 550;
    box-shadow: var(--hrana), var(--tien-2);
  }
  .stitky button[aria-pressed='true'] {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .harok {
    /* širší stĺpec, aby sa zmestil dátum */
    --okraj: calc(58px + var(--vnutro));
    overflow: hidden;
  }

  @media (max-width: 899px) {
    .obsah,
    .detail .zoznam {
      display: none;
    }
    .detail .obsah {
      display: flex;
    }
  }
  @media (min-width: 900px) {
    .len-telefon {
      display: none;
    }
    .zoznam {
      flex: 0 0 clamp(330px, 32vw, 420px);
    }
    .posun {
      padding: 18px var(--kraj) max(var(--m-5), var(--pod-oznamom, 0px));
      scrollbar-width: thin;
    }
    .obsah {
      padding: 18px 20px 18px 4px;
    }
    .nevybrate {
      display: grid;
      flex: 1;
      place-items: center;
      background: var(--papier);
      border-radius: var(--r-harok);
      box-shadow: var(--hrana), var(--tien-1);
    }
  }
</style>
