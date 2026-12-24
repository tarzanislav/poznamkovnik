// SPDX-License-Identifier: MPL-2.0
// Časť skúšky v emulátore: čítanie receptu nahlas hlasom telefónu a recept z fotky (0012). Volá ju skuska_emulator.mjs s
// otvoreným účtom.
// Aplikácia je v emulátore po anglicky. Ktoré hlasy v ňom sú, určuje obraz systému; anglický tam je, slovenský byť nemusí,
// preto sa pri slovenčine skúša tá z dvoch vetiev, ktorá v ňom nastane.

import { readFileSync } from 'node:fs'

const RECEPT = (nazov, postup) => ({ nazov, suroviny: '200 g flour\n2 eggs', postup })
const KRATKY = RECEPT('Pancakes', 'Mix the batter.\nBake it on both sides.')
// Číta sa dosť dlho na to, aby sa dalo zastaviť.
const DLHY = RECEPT('Slow stew', `${'Stir the pot slowly and wait until it boils again. '.repeat(20)}\nServe it.`)
export const RECEPT_NAHLAS = /Stir the pot|Vymiešaj cesto/
// „ĺ“ a „ŕ“ má len slovenčina.
const SLOVENSKY = RECEPT('Hŕstka stĺpcov', 'Vymiešaj cesto a nechaj ho hodinu odpočívať.')

export async function skuskaHlasu({ shell, over, skusaj, pockaj, snimka, klikni, okno, naseOkno }, s) {
  const tlacidlo = (text) => s.vyhodnot(`[...document.querySelectorAll('.nahlas button')].some((b) => /${text}/.test(b.textContent.trim()))`)
  const pockajNaTlacidlo = (text, sekund) => skusaj(async () => { if (!(await tlacidlo(text))) throw new Error(`nie je tlačidlo ${text}`) }, sekund).then(() => true, () => false)
  const oznamy = () => s.vyhodnot(`[...document.querySelectorAll('.toast')].map((t) => t.innerText.replace(/\\s+/g, ' ').trim())`)
  /** Oznam o chýbajúcom hlase; na obrazovke môže byť aj starší o niečom inom. */
  const bezHlasu = async () => (await oznamy()).some((o) => /(bez internetu|without the internet)/.test(o))
  /** Hrá práve teraz telefónom nejaký zvuk? */
  const hra = () => (shell('dumpsys audio').match(/AudioPlaybackConfiguration[^\n]*state:started[^\n]*/g) ?? []).length > 0
  /** Zapíše recept tak ako človek a začne variť. */
  async function var_({ nazov, suroviny, postup }) {
    await s.vyhodnot(`(async () => {
      const pockaj = async (co) => { for (let i = 0; i < 100; i++) { const v = co(); if (v) return v; await new Promise((h) => setTimeout(h, 100)) } throw new Error(String(co)) }
      const napis = (pole, text) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(pole), 'value').set.call(pole, text); pole.dispatchEvent(new Event('input', { bubbles: true })) }
      document.querySelectorAll('dialog[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true })))
      location.hash = '#/recepty/novy'
      napis(await pockaj(() => document.querySelector('form[data-uklada-sa] input.nazov')), ${JSON.stringify(nazov)})
      const polia = document.querySelectorAll('form[data-uklada-sa] textarea')
      napis(polia[0], ${JSON.stringify(suroviny)})
      napis(polia[1], ${JSON.stringify(postup)})
      await new Promise((h) => setTimeout(h, 300))
      document.querySelector('.posun header .hlavne').click()
      await pockaj(() => /^#\\/recepty\\/(?!novy)/.test(location.hash))
      location.hash += '/varit'
      await pockaj(() => document.querySelector('.nahlas button'))
      return true
    })()`)
  }

  const sluzby = shell('cmd package query-services --brief -a android.intent.action.TTS_SERVICE 2>/dev/null || true').trim().replace(/\s+/g, ' ')
  console.log(`            služby hlasu v telefóne: ${sluzby || 'žiadna'}`)
  // Bez siete, aby bolo isté, že sa číta v telefóne.
  shell('cmd connectivity airplane-mode enable')
  await pockaj(2000)

  const hlasPre = async (jazyk) => {
    const v = await s.volaj('plugin:obal|hlas_citaj', { cislo: 900, text: 'a', jazyk })
    await s.volaj('plugin:obal|hlas_zastav')
    return v
  }
  const hlasy = {}
  for (const jazyk of ['en', 'sk', 'cs', 'de', 'ru']) hlasy[jazyk] = await hlasPre(jazyk)
  console.log(`            hlasy bez internetu: ${JSON.stringify(hlasy)}`)
  over(Object.values(hlasy).every((v) => v.kod === 'bez_hlasu' || (v.ok?.hlas && !/network/i.test(v.ok.hlas))), 'na každý jazyk telefón odpovie hlasom zo zariadenia, alebo že ho nemá')
  over((await s.volaj('plugin:obal|hlas_citaj', { cislo: 'x' })).kod === 'neplatne', 'chybný argument sa odmietne')

  if (hlasy.en.ok) {
    await var_(KRATKY)
    await klikni('^(Prečítať nahlas|Read aloud)$')
    over(await pockajNaTlacidlo('^(Prestať čítať|Stop reading)$', 5), 'krok sa číta aj bez internetu')
    over(await pockajNaTlacidlo('^(Prečítať nahlas|Read aloud)$', 30), 'telefón ohlási, že dočítal')
    over(!(await bezHlasu()), `čítanie neohlásilo, že hlas chýba ${JSON.stringify(await oznamy())}`)

    await var_(DLHY)
    await klikni('^(Prečítať nahlas|Read aloud)$')
    const zvuk = await skusaj(async () => { if (!hra()) throw new Error('ticho') }, 15).then(() => true, () => false)
    over(zvuk, 'počas čítania telefón hrá zvuk')
    snimka('2a-citanie-nahlas')
    await klikni('^(Prestať čítať|Stop reading)$')
    over(await skusaj(async () => { if (hra()) throw new Error('ešte hrá') }, 5).then(() => true, () => false), 'po zastavení je ticho')

    await klikni('^(Prečítať nahlas|Read aloud)$')
    await skusaj(async () => { if (!hra()) throw new Error('ticho') }, 15).catch(() => {})
    await s.vyhodnot(`(location.hash = '#/recepty', true)`)
    over(await skusaj(async () => { if (hra()) throw new Error('ešte hrá') }, 5).then(() => true, () => false), 'odchod z varenia čítanie zastaví')
  } else over(false, 'emulátor nemá anglický hlas, čítanie sa neoverilo')

  await var_(SLOVENSKY)
  await klikni('^(Prečítať nahlas|Read aloud)$')
  if (hlasy.sk.ok) over(await pockajNaTlacidlo('^(Prečítať nahlas|Read aloud)$', 30), 'slovenský recept sa prečítal slovenským hlasom')
  else {
    over(await skusaj(async () => { if (!(await bezHlasu())) throw new Error('oznam nie je') }, 30).then(() => true, () => false), `bez slovenského hlasu to aplikácia povie ${JSON.stringify(await oznamy())}`)
    snimka('2b-bez-hlasu')
    await klikni('^(Nastavenia hlasu|Voice settings)$')
    over(await skusaj(async () => { if (!/com\.android\.settings/.test(okno())) throw new Error(okno()) }, 20).then(() => true, () => false), `tlačidlo otvorí nastavenia hlasu (${okno()})`)
    await pockaj(1500)
    snimka('2c-nastavenia-hlasu')
    shell('input keyevent 4')
    await naseOkno()
    over((await hlasPre('en')).ok !== undefined || !hlasy.en.ok, 'po návrate z nastavení hlas číta ďalej')
  }
  await s.vyhodnot(`(location.hash = '#/recepty', true)`)
  shell('cmd connectivity airplane-mode disable')
  await pockaj(5000)
}

/** Fotka sa vloží rovno do poľa na súbor; výber fotky je okno systému a s rozpoznaním nesúvisí. */
export async function skuskaFotky({ over, skusaj, snimka, klikni }, s) {
  // Číta sa len po slovensky a po česky, preto sa na chvíľu prepne jazyk aplikácie.
  const jazyk = (nazov) => skusaj(() => s.vyhodnot(`(() => {
    location.hash = '#/nastavenia'
    const volba = [...document.querySelectorAll('input[type=radio]')].find((r) => r.closest('label')?.textContent.trim() === ${JSON.stringify(nazov)})
    if (!volba) throw new Error('voľba jazyka nie je')
    volba.click()
    return true
  })()`), 20)
  await jazyk('Slovenčina')
  await s.vyhodnot(`(location.hash = '#/recepty/novy', true)`)
  await klikni('^Recept z fotky$')
  const fotka = readFileSync(new URL('../../skusky/recept.webp', import.meta.url)).toString('base64')
  await skusaj(() => s.vyhodnot(`(() => {
    const pole = document.querySelector('dialog[open] input[type=file]')
    if (!pole) throw new Error('okno ešte nie je')
    const prenos = new DataTransfer()
    prenos.items.add(new File([Uint8Array.from(atob('${fotka}'), (z) => z.charCodeAt(0))], 'recept.webp', { type: 'image/webp' }))
    pole.files = prenos.files
    pole.dispatchEvent(new Event('change'))
    return true
  })()`), 20)
  const zaciatok = Date.now()
  const text = await skusaj(async () => {
    const t = await s.vyhodnot(`document.querySelector('dialog[open] textarea')?.value ?? (document.querySelector('dialog[open] [role=alert]') ? 'CHYBA: ' + document.querySelector('dialog[open] [role=alert]').innerText : '')`)
    if (!t) throw new Error('ešte číta')
    return t
  }, 240).catch((e) => `CHYBA: ${e.message}`)
  over(/Zemiaková polievka/.test(text) && /500 g zemiakov/.test(text) && /2 strúčiky cesnaku/.test(text), `recept z fotky sa prečítal v aplikácii za ${Math.round((Date.now() - zaciatok) / 1000)} s ${JSON.stringify(text.slice(0, 160))}`)
  snimka('2d-recept-z-fotky')
  await s.vyhodnot(`(document.querySelectorAll('dialog[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true }))), true)`)
  await jazyk('English')
  await s.vyhodnot(`(location.hash = '#/recepty', true)`)
}
