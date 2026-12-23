// SPDX-License-Identifier: MPL-2.0
//
// Pomocné kroky pracovného toku nasadenia (0004, Nasadenie). Bez závislostí.
//   node scripts/nasadenie.mjs rozhodni        čo sa má nasadiť a či je všetko pripravené
//   node scripts/nasadenie.mjs over <adresa> <povolený pôvod>    odpovedá nasadený server?
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { VZORKY } from './kontrola-vzoriek.mjs'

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
 * Prostredie `release` musí mať povinného schvaľovateľa a pustiť len vetvu main. Chýbajúce prostredie
 * by si GitHub pri behu založil sám a bez ochrany, preto sa overuje skôr, než sa naň niečo odvolá.
 * @returns {string | undefined} čo chýba
 */
export function chybaProstredia(prostredie, vetvy) {
  if (!prostredie) return 'prostredie release ešte neexistuje'
  const schvalovatelia = prostredie.protection_rules?.find((p) => p.type === 'required_reviewers')?.reviewers ?? []
  if (schvalovatelia.length === 0) return 'prostredie release nemá povinného schvaľovateľa'
  if (!prostredie.deployment_branch_policy?.custom_branch_policies) return 'prostredie release nie je obmedzené na vetvu main'
  if (vetvy?.length !== 1 || vetvy[0].name !== 'main' || (vetvy[0].type ?? 'branch') !== 'branch') return 'prostredie release smie povoliť len vetvu main'
  // Dokumentácia toto pole v odpovedi neuvádza; ak ho GitHub nepošle, súhrn behu na to upozorní.
  if (prostredie.can_admins_bypass === true) return 'prostredie release dovoľuje správcovi schválenie obísť'
  return undefined
}

/** @returns {{ co: 'nic' | 'skuska' | 'vydanie', dovod: string }} */
export function rozhodni({ udalost, vetva, ziadane, staraVerzia, novaVerzia, adresy, chyba, maVzorku = true }) {
  const nic = (dovod) => ({ co: 'nic', dovod })
  if (vetva !== 'refs/heads/main') return nic('Nasadzuje sa len z vetvy main.')
  if (udalost === 'push') {
    if (!zvysilaSa(staraVerzia, novaVerzia)) return nic(`Číslo verzie sa nezvýšilo (${novaVerzia}), nie je čo nasadiť.`)
  } else if (udalost !== 'workflow_dispatch') return nic('Neznámy spôsob spustenia.')
  if (chyba) return nic(`Nasadenie ešte nie je pripravené: ${chyba}. Postup: docs/prevadzka/navod-vlastnik.md`)
  if (udalost === 'workflow_dispatch' && ziadane === 'skuska') return { co: 'skuska', dovod: 'Skúšobný program jurisdikcie EÚ.' }
  if (udalost === 'workflow_dispatch' && ziadane !== 'vydanie') return nic('Neznáma voľba.')
  if (Object.values(adresy).some((a) => String(a).startsWith('https://') && String(a).endsWith('.invalid'))) {
    return nic('Adresy služby ešte nie sú určené (adresy.json). Najprv treba podadresu účtu Cloudflare.')
  }
  // Bez vzorky by ďalšia verzia nevedela overiť, že dáta tejto otvorí (docs/testy-jadra.md, S7).
  if (!maVzorku) return nic(`Chýba vzorka dát verzie ${novaVerzia}. Vyrobí ju node scripts/nova-vzorka.mjs.`)
  return { co: 'vydanie', dovod: `Verzia ${novaVerzia}.` }
}

/** Čítanie z API GitHubu a stav prostredia `release`; spoločné pre nasadenie aj vydanie pre Android. */
export async function spytajSaGithubu(env) {
  const api = async (cesta) => {
    const o = await fetch(`${env.GITHUB_API_URL}/repos/${env.GITHUB_REPOSITORY}/${cesta}`, {
      headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
    })
    if (o.status === 404) return undefined
    if (!o.ok) throw new Error(`GitHub odpovedal ${o.status} na ${cesta}`)
    return o.json()
  }
  const prostredie = await api('environments/release')
  const vetvy = prostredie && (await api('environments/release/deployment-branch-policies'))?.branch_policies
  return { api, prostredie, chyba: chybaProstredia(prostredie, vetvy) }
}

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()

/** Verzia pred poslednou zmenou vetvy a po nej. */
export function verzieZmeny() {
  const nova = JSON.parse(readFileSync('package.json', 'utf8')).version
  let stara
  let pred
  try {
    pred = git('rev-parse', '--verify', 'HEAD^1')
    stara = JSON.parse(git('show', `${pred}:package.json`)).version
  } catch {
    // Prvý commit alebo repozitár, ktorý ešte package.json nemal.
    stara = '0.0.0'
  }
  return { stara, nova, pred }
}

/** Riadky súhrnu, podľa ktorých sa vlastník rozhoduje. */
export function suhrnZmien(pred, prostredie) {
  if (prostredie && prostredie.can_admins_bypass === undefined) console.log('::notice::GitHub neprezradil, či správca smie schválenie obísť. Skontrolujte to v nastavení prostredia release (návod, časť B, krok 6).')
  if (!pred) return []
  const citlive = git('diff', '--name-only', pred, 'HEAD', '--', '.github', 'scripts', 'packages/nasadenie').split('\n').filter(Boolean)
  return [
    '', citlive.length ? `**Pozor, mení sa aj spôsob kontroly alebo nasadenia:** ${citlive.map((c) => `\`${c}\``).join(', ')}` : 'Spôsob kontroly a nasadenia sa nemení.',
    '', 'Zmeny:', ...git('log', '--no-merges', '--format=- %s', '-n', '30', `${pred}..HEAD`).split('\n'),
  ]
}

async function spustiRozhodnutie(env) {
  const { chyba, prostredie } = await spytajSaGithubu(env)
  const { stara, nova, pred } = verzieZmeny()
  const vysledok = rozhodni({
    udalost: env.GITHUB_EVENT_NAME, vetva: env.GITHUB_REF, ziadane: env.ZIADANE, staraVerzia: stara, novaVerzia: nova,
    adresy: JSON.parse(readFileSync('adresy.json', 'utf8')), chyba, maVzorku: existsSync(`${VZORKY}${nova}/zaklad.json`),
  })
  appendFileSync(env.GITHUB_OUTPUT, `co=${vysledok.co}\nstranka=${existsSync('obsah/stranka/index.html') ? 'ano' : 'nie'}\n`)
  console.log(vysledok.co === 'nic' ? `::notice::${vysledok.dovod}` : vysledok.dovod)
  const suhrn = [`### ${vysledok.co === 'nic' ? 'Nič sa nenasadí' : 'Čaká na schválenie'}`, '', vysledok.dovod]
  if (vysledok.co !== 'nic') suhrn.push(...suhrnZmien(pred, prostredie))
  appendFileSync(env.GITHUB_STEP_SUMMARY, `${suhrn.join('\n')}\n`)
}

/** Skutočné spojenie: server musí poslať výzvu a priestor s náhodným Id nesmie existovať. Nič sa nezapíše. */
export async function overServer(adresa, povod, pokusov = 10) {
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('')
  const stav = async (hlavicky) => (await fetch(`${adresa}/s/${id}`, { headers: hlavicky })).status
  let posledna
  for (let i = 0; i < pokusov; i++) {
    // Nová adresa na workers.dev začne odpovedať až po chvíli.
    if (i > 0) await new Promise((ok) => setTimeout(ok, 3_000))
    try {
      const [dobry, cudzi] = [await stav({ origin: povod }), await stav({ origin: 'https://cudzi.example' })]
      if (dobry !== 426 || cudzi !== 403) throw new Error(`server odpovedal ${dobry} a ${cudzi}, malo byť 426 a 403`)
      const v = await vyzva(`${adresa.replace('https:', 'wss:').replace('http:', 'ws:')}/s/${id}`, povod)
      if (v.typ !== 65 || v.hlavicka.generacia !== null) throw new Error('server neposlal očakávanú výzvu')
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [co, adresa, povod] = process.argv.slice(2)
  if (co === 'rozhodni') await spustiRozhodnutie(process.env)
  else if (co === 'over') console.log(`✓ ${adresa}: ${await overServer(adresa, povod)}`)
  else throw new Error('neznámy krok')
}
