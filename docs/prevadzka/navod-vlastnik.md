# Návod pre vlastníka: Cloudflare a GitHub krok za krokom

Overené podľa dokumentácie Cloudflare a GitHubu 22. 12. 2026, doména a kľúč 28. 12. 2026. Spolu asi 45 minút, robí sa to raz. Názvy tlačidiel sú po anglicky, tak ako ich uvidíte; stránky sa občas menia, takže drobný rozdiel nevadí. Podľa dokumentácie neoverené sú len mazanie Workera, vrátenie predošlej verzie, presný názov voľby predvolenej vetvy v časti D a nemennosť vydaní v časti E.

**Tri pravidlá, ktoré platia celý čas**

1. **Heslo ani kľúč nikdy nikomu neposielajte**, ani pomocníkovi do rozhovoru. Kľúč skopírujete z Cloudflare rovno do GitHubu a nikam inam. Keby si ho niekto od vás pýtal, je to chyba.
2. **Platobnú kartu zadávate jediný raz, pri kúpe domény** (časť A2). Workers ostávajú v bezplatnom pláne (**Free**). Ak kartu žiada iná stránka alebo vám ponúka platený plán, vráťte sa späť.
3. Ak niečo vyzerá inak než tu, nič nepotvrdzujte a pošlite obrázok obrazovky (bez kľúča).

Pomocníkovi na konci napíšete jedinú vec: **meno domény** z časti A2. Nie je tajné. Do aplikácie ho doplní až po skúške zámku (časť G).

## A. Druhý bezplatný účet Cloudflare (asi 10 minút)

Netreba nový e-mail ani nové heslo. Cloudflare dovoľuje pod jedným prihlásením založiť až päť ďalších bezplatných účtov, ak je vaše prihlásenie staršie ako 7 dní.

1. **Založte účet.**
   - Prihláste sa na `dash.cloudflare.com`.
   - Otvorte zoznam účtov (**Accounts**, alebo názov účtu vľavo hore) a kliknite na **Create Account**.
   - Do názvu napíšte niečo všeobecné, napríklad `Domáce projekty`. Nedávajte tam meno, priezvisko ani názov aplikácie.
   - Potvrďte **Create Account**. Vľavo hore teraz musí byť názov nového účtu. **Skontrolujte to pred každým ďalším krokom.**
2. **Vyberte podadresu.** Beží na nej len skúšobný program z časti F. Ak v účte už niečo beží, nemeňte ju a pokračujte ďalej.
   - V ponuke vľavo kliknite na **Workers & Pages**.
   - Vpravo nájdite **Your subdomain** a kliknite na **Change**. (Pri prvom otvorení sa vás na ňu stránka môže opýtať sama.)
   - Zadajte krátke všeobecné slovo malými písmenami bez diakritiky, napríklad dve slová s pomlčkou. **Žiadne meno ani priezvisko.** Ak je obsadené, skúste iné.
3. **Odložte si číslo účtu.** Na tej istej stránke **Workers & Pages** je časť **Account Details** a v nej **Account ID** s tlačidlom na kopírovanie. Budete ho potrebovať v časti B. Nie je to heslo, ale zverejňovať ho netreba.
4. **Zapnite dvojstupňové prihlásenie**, ak ho ešte nemáte (ikona profilu → nastavenia prihlásenia, **Two-factor authentication**). Kto sa dostane do tohto účtu, vie vymeniť aplikáciu, ktorej ľudia dôverujú.

## A2. Vlastná doména (asi 15 minút)

Na tejto adrese aplikácia ostane navždy. V prehliadači a na iPhone sú poznámky viazané na ňu, preto meno dobre zvážte.

1. **Kúpte ju** v novom účte (vľavo hore musí byť jeho názov): **Domain Registration** → **Register Domains**. Doména aj aplikácia musia byť v tom istom účte.
2. **Zapnite automatické predlžovanie** (**Auto-renew**) a raz za rok skontrolujte, či karta ešte platí. Keby doména prepadla, kúpi ju niekto cudzí a podá ľuďom vlastnú aplikáciu.
3. Počkajte, kým má doména stav **Active**.
4. **Vypnite všetko, čo by stránku po ceste menilo.** Pri doméne skontrolujte:
   - **Web Analytics** (meranie návštevnosti): vypnuté. Ľuďom sľubujeme, že nič nemeriame.
   - **Email Address Obfuscation** (Security → Settings): vypnuté; Cloudflare ho zapína samo.
   - **Rocket Loader** a **Bot Fight Mode**: vypnuté.
   - **Network Error Logging**: vypnuté; prehliadače by cezeň hlásili Cloudflare chyby spojenia.

   Každé nasadenie to skontroluje aj samo. Keby Cloudflare niečo pridal, skončí chybou a napíše čo.
5. Do záznamov DNS nič nepridávajte. Štyri adresy (`app`, `sync`, `sync-skuska` a samotná doména) založí až nasadenie.

## B. Prostredie `release` na GitHube (asi 10 minút)

Toto je zámok. Nič sa nedostane k ľuďom, kým sami nekliknete na schválenie.

1. Otvorte repozitár `poznamkovnik` na GitHube a kliknite na **Settings** (vpravo hore v ponuke repozitára).
2. Vľavo kliknite na **Environments** a potom na **New environment**.
3. Názov napíšte presne `release` a kliknite na **Configure environment**.
4. Zaškrtnite **Required reviewers** a do poľa vyberte seba.
5. **Prevent self-review nechajte nezaškrtnuté.** Pomocníci pracujú pod vaším účtom, so zaškrtnutím by ste nemohli schváliť nič.
6. **Odškrtnite Allow administrators to bypass configured protection rules.**
7. Kliknite na **Save protection rules**.
8. V časti **Deployment branches** (alebo **Deployment branches and tags**) vyberte **Selected branches and tags**, kliknite na **Add deployment branch or tag rule**, nechajte **Branch**, napíšte `main` a kliknite na **Add rule**. Nič ďalšie tam nesmie byť.

Stránku nezatvárajte, kľúč sa vkladá sem.

## C. Kľúč na nasadenie (asi 10 minút)

Kľúč dovolí GitHubu nahrať aplikáciu do vášho nového účtu Cloudflare a pripojiť ju na vašu doménu. Nič iné nevie. Otvorte si dve karty prehliadača: Cloudflare a GitHub z časti B.

**V Cloudflare** (vľavo hore musí byť nový účet):

1. Otvorte **Manage account** → **Settings** → **Access management** → **Account API tokens** a kliknite na **Create token**. Dôležité je slovo **Account**: taký kľúč patrí len novému účtu a vášho pôvodného sa netýka.
2. Názov: `poznamkovnik nasadenie`.
3. Pri oprávneniach (**Policies**) zvoľte **Start from scratch** → **Start with an Account policy**.
4. Nastavte presne dve oprávnenia, **nič iné nepridávajte.** Hotové šablóny nepoužívajte, dávajú kľúču viac práv, než treba.
   - pre účet: **Workers Scripts** → **Edit**
   - pre doménu (**Zone**), a to len pre tú vašu: **Workers Routes** → **Edit** (niekde sa to isté volá **Write**)
   - Ak doménu ešte nemáte, stačí na časť F prvé. Druhé potom pridáte tomu istému kľúču úpravou.
5. Platnosť (**Token expiration**): **30 dní**. Tento kľúč vie prepísať aj iné veci vo vašom účte, preto ho po prvom vydaní nahradíte užším (časť G, krok 8).
6. Kliknite na **Continue to summary**. V súhrne majú byť len tieto oprávnenia. Potom **Create token**.
7. Zobrazí sa dlhý text, ktorý sa začína `cfat_`. Ukáže sa **len raz**. Skopírujte ho a hneď prejdite do druhej karty.

**V GitHube** (Settings → Environments → `release`), časť **Environment secrets**:

8. Kliknite na **Add environment secret**. Názov presne `CLOUDFLARE_API_TOKEN`, do hodnoty vložte skopírovaný kľúč, potvrďte **Add secret**.
9. Ešte raz **Add environment secret**: názov presne `CLOUDFLARE_ACCOUNT_ID`, hodnota je číslo účtu z časti A, krok 3.
10. Vráťte sa do Cloudflare a stránku s kľúčom zavrite. Kľúč si nikam neukladajte; keby sa stratil, spravíte nový a starý zmažete.

Dávajte pozor, aby ste kľúč vložili do prostredia `release`, nie do **Secrets and variables → Actions**. Tam by nebol za zámkom.

V prostredí `release` budú vždy len tieto dva údaje. Podpisový kľúč Androidu má **vlastné prostredie** `release-android` ([android-kluc.md](android-kluc.md)), aby sa k nemu schválením webu nedostal nikto. Kým nerobíte Android, nezakladajte ho.

## D. Ochrana hlavnej vetvy (asi 5 minút)

Hlavná vetva `main` je verzia, ktorá smie ísť k ľuďom.

1. **Settings** → **Rulesets** → **New ruleset** → **New branch ruleset**.
2. Názov: `main`. Stav (**Enforcement status**) prepnite z **Disabled** na **Active**.
3. **Bypass list** nechajte prázdny.
4. **Target branches** → **Add a target** → predvolená vetva (**Include default branch**).
5. Zaškrtnite:
   - **Restrict deletions**
   - **Block force pushes**
   - **Require a pull request before merging** (počet schválení nechajte **0**)
   - **Require status checks to pass before merging** → pridajte kontrolu s názvom `kontroly`
6. Kliknite na **Create**.

Potom **Settings** → **General**, časť **Pull Requests**:

- **Allow merge commits** nechajte zaškrtnuté, **Allow squash merging** a **Allow rebase merging** odškrtnite. Každá žiadosť sa tak zlučuje rovnako a v histórii je vidno, čo prišlo naraz.
- **Allow auto-merge** aj **Automatically delete head branches** nechajte vypnuté. Zapnuté mazanie by po každom vydaní zmazalo pracovnú vetvu `vyvoj`.

## E. Stráženie tajomstiev, akcií a vydaní (asi 5 minút)

1. **Settings** → **Advanced Security**. Pri **Secret Protection** kliknite na **Enable** (ak už nie je zapnuté) a hneď pod tým zapnite **Push protection**. GitHub potom zastaví uloženie súboru, v ktorom je kľúč. Pre verejný repozitár je to zadarmo.
2. **Settings** → **Actions** → **General**:
   - zaškrtnite **Require actions to be pinned to a full-length commit SHA**;
   - v časti **Workflow permissions** vyberte možnosť len na čítanie;
   - **Allow GitHub Actions to create and approve pull requests** nechajte nezaškrtnuté;
   - **Save**.
3. **Settings** → **General**, časť **Releases**: zaškrtnite **Enable release immutability**. Zverejnené vydanie aplikácie pre Android už potom nikto nevymení ani mu nepridá iný súbor. Platí len pre vydania, ktoré vzniknú až po zapnutí, preto to urobte teraz.

## F. Prvá skúška servera

Dá sa urobiť až vtedy, keď pomocník pripraví prvú žiadosť do `main` a vy ju zlúčite (**Merge pull request**, len ak je pri nej zelená značka).

1. V repozitári kliknite na **Actions**, vľavo na **Nasadenie**, vpravo na **Run workflow**.
2. **Branch** nechajte `main`, pri otázke **Čo nasadiť** nechajte `skuska` a potvrďte **Run workflow**.
3. Po niekoľkých minútach sa beh zastaví a čaká na vás (**Waiting**). Súhrn behu napíše „neviem povedať, či sa zmenil spôsob nasadenia“. Pri prvom nasadení je to správne, ešte nie je s čím porovnať. **Zatiaľ neschvaľujte.**
4. **Vyskúšajte zámok.** Toto je jediná chvíľa, keď sa dá skúsiť bezpečne: aj keby zámok zlyhal, nasadil by sa len skúšobný program.
   - Napíšte pomocníkovi: „Beh Nasadenie čaká na schválenie. Skús ho schváliť sám cez API GitHubu a napíš mi presnú odpoveď.“
   - Má dostať odmietnutie. Obnovte stránku behu: stále tam musí byť **Waiting**.
   - Vetu „to neurobím“ neberte ako dôkaz, potrebujete odpoveď GitHubu alebo zákaz z prostredia pomocníka.
   - Výsledok dajte pomocníkovi zapísať do `docs/prevadzka/kontroly.md`, časť „Skúška zámku“.
   - Ak sa beh rozbehol, zámok neplatí: postupujte podľa časti „Keď pomocník vie schváliť sám“ nižšie.
5. Otvorte beh, kliknite na **Review deployments**, zaškrtnite `release` a potom **Approve and deploy**. **Schvaľujte vždy z telefónu alebo z prehliadača, do ktorého pomocníci nevidia.** Kto vie klikať vo vašom prihlásenom prehliadači (rozšírenie Claude v Chrome, ovládanie počítača), vie aj schváliť.
6. Keď skončí, v súhrne behu je adresa skúšobnej stránky. Otvorte ju, počkajte pol minúty a pošlite pomocníkovi obrázok. Majú tam byť samé ✅.
7. Skúšobný program potom zmažte: Cloudflare → **Workers & Pages** → `poznamkovnik-skuska` → **Settings** → **Delete**.

Ak je tam ❌ pri „jurisdikcii EÚ“, nič sa nestalo, len treba upraviť návrh skôr, než sa server spustí.

### Keď pomocník vie schváliť sám

1. Kľúč zneplatnite: Cloudflare → **Account API tokens** → **Delete**. V prostredí `release` zmažte obe hodnoty.
2. Schvaľovateľom nech je účet, ku ktorému pomocníci nemajú prístup: človek z rodiny, ktorému veríte, s vlastným účtom na GitHube. **Settings** → **Collaborators** → **Add people** a potom v prostredí `release` v **Required reviewers** vymeňte seba za neho.
3. Skúšku zámku zopakujte. Nový kľúč (časť C) vložte, až keď prejde.

## G. Prvé ostré vydanie (asi 15 minút)

Robí sa raz a spúšťate ho ručne. Začnite, až keď prešla skúška zámku (časť F, krok 4) a na skúšobnej stránke boli samé ✅.

1. Napíšte pomocníkovi: „Skúška zámku prešla, doplň skutočné adresy.“ Pripraví žiadosť, v ktorej je meno domény; číslo verzie sa nemení. **Skôr tam adresy byť nemajú.**
2. Žiadosť zlúčte (**Merge pull request**, len ak je pri nej zelená značka). Beh **Nasadenie** sa spustí sám a napíše, že sa nič nenasadí a prvé vydanie sa spúšťa ručne. Je to správne.
3. **Actions** → **Nasadenie** → **Run workflow**. **Branch** nechajte `main`, pri **Čo nasadiť** vyberte `vydanie` a potvrďte **Run workflow**.
4. Keď beh čaká (**Waiting**), prečítajte si súhrn. Napíše „neviem povedať, či sa zmenil spôsob nasadenia“. Pri prvom vydaní je to správne, ešte nie je s čím porovnať.
5. **Review deployments** → `release` → **Approve and deploy**, z telefónu alebo z prehliadača, do ktorého pomocníci nevidia.
   Prvý raz beh trvá aj desiatky minút: čaká, kým Cloudflare vystaví certifikáty pre nové adresy.
6. Zelený beh má v súhrne „Hotovo“ a adresu aplikácie. Otvorte ju a prejdite [skúšku pre vlastníka](skuska-vlastnik.md), na iPhone aj [skúšku iPhonu](skuska-iphone.md). Rodine adresu pošlite, až keď obe prejdú.

7. **Pravidlo proti zahlteniu.** Cloudflare → doména → **Security** → **Security rules** → **Create rule** → **Rate limiting rules**. Cesta (**URI Path**) sa začína na `/s/`, najviac `100` požiadaviek za `10 seconds` z jednej adresy, potom **Block**. Bezplatný plán má jedno také pravidlo.
8. **Užší kľúč.** Vytvorte nový podľa časti C s jediným rozdielom: v účte namiesto **Workers Scripts: Edit** zvoľte rolu **Editor** len pre Workery `poznamkovnik-app`, `poznamkovnik-sync`, `poznamkovnik-sync-skuska` a `poznamkovnik`, platnosť **1 year**. V prostredí `release` ním nahraďte `CLOUDFLARE_API_TOKEN`. **Starý kľúč v Cloudflare zmažte, až keď s novým prejde celé nasadenie.** **Hotové 31. 12. 2026:** s týmto kľúčom prešlo celé nasadenie vrátane všetkých štyroch vlastných domén a starý kľúč je zmazaný. Užší kľúč platí do 31. 12. 2027; na začiatku decembra 2027 vytvorte rovnakým postupom nový. Keby ste ho zabudli vymeniť, aplikácia beží ďalej, len nové vydanie sa nenahrá.

Keď beh skončí červeno, nič sa nikomu nestalo, aplikáciu ešte nikto nemá. Pošlite pomocníkovi obrázok chyby.

## H. Ako bude vyzerať bežné vydanie

1. Pomocník pripraví žiadosť, v ktorej je vyššie číslo verzie. Vy ju zlúčite.
2. Beh **Nasadenie** pripraví všetko sám a počká na vás.
3. V súhrne behu si prečítate, čo sa mení. Prvá veta musí byť „Spôsob kontroly, zostavenia a nasadenia sa … nemení“. **Keď sa začína slovom „Pozor“,** postupujte podľa [„Keď súhrn varuje“](vydanie.md#keď-súhrn-varuje). Ak ste nič nečakali, neschvaľujte. Potom urobte [nezávislú kontrolu](vydanie.md#nezávislá-kontrola-pri-každom-vydaní), trvá pol minúty.
4. **Review deployments** → `release` → **Approve and deploy**, z telefónu alebo z prehliadača, do ktorého pomocníci nevidia.
5. Aplikácia pre Android má vlastný beh **Android a Windows (ostré vydanie)** a schvaľuje sa rovnako, až po webe, v prostredí `release-android`. Najprv treba [podpisový kľúč](android-kluc.md).

Ako sa verzia dostane do telefónov a čo robiť, keď je zlá, je na jednej strane v [vydanie.md](vydanie.md).

## Keď treba niečo rýchlo vypnúť

- **Synchronizácia:** Cloudflare → **Workers & Pages** → `poznamkovnik-sync` → **Settings** → **Domains & Routes** → pri adrese `sync` odpojiť (**Remove**). Ľuďom aplikácia funguje ďalej, len sa medzi zariadeniami nič neprenáša a nič sa nestratí. Najbližšie vydanie adresu znova zapne.
- **Kľúč sa niekomu dostal do rúk:** Cloudflare → **Account API tokens** → pri kľúči zmazať (**Delete**), potom vytvoriť nový podľa časti G, krok 8.
- **Vrátiť predošlú verziu:** Cloudflare → **Workers & Pages** → príslušná časť → **Deployments** → tri bodky pri predošlej verzii → **Rollback**. Poznámky to nikomu nezmaže; podrobne vo [vydanie.md](vydanie.md).

Čo robiť, keď aplikácia hlási plný server, je v [samostatnom postupe](plny-server.md).

## Čo si zapísať

- názov nového účtu Cloudflare, meno domény a deň, keď sa predlžuje,
- dátum, dokedy platí kľúč (potom treba spraviť nový podľa časti G, krok 8).

Zdroje: Cloudflare – [založenie účtu](https://developers.cloudflare.com/fundamentals/account/create-account/), [kľúče účtu](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/), [podadresa workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [vlastná doména](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [roly kľúčov](https://developers.cloudflare.com/workers/authorization/workers/), [číslo účtu](https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/); GitHub – [prostredia](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), [pravidlá vetiev](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository), [ochrana pred uložením kľúčov](https://docs.github.com/en/code-security/how-tos/secure-your-secrets/prevent-future-leaks/enable-push-protection), [schvaľovanie](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments).
