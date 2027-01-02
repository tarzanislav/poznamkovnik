<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Nákupný zoznam. Bežné zobrazenie a „v obchode“: väčšie riadky, bez lišty, obrazovka nezhasína. -->
<script lang="ts" module>
  /** Naposledy otvorený zoznam: kto si odskočí k poznámkam, vráti sa k nemu a nepripisuje na iný. */
  let posledny: { readonly zoznam: string; readonly kedy: number } | undefined
  const POSLEDNY_PLATI = 2 * 3_600_000
</script>

<script lang="ts">
  import type { Id, NovaPolozka, Obchod, Polozka, Triedenie, Zoznam } from '@poznamkovnik/jadro'
  import { tick, untrack } from 'svelte'
  import { SvelteMap, SvelteSet } from 'svelte/reactivity'
  import StavOdosielania from '../../kostra/StavOdosielania.svelte'
  import { jadro, jeSpolocne, skus } from '../../lib/app.svelte'
  import { chod, spat, vymen } from '../../lib/cesta.svelte'
  import { sledujListu } from '../../lib/lista.svelte'
  import { postupne } from '../../lib/postupne.svelte'
  import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
  import { poznacNakup } from '../../lib/stopa-nakupu'
  import { oznam, oznamChybu, oznamSoSpat, oznamy, zavriToast } from '../../lib/toasty.svelte'
  import { skonciNakup, zapisNakup } from '../../lib/rozbehnuty-nakup'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import { kedTuBude } from '../../lib/pokoj'
  import { strateny } from '../../lib/zameraj'
  import { platforma } from '../../platforma'
  import Ikona from '../../prvky/Ikona.svelte'
  import Kresba from '../../prvky/Kresba.svelte'
  import Lenivo from '../../prvky/Lenivo.svelte'
  import Menu, { type PolozkaMenu } from '../../prvky/Menu.svelte'
  import Prazdne from '../../prvky/Prazdne.svelte'
  import Predzvesti from '../../kostra/Predzvesti.svelte'
  import { preZoznam } from '../../lib/predzvest'
  import Cerstvost from './Cerstvost.svelte'
  import { poradieOddeleni, zorad, zoznamAkoText } from './logika'
  import OknoPoradia from './OknoPoradia.svelte'
  import OknoVeci from './OknoVeci.svelte'
  import OknoZoznamu from './OknoZoznamu.svelte'
  import Pridavanie from './Pridavanie.svelte'
  import { naucSaKupene, predvolenyZoznam, pridajNaZoznam } from './pridanie'
  import type { Oddelenie } from './slovnik'
  import Vec from './Vec.svelte'
  import { nazovZoznamu, spojDvojnikov, zastupuje, zoradZoznamy } from './veci'
  import ZnakCasti from '../../prvky/ZnakCasti.svelte'

  let { casti }: { casti: readonly string[] } = $props()

  const priestory = sleduj(() => jadro().priestory)
  const rodina = sleduj(() => jadro().rodina.priestor)
  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const predzvesti = sleduj(() => jadro().synchronizacia.predzvesti)
  const hlavicky = sledujVsetky<Zoznam>(() => (priestory.hodnota ?? []).map((p) => p.zoznamy.hlavicky.vsetky))
  const obchody = sledujVsetky<Obchod>(() => (priestory.hodnota ?? []).map((p) => p.zoznamy.obchody.vsetky))
  const nastavenia = sleduj(() => jadro().nastavenia.ucet)
  const nakup = sleduj(() => jadro().nakup.nove)

  const zoznamy = $derived(zoradZoznamy(hlavicky.hodnota, priestory.hodnota ?? [], rodina.hodnota))
  const vybrany = $derived.by(() => {
    void nastavenia.hodnota
    // Kým nie sú načítané zoznamy zo všetkých priestorov, nevyberá sa. Inak by na chvíľu naskočil môj
    // namiesto rodinného a rýchlo napísaná vec by skončila na nesprávnom.
    if (!hlavicky.nacitane) return zoznamy.find((z) => z.id === casti[0])
    const nedavny = posledny && Date.now() - posledny.kedy < POSLEDNY_PLATI ? posledny.zoznam : undefined
    return zoznamy.find((z) => z.id === casti[0]) ?? zoznamy.find((z) => z.id === nedavny) ?? zoznamy.find((z) => z.id === predvolenyZoznam()?.zoznam) ?? zoznamy[0]
  })
  const idZoznamu = $derived(vybrany?.id)
  const priestor = $derived((priestory.hodnota ?? []).find((p) => p.info.hodnota().id === vybrany?.priestor))
  const polozky = sleduj<readonly Polozka[]>(() => (idZoznamu ? priestor?.zoznamy.polozky(idZoznamu) : undefined))
  const pamat = sleduj(() => priestor?.zoznamy.pamat)
  const obchod = $derived(obchody.hodnota.find((o) => o.id === vybrany?.obchod))
  const spolocny = $derived(priestor !== undefined && priestor === rodina.hodnota)
  const vObchode = $derived(casti[1] === 'obchod')

  const nazov = (z: Zoznam) => nazovZoznamu(z, rodina.hodnota, txt())

  /** Práve odškrtnutá vec chvíľu ostane na mieste, aby bolo vidno fajku a dal sa opraviť preklik. */
  const drzane = new SvelteMap<string, ReturnType<typeof setTimeout>>()
  const spojene = $derived(spojDvojnikov((polozky.hodnota ?? []).map((p) => (drzane.has(p.id) ? { ...p, odskrtnute: false } : p))))
  const rozdelene = $derived.by(() => {
    return zorad(spojene.polozky, vybrany?.triedenie ?? 'kategoria', poradieOddeleni(obchod?.poradie_kategorii), pamat.hodnota, vzhlad.teraz.jazyk)
  })
  /** Naraz sa vykreslí len začiatok dlhého zoznamu; poradie: oddelenia, potom kúpené. */
  const riadky = postupne(24)
  const vidno = $derived.by(() => {
    let ostava = riadky.kolko
    const vezmi = <T,>(v: readonly T[]) => {
      const cast = v.slice(0, Math.max(0, ostava))
      ostava -= v.length
      return cast
    }
    const kupit = rozdelene.kupit.map((s) => ({ ...s, polozky: vezmi(s.polozky) })).filter((s) => s.polozky.length > 0)
    return { kupit, kupitCele: ostava >= 0, kupene: vezmi(rozdelene.kupene), kupeneCele: ostava >= 0 }
  })
  const skutocne = $derived(spojDvojnikov(polozky.hodnota ?? []).polozky)
  const skutocna = $derived(new Map([...(polozky.hodnota ?? []), ...skutocne].map((p) => [p.id, p])))
  const ostava = $derived(skutocne.filter((p) => !p.odskrtnute).length)
  /** Len čo je odškrtnuté mnou: v dvoch častiach obchodu by som inak „vrátil“ vec, ktorú práve vzal niekto iný. */
  const naposledy = $derived.by(() => {
    const ja = priestor && jadro().ja(priestor.info.hodnota().id)
    const kupene = (polozky.hodnota ?? []).filter((p) => p.odskrtnute && p.odskrtol === ja)
    return kupene.reduce<Polozka | undefined>((n, p) => ((p.odskrtnute_kedy ?? 0) > (n?.odskrtnute_kedy ?? 0) ? p : n), undefined)
  })

  let okno = $state<{ druh: 'vec'; id: string } | { druh: 'poradie' | 'novy' | 'premenuj' | 'pripomenut' }>()
  const lista = sledujListu()
  /** Lístok na ploche má len aplikácia vo Windows. */
  let listky = $state.raw<typeof import('../windows/listky.svelte')>()
  if (__WINDOWS__) void import('../windows/nacitaj').then((m) => m.nacitajListky()).then((m) => (listky = m), () => {})
  const upravovana = $derived(okno?.druh === 'vec' ? skutocna.get(okno.id) : undefined)

  /** Vec prejde medzi kúpené a fokus, ktorý bol na nej, pokračuje na ďalšej, aby sa dalo odškrtávať ďalej. */
  function presun(id: string) {
    const riadky = [...document.querySelectorAll<HTMLElement>('.vec [role=checkbox]')]
    const i = riadky.indexOf(document.activeElement as HTMLElement)
    drzane.delete(id)
    if (i !== -1) void tick().then(() => strateny() && (riadky[i + 1]?.isConnected ? riadky[i + 1] : riadky[i - 1])?.focus({ preventScroll: true }))
  }

  function prepni(p: Polozka) {
    const nove = !p.odskrtnute
    const ids = zastupuje(spojene.dvojnici, p.id)
    for (const id of ids) {
      videne?.add(id)
      clearTimeout(drzane.get(id))
      if (nove) drzane.set(id, setTimeout(() => presun(id), 650))
      else drzane.delete(id)
    }
    if (nove && vObchode) navigator.vibrate?.(12)
    const { zoznamy } = priestor!
    const zoznam = vybrany!.id
    void skus(() => Promise.all(ids.map((id) => zoznamy.odskrtni(zoznam, id, nove))))
  }

  async function pridaj(nove: readonly NovaPolozka[]) {
    const v = await skus(() => pridajNaZoznam(priestor!, vybrany!.id, nove))
    if (!v) return
    if (v.uzBoli[0] && v.pridane === 0) oznam(txt().nakupy.uzJe(v.uzBoli[0]))
    else if (v.pridane > 1) oznamSoSpat(txt().nakupy.pridane(v.pridane), v, 'pridane')
  }

  async function vymazKupene() {
    const { kupene } = rozdelene
    const n = kupene.length
    void poznacNakup(vybrany!.id, kupene, priestor!.nastenky.ja).catch(() => {})
    const v = await skus(() => priestor!.zoznamy.zmazOdskrtnute(vybrany!.id))
    if (v) oznamSoSpat(txt().nakupy.vyprazdnene(n), v)
  }

  async function zmazZoznam() {
    const { id } = vybrany!
    const v = await skus(() => priestor!.zoznamy.hlavicky.zmaz(id))
    if (!v) return
    vymen('nakupy')
    oznamSoSpat(txt().nakupy.zoznamZmazany, v, 'zmazane', id)
  }

  async function posli() {
    const text = `${nazov(vybrany!)}\n${zoznamAkoText(spojene.polozky, txt())}`
    const v = await platforma.zdielaj({ nazov: nazov(vybrany!), text })
    if (v !== 'nejde') return
    if ((await platforma.skopiruj(text)) === 'hotovo') oznam(txt().spolocne.skopirovane)
    else oznamChybu()
  }

  /** Zoznam sa ukáže hneď tak, ako je v zariadení; novinky sa dotiahnu popri tom a stav hore povie, či už sú. */
  function doObchodu() {
    void jadro().synchronizacia.dotiahni(vybrany!.priestor).catch(() => {})
    chod('nakupy', vybrany!.id, 'obchod')
  }

  $effect(() => {
    if (casti[0] && casti[0] === vybrany?.id) posledny = { zoznam: casti[0], kedy: Date.now() }
    // Zoznam z rozbehnutého nákupu medzitým niekto zmazal.
    else if (vObchode && hlavicky.nacitane && vybrany) vymen('nakupy')
  })
  $effect(() => {
    if (!vObchode || !idZoznamu) return
    const zoznam = idZoznamu
    const zapis = () => zapisNakup(zoznam)
    zapis()
    document.addEventListener('visibilitychange', zapis)
    return () => {
      document.removeEventListener('visibilitychange', zapis)
      skonciNakup()
    }
  })

  // Kým sa so zoznamom chodí po obchode a nikto iný sa naň nepozerá, odškrtnutia idú v spoločných dávkach.
  $effect(() => {
    if (!vObchode || !priestor || !idZoznamu) return
    return priestor.zoznamy.vObchode(idZoznamu)
  })

  /** Čo od posledného pohľadu pridali ostatní; označené ostane, kým sa človek na zoznam pozerá. */
  const novinky = new SvelteSet<string>()
  let viditelne = $state(document.visibilityState === 'visible')
  $effect(() => {
    const zmena = () => {
      if (!viditelne) novinky.clear()
      viditelne = document.visibilityState === 'visible'
    }
    document.addEventListener('visibilitychange', zmena)
    return () => document.removeEventListener('visibilitychange', zmena)
  })
  $effect(() => {
    if (!viditelne || !spolocny || !idZoznamu || !polozky.nacitane) return
    const zoznam = idZoznamu
    const pribudli = (nakup.hodnota ?? []).find((n) => n.zoznam === zoznam)?.polozky ?? []
    untrack(() => {
      for (const p of pribudli) novinky.add(p.id)
    })
    // Zoznam, ktorý svieti na počítači a nikto pri ňom nie je, ešte nikto nevidel.
    return kedTuBude(() => {
      void jadro().nakup.videne(zoznam).catch(() => {})
      void platforma.webPush?.zhasni('nakup').catch(() => {})
    })
  })

  // Kto chodí po obchode, má sa dozvedieť, že mu doma niekto ešte niečo pripísal; oddelenie už môže mať za sebou.
  let videne: Set<string> | undefined
  $effect(() => {
    if (!vObchode || !polozky.nacitane) return void (videne = undefined)
    const cakaju = (polozky.hodnota ?? []).filter((p) => !p.odskrtnute)
    const nove = videne ? cakaju.filter((p) => !videne!.has(p.id)) : []
    videne = new Set([...(videne ?? []), ...cakaju.map((p) => p.id)])
    if (nove.length === 0) return
    untrack(() => oznam(nove.length === 1 ? txt().nakupy.pribudlo(nove[0]!.nazov) : txt().nakupy.pribudloViac(nove.length), { ms: 10_000 }))
    navigator.vibrate?.([30, 60, 30])
  })

  // Krátky odklad: odškrtáva sa po viac vecí za sebou.
  $effect(() => {
    const [zoznam, veci] = [idZoznamu, polozky.hodnota]
    if (!zoznam || !veci?.length) return
    const casovac = setTimeout(() => void naucSaKupene(zoznam, veci).catch(() => {}), 1500)
    return () => clearTimeout(casovac)
  })

  /** Android vie zoznam dať na plochu telefónu; ponúkne sa len pri tom, ktorý tam naozaj bude (lib/nakup-na-ploche.ts). */
  let naPlochu = $state(false)
  $effect(() => {
    if (viditelne) void platforma.plocha?.stav().then((s) => (naPlochu = s.daSa && !s.pridany), () => {})
  })
  const patriNaPlochu = $derived((void nastavenia.hodnota, vybrany?.okruh === 'vsetci' && vybrany.id === predvolenyZoznam()?.zoznam))

  const nastavTriedenie = (triedenie: Triedenie) => void skus(() => priestor!.zoznamy.hlavicky.uprav(vybrany!.id, { triedenie }))

  const menu = $derived.by((): readonly PolozkaMenu[] => {
    if (!vybrany || !priestor) return []
    const t = txt().nakupy
    const triedenie = vybrany.triedenie
    return [
      { text: t.podlaObchodu, zaskrtnute: triedenie === 'kategoria' || triedenie === 'obchod', akcia: () => nastavTriedenie(obchod ? 'obchod' : 'kategoria') },
      { text: t.podlaPridania, zaskrtnute: triedenie === 'rucne', akcia: () => nastavTriedenie('rucne') },
      { text: t.podlaAbecedy, zaskrtnute: triedenie === 'abeceda', akcia: () => nastavTriedenie('abeceda') },
      { text: t.poradie, ikona: 'obchod', akcia: () => (okno = { druh: 'poradie' }) },
      ...(lista.zapnuty('nastenka') ? [{ text: txt().moduly.pripnutNaNastenku, ikona: 'nastenka' as const, akcia: () => void import('../nastenka/nacitaj').then((m) => m.nacitajUkony()).then((m) => m.pripni(vybrany, 'zoznam')) }] : []),
      ...(listky ? [listky.polozkaMenu('zoznam', vybrany.id)] : []),
      ...(lista.zapnuty('pripomienky') ? [{ text: txt().zapis.pripomenut, ikona: 'pripomienky' as const, akcia: () => (okno = { druh: 'pripomenut' }) }] : []),
      { text: t.poslat, ikona: 'zdielat', akcia: () => void posli() },
      ...(naPlochu && patriNaPlochu ? [{ text: t.naPlochu, ikona: 'telefon' as const, akcia: () => void platforma.plocha?.pridaj() }] : []),
      { text: txt().spolocne.premenovat, ikona: 'pero', akcia: () => (okno = { druh: 'premenuj' }) },
      { text: txt().poznamky.kos, ikona: 'obnovit', akcia: () => chod('poznamky', 'kos') },
      ...(vybrany.id === priestor.zoznamy.predvoleny.hodnota() ? [] : [{ text: t.zmazatZoznam, ikona: 'kos' as const, nebezpecne: true, akcia: () => void zmazZoznam() }]),
    ]
  })

  // V obchode nech telefón nezhasína a oznam s druhým tlačidlom Vrátiť nech neprekáža.
  $effect(() => {
    if (!vObchode) return
    untrack(() => oznamy.vsetky.filter((t) => !t.trvaly).forEach((t) => zavriToast(t.id)))
    let koniec = false
    let zrus: (() => void) | undefined
    void platforma.nechajSvietit().then((z) => (koniec ? z() : (zrus = z)))
    return () => {
      koniec = true
      zrus?.()
    }
  })
</script>

{#snippet meskajuce(zoznam: Id)}
  {@const tyka = preZoznam(predzvesti.hodnota ?? [], zoznam)}
  {#if tyka.length > 0}<div class="meskajuce"><Predzvesti predzvesti={tyka} zoznam /></div>{/if}
{/snippet}

{#snippet skupiny()}
  {#each vidno.kupit as s (s.oddelenie ?? '')}
    <section aria-label={s.oddelenie ? txt().nakupy.kategorie[s.oddelenie as Oddelenie] : undefined}>
      {#if s.oddelenie}<h2 class="oddelenie"><Kresba meno="nakup-{s.oddelenie}" velkost={vObchode ? 40 : 32} />{txt().nakupy.kategorie[s.oddelenie as Oddelenie]}</h2>{/if}
      <ul>
        {#each s.polozky as p (p.id)}
          {@const q = skutocna.get(p.id) ?? p}
          <li><Vec polozka={q} clenovia={spolocny ? (clenovia.hodnota ?? []) : []} {vObchode} nova={!q.odskrtnute && zastupuje(spojene.dvojnici, p.id).some((id) => novinky.has(id))} prepni={() => prepni(q)} uprav={vObchode ? undefined : () => (okno = { druh: 'vec', id: p.id })} /></li>
        {/each}
      </ul>
    </section>
  {/each}
  {#if !vidno.kupitCele}<div class="este" use:riadky.koniec></div>{/if}
{/snippet}

{#if vybrany && priestor}
  {#if vObchode}
    <div class="obchod">
      <header>
        <div class="kde">
          <h1>{nazov(vybrany)}</h1>
          <p aria-live="polite" class="cisla">{txt().nakupy.ostava(ostava)}</p>
          <Cerstvost zoznam={vybrany} vObchode meska={preZoznam(predzvesti.hodnota ?? [], vybrany.id).length > 0} />
        </div>
        <button class="tl hlavne" onclick={() => spat('nakupy', vybrany.id)}>{txt().nakupy.koniecNakupu}</button>
      </header>
      <div class="posun">
        {@render meskajuce(vybrany.id)}
        {#if rozdelene.kupit.length > 0}
          <div class="harok">{@render skupiny()}</div>
        {:else}
          <Prazdne obraz="vsetko-kupene" nadpis={txt().nakupy.vsetkoKupene} />
        {/if}
      </div>
      {#if naposledy}
        {@const n = naposledy}
        <div class="posledne">
          <span>{txt().nakupy.kupene(n.nazov)}</span>
          <button class="tl" onclick={() => prepni(n)}><Ikona meno="krokSpat" velkost={20} />{txt().spolocne.vziatSpat}</button>
        </div>
      {/if}
    </div>
  {:else}
    <div class="nakupy">
      <div class="posun">
        <header>
          <ZnakCasti cast="nakupy" hlava /><h1>{nazov(vybrany)}</h1>
          <span class="len-telefon"><StavOdosielania /></span>
          <Menu popis={txt().spolocne.viac} polozky={menu} />
        </header>

        <div class="zoznamy" role="group" aria-label={txt().nakupy.zoznamy}>
          {#each zoznamy as z (z.id)}
            {@const n = z.pocetPoloziek - z.pocetOdskrtnutych}
            <button aria-pressed={z.id === vybrany.id} onclick={() => vymen('nakupy', z.id)}>
              {#if rodina.hodnota}<Ikona meno={z.priestor === rodina.hodnota.info.hodnota().id ? 'rodina' : 'clovek'} velkost={18} />{/if}
              {nazov(z)}{#if n > 0}<span class="pocet cisla">{n}</span>{/if}
              {#if z.id !== vybrany.id && (nakup.hodnota ?? []).some((x) => x.zoznam === z.id)}<span class="nova"></span><span class="len-citacka">{txt().nakupy.nova}</span>{/if}
            </button>
          {/each}
          <button class="novy" onclick={() => (okno = { druh: 'novy' })}><Ikona meno="plus" velkost={18} />{txt().nakupy.novyZoznam}</button>
        </div>

        <div class="pridavanie siroke"><Pridavanie naPocitaci polozky={polozky.hodnota ?? []} {pridaj} /></div>

        {@render meskajuce(vybrany.id)}
        {#if novinky.size > 0}{#await import('./PonukaZvonenia.svelte') then { default: PonukaZvonenia }}<PonukaZvonenia />{:catch}{/await}{/if}
        {#if polozky.nacitane}
          <div class="stav-zoznamu">
            <div>
              {#if (polozky.hodnota?.length ?? 0) > 0}<p class="cisla" aria-live="polite">{txt().nakupy.ostava(ostava)}</p>{/if}
              <Cerstvost zoznam={vybrany} meska={preZoznam(predzvesti.hodnota ?? [], vybrany.id).length > 0} />
            </div>
            {#if ostava > 0}<button class="tl" onclick={doObchodu}><Ikona meno="nakupy" velkost={22} />{txt().nakupy.doObchodu}</button>{/if}
          </div>
        {/if}
        {#if (polozky.hodnota?.length ?? 0) > 0}
          {#if rozdelene.kupit.length > 0}<div class="harok">{@render skupiny()}</div>{/if}
          {#if rozdelene.kupene.length > 0 && vidno.kupitCele}
            <div class="kupene-hlava">
              <h2><Kresba meno="nakup-kupene" velkost={32} />{txt().nakupy.odskrtnute}</h2>
              <button class="tl tiche" onclick={vymazKupene}>{txt().nakupy.vyprazdnit}</button>
            </div>
            <ul class="harok">
              {#each vidno.kupene as p (p.id)}
                <li><Vec polozka={p} clenovia={[]} prepni={() => prepni(p)} /></li>
              {/each}
            </ul>
            {#if !vidno.kupeneCele}<div class="este" use:riadky.koniec></div>{/if}
          {/if}
        {:else if polozky.nacitane}
          <Prazdne obraz="nakupy" nadpis={txt().nakupy.prazdnyNadpis} text={txt().nakupy.prazdnyText}>
            {#if rodina.nacitane && !rodina.hodnota && !jeSpolocne()}<button class="tl tiche" onclick={() => chod('rodina')}><Ikona meno="rodina" velkost={22} />{txt().nakupy.sRodinou}</button>{/if}
          </Prazdne>
        {/if}
      </div>
      <div class="pridavanie uzke"><Pridavanie polozky={polozky.hodnota ?? []} {pridaj} /></div>
    </div>
  {/if}

  {#if upravovana}
    {#key upravovana.id}
      <OknoVeci polozka={upravovana} dvojnici={zastupuje(spojene.dvojnici, upravovana.id).filter((id) => id !== upravovana.id)} {priestor} zoznam={vybrany.id} clenovia={spolocny ? (clenovia.hodnota ?? []) : []} pamat={pamat.hodnota} zavri={() => (okno = undefined)} />
    {/key}
  {:else if okno?.druh === 'poradie'}
    <OknoPoradia {priestor} zoznam={vybrany} {obchod} zavri={() => (okno = undefined)} />
  {:else if okno?.druh === 'pripomenut'}
    <Lenivo nacitaj={() => import('../pripomienky/nacitaj').then((m) => m.nacitajNovu())} vlastnosti={{ text: nazov(vybrany), ciel: { druh: 'zoznam', id: vybrany.id }, zavri: () => (okno = undefined) }} />
  {:else if okno?.druh === 'novy' || okno?.druh === 'premenuj'}
    <OknoZoznamu
      zoznam={okno.druh === 'premenuj' ? vybrany : undefined}
      povodny={nazov(vybrany)}
      {priestor}
      sukromny={jadro().sukromny}
      rodina={rodina.hodnota}
      zavri={() => (okno = undefined)}
      hotovo={(id) => vymen('nakupy', id)}
    />
  {/if}
{/if}

<style>
  .nakupy,
  .obchod {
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
    padding: calc(var(--hore) + 10px + var(--obraz, 0px)) calc(var(--kraj) + var(--vpravo)) max(var(--m-5), var(--pod-oznamom, 0px)) calc(var(--kraj) + var(--vlavo));
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    margin-right: -10px;
    padding-bottom: 8px;
  }
  h1 {
    flex: 1;
    min-width: 0;
  }
  .zoznamy {
    display: flex;
    gap: 8px;
    margin: 0 calc(-1 * var(--kraj)) -3px;
    padding: 3px var(--kraj) 12px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .zoznamy button {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 7px;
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
  .zoznamy button[aria-pressed='true'] {
    background: var(--lesk-pera), var(--pero);
    color: var(--na-pere);
  }
  .zoznamy .novy {
    background: none;
    box-shadow: none;
  }
  .zoznamy .nova {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--chyba);
  }
  .pocet {
    font-weight: 640;
  }
  .stav-zoznamu,
  .kupene-hlava {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px var(--m-3);
    margin-bottom: 8px;
  }
  .meskajuce {
    margin-bottom: var(--m-3);
  }
  .stav-zoznamu .tl {
    max-width: 100%;
  }
  .stav-zoznamu .cisla {
    color: var(--text-2);
    font-weight: 550;
  }
  .kupene-hlava {
    margin: var(--m-5) 0 4px;
  }
  .kupene-hlava h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--p-3);
  }
  /* Obrázok stojí v stĺpci štvorčekov, názov oddelenia nad názvami vecí. */
  .oddelenie {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 40px;
    padding: 6px var(--m-4) 0 var(--okraj);
    color: var(--text-3);
    font-size: var(--p-1);
    font-weight: 620;
    letter-spacing: 0;
  }
  .oddelenie > :global(.kresba) {
    position: absolute;
    bottom: 0;
    left: calc(var(--vnutro) - 4px);
  }
  section:not(:first-child) {
    border-top: 1px solid var(--linka);
  }
  .harok {
    overflow: hidden;
  }
  .pridavanie {
    --kraj: 12px;
  }
  .siroke {
    display: none;
  }
  .uzke {
    padding: 8px calc(var(--kraj) + var(--vpravo)) 8px calc(var(--kraj) + var(--vlavo));
    background: var(--stol-dole);
  }

  /* ── v obchode ── */
  .obchod {
    --okraj: 76px;
  }
  .obchod .oddelenie {
    min-height: 50px;
  }
  .obchod header {
    flex-wrap: wrap;
    gap: var(--m-3);
    margin: 0;
    padding: calc(var(--hore) + 12px) calc(16px + var(--vpravo)) 12px calc(16px + var(--vlavo));
  }
  .kde {
    flex: 1 1 9rem;
    min-width: 0;
  }
  .kde .cisla {
    color: var(--text-2);
    font-weight: 550;
  }
  .obchod .posun {
    padding-top: 0;
  }
  .posledne {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--m-3);
    padding: 10px calc(16px + var(--vpravo)) calc(10px + var(--dole)) calc(16px + var(--vlavo));
    border-top: 1px solid var(--linka);
    background: var(--papier);
  }
  .posledne span {
    display: -webkit-box;
    min-width: 0;
    overflow: hidden;
    font-weight: 550;
    line-height: 1.3;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .posledne .tl {
    flex: none;
    min-height: 52px;
  }

  @media (min-width: 900px) {
    .len-telefon,
    .uzke {
      display: none;
    }
    .siroke {
      display: block;
      --kraj: 0px;
      margin-bottom: var(--m-5);
    }
    .posun {
      padding: 18px 28px max(var(--m-6), var(--pod-oznamom, 0px)) 8px;
    }
    .posun > :global(*) {
      max-width: 720px;
    }
    .zoznamy {
      flex-wrap: wrap;
    }
    .obchod header,
    .posledne {
      padding-right: 28px;
      padding-left: 28px;
    }
    .obchod .posun {
      padding-left: 28px;
    }
  }
</style>
