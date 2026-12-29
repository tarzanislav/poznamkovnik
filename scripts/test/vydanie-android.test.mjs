// SPDX-License-Identifier: MPL-2.0
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { cisloVerzie, najvyssieVydane, overWindows, pockajNaWeb, podpisWindows, rozhodniVydanie, textWindows, zverejni } from '../vydanie-android.mjs'

const koren = new URL('../../', import.meta.url)
const APK = Buffer.from('nie je to APK, len bajty na skúšku')
const sha = (b) => createHash('sha256').update(b).digest('hex')
const REPO = 'niekto/poznamkovnik'

/** Kľúč ako z podpisovy-kluc.ps1: súbor .p12 so staršími šiframi, aké používa Windows. */
const praca = mkdtempSync(join(tmpdir(), 'vydanie-'))
afterAll(() => rmSync(praca, { recursive: true }))
const openssl = (...a) => execFileSync('openssl', a, { cwd: praca, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'k.pem', '-out', 'c.pem', '-subj', '/CN=Poznamkovnik', '-days', '2', '-sha256')
openssl('pkcs12', '-export', '-legacy', '-certpbe', 'PBE-SHA1-RC2-40', '-keypbe', 'PBE-SHA1-3DES', '-inkey', 'k.pem', '-in', 'c.pem', '-out', 'kluc.p12', '-passout', 'pass:heslo z testu')
const PEM = readFileSync(join(praca, 'c.pem'), 'utf8') + readFileSync(join(praca, 'k.pem'), 'utf8')
const EXE = Buffer.from('nie je to inštalátor, len bajty na skúšku')
const WINDOWS = podpisWindows(PEM, '0.2.0', EXE)
const ODTLACOK = sha(Buffer.from(WINDOWS.certifikat, 'base64'))

/** Náhrada GitHubu v pamäti: vydania, koncepty, súbory a verejná adresa posledného vydania. */
let zastav
afterEach(() => zastav?.())
async function github({ vydania = [], pokaz = () => undefined } = {}) {
  const stav = { vydania: vydania.map((v, i) => ({ id: i + 1, assets: [], ...v })), volania: [] }
  let dalsie = 100
  const server = createServer(async (poziadavka, odpoved) => {
    const kusy = []
    for await (const k of poziadavka) kusy.push(k)
    const telo = Buffer.concat(kusy)
    const { pathname, searchParams } = new URL(poziadavka.url, 'http://x')
    const volanie = `${poziadavka.method} ${pathname.replace(`/repos/${REPO}`, '')}${searchParams.get('name') ? ` ${searchParams.get('name')}` : ''}`
    stav.volania.push(volanie)
    const posli = (kod, obsah) => { odpoved.writeHead(kod); odpoved.end(obsah === undefined || Buffer.isBuffer(obsah) ? obsah : JSON.stringify(obsah)) }
    const zasah = pokaz(volanie, stav)
    if (zasah === 'odpoj') return poziadavka.socket.destroy()
    if (zasah === 500) return posli(500, { message: 'pokazené' })

    const verejne = /^\/niekto\/poznamkovnik\/releases\/latest\/download\/(.+)$/.exec(pathname)
    if (verejne) {
      const obsah = stav.vydania.find((v) => v.latest)?.assets.find((a) => a.name === verejne[1])?.obsah
      return obsah ? posli(200, obsah) : posli(404)
    }
    if (poziadavka.headers.authorization !== 'Bearer t') return posli(401, {})
    const cislo = Number(/\/releases\/(\d+)/.exec(pathname)?.[1])
    const vydanie = stav.vydania.find((v) => v.id === cislo)
    const von = (v) => ({ ...v, upload_url: `${adresa}/repos/${REPO}/releases/${v.id}/assets{?name,label}`, assets: v.assets.map(({ obsah, ...a }) => a) })
    if (volanie === 'GET /releases') return posli(200, stav.vydania.map(von))
    if (volanie === 'POST /releases') {
      const v = { id: dalsie++, assets: [], ...JSON.parse(telo) }
      stav.vydania.unshift(v)
      return posli(201, von(v))
    }
    if (!vydanie) return posli(404, {})
    if (poziadavka.method === 'POST') {
      const obsah = zasah === 'skrat' ? telo.subarray(0, 5) : telo
      vydanie.assets.push({ name: searchParams.get('name'), size: obsah.length, state: 'uploaded', digest: `sha256:${sha(obsah)}`, obsah })
      return posli(201, {})
    }
    if (poziadavka.method === 'DELETE') { stav.vydania = stav.vydania.filter((v) => v !== vydanie); return posli(204) }
    if (poziadavka.method === 'PATCH') {
      const zmena = JSON.parse(telo)
      vydanie.draft = zmena.draft
      if (zmena.make_latest === 'true') { for (const v of stav.vydania) v.latest = false; vydanie.latest = true }
      if (zasah === 'strat odpoved') return poziadavka.socket.destroy()
    }
    return posli(200, von(vydanie))
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  const adresa = `http://127.0.0.1:${server.address().port}`
  zastav = () => { server.closeAllConnections(); server.close() }
  const vydaj = (navyse = {}) => zverejni({ apiUrl: adresa, repo: REPO, token: 't', commit: 'c'.repeat(40), verzia: '0.2.0', minSdk: 26, apk: APK, instalator: EXE, windows: WINDOWS, odtlacok: ODTLACOK, text: '- niečo', verejne: adresa, odstup: 1, ...navyse })
  return { stav, vydaj, verejne: () => stav.vydania.filter((v) => !v.draft).map((v) => v.tag_name) }
}
const STARE = { tag_name: 'v0.1.0', draft: false, latest: true }

describe('vydanie pre Android a Windows', () => {
  it('číslo verzie počíta ako Tauri a nikdy neklesá', () => {
    expect(['0.1.0', '0.2.0', '1.0.0', '12.34.56'].map(cisloVerzie)).toEqual([1000, 2000, 1_000_000, 12_034_056])
    for (const zle of ['0.1', '0.1.1000', '0.1.0-a', undefined]) expect(() => cisloVerzie(zle)).toThrow()
    // Aj keď vlastník po zlom vydaní označil za posledné staršie, ďalšie musí byť vyššie než zlé.
    expect(najvyssieVydane([{ tag_name: 'v0.1.0' }, { tag_name: 'v0.3.0' }, { tag_name: 'v0.9.0', draft: true }, { tag_name: 'ine' }])).toBe(3000)
  })

  it('kým niečo chýba, zrozumiteľne sa preskočí', () => {
    const zaklad = { udalost: 'push', vetva: 'refs/heads/main', staraVerzia: '0.1.0', novaVerzia: '0.2.0', najvyssie: 1000, adresy: { web: 'https://x.workers.dev' }, odtlacok: 'a'.repeat(64) }
    expect(rozhodniVydanie(zaklad).co).toBe('vydanie')
    expect(rozhodniVydanie({ ...zaklad, udalost: 'workflow_dispatch', staraVerzia: '0.2.0' }).co).toBe('vydanie')
    for (const [zmena, dovod] of [
      [{ odtlacok: '' }, /android-kluc\.md/], [{ odtlacok: undefined }, /android-kluc\.md/], [{ odtlacok: 'A'.repeat(64) }, /odtlačok/],
      [{ chyba: 'prostredie release ešte neexistuje' }, /neexistuje/], [{ vetva: 'refs/heads/vyvoj' }, /main/], [{ udalost: 'pull_request' }, /spustenia/],
      [{ staraVerzia: '0.2.0' }, /nezvýšilo/], [{ najvyssie: 2000 }, /už je vydaná/], [{ najvyssie: 3000 }, /nižšia/], [{ adresy: { web: 'https://x.invalid' } }, /Adresy/],
    ]) {
      const v = rozhodniVydanie({ ...zaklad, ...zmena })
      expect(v.co, JSON.stringify(zmena)).toBe('nic')
      expect(v.dovod).toMatch(dovod)
    }
  })

  it('zverejní všetky súbory naraz a verzia.json má tvar, ktorý číta aplikácia', async () => {
    const g = await github({ vydania: [STARE] })
    const { android, windows } = await g.vydaj()
    expect(android).toEqual({ verzia: '0.2.0', cislo: 2000, velkost: APK.length, sha256: sha(APK), minSdk: 26 })
    expect(windows).toEqual(WINDOWS)
    expect(Object.keys(windows).sort()).toEqual(['certifikat', 'podpis', 'sha256', 'velkost', 'verzia'])
    expect(g.stav.vydania[0]).toMatchObject({ tag_name: 'v0.2.0', draft: false, latest: true, target_commitish: 'c'.repeat(40) })
    expect(g.stav.vydania[0].assets.map((a) => a.name).sort()).toEqual(['Poznamkovnik-Android.apk', 'Poznamkovnik-Windows.exe', 'verzia.json'])
    // Zverejnenie je až po všetkých súboroch a po ich kontrole.
    const poradie = g.stav.volania.filter((v) => /^(POST|PATCH|GET \/releases\/\d)/.test(v)).map((v) => v.replace(/\d+/, 'N'))
    expect(poradie).toEqual(['POST /releases', 'POST /releases/N/assets Poznamkovnik-Android.apk', 'POST /releases/N/assets Poznamkovnik-Windows.exe', 'POST /releases/N/assets verzia.json', 'GET /releases/N', 'PATCH /releases/N'])
  })

  it.each([
    ['súbor APK sa nenahral', (v) => (/assets .*apk/.test(v) ? 500 : undefined)],
    ['inštalátor sa nenahral', (v) => (/assets .*exe/.test(v) ? 500 : undefined)],
    ['verzia.json sa nenahrala', (v) => (/assets verzia/.test(v) ? 500 : undefined)],
    ['spojenie spadlo pri APK', (v) => (/assets .*apk/.test(v) ? 'odpoj' : undefined)],
    ['APK prišla skrátená', (v) => (/assets .*apk/.test(v) ? 'skrat' : undefined)],
    ['kontrola konceptu zlyhala', (v) => (/^GET \/releases\/\d/.test(v) ? 500 : undefined)],
    ['zverejnenie zlyhalo', (v) => (/^PATCH/.test(v) ? 500 : undefined)],
  ])('keď zlyhá krok (%s), ľudia nevidia nič a staré vydanie platí ďalej', async (_, pokaz) => {
    const g = await github({ vydania: [STARE], pokaz })
    await expect(g.vydaj()).rejects.toThrow(/Nič sa nezverejnilo/)
    expect(g.stav.vydania).toHaveLength(1)
    expect(g.stav.vydania[0]).toMatchObject({ tag_name: 'v0.1.0', latest: true })
  })

  it('stratená odpoveď na posledný krok vydanie nezmaže', async () => {
    const g = await github({ vydania: [STARE], pokaz: (v) => (/^PATCH/.test(v) ? 'strat odpoved' : undefined) })
    await g.vydaj()
    expect(g.verejne()).toEqual(['v0.2.0', 'v0.1.0'])
  })

  it('zvyšok po prerušenom behu uprace, zverejnené vydanie nikdy nezmaže ani nenahradí', async () => {
    const g = await github({ vydania: [{ tag_name: 'v0.2.0', draft: true }, STARE] })
    await g.vydaj()
    expect(g.verejne()).toEqual(['v0.2.0', 'v0.1.0'])
    expect(g.stav.vydania.some((v) => v.draft)).toBe(false)
    // Druhý raz to isté číslo a nižšie číslo neprejdú, ani keď sa schválenie oneskorilo.
    const volania = g.stav.volania.length
    await expect(g.vydaj()).rejects.toThrow(/nie je vyššia/)
    await expect(g.vydaj({ verzia: '0.1.9', windows: podpisWindows(PEM, '0.1.9', EXE) })).rejects.toThrow(/nie je vyššia/)
    expect(g.stav.volania.slice(volania)).toEqual(['GET /releases', 'GET /releases'])
  })

  it('verziu pre Windows podpíše priamo zo súboru kľúča a nič tajné z neho neprezradí', () => {
    writeFileSync(join(praca, 'i.exe'), EXE)
    const spusti = (heslo) => execFileSync(process.execPath, [fileURLToPath(new URL('scripts/vydanie-android.mjs', koren)), 'podpis-windows', join(praca, 'kluc.p12'), join(praca, 'i.exe'), join(praca, 'von.json'), '0.2.0'], { cwd: fileURLToPath(koren), env: { ...process.env, HESLO: heslo }, encoding: 'utf8', stdio: 'pipe' })
    expect(spusti('heslo z testu')).toBe('')
    // Podpis RSA s výplňou PKCS #1 v1.5 je pre rovnaký text vždy rovnaký.
    expect(JSON.parse(readFileSync(join(praca, 'von.json'), 'utf8'))).toEqual(WINDOWS)
    expect(() => spusti('zlé')).toThrow()
  })

  it('zlý podpis pre Windows sa nezverejní', async () => {
    const g = await github({ vydania: [STARE] })
    const dobry = (navyse) => ({ ...WINDOWS, ...navyse })
    expect(() => overWindows(WINDOWS, EXE, '0.2.0', ODTLACOK)).not.toThrow()
    for (const [zmena, dovod] of [
      [{ windows: dobry({ verzia: '0.3.0' }) }, /inej verzii/], [{ windows: podpisWindows(PEM, '0.1.0', EXE) }, /inej verzii/],
      [{ instalator: Buffer.from('iný') }, /inému súboru/], [{ odtlacok: 'a'.repeat(64) }, /iný kľúč/], [{ odtlacok: '' }, /iný kľúč/],
      [{ windows: dobry({ podpis: `AAAA${WINDOWS.podpis.slice(4)}` }) }, /neplatí/],
    ]) await expect(g.vydaj(zmena), JSON.stringify(dovod.source)).rejects.toThrow(dovod)
    expect(g.stav.volania).toEqual([])
  })

  it('čaká na web a po čase povie, čo treba schváliť', async () => {
    let verzia = '0.1.0'
    const server = createServer((_, o) => { o.end(JSON.stringify({ verzia })) })
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
    zastav = () => server.close()
    const adresa = `http://127.0.0.1:${server.address().port}`
    await expect(pockajNaWeb(adresa, '0.2.0', { pokusov: 2, odstup: 1 })).rejects.toThrow(/zistené: 0\.1\.0.*Nasadenie/)
    setTimeout(() => { verzia = '0.2.0' }, 30)
    await pockajNaWeb(adresa, '0.2.0', { pokusov: 200, odstup: 5 })
  })

  it('workflow a dokument majú rovnaké mená súborov a tajomstiev ako skript a aplikácia', () => {
    const text = (c) => readFileSync(new URL(c, koren), 'utf8')
    const wf = text('.github/workflows/android-vydanie.yml')
    const kotlin = text('src-tauri/gen/android/app/src/main/java/app/poznamkovnik/Aktualizacia.kt')
    for (const meno of ['Poznamkovnik-Android.apk', 'verzia.json']) expect(kotlin).toContain(`"${meno}"`)
    const rust = text('src-tauri/src/windows/aktualizacia.rs')
    for (const meno of ['Poznamkovnik-Windows.exe', 'verzia.json']) expect(rust).toContain(`"${meno}"`)
    // Aplikácia aj vydanie podpisujú a overujú ten istý text; adresa vydaní je v oboch aplikáciách rovnaká.
    const [, vzor] = /format!\(\s*"(poznamkovnik-windows-1[^"]+)"/.exec(rust)
    const hodnoty = ['0.2.0', '7', 'ab']
    expect(textWindows({ verzia: '0.2.0', velkost: 7, sha256: 'ab' })).toBe(vzor.replaceAll('\\n', '\n').replace(/\{\}/g, () => hodnoty.shift()))
    const adresa = 'https://github.com/tarzanislav/poznamkovnik/releases/latest/download/'
    for (const t of [kotlin, text('src-tauri/src/windows/stahovanie.rs')]) expect(t).toContain(`"${adresa}"`)
    expect(wf).toContain('vydanie/Poznamkovnik-Windows.exe')
    expect(wf).toContain('vydanie/Poznamkovnik-Android.apk')
    const ps = text('src-tauri/nastroje/podpisovy-kluc.ps1')
    for (const meno of ['ANDROID_KLUC_BASE64', 'ANDROID_KLUC_HESLO']) { expect(wf).toContain(`secrets.${meno}`); expect(ps).toContain(meno) }
    const { androidSha256 } = JSON.parse(text('src-tauri/podpis.json'))
    expect(androidSha256).toMatch(/^([0-9a-f]{64})?$/)
    // Keď odtlačok pribudne, musí byť aj medzi nemennými hodnotami.
    if (androidSha256) expect(text('docs/nemenne-hodnoty.md')).toContain(androidSha256)
  })
})
