// SPDX-License-Identifier: MPL-2.0
// Oddych v nainštalovanej aplikácii: každá aktivita sa otvorí, jej kód aj obrázky prídu z balíka a nič sa nesťahuje z internetu.
// V prehliadači ju hrá Skúšobňa (skusky/); tu ide len o to, či je v inštalátore všetko.

/** Beží v okne aplikácie: vráti zoznam aktivít a pri každej, čo jej chýba. `len` prejde len niektoré. */
export const prechodOddychu = (len) => `(async () => {
  const pockaj = (ms) => new Promise((h) => setTimeout(h, ms))
  const nastane = async (co, ms) => { for (const do_ = Date.now() + ms; Date.now() < do_; await pockaj(60)) { const x = co(); if (x) return x } return undefined }
  const odkazy = () => [...new Set([...document.querySelectorAll('a[href^="#/hry/"]')].map((a) => a.getAttribute('href').split('/')[2].split('?')[0]))]
  location.hash = '#/hry'
  await nastane(() => odkazy().length > 40, 20000)
  const ids = odkazy()
  const zle = []
  for (const id of ${len ? JSON.stringify(len) : 'ids'}) {
    window.oddychKde = id
    location.hash = '#/hry/' + id
    const h = await nastane(() => location.hash.startsWith('#/hry/' + id) && !document.querySelector('a[href^="#/hry/"]') && document.querySelector('main')?.innerText.trim() && [...document.querySelectorAll('main img')].every((o) => o.complete), 15000)
    if (!h) zle.push(id + ': neotvorila sa')
    if (document.querySelector('main [role=alert]')) zle.push(id + ': ' + document.querySelector('main [role=alert]').innerText)
    const bez = [...document.querySelectorAll('main img')].filter((o) => o.complete && !o.naturalWidth && o.src).map((o) => o.src.split('/').at(-1))
    if (bez.length) zle.push(id + ': obrázky ' + bez.join(', '))
  }
  const cudzie = performance.getEntriesByType('resource').map((z) => z.name).filter((u) => /^https?:/.test(u) && !u.startsWith(location.origin) && /\\.(js|css|webp|png|svg|woff2|json|wasm)(\\?|$)/.test(u))
  location.hash = '#/hry/prvapomoc'
  await nastane(() => document.querySelector('.situacie'), 10000)
  const volanie = [...document.querySelectorAll('a[href^="tel:"]')].map((a) => a.getAttribute('href'))
  return { ids, zle, cudzie, volanie }
})()`

/** `priPade` dostane meno aktivity, pri ktorej stránka prestala odpovedať, a rozhodne, čo ďalej. */
export async function skuskaOddychu({ over, snimka, len, priPade }, s) {
  // Na pomalom stroji trvá prechod dlhšie, než sa smie čakať na jednu odpoveď stránky.
  await s.vyhodnot(`(${prechodOddychu(len)}.then((r) => (window.oddych = r), (e) => (window.oddych = { chyba: String(e) })), true)`)
  let r
  let kde
  for (let i = 0; i < 300 && !r; i++) {
    await new Promise((h) => setTimeout(h, 1000))
    try {
      ;({ kde, r } = await s.vyhodnot('({ kde: window.oddychKde, r: window.oddych })'))
    } catch (chyba) {
      if (priPade) return priPade(kde)
      throw new Error(`Oddych: aplikácia spadla pri aktivite ${kde} (${chyba.message})`)
    }
  }
  if (!r?.ids) return over(false, `Oddych sa neprešiel, skončil pri ${kde}: ${r?.chyba ?? 'čas vypršal'}`)
  over(r.ids.length > 40 && r.zle.length === 0, `Oddych: ${r.ids.length} aktivít, otvorí sa ${len ? len.join(', ') : 'každá'} aj s obrázkami ${JSON.stringify(r.zle)}`)
  over(r.cudzie.length === 0, `a nič z nich nejde z internetu ${JSON.stringify(r.cudzie.slice(0, 5))}`)
  over(r.volanie.includes('tel:112'), `prvá pomoc má tlačidlo na volanie (${r.volanie.join(', ')})`)
  snimka('prva-pomoc')
}
