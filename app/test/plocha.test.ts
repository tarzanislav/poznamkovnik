// SPDX-License-Identifier: MPL-2.0
// Pridanie na plochu: v každom prehliadači správne kroky a bez ikony na ploche sa nezačína (0018).
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { navodNaPlochu, webovaPlatforma } from '../src/platforma/web'

const ANDROID = 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko)'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'

it.each([
  ['Chrome v telefóne', `${ANDROID} Chrome/158.0.0.0 Mobile Safari/537.36`, 5, 'navod_android'],
  ['Firefox v telefóne', 'Mozilla/5.0 (Android 16; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0', 5, 'navod_android'],
  ['Samsung Internet', `${ANDROID} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`, 5, 'navod_samsung'],
  ['Messenger v Androide', 'Mozilla/5.0 (Linux; Android 16; SM-S921B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0.0.0 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/500.0;]', 5, 'iny_prehliadac'],
  ['Safari v iPhone', `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, 5, 'navod_iphone'],
  ['Chrome v iPhone', `${IPHONE} CriOS/158.0 Mobile/15E148 Safari/604.1`, 5, 'navod_iphone'],
  ['Messenger v iPhone', `${IPHONE} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/500.0]`, 5, 'iny_prehliadac'],
  ['iná aplikácia v iPhone', `${IPHONE} Mobile/15E148`, 5, 'iny_prehliadac'],
  ['iPad', `${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15`, 5, 'navod_iphone'],
  ['Safari v Macu', `${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15`, 0, 'navod_mac'],
  ['Chrome v Macu', `${MAC} AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36`, 0, 'navod_pocitac'],
  ['Edge vo Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0', 10, 'navod_pocitac'],
  ['Firefox v počítači', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0', 0, 'iny_prehliadac'],
] as const)('%s', (_, agent, dotyk, ma) => expect(navodNaPlochu(agent, dotyk)).toBe(ma))

describe('priebeh', () => {
  afterEach(() => vi.unstubAllGlobals())
  const zaloz = () => {
    const okno = new EventTarget()
    const rezim = Object.assign(new EventTarget(), { matches: false })
    vi.stubGlobal('addEventListener', okno.addEventListener.bind(okno))
    vi.stubGlobal('matchMedia', () => rezim)
    vi.stubGlobal('navigator', { userAgent: `${ANDROID} Chrome/158.0.0.0 Mobile Safari/537.36`, maxTouchPoints: 5 })
    vi.stubGlobal('indexedDB', new IDBFactory())
    vi.stubGlobal('__VERZIA__', '0')
    const p = webovaPlatforma()
    const zmena = vi.fn(() => {})
    p.priInstalacii(zmena)
    const ponukni = (outcome: string) => {
      const prompt = vi.fn(async () => {})
      okno.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome }) }))
      return prompt
    }
    return { p, okno, rezim, zmena, ponukni }
  }

  it('kým prehliadač okno neponúkne, sú tu kroky; potom tlačidlo', async () => {
    const { p, zmena, ponukni } = zaloz()
    expect(p.instalacia()).toBe('navod_android')
    expect(await p.nainstaluj()).toBe('nejde')
    const prompt = ponukni('accepted')
    expect([p.instalacia(), zmena.mock.calls.length]).toEqual(['tlacidlo', 1])
    expect(await p.nainstaluj()).toBe('hotovo')
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(p.instalacia(), 'treba ju otvoriť z plochy').toBe('pridana')
  })
  it('kto okno zavrie, ostáva pri krokoch', async () => {
    const { p, ponukni } = zaloz()
    ponukni('dismissed')
    expect(await p.nainstaluj()).toBe('zrusene')
    expect(p.instalacia()).toBe('navod_android')
  })
  it('pridanie cez ponuku prehliadača spozná tiež', () => {
    const { p, okno, zmena } = zaloz()
    okno.dispatchEvent(new Event('appinstalled'))
    expect([p.instalacia(), zmena.mock.calls.length]).toEqual(['pridana', 1])
  })
  it('karta, ktorá sa zmenila na okno aplikácie, ide rovno ďalej', () => {
    const { p, okno, rezim, zmena } = zaloz()
    okno.dispatchEvent(new Event('appinstalled'))
    rezim.matches = true
    rezim.dispatchEvent(new Event('change'))
    expect(p.instalacia()).toBe('netreba')
    expect(zmena.mock.calls.length).toBeGreaterThan(1)
  })
})
