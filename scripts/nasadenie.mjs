// SPDX-License-Identifier: MPL-2.0
//
// Pomocné kroky pracovného toku nasadenia (0004, Nasadenie). Bez závislostí.
//   node scripts/nasadenie.mjs rozhodni        čo sa má nasadiť a či je všetko pripravené
//   node scripts/nasadenie.mjs over <adresa> <povolený pôvod>    odpovedá server zostavený z commitu GITHUB_SHA?
//   node scripts/nasadenie.mjs over-web <adresa> <zostava>       dostane zariadenie presne to, čo sa zostavilo?
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { VZORKY } from './kontrola-vzoriek.mjs'
import { vypisSkupin, zmenySposobu } from './kontrola-zmien.mjs'

const cislaVerzie = (v) => {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v ?? '')
  return m ? m.slice(1).map(Number) : undefined
}
/** Verzia sa zvýšila. Nečitateľná alebo nižšia verzia nič nespustí. */
export function zvysilaSa(stara, nova) {
  const [a, b] = [cislaVerzie(stara), cislaVerzie(nova)]
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return b[i] > a[i]
  return false
}

/**
 * Prostredie s kľúčom musí mať povinného schvaľovateľa a pustiť len vetvu main. Chýbajúce prostredie
 * by si GitHub pri behu založil sám a bez ochrany, preto sa overuje skôr, než sa naň niečo odvolá.
 * @returns {string | undefined} čo chýba
 */
export function chybaProstredia(prostredie, vetvy, meno = 'release') {
  if (!prostredie) return `prostredie ${meno} ešte neexistuje`
  const schvalovatelia = prostredie.protection_rules?.find((p) => p.type === 'required_reviewers')?.reviewers ?? []
  if (schvalovatelia.length === 0) return `prostredie ${meno} nemá povinného schvaľovateľa`
  if (!prostredie.deployment_branch_policy?.custom_branch_policies) return `prostredie ${meno} nie je obmedzené na vetvu main`
  if (vetvy?.length !== 1 || vetvy[0].name !== 'main' || (vetvy[0].type ?? 'branch') !== 'branch') return `prostredie ${meno} smie povoliť len vetvu main`
  // Dokumentácia toto pole v odpovedi neuvádza; ak ho GitHub nepošle, súhrn behu na to upozorní.
  if (prostredie.can_admins_bypass === true) return `prostredie ${meno} dovoľuje správcovi schválenie obísť`
  return undefined
}

const RUCNE = 'Prvé ostré vydanie sa spúšťa ručne, až po skúške zámku: Run workflow → vydanie (docs/prevadzka/navod-vlastnik.md, časť G).'

/**
 * @param volby `prve` = ešte nič schválené a dokončené vonku nie je
 * @returns {{ co: 'nic' | 'skuska' | 'vydanie', dovod: string }}
 */
export function rozhodni({ udalost, vetva, ziadane, staraVerzia, novaVerzia, adresy, chyba, maVzorku = true, prve = false }) {
  const nic = (dovod) => ({ co: 'nic', dovod })
  if (vetva !== 'refs/heads/main') return nic('Nasadzuje sa len z vetvy main.')
  if (udalost === 'push') {
    if (!zvysilaSa(staraVerzia, novaVerzia)) return nic(`Číslo verzie sa nezvýšilo (${novaVerzia}), nie je čo nasadiť. ${prve ? RUCNE : ''}`.trim())
  } else if (udalost !== 'workflow_dispatch') return nic('Neznámy spôsob spustenia.')
  if (chyba) return nic(`Nasadenie ešte nie je pripravené: ${chyba}. Postup: docs/prevadzka/navod-vlastnik.md`)
  if (udalost === 'workflow_dispatch' && ziadane === 'skuska') return { co: 'skuska', dovod: 'Skúšobný program jurisdikcie EÚ.' }
  if (udalost === 'workflow_dispatch' && ziadane !== 'vydanie') return nic('Neznáma voľba.')
  if (Object.values(adresy).some((a) => String(a).startsWith('https://') && String(a).endsWith('.invalid'))) {
    return nic('Adresy služby ešte nie sú určené (adresy.json). Najprv treba vlastnú doménu.')
  }
  // Bez vzorky by ďalšia verzia nevedela overiť, že dáta tejto otvorí (docs/testy-jadra.md, S7).
  if (!maVzorku) return nic(`Chýba vzorka dát verzie ${novaVerzia}. Vyrobí ju node scripts/nova-vzorka.mjs.`)
  // Skôr než prvé ostré vydanie má prebehnúť skúška zámku na skúšobnom behu. Samo sa preto nikdy nepripraví.
  if (udalost === 'push' && prve) return nic(RUCNE)
  return { co: 'vydanie', dovod: `Verzia ${novaVerzia}.` }
}

/** Čítanie z API GitHubu a stav prostredia s kľúčom; spoločné pre nasadenie aj vydanie pre Android. */
export async function spytajSaGithubu(env, meno = 'release') {
  const api = async (cesta) => {
    const o = await fetch(`${env.GITHUB_API_URL}/repos/${env.GITHUB_REPOSITORY}/${cesta}`, {
      headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
    })
    if (o.status === 404) return undefined
    if (!o.ok) throw new Error(`GitHub odpovedal ${o.status} na ${cesta}`)
    return o.json()
  }
  const prostredie = await api(`environments/${meno}`)
  const vetvy = prostredie && (await api(`environments/${meno}/deployment-branch-policies`))?.branch_policies
  return { api, prostredie, chyba: chybaProstredia(prostredie, vetvy, meno) }
}

const git = (koren, ...a) => execFileSync('git', ['-C', koren, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/** Verzia pred poslednou zmenou vetvy a po nej; podľa nej sa beh spustí. Na to, čo je vonku, odpovie `posledneNasadenie`. */
export function verzieZmeny(koren = '.') {
  const nova = JSON.parse(readFileSync(`${koren}/package.json`, 'utf8')).version
  let stara
  try {
    stara = JSON.parse(git(koren, 'show', 'HEAD^1:package.json')).version
  } catch {
    // Prvý commit alebo repozitár, ktorý ešte package.json nemal.
    stara = '0.0.0'
  }
  return { stara, nova }
}

/** Kroky, po ktorých je nová verzia naozaj vonku. Ich mená vo workflowoch stráži test. */
export const NASADENIE_WEBU = { workflow: 'nasadenie.yml', prostredie: 'release', krok: '3. Webová aplikácia' }

/**
 * Čo je naozaj vonku: commit posledného behu z vetvy main, ktorý vlastník schválil a v ktorom prešiel krok nasadenia.
 * Beh bez schválenia, len skúšobný ani nedokončený sa neráta. Predošlý commit vetvy o tom nehovorí nič: medzi dvoma
 * vydaniami môže byť viac žiadostí.
 * @returns {Promise<{ commit: string, kedy: string } | undefined>} `undefined` = žiadny taký beh
 */
export async function posledneNasadenie(api, { workflow, prostredie, krok }, { GITHUB_REPOSITORY, GITHUB_RUN_ID }) {
  for (let strana = 1; strana <= 5; strana++) {
    const behy = (await api(`actions/workflows/${workflow}/runs?branch=main&status=success&per_page=100&page=${strana}`))?.workflow_runs ?? []
    for (const b of behy) {
      // Vetvu „main“ má aj cudzia kópia repozitára, preto sa pozerá aj na repozitár a spôsob spustenia.
      if (String(b.id) === String(GITHUB_RUN_ID) || b.head_branch !== 'main' || b.head_repository?.full_name !== GITHUB_REPOSITORY) continue
      if (b.event !== 'push' && b.event !== 'workflow_dispatch') continue
      const ulohy = (await api(`actions/runs/${b.id}/jobs?per_page=100`))?.jobs ?? []
      if (!ulohy.some((u) => u.conclusion === 'success' && u.steps?.some((k) => k.name === krok && k.conclusion === 'success'))) continue
      const schvalenia = (await api(`actions/runs/${b.id}/approvals`)) ?? []
      if (schvalenia.some((s) => s.state === 'approved' && s.environments?.some((p) => p.name === prostredie))) return { commit: b.head_sha, kedy: b.created_at }
    }
    if (behy.length < 100) return undefined
  }
  return undefined
}

/** Výsledok otázky na GitHub sa použije viackrát, pýta sa raz. */
const raz = (f) => { let v; return () => (v ??= f()) }

/** Správa commitu je cudzí text; v súhrne nesmie vyzerať ako jeho vlastná veta. */
const obycajne = (text) => text.replace(/[\\`*_{}[\]<>#|~]/g, '\\$&')

/**
 * Riadky súhrnu, podľa ktorých sa vlastník rozhoduje. „Nemení sa“ smie napísať, len keď to porovnal so stavom, ktorý
 * je naozaj vonku. Čo sa zistiť nedá, je zmena.
 * @param zisti vráti posledné nasadenie; chyba aj nič znamenajú „neviem“
 * @param volby `mimo` = cesty, ktorých sa tento beh netýka; `repo` = adresa repozitára na odkaz s porovnaním
 */
export async function suhrnZmien(zisti, { koren = '.', prostredie, mimo, repo } = {}) {
  const coStym = `Čo s tým: [„Keď súhrn varuje“](${repo ?? ''}/blob/main/docs/prevadzka/vydanie.md#keď-súhrn-varuje).`
  if (prostredie && prostredie.can_admins_bypass === undefined) console.log('::notice::GitHub neprezradil, či správca smie schválenie obísť. Skontrolujte to v nastavení prostredia (návod, časť B, krok 6).')
  const popisy = (rozsah) => git(koren, 'log', '--no-merges', '--format=%s', '-n', '31', rozsah).split('\n').filter(Boolean).map((z) => `- ${obycajne(z)}`)
  const neviem = (preco) => {
    console.log(`::warning::Nedá sa povedať, či sa zmenil spôsob nasadenia: ${preco}`)
    return ['', `**Pozor, neviem povedať, či sa zmenil spôsob kontroly alebo nasadenia.** ${preco} Berte to, akoby sa zmenil. Pri úplne prvom vydaní je to v poriadku. ${coStym}`,
      '', `[Zmeny vo vetve main na GitHube](${repo ?? ''}/commits/main)`,
      '', 'Posledné zmeny vo vetve (nemusia byť všetky, ktoré sa nasadia):', '', ...popisy('HEAD').slice(0, 30)]
  }
  let vonku
  try {
    vonku = await zisti()
  } catch (e) {
    return neviem(`Posledné nasadenie sa nedalo zistiť (${obycajne(e.message)}).`)
  }
  if (!vonku) return neviem('Nenašlo sa žiadne schválené a dokončené nasadenie, s ktorým by sa dalo porovnať.')
  let sposob
  let zmeny
  let verzia
  try {
    if (!/^[0-9a-f]{40}$/.test(vonku.commit)) throw new Error('zlý commit')
    sposob = zmenySposobu(koren, vonku.commit).filter((c) => !mimo?.test(c))
    zmeny = popisy(`${vonku.commit}..HEAD`)
    verzia = JSON.parse(git(koren, 'show', `${vonku.commit}:package.json`)).version
  } catch {
    return neviem(`Stav, ktorý je teraz vonku (${obycajne(String(vonku.commit).slice(0, 12))}), v repozitári chýba.`)
  }
  const odkedy = `od poslednej schválenej verzie ${verzia} (\`${vonku.commit.slice(0, 12)}\`, ${new Date(vonku.kedy).toLocaleDateString('sk', { timeZone: 'Europe/Bratislava' })})`
  if (sposob.length) console.log(`::warning::Zmenil sa spôsob kontroly alebo nasadenia ${odkedy.replaceAll('`', '')}. Prečítajte si súhrn behu.`)
  return [
    '', ...(sposob.length
      ? [`**Pozor, ${odkedy} sa zmenil aj spôsob kontroly, zostavenia alebo nasadenia:**`, '', ...vypisSkupin(sposob), '', coStym]
      : [`Spôsob kontroly, zostavenia a nasadenia sa ${odkedy} nemení.`]),
    // Vždy, aj keď sa nič nemení: porovnanie píše GitHub, nie skript, ktorý je sám súčasťou repozitára.
    '', `[Porovnanie na GitHube](${repo ?? ''}/compare/${vonku.commit}...${git(koren, 'rev-parse', 'HEAD')}): všetky zmenené súbory, nezávisle od tohto súhrnu.`,
    '', 'Zmeny:', '', ...zmeny.slice(0, 30), ...(zmeny.length > 30 ? ['- a ďalšie, spolu ich je viac než 30'] : []),
  ]
}

export const adresaRepozitara = (env) => `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}`

async function spustiRozhodnutie(env) {
  const { api, chyba, prostredie } = await spytajSaGithubu(env)
  const { stara, nova } = verzieZmeny()
  const vonku = raz(() => posledneNasadenie(api, NASADENIE_WEBU, env))
  // Keď GitHub neodpovie, nevie sa to; súhrn na to upozorní a rozhodne vlastník.
  const prve = (await vonku().catch(() => null)) === undefined
  const vysledok = rozhodni({
    udalost: env.GITHUB_EVENT_NAME, vetva: env.GITHUB_REF, ziadane: env.ZIADANE, staraVerzia: stara, novaVerzia: nova,
    adresy: JSON.parse(readFileSync('adresy.json', 'utf8')), chyba, maVzorku: existsSync(`${VZORKY}${nova}/zaklad.json`), prve,
  })
  appendFileSync(env.GITHUB_OUTPUT, `co=${vysledok.co}\nstranka=${existsSync('obsah/stranka/index.html') ? 'ano' : 'nie'}\n`)
  console.log(vysledok.co === 'nic' ? `::notice::${vysledok.dovod}` : vysledok.dovod)
  const suhrn = [`### ${vysledok.co === 'nic' ? 'Nič sa nenasadí' : 'Čaká na schválenie'}`, '', vysledok.dovod]
  if (vysledok.co !== 'nic') suhrn.push(...(await suhrnZmien(vonku, { prostredie, mimo: /^src-tauri\//, repo: adresaRepozitara(env) })))
  appendFileSync(env.GITHUB_STEP_SUMMARY, `${suhrn.join('\n')}\n`)
}

/**
 * Nová adresa na vlastnej doméne začne odpovedať, až keď Cloudflare vystaví certifikát; pri prvom vydaní to môže trvať
 * minúty. Dovtedy sa spojenie ani nenadviaže. Akákoľvek odpoveď stačí, obsah sa overuje potom.
 */
export async function pockajNaAdresu(adresa, { najviac = 600_000, odstup = 5_000 } = {}) {
  for (const zaciatok = Date.now(); ; ) {
    try {
      return void (await fetch(adresa, { method: 'HEAD', redirect: 'manual', cache: 'no-store' }))
    } catch (e) {
      if (Date.now() - zaciatok >= najviac) throw new Error(`${adresa} neodpovedá ani po ${Math.round(najviac / 60_000)} minútach (${e.cause?.code ?? e.message}). Pozrite, či je doména v účte aktívna; beh sa potom dá spustiť znova.`)
      await new Promise((ok) => setTimeout(ok, odstup))
    }
  }
}

/** Cookies a hlavičky, ktorými prehliadač hlási návštevy a chyby mimo aplikácie. Naše nie sú; vie ich pridať Cloudflare podľa nastavenia domény. */
const HLASIA = ['set-cookie', 'nel', 'report-to', 'reporting-endpoints', 'content-security-policy-report-only']
/** Meranie návštevnosti a overovanie návštevníkov, ktoré Cloudflare vie vložiť do stránky. */
const VLOZENE = ['cloudflareinsights.com', '/cdn-cgi/']
/**
 * Ľuďom sľubujeme, že nič nemeriame a cookies nemáme. Číta sa len odpoveď, ktorú si overenie aj tak pýta.
 * @returns {string | undefined} čo je v odpovedi navyše
 */
export function sledovanie(hlavicky, telo) {
  const pridana = HLASIA.find((h) => hlavicky.has(h))
  if (pridana) return `hlavička ${pridana}`
  const vlozene = telo && /\btext\/html\b/.test(hlavicky.get('content-type') ?? '') && VLOZENE.find((v) => telo.includes(v))
  return vlozene ? `odkaz na ${vlozene} v stránke` : undefined
}
const COSTYM_SLEDOVANIE = 'Mení to len nastavenie domény v Cloudflare; čo vypnúť, je v docs/prevadzka/navod-vlastnik.md, časť A2, krok 4. Beh potom spustite znova.'

/**
 * Skutočné spojenie: server musí byť z commitu `zostava`, poslať výzvu a priestor s náhodným Id nesmie existovať.
 * Nič sa nezapíše.
 */
export async function overServer(adresa, povod, zostava, pokusov = 20) {
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('')
  const pytaj = async (cesta, hlavicky) => {
    const o = await fetch(adresa + cesta, { headers: hlavicky, cache: 'no-store' })
    const navyse = sledovanie(o.headers)
    if (navyse) throw new Error(`Na ${adresa} je v odpovedi navyše ${navyse}, ktorou by sa hlásili návštevy. Ďalej sa nenasadzuje. ${COSTYM_SLEDOVANIE}`)
    return o
  }
  const stav = async (hlavicky) => (await pytaj(`/s/${id}`, hlavicky)).status
  let posledna
  for (let i = 0; i < pokusov; i++) {
    // Po serveroch Cloudflare sa nová verzia rozchádza niekoľko sekúnd.
    if (i > 0) await new Promise((ok) => setTimeout(ok, 3_000))
    try {
      const [dobry, cudzi] = [await stav({ origin: povod }), await stav({ origin: 'https://cudzi.example' })]
      const bezi = await pytaj('/verzia', { origin: povod }).then((o) => (o.ok ? o.json() : { zostava: `odpoveď ${o.status}` }))
      // Predošlá verzia odpovedá rovnako, len z iného commitu; po serveroch Cloudflare sa nová rozchádza niekoľko sekúnd.
      if (bezi.zostava !== zostava) throw new Error(`na ${adresa} ešte nebeží nová verzia servera (${zostava}), ale ${bezi.zostava}`)
      if (dobry !== 426 || cudzi !== 403) throw new Error(`server odpovedal ${dobry} a ${cudzi}, malo byť 426 a 403`)
      const v = await vyzva(`${adresa.replace('https:', 'wss:').replace('http:', 'ws:')}/s/${id}`, povod)
      if (v.typ !== 65 || v.hlavicka.generacia !== null) throw new Error(`server neposlal očakávanú výzvu (správa ${v.typ}${v.hlavicka.kod ? `, ${v.hlavicka.kod}` : ''})`)
      return `protokol ${v.hlavicka.protokol_min} až ${v.hlavicka.protokol_max}, aplikácia od ${v.hlavicka.aplikacia_min}`
    } catch (e) {
      posledna = e
    }
  }
  throw posledna
}

function vyzva(adresa, povod) {
  return new Promise((ok, zle) => {
    const ws = new WebSocket(adresa, { headers: { origin: povod } })
    ws.binaryType = 'arraybuffer'
    const cas = setTimeout(() => { ws.close(); zle(new Error('výzva neprišla do 10 sekúnd')) }, 10_000)
    ws.addEventListener('error', () => { clearTimeout(cas); zle(new Error('spojenie sa neotvorilo')) })
    ws.addEventListener('message', ({ data }) => {
      clearTimeout(cas)
      ws.close()
      const b = new Uint8Array(data)
      const dlzka = new DataView(data).getUint32(1)
      ok({ typ: b[0], hlavicka: JSON.parse(new TextDecoder().decode(b.subarray(5, 5 + dlzka))) })
    })
  })
}

const sha256 = (bajty) => createHash('sha256').update(bajty).digest('hex')

/** Pravidlá zo súboru `_headers`: dvojice vzor cesty a jeho hlavičky. */
function pravidlaHlaviciek(text) {
  const von = []
  for (const r of text.split('\n').filter((x) => x.trim() !== '' && !x.trimStart().startsWith('#'))) {
    if (!/^\s/.test(r)) von.push([new RegExp(`^${r.trim().split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`), []])
    else von.at(-1)[1].push([r.slice(0, r.indexOf(':')).trim().toLowerCase(), r.slice(r.indexOf(':') + 1).trim()])
  }
  return von
}

/**
 * Podáva server presne to, čo sa zostavilo? Zariadenia si novú verziu vezmú len vtedy, keď každý súbor sedí s odtlačkom
 * v pomocnom skripte (app/zostavenie/sw.js). Keby nesedel, nikto by sa neaktualizoval a nikto by sa to nedozvedel.
 * Overia sa aj hlavičky zo súboru `_headers`; bez nich by stránka fungovala, ale bez ochrany. A že nikto nepridal nič,
 * čím by sa hlásili návštevy (`sledovanie`).
 */
export async function overWeb(adresa, zostava, { pokusov = 20, odstup = 3_000 } = {}) {
  const subory = readdirSync(zostava, { recursive: true, withFileTypes: true }).filter((s) => s.isFile())
    .map((s) => `/${relative(zostava, join(s.parentPath, s.name)).replaceAll('\\', '/')}`).filter((c) => c !== '/_headers')
  const obsah = (cesta) => readFileSync(join(zostava, cesta))
  const pravidla = pravidlaHlaviciek(obsah('/_headers').toString())
  const hlavicky = (cesta) => pravidla.filter(([vzor]) => vzor.test(cesta)).flatMap(([, h]) => h)
  if (!hlavicky('/').some(([meno]) => meno === 'content-security-policy')) throw new Error('V zostave chýba ochranná hlavička content-security-policy.')
  const maByt = new Map(subory.map((c) => [c.replace(/\/index\.html$/, '/'), sha256(obsah(c))]))
  if (subory.includes('/sw.js')) {
    // To isté, čo si pri sťahovaní overí zariadenie. „/“ sa posudzuje rovnako ako tam, podľa textov, ktoré musí mať.
    const skript = obsah('/sw.js').toString()
    const [stale, naVyziadanie] = ['SUBORY', 'NA_VYZIADANIE'].map((m) => JSON.parse(new RegExp(`^const ${m} = (\\{.*\\})$`, 'm').exec(skript)[1]))
    for (const [cesta, ma] of Object.entries({ ...stale, ...naVyziadanie })) {
      if (cesta !== '/' && maByt.get(cesta) !== ma) throw new Error(`Pomocný skript čaká pri ${cesta} iný obsah, než je v zostave.`)
    }
    maByt.set('/', stale['/'])
  }
  /** Podľa poslednej odpovede na každú cestu. */
  const navyse = new Map()
  const sedi = async (cesta, ma) => {
    const o = await fetch(adresa + encodeURI(cesta), { cache: 'no-store' })
    if (!o.ok) return `odpoveď ${o.status}`
    const prislo = Buffer.from(await o.arrayBuffer())
    navyse.set(cesta, sledovanie(o.headers, prislo))
    if (!(Array.isArray(ma) ? ma.every((t) => prislo.includes(t)) : sha256(prislo) === ma)) return 'iný obsah'
    const ina = hlavicky(cesta).find(([meno, hodnota]) => o.headers.get(meno) !== hodnota)
    return ina && `hlavička ${ina[0]} ${o.headers.has(ina[0]) ? 'je iná' : 'chýba'}`
  }
  let zle = [...maByt.keys()].map((c) => [c, ''])
  for (let i = 0; i < pokusov && zle.length > 0; i++) {
    // Nová zostava sa po serveroch Cloudflare rozchádza niekoľko sekúnd.
    if (i > 0) await new Promise((ok) => setTimeout(ok, odstup))
    const rad = zle.map(([c]) => c)
    zle = []
    const robotnik = async () => {
      for (let c = rad.shift(); c; c = rad.shift()) {
        const preco = await sedi(c, maByt.get(c)).catch((e) => e.message)
        if (preco) zle.push([c, preco])
      }
    }
    await Promise.all(Array.from({ length: 8 }, robotnik))
  }
  if (zle.length > 0) {
    throw new Error(`${zle.length} súborov z ${maByt.size} na ${adresa} nesedí so zostavou: ${zle.slice(0, 5).map(([c, p]) => `${c} (${p})`).join(', ')}. Ľudia ostávajú na doterajšej verzii.`)
  }
  const sleduje = [...navyse].filter(([, co]) => co)
  if (sleduje.length > 0) {
    throw new Error(`Na ${adresa} je v odpovedi navyše ${sleduje[0][1]} (${sleduje[0][0]}, spolu ${sleduje.length} z ${maByt.size} súborov), čím by sa hlásili návštevy. Nová verzia je vonku a funguje. ${COSTYM_SLEDOVANIE}`)
  }
  return maByt.size
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [co, adresa, povod] = process.argv.slice(2)
  if (co === 'over' || co === 'over-web') await pockajNaAdresu(adresa)
  if (co === 'rozhodni') await spustiRozhodnutie(process.env)
  else if (co === 'over') {
    const { GITHUB_SHA } = process.env
    if (!GITHUB_SHA) throw new Error('Chýba GITHUB_SHA, nedá sa overiť, či beží nová verzia.')
    console.log(`✓ ${adresa}: commit ${GITHUB_SHA.slice(0, 12)}, ${await overServer(adresa, povod, GITHUB_SHA)}`)
  }
  else if (co === 'over-web') console.log(`✓ ${adresa}: ${await overWeb(adresa, povod)} súborov sedí so zostavou, bez cookies a hlásenia návštev`)
  else throw new Error('neznámy krok')
}
