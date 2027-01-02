// SPDX-License-Identifier: MPL-2.0
// Texty pre veci, ktoré prídu do aplikácie zvonku (0025). Sťahujú sa až s nimi; pravidlá sú rovnaké ako v ../sk.ts.

import { sPoctom } from '../mnozne'

export const sk = {
  ciele: { spolocna: 'Nástenka spoločná', moja: 'Nástenka moja', nastenka: 'Nástenka', nakup: 'Nákup', poznamka: 'Poznámka', pripomienka: 'Pripomienka', recept: 'Recept' },
  vidi: { rodina: 'uvidí rodina', ja: 'len ja' },
  coZToho: 'Čo z toho',
  formy: { odkaz: 'Odkaz', kod: 'Kód', text: 'Text', fotka: 'Fotka' },
  fotiek: (n: number) => sPoctom(n, 'fotka', 'fotky', 'fotiek'),
  pozera: 'Pozerá sa, či na fotke nie je kód…',
  uklada: 'Ukladá sa…',
  upravitText: 'Upraviť text',
  upravit: 'Upraviť',
  hotovo: { spolocna: 'Pridané na spoločnú Nástenku', moja: 'Pridané na Nástenku', poznamka: 'Pridané do Poznámok', pripomienka: (kedy: string) => `Pripomenie sa: ${kedy}`, recept: 'Pridané do Receptov' },
  nic: 'Nič sa nepridalo',
  otvoritZnova: 'Vybrať znova',
  vlozit: 'Vložiť skopírované',
  vybrat: 'Vybrať fotku',
  prazdna: 'Nič skopírované tu nie je.',
  podrz: 'Podrž prst v poli a vyber Prilepiť.',
  stlac: (klaves: string) => `Klikni do poľa a stlač ${klaves} + V.`,
  pusti: 'Pusti to sem',
  neznamy: 'Sem sa dá dať odkaz, text alebo obrázok.',
  ako: 'Ako sem niečo pridať',
  android: ['V hocijakej aplikácii ťukni na Zdieľať a vyber Poznámkovník.', 'Potom ťukni, kam to dáme. Hotovo.', 'QR kód stačí odfotiť alebo poslať jeho snímku, prečíta sa sám.'],
  iphone: ['Pri odkaze, texte alebo fotke ťukni na Kopírovať.', 'Tu ťukni na Pridať na nástenku a na Vložiť skopírované.', 'QR kód stačí odfotiť alebo skopírovať jeho snímku, prečíta sa sám.'],
  pocitac: (klaves: string) => [`Skopíruj odkaz, text alebo obrázok a tu stlač ${klaves} + V.`, 'Alebo to sem rovno pretiahni myšou.', 'Z obrázka s QR kódom sa kód prečíta sám.'],
}
export type TextyPridania = typeof sk
