// Prijme Apple náš vopred podpísaný lístok? Bez iPhonu nemáme odber, preto sa pýta vymyslený: zlý lístok má odmietnuť inak než neznámy odber.
import { registerHooks } from 'node:module'
registerHooks({ resolve(kam, okolie, dalej) { try { return dalej(kam, okolie) } catch (e) { if (kam.startsWith('.') && !/\.[cm]?[jt]s$/.test(kam)) return dalej(`${kam}.ts`, okolie); throw e } } })
const { novyKlucListkov, podpisovacListkov, zasifrujUpozornenie } = await import('../packages/jadro/src/pripomienky/balik.ts')
const { novyOdber } = await import('../packages/jadro/test/pomocky/prehliadac.ts')
const kluc = await novyKlucListkov()
const o = await novyOdber()
const token = Buffer.from(crypto.getRandomValues(new Uint8Array(150))).toString('base64url')
for (const host of ['web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com', 'wns2-par02p.notify.windows.com']) {
  const adresa = { 'fcm.googleapis.com': `https://${host}/fcm/send/${token}`, 'updates.push.services.mozilla.com': `https://${host}/wpush/v2/${token}` }[host] ?? `https://${host}/${token}`
  const podpis = await podpisovacListkov(kluc, adresa, 'https://poznamkovnik.app')
  const dobry = await podpis(Date.now())
  const cudzi = await (await podpisovacListkov(kluc, 'https://example.com/x', 'https://poznamkovnik.app'))(Date.now())
  const stary = await podpis(Date.now() - 30 * 3_600_000)
  const [h, t] = dobry.split('.')
  const pokazeny = `${h}.${t}.${Buffer.alloc(64, 7).toString('base64url')}`
  for (const [meno, listok, tema] of [['bez temy', dobry], ['s temou', dobry, 'nakup'], ['pokazeny s temou', pokazeny, 'nakup']]) {
    try {
      const r = await fetch(adresa, { method: 'POST', headers: { authorization: `vapid t=${listok}, k=${kluc.verejny}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '14400', urgency: 'high', ...(tema ? { topic: tema } : {}) }, body: await zasifrujUpozornenie(o, new TextEncoder().encode('{}')) })
      console.log(host, meno, r.status, (await r.text()).slice(0, 160).replaceAll('\n', ' '))
    } catch (e) { console.log(host, meno, 'chyba', String(e.cause ?? e)) }
  }
}
