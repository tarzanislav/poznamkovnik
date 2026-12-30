// SPDX-License-Identifier: MPL-2.0
import { tvarDvoch } from '../mnozne'
import type { TextyFotiek } from './sk'

export const en: TextyFotiek = {
  vidiRodina: 'Your family will see a smaller photo. The larger one stays only on this device.',
  vidiaDospeli: 'The adults will see a smaller photo. The larger one stays only on this device.',
  vidimJa: 'Your other devices will have a smaller photo. The larger one stays only on this one.',
  zmensena: 'This is a smaller photo. The larger one is on the device where it was added.',
  lenTu: 'This photo is only on this device. Nobody else can see it.',
  bezMiesta: 'This photo is only here for now, the space for photos is full. It will be sent by itself once there’s room.',
  neprisla: 'The photo hasn’t arrived here yet.',
  inde: 'The photo is stored only on the device where it was added.',

  otvorit: (n, spolu) => (spolu === 1 ? 'Open photo' : `Open photo ${n} of ${spolu}`),
  poradie: (n, spolu) => (spolu === 1 ? 'Photo' : `Photo ${n} of ${spolu}`),
  priblizit: 'Zoom in',
  oddialit: 'Zoom out',
  otocit: 'Rotate right',
  ulozit: 'Save photo',
  ulozena: 'Photo saved',
  dalsia: 'Next photo',
  predosla: 'Previous photo',
  poslatRodine: 'Show it to the family too',
  poslatDospelym: 'Show it to the adults too',
  poslatMne: 'Send it to my devices too',
  poslana: 'The photo is being sent to the others',

  odstranit: 'Remove photo',
  odstranitOtazka: 'Remove the photo?',
  odstranitText: 'It will disappear for the others too, and you can’t undo this.',

  fotkaReceptu: 'Recipe photo',
  pridat: 'Add a photo',
  vybrat: 'Choose a photo',
  odfotitInu: 'Take another photo',
  vybratInu: 'Choose another photo',
  vymenitOtazka: 'Replace the photo?',
  vymenitText: 'The current one will disappear for the others too, and you can’t undo this.',
  vymenit: 'Replace',

  neotvorila: 'Couldn’t open the photo. Try taking it again or pick another one.',
  naraz: (n) => `You can add up to ${n} ${tvarDvoch(n, 'photo', 'photos')} at once. Add the rest afterwards.`,
  vPoznamke: (n) => `A note can have up to ${n} ${tvarDvoch(n, 'photo', 'photos')}.`,
  lenObrazky: 'Only photos and pictures can be added here.',
  plno: 'The space for photos is full. The photo stayed on this device and will be sent to the others once there’s room.',
  plnoRada: 'Removing old photos from notes and recipes helps. The space is freed after 30 days.',
}
