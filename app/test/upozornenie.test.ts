// SPDX-License-Identifier: MPL-2.0
import type { DenRoka, Pripomienka, Termin, Upozornenie } from '@poznamkovnik/jadro'
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hodina } from '../src/lib/cas'
import { slovaUpozorneni } from '../src/moduly/pripomienky/upozornenie'
import { webPush } from '../src/platforma/web-push'
import { cs } from '../src/texty/pripomienky/cs'
import { de } from '../src/texty/pripomienky/de'
import { en } from '../src/texty/pripomienky/en'
import { ru } from '../src/texty/pripomienky/ru'
import { sk } from '../src/texty/pripomienky/sk'

vi.mock('../src/platforma', () => ({ platforma: {} }))
const PASMO = 'Europe/Bratislava'
const vidno = (t: string) => t.replaceAll('\u00a0', ' ')
const prip = (datum: string, cas: string | undefined, nazov = 'Zobrať lieky') => ({ co: 'pripomienka', zaznam: { nazov, termin: {} } as Pripomienka, vyskyt: { datum, cas, pasmo: PASMO } }) as const
const upozornenie = (kedy: string, ...polozky: Upozornenie['polozky'][number][]): Upozornenie => ({ kluc: 'k', kedy: Date.parse(kedy), druh: 'pripomienka', uroven: 1, polozky, kluce: ['k'] })
const skSlova = slovaUpozorneni(sk, 'sk-SK')
const kde = { pasmo: PASMO, skryty: false }

describe('upozornenie na zamknutej obrazovke', () => {
  it('Android s nečitateľným plánom povie tú istú vetu ako aplikácia; v inom jazyku telefónu po anglicky', () => {
    for (const [priecinok, t] of [['values', en], ['values-sk', sk], ['values-cs', cs], ['values-de', de], ['values-ru', ru]] as const) {
      const xml = readFileSync(new URL(`../../src-tauri/gen/android/app/src/main/res/${priecinok}/strings.xml`, import.meta.url), 'utf8')
      expect(/name="plan_necitatelny">([^<]*)</.exec(xml)?.[1], priecinok).toBe(t.balik.vyzva)
    }
  })
  it('dnes a zajtra sa rátajú k chvíli, keď zaznie, a v pásme zariadenia, ktorému patrí', () => {
    const v = (u: Upozornenie, pasmo = PASMO) => {
      const t = skSlova.upozornenie(u, { pasmo, skryty: false })
      return [t.nadpis, vidno(t.text)]
    }
    expect(v(upozornenie('2027-01-05T06:00:00Z', prip('2027-01-05', '07:00')))).toEqual(['Zobrať lieky', 'Dnes 7:00'])
    expect(v(upozornenie('2027-01-04T06:00:00Z', prip('2027-01-05', '07:00')))).toEqual(['Zobrať lieky', 'Zajtra 7:00'])
    expect(v(upozornenie('2026-12-29T06:00:00Z', prip('2027-01-05', '07:00')))).toEqual(['Zobrať lieky', 'Utorok 5. 1. 7:00'])
    // Hodinu po polnoci v Bratislave je v New Yorku ešte predošlý deň večer.
    expect(v(upozornenie('2027-01-05T00:00:00Z', prip('2027-01-05', '01:00')), 'America/New_York')).toEqual(['Zobrať lieky', 'Dnes 19:00'])
    expect(v(upozornenie('2027-01-05T07:00:00Z', prip('2027-01-05', undefined)))).toEqual(['Zobrať lieky', 'Dnes'])
  })
  it('čas je zapísaný presne tak ako v aplikácii', () => {
    const { text } = skSlova.upozornenie(upozornenie('2027-01-05T16:00:00Z', prip('2027-01-05', '17:00')), kde)
    expect(text).toBe(`Dnes ${hodina(new Date(2027, 0, 5, 17).getTime(), { kod: 'sk-SK' })}`)
  })
  it('termín hovorí, koľko ostáva; viac vecí je v jednom upozornení a skryté neprezradí nič', () => {
    const stk = { co: 'termin', zaznam: { nazov: 'Škodovka', kategoria: 'stk' } as Termin, vyskyt: { datum: '2027-02-10', pasmo: PASMO } } as const
    expect(skSlova.upozornenie(upozornenie('2027-01-11T07:00:00Z', stk), kde)).toEqual({ nadpis: 'Škodovka', text: 'STK · o 30 dní' })
    expect(skSlova.upozornenie(upozornenie('2027-02-12T07:00:00Z', stk), kde).text).toBe('STK · 2 dni po termíne')
    const viac = upozornenie('2027-01-05T06:00:00Z', prip('2027-01-05', '05:00'), prip('2027-01-05', '06:00', 'Kostým'))
    expect(skSlova.upozornenie(viac, kde)).toEqual({ nadpis: '2 pripomienky', text: 'Zobrať lieky, Kostým' })
    for (const u of [viac, upozornenie('2027-01-05T06:00:00Z', prip('2027-01-05', '07:00')), upozornenie('2027-01-11T07:00:00Z', stk)]) expect(skSlova.upozornenie(u, { ...kde, skryty: true })).toEqual({ nadpis: 'Máš pripomienku', text: '' })
  })
  it('dôležitý deň: meno sa neskloňuje, vek len so známym rokom, darček len keď ešte nie je, pamätný deň bez narodenín', () => {
    const den = (z: Partial<DenRoka>): Upozornenie['polozky'][number] => ({ co: 'den', zaznam: { id: 'o:narodeniny', druh: 'narodeniny', nazov: 'Katka', den: '03-12', kroky: [], ticho: false, maDarcek: false, vytvorene: 0, ...z }, vyskyt: { datum: '2027-03-12', pasmo: PASMO } })
    const v = (kedy: string, z: Partial<DenRoka>, t = sk) => {
      const x = slovaUpozorneni(t, 'sk-SK').upozornenie(upozornenie(`2027-03-${kedy}T07:00:00Z`, den(z)), kde)
      return `${x.nadpis}: ${vidno(x.text)}`
    }
    expect(v('02', { rok: 1985 })).toBe('Katka: O 10 dní má narodeniny, 42 rokov. Čas vybrať darček.')
    expect(v('02', { maDarcek: true })).toBe('Katka: O 10 dní má narodeniny')
    expect(v('11', { rok: 1985 })).toBe('Katka: Zajtra má narodeniny, 42 rokov')
    expect(v('12', {})).toBe('Katka: Dnes má narodeniny')
    expect(v('13', { rok: 1985 })).toBe('Katka: Včera, narodeniny, 42 rokov')
    expect(v('12', { druh: 'meniny' })).toBe('Katka: Dnes má meniny')
    expect(v('12', { druh: 'pamiatka', ticho: true, rok: 1937, nazov: 'Stará mama' })).toBe('Stará mama: Dnes, deň spomienky')
    expect([v('11', { druh: 'vyrocie', nazov: 'Výročie svadby', rok: 2012 }), v('11', { druh: 'vyrocie', nazov: 'Výročie svadby' })]).toEqual(['Výročie svadby: Zajtra, 15. výročie', 'Výročie svadby: Zajtra'])
    expect(([cs, en, de, ru] as const).map((t) => v('02', { rok: 1985 }, t as typeof sk))).toEqual([
      'Katka: Za 10 dní má narozeniny, 42 let. Čas vybrat dárek.', 'Katka: Birthday in 10 days, 42 years old. Time to choose a present.', 'Katka: Hat in 10 Tagen Geburtstag, 42 Jahre. Zeit, ein Geschenk auszusuchen.', 'Katka: Через 10 дней день рождения, 42 года. Пора выбрать подарок.',
    ])
    const skryte = skSlova.upozornenie(upozornenie('2027-03-12T07:00:00Z', den({})), { ...kde, skryty: true })
    expect(skryte).toEqual({ nadpis: 'Máš pripomienku', text: '' })
  })
  it('v každom jazyku', () => {
    const u = upozornenie('2027-01-04T06:00:00Z', prip('2027-01-05', '07:00'))
    const v = ([t, kod]: readonly [Parameters<typeof slovaUpozorneni>[0], string]) => vidno(slovaUpozorneni(t, kod).upozornenie(u, kde).text)
    expect(([[cs, 'cs-CZ'], [en, 'en-GB'], [de, 'de-DE'], [ru, 'ru-RU']] as const).map(v)).toEqual(['Zítra 7:00', 'Tomorrow 7:00', 'Morgen 7:00', 'Завтра 7:00'])
    expect([1, 2, 5, 21].map(ru.balik.viac)).toEqual(['1 напоминание', '2 напоминания', '5 напоминаний', '21 напоминание'])
  })
  it('zvončeky majú pevnú vetu: o nákupe a o pridelenej pripomienke sa dozviem, čo ani od koho nie; skryté nepovie ani to', () => {
    const v = (t: Parameters<typeof slovaUpozorneni>[0], skryty: boolean) => slovaUpozorneni(t, 'sk-SK').pridelene(skryty)
    expect([sk, cs, en, de, ru].map((t) => v(t, false))).toEqual([
      { nadpis: 'Pripomienky', text: 'Niekto z rodiny ti pridelil pripomienku.' },
      { nadpis: 'Připomínky', text: 'Někdo z rodiny ti přidělil připomínku.' },
      { nadpis: 'Reminders', text: 'Someone in your family gave you a reminder.' },
      { nadpis: 'Erinnerungen', text: 'Jemand aus der Familie hat dir eine Erinnerung zugeteilt.' },
      { nadpis: 'Напоминания', text: 'Кто-то из семьи назначил тебе напоминание.' },
    ])
    expect(v(sk, true)).toEqual({ nadpis: 'Máš pripomienku', text: '' })
  })
})

describe('Web Push v prehliadači', () => {
  afterEach(() => void vi.unstubAllGlobals())
  const odber = (adresa: string) => {
    const o = { endpoint: adresa, getKey: (co: string) => Uint8Array.of(co === 'auth' ? 2 : 1).buffer, zruseny: false, unsubscribe: async () => (o.zruseny = true) }
    return o
  }
  function prehliadac(povolenie: NotificationPermission) {
    let teraz: ReturnType<typeof odber> | undefined
    const volania: unknown[] = []
    const pushManager = {
      getSubscription: async () => (teraz && !teraz.zruseny ? teraz : null),
      subscribe: async (m: unknown) => (volania.push(m), (teraz = odber(`https://web.push.apple.com/${volania.length}`))),
    }
    const registracia = { pushManager, active: undefined }
    const Notification = { permission: povolenie, requestPermission: vi.fn(async () => (Notification.permission = 'granted')) }
    vi.stubGlobal('Notification', Notification)
    vi.stubGlobal('PushManager', class {})
    return { Notification, volania, predosly: () => teraz, kontajner: { getRegistration: async () => registracia, ready: Promise.resolve(registracia) } as unknown as ServiceWorkerContainer }
  }

  it('povolenie len prečíta; opýta sa, až keď ho o to jadro požiada po ťuknutí', async () => {
    const p = prehliadac('default')
    const { push } = webPush(p.kontajner, { iphoneBezPlochy: () => false, povod: 'https://app.example' }).webPush
    expect(push.povolenie()).toBe('mozno')
    expect(await push.odber()).toBeUndefined()
    await push.zrus()
    expect(p.Notification.requestPermission).not.toHaveBeenCalled()
    await push.opytajSa()
    expect(push.povolenie()).toBe('povolene')
    p.Notification.permission = 'denied'
    expect(push.povolenie()).toBe('odmietnute')
  })
  it('nový odber je vždy viditeľný, má kľúč zariadenia a starý predtým zruší', async () => {
    const p = prehliadac('granted')
    const { push } = webPush(p.kontajner, { iphoneBezPlochy: () => false, povod: 'https://app.example' }).webPush
    expect(await push.prihlas(new Uint8Array(65))).toEqual({ adresa: 'https://web.push.apple.com/1', p256dh: Uint8Array.of(1), auth: Uint8Array.of(2) })
    const prvy = p.predosly()!
    await push.prihlas(new Uint8Array(65).fill(7))
    expect(prvy.zruseny).toBe(true)
    expect(p.volania).toEqual([0, 7].map((x) => ({ userVisibleOnly: true, applicationServerKey: new Uint8Array(65).fill(x) })))
  })
  it('prehliadač bez Web Push: na iPhone mimo plochy poradí plochu, inde povie, že to nevie', () => {
    const kontajner = {} as ServiceWorkerContainer
    expect(webPush(kontajner, { iphoneBezPlochy: () => true, povod: '' }).webPush.push.povolenie()).toBe('plocha')
    expect(webPush(kontajner, { iphoneBezPlochy: () => false, povod: '' }).webPush.push.povolenie()).toBe('nevie')
  })
})
