<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Všetko o jednom človeku. Povinné je len meno; meniny sa hľadajú samy, kým si ich človek nenastaví inak. -->
<script lang="ts">
  import { type Novy, type Osoba, type Zmena } from '@poznamkovnik/jadro'
  import { jadro, skus } from '../../lib/app.svelte'
  import { denSlovne } from '../../lib/cas'
  import { sleduj } from '../../lib/sleduj.svelte'
  import { velkeZaciatocne } from '../../lib/text'
  import { txt } from '../../lib/vzhlad.svelte'
  import Ikona from '../../prvky/Ikona.svelte'
  import Okno from '../../prvky/Okno.svelte'
  import Prepinac from '../../prvky/Prepinac.svelte'
  import { celeMeno } from './logika'
  import { KRAJINY_MENIN, type KrajinaMenin, meninyDo, meninyMena } from './meniny'
  import PoleDna, { denZPola, rokZPola } from './PoleDna.svelte'
  import { dtxt } from './texty.svelte'
  import { ludia, pridajCloveka, zmaz } from './ukony'
  import VyberKrokov from './VyberKrokov.svelte'

  let { osoba, predloha, zavri, ulozene, zmazane }: { osoba?: Osoba; predloha?: Novy<Osoba>; zavri: () => void; ulozene?: () => void; /** Človek zmizol; obrazovka s ním sa má zavrieť. */ zmazane?: () => void } = $props()

  /* svelte-ignore state_referenced_locally */
  const povodna = osoba
  /* svelte-ignore state_referenced_locally */
  const z: Partial<Osoba> = povodna ?? predloha ?? {}
  const nastavenia = sleduj(() => jadro().nastavenia.ucet)

  let meno = $state(z.meno ?? '')
  let priezvisko = $state(z.priezvisko ?? '')
  let vztah = $state(z.vztah ?? '')
  let narodeniny = $state<string>(z.narodeniny ?? '')
  let rok = $state(z.rok_narodenia === undefined ? '' : String(z.rok_narodenia))
  let velkosti = $state(z.velkosti ?? '')
  let poznamky = $state(z.poznamky ?? '')
  let pamiatka = $state(z.pamiatka === true)
  let krokyDni = $state<readonly number[] | undefined>(z.kroky_dni)
  let krokyMenin = $state<readonly number[] | undefined>(z.kroky_menin)
  let hlaska = $state('')
  let poleMena: HTMLInputElement

  // ── meniny ── „SK|11-25“ je deň z kalendára, `vlastne` iný deň a prázdne nič.
  const zaciatocna = (z.meniny_rucne?.length ?? 0) > 0 ? 'vlastne' : z.krajina_menin && z.meniny ? `${z.krajina_menin}|${z.meniny}` : ''
  let volba = $state(zaciatocna)
  let vlastne = $state<string>(z.meniny_rucne?.[0] ?? '')
  /** Kto si meniny výslovne vypol, tomu ich zmena mena nezapne. */
  let krajina = $state<KrajinaMenin | undefined>(z.krajina_menin)
  const zKalendara = $derived(KRAJINY_MENIN.flatMap((k) => (meninyMena(meno, k)?.dni ?? []).map((den) => ({ id: `${k}|${den}`, k, den, komu: meninyMena(meno, k)!.meno }))))
  const denVRoku = (d: string) => denSlovne(`2024-${d}`, txt())

  function zmenMeno() {
    hlaska = ''
    if (krajina === undefined || volba === 'vlastne') return
    const { meniny } = meninyDo(meno, krajina)
    volba = meniny ? `${krajina}|${meniny}` : ''
  }
  function zmenVolbu(nova: string) {
    volba = nova
    krajina = nova === '' ? undefined : nova === 'vlastne' ? krajina : (nova.split('|')[0] as KrajinaMenin)
  }

  async function uloz(e: SubmitEvent) {
    e.preventDefault()
    if (!meno.trim()) return void ((hlaska = dtxt().zapis.chybaMeno), poleMena.focus())
    const [den, r, vlastny] = [denZPola(narodeniny), rokZPola(rok), volba === 'vlastne' ? denZPola(vlastne) : undefined]
    if (den === null || vlastny === null) return void (hlaska = dtxt().clovek.zlyDen)
    if (r === null) return void (hlaska = dtxt().clovek.zlyRok)
    const text = (t: string) => t.trim() || undefined
    const nove = {
      meno: velkeZaciatocne(meno.trim()),
      priezvisko: text(priezvisko),
      vztah: text(vztah),
      narodeniny: den,
      rok_narodenia: r,
      krajina_menin: krajina,
      meniny: volba === 'vlastne' ? (krajina ? meninyDo(meno, krajina).meniny : undefined) : volba.split('|')[1],
      meniny_rucne: vlastny ? [vlastny] : undefined,
      velkosti: text(velkosti),
      poznamky: text(poznamky),
      pamiatka: pamiatka || undefined,
      kroky_dni: krokyDni,
      kroky_menin: krokyMenin,
    } satisfies Novy<Osoba>
    const poUlozeni = ulozene
    zavri()
    if (!povodna) {
      if (await pridajCloveka(nove)) poUlozeni?.()
      return
    }
    // Len to, čo človek naozaj zmenil; ostatné mohlo medzitým upraviť iné zariadenie.
    const zmena = Object.fromEntries(Object.entries(nove).flatMap(([k, h]) => (JSON.stringify(h) === JSON.stringify(povodna[k as keyof typeof nove]) ? [] : [[k, h ?? null]]))) as Zmena<Osoba>
    if (Object.keys(zmena).length > 0) await skus(() => ludia().osoby.uprav(povodna.id, zmena))
  }

  /** Vlastné kroky sa začnú tým, čo platí pre všetkých. */
  function podlaVsetkych(ano: boolean) {
    krokyDni = ano ? undefined : nastavenia.hodnota?.kroky_narodenin
    krokyMenin = ano ? undefined : nastavenia.hodnota?.kroky_menin
  }
</script>

<Okno nadpis={povodna ? celeMeno(povodna) : dtxt().clovek.novy} {zavri}>
  <form onsubmit={uloz} novalidate>
    <label><span class="popis-pola">{dtxt().clovek.meno}</span><input class="pole" bind:this={poleMena} bind:value={meno} maxlength="80" autocomplete="off" oninput={zmenMeno} /></label>
    <label><span class="popis-pola">{dtxt().clovek.priezvisko}</span><input class="pole" bind:value={priezvisko} maxlength="80" autocomplete="off" /></label>
    <label><span class="popis-pola">{dtxt().clovek.vztah}</span><input class="pole" bind:value={vztah} placeholder={dtxt().clovek.vztahPriklad} maxlength="80" autocomplete="off" /></label>
    <PoleDna nazov={dtxt().clovek.narodeniny} bind:den={narodeniny} bind:rok popisRoku={dtxt().clovek.rokPopis} />

    {#if !pamiatka}
      <div class="skupina">
        <label>
          <span class="popis-pola">{dtxt().clovek.meniny}</span>
          <select class="pole" value={volba} onchange={(e) => zmenVolbu(e.currentTarget.value)}>
            <option value="">{dtxt().clovek.meninyZiadne}</option>
            {#each zKalendara as m (m.id)}<option value={m.id}>{`${denVRoku(m.den)} (${m.komu}, ${dtxt().clovek.krajiny[m.k]})`}</option>{/each}
            <option value="vlastne">{dtxt().clovek.meninyIne}</option>
          </select>
        </label>
        {#if volba === 'vlastne'}<PoleDna nazov={dtxt().clovek.meninyIne} bind:den={vlastne} />{/if}
      </div>
    {/if}

    <label><span class="popis-pola">{dtxt().clovek.velkosti}</span><input class="pole" bind:value={velkosti} placeholder={dtxt().clovek.velkostiPriklad} maxlength="200" autocomplete="off" /></label>
    <label><span class="popis-pola">{dtxt().clovek.poznamky}</span><textarea class="pole" rows="2" bind:value={poznamky} placeholder={dtxt().clovek.poznamkyPriklad} maxlength="2000"></textarea></label>

    <div class="skupina">
      {#if pamiatka}
        <Prepinac nazov={dtxt().kroky.zapnute} popis={dtxt().kroky.ticho} zapnute={krokyDni?.length !== 0} zmena={(ano) => (krokyDni = ano ? undefined : [])} />
      {:else}
        <Prepinac nazov={dtxt().kroky.akoVsetci} popis={dtxt().kroky.nadpis} zapnute={krokyDni === undefined && krokyMenin === undefined} zmena={podlaVsetkych} />
        {#if krokyDni !== undefined || krokyMenin !== undefined}
          <VyberKrokov nazov={dtxt().clovek.narodeniny} kroky={krokyDni ?? nastavenia.hodnota?.kroky_narodenin ?? []} zmena={(k) => (krokyDni = k)} />
          <VyberKrokov nazov={dtxt().clovek.meniny} kroky={krokyMenin ?? nastavenia.hodnota?.kroky_menin ?? []} zmena={(k) => (krokyMenin = k)} />
        {/if}
      {/if}
    </div>
    <Prepinac nazov={dtxt().clovek.pamiatka} popis={dtxt().clovek.pamiatkaPopis} bind:zapnute={pamiatka} zmena={() => (krokyDni = undefined)} />

    {#if hlaska}<p class="zle" role="alert">{hlaska}</p>{/if}
    <button class="tl hlavne siroke">{txt().spolocne.ulozit}</button>
    {#if povodna}<button type="button" class="tl tiche dole" onclick={() => (zavri(), zmazane?.(), void zmaz(ludia().osoby, povodna.id, celeMeno(povodna)))}><Ikona meno="kos" velkost={20} />{txt().spolocne.zmazat}</button>{/if}
  </form>
</Okno>

<style>
  form,
  .skupina {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--m-4);
  }
  .skupina {
    gap: var(--m-3);
  }
  textarea {
    resize: vertical;
  }
  .zle {
    color: var(--chyba);
    font-weight: 550;
  }
  .dole {
    justify-self: end;
  }
</style>
