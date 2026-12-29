# 0019 – Zvonček nákupu

- Stav: prijaté 29. 12. 2026 na pokyn vlastníka: keď niekto do spoločného zoznamu niečo pridá, má to byť vidno na ploche telefónu a má to aj pípnuť. Predvolene raz, každú polhodinu až po zapnutí.
- Stavia na 0009 B (Web Push). Rozhodnutie „odbery sa v rodine nezdieľajú“ (0009 B1.5) platí ďalej, tento spôsob ich nepotrebuje.

## Zásada

**Text aj zvonenie patrí tomu, komu sa zvoní.** Každé zariadenie si samo vyrobí jeden zašifrovaný balík s pevnou vetou „Do spoločného nákupu pribudlo niečo nové“ a uloží ho na server k rodine. Kto do zoznamu pridá, pošle serveru len „zazvoň“. Nevie tak nikomu poslať vlastný text a nepozná ani jeho odber. Čo pribudlo, človek uvidí až v aplikácii.

## Čo sa kto dozvie

| Kto | Čo |
| --- | --- |
| server | ktorý člen pridal do spoločného nákupu a kedy, ktorý sa naň pozrel, na ktoré adresy zvoniť, či opakovane a kedy majú zariadenia v najbližších 30 dňoch tiché hodiny. `zazvon` ide hneď po potvrdení obálky, takže server vie uhádnuť, ktorý dokument rodiny je nákup. Čo v ňom je a čo pribudlo, nevidí. |
| výrobca prehliadača | že z Poznámkovníka prišlo upozornenie a kedy, tak ako pri pripomienkach. Zvonček od nich vie odlíšiť: má hlavičku `Topic` a ten istý šifrotext chodí viackrát. Hodnota `Topic` je podpis zvončeka, nehovorí nič. |
| ostatní členovia | nič navyše, zoznam vidia tak či tak |

## Ako to funguje

1. **Zvonček zariadenia.** Kto má na zariadení zapnuté upozornenia (0009) a voľba „Nové veci v nákupe“ nie je vypnutá, pošle v priestore rodiny správu `zvoncek`: adresu odberu, verejný kľúč lístkov, balík a lístky na 30 dní dopredu. Doplní ich, keď ostáva menej než 20 dní, a hneď po zmene odberu, jazyka, tichých hodín alebo voľby.
2. **Lístok platí len na svoje okno.** Služba prehliadača berie lístok najviac deň dopredu, preto má každé okno (najviac 16 hodín) vlastný. Na tiché hodiny okno nie je, server teda v noci zazvoniť nevie; ozve sa na začiatku ďalšieho.
3. **Zazvonenie.** Po pridaní veci do spoločného zoznamu a po tom, čo ju server potvrdil, pošle zariadenie `zazvon`. Server počká minútu, aby celý nákup stál jedno zvonenie, a zazvoní zariadeniam ostatných členov, ktorí na okruh majú právo. Tomu istému zariadeniu najskôr po 10 minútach a najviac 20-krát za deň. Vlastným zariadeniam nezvoní.
4. **Videné.** Kto zoznam otvorí alebo má novú vec na očiach v otvorenej aplikácii, pošle `videne`, tri sekundy po poslednom pohľade: nová vec príde skôr než `zazvon` toho, kto ju pridal, a skoré `videne` by nemalo čo zrušiť. Server zabudne, čo sa malo odzvoniť na všetkých jeho zariadeniach. Na očiach ju má len ten, kto sa zariadenia za poslednú minútu dotkol: počítač, ktorý doma svieti, nesmie umlčať telefón v obchode.
5. **Opakovanie** každých 30 minút, najviac desaťkrát, kým nepríde `videne`. Predvolene vypnuté.
6. **V otvorenej aplikácii** sa ukáže oznam s menom a vecami a krátko pípne. Nové veci sú v zozname označené, kým sa na ne človek pozerá prvý raz, a pri Nákupoch na lište svieti ich počet. Číslo na ikone na ploche ukážu zariadenia, ktoré to vedia (iPhone, počítač); Android dá k ikone bodku sám, kým je upozornenie v lište.

## Ochrana

| Riziko | Čo s ním |
| --- | --- |
| člen, ktorý zvoní naschvál | nič viac než pevná veta; odstup 10 minút, 20 za deň, voľba sa dá vypnúť na zariadení |
| odobratý člen | server jeho zvončeky zmaže v tom istom kroku ako jeho zariadenia a `zazvon` od neho neprijme |
| odpojené zariadenie | zmizne spolu s výrokom `zablokuj` |
| návrat servera na verziu bez zvončeka a zasa späť | nové riadky staršia verzia nechá tak; po návrate sa pred každým zvonením vyradí, koho medzitým odobrali alebo odpojili |
| server by zvonil sám | vie len zopakovať, čo má: pevnú vetu, najviac 30 dní od posledného doplnenia lístkov. Lístky zvončeka platia pre ten istý odber, vedel by nimi teda znova poslať aj balík pripomienky, ktorý si schoval; text sa nedozvie a zariadenie ho ukáže ako zmeškaný |
| ten istý balík viackrát | rovnaký text, rovnaký šifrotext; nič nové neprezradí |
| zabudnutá adresa | po poslednom okne (najviac 30 dní) server adresu aj balík zmaže |
| denný rozpočet | zvonček sa zapisuje asi raz za desať dní, zazvonenie stojí tri riadky bez ohľadu na počet zariadení |

## Čo nevie

- **Blikať ikonou** webová aplikácia nevie, to si riadi telefón.
- **Zvuk** je ten, ktorý má telefón pre upozornenia Poznámkovníka alebo prehliadača. Vlastný si web zvoliť nevie.
- **Aplikácia pre Android z APK** Web Push nemá. Novú vec ukáže, až keď sa otvorí; vyrieši to až 0009 B4.
- **Widget na ploche** so zoznamom vie len APK. Je to samostatná vec, zatiaľ nie je.
- **Staršia aplikácia** (do 0.2.1) „zazvoň“ neposiela. Vec od nej je v zozname označená, ale telefón nezazvoní, kým sa neaktualizuje.
- **Čo pribudlo, upozornenie nepovie.** Muselo by to vedieť zariadenie, ktoré vec pridalo, zašifrovať pre každý telefón v rodine, a na to by si rodina musela vymieňať odbery.

## Kde je to v kóde

| Časť | Súbor |
| --- | --- |
| správy | `packages/protokol/src/zvoncek.ts` |
| kedy zvoniť, stropy, zabudnutie | `server/src/zvoncek.ts`, zapojenie v `priestor.ts` |
| čo je nové, vlastný zvonček, „zazvoň“ a „videné“ | `packages/jadro/src/pripomienky/zvoncek.ts` |
| oznam, pípnutie, počet pri Nákupoch | `app/src/moduly/nakupy/Zvonenie.svelte` |
| ponuka zapnúť upozornenia pri prvej novej veci | `app/src/moduly/nakupy/PonukaZvonenia.svelte` |
| upozornenie na zavretom telefóne | `app/zostavenie/sw.js` |

Strážia to `server/test/zvoncek.test.ts` (Z1 až Z13), `packages/jadro/test/zvoncek.test.ts`, `packages/protokol/test/zvoncek.test.ts`, test proti skutočnému serveru časť `y2` v `skusky/skusky.py` a pri návrate servera na staršiu verziu časť `j14`.

## Nezávislá kontrola pred vydaním (29. 12. 2026)

Závažný nález nebol. Opravené: skoré alebo zahodené `videne` (telefón zvonil na vec, ktorú človek videl), `Topic` hovoril službe slovo „nakup“, vypnutý modul Nákupy zvonil ďalej, prechod z opakovaného na jedno zvonenie nezastavil rozbehnuté opakovanie, zvonček po treťom odmietnutom odbere onemel, náhrobok prijatý počas návratu na staršiu verziu servera sa nemusel zmazať načas, zariadenie s mnohými tichými hodinami by nahrávalo zvonček dookola a oznam sa nedal vypnúť tam, kde upozornenia do zavretej aplikácie nejdú. Na každú okrem poslednej je test, ktorý bez opravy padá.
