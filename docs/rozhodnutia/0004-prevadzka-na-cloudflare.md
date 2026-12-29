# 0004 – Prevádzka

- Stav: **podľa rozhodnutí vlastníka z 22. 12. 2026** (bezplatná prevádzka) **a z 28. 12. 2026** (vlastná platená doména hneď, ešte pred prvým vydaním)
- Súvisí: 0002 (server), 0003 (šifrovanie), `docs/nemenne-hodnoty.md`

## Rozhodnutie

1. Prevádzka nestojí nič, platí sa len ročný poplatok za doménu. Beží na **druhom účte Cloudflare** vlastníka v bezplatnom pláne Workers. Účet má všeobecný názov; používajú ho aj iné projekty vlastníka.
2. Poznámkovník má vlastné Workery, vlastné úložisko, vlastný repozitár a vlastný kľúč na nasadenie. S iným projektom nezdieľa kód ani dáta. Spoločný je denný limit účtu.
3. **Aplikácia beží na vlastnej doméne od prvého vydania** (dôvod nižšie). Na `workers.dev` je len skúšobný program jurisdikcie EÚ; ostatné Workery tam adresu nemajú.
4. Prvá verzia je webová aplikácia pre prehliadač a iPhone. Windows a Android prídu neskôr; ich inštalátory a zisťovanie novej verzie pôjdu z GitHub Releases.
5. Prílohy na serveri sú `vypnute` (0002 §8.4), väčšia fotka ostáva v zariadení, kde vznikla. **Od 0.2.0 dostanú ostatní čitateľnú zmenšenú fotku** bežnou synchronizáciou (0017); do 0.1.2 sa neprenášal ani náhľad. Aplikácia pri fotke napíše, čo kde je, aby si nikto nemyslel, že je zálohovaná celá.
6. Nasadzuje sa len z vetvy `main`, cez GitHub Actions, po schválení vlastníkom v prostredí `release`.

## Adresy a zdroje

`<doména>` je `poznamkovnik.app`, vlastná doména registrovaná a spravovaná v tom istom účte Cloudflare ako Workery. Po prvom vydaní sa nemení.

| Adresa | Čo tam je | Worker |
| --- | --- | --- |
| `app.<doména>` | webová aplikácia; pôvod, na ktorý sa viažu miestne dáta | `poznamkovnik-app` – len statické súbory |
| `sync.<doména>` | synchronizácia: `/s/`, `/k/`, `/p/` | `poznamkovnik-sync` – väzby `PRIESTOR`, `SCHRANKA` (Durable Objects, `eu`) |
| `sync-skuska.<doména>` | skúšobný server bez údajov ľudí | `poznamkovnik-sync-skuska` |
| `<doména>` | stránka s odkazmi, návody, zásady súkromia | `poznamkovnik` – len statické súbory |
| `github.com/tarzanislav/poznamkovnik/releases/latest/download/…` | neskôr: `verzia.json`, inštalátor Windows, APK | – |

- Webová aplikácia a stránka s odkazmi sú dva pôvody. Na pôvode, ktorý drží kľúče, nie je nič iné než aplikácia.
- Aplikácia nepoužíva cookies. Na doméne nesmie bežať nič iné než tieto štyri Workery.
- **Adresy sa v kóde nepíšu napevno.** Sú v jedinom súbore `adresy.json` v koreni repozitára; číta ho zostavenie aplikácie, webu aj servera a stráži ho test V10. Z neho berie doménu aj nasadenie (`wrangler deploy --domains`), v konfigurácii Workerov nie je. Nástroj pri každom nasadení pripojí Worker na jeho adresu, záznam v DNS a certifikát založí Cloudflare a adresu na `workers.dev` vypne.
- Mená súborov vo vydaní budú stále: `verzia.json`, `Poznamkovnik-Windows.exe`, `Poznamkovnik-Android.apk`.

## Čo bezplatná prevádzka znamená

| Vlastnosť | Následok | Čo s tým robíme |
| --- | --- | --- |
| Po dosiahnutí denného limitu (100 000 požiadaviek, 100 000 zapísaných a 5 miliónov prečítaných riadkov) požiadavky zlyhajú do polnoci UTC. Nič sa neúčtuje. | Synchronizácia sa zastaví, aplikácia beží ďalej. | Klient prejde do stavu `pozastavene` a nič nestratí (0002 §5, §10). |
| Kto pošle 100 000 požiadaviek, vypne synchronizáciu do polnoci UTC. | Dáta tým nezíska ani nepokazí. | Vlastná doména má firewall pred Workerom: v bezplatnom pláne jedno pravidlo na počet požiadaviek z jednej adresy za 10 sekúnd (návod, časť G). Zastaví jeden počítač, nie útok z mnohých adries; to ostáva prijaté riziko. Worker odmieta chybné požiadavky skôr, než sa dotkne objektu. |
| Denný limit je spoločný s iným projektom na účte. | Jeden projekt môže zastaviť druhý do polnoci UTC. | Úsporná synchronizácia (posielajú sa len zmeny, v dávkach, bez pravidelného pýtania), strop zapísaných riadkov (0002 §9), strop spojení na zariadenie (0002 §9). Hranica 80 000 riadkov sa zníži, ak ju druhý projekt bude potrebovať. |
| Kľúč s právom na všetky Workery účtu vie prepísať aj Workery iného projektu. | Kto získa kľúč druhého projektu, vie prepísať aj webovú aplikáciu, ktorej ľudia dôverujú svoje kľúče. | Cloudflare od 15. 9. 2026 dovoľuje kľúč obmedziť na vybrané, už existujúce Workery ([roly](https://developers.cloudflare.com/workers/authorization/workers/)). Vlastník 28. 12. 2026 rozhodol, že kľúče ostatných projektov takto obmedzí **pred prvým ostrým vydaním**; kľúč Poznámkovníka hneď po ňom (Worker vie vytvoriť len širší kľúč). Všetky kľúče sú v prostrediach s povinným schválením. |
| Čas procesora 10 ms na požiadavku. | Overenie podpisov a parsovanie musí byť lacné. | Merať na skúšobnom serveri. |
| Vypnutie v núdzi | | Vlastník v paneli Cloudflare odpojí Workeru `poznamkovnik-sync` jeho adresu. |
| Bez R2 | Väčšia fotka ostáva v zariadení, kde vznikla. | Ostatní majú čitateľnú zmenšenú (0017) a aplikácia to pri fotke napíše. |
| Niektoré školské siete môžu novú doménu alebo spojenie WebSocket blokovať. | Synchronizácia tam nepôjde. | Aplikácia beží offline a dobehne to inde. |

## Vlastná doména

- **Vlastník o nej rozhodol 28. 12. 2026**, ešte pred prvým vydaním. V prehliadači a na iPhone sú miestne dáta viazané na adresu. Po zmene adresy si človek aplikáciu pridá na plochu znova a spáruje ju QR kódom alebo záchranným kódom; vráti sa to, čo bolo synchronizované. Nesynchronizované zmeny a fotky v plnej veľkosti by stratil.
- Ak by sa adresa predsa menila neskôr, stará pobeží súbežne a aplikácia na nej ukáže návod a ponúkne export.
- **Doména sa nesmie stratiť.** Automatické predĺženie je zapnuté a platobná karta platná. Kto by získal prepadnutú doménu, podával by ľuďom vlastnú aplikáciu na adrese, ktorej dôverujú.
- **Cloudflare nesmie stránky na ceste meniť.** Meranie návštevnosti, skrývanie e-mailových adries, Rocket Loader a ochrana pred robotmi vkladajú do stránky vlastný kód. V doméne sú vypnuté (návod, časť A2). Keby niektoré ostalo zapnuté, politika obsahu cudzí skript nespustí a overenie webu po nasadení skončí červeno.
- Neskoršie aplikácie pre Windows a Android od adresy webu nezávisia, novú dostanú aktualizáciou.
- Stará aj nová adresa môžu viesť na ten istý Worker, rady obálok ostanú.

## Nasadenie

Pomocníci pracujú na GitHube pod účtom vlastníka, preto ich pravidlá vetiev od vlastníka nerozlíšia. Pravidlo „zlučuje iba vlastník“ je dohoda; technickou bránou je schválenie nasadenia v prostredí `release`.

1. Do `main` sa ide len cez žiadosť so zelenými kontrolami. **Zlučuje iba vlastník.** Pomocníci žiadosti nezlučujú, neschvaľujú a nezapínajú automatické zlúčenie.
2. Zlúčenie, ktoré zvýšilo číslo verzie, spustí zostavu **bez tajomstiev**. Zostavu si úloha nasadenia len prevezme a overí jej kontrolné súčty.
3. Úloha `nasad` čaká v prostredí `release`, kým vlastník neklikne „Approve and deploy“. Dovtedy sa nič nenasadí.
4. `nasad` nespúšťa kód projektu a inštaluje jediný balík: nástroj Cloudflare podľa zámku (`packages/nasadenie`). Postupne nasadí `poznamkovnik-sync-skuska` a overí ho, potom `poznamkovnik-sync`, `poznamkovnik-app` a `poznamkovnik`. Server tak pozná nový protokol skôr než klient (0002 §7).
   Po každom kroku sa overí, že odpovedá práve táto zostava: server povie na adrese `/verzia` commit, z ktorého vznikol, a pri webe sedí každý súbor aj ochranné hlavičky.
5. Pri každom nasadení dostane vlastník súhrn, čo sa mení a či sa oproti poslednému schválenému nasadeniu zmenil spôsob kontroly, zostavenia alebo nasadenia (`docs/prevadzka/kontroly.md`). Čo sa zistiť nedá, hlási sa ako zmena.
6. Neskôr, s Windows a Androidom: podpis inštalátora a APK, vydanie na GitHube zverejnené naraz aj s `verzia.json`.

Nastavenie GitHubu robí vlastník:

- Prostredie `release`: povinný schvaľovateľ je vlastník; „Prevent self-review“ vypnuté; obchádzanie správcom vypnuté; povolená len vetva `main`. Kľúč na nasadenie vloží vlastník sám do tajomstiev prostredia, nikdy nie do rozhovoru ani do repozitára.
- Prostredie `release-android`: rovnaké podmienky, v ňom len podpisový kľúč Androidu. Jedno schválenie tak nikdy nesprístupní oba kľúče.
- Zverejnené vydania sú nemenné (release immutability).
- Vetva `main`: len cez žiadosť, povinná kontrola, zákaz prepisovania histórie a mazania, automatické zlúčenie vypnuté.
- Secret scanning a Push protection zapnuté, akcie pripnuté na celý SHA, predvolený token úloh len na čítanie.

Kľúč na nasadenie patrí účtu, nie osobe (Account API token), a má dve oprávnenia: Workers Scripts: Edit pre účet a Workers Routes: Edit len pre vlastnú doménu. Druhé treba pri každom nasadení, nielen pri prvom. Iné nepotrebuje: overené 28. 12. 2026 podľa dokumentácie a podľa volaní, ktoré nástroj naozaj robí. Pomocníci prístup k účtu Cloudflare nemajú.

Návrat späť: vrátením nasadenia v Cloudflare. Nová, premenovaná alebo zmazaná trieda Durable Object sa vrátiť nedá.

## Pravidlá konfigurácie

- `workers_dev: false` (len skúšobný program `true`), `preview_urls: false`, `send_metrics: false`, žiadne `routes`, žiadna väzba okrem `PRIESTOR` a `SCHRANKA` (a `SKUSKA` v skúšobnom programe).
- Prepínače `PRILOHY` a `UPOZORNENIA` sú `zapnute` alebo `vypnute`. Prílohy sú vypnuté, upozornenia do zavretej aplikácie zapnuté (0009 B6).
- Limity (`UCTY_MAX`, `VELKOST_MAX_MB`, `RIADKY_MAX`, `CITANIE_MAX`, `PRIESTORY_ADRESA_MAX`, `CERSTVE_DNI`) sú premenné Workera. V núdzi sa dajú zmeniť v paneli Cloudflare hneď; ďalšie nasadenie ich vráti na hodnotu z repozitára.
- CI porovná každý `wrangler.jsonc` s bielym zoznamom mien, väzieb a tried; neznámy kľúč je chyba.
- Závislosti sa inštalujú bez inštalačných skriptov a bez `pnpmfile`, s uzamknutými verziami, najskôr 7 dní po ich zverejnení. Nová závislosť potrebuje zdôvodnenie.
- Kontroly bežia tak, aby ich žiadosť nevedela vypnúť ani obísť: konfigurácie nástrojov a skryté súbory sú len z bieleho zoznamu, `.gitattributes` smie určovať len konce riadkov a binárne súbory, `pnpm-workspace.yaml` je len v koreni.
- Zmena triedy Durable Object sa nasadzuje cez `wrangler deploy`, nie `versions upload`.
- Automatické žiadosti Cloudflare o zmenu `wrangler.jsonc` sa nezlučujú.
- Záznamy Workera sú vypnuté. Zapnú sa len bez obsahu správ, mien, kľúčov a adries.
- Id objektu Durable Object sa môže zaznamenať aj mimo EÚ. Je náhodné alebo odvodené z kľúča a nenesie osobný údaj.

## Overiť skúšobným serverom pred dokončením návrhu

1. `env.PRIESTOR.jurisdiction("eu")` v bezplatnom pláne založí objekt so SQLite a po uspaní ho znova nájde. Overí to skúšobný program `server/skuska/` (Worker `poznamkovnik-skuska`, workflow Nasadenie, voľba `skuska`). **Kým to nie je overené, ostrý server sa nenasadí.**
2. Spojenie WebSocket sa po uspaní objektu zobudí správou.
3. Skutočný počet zapísaných riadkov na jednu obálku a čas procesora na `ahoj` a `posli`.
4. Po vyčerpaní limitu a po polnoci UTC sa zmeny odošlú, nič sa nestratí a nezdvojí (najprv miestne s umelým limitom).
5. Prostredie `release` naozaj čaká na schválenie vlastníkom.

## Zvažované a zavrhnuté

- **Natrvalo `workers.dev`:** bez poplatku, ale bez firewallu pred Workerom, s adresou spoločnou pre všetky projekty účtu a s rizikom, že ju školské siete blokujú.
- **Hlavný účet vlastníka, na ktorom beží jeho väčší projekt:** spoločné limity a kľúč platný pre oba projekty na mieste, kde záleží najviac.
- **`verzia.json` na Cloudflare:** adresa by sa musela navždy udržiavať a poradie nasadenia by bolo zložitejšie.
- **Workers Builds:** nasadzuje hneď po zlúčení, bez schválenia, a nezaručí poradie server → web → aplikácie.
