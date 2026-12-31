// SPDX-License-Identifier: MPL-2.0
// Obrázky ku kresby.ts. Len pre stránku lístka, do bežnej aplikácie nejdú.

import balony from '../obrazky/kresba-prazdne-dni.webp?url'
import svetielko from '../obrazky/kresba-prazdne-napady.webp?url'
import macka from '../obrazky/kresba-prazdne-nic-sa-nenaslo.webp?url'
import zapisnik from '../obrazky/kresba-prazdne-poznamky.webp?url'
import kuchyna from '../obrazky/kresba-prazdne-recepty.webp?url'
import stolik from '../obrazky/kresba-prazdne-rodina.webp?url'
import prasiatko from '../obrazky/kresba-prazdne-rozpocet.webp?url'
import kosik from '../obrazky/kresba-prazdne-nakupy.webp?url'
import caj from '../obrazky/kresba-prazdne-vybavene.webp?url'
import bylinky from '../obrazky/listok/bylinky.webp?url'
import hviezdy from '../obrazky/listok/hviezdy.webp?url'
import jar from '../obrazky/listok/jar.webp?url'
import jesen from '../obrazky/listok/jesen.webp?url'
import leto from '../obrazky/listok/leto.webp?url'
import radio from '../obrazky/listok/radio.webp?url'
import ranajky from '../obrazky/listok/ranajky.webp?url'
import sivaMacka from '../obrazky/listok/siva-macka.webp?url'
import sovaKnihy from '../obrazky/listok/sova-knihy.webp?url'
import steniatko from '../obrazky/listok/steniatko.webp?url'
import vylet from '../obrazky/listok/vylet.webp?url'
import zima from '../obrazky/listok/zima.webp?url'
import type { MenoKresby } from './kresby'

export const SUBORY_KRESIEB: Readonly<Record<MenoKresby, string>> = {
  zapisnik, kuchyna, svetielko, macka, caj, balony, prasiatko, stolik,
  'sova-knihy': sovaKnihy, steniatko, bylinky, vylet, ranajky, radio, jar, leto, jesen, zima, hviezdy, 'siva-macka': sivaMacka, kosik,
}
