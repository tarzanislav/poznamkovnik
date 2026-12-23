// SPDX-License-Identifier: AGPL-3.0-only
import type { Priestor } from './priestor'
import type { Schranka } from './schranka'

/** Väzby a nastavenia z `wrangler.jsonc`. Tajomstvá Worker nemá žiadne (0002 §13). */
export interface Prostredie {
  readonly PRIESTOR: DurableObjectNamespace<Priestor>
  readonly SCHRANKA: DurableObjectNamespace<Schranka>
  /** `vypnute`; hodnota `zapnute` zatiaľ nemá v kóde žiadny účinok (0002 §8.4). */
  readonly PRILOHY: string
  /** `zapnute` = server doručuje upozornenia do zavretej aplikácie (0009 B); čokoľvek iné = vypnuté. */
  readonly UPOZORNENIA: string
  /** Najstaršia verzia aplikácie, ktorú server prijme (0002 §7). */
  readonly APLIKACIA_MIN: string
  /** Pôvody navyše pre vývoj, oddelené čiarkou; na ostrom serveri prázdne. */
  readonly POVODY_NAVYSE: string
  readonly UCTY_MAX: string
  /** Objem všetkých radov spolu v MB, po ktorom sa nezakladajú nové priestory (0002 §9). */
  readonly VELKOST_MAX_MB: string
  readonly RIADKY_MAX: string
  readonly CITANIE_MAX: string
  readonly PRIESTORY_ADRESA_MAX: string
  /** Koľko dní má nový priestor menší denný podiel; `0` rozdiel vypne, napr. pri obnove po strate servera. */
  readonly CERSTVE_DNI: string
}

/** Všetky objekty bežia v jurisdikcii EÚ (0002 §13). */
export const objektPriestoru = (env: Prostredie, priestor: string): DurableObjectStub<Priestor> => {
  const ns = env.PRIESTOR.jurisdiction('eu')
  return ns.get(ns.idFromName(priestor))
}
export const objektSchranky = (env: Prostredie, meno: string): DurableObjectStub<Schranka> => {
  const ns = env.SCHRANKA.jurisdiction('eu')
  return ns.get(ns.idFromName(meno))
}
/** Objekt s počítadlami celej služby (0002 §8.1). */
export const objektBrana = (env: Prostredie): DurableObjectStub<Schranka> => objektSchranky(env, 'brana')

/** Odkazy autorovi (0005) majú vlastný objekt, aby ich zahltenie nezdržalo bránu. */
export const objektOdkazov = (env: Prostredie): DurableObjectStub<Schranka> => objektSchranky(env, 'odkazy')

/** Číselné nastavenie; preklep v ňom nesmie limit vypnúť, preto platí prísnejšia náhrada. */
export function nastavenie(text: string | undefined, nahrada: number): number {
  return text !== undefined && /^\d{1,9}$/.test(text) ? Number(text) : nahrada
}
