// SPDX-License-Identifier: MPL-2.0
//
// Druhý, nezávislý podpis verzie pre Windows (0015, Aktualizácie): SLH-DSA-SHA2-128s podľa FIPS 205. Bez závislostí,
// počíta ho OpenSSL v Node 24; staršie Node ho nevie a skončí chybou. V aplikácii ho overuje modul podpis2.rs.
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'

/** Účel podpisu (kontext SLH-DSA), rovnaký ako v aplikácii. Nemenná hodnota. */
export const UCEL = Buffer.from('poznamkovnik-aktualizacia-windows-1')
export const DLZKA_KLUCA = 64
export const DLZKA_PODPISU = 7856

// Začiatok zápisu kľúča (PKCS #8 a SPKI, RFC 9909); za ním sú už len samotné bajty kľúča.
const TAJNY = Buffer.from('3052020100300b06096086480165030403140440', 'hex')
const VEREJNY = Buffer.from('3030300b0609608648016503040314032100', 'hex')

function kluc(vytvor, bajty, type) {
  const k = vytvor({ key: bajty, format: 'der', type })
  if (k.asymmetricKeyType !== 'slh-dsa-sha2-128s') throw new Error(`Druhý podpis potrebuje Node 24 alebo novší, toto je ${process.version}.`)
  return k
}

/** Podpis a overenie; testy ich na staršom Node nahradia knižnicou @noble/post-quantum. */
export const OPENSSL = {
  podpis: (tajny, text) => sign(null, text, { key: kluc(createPrivateKey, Buffer.concat([TAJNY, tajny]), 'pkcs8'), context: UCEL }),
  over: (verejny, text, podpis) => verify(null, text, { key: kluc(createPublicKey, Buffer.concat([VEREJNY, verejny]), 'spki'), context: UCEL }, podpis),
}

/** `tajny` je 64 bajtov zo súboru druhého kľúča. Výsledok je base64. */
export function podpis2(tajny, text, slh = OPENSSL) {
  if (tajny.length !== DLZKA_KLUCA) throw new Error('V súbore druhého kľúča nie je podpisový kľúč.')
  return Buffer.from(slh.podpis(tajny, Buffer.from(text))).toString('base64')
}

/** `verejny` je windowsSlhDsa zo src-tauri/podpis.json. Tvar sa posudzuje rovnako prísne ako v aplikácii. */
export function plati2(verejny, text, podpis, slh = OPENSSL) {
  const bajty = Buffer.from(String(podpis), 'base64')
  if (!/^[0-9a-f]{64}$/.test(verejny ?? '') || bajty.length !== DLZKA_PODPISU || bajty.toString('base64') !== podpis) return false
  return slh.over(Buffer.from(verejny, 'hex'), Buffer.from(text), bajty)
}
