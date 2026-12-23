// SPDX-License-Identifier: MPL-2.0
//
// Ostré vydanie pre Android (.github/workflows/android-vydanie.yml). Bez závislostí.
//   node scripts/vydanie-android.mjs rozhodni                  je čo vydať a je všetko pripravené?
//   node scripts/vydanie-android.mjs pockaj-na-web             beží už web (a teda aj server) v tejto verzii?
//   node scripts/vydanie-android.mjs zverejni <podpísaná.apk>  jedno vydanie s oboma súbormi, alebo nič
import { createHash } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { adresaRepozitara, posledneNasadenie, spytajSaGithubu, suhrnZmien, verzieZmeny, zvysilaSa } from './nasadenie.mjs'

/** Mená súborov sú nemenné (0004): nainštalované aplikácie si pýtajú presne tieto. */
export const APK = 'Poznamkovnik-Android.apk'
export const VERZIA = 'verzia.json'
/** Podpisový kľúč má vlastné prostredie: schválenie webu ho nesprístupní a naopak. */
export const VYDANIE_ANDROIDU = { workflow: 'android-vydanie.yml', prostredie: 'release-android', krok: 'Jedno vydanie s oboma súbormi' }

/** Rovnaký výpočet ako Tauri (tauri.android.versionCode). Android prijme len vyššie číslo. */
export function cisloVerzie(verzia) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(verzia ?? '')
  if (!m) throw new Error(`Neplatná verzia ${verzia}`)
  return Number(m[1]) * 1_000_000 + Number(m[2]) * 1_000 + Number(m[3])
}

/** Najvyššie číslo zo všetkých zverejnených vydaní; aj keď vlastník označil za posledné staršie. */
export function najvyssieVydane(vydania) {
  return Math.max(0, ...vydania.filter((v) => !v.draft && /^v\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v.tag_name)).map((v) => cisloVerzie(v.tag_name.slice(1))))
}

/** @returns {{ co: 'nic' | 'vydanie', dovod: string }} */
export function rozhodniVydanie({ udalost, vetva, staraVerzia, novaVerzia, najvyssie, adresy, odtlacok, chyba }) {
  const nic = (dovod) => ({ co: 'nic', dovod })
  if (vetva !== 'refs/heads/main') return nic('Vydáva sa len z vetvy main.')
  if (udalost !== 'push' && udalost !== 'workflow_dispatch') return nic('Neznámy spôsob spustenia.')
  if (udalost === 'push' && !zvysilaSa(staraVerzia, novaVerzia)) return nic(`Číslo verzie sa nezvýšilo (${novaVerzia}), nie je čo vydať.`)
  if (cisloVerzie(novaVerzia) <= najvyssie) return nic(`Verzia ${novaVerzia} už je vydaná alebo je nižšia než posledná vydaná. Najprv treba zvýšiť číslo v package.json.`)
  if (!/^[0-9a-f]{64}$/.test(odtlacok ?? '')) return nic('V src-tauri/podpis.json ešte nie je odtlačok podpisového kľúča. Postup: docs/prevadzka/android-kluc.md')
  if (chyba) return nic(`Vydanie ešte nie je pripravené: ${chyba}. Postup: docs/prevadzka/android-kluc.md`)
  if (Object.values(adresy).some((a) => String(a).startsWith('https://') && String(a).endsWith('.invalid'))) return nic('Adresy služby ešte nie sú určené (adresy.json).')
  return { co: 'vydanie', dovod: `Verzia ${novaVerzia} pre Android.` }
}

const precitaj = (cesta) => JSON.parse(readFileSync(cesta, 'utf8'))
const sha256 = (bajty) => createHash('sha256').update(bajty).digest('hex')
const pockaj = (ms) => new Promise((ok) => setTimeout(ok, ms))

async function spustiRozhodnutie(env) {
  const { api, chyba, prostredie } = await spytajSaGithubu(env, VYDANIE_ANDROIDU.prostredie)
  const { stara, nova } = verzieZmeny()
  const odtlacok = precitaj('src-tauri/podpis.json').androidSha256
  const vysledok = rozhodniVydanie({
    udalost: env.GITHUB_EVENT_NAME, vetva: env.GITHUB_REF, staraVerzia: stara, novaVerzia: nova,
    najvyssie: najvyssieVydane((await api('releases?per_page=100')) ?? []), adresy: precitaj('adresy.json'), odtlacok, chyba,
  })
  appendFileSync(env.GITHUB_OUTPUT, `co=${vysledok.co}\nodtlacok=${odtlacok}\n`)
  console.log(vysledok.co === 'nic' ? `::notice::${vysledok.dovod}` : vysledok.dovod)
  const suhrn = [`### ${vysledok.co === 'nic' ? 'Pre Android sa nič nevydá' : 'Android čaká na schválenie'}`, '', vysledok.dovod]
  if (vysledok.co !== 'nic') suhrn.push('', '**Najprv schváľte beh Nasadenie** (web a server). Tento beh na ne po schválení ešte počká.', ...(await suhrnZmien(() => posledneNasadenie(api, VYDANIE_ANDROIDU, env), { prostredie, repo: adresaRepozitara(env) })))
  appendFileSync(env.GITHUB_STEP_SUMMARY, `${suhrn.join('\n')}\n`)
}

/** Aplikácia v telefóne nesmie predbehnúť server (0002 §7). Web sa nasadzuje až po ňom, stačí teda web. */
export async function pockajNaWeb(web, verzia, { pokusov = 60, odstup = 15_000 } = {}) {
  let videl
  for (let i = 0; i < pokusov; i++) {
    if (i > 0) await pockaj(odstup)
    try {
      const o = await fetch(`${web}/verzia.json`, { cache: 'no-store' })
      videl = o.ok ? (await o.json()).verzia : `odpoveď ${o.status}`
      if (videl === verzia) return
    } catch (e) {
      videl = e.message
    }
  }
  throw new Error(`Web ešte nebeží vo verzii ${verzia} (zistené: ${videl}). Schváľte beh Nasadenie a tento beh potom spustite znova.`)
}

/**
 * Zverejní oba súbory naraz: najprv skrytý koncept, do neho súbory, kontrola, až potom jedným krokom vydanie.
 * Pri chybe sa koncept zmaže a ľudia nič neuvidia.
 */
export async function zverejni({ apiUrl, repo, token, commit, verzia, minSdk, apk, text, verejne = 'https://github.com', odstup = 5_000 }) {
  const cislo = cisloVerzie(verzia)
  const github = async (metoda, adresa, telo, typ = 'application/json') => {
    const o = await fetch(adresa.startsWith('http') ? adresa : `${apiUrl}/repos/${repo}/${adresa}`, {
      method: metoda, body: telo === undefined || Buffer.isBuffer(telo) ? telo : JSON.stringify(telo),
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': typ },
    })
    if (!o.ok) throw new Error(`GitHub odpovedal ${o.status} na ${metoda} ${adresa.replace(/\?.*/, '')}: ${(await o.text()).slice(0, 300)}`)
    return o.status === 204 ? undefined : o.json()
  }

  const vydania = await github('GET', 'releases?per_page=100')
  // Druhý raz až tu: medzi rozhodnutím a schválením mohla vyjsť novšia verzia.
  const najvyssie = najvyssieVydane(vydania)
  if (cislo <= najvyssie) throw new Error(`Verzia ${verzia} (${cislo}) nie je vyššia než posledná vydaná (${najvyssie}). Nič sa nezverejnilo.`)
  // Zvyšok po prerušenom behu. Zverejneného vydania sa to nikdy netýka.
  for (const v of vydania) if (v.draft === true && v.tag_name === `v${verzia}`) await github('DELETE', `releases/${v.id}`)

  const popis = Buffer.from(`${JSON.stringify({ android: { verzia, cislo, velkost: apk.length, sha256: sha256(apk), minSdk } }, null, 2)}\n`)
  const subory = [[APK, apk, 'application/vnd.android.package-archive'], [VERZIA, popis, 'application/json']]
  const koncept = await github('POST', 'releases', { tag_name: `v${verzia}`, target_commitish: commit, name: `Poznámkovník ${verzia}`, body: text, draft: true, prerelease: false })
  try {
    for (const [meno, obsah, typ] of subory) await github('POST', `${koncept.upload_url.replace(/\{.*$/, '')}?name=${meno}`, obsah, typ)
    const { assets } = await github('GET', `releases/${koncept.id}`)
    const sedi = assets.length === subory.length && subory.every(([meno, obsah]) =>
      assets.some((a) => a.name === meno && a.size === obsah.length && a.state === 'uploaded' && (!a.digest || a.digest === `sha256:${sha256(obsah)}`)))
    if (!sedi) throw new Error(`Súbory v koncepte nesedia: ${assets.map((a) => `${a.name} ${a.size} ${a.state}`).join(', ')}`)
    await github('PATCH', `releases/${koncept.id}`, { draft: false, make_latest: 'true' })
  } catch (chyba) {
    // Odpoveď na posledný krok sa mohla stratiť; rozhoduje skutočný stav, nie chyba spojenia.
    const teraz = await github('GET', `releases/${koncept.id}`).catch(() => koncept)
    if (teraz.draft !== false) {
      await github('DELETE', `releases/${koncept.id}`).catch(() => console.log('::warning::Koncept vydania sa nepodarilo zmazať. Ľudia ho nevidia, pri ďalšom behu sa zmaže sám.'))
      throw new Error(`Nič sa nezverejnilo. ${chyba.message}`)
    }
  }

  // Presne tá adresa, ktorú číta aplikácia v telefóne.
  for (let i = 0; ; i++) {
    try {
      const stiahni = async (meno) => {
        const o = await fetch(`${verejne}/${repo}/releases/latest/download/${meno}`, { cache: 'no-store' })
        if (!o.ok) throw new Error(`${meno}: odpoveď ${o.status}`)
        return Buffer.from(await o.arrayBuffer())
      }
      if (!(await stiahni(VERZIA)).equals(popis)) throw new Error(`${VERZIA} má iný obsah`)
      if (sha256(await stiahni(APK)) !== sha256(apk)) throw new Error(`${APK} má iný obsah`)
      return JSON.parse(popis)
    } catch (chyba) {
      if (i >= 11) throw new Error(`Vydanie ${verzia} je zverejnené, ale verejná adresa ho ešte neponúka správne (${chyba.message}). Napíšte pomocníkovi.`)
      await pockaj(odstup)
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [co, subor] = process.argv.slice(2)
  const { env } = process
  const verzia = precitaj('package.json').version
  if (co === 'rozhodni') await spustiRozhodnutie(env)
  else if (co === 'pockaj-na-web') await pockajNaWeb(precitaj('adresy.json').web, verzia)
  else if (co === 'zverejni') {
    const vydanie = await zverejni({
      apiUrl: env.GITHUB_API_URL, repo: env.GITHUB_REPOSITORY, token: env.GITHUB_TOKEN, commit: env.GITHUB_SHA, verzia,
      minSdk: precitaj('src-tauri/tauri.conf.json').bundle.android.minSdkVersion, apk: readFileSync(subor),
      text: precitaj('app/src/texty/novinky.json')[verzia].sk.map((v) => `- ${v}`).join('\n'),
    })
    console.log(vydanie)
    appendFileSync(env.GITHUB_STEP_SUMMARY, `### Vydané: Poznámkovník ${verzia} pre Android\n`)
  } else throw new Error('neznámy krok')
}
