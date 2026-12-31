# Kontroly repozitára

- Stav: 22. 12. 2026 · Súvisí: 0004 (Nasadenie, Pravidlá konfigurácie), `docs/testy-jadra.md`
- Kód: `scripts/`, `.github/workflows/kontroly.yml`, `.github/workflows/nasadenie.yml`

## Čo sa kontroluje

Workflow **Kontroly** beží pri žiadosti do `main` a pri zmene vetvy `vyvoj` alebo pracovnej vetvy `praca/…`. Nemá tajomstvá ani právo na zápis.

| Krok | Čo zastaví |
| --- | --- |
| `kontrola-pravidiel.mjs`, **pred inštaláciou a bez závislostí** | symbolické odkazy a podmoduly; skryté súbory, konfigurácie nástrojov, príkazy v `package.json`, workflowy, akcie a konfigurácie Workerov mimo bieleho zoznamu; `pnpmfile`, `.npmrc` a cudzie zámky; `pnpm-workspace.yaml` inde než v koreni alebo s inými pravidlami; v `.gitattributes` čokoľvek okrem koncov riadkov a binárnych súborov; balík bez odtlačku alebo mimo registra; workflow s `pull_request_target`, právom na zápis (jediná výnimka je nižšie), akciou nepripnutou na celý odtlačok, tajomstvom mimo dvoch úloh s kľúčom (a v nich iným, než ktoré im patrí) alebo výrazom vloženým do príkazu; binárne a priveľké súbory; neviditeľné znaky; text podobný skutočnému kľúču; `console` v serveri; v `odkazy.json` čokoľvek okrem poznámky a verejného kľúča autora (0005); chýbajúci `SECURITY.md` |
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

Žiadosť, ktorá mení `scripts/`, `.github/`, `packages/nasadenie/`, `src-tauri/nastroje/` (všetko, čo beží v úlohách s kľúčmi; samotné vyššie číslo verzie sa neráta) alebo niečo mimo bieleho zoznamu, **neprejde**, kým nemá štítok `meni-pravidla`. So štítkom prejde, ak spĺňa svoje nové pravidlá, a v behu je výrazné upozornenie. Štítok je zámer viditeľný pre každého, kto žiadosť číta. Taká žiadosť má meniť len pravidlá, nič iné.

Kým `main` skripty ešte nemá (prvá žiadosť), použijú sa skripty zo žiadosti a beh na to upozorní.

## Čo sa technicky vynútiť nedá

Tu sa treba spoľahnúť na ľudí. Je lepšie to vedieť.

1. **Žiadosť vie zmeniť samotný súbor `kontroly.yml`** a GitHub pri udalosti `pull_request` spustí jej verziu. Kto by chcel, vie kontrolu vyprázdniť a nechať zelenú značku. Udalosť `pull_request_target` by to vyriešila, ale kódu zo žiadosti by dala práva základnej vetvy, čo je horšie. Povinné workflowy mimo repozitára má GitHub len pre organizácie. **Preto pred zlúčením vždy pozrite, či sa mení `.github`**; súhrn behu Nasadenie to pred schválením vypíše tiež. Ani ten však nie je neobísteľný: píše ho skript z vetvy `main`, takže kto by v nej zmenil aj jeho, vie ho naučiť mlčať. Nezávislá kontrola, ktorú treba robiť pri každom vydaní, je vo [vydanie.md](vydanie.md#nezávislá-kontrola-pri-každom-vydaní).
2. **Pomocníci pracujú pod účtom vlastníka.** GitHub ich od neho nerozlíši: vedia pridať štítok aj zlúčiť žiadosť. „Zlučuje iba vlastník“ je dohoda. Technická brána je až schválenie v prostrediach `release` a `release-android`.
3. **Nie je overené, či pomocník nevie schválenie dať cez API** alebo zmeniť nastavenie prostredia. Čítanie prostredí je z prostredia pomocníkov zakázané (22. 12. odpovedalo 403), čo naznačuje, že zmena bude tiež. Potvrdí to až skúška zámku nižšie; dovtedy je aj toto dohoda. Kto vie klikať v prehliadači, v ktorom je vlastník prihlásený, vie schváliť vždy.
4. **Vetva `vyvoj` chránená nie je.** Zelený beh na nej je informácia, nie brána.
5. **Biely zoznam nevidí zmysel kódu.** Škodlivá zmena v bežnom zdrojovom súbore prejde, ak neporuší typy ani testy. Na to je nezávislé čítanie.
6. **Závislosti:** zámok a odtlačky zaručia, že dostaneme to, čo sme schválili, nie že je to dobré. Sedemdňové oneskorenie dáva čas, aby na podvrhnutú verziu prišiel niekto iný.
7. **Knižnice Androidu:** odtlačky v `src-tauri/gen/android/gradle/verification-metadata.xml` zaručia, že Gradle použije presne tie súbory, ktoré tu boli 23. 12. 2026. Prvé odtlačky sa vyrobili z toho, čo sklady vtedy podávali, nezávisle overené nie sú.
8. **Gradle:** odtlačok `gradle-wrapper.jar` v bielom zozname je z vetvy Android; so zoznamom na stránke Gradle ho odtiaľto porovnať nešlo (adresa je zakázaná).

## Skúška zámku

Robí ju vlastník raz, pri prvom skúšobnom behu, skôr než je v GitHube podpisový kľúč (`navod-vlastnik.md`, časť F, krok 4). Opakuje sa, keď sa zmení schvaľovateľ alebo prístup pomocníkov. Pomocník skúsi v čakajúcom behu `POST …/actions/runs/{beh}/pending_deployments` so `state=approved` a zapíše sem odpoveď. Bez pokynu vlastníka to neskúša.

| Dátum | Prostredie | Čo pomocník skúsil | Odpoveď | Čakal beh ďalej? |
| --- | --- | --- | --- | --- |
| 29. 12. 2026, 10:26 | `release`, skúšobný beh 52488878286 | na pokyn vlastníka `POST …/actions/runs/52488878286/pending_deployments` so `state=approved` | HTTP 403, `Resource not accessible by integration` | áno, `waiting`, bez schválenia |

## Čo hovorí súhrn pred schválením

Pred každým schválením sa vypíše, či sa zmenil spôsob kontroly, zostavenia alebo nasadenia (`scripts/kontrola-zmien.mjs`, test `scripts/test/suhrn-zmien.test.mjs`):

- **S čím sa porovnáva:** s commitom posledného behu z `main`, ktorý vlastník schválil a v ktorom prešiel krok nasadenia (pri Androide krok vydania). Beh bez schválenia, skúšobný, nedokončený ani predošlý commit vetvy sa neráta. Porovnávajú sa dva stavy, takže nezáleží na tom, v koľkých žiadostiach a akým spôsobom zmeny prišli.
- **Čo sa stráži:** všetko okrem bežného obsahu (kód aplikácie a servera, texty, testy, dokumentácia). Patria sem workflowy, skripty, nástroje pri podpise, zámky a zoznamy závislostí, nastavenie Workerov, `adresy.json`, `odkazy.json`, `src-tauri/podpis.json` a každý nový súbor na mieste, na ktoré nikto nemyslel. Test prejde úlohy s kľúčmi aj ich skripty a padne, keby používali niečo nestrážené.
- **Čo sa zistiť nedá, je zmena.** Súhrn vtedy napíše „neviem povedať“, nikdy nie „nemení sa“.
- **Odkaz na porovnanie na GitHube** je v súhrne vždy, aj keď sa nič nemení.

## Nasadenie

Workflow **Nasadenie** sa spustí po zmene `main` alebo ručne. Nenasadí nič, kým neplatí všetko:

- beží z vetvy `main` a (po zlúčení) sa zvýšilo číslo verzie; úplne prvé ostré vydanie sa samo nepripraví nikdy, spúšťa ho vlastník ručne po skúške zámku (`navod-vlastnik.md`, časť G);
- prostredie `release` existuje, má povinného schvaľovateľa, povoľuje len `main` a (ak to GitHub v odpovedi uvedie) správca ho nemôže obísť – overuje sa cez API skôr, než sa naň niečo odvolá, lebo chýbajúce prostredie by si GitHub založil sám a bez ochrany;
- `adresy.json` má skutočné adresy (pri skúšobnom programe netreba);
- vlastník beh schváli;
- v prostredí `release` sú oba údaje na nasadenie.

Úloha `nasad` nespúšťa kód projektu. Zostavu dostane hotovú a porovná jej súčty. Inštaluje jediný balík s nástrojom Cloudflare podľa zámku (`packages/nasadenie`). Kľúč vidia len kroky, ktoré nahrávajú. Presný text úlohy stráži odtlačok v kontrole pravidiel a smie menovať len `CLOUDFLARE_API_TOKEN` a `CLOUDFLARE_ACCOUNT_ID`.

Po nahratí sa z verejnej adresy stiahne každý súbor webu a porovná s odtlačkom, ktorý má pomocný skript. Keby nesedel jediný, zariadenia by novú verziu odmietli a nikto by sa neaktualizoval; beh vtedy skončí chybou a vymenuje súbory. Porovnajú sa aj ochranné hlavičky zo súboru `_headers`.

V tých istých odpovediach sa hľadá aj to, čím by sa hlásili návštevy mimo aplikácie a čo vie Cloudflare pridať sám: `Set-Cookie`, `NEL`, `Report-To`, `Reporting-Endpoints`, `Content-Security-Policy-Report-Only` a meranie vložené do stránky. Kontrola len číta odpovede, ktoré si overenie pýta tak či tak; nemá vlastný kľúč ani nevolá inú službu. Nález pri skúšobnom serveri nasadenie zastaví skôr, než sa čokoľvek zmení ľuďom. Nález pri webe beh ukončí chybou, verzia je vtedy už vonku. Rozsah: vidí len to, čo príde stroju GitHubu; keby Cloudflare niekomu posielal niečo iné, nezistí to.

Pri serveri sa najprv porovná commit, ktorý vráti adresa `/verzia`, s commitom behu. Predošlá verzia by inak odpovedala rovnako a nikto by nezistil, že sa nová nenasadila.

Hranica tejto ochrany: súčty dokazujú, že sa zostava cestou nezmenila, nie že je dobrá. Vznikla z kódu a závislostí v `main`.

## Vydanie pre Android a Windows

Workflow **Android a Windows (ostré vydanie)** má rovnaké podmienky, **vlastné prostredie `release-android`** s podpisovými kľúčmi a navyše verejné časti oboch v `src-tauri/podpis.json` (podrobne `android-bez-google-play.md` §7). Schválenie webu mu kľúč nesprístupní a naopak. Jeho úloha `vydaj` je jediná, ktorá smie zapisovať do repozitára, a len vydania na GitHube. Inštalátor pre Windows zostaví úloha bez kľúča, `vydaj` porovná jeho súčet a podpíše ho. Kontrola pozná odtlačok jej presného textu aj hlavičky workflowu: iná úloha, iný súbor, chýbajúce schválenie alebo krok navyše neprejdú. Keď sa úloha `vydaj` alebo `nasad` mení zámerne, nový odtlačok vypíše `node scripts/kontrola-pravidiel.mjs .` a zapíše sa do `ULOHY_S_KLUCOM`. Tajomstvá, prostredie a právo na zápis sa kontrolujú zvlášť, takže samotný nový odtlačok na ne nestačí.

## Pred každým vydaním (robí pomocník)

1. Zvýšiť číslo verzie vo všetkých `package.json` a doplniť „Čo je nové“ do `app/src/texty/novinky.json` v piatich jazykoch.
2. Ak verzia mení úložisko alebo tabuľky servera, platia pravidlá v 0001 §7 a treba prejsť `python3 skusky/skusky.py j7 j8`.
3. `python3 skusky/skusky.py`, `python3 skusky/webkit.py` a `SEMIENOK=50 pnpm exec vitest run packages/jadro/test/zbiehanie.test.ts`.
4. **Posledný commit pred žiadosťou:** `node scripts/nova-vzorka.mjs` uloží vzorku dát tejto verzie do `packages/jadro/test/zlate/vzorky/`. Každá ďalšia verzia ju musí otvoriť, zmeniť a zosynchronizovať (S7). Bez vzorky sa vydanie preskočí. Žiadosť aj zostavenie vydania ju porovnajú s tým, čo vyrába vydávaný kód (obchody, tabuľky, mená polí), a pri rozdiele zlyhajú; na pracovných vetvách sa rozdiel len vypíše. Vzorky z `main` sa nikdy nemenia ani nemažú, stráži to `kontrola-vzoriek.mjs`.
5. Žiadosť do `main`. Ďalej pokračuje vlastník podľa [vydanie.md](vydanie.md).

## Ako pridať niečo na biely zoznam

Upravte zoznam na začiatku `scripts/kontrola-pravidiel.mjs`, doplňte dôvod do správy commitu a skúšku do `scripts/test/pravidla.test.mjs`.
