// SPDX-License-Identifier: MPL-2.0
//
// Záchranná záloha na serveri (0003 §6): koreň účtu zašifrovaný kľúčom zo záchranného kódu.

import { type Bajty, cestaZachrany, type IdHex, STAV_ZALOHY } from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import type { Prostredie } from '../prostredie'
import type { Podpisujuci } from '../sifrovanie/karta'
import { kluceZachrany, otvorZalohu, podpisanyPrepis, textNaKod, vyrobZalohu } from '../sifrovanie/zachrana'

const url = (p: Prostredie, id: IdHex): string => p.server + cestaZachrany(id)

/** Je záloha na serveri? `zrusena` = zrušil ju tento účet (nový kód); starý kód sa už nikdy neobnovuje. */
export async function stavZalohy(p: Prostredie, id: IdHex): Promise<'je' | 'chyba' | 'zrusena'> {
  const o = await p.fetch(url(p, id))
  if (o.ok) return 'je'
  if (o.status === STAV_ZALOHY.chyba) return 'chyba'
  if (o.status === STAV_ZALOHY.zrusena) return 'zrusena'
  throw new Chyba('offline')
}

async function zapis(p: Prostredie, id: IdHex, identita: Podpisujuci, zaloha: Uint8Array): Promise<void> {
  // Server prijme len novší čas; hodiny zariadenia mohli medzitým cúvnuť, preto druhý pokus s odstupom.
  for (const posun of [0, 12 * 3_600_000]) {
    const o = await p.fetch(url(p, id), { method: 'PUT', body: podpisanyPrepis(id, identita, zaloha, p.teraz() + posun) })
    if (o.ok) return
    if (o.status !== 409) throw new Chyba(o.status === 507 ? 'plne' : 'offline', `záloha: ${o.status}`)
  }
  throw new Chyba('ine', 'server má novšiu zálohu')
}

export const nahrajZalohu = (p: Prostredie, kod: Uint8Array, identita: Podpisujuci, koren: Uint8Array): Promise<void> => {
  const z = kluceZachrany(kod)
  return zapis(p, z.id, identita, vyrobZalohu(z, koren))
}
export const zmazZalohu = (p: Prostredie, id: IdHex, identita: Podpisujuci): Promise<void> => zapis(p, id, identita, new Uint8Array())

/** Koreň účtu podľa kódu. Nesprávny kód, chýbajúca, cudzia alebo zmenená záloha → `neplatne`. */
export async function korenZKodu(p: Prostredie, text: string): Promise<{ readonly koren: Bajty; readonly kod: Bajty }> {
  const kod = textNaKod(text)
  if (kod === undefined) throw new Chyba('neplatne', 'Kód má preklep')
  const z = kluceZachrany(kod)
  let o: Pick<Response, 'ok' | 'status' | 'arrayBuffer'>
  try {
    o = await p.fetch(url(p, z.id))
  } catch (e) {
    throw new Chyba('offline', 'server neodpovedá', { cause: e })
  }
  if (o.status === STAV_ZALOHY.chyba) throw new Chyba('neplatne', 'K tomuto kódu záloha nie je')
  if (o.status === STAV_ZALOHY.zrusena) throw new Chyba('neplatne', 'Tento kód už neplatí: účet má novší, alebo bol zmazaný')
  if (!o.ok) throw new Chyba('offline', `záloha: ${o.status}`)
  try {
    return { koren: otvorZalohu(z, new Uint8Array(await o.arrayBuffer())), kod }
  } catch {
    throw new Chyba('neplatne', 'Záloha sa týmto kódom nedá otvoriť')
  }
}
