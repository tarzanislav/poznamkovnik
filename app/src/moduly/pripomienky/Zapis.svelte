<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Zápis jedným riadkom: na telefóne dole pri palci, na počítači nad zoznamom. Čo sa z vety rozpoznalo, svieti ako
     štítky ešte pred uložením; ťuknutím sa dajú zmeniť. Čo nie je jasné, sa neuhádne, vyberie to človek. -->
<script lang="ts">
  import { casTerminu, type Clen, koniecTichychHodin, pasmoZariadenia } from '@poznamkovnik/jadro'
  import { jadro } from '../../lib/app.svelte'
  import { hodina } from '../../lib/cas'
  import { rastie } from '../../lib/rastie'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { oznamSoSpat } from '../../lib/toasty.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import type { MenoIkony } from '../../prvky/ikony'
  import { denSlovom, hodinaSlovom, kategoriaPodlaNazvu, type Komu, opakovanieSlovom, uzBolo } from './logika'
  import { type Udaj, type Volby, zostavNavrh } from './navrh'
  import OknoPripomienky, { type Predloha } from './OknoPripomienky.svelte'
  import OknoTerminu from './OknoTerminu.svelte'
  import { rozpoznaj } from './rozpoznaj'
  import { ptxt } from './texty.svelte'
  import { predvolenyKomu, pridajPripomienku, pridajTermin, slovom } from './ukony'

  let {
    druh,
    clenovia,
    naPocitaci = false,
  }: {
    druh: 'pripomienka' | 'termin'
    clenovia: readonly Clen[]
    naPocitaci?: boolean
  } = $props()

  let text = $state('')
  let volby = $state.raw<Volby>({})
  let hlaska = $state('')
  let okno = $state.raw<Predloha>()
  let pole: HTMLTextAreaElement
  const nastavenia = sleduj(() => jadro().nastavenia.ucet)

  const rozpoznane = $derived(rozpoznaj(text, vzhlad.teraz.jazyk, new Date()))
  const n = $derived(zostavNavrh(text, rozpoznane, volby, vzhlad.teraz.jazyk, Date.now(), druh === 'termin'))
  const kategoria = $derived(druh === 'termin' ? kategoriaPodlaNazvu(n.nazov) : undefined)
  const termin = $derived(n.datum ? { datum: n.datum, cas: n.cas, pasmo: pasmoZariadenia() } : undefined)
  const tichoDo = $derived(druh === 'pripomienka' && termin?.cas && nastavenia.hodnota ? koniecTichychHodin(casTerminu(termin), nastavenia.hodnota.tiche_hodiny, pasmoZariadenia()) : undefined)

  const OTAZKY: Readonly<Record<Udaj, () => string>> = { datum: () => ptxt().zapis.ktoryDen, cas: () => ptxt().zapis.ktoryCas, opakovanie: () => ptxt().zapis.akoCasto }
  const nejasne = $derived((['datum', 'cas', 'opakovanie'] as const).filter((co) => n.nejasne[co]))
  const moznost = (co: Udaj, h: string) =>
    co === 'datum' ? denSlovom(h, Date.now(), txt().kod, ptxt()) : co === 'cas' ? hodinaSlovom(h, txt().kod) : opakovanieSlovom({ datum: '2026-01-01', pasmo: 'UTC' }, h, ptxt())

  const stitky = $derived.by((): readonly { ikona: MenoIkony; text: string }[] => [
    ...(n.datum ? [{ ikona: 'kalendar' as const, text: denSlovom(n.datum, Date.now(), txt().kod, ptxt()) }] : []),
    ...(druh === 'pripomienka' && !n.nejasne.cas && (n.datum || n.cas) ? [{ ikona: 'hodiny' as const, text: n.cas ? hodinaSlovom(n.cas, txt().kod) : ptxt().cas.celyDen }] : []),
    ...(n.opakovanie ? [{ ikona: 'opakovat' as const, text: opakovanieSlovom(termin ?? { datum: '2026-01-01', pasmo: 'UTC' }, n.opakovanie, ptxt()) }] : []),
    ...(kategoria ? [{ ikona: 'stitok' as const, text: ptxt().kategorie[kategoria] }] : []),
  ])

  const uprav = () => (okno = { nazov: n.nazov, datum: n.datum, cas: n.cas, opakovanie: n.opakovanie })
  function vycisti() {
    text = hlaska = ''
    volby = {}
  }

  async function odosli(e?: Event) {
    e?.preventDefault()
    if (!text.trim()) return
    if (nejasne.length > 0) return void (hlaska = ptxt().zapis.vyber)
    if (!n.nazov) return void (hlaska = ptxt().zapis.chybaNazov)
    // Bez dňa sa nič neuloží; okno sa naň opýta.
    if (!n.datum) return void uprav()
    if (druh === 'pripomienka' && uzBolo(n.datum, n.cas, Date.now())) return void (hlaska = ptxt().zapis.uzBolo)
    const { nazov, datum, cas, opakovanie } = n
    // Vyčistením poľa sa zmení aj to, čo je z textu odvodené.
    const [povodny, druhTerminu] = [text, kategoria]
    vycisti()
    pole.focus()
    const komu: Komu = predvolenyKomu()
    const vec = druhTerminu ? await pridajTermin({ nazov, kategoria: druhTerminu, do: datum }, komu) : await pridajPripomienku({ nazov, termin: { datum, cas }, opakovanie }, komu)
    // Neuložilo sa (napr. plné zariadenie): človek nesmie prísť o to, čo napísal.
    if (!vec) return void (text ||= povodny)
    const { pripomienky, terminy } = jadro().priestor(vec.priestor)!
    oznamSoSpat(druhTerminu ? ptxt().zapis.terminUlozeny(slovom({ datum })) : ptxt().zapis.ulozene(slovom({ datum, cas })), { vrat: async () => void (await (druhTerminu ? terminy : pripomienky).zmaz(vec.id)) }, 'pridane')
  }
</script>

<form class="netlacit" class:naPocitaci onsubmit={odosli}>
  {#if text.trim()}
    <div class="stitky" aria-live="polite">
      {#each nejasne as co (co)}
        <div class="vyber" role="group" aria-label={OTAZKY[co]()}>
          <b>{OTAZKY[co]()}</b>
          {#each n.nejasne[co]! as h (h)}<button type="button" class="moznost" onclick={() => ((volby = { ...volby, [co]: h }), (hlaska = ''), pole.focus())}>{moznost(co, h)}</button>{/each}
        </div>
      {/each}
      <div class="rad">
        {#each stitky as s (s.ikona)}<button type="button" aria-label={ptxt().zapis.zmenit(s.text)} onclick={uprav}><Ikona meno={s.ikona} velkost={18} />{s.text}</button>{/each}
        {#if !n.datum && nejasne.length === 0}<button type="button" class="chyba" onclick={uprav}><Ikona meno="kalendar" velkost={18} />{ptxt().zapis.kedy}</button>{/if}
        {#if clenovia.length > 0 && n.datum}<button type="button" onclick={uprav}><Ikona meno="rodina" velkost={18} />{ptxt().komu.nadpis}: {predvolenyKomu() === 'ja' ? ptxt().komu.lenJa : ptxt().komu.rodina}</button>{/if}
      </div>
      {#if tichoDo}<p class="male">{ptxt().ticho.prideAz(hodina(tichoDo, txt()))}</p>{/if}
      {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    </div>
  {/if}
  <div class="pole-pridat">
    <textarea
      rows="1"
      bind:this={pole}
      bind:value={text}
      use:rastie={text}
      placeholder={druh === 'termin' ? ptxt().zapis.prikladTerminu : ptxt().zapis.prikladPripomienky}
      aria-label={druh === 'termin' ? ptxt().zapis.termin : ptxt().zapis.pripomienka}
      enterkeyhint="done"
      autocomplete="off"
      maxlength="300"
      oninput={() => ((hlaska = ''), (volby = {}))}
      onkeydown={(e) => {
        if (e.key === 'Enter' && !e.isComposing) void odosli(e)
      }}></textarea>
    <button class="pridat" aria-label={txt().spolocne.pridat} disabled={!text.trim()}><Ikona meno="plus" velkost={26} /></button>
  </div>
</form>

{#if okno && druh === 'termin'}
  <OknoTerminu predloha={okno} {clenovia} zavri={() => (okno = undefined)} ulozena={vycisti} />
{:else if okno}
  <OknoPripomienky predloha={okno} {clenovia} zavri={() => (okno = undefined)} ulozena={vycisti} />
{/if}

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .naPocitaci {
    flex-direction: column-reverse;
  }
  .stitky {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    /* Na malom telefóne s klávesnicou musí pole na písanie ostať vidieť. */
    max-height: calc(var(--vyska, 100dvh) - 170px);
    padding: 10px 12px;
    border-radius: 16px;
    background: var(--papier);
    overflow-y: auto;
  }
  .rad,
  .vyber {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .stitky button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    min-height: var(--dotyk);
    padding: 4px 14px 4px 11px;
    border: 2px solid transparent;
    border-radius: 999px;
    background: var(--pero-jemne);
    color: var(--pero);
    font-size: var(--p-2);
    font-weight: 590;
    text-align: left;
  }
  .stitky .moznost,
  .stitky .chyba {
    border-color: var(--pero);
    background: none;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .pole-pridat {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    padding: 4px;
    border-radius: 16px;
    background: var(--pole);
  }
  .pole-pridat:focus-within {
    outline: 2px solid var(--pero);
  }
  textarea {
    flex: 1;
    field-sizing: content;
    min-width: 0;
    min-height: 48px;
    max-height: 132px;
    padding: 11px 6px 11px 12px;
    border: 0;
    outline: none;
    background: none;
    line-height: 1.5;
    resize: none;
  }
  textarea::placeholder {
    color: var(--text-3);
    opacity: 1;
  }
  .pridat {
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    height: 48px;
    border: 0;
    border-radius: 12px;
    background: var(--pero);
    color: var(--na-pere);
  }
  .pridat:disabled {
    background: var(--stlacene);
    color: var(--text-3);
    cursor: default;
  }
</style>
