# Kontroly repozitára

- Stav: 22. 12. 2026 · Súvisí: 0004 (Nasadenie, Pravidlá konfigurácie), `docs/testy-jadra.md`
- Kód: `scripts/`, `.github/workflows/kontroly.yml`, `.github/workflows/nasadenie.yml`

## Čo sa kontroluje

Workflow **Kontroly** beží pri žiadosti do `main` a pri zmene vetvy `vyvoj` alebo pracovnej vetvy `praca/…`. Nemá tajomstvá ani právo na zápis.

| Krok | Čo zastaví |
| --- | --- |
| `kontrola-pravidiel.mjs`, **pred inštaláciou a bez závislostí** | symbolické odkazy a podmoduly; skryté súbory, konfigurácie nástrojov, príkazy v `package.json`, workflowy, akcie a konfigurácie Workerov mimo bieleho zoznamu; `pnpmfile`, `.npmrc` a cudzie zámky; `pnpm-workspace.yaml` inde než v koreni alebo s inými pravidlami; v `.gitattributes` čokoľvek okrem koncov riadkov a binárnych súborov; balík bez odtlačku alebo mimo registra; workflow s `pull_request_target`, právom na zápis (jediná výnimka je nižšie), akciou nepripnutou na celý odtlačok, tajomstvom mimo nasadenia a vydania alebo výrazom vloženým do príkazu; binárne a priveľké súbory; neviditeľné znaky; text podobný skutočnému kľúču; `console` v serveri; v `odkazy.json` čokoľvek okrem poznámky a verejného kľúča autora (0005); chýbajúci `SECURITY.md` |
| inštalácia | iné verzie než v zámku; balíky mladšie ako 7 dní, bez inštalačných skriptov (`pnpm-workspace.yaml`) |
| `kontrola-vzoriek.mjs` | zmenená alebo zmazaná vzorka dát vydanej verzie |
| `kontrola-licencii.mjs` | iná licencia než MIT, Apache-2.0, BSD, ISC, OFL, MPL-2.0; dve výnimky len pre vývojový simulátor sú v skripte |
| typy, testy | chyba typov; test, ktorý neprešiel alebo je preskočený |
| `kontrola-testov.mjs` | test v stave `hotovy`, ktorý v kóde chýba alebo neprešiel; návrat z `hotovy` na `caka`; test, ktorý zo zoznamu zmizol |
| zostava | web alebo Worker, ktorý sa nedá zostaviť |

To isté sa dá spustiť v počítači: `node scripts/kontrola-pravidiel.mjs .`, `pnpm run typy`, `pnpm run test`.

## Skúšobňa

Workflow **Skúšobňa** (`skusobna.yml`) prejde celú aplikáciu v skutočnom Chrome a v jadre Safari proti skutočnému Workeru v miestnom workerd. Beží po zmene aplikácie, jadra alebo servera na vetvách `vyvoj` a `praca/…`. Tajomstvá nemá. Nie je povinná, lebo závisí od prehliadača na strojoch GitHubu, ale **pred vydaním má byť zelená**.

## Odkiaľ sa berú kontrolné skripty

Zo **základnej vetvy** (`main`), nie zo žiadosti. Žiadosť, ktorá by si kontrolu oslabila, sa tak kontroluje ešte starými pravidlami.

Žiadosť, ktorá mení `scripts/`, `.github/` alebo niečo mimo bieleho zoznamu, **neprejde**, kým nemá štítok `meni-pravidla`. So štítkom prejde, ak spĺňa svoje nové pravidlá, a v behu je výrazné upozornenie. Štítok je zámer viditeľný pre každého, kto žiadosť číta. Taká žiadosť má meniť len pravidlá, nič iné.

Kým `main` skripty ešte nemá (prvá žiadosť), použijú sa skripty zo žiadosti a beh na to upozorní.

## Čo sa technicky vynútiť nedá

Tu sa treba spoľahnúť na ľudí. Je lepšie to vedieť.

1. **Žiadosť vie zmeniť samotný súbor `kontroly.yml`** a GitHub pri udalosti `pull_request` spustí jej verziu. Kto by chcel, vie kontrolu vyprázdniť a nechať zelenú značku. Udalosť `pull_request_target` by to vyriešila, ale kódu zo žiadosti by dala práva základnej vetvy, čo je horšie. Povinné workflowy mimo repozitára má GitHub len pre organizácie. **Preto pred zlúčením vždy pozrite, či sa mení `.github`**; súhrn behu Nasadenie to pred schválením vypíše tiež (číta to z `main`, takže tam už obísť nejde).
2. **Pomocníci pracujú pod účtom vlastníka.** GitHub ich od neho nerozlíši: vedia pridať štítok aj zlúčiť žiadosť. „Zlučuje iba vlastník“ je dohoda. Technická brána je až schválenie v prostredí `release`.
3. **Nie je overené, či pomocník nevie schválenie v `release` dať cez API** alebo zmeniť nastavenie prostredia. Čítanie prostredí je z prostredia pomocníkov zakázané (22. 12. odpovedalo 403), čo naznačuje, že zmena bude tiež; treba to potvrdiť, keď prostredie vznikne. Dovtedy je aj toto dohoda.
4. **Vetva `vyvoj` chránená nie je.** Zelený beh na nej je informácia, nie brána.
5. **Biely zoznam nevidí zmysel kódu.** Škodlivá zmena v bežnom zdrojovom súbore prejde, ak neporuší typy ani testy. Na to je nezávislé čítanie.
6. **Závislosti:** zámok a odtlačky zaručia, že dostaneme to, čo sme schválili, nie že je to dobré. Sedemdňové oneskorenie dáva čas, aby na podvrhnutú verziu prišiel niekto iný.
7. **Gradle:** odtlačok `gradle-wrapper.jar` v bielom zozname je z vetvy Android; so zoznamom na stránke Gradle ho odtiaľto porovnať nešlo (adresa je zakázaná).

## Nasadenie

Workflow **Nasadenie** sa spustí po zmene `main` alebo ručne. Nenasadí nič, kým neplatí všetko:

- beží z vetvy `main` a (po zlúčení) sa zvýšilo číslo verzie;
- prostredie `release` existuje, má povinného schvaľovateľa, povoľuje len `main` a (ak to GitHub v odpovedi uvedie) správca ho nemôže obísť – overuje sa cez API skôr, než sa naň niečo odvolá, lebo chýbajúce prostredie by si GitHub založil sám a bez ochrany;
- `adresy.json` má skutočné adresy (pri skúšobnom programe netreba);
- vlastník beh schváli;
- v prostredí sú oba údaje na nasadenie.

Úloha `nasad` nespúšťa kód projektu. Zostavu dostane hotovú a porovná jej súčty. Inštaluje jediný balík s nástrojom Cloudflare podľa zámku (`packages/nasadenie`). Kľúč vidia len kroky, ktoré nahrávajú.

Hranica tejto ochrany: súčty dokazujú, že sa zostava cestou nezmenila, nie že je dobrá. Vznikla z kódu a závislostí v `main`.

## Vydanie pre Android

Workflow **Android (ostré vydanie)** má rovnaké podmienky a navyše odtlačok podpisového kľúča v `src-tauri/podpis.json` (podrobne `android-bez-google-play.md` §7). Jeho úloha `vydaj` je jediná, ktorá smie zapisovať do repozitára, a len vydania na GitHube. Kontrola pozná odtlačok jej presného textu aj hlavičky workflowu: iná úloha, iný súbor, chýbajúce schválenie alebo krok navyše neprejdú. Keď sa úloha mení zámerne, nový odtlačok vypíše `node scripts/kontrola-pravidiel.mjs .` a zapíše sa do `SO_ZAPISOM`.

## Pred každým vydaním (robí pomocník)

1. Zvýšiť číslo verzie vo všetkých `package.json` a doplniť „Čo je nové“ do `app/src/texty/novinky.json` v piatich jazykoch.
2. `node scripts/nova-vzorka.mjs` uloží vzorku dát tejto verzie do `packages/jadro/test/zlate/vzorky/`. Každá ďalšia verzia ju musí otvoriť, zmeniť a zosynchronizovať (S7). Bez vzorky sa vydanie preskočí. Vzorky z `main` sa nikdy nemenia ani nemažú, stráži to `kontrola-vzoriek.mjs`.
3. Ak verzia mení úložisko alebo tabuľky servera, platia pravidlá v 0001 §7 a treba prejsť `python3 skusky/skusky.py j7 j8`.
4. `python3 skusky/skusky.py`, `python3 skusky/webkit.py` a `SEMIENOK=50 pnpm exec vitest run packages/jadro/test/zbiehanie.test.ts`.
5. Žiadosť do `main`. Ďalej pokračuje vlastník podľa [vydanie.md](vydanie.md).

## Ako pridať niečo na biely zoznam

Upravte zoznam na začiatku `scripts/kontrola-pravidiel.mjs`, doplňte dôvod do správy commitu a skúšku do `scripts/test/pravidla.test.mjs`.
