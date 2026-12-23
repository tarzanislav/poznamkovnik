// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebVerzia } from './web-verzia'

class Skript extends EventTarget {
  spravy: unknown[] = []
  naSpravu: (co: unknown, port?: MessagePort) => void = () => {}
  constructor(public state: string) {
    super()
  }
  postMessage(co: unknown, [port]: MessagePort[] = []) {
    this.spravy.push(co)
    this.naSpravu(co, port)
  }
  prejdi(stav: string) {
    this.state = stav
    this.dispatchEvent(new Event('statechange'))
  }
}
class Registracia extends EventTarget {
  installing: Skript | null = null
  waiting: Skript | null = null
  active: Skript | null = null
  update = vi.fn(async () => {})
}
class Kontajner extends EventTarget {
  controller: Skript | null = null
  constructor(readonly registracia: Registracia) {
    super()
  }
  register = async () => this.registracia
  getRegistration = async () => this.registracia
}

async function priprava({ prva = false, internet = true } = {}) {
  const r = new Registracia()
  const k = new Kontajner(r)
  if (!prva) k.controller = r.active = new Skript('activated')
  const obnov = vi.fn()
  const cas = { teraz: 0 }
  const w = new WebVerzia(k as unknown as ServiceWorkerContainer, { obnov, teraz: () => cas.teraz, dostupny: async () => internet })
  const nova = vi.fn()
  w.priNovej(nova)
  await w.spusti()
  /** Prehliadač našiel iný skript a sťahuje ho. */
  const najdi = () => {
    r.installing = new Skript('installing')
    r.dispatchEvent(new Event('updatefound'))
    return r.installing
  }
  const stiahni = (s: Skript) => {
    r.installing = null
    r.waiting = s
    s.prejdi('installed')
  }
  const prevezmi = (s: Skript) => {
    r.waiting = null
    r.active = k.controller = s
    k.dispatchEvent(new Event('controllerchange'))
  }
  return { w, r, k, obnov, cas, nova, najdi, stiahni, prevezmi }
}

describe('nová verzia webu', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('prvá inštalácia nie je nová verzia', async () => {
    const p = await priprava({ prva: true })
    // WebKit: riadiaci skript je niekedy nastavený skôr, než sa ohlási stiahnutie, hoci ešte žiadny nebeží.
    const s = p.najdi()
    p.k.controller = s
    p.stiahni(s)
    expect(p.nova).not.toHaveBeenCalled()
    await p.w.dokonciPriStarte(async () => true)
    expect(p.obnov).not.toHaveBeenCalled()
  })

  it('ohlási sa až úplne stiahnutá; prerušené sťahovanie nič neohlási', async () => {
    const p = await priprava()
    const zla = p.najdi()
    p.r.installing = null
    zla.prejdi('redundant')
    expect(p.nova).not.toHaveBeenCalled()
    p.stiahni(p.najdi())
    expect(p.nova).toHaveBeenCalledOnce()
  })

  it('stránku obnoví až po prevzatí a len raz', async () => {
    const p = await priprava()
    const s = p.najdi()
    p.stiahni(s)
    const hotovo = p.w.prejdi()
    await vi.advanceTimersByTimeAsync(10)
    expect(s.spravy).toEqual(['prevezmi'])
    expect(p.obnov).not.toHaveBeenCalled()
    p.prevezmi(s)
    await hotovo
    p.k.dispatchEvent(new Event('controllerchange'))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(p.obnov).toHaveBeenCalledOnce()
  })

  it('keď sa verzia neprevezme, ostane stará a oneskorené prevzatie už stránku samo neobnoví', async () => {
    const p = await priprava()
    const s = p.najdi()
    p.stiahni(s)
    const pokus = expect(p.w.prejdi()).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(5_000)
    await pokus
    p.prevezmi(s)
    expect(p.obnov).not.toHaveBeenCalled()
  })

  it('prevzatie bez ohlásenia (Safari) po chvíli obnoví stránku', async () => {
    const p = await priprava()
    const s = p.najdi()
    p.stiahni(s)
    const hotovo = p.w.prejdi()
    await vi.advanceTimersByTimeAsync(0)
    p.r.waiting = null
    p.r.active = s
    await vi.advanceTimersByTimeAsync(5_000)
    await hotovo
    expect(p.obnov).toHaveBeenCalledOnce()
  })

  it('keď novú verziu prevezme iné okno, toto sa len ponúkne obnoviť', async () => {
    const p = await priprava()
    p.prevezmi(new Skript('activated'))
    expect(p.nova).toHaveBeenCalled()
    expect(p.obnov).not.toHaveBeenCalled()
  })

  it('tichá kontrola dodrží odstup a po výpadku skúsi znova pri najbližšej príležitosti', async () => {
    const p = await priprava()
    await p.w.pozriSa(1_000)
    expect(p.r.update).not.toHaveBeenCalled()
    p.cas.teraz = 1_000
    p.r.update.mockRejectedValueOnce(new TypeError())
    await p.w.pozriSa(1_000)
    await p.w.pozriSa(1_000)
    await p.w.pozriSa(1_000)
    expect(p.r.update).toHaveBeenCalledTimes(2)
  })

  it('odpoveď na „Skontrolovať novú verziu“ je pravdivá', async () => {
    const p = await priprava()
    p.k.controller!.naSpravu = (_, port) => port!.postMessage({ predosla: false, vratena: false })
    vi.useRealTimers()
    expect(await p.w.skontroluj()).toBe('najnovsia')

    // Nová sa našla: odpovie, až keď je celá stiahnutá.
    let s!: Skript
    p.r.update.mockImplementationOnce(async () => void (s = p.najdi()))
    const otazka = p.w.skontroluj()
    await new Promise((h) => setTimeout(h, 5))
    p.stiahni(s)
    expect(await otazka).toBe('pripravena')
    expect(await p.w.skontroluj()).toBe('pripravena')

    for (const [internet, stav] of [[false, 'bez_internetu'], [true, 'nezistene']] as const) {
      const q = await priprava({ internet })
      q.r.update.mockRejectedValueOnce(new TypeError())
      expect(await q.w.skontroluj()).toBe(stav)
      // Sťahovanie sa prerušilo uprostred.
      q.r.update.mockImplementationOnce(async () => void setTimeout((x: Skript) => x.prejdi('redundant'), 5, q.najdi()))
      expect(await q.w.skontroluj()).toBe(stav)
    }
  })

  it('kto sa vrátil na predošlú verziu, môže novú skúsiť znova', async () => {
    const p = await priprava()
    let vratena = false
    p.k.controller!.naSpravu = (co, port) => {
      if (co === 'vrat') vratena = true
      if (co === 'prevezmi') vratena = false
      port!.postMessage(co === 'stav' ? { predosla: true, vratena } : true)
    }
    vi.useRealTimers()
    expect(await p.w.vratPredoslu()).toBe(true)
    expect(p.obnov).toHaveBeenCalledTimes(1)
    expect(await p.w.skontroluj()).toBe('pripravena')
    await p.w.prejdi()
    expect(p.k.controller!.spravy).toContain('prevezmi')
    expect(await p.w.skontroluj()).toBe('najnovsia')
  })

  it('pri štarte prevezme čakajúcu verziu, len ak smie', async () => {
    const p = await priprava()
    const smie = vi.fn(async () => false)
    await p.w.dokonciPriStarte(smie)
    expect(smie).not.toHaveBeenCalled()
    p.stiahni(p.najdi())
    await p.w.dokonciPriStarte(smie)
    expect(p.obnov).not.toHaveBeenCalled()
    smie.mockResolvedValue(true)
    const s = p.r.waiting!
    s.naSpravu = () => p.prevezmi(s)
    void p.w.dokonciPriStarte(smie)
    await vi.advanceTimersByTimeAsync(10)
    expect(p.obnov).toHaveBeenCalledOnce()
  })

  it('A10 verzia, ktorú prehliadač zabudol prevziať, pri štarte nezdrží dlhšie než tri sekundy; ostane ponuka', async () => {
    const p = await priprava()
    const s = p.najdi()
    p.stiahni(s)
    const start = expect(p.w.dokonciPriStarte(async () => true)).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(3_000)
    await start
    expect(p.nova).toHaveBeenCalled()
    // Prevzatie sa spamätalo, keď už človek pracuje: stránka sa mu neobnoví, prejde na ňu sám.
    p.prevezmi(s)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(p.obnov).not.toHaveBeenCalled()
    const prechod = p.w.prejdi()
    await vi.advanceTimersByTimeAsync(2_000)
    await prechod
    expect(p.obnov).toHaveBeenCalledOnce()
  })
})
