// SPDX-License-Identifier: MPL-2.0
//
// Čo sa medzi dvoma stavmi repozitára zmenilo na spôsobe kontroly, zostavenia a nasadenia. Bez závislostí.
//   node scripts/kontrola-zmien.mjs <repozitár> <commit>             riadky do súhrnu
//   node scripts/kontrola-zmien.mjs <repozitár> <commit> --postup    skončí chybou, ak sa zmenil samotný postup
//
// Zásada: čo nie je na zozname bežného obsahu, patrí k spôsobu nasadenia. Nový súbor na novom mieste sa tak
// vlastníkovi ukáže, aj keď naň tu nikto nemyslel.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/** Bežný obsah: kód aplikácie a servera, texty, testy, dokumentácia. V úlohách s kľúčmi sa nespúšťa. */
const BEZNE = [
  /^(app|server|packages\/(jadro|protokol))\/(src|test)\//,
  /^app\/(public\/|index\.html$)/,
  /^src-tauri\/(src\/|licencie-(android|windows)\.txt$|gen\/android\/app\/src\/main\/(java|res)\/)/,
  /^(docs|obsah|skusky|scripts\/test)\//,
  /^(README|SECURITY)\.md$/,
  /(^|\/)LICENSE$/,
]
/** Pre človeka; platí prvý riadok, ktorý sedí. */
const SKUPINY = [
  [/^\.github\//, 'postup kontroly, nasadenia a vydania'],
  [/^(scripts|packages\/nasadenie|src-tauri\/nastroje)\//, 'skripty a nástroje, ktoré kontrolujú, nasadzujú alebo podpisujú'],
  [/^(adresy|odkazy|src-tauri\/podpis)\.json$/, 'adresy služby a verejné kľúče'],
  [/(^|\/)wrangler[^/]*\.jsonc$/, 'nastavenie servera v Cloudflare'],
  [/(^|\/)(package\.json|pnpm-(lock|workspace)\.yaml|Cargo\.(toml|lock)|verification-metadata\.xml|gradle-wrapper\.\w+)$/, 'cudzie knižnice a nástroje'],
  [/^/, 'zostavenie aplikácie a ostatné'],
]
/** Samotný postup: kto ho mení, mení aj to, čo beží s kľúčmi. Taká žiadosť potrebuje štítok (kontroly.yml). */
const POSTUP = /^(\.github|scripts|packages\/nasadenie|src-tauri\/nastroje)\//

const git = (koren, ...a) => execFileSync('git', ['-C', koren, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] })

/** Číslo verzie stúpa pri každom vydaní. Keby sa hlásilo ako zmena postupu, nikto by hlásenie nečítal. */
function lenVerzia(koren, zaklad, cesta) {
  if (!/(^|\/)package\.json$/.test(cesta)) return false
  try {
    const [a, b] = [zaklad, 'HEAD'].map((c) => {
      const { version, ...ostatne } = JSON.parse(git(koren, 'show', `${c}:${cesta}`))
      return JSON.stringify(ostatne)
    })
    return a === b
  } catch {
    // Súbor pribudol, zmizol alebo sa nedá prečítať.
    return false
  }
}

/** Všetky súbory, ktoré sa od commitu `zaklad` líšia. Porovnáva dva stavy, takže na spôsobe zlúčenia nezáleží. */
function zmenene(koren, zaklad) {
  // Presunutý súbor je zmazaný starý a pridaný nový; inak by sa presun zo stráženého miesta stratil.
  const cesty = git(koren, 'diff', '--name-only', '--no-renames', '--no-ext-diff', '-z', zaklad, 'HEAD', '--').split('\0').filter(Boolean)
  return cesty.filter((c) => !lenVerzia(koren, zaklad, c))
}

/** @returns {string[]} zmenené súbory, ktoré rozhodujú o kontrole, zostavení alebo nasadení */
export const zmenySposobu = (koren, zaklad) => zmenene(koren, zaklad).filter((c) => !BEZNE.some((r) => r.test(c)))
export const zmenyPostupu = (koren, zaklad) => zmenene(koren, zaklad).filter((c) => POSTUP.test(c))
export const jeBezne = (cesta) => BEZNE.some((r) => r.test(cesta))

/** @returns {string[]} riadky zoznamu podľa skupín */
export function vypisSkupin(cesty) {
  const skupiny = new Map()
  for (const c of cesty) {
    const meno = SKUPINY.find(([r]) => r.test(c))[1]
    skupiny.set(meno, [...(skupiny.get(meno) ?? []), c])
  }
  const poradie = SKUPINY.map(([, meno]) => meno)
  return [...skupiny].sort(([a], [b]) => poradie.indexOf(a) - poradie.indexOf(b)).map(([meno, su]) => {
    const vypis = su.slice(0, 12).map((c) => `\`${c.replaceAll('`', '')}\``).join(', ')
    return `- ${meno}: ${vypis}${su.length > 12 ? ` a ďalších ${su.length - 12}` : ''}`
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [koren, zaklad, volba] = process.argv.slice(2)
  const cesty = volba === '--postup' ? zmenyPostupu(koren, zaklad) : zmenySposobu(koren, zaklad)
  console.log(cesty.length ? vypisSkupin(cesty).join('\n') : 'Spôsob kontroly, zostavenia a nasadenia sa nemení.')
  if (volba === '--postup' && cesty.length > 0) process.exit(1)
}
