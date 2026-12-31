// SPDX-License-Identifier: MPL-2.0
import { tvarDvoch } from '../mnozne'
import type { TextyPridania } from './sk'

export const en: TextyPridania = {
  ciele: { spolocna: 'Shared board', moja: 'My board', nastenka: 'Board', nakup: 'Shopping', poznamka: 'Note', pripomienka: 'Reminder', recept: 'Recipe' },
  vidi: { rodina: 'family can see it', ja: 'only me' },
  coZToho: 'What to use',
  formy: { odkaz: 'Link', kod: 'Code', text: 'Text', fotka: 'Photo' },
  fotiek: (n: number) => `${n} ${tvarDvoch(n, 'photo', 'photos')}`,
  pozera: 'Checking the photo for a code…',
  uklada: 'Saving…',
  upravitText: 'Edit text',
  upravit: 'Edit',
  hotovo: { spolocna: 'Added to the shared board', moja: 'Added to your board', poznamka: 'Added to Notes', pripomienka: (kedy: string) => `Reminder set: ${kedy}`, recept: 'Added to Recipes' },
  nic: 'Nothing was added',
  otvoritZnova: 'Choose again',
  vlozit: 'Paste what I copied',
  vybrat: 'Choose a photo',
  prazdna: 'There is nothing copied.',
  podrz: 'Hold your finger in the field and choose Paste.',
  stlac: (klaves: string) => `Click the field and press ${klaves} + V.`,
  pusti: 'Drop it here',
  neznamy: 'You can add a link, text or a picture here.',
  ako: 'How to add something here',
  android: ['In any app, tap Share and choose Poznámkovník.', 'Then tap where it should go. Done.', 'For a QR code, a photo or a screenshot is enough; it is read for you.'],
  iphone: ['Tap Copy on a link, text or photo.', 'Here, tap Add to the board and then Paste what I copied.', 'For a QR code, take a photo or copy a screenshot; it is read for you.'],
  pocitac: (klaves: string) => [`Copy a link, text or a picture and press ${klaves} + V here.`, 'Or just drag it here with the mouse.', 'A QR code in a picture is read for you.'],
}
