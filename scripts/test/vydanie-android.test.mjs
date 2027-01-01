// SPDX-License-Identifier: MPL-2.0
import { slh_dsa_sha2_128s as noble } from '@noble/post-quantum/slh-dsa.js'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { OPENSSL, plati2, podpis2, UCEL } from '../podpis2.mjs'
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
/**
 * Druhý kľúč na jeden beh. Podpisovať ním vie až Node 24, testy bežia aj na staršom, preto tu ráta @noble/post-quantum;
 * že obe dávajú to isté, overí test nižšie. Súbor je v tvare, aký robí podpisovy-kluc.ps1.
 */
const NOBLE = {
  podpis: (tajny, text) => noble.sign(text, tajny, { context: UCEL }),
  over: (verejny, text, podpis) => noble.verify(podpis, text, verejny, { context: UCEL }),
}
const NODE_24 = Number(process.versions.node.split('.')[0]) >= 24
const druhy = noble.keygen()
const [DRUHY, KLUC2] = [Buffer.from(druhy.secretKey), Buffer.from(druhy.publicKey).toString('hex')]
writeFileSync(join(praca, 'k2.bin'), DRUHY)
openssl('enc', '-aes-256-cbc', '-pbkdf2', '-iter', '100000', '-md', 'sha256', '-in', 'k2.bin', '-out', 'kluc2.enc', '-pass', 'pass:heslo z testu')
const WINDOWS = podpisWindows(PEM, DRUHY, '0.2.0', EXE, NOBLE)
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
  const vydaj = (navyse = {}) => zverejni({ apiUrl: adresa, repo: REPO, token: 't', commit: 'c'.repeat(40), verzia: '0.2.0', minSdk: 26, apk: APK, instalator: EXE, windows: WINDOWS, odtlacok: ODTLACOK, kluc2: KLUC2, slh: NOBLE, text: '- niečo', verejne: adresa, odstup: 1, ...navyse })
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
    const zaklad = { udalost: 'push', vetva: 'refs/heads/main', staraVerzia: '0.1.0', novaVerzia: '0.2.0', najvyssie: 1000, adresy: { web: 'https://x.workers.dev' }, odtlacok: 'a'.repeat(64), kluc2: 'b'.repeat(64) }
    expect(rozhodniVydanie(zaklad).co).toBe('vydanie')
    expect(rozhodniVydanie({ ...zaklad, udalost: 'workflow_dispatch', staraVerzia: '0.2.0' }).co).toBe('vydanie')
    for (const [zmena, dovod] of [
      [{ odtlacok: '' }, /android-kluc\.md/], [{ odtlacok: undefined }, /android-kluc\.md/], [{ odtlacok: 'A'.repeat(64) }, /odtlačok/],
      [{ kluc2: '' }, /druhý.*android-kluc\.md/], [{ kluc2: undefined }, /druhý/], [{ kluc2: 'b'.repeat(63) }, /druhý/],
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
    expect(Object.keys(windows).sort()).toEqual(['certifikat', 'podpis', 'podpis2', 'sha256', 'velkost', 'verzia'])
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
    await expect(g.vydaj({ verzia: '0.1.9', windows: podpisWindows(PEM, DRUHY, '0.1.9', EXE, NOBLE) })).rejects.toThrow(/nie je vyššia/)
    expect(g.stav.volania.slice(volania)).toEqual(['GET /releases', 'GET /releases'])
  })

  it('verziu pre Windows podpíše priamo zo súborov kľúčov a nič tajné z nich neprezradí', () => {
    writeFileSync(join(praca, 'i.exe'), EXE)
    const von = join(praca, 'von.json')
    const spusti = (heslo, kluc2 = 'kluc2.enc') => execFileSync(process.execPath, [fileURLToPath(new URL('scripts/vydanie-android.mjs', koren)), 'podpis-windows', join(praca, 'kluc.p12'), join(praca, kluc2), join(praca, 'i.exe'), von, '0.2.0'], { cwd: fileURLToPath(koren), env: { ...process.env, HESLO: heslo }, encoding: 'utf8', stdio: 'pipe' })
    if (NODE_24) {
      expect(spusti('heslo z testu')).toBe('')
      const windows = JSON.parse(readFileSync(von, 'utf8'))
      // Podpis RSA s výplňou PKCS #1 v1.5 je pre rovnaký text vždy rovnaký, v druhom je zakaždým nová náhoda.
      expect({ ...windows, podpis2: WINDOWS.podpis2 }).toEqual(WINDOWS)
      expect(() => overWindows(windows, EXE, '0.2.0', ODTLACOK, KLUC2, NOBLE)).not.toThrow()
      rmSync(von)
    } else expect(() => spusti('heslo z testu')).toThrow(/potrebuje Node 24/)
    expect(() => spusti('zlé')).toThrow()
    writeFileSync(join(praca, 'zly.enc'), readFileSync(join(praca, 'kluc2.enc')).subarray(0, -16))
    expect(() => spusti('heslo z testu', 'zly.enc')).toThrow()
    expect(existsSync(von)).toBe(false)
  })

  it('druhý podpis overí aj nezávislá knižnica a naopak; v Node 24 je druhou stranou OpenSSL', () => {
    const [text, iny] = [textWindows(WINDOWS), textWindows({ ...WINDOWS, verzia: '0.2.1' })]
    // Staršie Node tento podpis v OpenSSL nemá; tam ho zastúpi uložená vzorka, ktorú vyrobil OpenSSL.
    const strany = NODE_24 ? [OPENSSL, NOBLE] : [NOBLE]
    for (const p of [...strany.map((slh) => podpis2(DRUHY, text, slh)), WINDOWS.podpis2]) for (const slh of strany) {
      expect(plati2(KLUC2, text, p, slh)).toBe(true)
      expect(plati2(KLUC2, iny, p, slh)).toBe(false)
    }
    const vzorka = JSON.parse(readFileSync(join(import.meta.dirname, 'podpis2-openssl.json'), 'utf8'))
    for (const slh of strany) {
      expect(plati2(vzorka.verejny, vzorka.text, vzorka.podpis, slh)).toBe(true)
      expect(plati2(vzorka.verejny, `${vzorka.text} `, vzorka.podpis, slh)).toBe(false)
    }
    // Ten istý kľúč a text, ale iný účel.
    const inyUcel = Buffer.from(noble.sign(Buffer.from(text), DRUHY)).toString('base64')
    for (const slh of strany) expect(plati2(KLUC2, text, inyUcel, slh)).toBe(false)
  })

  it('zlý podpis pre Windows sa nezverejní, aj keď je druhý z nich dobrý', async () => {
    const g = await github({ vydania: [STARE] })
    const dobry = (navyse) => ({ ...WINDOWS, ...navyse })
    const cudzi = Buffer.from(noble.keygen().publicKey).toString('hex')
    expect(() => overWindows(WINDOWS, EXE, '0.2.0', ODTLACOK, KLUC2, NOBLE)).not.toThrow()
    for (const [zmena, dovod] of [
      [{ windows: dobry({ verzia: '0.3.0' }) }, /inej verzii/], [{ windows: dobry({ verzia: '0.1.0' }) }, /inej verzii/],
      [{ instalator: Buffer.from('iný') }, /inému súboru/], [{ odtlacok: 'a'.repeat(64) }, /iný kľúč/], [{ odtlacok: '' }, /iný kľúč/],
      [{ windows: dobry({ podpis: `AAAA${WINDOWS.podpis.slice(4)}` }) }, /Windows neplatí\./],
      ...[undefined, '', WINDOWS.podpis, `AAAA${WINDOWS.podpis2.slice(4)}`, WINDOWS.podpis2.slice(0, -4), `${WINDOWS.podpis2}\n`, `${WINDOWS.podpis2.slice(0, -1)}B`]
        .map((p) => [{ windows: dobry({ podpis2: p }) }, /Druhý podpis/]),
      ...[undefined, '', KLUC2.toUpperCase(), cudzi].map((k) => [{ kluc2: k }, /Druhý podpis/]),
    ]) await expect(g.vydaj(zmena), JSON.stringify(dovod.source)).rejects.toThrow(dovod)
    expect(g.stav.volania).toEqual([])
    for (const zly of [Buffer.alloc(0), DRUHY.subarray(1)]) expect(() => podpisWindows(PEM, zly, '0.2.0', EXE, NOBLE)).toThrow(/druhého kľúča/)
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
    // Rovnaký účel druhého podpisu.
    expect(text('src-tauri/src/windows/podpis2.rs')).toContain(`const UCEL: &[u8] = b"${UCEL}";`)
    const adresa = 'https://github.com/tarzanislav/poznamkovnik/releases/latest/download/'
    for (const t of [kotlin, text('src-tauri/src/windows/stahovanie.rs')]) expect(t).toContain(`"${adresa}"`)
    expect(wf).toContain('vydanie/Poznamkovnik-Windows.exe')
    expect(wf).toContain('vydanie/Poznamkovnik-Android.apk')
    const ps = text('src-tauri/nastroje/podpisovy-kluc.ps1')
    for (const meno of ['ANDROID_KLUC_BASE64', 'WINDOWS_KLUC_BASE64', 'ANDROID_KLUC_HESLO']) { expect(wf).toContain(`secrets.${meno}`); expect(ps).toContain(meno) }
    // Druhý kľúč robí a číta skript vlastníka, podpisuje ním vydanie: ten istý tvar súboru.
    expect(ps).toContain('$OPAKOVANI = 100000')
    const { androidSha256, windowsSlhDsa } = JSON.parse(text('src-tauri/podpis.json'))
    for (const hodnota of [androidSha256, windowsSlhDsa]) {
      expect(hodnota).toMatch(/^([0-9a-f]{64})?$/)
      // Keď pribudne, musí byť aj medzi nemennými hodnotami.
      if (hodnota) expect(text('docs/nemenne-hodnoty.md')).toContain(hodnota)
    }
  })
})
