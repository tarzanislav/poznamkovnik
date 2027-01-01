<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Vec z aplikácie na nástenke. Je to tá istá vec, nie kópia: čo sa tu odškrtne, je odškrtnuté všade (0025). -->
<script lang="ts">
  import { type Datum, type Karticka, najblizsieDni, type Polozka, type Priestor } from '@poznamkovnik/jadro'
  import { untrack } from 'svelte'
  import { jadro, skus } from '../../lib/app.svelte'
  import { denSlovne } from '../../lib/cas'
  import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'
  import { txt, vzhlad } from '../../lib/vzhlad.svelte'
  import Stvorcek from '../../prvky/Stvorcek.svelte'
  import Symbol from '../../prvky/Symbol.svelte'
  import { sledujLudi } from '../dni/zdroje.svelte'
  import { poradieOddeleni, zorad } from '../nakupy/logika'
  import { nazovZoznamu, spojDvojnikov, textMnozstva } from '../nakupy/veci'
  import { nahlad } from '../poznamky/logika'
  import { kedyPripomienky, kedySlovom } from '../pripomienky/logika'
  import { ptxt } from '../pripomienky/texty.svelte'
  import { vratMedziNevybavene, vybav } from '../pripomienky/ukony'
  import { rtxt } from '../recepty/texty.svelte'
  import { menoDna, nazovJedla, pondelok, posun } from '../recepty/tyzden'
  import FotkaKarticky from './FotkaKarticky.svelte'
  import { idDna, VZHLAD_VECI } from './logika'
  import { natxt } from './texty.svelte'

  let { karticka, priestor, dnes, otvor, naTabuli = false, velka = false }: { karticka: Karticka; /** Priestor nástenky. */ priestor: Priestor; dnes: Datum; /** Chýba pri veľkej na tabuli: tam sa z nástenky neodchádza. */ otvor?: (() => void) | undefined; naTabuli?: boolean; /** Jediná na tabuli: je miesto na celý text aj fotku. */ velka?: boolean } = $props()

  const rodina = sleduj(() => jadro().rodina.priestor)
  const kde = $derived(karticka.vec_kde === 'rodina' ? rodina.hodnota : priestor)
  const id = $derived(karticka.vec_id ?? '')
  const druh = $derived(karticka.vec_druh)
  const poznamka = sleduj(() => (druh === 'poznamka' ? kde?.poznamky.jedna(id) : undefined))
  const zoznam = sleduj(() => (druh === 'zoznam' ? kde?.zoznamy.hlavicky.jeden(id) : undefined))
  const polozky = sleduj<readonly Polozka[]>(() => (druh === 'zoznam' ? kde?.zoznamy.polozky(id) : undefined))
  const pamat = sleduj(() => (druh === 'zoznam' ? kde?.zoznamy.pamat : undefined))
  const obchody = sleduj(() => (druh === 'zoznam' ? kde?.zoznamy.obchody.vsetky : undefined))
  const pripomienka = sleduj(() => (druh === 'pripomienka' ? kde?.pripomienky.jeden(id) : undefined))
  const recept = sleduj(() => (druh === 'recept' ? kde?.recepty.jeden(id) : undefined))
  const spolocna = $derived(priestor.info.hodnota().druh === 'rodina')
  // Dôležité dni má každý len pre seba (0001 §5), preto na spoločnej nástenke nie sú, ani keby ich tam zapísala upravená aplikácia.
  const ludia = sledujLudi(untrack(() => druh === 'osoba' && !spolocna))
  const den = $derived(spolocna ? undefined : najblizsieDni(ludia.dni.filter((d) => idDna(d) === id), dnes)[0])
  const jedla = sledujVsetky(() => (druh === 'jedalnicek' && kde ? [...new Set([dnes, posun(dnes, 6)].map(pondelok))].map((p) => kde.recepty.tyzden(p)) : []))
  const recepty = sleduj(() => (druh === 'jedalnicek' ? kde?.recepty.vlastne : undefined))
  /** Dnes a dva ďalšie dni, na tabuli celý týždeň; deň bez jedla sa vynechá. */
  const plan = $derived(Array.from({ length: velka ? 7 : 3 }, (_, i) => posun(dnes, i)).map((d) => ({ d, jedla: jedla.hodnota.filter((j) => j.datum === d) })).filter((x) => x.jedla.length > 0))
  const receptJedla = (id_: string | undefined) => recepty.hodnota?.find((x) => x.id === id_ && smie(x))
  /** Zo spoločnej nástenky má každý vidieť to isté. Vec, ktorú medzitým niekto nechal len dospelým, na nej už nie je ani pre nich. */
  const smie = (v: { readonly okruh: string; readonly zmazane?: number } | undefined): boolean => v !== undefined && v.zmazane === undefined && (v.okruh === 'vsetci' || !spolocna)
  const nacitane = $derived(poznamka.nacitane && zoznam.nacitane && pripomienka.nacitane && recept.nacitane && polozky.nacitane && ludia.nacitane && jedla.nacitane && recepty.nacitane)

  const NAJVIAC = $derived(velka ? 30 : 7)
  const spojene = $derived(spojDvojnikov(polozky.hodnota ?? []))
  const kupit = $derived.by(() => {
    const z = zoznam.hodnota
    if (!z) return []
    const obchod = obchody.hodnota?.find((o) => o.id === z.obchod)
    return zorad(spojene.polozky, z.triedenie, poradieOddeleni(obchod?.poradie_kategorii), pamat.hodnota, vzhlad.teraz.jazyk).kupit.flatMap((s) => s.polozky)
  })
  /** Fajku vidno hneď, vec zmizne až o chvíľu, aby sa preklik dal opraviť. */
  let prave = $state<readonly string[]>([])
  function odskrtni(p: Polozka) {
    const z = kde?.zoznamy
    if (!z) return
    const ano = !prave.includes(p.id)
    prave = ano ? [...prave, p.id] : prave.filter((x) => x !== p.id)
    if (!ano) return
    setTimeout(() => {
      if (!prave.includes(p.id)) return
      void skus(() => Promise.all([p.id, ...(spojene.dvojnici.get(p.id) ?? [])].map((x) => z.odskrtni(id, x, true)))).finally(() => (prave = prave.filter((x) => x !== p.id)))
    }, 700)
  }

  /** Fotku ukáže len kartička, ktorá si ju pri vzniku vypýtala; bežne pripnutá poznámka nikdy (0025). */
  const sFotkou = $derived(karticka.fotka !== undefined && smie(poznamka.hodnota) ? poznamka.hodnota : undefined)
  const p = $derived(smie(poznamka.hodnota) ? nahlad(poznamka.hodnota!, txt()) : undefined)
  const u = $derived(smie(pripomienka.hodnota) ? pripomienka.hodnota : undefined)
  const r = $derived(smie(recept.hodnota) ? recept.hodnota : undefined)
  const z = $derived(smie(zoznam.hodnota) ? zoznam.hodnota : undefined)
  const nazov = $derived(karticka.nazov || (z ? nazovZoznamu(z, rodina.hodnota, txt()) : (p?.nazov ?? u?.nazov ?? r?.nazov ?? den?.den.nazov ?? (druh === 'jedalnicek' ? rtxt().jedalnicek : ''))))
  const niet = $derived(nacitane && !(p || u || r || z || den || (druh === 'jedalnicek' && kde)))
  const vzhladVeci = $derived(VZHLAD_VECI[druh ?? 'poznamka'])
</script>

{#snippet hlava()}
  <span class="slova"><b>{niet ? natxt().vecNiet : nazov}</b>{#if u}<small>{u.stav === 'hotova' ? natxt().vybavene : kedySlovom(kedyPripomienky(u), Date.now(), txt().kod, ptxt())}</small>{:else if den}<small>{ptxt().den.druhy[den.den.druh]} {denSlovne(den.datum, txt())}</small>{/if}</span>
  <span class="znak"><Symbol meno={karticka.symbol ?? vzhladVeci.symbol} farba={karticka.farba ?? vzhladVeci.farba} /></span>
{/snippet}

{#if sFotkou}
  <FotkaKarticky fotka={karticka.fotka!} poznamka={sFotkou} nazov={karticka.nazov} komu={kde === rodina.hodnota ? sFotkou.okruh : 'ja'} {otvor} {naTabuli} {velka} />
{:else if otvor && !niet}<button class="hlava" onclick={otvor}>{@render hlava()}</button>{:else}<div class="hlava">{@render hlava()}</div>{/if}
{#if z}
  {#if kupit.length === 0 && polozky.nacitane}<p class="male">{natxt().nicNekupit}</p>{/if}
  <ul>
    {#each kupit.slice(0, NAJVIAC) as v (v.id)}
      <li><button role="checkbox" aria-checked={prave.includes(v.id)} class:hotova={prave.includes(v.id)} onclick={() => odskrtni(v)}><Stvorcek zaskrtnuty={prave.includes(v.id)} /><span>{v.nazov}</span><small class="cisla">{textMnozstva(v, txt())}</small></button></li>
    {/each}
  </ul>
  {#if kupit.length > NAJVIAC}<p class="male">{natxt().este(kupit.length - NAJVIAC)}</p>{/if}
{:else if p && !sFotkou}
  <div class="ukazka" class:velka>{#each p.riadky as x, i (i)}<p>{x.text}</p>{/each}</div>
{:else if den}
  <p class="ostava" class:velka>{ptxt().cas.ostava(den.o)}</p>
{:else if druh === 'jedalnicek' && !niet}
  {#if nacitane && plan.length === 0}<p class="male">{natxt().nicNaplanovane}</p>{/if}
  <dl>
    {#each plan as x (x.d)}
      <div>
        <dt>{x.d === dnes ? rtxt().plan.dnes : menoDna(x.d, txt().kod)}</dt>
        {#each x.jedla as j (j.jedlo)}<dd>{nazovJedla(j, receptJedla(j.recept))} <small>{rtxt().jedla[j.jedlo]}</small></dd>{/each}
      </div>
    {/each}
  </dl>
{:else if u}
  <button class="vybav" role="checkbox" aria-checked={u.stav === 'hotova'} onclick={() => void (u.stav === 'hotova' ? vratMedziNevybavene(u) : vybav(u))}><Stvorcek zaskrtnuty={u.stav === 'hotova'} />{natxt().vybavene}</button>
{/if}

<style>
  .hlava {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-width: 0;
    padding: 0 26px 0 0;
    border: 0;
    background: none;
    color: inherit;
    text-align: left;
  }
  .slova {
    display: grid;
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  b {
    font-weight: 680;
    line-height: 1.2;
  }
  small {
    color: var(--text-2);
  }
  .znak {
    flex: none;
    width: 44px;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr));
    margin: 4px -4px 0;
    padding: 0;
    list-style: none;
  }
  li button,
  .vybav {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    min-height: 40px;
    padding: 4px;
    border: 0;
    border-radius: 9px;
    background: none;
    color: inherit;
    text-align: left;
  }
  li span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  li small {
    margin-left: auto;
  }
  .hotova span {
    color: var(--text-2);
    text-decoration: line-through;
  }
  .ukazka {
    display: -webkit-box;
    overflow: hidden;
    margin-top: 4px;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 5;
    line-clamp: 5;
  }
  .ukazka.velka {
    -webkit-line-clamp: 16;
    line-clamp: 16;
  }
  p,
  dl,
  dd {
    margin: 0;
  }
  .ostava {
    margin-top: 4px;
    font-size: 1.35em;
    font-weight: 700;
    line-height: 1.15;
  }
  .ostava.velka {
    font-size: min(5em, 13vw);
  }
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5em), 1fr));
    gap: 8px 16px;
    margin-top: 6px;
    overflow-wrap: anywhere;
  }
  dt {
    color: var(--text-2);
    font-size: 0.875em;
    font-weight: 620;
  }
  dt::first-letter {
    text-transform: uppercase;
  }
  button:focus-visible {
    outline: 3px solid var(--pero);
    outline-offset: 1px;
  }
</style>
