// SPDX-License-Identifier: MPL-2.0
import { sPoctom } from '../mnozne'
import type { TextyPridania } from './sk'

export const cs: TextyPridania = {
  ciele: { spolocna: 'Společná nástěnka', moja: 'Moje nástěnka', nastenka: 'Nástěnka', nakup: 'Nákup', poznamka: 'Poznámka', pripomienka: 'Připomínka', recept: 'Recept' },
  vidi: { rodina: 'uvidí rodina', ja: 'jen já' },
  coZToho: 'Co z toho',
  formy: { odkaz: 'Odkaz', kod: 'Kód', text: 'Text', fotka: 'Fotka' },
  fotiek: (n: number) => sPoctom(n, 'fotka', 'fotky', 'fotek'),
  pozera: 'Zjišťuje se, jestli na fotce není kód…',
  uklada: 'Ukládá se…',
  upravitText: 'Upravit text',
  upravit: 'Upravit',
  hotovo: { spolocna: 'Přidáno na společnou Nástěnku', moja: 'Přidáno na Nástěnku', poznamka: 'Přidáno do Poznámek', pripomienka: (kedy: string) => `Připomene se: ${kedy}`, recept: 'Přidáno do Receptů' },
  nic: 'Nic se nepřidalo',
  otvoritZnova: 'Vybrat znovu',
  vlozit: 'Vložit zkopírované',
  vybrat: 'Vybrat fotku',
  prazdna: 'Nic zkopírovaného tu není.',
  podrz: 'Podrž prst v poli a vyber Vložit.',
  stlac: (klaves: string) => `Klikni do pole a stiskni ${klaves} + V.`,
  pusti: 'Pusť to sem',
  neznamy: 'Sem se dá dát odkaz, text nebo obrázek.',
  ako: 'Jak sem něco přidat',
  android: ['V jakékoli aplikaci klepni na Sdílet a vyber Poznámkovník.', 'Pak klepni, kam to dáme. Hotovo.', 'QR kód stačí vyfotit nebo poslat jeho snímek, přečte se sám.'],
  iphone: ['U odkazu, textu nebo fotky klepni na Kopírovat.', 'Tady klepni na Přidat na nástěnku a na Vložit zkopírované.', 'QR kód stačí vyfotit nebo zkopírovat jeho snímek, přečte se sám.'],
  pocitac: (klaves: string) => [`Zkopíruj odkaz, text nebo obrázek a tady stiskni ${klaves} + V.`, 'Nebo to sem rovnou přetáhni myší.', 'Z obrázku s QR kódem se kód přečte sám.'],
}
