// SPDX-License-Identifier: MPL-2.0
//
// WebCrypto počíta v inom vlákne a v skutočnom čase. Simulovaný aj riadený čas by medzitým prebehol o celé minúty a test
// by padal podľa toho, ako je stroj vyťažený. Preto sa tu ráta, koľko výpočtov beží, a kým nejaký beží, čas stojí:
// v simulovanom svete trvajú nula, tak ako výpočty knižnice @noble.

const immediate = globalThis.setImmediate
let bezi = 0

const { subtle } = globalThis.crypto
for (const meno of ['importKey', 'exportKey', 'generateKey', 'encrypt', 'decrypt', 'sign', 'verify', 'digest', 'deriveBits', 'deriveKey', 'wrapKey', 'unwrapKey'] as const) {
  const povodne = subtle[meno] as (...x: unknown[]) => Promise<unknown>
  const ratane = async (...x: unknown[]): Promise<unknown> => {
    bezi++
    try {
      return await povodne.apply(subtle, x)
    } finally {
      bezi--
    }
  }
  Object.defineProperty(subtle, meno, { value: ratane, configurable: true, writable: true })
}

/** Splní sa, keď nebeží žiadny výpočet ani nič, čo naň nadviazalo. Dokým nič nebeží, nestojí to ani jednu otočku. */
export async function dobehniPracu(): Promise<void> {
  // Po otočke `setImmediate` sú vykonané všetky mikroúlohy; až vtedy vidno, či výsledok nespustil ďalší výpočet.
  while (bezi > 0) await new Promise<void>((s) => immediate(s))
}
