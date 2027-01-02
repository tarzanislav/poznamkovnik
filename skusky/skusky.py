# SPDX-License-Identifier: MPL-2.0
"""Skúšky celku: aplikácia v skutočnom prehliadači, skutočný server v miestnom workerd a viac
zariadení naraz, ovládaných cez obrazovku. Na GitHube ju spúšťa workflow Skúšobňa, miestne:

    python3 skusky/skusky.py            všetko (asi pol hodiny, najdlhšie trvá e2)
    python3 skusky/skusky.py a c f2     len vybrané časti

Potrebuje /usr/bin/google-chrome a Python s balíkmi playwright a pillow (do projektu nepatria)."""

from __future__ import annotations

import base64
import hashlib
import io
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import traceback
import zipfile
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright  # noqa: E402

import aktualizacia  # noqa: E402
import fotky  # noqa: E402
import prechod  # noqa: E402
from zariadenie import (  # noqa: E402
    KOREN, OPIS_PRVE, PLOCHA, SYNC, WEB, Zariadenie, cakaj, obnov, ovladaj, precitaj_kod, pridaj_clena, pripoj_zariadenie, server, vymen_cisla, zaloz_rodinu,
)

MINUTA = 60_000
DEN = 86_400_000


class Skuska:
    """Jedna časť: vlastný čistý server, vlastné profily prehliadača, zoznam overených viet."""

    def __init__(self, pw, meno: str, priecinok: Path):
        self.pw, self.meno, self.priecinok = pw, meno, priecinok
        self.zariadenia: list[Zariadenie] = []
        self.overene: list[str] = []
        self.merania: dict[str, float] = {}

    def nove(self, meno: str, **volby) -> Zariadenie:
        z = Zariadenie(self.pw, f"{self.meno}-{meno}", self.priecinok, **volby)
        self.zariadenia.append(z)
        return z

    def ok(self, co: str) -> None:
        self.overene.append(co)
        print(f"  ✓ {co}", flush=True)

    def over(self, podmienka, co: str) -> None:
        if not podmienka:
            raise AssertionError(co)
        self.ok(co)

    def zmeraj(self, co: str, sekund: float) -> None:
        self.merania[co] = round(sekund, 2)
        print(f"  · {co}: {sekund:.2f} s", flush=True)

    def bez_chyb(self) -> None:
        zle = [r for z in self.zariadenia for r in z.konzola if r.startswith("chyba stránky") or ("Content Security Policy" in r)]
        self.over(not zle, f"žiadna chyba skriptu ani porušenie pravidiel stránky{'' if not zle else ': ' + '; '.join(zle[:5])}")


# ───────── Spoločné postupy ─────────


def ucet(s: Skuska, meno: str, **volby) -> Zariadenie:
    z = s.nove(meno, **volby).otvor()
    z.zacni()
    return z


def rodina(s: Skuska) -> tuple[Zariadenie, Zariadenie, Zariadenie]:
    """Mama rodinu spravuje, otec je dospelý, dcéra je dieťa."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    dcera = s.nove("dcera").otvor()
    pridaj_clena(mama, dcera, "Dcéra", "Dieťa")
    return mama, otec, dcera


# ───────── a) Prvé spustenie a trvalosť ─────────


def skuska_a(s: Skuska) -> None:
    z = s.nove("telefon")
    t = time.monotonic()
    z.otvor()
    z.tl("Začať písať").wait_for()
    s.zmeraj("prvá obrazovka na čistom zariadení (s otvorením prehliadača)", time.monotonic() - t)
    s.over("Ukážka" not in z.text(), "nápis „Ukážka, dáta sa neukladajú“ tu nie je")
    t = time.monotonic()
    z.zacni()
    s.zmeraj("založenie účtu po ťuknutí na Začať písať", time.monotonic() - t)
    z.rychly_zapis("Zalievanie kvetov\nfikus raz za týždeň")
    z.ma_poznamku("Zalievanie kvetov")
    z.zatvor()
    z.otvor()
    z.ma_poznamku("Zalievanie kvetov")
    z.otvor_poznamku("Zalievanie kvetov")
    s.over(z.telo() == "fikus raz za týždeň", "poznámka je po zatvorení a otvorení prehliadača celá")
    z.editor().click()
    z.s.keyboard.press("Control+End")
    z.s.keyboard.type(" a kaktus raz za mesiac")
    z.zavri_poznamku()
    # Zápis je trvalý, až keď ho potvrdí disk. Na disku spomalenom na 300 ms to trvalo pod 0,6 s, na bežnom sa to nedá ani zmerať.
    time.sleep(1)
    z.zabi()
    z.otvor()
    z.otvor_poznamku("Zalievanie kvetov")
    ostalo = z.telo()
    s.over(ostalo == "fikus raz za týždeň a kaktus raz za mesiac", f"dopísaný text prežije násilné ukončenie sekundu po zatvorení poznámky ({ostalo!r})")
    z.zavri_poznamku()
    z.vsetko_odoslane()
    s.ok("aplikácia hlási „Všetko odoslané“")
    z.zatvor()

    # Bez internetu aj bez servera s aplikáciou: otvorí sa zo zariadenia.
    ovladaj("web", kam="/neexistuje")
    z.siet("odpojena")
    z.otvor()
    z.ma_poznamku("Zalievanie kvetov")
    s.ok("aplikácia sa otvorí bez internetu aj s poznámkou")
    z.rychly_zapis("Napísané bez internetu")
    z.zatvor()
    ovladaj("web", kam=str(ZOSTAVA))
    z.siet("ide")
    z.otvor()
    z.ma_poznamku("Napísané bez internetu")
    z.vsetko_odoslane()
    s.ok("čo sa napísalo bez internetu, je tu a odoslalo sa po pripojení")
    druhe = z.ctx.new_page()
    druhe.goto(WEB + "/#/poznamky")
    druhe.get_by_role("heading", name="Poznámkovník už máš otvorený").wait_for()
    s.ok("druhá karta povie, že aplikácia je už otvorená")
    z.s.close()
    druhe.get_by_role("button", name="Otvoriť tu").click()
    druhe.get_by_text("Napísané bez internetu").first.wait_for()
    s.ok("po zavretí prvej karty sa dá pokračovať v druhej")


# ───────── b) Párovanie ─────────


def skuska_b(s: Skuska) -> None:
    a = ucet(s, "telefon")
    a.rychly_zapis("Recept na bublaninu\n200 g múky")
    b = s.nove("tablet").otvor()
    t = time.monotonic()
    pripoj_zariadenie(a, b)
    b.ma_poznamku("Recept na bublaninu")
    s.zmeraj("párovanie od zobrazenia kódu po poznámku na druhom zariadení (so strojovým ovládaním)", time.monotonic() - t)
    b.otvor_poznamku("Recept na bublaninu")
    cakaj(lambda: b.telo() == "200 g múky", "text poznámky")
    s.ok("nové zariadenie nasnímalo kód, opísal sa kontrolný kód a poznámka je na oboch")
    b.zavri_poznamku()
    b.rychly_zapis("Z tabletu")
    a.ma_poznamku("Z tabletu")
    s.ok("zmena ide aj opačným smerom")
    a.chod("rodina")
    s.over(a.s.locator("[aria-labelledby=moje-zariadenia] .ikona").count() == 2, "v zozname zariadení sú práve dve")

    # Opačne: nové zariadenie kód ukáže, staré ho sníma. Najprv zlý kód.
    c = s.nove("pocitac", telefon=False).otvor()
    c.tl("Už Poznámkovník používam").click()
    c.tl(re.compile("^Moje"), presne=False).click()
    c.tl("Ukázať kód").click()
    a.nastav_kameru(c)
    a.tl("Pridať moje zariadenie").click()
    a.tl("Nasnímať kód").click()
    kod = c.kontrolny_kod()
    a.opis_kod("%06d" % ((int(kod) + 1) % 1_000_000))
    a.s.get_by_text("Čísla nesedia.").wait_for()
    s.over(a.s.locator(".parovanie .cislice").count() == 0, "po zlých číslach staré zariadenie svoje neukáže a dá sa opísať znova")
    a.opis_kod(kod)
    druhy = a.druhy_kod()
    s.over(druhy != kod, "každá strana ukazuje vlastné čísla")
    c.opis_druhy_kod("%06d" % ((int(druhy) + 1) % 1_000_000))
    c.s.get_by_text("Čísla nesedia.").wait_for()
    s.over(c.priestory() == {}, "kým nové zariadenie nedostane správne čísla, k ničomu sa nepripojí")
    c.opis_druhy_kod(druhy)
    a.pripojene()
    c.pripojene()
    c.ma_poznamku("Z tabletu")
    s.ok("nové zariadenie kód ukázalo, staré ho nasnímalo; druhý, správny pokus prešiel")
    b.zatvor()

    # Trikrát zlý kód a potom nový pokus.
    c.zahod()
    c.otvor()
    c.tl("Už Poznámkovník používam").click()
    c.tl(re.compile("^Moje"), presne=False).click()
    a.ukaz_kod("zariadenie")
    c.nastav_kameru(a)
    c.tl("Nasnímať kód").click()
    kod = c.kontrolny_kod()
    for i in range(3):
        a.opis_kod("%06d" % ((int(kod) + 7 + i) % 1_000_000))
        if i < 2:
            a.s.get_by_text("Čísla nesedia.").wait_for()
            cakaj(lambda: a.s.get_by_label(OPIS_PRVE).input_value() == "", "vymazané pole")
    a.s.get_by_role("heading", name="Pripojenie sa nepodarilo").wait_for()
    c.s.get_by_role("heading", name="Pripojenie sa nepodarilo").wait_for()
    s.over(c.priestory() == {}, "tri zlé kódy párovanie zrušia na oboch stranách a v novom zariadení nič neostane")
    a.zavri_okno()

    # Kód na iný úkon: obrazovka čaká zariadenie, v kóde je člen rodiny.
    zaloz_rodinu(a, "Mama", "Doma")
    a.ukaz_kod("clen")
    c.nastav_kameru(a)
    c.tl("Skúsiť znova").click()
    c.s.get_by_text("Kód alebo čísla nesedia.").wait_for()
    s.ok("kód na pridanie člena sa na obrazovke „Moje“ odmietne")
    a.zavri_okno()
    s.bez_chyb()


def skuska_b2(s: Skuska) -> None:
    """Vypršaný kód a zariadenie, na ktorom sa už začalo písať."""
    a = ucet(s, "telefon", hodiny=True)
    a.rychly_zapis("Moje z telefónu")
    b = s.nove("tablet").otvor()
    a.ukaz_kod("zariadenie")
    b.nastav_kameru(a)
    a.ctx.clock.fast_forward(5 * MINUTA + 2000)
    a.s.get_by_text(re.compile("Kód už neplatí|Kód medzitým prestal platiť")).first.wait_for()
    s.over(a.s.locator("svg[aria-label='Kód na nasnímanie druhým zariadením']").count() == 0, "po piatich minútach kód z obrazovky zmizne")
    b.tl("Už Poznámkovník používam").click()
    b.tl(re.compile("^Moje"), presne=False).click()
    b.tl("Nasnímať kód").click()
    cakaj(lambda: "Pripojenie sa nepodarilo" in b.text() or "Čaká sa na druhé zariadenie" in b.text(), "odpoveď na starý kód")
    time.sleep(3)
    s.over(b.s.locator(".cislice").count() == 0, "odfotený starý kód už nikam nevedie")
    b.zatvor()
    a.zatvor()

    # Najčastejší omyl: na druhom zariadení človek najprv ťukol na Začať písať.
    a = s.zariadenia[0]
    a.hodiny = False
    a.otvor()
    c = ucet(s, "notebook", telefon=False)
    c.rychly_zapis("Moje z notebooku")
    c.chod("nakupy")
    c.pridaj_vec("soľ")
    a.chod("nakupy")
    a.pridaj_vec("múka")
    c.chod("rodina")
    a.ukaz_kod("zariadenie")
    c.nastav_kameru(a)
    c.tl(re.compile("^Pripojiť toto zariadenie k môjmu inému účtu"), presne=False).click()
    c.tl("Nasnímať kód").click()
    c.s.get_by_text("Poznámky z tohto zariadenia sa pridajú k účtu").wait_for()
    a.opis_kod(c.kontrolny_kod())
    c.opis_druhy_kod(a.druhy_kod())
    a.pripojene()
    c.ma_poznamku("Moje z telefónu")
    c.ma_poznamku("Moje z notebooku")
    a.ma_poznamku("Moje z notebooku")
    s.over(sorted(a.poznamky()) == sorted(c.poznamky()) == ["Moje z notebooku", "Moje z telefónu"], "poznámky z oboch účtov sú na oboch zariadeniach práve raz")
    c.chod("nakupy")
    a.chod("nakupy")
    cakaj(lambda: sorted(a.veci()) == sorted(c.veci()) == ["Múka", "Soľ"], "spoločný nákup")
    s.over(len(c.vsetky_veci()) == 2 and a.s.locator(".zoznamy button").count() == 2, "predvolený nákupný zoznam je po spojení jeden a má veci z oboch zariadení")
    s.bez_chyb()


def skuska_b3(s: Skuska) -> None:
    """Ten istý kód nasnímajú dve zariadenia naraz."""
    a = ucet(s, "telefon")
    a.rychly_zapis("Len pre moje zariadenia")
    b, c = s.nove("tablet").otvor(), s.nove("cudzi").otvor()
    a.ukaz_kod("zariadenie")
    for z in (b, c):
        z.nastav_kameru(a)
        z.tl("Už Poznámkovník používam").click()
        z.tl(re.compile("^Moje"), presne=False).click()
    for z in (b, c):
        z.tl("Nasnímať kód").click()
    v_hre = lambda z: z.s.locator(".cislice").count() == 1  # noqa: E731
    neprijate = lambda z: z.s.get_by_role("heading", name="Pripojenie sa nepodarilo").count() == 1  # noqa: E731
    cakaj(lambda: (v_hre(b) and neprijate(c)) or (v_hre(c) and neprijate(b)), "jedno zariadenie dnu, druhé odmietnuté")
    dnu, von = (b, c) if v_hre(b) else (c, b)
    s.ok("k jednému kódu sa pripojí len jedno zariadenie, druhé dostane vysvetlenie")
    vymen_cisla(a, dnu)
    dnu.ma_poznamku("Len pre moje zariadenia")
    s.over(von.priestory() == {}, "v odmietnutom zariadení nič nie je")
    a.chod("rodina")
    cakaj(lambda: a.s.locator("[aria-labelledby=moje-zariadenia] .ikona").count() == 2, "druhé zariadenie v zozname")
    s.ok("v zozname zariadení pribudlo práve jedno")
    # Odmietnuté zariadenie to skúsi znova s novým kódom.
    a.ukaz_kod("zariadenie")
    von.nastav_kameru(a)
    von.tl("Skúsiť znova").click()
    vymen_cisla(a, von)
    von.ma_poznamku("Len pre moje zariadenia")
    s.ok("s novým kódom sa pripojí aj druhé")
    s.bez_chyb()


# ───────── c) Rodina ─────────


def skuska_b4(s: Skuska) -> None:
    """Odkazy pri poznámke (0024): nebezpečná adresa sa neuloží, rodina ich vidí, otvoria sa mimo aplikácie a server ich nečíta."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    mama.rychly_zapis("Hodina 7. B")
    mama.s.get_by_text("Hodina 7. B").first.click()

    def pridaj(adresa: str, nazov: str = "") -> None:
        mama.s.locator(".horna").get_by_role("button", name="Ďalšie možnosti").click()
        mama.s.get_by_role("menuitem", name="Pridať odkaz").click()
        okno = mama.s.get_by_role("dialog")
        okno.get_by_label("Adresa").fill(adresa)
        okno.get_by_label("Názov").fill(nazov)
        okno.get_by_role("button", name="Hotovo").click()

    odkazy = lambda z: z.s.evaluate("[...document.querySelectorAll('.dlazdica a')].map((a) => [a.innerText.trim(), a.href, a.target, a.rel])")  # noqa: E731
    for zla in ("javascript:alert(1)", "https://banka.sk@podvod.example/", "mlieko"):
        pridaj(zla)
        mama.s.get_by_text("Toto nevyzerá ako adresa stránky.").wait_for()
        mama.s.keyboard.press("Escape")
        mama.s.get_by_role("dialog").wait_for(state="detached")
    s.over(odkazy(mama) == [], "nebezpečná adresa ani obyčajné slovo sa ako odkaz neuloží")
    pridaj("www.kviz-skuska.example/tajna-hra")
    pridaj("https://skola.example/plan", "Rozvrh hodín")
    cakaj(lambda: len(odkazy(mama)) == 2, "dva odkazy", 10)
    s.over(odkazy(mama) == [["Kviz-skuska\nkviz-skuska.example", "https://www.kviz-skuska.example/tajna-hra", "_blank", "noopener noreferrer"], ["Rozvrh hodín\nskola.example", "https://skola.example/plan", "_blank", "noopener noreferrer"]], "odkaz má názov, pod ním je skutočná stránka a otvorí sa mimo aplikácie")
    cakaj(lambda: mama.s.evaluate("[...document.querySelectorAll('.dlazdica img')].every((o) => o.complete && o.naturalWidth > 0)"), "symboly", 10)
    mama.fot(str(s.priecinok / "b4-poznamka.png"))
    mama.s.locator("button.komu").click()
    mama.s.get_by_role("dialog").get_by_text("Celá rodina").click()
    otec.chod("poznamky")
    cakaj(lambda: "Hodina 7. B" in otec.text(), "poznámka u otca", 40)
    otec.s.get_by_text("Hodina 7. B").first.click()
    cakaj(lambda: [o[1] for o in odkazy(otec)] == ["https://www.kviz-skuska.example/tajna-hra", "https://skola.example/plan"], "odkazy u otca", 20)
    s.ok("pri presune do rodiny idú odkazy s poznámkou")
    otec.tl("Upraviť Kviz-skuska").click()
    okno = otec.s.get_by_role("dialog")
    okno.get_by_label("Názov").fill("Kvíz: hardvér")
    okno.get_by_role("button", name="Hotovo").click()
    cakaj(lambda: odkazy(mama) and odkazy(mama)[0][0].startswith("Kvíz: hardvér"), "nový názov u mamy", 40)
    otec.tl("Upraviť Kvíz: hardvér").click()
    otec.s.get_by_role("dialog").get_by_role("button", name="Odstrániť").click()
    cakaj(lambda: len(odkazy(otec)) == 1, "odkaz preč", 10)
    otec.s.locator(".toast").get_by_role("button", name="Vrátiť").click()
    cakaj(lambda: len(odkazy(otec)) == 2, "odkaz späť", 10)
    s.ok("zmenu odkazu vidí rodina a odstránený sa dá vrátiť")
    slova = [b for x in ("kviz-skuska", "tajna-hra", "Rozvrh hod") for b in podoby(x.encode())]
    poslane = [d for x in (mama, otec) for (smer, _, d) in x.ramce if smer == "von"]
    s.over(len(poslane) > 5 and not any(b in d for b in slova for d in poslane), "adresa ani názov odkazu neodišli čitateľné")


def skuska_b5(s: Skuska) -> None:
    """Nástenka (0025): moja a spoločná, odkaz, kód a oznam, pripnutý nákup, premietanie na tabuľu, zdieľanie z inej aplikácie, zvieratká členov, pochvala a výzvy."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    dcera = s.nove("dcera").otvor()
    pridaj_clena(mama, dcera, "Dcéra", "Dieťa")
    mama.chod("nakupy")
    mama.pridaj_vec("mlieko", "chlieb")

    def nastenka(z: Zariadenie, ktora: str) -> None:
        z.chod("nastenka")
        z.s.get_by_role("radio", name=ktora).check(force=True)
        z.s.locator(f"label:has(:checked):has-text('{ktora}')").wait_for()

    def karta(z: Zariadenie, text: str, nazov: str = "", druh: str = "", do: str = "") -> None:
        z.tl("Pridať na nástenku").click()
        okno = z.s.get_by_role("dialog")
        okno.locator("textarea").fill(text)
        if druh:
            cakaj(lambda: okno.get_by_role("radio", name=druh).is_checked(), f"{text} je {druh}", 5)
        if nazov:
            okno.get_by_label("Názov").fill(nazov)
        if do:
            okno.locator("input[type=date]").fill(do)
        okno.get_by_role("button", name="Uložiť").click()
        okno.wait_for(state="detached")

    karticky = lambda z: [x.replace("\n", " ").replace("\u00a0", " ").strip() for x in z.s.locator(".karticky .karticka").all_inner_texts()]  # noqa: E731
    ma = lambda z, *slova: cakaj(lambda: all(any(x in k for k in karticky(z)) for x in slova), f"na nástenke je {slova}", 40)  # noqa: E731

    nastenka(mama, "Moja")
    karta(mama, "Len pre mňa", druh="Oznam")
    ma(mama, "Len pre mňa")
    nastenka(mama, "Spoločná")
    karta(mama, "kviz-skuska.example/tajna-hra", "Kvíz: hardvér", "Odkaz")
    karta(mama, "8594001021499", "Karta do obchodu", "Kód")
    karta(mama, "WIFI:S:Doma-hostia;T:WPA;P:tajne-heslo;;", druh="Kód")
    karta(mama, "Plavky v piatok\naj uterák", druh="Oznam")
    mama.tl("Pridať na nástenku").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Pripnúť z aplikácie").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Nákup").first.click()
    ma(mama, "Kvíz: hardvér", "Karta do obchodu", "Doma-hostia", "Plavky v piatok", "Mlieko")
    s.over("tajne-heslo" not in mama.text(), "heslo k Wi-Fi z kódu nie je na nástenke napísané")
    mama.fot(str(s.priecinok / "b5-spolocna.png"))

    nastenka(dcera, "Spoločná")
    ma(dcera, "Kvíz: hardvér", "Karta do obchodu", "Doma-hostia", "Plavky v piatok", "Chlieb")
    s.over(dcera.s.locator(".karticky a[href]").evaluate_all("(o) => o.map((a) => [a.href, a.target, a.rel])") == [["https://kviz-skuska.example/tajna-hra", "_blank", "noopener noreferrer"]], "spoločnú nástenku vidí celá rodina a odkaz sa otvorí mimo aplikácie")
    s.over("Len pre mňa" not in dcera.text(), "čo je na mojej nástenke, nikto iný nevidí")
    dcera.s.get_by_role("checkbox", name=re.compile("mlieko", re.I)).check(force=True)
    mama.chod("nakupy")
    cakaj(lambda: mama.veci().get("Mlieko") is not False, "odškrtnuté mlieko u mamy", 40)
    s.ok("pripnutý nákup sa dá odškrtnúť rovno na nástenke a zmena je v Nákupoch")

    # Zlá adresa sa neuloží, ani keď si človek vyberie Odkaz.
    nastenka(mama, "Spoločná")
    mama.tl("Pridať na nástenku").click()
    okno = mama.s.get_by_role("dialog")
    okno.locator("textarea").fill("javascript:alert(1)")
    okno.get_by_role("radio", name="Odkaz").check(force=True)
    okno.get_by_role("button", name="Uložiť").click()
    okno.get_by_text("Toto nevyzerá ako adresa stránky.").wait_for()
    mama.zavri_okno()
    s.ok("nebezpečná adresa sa ako odkaz neuloží")

    # Vlastná nástenka pre triedu a jej premietanie.
    nastenka(mama, "Moja")
    mama.menu("Nová nástenka")
    okno = mama.s.get_by_role("dialog")
    okno.locator("input").fill("7. B")
    okno.get_by_role("button", name="Uložiť").click()
    mama.s.get_by_role("heading", name="7. B").wait_for()
    karta(mama, "kahoot.it", "Kvíz")
    karta(mama, "Test bude zajtra\nzopakovať si siete")
    ma(mama, "Kvíz", "Test bude zajtra")
    s.over(not any("Len pre mňa" in k for k in karticky(mama)), "nástenka triedy má len svoje kartičky")
    mama.menu("Premietať")
    okno = mama.s.get_by_role("dialog", name="Premietať nástenku")
    s.over("spoločnej nástenke" not in okno.inner_text(), "pri vlastnej nástenke sa o rodine nehovorí")
    okno.get_by_role("button", name="Na celú obrazovku").click()
    tabula = mama.s.locator("[data-tabula]")
    tabula.wait_for()
    s.over(mama.s.get_by_role("navigation").count() == 0 and mama.s.locator(".toast").count() == 0 and mama.s.locator(".karticky").count() == 0, "pri premietaní nie je vidno ponuku, oznámenia ani nič iné z aplikácie")

    # Odpočet: ráta z hodín, nie z tikov, a na konci zmení farbu a pípne.
    mama.s.evaluate("""() => { const p = AudioContext.prototype, o = p.createOscillator, d = Date.now
      window.tony = 0; p.createOscillator = function () { window.tony++; return o.call(this) }
      window.posun = 0; Date.now = () => d() + window.posun }""")
    cas = tabula.get_by_role("timer")
    tabula.get_by_role("button", name="Odpočet").click()
    mama.s.keyboard.press("Escape")
    s.over(tabula.get_by_role("button", name="5 min", exact=True).count() == 0 and tabula.count() == 1, "Esc zavrie najprv výber minút, premieta sa ďalej")
    tabula.get_by_role("button", name="Odpočet").click()
    tabula.get_by_role("button", name="5 min", exact=True).click()
    cakaj(lambda: cas.inner_text() in ("4:58", "4:57"), "odpočet beží", 5, 0.1)
    tabula.get_by_role("button", name="Zastaviť").click()
    stoji = cas.inner_text()
    mama.s.evaluate("window.posun += 60000")
    mama.s.wait_for_timeout(1200)
    s.over(cas.inner_text() == stoji, "zastavený odpočet stojí")
    tabula.get_by_role("button", name="Pokračovať").click()
    mama.s.evaluate("window.posun += 240000")
    cakaj(lambda: cas.inner_text().startswith("0:5"), "čas po uspaní okna", 5, 0.1)
    mama.s.evaluate("window.posun += 3600000")
    tabula.get_by_role("alert").filter(has_text="Čas vypršal").wait_for()
    cakaj(lambda: mama.s.evaluate("window.tony") == 3, "zvuk na konci odpočtu", 5)
    s.over(cas.inner_text() == "0:00", "odpočet na tabuli sedí aj po uspaní okna, na konci to povie a krátko pípne")
    mama.s.evaluate("window.posun = 0")
    tabula.get_by_role("button", name="Odpočet").click()
    tabula.get_by_label("Iný počet minút").fill("päť")
    tabula.get_by_role("button", name="Spustiť").click()
    s.over(tabula.get_by_label("Iný počet minút").get_attribute("aria-invalid") == "true", "nezmyselný počet minút odpočet nespustí")
    tabula.get_by_label("Iný počet minút").fill("45")
    mama.s.keyboard.press("Enter")
    cakaj(lambda: cas.inner_text() in ("44:59", "44:58"), "vlastný počet minút", 5, 0.1)

    tabula.get_by_role("button", name="Ukázať kód: Kvíz").click()
    kod = tabula.locator("svg[role=img]").first
    kod.wait_for()
    mama.fot(str(s.priecinok / "b5-tabula.png"))
    mama.s.keyboard.press("Alt+n")
    mama.s.wait_for_timeout(400)
    s.over(mama.s.get_by_label("Čo si chceš zapísať?").count() == 0, "skratka na rýchly zápis pri premietaní nič neotvorí")
    dcera.nastav_kameru(mama, kod)
    nastenka(dcera, "Moja")
    dcera.tl("Pridať na nástenku").click()
    okno = dcera.s.get_by_role("dialog")
    okno.get_by_role("button", name="Naskenovať kód").click()
    cakaj(lambda: okno.locator("textarea").count() == 1 and okno.locator("textarea").input_value() == "https://kahoot.it/", "naskenovaný kód", 40)
    okno.get_by_role("button", name="Uložiť").click()
    ma(dcera, "Kahoot")
    s.ok("QR kód z tabule druhý telefón naskenuje a uloží si ho ako odkaz")
    mama.s.keyboard.press("Escape")
    s.over(cas.inner_text().startswith("4"), "odpočet beží ďalej, aj keď sa na tabuli prepína kartička")
    tabula.get_by_role("button", name="Zrušiť").click()
    s.over(cas.count() == 0, "zrušený odpočet z tabule zmizne")
    tabula.get_by_role("button", name="Skončiť premietanie").click()
    tabula.wait_for(state="detached")
    # Triedna nástenka zmizne z iného zariadenia práve pri premietaní: rodinná sa namiesto nej ukázať nesmie.
    trieda = mama.s.evaluate("location.hash")
    mama.menu("Zmazať nástenku")
    mama.s.get_by_role("heading", name="Nástenka", exact=True).wait_for()
    for adresa in (f"{trieda}/tabula", "#/nastenka/neexistuje/tabula", "#/nastenka/spolocna/tabula/neexistuje"):
        mama.s.evaluate("(a) => { window.videl = 0; new MutationObserver(() => (window.videl += document.querySelectorAll('[data-tabula] .paska').length)).observe(document.body, { childList: true, subtree: true }); location.hash = a }", adresa)
        cakaj(lambda: "tabula" not in mama.s.evaluate("location.hash"), f"{adresa}: premietanie sa skončí", 10)
    s.over(mama.s.evaluate("window.videl") == 0, "keď premietaná nástenka alebo kartička zmizne, premietanie sa skončí a nič iné neukáže")
    mama.chod("poznamky")
    mama.menu("Kôš")
    mama.tl("Obnoviť: 7. B").click()
    mama.tl("Späť").first.click()
    mama.chod("nastenka")
    mama.s.evaluate("(a) => (location.hash = a)", trieda)
    ma(mama, "Kvíz", "Test bude zajtra")
    s.ok("zmazaná nástenka je v koši a vráti sa aj s kartičkami")
    nastenka(mama, "Spoločná")
    mama.menu("Premietať")
    mama.s.get_by_role("dialog").get_by_text("bude vidno všetko, čo je na spoločnej nástenke").wait_for()
    s.over(mama.s.locator("[data-tabula]").count() == 0, "pri rodinnej nástenke sa vopred povie, čo bude vidno")
    mama.zavri_okno()
    s.ok("a bez potvrdenia sa nič nepremieta")

    # „Zdieľať → Poznámkovník“ z inej aplikácie: text prevezme pomocný skript, na server nejde.
    cakaj(lambda: mama.s.evaluate("!!navigator.serviceWorker.controller"), "pomocný skript", 60)
    pred = len(mama.ramce)
    poziadavky: list[str] = []
    mama.s.on("requestfinished", lambda r: poziadavky.append(r.url))
    kam = mama.s.evaluate("""async () => {
      const f = new FormData(); f.append('title', 'Jedálny lístok'); f.append('text', ''); f.append('url', 'https://skola-skuska.example/jedalen')
      const o = await fetch('/zdielat', { method: 'POST', body: f, redirect: 'manual' }); return o.type }""")
    s.over(kam == "opaqueredirect", "zdieľaný text prevzal pomocný skript")
    mama.s.goto(f"{WEB}/?zdielane")
    vyber = mama.s.get_by_role("dialog").filter(has=mama.s.get_by_role("heading", name="Kam to dáme?"))
    vyber.locator("[data-kam]").first.wait_for()
    s.over(mama.s.evaluate("location.search") == "" and "Jedálny lístok" in vyber.inner_text() and "skola-skuska.example" in vyber.inner_text(), "zdieľaný odkaz čaká vo výbere s názvom a doménou")
    s.over(vyber.locator("[data-kam]").evaluate_all("(d) => d.map((x) => x.dataset.kam)") == ["spolocna", "moja", "poznamka", "pripomienka", "recept"], "prvá je spoločná Nástenka a ponúka sa len to, čo pri odkaze dáva zmysel")
    vyber.locator("[data-kam=spolocna]").click()
    mama.s.locator(".toast").filter(has_text="Pridané na spoločnú Nástenku").wait_for()
    nastenka(dcera, "Spoločná")
    ma(dcera, "Jedálny lístok")
    s.ok("odkaz poslaný z inej aplikácie je na spoločnej nástenke u celej rodiny")
    mama.obnov_stranku()
    mama.s.wait_for_timeout(1500)
    s.over(mama.s.get_by_role("dialog").count() == 0, "po obnovení sa už raz prevzatý text neponúkne znova")

    # Skončená kartička zmizne sama a mazanie sa dá vrátiť.
    nastenka(mama, "Spoločná")
    mama.s.locator(".karticka").filter(has_text="Plavky").get_by_role("button", name=re.compile("Upraviť")).click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Odobrať z nástenky").click()
    cakaj(lambda: not any("Plavky" in k for k in karticky(mama)), "kartička preč", 10)
    mama.s.locator(".toast").get_by_role("button", name="Vrátiť").click()
    ma(mama, "Plavky v piatok")
    s.ok("odobratá kartička sa dá vrátiť")

    # Dôležitý deň vidím len ja, preto na spoločnú nejde; rodinný jedálniček áno.
    mama.chod("dni")
    mama.zapis_den("Skúšobníčka, teta, " + mama.s.evaluate("((d) => `${d.getDate()}. ${d.getMonth() + 1}. 1985`)(new Date(Date.now() + 5 * 864e5))"))
    mama.clovek("Skúšobníčka")
    mama.menu("Pripnúť na nástenku")
    mama.s.locator(".toast").filter(has_text="Pripnuté na nástenku").wait_for()
    nastenka(mama, "Moja")
    cakaj(lambda: any("Skúšobníčka" in k and "narodeniny" in k and "o 5 dní" in k for k in karticky(mama)), "dôležitý deň na mojej nástenke", 10)
    s.ok("pripnutý dôležitý deň ukáže meno a o koľko dní je")
    mama.s.evaluate("location.hash = '#/recepty/jedalnicek'")
    mama.s.locator(".dni .dnes").get_by_role("button", name=re.compile("^Pridať jedlo")).click()
    okno = mama.s.get_by_role("dialog")
    okno.get_by_label("Jedlo alebo recept").fill("Skúšobná pizza")
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    mama.menu("Pripnúť na nástenku")
    nastenka(dcera, "Spoločná")
    cakaj(lambda: any("Jedálniček" in k and "Dnes" in k and "Skúšobná pizza Obed" in k for k in karticky(dcera)), "pripnutý jedálniček u dcéry", 40)
    s.over(not any("Skúšobníčka" in k for k in karticky(dcera)), "rodinný jedálniček je na spoločnej nástenke, môj dôležitý deň nie")

    def z_aplikacie(druh: str) -> None:
        mama.tl("Pridať na nástenku").click()
        okno.get_by_role("button", name="Pripnúť z aplikácie").click()
        okno.get_by_role("radio", name=druh).check(force=True)

    nastenka(mama, "Spoločná")
    z_aplikacie("Jedálniček")
    s.over(okno.get_by_role("radio", name="Dôležité dni").count() == 0 and okno.get_by_role("button", name="Jedálniček").is_disabled(), "na spoločnú sa dôležité dni neponúkajú a jedálniček sa druhý raz nepripne")
    mama.zavri_okno()
    nastenka(mama, "Moja")
    z_aplikacie("Dôležité dni")
    cakaj(lambda: okno.get_by_role("button", name="Skúšobníčka").is_disabled(), "dôležitý deň v ponuke", 10)
    okno.get_by_role("radio", name="Jedálniček").check(force=True)
    okno.get_by_role("button", name="Spoločný").click()
    cakaj(lambda: any("Skúšobná pizza" in k for k in karticky(mama)), "rodinný jedálniček na mojej nástenke", 10)
    mama.fot(str(s.priecinok / "b5-moja.png"))
    mama.s.locator(".karticka").filter(has_text="Skúšobná pizza").locator("button.hlava").click()
    mama.s.get_by_role("heading", name="Jedálniček", level=1).wait_for()
    cakaj(lambda: "Skúšobná pizza" in mama.text(), "jedálniček z kartičky", 10)
    s.ok("rodinný jedálniček sa dá mať aj na mojej nástenke a ťuknutie ho otvorí")

    # Fotka na nástenke: bežná poznámka s fotkou, kartička ukáže ju namiesto textu.
    plagat, doklad, pokazena = s.priecinok / "plagat.jpg", s.priecinok / "doklad.jpg", s.priecinok / "pokazena.jpg"
    fotky.blocek(plagat, farba=FOTO_FARBY["modra"], sirka=2400, vyska=3200)
    fotky.blocek(doklad, farba=FOTO_FARBY["cervena"], sirka=1200, vyska=1600)
    pokazena.write_bytes(b"toto nie je fotka")
    fotka = lambda z, nazov: z.s.locator(".karticka").filter(has_text=nazov)  # noqa: E731
    OBRAZ = ".karticka.sfotkou .ram img"

    def odfot(subor: Path, nazov: str = "") -> None:
        mama.tl("Pridať na nástenku").click()
        okno.get_by_role("button", name="Vybrať fotku", exact=True).wait_for()
        okno.locator("input[type=file]:not([capture])").set_input_files(str(subor))
        if nazov:
            mama.s.locator(".toast").filter(has_text="Nástenku").get_by_role("button", name="Upraviť").click(timeout=20_000)
            okno.get_by_label("Názov").fill(nazov)

    nastenka(mama, "Spoločná")
    odfot(plagat, "Plagát na besiedku")
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    cakaj(lambda: mama.s.evaluate(STRED, OBRAZ) == "modra", "fotka na kartičke", 20)
    nastenka(dcera, "Spoločná")
    cakaj(lambda: dcera.s.evaluate(STRED, OBRAZ) == "modra" and any("Plagát na besiedku" in k for k in karticky(dcera)), "fotka na kartičke u dcéry", 40)
    s.ok("fotka z nástenky je na kartičke u celej rodiny, názov je pod ňou")

    dcera.s.get_by_role("button", name="Fotka: Plagát na besiedku").click()
    cela = dcera.s.locator("dialog:has(.plocha)")
    cela.locator("img").wait_for()
    s.over(cela.get_by_role("button", name="Uložiť fotku").count() == 1 and cela.get_by_role("button", name="Odstrániť fotku").count() == 0, "ťuknutie na kartičku otvorí fotku na celú obrazovku, odstrániť sa odtiaľ nedá")
    cela.get_by_role("button", name="Zavrieť").click()
    cela.wait_for(state="detached")

    # Poznámka s fotkou, ktorú človek pripol bežne, fotku na nástenke neukáže.
    mama.chod("poznamky")
    mama.rychly_zapis("Doklad\nčíslo je na fotke")
    mama.otvor_poznamku("Doklad")
    fotky.pridaj(mama, doklad)
    fotky.maju(mama, 1)
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.menu("Pripnúť na nástenku")
    mama.s.locator(".toast").filter(has_text="Pripnuté na nástenku").wait_for()
    ma(dcera, "číslo je na fotke")
    s.over(fotka(dcera, "Doklad").locator(".ram, img[src^=blob]").count() == 0, "poznámka pripnutá z aplikácie svoju fotku na nástenke neukáže")

    # Na tabuli je fotka celá, aj zväčšená.
    nastenka(mama, "Spoločná")
    mama.menu("Premietať")
    okno.get_by_role("button", name="Na celú obrazovku").click()
    tabula.wait_for()
    cela_je = """(co) => { const i = document.querySelector(co); if (!i?.naturalWidth) return null
      const r = i.getBoundingClientRect(), o = getComputedStyle(i).objectFit
      return [o, r.left >= 0 && r.right <= innerWidth && r.width > 0, Math.round((100 * r.height) / innerHeight)] }"""
    cakaj(lambda: mama.s.evaluate(cela_je, "[data-tabula] .ram img") is not None, "fotka na tabuli", 10)
    s.over(mama.s.evaluate(cela_je, "[data-tabula] .ram img")[:2] == ["contain", True] and tabula.locator(".ram img").count() == 1, "na tabuli je fotka neorezaná a ukáže sa len tá z fotografickej kartičky")
    tabula.get_by_role("button", name="Fotka: Plagát na besiedku").click()
    cakaj(lambda: (mama.s.evaluate(cela_je, "[data-tabula] .jedna .ram img") or [0, 0, 0])[2] >= 55, "veľká fotka na tabuli", 10)
    s.over(mama.s.evaluate(cela_je, "[data-tabula] .jedna .ram img")[:2] == ["contain", True], "zväčšená kartička má fotku celú a veľkú")
    mama.fot(str(s.priecinok / "b5-tabula-fotka.png"))
    mama.s.keyboard.press("Escape")
    tabula.get_by_role("button", name="Skončiť premietanie").click()
    tabula.wait_for(state="detached")

    # Čo sa neotvorí alebo neuloží, po sebe nenechá poznámku ani kartičku.
    mama.chod("poznamky")
    poznamok = len(mama.poznamky())
    nastenka(mama, "Spoločná")
    bolo = len(karticky(mama))
    odfot(pokazena)
    mama.s.locator(".toast").filter(has_text="Fotku sa nepodarilo otvoriť.").wait_for()
    s.over(okno.count() == 0, "súbor, ktorý nie je fotka, sa len ohlási")
    mama.s.evaluate("() => { const p = IDBObjectStore.prototype; window.__put = p.put; p.put = function (...a) { if (this.name === 'prilohy') throw new DOMException('plné', 'QuotaExceededError'); return window.__put.apply(this, a) } }")
    odfot(plagat)
    okno.get_by_role("heading", name="Kam to dáme?").wait_for()
    okno.locator("[data-kam=spolocna]").click()
    cakaj(lambda: okno.locator("[aria-busy=true]").count() == 0 and okno.locator("[data-kam=spolocna]").is_enabled(), "okno po neúspechu", 20)
    s.over(okno.locator("img").count() >= 1, "keď sa fotka do zariadenia nezmestí, okno s ňou ostane a človek to môže skúsiť znova")
    mama.s.evaluate("() => { IDBObjectStore.prototype.put = window.__put }")
    mama.zavri_okno()
    s.over(len(karticky(mama)) == bolo, "neuložená fotka nepridala kartičku")
    mama.chod("poznamky")
    cakaj(lambda: "Plagát na besiedku" in mama.poznamky(), "poznámka s fotkou", 10)
    s.over(len(mama.poznamky()) == poznamok, "ani prázdnu poznámku")

    # Ponuka kartičky: otvoriť poznámku. Keď z nej fotku niekto odstráni, ostane názov a tichý obrázok, text sa neukáže.
    nastenka(mama, "Spoločná")
    fotka(mama, "Plagát").get_by_role("button", name=re.compile("Upraviť")).click()
    okno.get_by_role("button", name="Otvoriť poznámku").click()
    mama.s.get_by_role("region", name="Plagát na besiedku").wait_for()
    s.ok("z ponuky kartičky sa otvorí jej poznámka")
    fotky.maju(mama, 1)
    cela = fotky.otvor_fotku(mama)
    cela.get_by_role("button", name="Odstrániť fotku").click()
    mama.s.get_by_role("dialog").last.get_by_role("button", name="Odstrániť fotku").click()
    fotky.maju(mama, 0)
    cakaj(lambda: fotka(dcera, "Plagát").locator(".ram svg").count() == 1 and fotka(dcera, "Plagát").locator("img").count() == 0, "zástupný obrázok u dcéry", 40)
    s.over("nie je" not in fotka(dcera, "Plagát").inner_text(), "keď fotka chýba, kartička má názov a tichý obrázok, nie chybu")
    nastenka(mama, "Spoločná")
    fotka(mama, "Plagát").get_by_role("button", name=re.compile("Upraviť")).click()
    okno.get_by_role("button", name="Odobrať z nástenky").click()
    cakaj(lambda: not any("Plagát" in k for k in karticky(mama)), "kartička s fotkou preč", 10)
    mama.chod("poznamky")
    cakaj(lambda: "Plagát na besiedku" in mama.poznamky(), "poznámka po odobratí kartičky", 10)
    s.ok("po odobratí kartičky poznámka ostane")

    # Aj dieťa: na spoločnú pre všetkých, na svoju len pre seba a bez názvu.
    for ktora, nazov in (("Spoločná", "Kresba od Dcéry"), ("Moja", "")):
        nastenka(dcera, ktora)
        dcera.tl("Pridať na nástenku").click()
        okno_dcery = dcera.s.get_by_role("dialog")
        okno_dcery.locator("input[type=file]:not([capture])").set_input_files(str(doklad))
        if nazov:
            dcera.s.locator(".toast").get_by_role("button", name="Upraviť").click(timeout=20_000)
            okno_dcery.get_by_label("Názov").fill(nazov)
            okno_dcery.get_by_role("button", name="Uložiť").click()
        okno_dcery.wait_for(state="detached")
        cakaj(lambda: dcera.s.evaluate(STRED, OBRAZ) == "cervena", f"fotka dcéry, {ktora}", 20)
    s.over(dcera.s.locator(".karticka.sfotkou").inner_text().strip() == "", "bez názvu je na kartičke len fotka")
    nastenka(mama, "Spoločná")
    cakaj(lambda: mama.s.evaluate(STRED, OBRAZ) == "cervena" and mama.s.locator(".karticka.sfotkou").count() == 1, "fotka od dcéry u mamy", 40)
    dcera.vsetko_odoslane()
    mama.chod("poznamky")
    s.over("Kresba od Dcéry" in mama.poznamky() and "Fotka" not in mama.poznamky(), "fotku na svojej nástenke vidí len dcéra, na spoločnej celá rodina")

    # Zvieratko v Rodine a pochvala: vidí ju celá rodina, pochválený aj na Prehľade.
    def zvieratko(z: Zariadenie, koho: str, ktore: str | None) -> None:
        z.chod("rodina")
        z.s.get_by_role("button", name=re.compile(f"^{koho}")).click()
        okno = z.s.get_by_role("dialog")
        if ktore is None:
            s.over(okno.get_by_role("group", name="Zvieratko").count() == 0 and okno.get_by_label("Meno").count() == 0, "zvieratko inému vyberie len ten, kto mu smie zmeniť meno")
            z.zavri_okno()
            return
        okno.get_by_role("group", name="Zvieratko").get_by_label(ktore).check(force=True)
        okno.get_by_role("button", name="Uložiť").click()
        okno.wait_for(state="detached")

    ma_znak = lambda z, koho, subor: cakaj(lambda: z.s.get_by_role("button", name=re.compile(f"^{koho}")).locator(f"img[src*='-{subor}'][alt='']").count() == 1, f"{koho} má pri mene {subor}", 40)  # noqa: E731
    zvieratko(dcera, "Dcéra", "Líška")
    zvieratko(dcera, "Mama", None)
    zvieratko(mama, "Mama", "Sova")
    ma_znak(mama, "Dcéra", "liska")
    ma_znak(dcera, "Mama", "sova")
    s.ok("zvieratko, ktoré si človek vybral, vidí pri jeho mene celá rodina")
    zvieratko(mama, "Dcéra", "Žiadne")
    cakaj(lambda: dcera.s.get_by_role("button", name=re.compile("^Dcéra")).locator("svg text").count() == 1, "dcéra má znova písmeno", 40)

    nastenka(mama, "Moja")
    mama.tl("Pridať na nástenku").click()
    s.over(okno.get_by_role("button", name="Pochvala").count() == 0, "pochvala sa ponúka len na spoločnej nástenke")
    mama.zavri_okno()
    nastenka(mama, "Spoločná")
    mama.tl("Pridať na nástenku").click()
    okno.get_by_role("button", name="Pochvala").click()
    s.over(okno.get_by_label("Dcéra").is_checked() and okno.get_by_label("Mama").count() == 0, "komu: jediný ďalší človek je vybraný, seba človek nechváli")
    okno.get_by_role("group", name="Obrázok").get_by_label("Srdiečka").check(force=True)
    okno.get_by_role("button", name="Skvelá práca").click()
    s.over(okno.get_by_label("Pár slov").input_value() == "Skvelá práca", "hotovú vetu stačí ťuknúť")
    okno.get_by_label("Pár slov").fill("Izba ako zo škatuľky")
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    nastenka(dcera, "Spoločná")
    for z in (mama, dcera):
        ma(z, "Pochvala · Dcéra Izba ako zo škatuľky Posiela Mama")
    dcera.chod("prehlad")
    blok = dcera.s.locator("[data-pochvaly]")
    blok.wait_for()
    s.over(all(x in blok.inner_text().replace("\u00a0", " ") for x in ("Pochvala pre teba", "Izba ako zo škatuľky", "Posiela Mama")), "pochválený má pochvalu aj na Prehľade")
    dcera.fot(str(s.priecinok / "b5-pochvala.png"))
    blok.get_by_role("button", name="Zavrieť pochvalu").click()
    blok.wait_for(state="detached")
    mama.chod("prehlad")
    dcera.obnov_stranku()
    for z in (mama, dcera):
        z.s.get_by_role("button", name="Upraviť Prehľad").wait_for()
        s.over(z.s.locator("[data-pochvaly]").count() == 0, f"Prehľad bez pochvaly: {'nie je pre ňu' if z is mama else 'zavretá ostane zavretá'}")
    nastenka(dcera, "Spoločná")
    ma(dcera, "Izba ako zo škatuľky")
    s.ok("zavretá pochvala na nástenke ostáva")
    nastenka(mama, "Spoločná")
    chvalim = mama.s.locator(".karticka", has_text="Izba ako zo škatuľky")
    chvalim.get_by_role("button", name=re.compile("Upraviť")).click()
    s.over(okno.get_by_label("Dcéra").is_checked() and okno.get_by_label("Srdiečka").is_checked(), "úprava pochvaly začne tým, čo na nej je")
    okno.get_by_label("Pár slov").fill("")
    okno.get_by_label("Hviezdy").check(force=True)
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    cakaj(lambda: "Pochvala · Dcéra Posiela Mama" in karticky(dcera), "pochvala bez slov u dcéry", 40)
    mama.s.locator(".karticka", has_text="Pochvala · Dcéra").get_by_role("button", name=re.compile("Upraviť")).click()
    okno.get_by_role("button", name="Odobrať z nástenky").click()
    cakaj(lambda: not any("Pochvala" in k for z in (mama, dcera) for k in karticky(z)), "pochvala preč z nástenky", 40)
    s.ok("pochvala sa dá upraviť aj odobrať")
    # Výzva: moja len pre mňa, spoločná pre celú rodinu a každý má vlastné nálepky.
    vyzva = lambda z, nazov: z.s.locator(".karticka", has_text=nazov)  # noqa: E731
    cista = lambda prvok: prvok.inner_text().replace("\u00a0", " ")  # noqa: E731

    def zacni_vyzvu(z: Zariadenie, nazov: str) -> None:
        z.tl("Pridať na nástenku").click()
        okno = z.s.get_by_role("dialog")
        okno.get_by_role("button", name="Výzva").click()
        okno.get_by_role("button", name=re.compile(f"^{nazov}")).click()
        if nazov == "Vlastná výzva":
            okno.get_by_label("Názov").fill("Prázdniny u babky")
            okno.get_by_label("Úlohy, každá").fill("Nakresliť sliepku\n\nUpiecť koláč")
        okno.get_by_role("button", name="Začať").click()
        okno.wait_for(state="detached")

    def splnene(z: Zariadenie, nazov: str, kolko: str) -> None:
        cakaj(lambda: f"Hotové {kolko}" in cista(vyzva(z, nazov)), f"{nazov}: hotové {kolko}", 40)

    nastenka(mama, "Moja")
    mama.tl("Pridať na nástenku").click()
    okno.get_by_role("button", name="Výzva").click()
    okno.get_by_role("button", name=re.compile("^Bez obrazovky")).wait_for()
    s.over(okno.get_by_role("button", name=re.compile(r"\d\s+úloh")).count() == 12, "na výber je dvanásť výziev, každá s počtom úloh")
    s.over(not re.search(r"\b(žen|dievčat|chlapc|muž)", cista(okno), re.I), "výzvy sú rozdelené podľa záujmu, nie podľa toho, komu patria")
    mama.zavri_okno()
    zacni_vyzvu(mama, "Bez obrazovky")
    splnene(mama, "Bez obrazovky", "0 z 7")
    prva = "Odlož telefón na dvadsať minút"
    s.over(prva in cista(vyzva(mama, "Bez obrazovky")), "na kartičke je úloha, ktorá je na rade")
    mama.chod("prehlad")
    riadok = mama.s.locator("[data-vyzva-dnes]")
    riadok.wait_for()
    s.over(riadok.count() == 1 and prva in cista(riadok), "na Prehľade je jediný riadok s dnešnou úlohou")
    mama.fot(str(s.priecinok / "b5-vyzva-prehlad.png"))
    riadok.get_by_role("button", name=re.compile("^Bez obrazovky")).click()
    okno.get_by_role("button", name="Úloha 1, na rade").wait_for()
    okno.get_by_role("button", name="Úloha 4, zakrytá").click()
    s.over("prekvapenie" in cista(okno) and "Napíš niekomu odkaz rukou" not in cista(okno), "budúca úloha je zakrytá")
    okno.get_by_role("button", name="Odkryť").click()
    okno.get_by_text("Napíš niekomu odkaz rukou").wait_for()
    mama.zavri_okno()
    vyzva(mama, "Bez obrazovky").get_by_role("button", name="Túto nie").click()
    cakaj(lambda: "Vymysli hru, na ktorú stačí papier" in cista(vyzva(mama, "Bez obrazovky")), "úloha sa dá vymeniť za inú", 10)
    vyzva(mama, "Bez obrazovky").get_by_role("button", name="Hotovo", exact=True).click()
    splnene(mama, "Bez obrazovky", "1 z 7")
    s.over("Na dnes stačí" in cista(vyzva(mama, "Bez obrazovky")), "po splnení sa ďalšia úloha sama nepýta")
    vyzva(mama, "Bez obrazovky").get_by_role("button", name="Ešte nie je hotová").click()
    splnene(mama, "Bez obrazovky", "0 z 7")
    for i in range(7):
        if vyzva(mama, "Bez obrazovky").get_by_role("button", name="Dať si ďalšiu").count():
            vyzva(mama, "Bez obrazovky").get_by_role("button", name="Dať si ďalšiu").click()
        vyzva(mama, "Bez obrazovky").get_by_role("button", name="Hotovo", exact=True).click()
        if i < 6:
            splnene(mama, "Bez obrazovky", f"{i + 1} z 7")
    okno.get_by_text("Výzva je hotová!").wait_for()
    s.over(okno.locator(".veniec .nalepka img").count() >= 7 and "Sú len tvoje." in cista(okno), "dokončená výzva má záver so všetkými nálepkami")
    mama.fot(str(s.priecinok / "b5-vyzva-zaver.png"))
    mama.zavri_okno()
    mama.chod("prehlad")
    mama.s.get_by_role("button", name="Upraviť Prehľad").wait_for()
    s.over(riadok.count() == 0, "hotová výzva na Prehľade nie je")

    nastenka(mama, "Spoločná")
    zacni_vyzvu(mama, "Pohyb pre radosť")
    vyzva(mama, "Pohyb pre radosť").get_by_role("button", name="Hotovo", exact=True).click()
    splnene(mama, "Pohyb pre radosť", "1 z 14")
    dcera.chod("prehlad")
    dcera.s.get_by_role("button", name="Upraviť Prehľad").wait_for()
    s.over(dcera.s.locator("[data-vyzva-dnes]").count() == 0, "do výzvy, ktorú začal iný, Prehľad nikoho nevolá")
    nastenka(dcera, "Spoločná")
    splnene(dcera, "Pohyb pre radosť", "0 z 14")
    vyzva(dcera, "Pohyb pre radosť").get_by_role("list", name="Nálepky v rodine").get_by_text("Mama").wait_for()
    dcera.bez_siete()
    vyzva(dcera, "Pohyb pre radosť").get_by_role("button", name="Hotovo", exact=True).click()
    splnene(dcera, "Pohyb pre radosť", "1 z 14")
    vyzva(mama, "Pohyb pre radosť").get_by_role("button", name="Dať si ďalšiu").click()
    vyzva(mama, "Pohyb pre radosť").get_by_role("button", name="Hotovo", exact=True).click()
    splnene(mama, "Pohyb pre radosť", "2 z 14")
    dcera.so_sietou()
    pocet = lambda z: vyzva(z, "Pohyb pre radosť").get_by_role("list", name="Nálepky v rodine").locator(".jedna").count()  # noqa: E731
    cakaj(lambda: pocet(dcera) == 2 and pocet(mama) == 1, "nálepky z dvoch telefónov naraz sa spoja", 60)
    s.over("1 z 14" in cista(vyzva(dcera, "Pohyb pre radosť")), "každý má vlastné nálepky")
    vyzva(dcera, "Pohyb pre radosť").get_by_role("button", name=re.compile("^Vybrať inú nálepku")).click()
    dcera.s.get_by_role("dialog").get_by_role("radio", name="Tučniak").check(force=True)
    dcera.zavri_okno()
    cakaj(lambda: vyzva(mama, "Pohyb pre radosť").locator("[aria-label=Tučniak]").count() == 1, "zmenenú nálepku vidí aj mama", 40)
    mama.fot(str(s.priecinok / "b5-vyzva-rodina.png"))

    zacni_vyzvu(dcera, "Vlastná výzva")
    cakaj(lambda: vyzva(mama, "Prázdniny u babky").count() == 1 and "Nakresliť sliepku" in cista(vyzva(mama, "Prázdniny u babky")), "vlastnú výzvu aj s úlohami má celá rodina", 40)
    splnene(mama, "Prázdniny u babky", "0 z 2")
    dcera.vsetko_odoslane()

    slova = [b for x in ("Nakresliť sliepku", "Prázdniny u bab", "Skúšobníčka", "Plagát na", "Kresba od", "Doklad", "TELEFON-KANARIK", "Skúšobná pizza", "kviz-skuska", "tajna-hra", "tajne-heslo", "Plavky v pia", "Izba ako zo", "skola-skuska", "8594001021499", "7. B") for b in podoby(x.encode())]
    poslane = [d for x in (mama, dcera) for (smer, _, d) in x.ramce if smer == "von"]
    s.over(len(mama.ramce) > pred and len(poslane) > 5 and not any(b in d for b in slova for d in poslane), "nič z nástenky neodišlo čitateľné")
    s.bez_chyb()
    for z in s.zariadenia:
        z.zatvor()
    pridat_zvonku(s)


def skuska_b6(s: Skuska) -> None:
    """Ktorákoľvek obrazovka na nástenke (0033): aktivita, skupina Oddychu, rada aj časť s vlastnými vecami; otvorenie z tabule a striedanie."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    dcera = s.nove("dcera").otvor()
    pridaj_clena(mama, dcera, "Dcéra", "Dieťa")
    okno = mama.s.get_by_role("dialog")
    karticky = lambda z: [x.replace("\n", " ").replace("\u00a0", " ").strip() for x in z.s.locator(".karticky .karticka").all_inner_texts()]  # noqa: E731
    ma = lambda z, *slova: cakaj(lambda: all(any(x in k for k in karticky(z)) for x in slova), f"na nástenke je {slova}", 40)  # noqa: E731

    def nastenka(z: Zariadenie, ktora: str) -> None:
        z.chod("nastenka")
        z.s.get_by_role("radio", name=ktora).check(force=True)
        z.s.locator(f"label:has(:checked):has-text('{ktora}')").wait_for()

    nastenka(mama, "Spoločná")

    def pripni(hladane: str, nazov: str) -> None:
        mama.tl("Pridať na nástenku").click()
        okno.get_by_role("button", name="Pripnúť z aplikácie").click()
        okno.get_by_role("radio", name="Oddych a časti").check(force=True)
        okno.get_by_role("searchbox").fill(hladane)
        okno.get_by_role("button", name=nazov, exact=True).click()
        ma(mama, nazov)

    pripni("sach", "Šach")
    nastenka(dcera, "Spoločná")
    ma(dcera, "Šach")
    dcera.s.locator(".karticka").filter(has_text="Šach").locator("button.telo").click()
    cakaj(lambda: dcera.s.evaluate("location.hash") == "#/hry/sach", "šach z kartičky", 10)
    dcera.s.go_back()
    ma(dcera, "Šach")
    s.ok("pripnutá hra je na nástenke u celej rodiny a ťuknutie ju otvorí")
    mama.tl("Pridať na nástenku").click()
    okno.get_by_role("button", name="Pripnúť z aplikácie").click()
    okno.get_by_role("radio", name="Oddych a časti").check(force=True)
    okno.get_by_role("searchbox").wait_for()
    s.over(okno.get_by_role("button", name="Rozpočet").count() == 0 and okno.get_by_role("button", name="Recepty", exact=True).count() == 1, "na spoločnú nástenku sa neponúka časť, ktorú má každý len pre seba")
    mama.fot(str(s.priecinok / "b6-casti.png"))
    mama.zavri_okno()

    nastenka(mama, "Moja")
    mama.menu("Nová nástenka")
    okno.locator("input").fill("Obchodníci")
    okno.get_by_role("button", name="Uložiť").click()
    mama.s.get_by_role("heading", name="Obchodníci").wait_for()
    mama.tl("Premietať").click()
    okno.get_by_role("button", name="Na celú obrazovku").click()
    tabula = mama.s.locator("[data-tabula]")
    tabula.get_by_text("Na tejto nástenke nič nie je.").wait_for()
    tabula.get_by_role("button", name="Skončiť premietanie").click()
    tabula.wait_for(state="detached")
    s.ok("premietať sa dá aj prázdna nástenka, tlačidlo je vidno vždy")
    pripni("mlady obj", "Mladý objaviteľ")
    pripni("kravata", "Kravata: štvorka")
    pripni("krvacanie", "Silné krvácanie")
    pripni("rozpocet", "Rozpočet")
    mama.fot(str(s.priecinok / "b6-casti-nastenka.png"))

    def premietaj() -> None:
        mama.tl("Premietať").click()
        okno.get_by_role("button", name="Na celú obrazovku").click()
        tabula.wait_for()

    premietaj()
    cakaj(lambda: tabula.locator("img").count() >= 4, "obrázky na tabuli", 20)
    mama.s.wait_for_timeout(600)
    mama.fot(str(s.priecinok / "b6-casti-tabula.png"))
    tabula.get_by_role("button", name="Kravata: štvorka").click()
    mama.s.get_by_role("heading", name="Kravata: štvorka").wait_for()
    pas = mama.s.get_by_role("button", name="Späť na nástenku")
    pas.wait_for()
    s.over(mama.s.get_by_role("navigation").count() == 0 and mama.s.locator(".toast").count() == 0, "rada otvorená z tabule je na celej obrazovke, bez ponuky aplikácie")
    mama.s.wait_for_timeout(600)
    mama.fot(str(s.priecinok / "b6-casti-rada.png"))
    pas.click()
    tabula.wait_for()
    s.over(pas.count() == 0 and "tabula" in mama.s.evaluate("location.hash"), "pás sa vráti na tabuľu a premieta sa ďalej")
    tabula.get_by_role("button", name="Mladý objaviteľ").click()
    pas.wait_for()
    cakaj(lambda: mama.s.evaluate("location.hash") == "#/hry", "skupina Oddychu", 10)
    s.over(mama.s.get_by_role("button", name="Mladý objaviteľ", pressed=True).count() == 1, "skupina Oddychu sa otvorí rovno vybraná")
    mama.s.get_by_role("link", name=re.compile("Genetik")).click()
    cakaj(lambda: mama.s.evaluate("location.hash") == "#/hry/genetik" and pas.count() == 1, "aktivita zo skupiny", 10)
    pas.click()
    tabula.wait_for()
    s.ok("aj po ďalšej aktivite sa jedným ťuknutím ide späť na tabuľu")
    tabula.get_by_role("button", name="Rozpočet").click()
    okno.get_by_text("Na tabuli bude vidno všetko, čo v tejto časti máš.").wait_for()
    s.over("tabula" in mama.s.evaluate("location.hash"), "časť s vlastnými vecami sa na tabuli neotvorí bez opýtania")
    okno.get_by_role("button", name="Zrušiť").click()
    okno.wait_for(state="detached")
    # Tlačidlo späť v telefóne: z aktivity na tabuľu, z tabule na nástenku.
    tabula.get_by_role("button", name="Silné krvácanie").click()
    mama.s.get_by_role("heading", name="Silné krvácanie", level=1).wait_for()
    spat = lambda: mama.s.evaluate("history.back()")  # noqa: E731
    spat()
    mama.s.get_by_role("heading", name="Prvá pomoc", level=1).wait_for()
    spat()
    cakaj(lambda: tabula.count() == 1, "späť na tabuli", 10)
    tabula.get_by_role("button", name="Skončiť premietanie").click()
    tabula.wait_for(state="detached")
    cakaj(lambda: mama.s.evaluate("location.hash").count("/") == 2 and mama.s.get_by_role("navigation").count() == 1, "koniec premietania", 10)
    s.ok("po premietaní je nástenka taká ako predtým, aj s ponukou aplikácie")

    # Skončiť sa dá aj priamo v otvorenej časti; človek v nej ostane.
    premietaj()
    tabula.get_by_role("button", name="Silné krvácanie").click()
    mama.s.get_by_role("heading", name="Silné krvácanie", level=1).wait_for()
    mama.s.locator(".pas").get_by_role("button", name="Skončiť premietanie").click()
    cakaj(lambda: pas.count() == 0, "pás zmizne", 10)
    s.over("prvapomoc" in mama.s.evaluate("location.hash"), "premietanie sa dá skončiť aj v otvorenej časti")
    mama.s.evaluate("location.hash = '#/nastenka'")
    mama.s.get_by_role("heading", name="Obchodníci").wait_for()

    # Striedanie: kartička, celá nástenka a znova; dotyk ho na minútu zastaví.
    mama.tl("Pridať na nástenku").click()
    okno.locator("textarea").fill("Akcia týždňa")
    okno.get_by_role("button", name="Uložiť").click()
    ma(mama, "Akcia týždňa")
    mama.tl("Premietať").click()
    okno.get_by_role("radio", name="10 s").check(force=True)
    mama.fot(str(s.priecinok / "b6-premietat.png"))
    mama.s.clock.install()
    okno.get_by_role("button", name="Na celú obrazovku").click()
    tabula.wait_for()
    mama.s.clock.run_for(70_500)
    cakaj(lambda: tabula.locator("h2").count() == 1 and tabula.locator("h2").inner_text() == "Akcia týždňa", "kartička sa ukázala sama", 10)
    mama.s.clock.run_for(10_500)
    cakaj(lambda: tabula.locator("h2").count() == 0 and tabula.locator("ul li").count() == 5, "po poslednej je celá nástenka", 10)
    mama.s.clock.run_for(10_500)
    cakaj(lambda: tabula.locator("h2").count() == 1, "a potom znova", 10)
    mama.s.mouse.click(5, 300)
    mama.s.clock.run_for(30_000)
    s.over(tabula.locator("h2").count() == 1, "kto sa tabule dotkne, má minútu pokoj")
    mama.s.clock.resume()
    tabula.get_by_role("button", name="Skončiť premietanie").click()
    tabula.wait_for(state="detached")
    mama.tl("Premietať").click()
    okno.get_by_role("radio", name="Nie").check(force=True)
    mama.zavri_okno()
    s.bez_chyb()


def snimka_obrazovky(kam: Path, kody: list[tuple[str, int, int, int]], tmava: bool = False) -> bytes:
    """Snímka telefónu 1080 × 2400 s textom a QR kódmi: (obsah, x, y, strana). Kód je malý oproti snímke ako naozaj."""
    from PIL import Image, ImageDraw, ImageFont

    podklad, pismo = ((24, 26, 30), (230, 230, 235)) if tmava else ((250, 250, 252), (30, 30, 36))
    obraz = Image.new("RGB", (1080, 2400), podklad)
    k = ImageDraw.Draw(obraz)
    font = lambda n: ImageFont.load_default(n)  # noqa: E731
    k.text((50, 25), "9:41", font=font(40), fill=pismo)
    k.rounded_rectangle((40, 110, 1040, 220), 50, fill=(60, 64, 72) if tmava else (232, 234, 238))
    for i in range(34):
        k.text((50, 290 + i * 58), "zajtra prineste na besiedku kostymy a male obcerstvenie", font=font(36), fill=pismo)
    for i in range(14):
        k.rectangle((60 + i * 72, 2300, 110 + i * 72, 2350), outline=pismo, width=7)
        k.rectangle((76 + i * 72, 2316, 94 + i * 72, 2334), fill=pismo)
    for obsah, x, y, strana in kody:
        mriezka = json.loads(subprocess.run(["node", "--input-type=module", "-e", "import { encodeQR } from 'qr'; console.log(JSON.stringify(encodeQR(process.argv[1], 'raw', { border: 2 })))", obsah], cwd=KOREN / "app", capture_output=True, text=True, check=True).stdout)
        kod = Image.new("RGB", (len(mriezka), len(mriezka)), "white")
        for r, riadok in enumerate(mriezka):
            for c, tmavy in enumerate(riadok):
                if tmavy:
                    kod.putpixel((c, r), (0, 0, 0))
        obraz.paste(kod.resize((strana, strana), Image.LANCZOS), (x, y))
    obraz.save(kam)
    return kam.read_bytes()


# Prehliadač v skúške súbor z plochy ani z inej aplikácie nedostane; udalosť je tá istá, akú by poslal.
PRENOS = """async ([druh, kam, subory, texty]) => {
  const d = new DataTransfer()
  for (const [meno, typ, data] of subory) d.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], meno, { type: typ }))
  for (const [typ, text] of Object.entries(texty)) d.setData(typ, text)
  const ciel = document.querySelector(kam)
  if (druh === 'paste') return ciel.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }))
  ciel.dispatchEvent(new DragEvent('dragover', { dataTransfer: d, bubbles: true, cancelable: true }))
  await new Promise((s) => setTimeout(s, 60))
  const napis = !!document.querySelector('.pusti')
  ciel.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }))
  return napis
}"""


def pridat_zvonku(s: Skuska) -> None:
    """Druhá polovica časti b5. Pridať čokoľvek na dve ťuknutia (0025): zdieľaná fotka a snímka s QR kódom, schránka, Ctrl+V, pretiahnutie a Vrátiť."""
    from PIL import Image

    ODKAZ, DLHY = "https://skola-skuska.example/jedalen", "https://skola-skuska.example/vylet?trieda=7B&formular=prihlaska-na-vylet-do-tatier&rok=2027"
    WIFI = "WIFI:S:Doma-hostia;T:WPA;P:tajne-heslo;;"
    jeden = snimka_obrazovky(s.priecinok / "snimka-1.png", [(ODKAZ, 700, 1200, 250)])
    husty = snimka_obrazovky(s.priecinok / "snimka-husta.png", [(DLHY, 700, 1200, 250)])
    traja = snimka_obrazovky(s.priecinok / "snimka-3.png", [(ODKAZ, 700, 500, 250), (DLHY, 80, 1300, 300), (WIFI, 600, 1900, 250)], tmava=True)
    fotky.blocek(s.priecinok / "plagat.jpg", farba=FOTO_FARBY["modra"], sirka=1200, vyska=1600)
    plagat = (s.priecinok / "plagat.jpg").read_bytes()
    b64 = lambda b: base64.b64encode(b).decode()  # noqa: E731
    PNG, JPG = "image/png", "image/jpeg"

    def vyber(z: Zariadenie):
        return z.s.get_by_role("dialog").filter(has=z.s.get_by_role("heading", name="Kam to dáme?"))

    def dlazdice(z: Zariadenie) -> list[str]:
        vyber(z).locator("[data-kam]").first.wait_for()
        return vyber(z).locator("[data-kam]").evaluate_all("(d) => d.map((x) => x.dataset.kam)")

    def zdielaj(z: Zariadenie, texty: dict[str, str], subory: list[tuple[str, bytes]] = []) -> None:  # noqa: B006
        """„Zdieľať → Poznámkovník“ v Androide: systém pošle formulár, prevezme ho pomocný skript a otvorí aplikáciu."""
        typ = z.s.evaluate("""async ([texty, subory]) => {
          const f = new FormData()
          for (const [k, h] of Object.entries(texty)) f.append(k, h)
          for (const [t, d] of subory) f.append('fotky', new File([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], 'Screenshot.png', { type: t }))
          return (await fetch('/zdielat', { method: 'POST', body: f, redirect: 'manual' })).type }""", [texty, [(t, b64(b)) for t, b in subory]])
        assert typ == "opaqueredirect", typ
        z.s.goto(f"{WEB}/?zdielane")

    def daj(z: Zariadenie, kam: str, oznam: str) -> None:
        vyber(z).locator(f"[data-kam={kam}]").click()
        z.s.locator(".toast").filter(has_text=oznam).wait_for()
        cakaj(lambda: vyber(z).count() == 0, "okno sa zavrelo", 5)

    karticky = lambda z: [x.replace("\u00a0", " ") for x in z.s.locator(".karticka").all_inner_texts()]  # noqa: E731
    schranka = lambda z, text: z.s.evaluate("(t) => navigator.clipboard.writeText(t)", text)  # noqa: E731
    obrazok_do_schranky = lambda z, b: z.s.evaluate("async (d) => navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], { type: 'image/png' }) })])", b64(b))  # noqa: E731

    mama = s.nove("mama-zvonku").otvor()
    mama.zacni()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec-zvonku", telefon=False).otvor()
    pridaj_clena(mama, otec, "Otec")
    cakaj(lambda: mama.s.evaluate("!!navigator.serviceWorker.controller"), "pomocný skript", 60)
    poziadavky: list[str] = []
    mama.s.on("requestfinished", lambda r: poziadavky.append(r.url) if "zdielat" in r.url and not r.response().from_service_worker else None)

    # ── snímka obrazovky s QR kódom ──
    zaciatok = time.monotonic()
    zdielaj(mama, {"title": "", "text": ""}, [(PNG, jeden)])
    s.over(dlazdice(mama)[:2] == ["spolocna", "moja"], "zdieľaná snímka otvorí Kam to dáme? a prvá je Nástenka")
    for sirka in (360, 390):
        mama.s.set_viewport_size({"width": sirka, "height": 844})
        zle = mama.s.evaluate(VELKE_PISMO)
        s.over(zle == [], f"Kam to dáme? má pri {sirka} bodoch každé slovo v celku" + ("" if not zle else ": " + "; ".join(zle)))
    s.zmeraj("od zdieľania snímky po dlaždice", time.monotonic() - zaciatok)
    s.over([x.strip() for x in vyber(mama).get_by_role("radio").locator("xpath=..").all_inner_texts()] == ["Odkaz\nskola-skuska.example", "Fotka"], "kód na snímke 1080 × 2400 sa prečítal: prvý je odkaz s doménou, fotka je druhá")
    mama.fot(str(s.priecinok / "okno-qr.png"))
    daj(mama, "spolocna", "Pridané na spoločnú Nástenku")
    otec.chod("nastenka")
    otec.s.get_by_role("radio", name="Spoločná").check(force=True)
    cakaj(lambda: any("skola-skuska.example" in k for k in karticky(otec)), "odkaz z kódu u otca", 40)
    s.over(mama.s.context.pages == [mama.s], "odkaz z kódu sa sám neotvoril")
    s.over(mama.s.evaluate("async () => { for (const m of await caches.keys()) for (const k of await (await caches.open(m)).keys()) if (k.url.includes('zdielane')) return k.url; return '' }") == "", "po vyzdvihnutí v zariadení po zdieľaní nič neostalo")

    zdielaj(mama, {}, [(PNG, husty)])
    dlazdice(mama)
    s.over("trieda" not in vyber(mama).inner_text() and vyber(mama).get_by_role("radio").count() == 2, "hustý kód s 250 bodmi sa prečítal po zväčšení")
    vyber(mama).get_by_role("button", name="Zavrieť", exact=True).click()
    mama.s.locator(".toast").filter(has_text="Nič sa nepridalo").get_by_role("button", name="Vybrať znova").click()
    s.over(len(dlazdice(mama)) > 0, "zavreté okno nič neuloží a dá sa otvoriť znova s tým istým")
    vyber(mama).get_by_role("radio", name="Fotka").check(force=True)
    daj(mama, "poznamka", "Pridané do Poznámok")
    mama.s.locator(".toast").get_by_role("button", name="Vrátiť").click()
    mama.chod("poznamky")
    cakaj(lambda: mama.poznamky() == [], "vrátená poznámka je preč", 10)
    s.ok("z tej istej snímky sa dá uložiť aj fotka a Vrátiť ju odstráni")

    zdielaj(mama, {}, [(PNG, traja)])
    dlazdice(mama)
    kody = [x.strip().split("\n") for x in vyber(mama).get_by_role("radio").locator("xpath=..").all_inner_texts()]
    s.over([k[0] for k in kody] == ["Odkaz", "Odkaz", "Kód", "Fotka"] and kody[0][1].endswith("/jedalen") and kody[2][1] == "Doma-hostia", f"z troch kódov je prvý ten najvyššie a ostatné sa dajú vybrať: {kody}")
    mama.fot(str(s.priecinok / "okno-tri-kody.png"))
    vyber(mama).get_by_role("radio", name="Doma-hostia").check(force=True)
    daj(mama, "moja", "Pridané na Nástenku")
    mama.chod("nastenka")
    mama.s.get_by_role("radio", name="Moja").check(force=True)
    cakaj(lambda: any("Doma-hostia" in k for k in karticky(mama)), "kód Wi-Fi na mojej", 10)

    # ── fotka, odkaz a text ──
    zdielaj(mama, {"text": "Plagát na besiedku"}, [(JPG, plagat)])
    s.over(dlazdice(mama) == ["spolocna", "moja", "poznamka", "recept"] and vyber(mama).get_by_role("radio").count() == 0, "fotka bez kódu sa na nič nepýta")
    mama.fot(str(s.priecinok / "okno-fotka.png"))
    daj(mama, "spolocna", "Pridané na spoločnú Nástenku")
    cakaj(lambda: any("Plagát na besiedku" in k for k in karticky(otec)) and otec.s.locator(".karticka.sfotkou").count() == 1, "zdieľaná fotka u otca", 40)
    s.ok("zdieľaná fotka je na spoločnej nástenke u celej rodiny aj s popisom")
    zdielaj(mama, {"title": "Bábovka, ktorá sa vždy podarí", "url": "https://recepty-skuska.example/babovka"})
    dlazdice(mama)
    mama.fot(str(s.priecinok / "okno-odkaz.png"))
    daj(mama, "recept", "Pridané do Receptov")
    mama.chod("recepty")
    mama.s.get_by_text("Bábovka, ktorá sa vždy podarí").first.wait_for()
    s.ok("odkaz na recept je medzi receptami s názvom aj adresou")
    zdielaj(mama, {"text": "mlieko\nchlieb\n6 vajec\nprášok do pečiva"})
    s.over(dlazdice(mama)[0] == "nakup" and "recept" not in dlazdice(mama), "zoznam po riadkoch má prvý Nákup")
    mama.fot(str(s.priecinok / "okno-zoznam.png"))
    vyber(mama).locator("[data-kam=nakup]").click()
    mama.chod("nakupy")
    cakaj(lambda: all(x in mama.text().lower() for x in ("mlieko", "chlieb", "vajcia", "ostávajú 4")), "veci v nákupe", 10)
    zdielaj(mama, {"text": "Vrátiť knihy do knižnice"})
    s.over(dlazdice(mama)[0] == "poznamka" and "zajtra" in vyber(mama).locator("[data-kam=pripomienka]").inner_text(), "pripomienka bez dňa vopred ukáže, že sa ozve zajtra")
    daj(mama, "pripomienka", "Pripomenie sa")
    mama.chod("pripomienky")
    mama.s.get_by_text("Vrátiť knihy do knižnice").first.wait_for()
    s.over(poziadavky == [], f"nič zdieľané neodišlo na server so stránkou: {poziadavky}")

    # ── iPhone a všade, kde zdieľanie nie je: Vložiť skopírované ──
    schranka(mama, "Rozvrh 7. B https://skola-skuska.example/rozvrh")
    mama.chod("prehlad")
    mama.s.get_by_role("button", name="Zapísať").first.click()
    mama.s.get_by_role("button", name="Vložiť skopírované").wait_for()
    mama.fot(str(s.priecinok / "okno-zapisat.png"))
    mama.s.get_by_role("button", name="Vložiť skopírované").click()
    dlazdice(mama)
    s.over("Rozvrh 7. B" in vyber(mama).inner_text() and mama.s.get_by_role("dialog").count() == 1, "to isté okno sa zmení na Kam to dáme?, druhé nevznikne")
    vyber(mama).get_by_role("button", name="Upraviť text").click()
    pole = mama.s.get_by_label("Čo si chceš zapísať?")
    cakaj(lambda: "Rozvrh 7. B" in pole.input_value(), "text v poli", 5)
    mama.uloz_zapis("Nástenka")
    obrazok_do_schranky(mama, jeden)
    mama.chod("nastenka")
    mama.s.get_by_role("radio", name="Moja").check(force=True)
    mama.tl("Pridať na nástenku").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Vložiť skopírované").wait_for()
    mama.fot(str(s.priecinok / "okno-nastenka.png"))
    mama.s.get_by_role("dialog").get_by_role("button", name="Vložiť skopírované").click()
    s.over(dlazdice(mama)[0] == "spolocna" and vyber(mama).get_by_role("radio").count() == 2, "skopírovaná snímka s kódom sa opýta, čo z nej")
    vyber(mama).get_by_role("button", name="Zavrieť", exact=True).click()
    bolo = len(karticky(mama))
    schranka(mama, "Stretnutie rodičov o 17:00")
    mama.tl("Pridať na nástenku").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Vložiť skopírované").click()
    cakaj(lambda: len(karticky(mama)) == bolo + 1 and "Stretnutie rodičov" in karticky(mama)[0], "vložený text ako kartička", 10)
    s.ok("na nástenke ide skopírované rovno na kartičku")
    mama.s.locator(".toast").get_by_role("button", name="Upraviť").click()
    mama.s.get_by_role("dialog").locator("textarea").fill("Stretnutie rodičov o 18:00")
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    cakaj(lambda: "18:00" in karticky(mama)[0], "upravená kartička", 10)
    s.ok("Upraviť v ozname otvorí práve pridanú kartičku")
    mama.s.evaluate("() => { navigator.clipboard.read = () => Promise.reject(new DOMException('', 'NotAllowedError')) }")
    mama.tl("Pridať na nástenku").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Vložiť skopírované").click()
    mama.s.get_by_text("Podrž prst v poli a vyber Prilepiť.").wait_for()
    s.over(mama.s.evaluate("document.activeElement.tagName") == "TEXTAREA", "keď prehliadač schránku nedá, povie sa, ako to urobiť ručne, a pole je pripravené")
    mama.zavri_okno()

    # ── počítač: Ctrl + V a pretiahnutie ──
    bolo = len(karticky(otec))
    schranka(otec, "https://skola-skuska.example/krojovanie")
    otec.s.locator("h1").first.click()
    otec.s.keyboard.press("Control+v")
    cakaj(lambda: len(karticky(otec)) == bolo + 1 and any("krojovanie" in k or "skola-skuska" in k for k in karticky(otec)[:1]), "Ctrl + V na nástenke", 10)
    s.ok("Ctrl + V na nástenke hneď pridá kartičku")
    s.over(otec.s.evaluate(PRENOS, ["drop", ".posun", [["plagat.jpg", JPG, b64(plagat)]], {}]), "pri ťahaní je vidno, že sa to sem dá pustiť")
    cakaj(lambda: otec.s.locator(".karticka.sfotkou").count() == 2, "pretiahnutá fotka", 20)
    otec.s.locator(".toast").get_by_role("button", name="Vrátiť").click()
    cakaj(lambda: otec.s.locator(".karticka.sfotkou").count() == 1, "vrátená fotka", 10)
    s.ok("fotka pretiahnutá na nástenku je hneď kartička a dá sa vrátiť")
    otec.s.evaluate(PRENOS, ["drop", ".posun", [["zmluva.pdf", "application/pdf", b64(b"%PDF")]], {}])
    otec.s.locator(".toast").filter(has_text="Sem sa dá dať odkaz, text alebo obrázok.").wait_for()
    otec.chod("prehlad")
    otec.s.evaluate(PRENOS, ["drop", "#obsah", [], {"text/uri-list": ODKAZ, "text/html": "<img src=x onerror=alert(1)>"}])
    s.over(dlazdice(otec)[0] == "spolocna" and "alert" not in vyber(otec).inner_html(), "inde sa pretiahnutý odkaz opýta, kam s ním, a HTML zo stránky sa nečíta")
    otec.fot(str(s.priecinok / "okno-pocitac.png"))
    s.over(otec.s.evaluate("document.activeElement.dataset.kam") == "spolocna", "prvá dlaždica má fokus, stačí Enter")
    otec.s.keyboard.press("Enter")
    otec.s.locator(".toast").filter(has_text="Pridané na spoločnú Nástenku").wait_for()
    obrazok_do_schranky(otec, traja)
    otec.s.keyboard.press("Control+v")
    dlazdice(otec)
    s.over(vyber(otec).get_by_role("radio").count() == 4, "obrázok s kódmi vložený klávesmi")
    otec.zavri_okno()
    # Do polí sa vkladá ako vždy.
    schranka(otec, "mlieko\nchlieb")
    otec.s.get_by_role("button", name="Zapísať").first.click()
    pole = otec.s.get_by_label("Čo si chceš zapísať?")
    pole.click()
    otec.s.keyboard.press("Control+v")
    s.over(pole.input_value() == "mlieko\nchlieb" and vyber(otec).count() == 0, "vkladanie do poľa sa nezmenilo")
    pole.fill("")
    obrazok_do_schranky(otec, jeden)
    pole.click()
    otec.s.keyboard.press("Control+v")
    s.over(len(dlazdice(otec)) > 0, "obrázok vložený v okne Zapísať ide do toho istého okna")
    otec.s.keyboard.press("Enter")
    otec.s.locator(".toast").filter(has_text="Pridané na spoločnú Nástenku").wait_for()
    cakaj(lambda: otec.s.get_by_role("dialog").count() == 0, "po uložení sa zavrie aj okno zápisu", 5)

    # ── noc, prázdna nástenka, úzky telefón a dvojnásobné písmo ──
    mama.s.emulate_media(color_scheme="dark")
    for meno, texty, subory in (("odkaz", {"title": "Bábovka, ktorá sa vždy podarí", "url": "https://recepty-skuska.example/babovka"}, []), ("fotka", {"text": "Plagát na besiedku"}, [(JPG, plagat)]), ("qr", {}, [(PNG, jeden)])):
        zdielaj(mama, texty, subory)
        dlazdice(mama)
        mama.s.wait_for_timeout(500)
        mama.fot(str(s.priecinok / f"okno-{meno}-noc.png"))
        vyber(mama).get_by_role("button", name="Zavrieť", exact=True).click()
    mama.s.emulate_media(color_scheme="light")
    mama.chod("nastenka")
    mama.menu("Nová nástenka")
    mama.s.get_by_role("dialog").locator("input").fill("7. B")
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    mama.s.get_by_role("heading", name="Ako sem niečo pridať").wait_for()
    s.over("ťukni na Zdieľať a vyber Poznámkovník" in mama.text(), "prázdna nástenka povie, ako sem niečo pridať z tohto zariadenia")
    mama.fot(str(s.priecinok / "ako-pridat.png"))
    zdielaj(mama, {"url": ODKAZ})
    dlazdice(mama)
    vyber(mama).get_by_role("button", name="Zavrieť", exact=True).click()
    mama.s.set_viewport_size({"width": 320, "height": 640})
    zdielaj(mama, {"title": "Bábovka, ktorá sa vždy podarí", "url": "https://recepty-skuska.example/babovka"})
    mama.s.evaluate("document.documentElement.style.fontSize = '200%'")
    dlazdice(mama)
    miery = vyber(mama).evaluate("(d) => ({ cez: [...d.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().right > innerWidth + 1 && !x.closest('.len-citacka')).length, male: [...d.querySelectorAll('button, label')].filter((x) => x.getBoundingClientRect().height < 43.5).map((x) => x.innerText) })")
    s.over(miery == {"cez": 0, "male": []}, f"320 bodov a dvojnásobné písmo: nič nepretŕča a všetko má aspoň 44 bodov: {miery}")
    mama.fot(str(s.priecinok / "okno-320.png"))
    mama.zavri_okno()
    slova = [b for x in ("Bábovka, ktorá", "skola-skuska", "tajne-heslo", "Plagát na", "Stretnutie rodičov", "Vrátiť knihy") for b in podoby(x.encode())]
    poslane = [d for x in (mama, otec) for (smer, _, d) in x.ramce if smer == "von"]
    s.over(len(poslane) > 5 and not any(b in d for b in slova for d in poslane), "nič z pridaného neodišlo čitateľné")
    s.bez_chyb()


def skuska_c(s: Skuska) -> None:
    mama, otec, dcera = rodina(s)
    for z in (mama, otec, dcera):
        z.chod("rodina")
        cakaj(lambda z=z: all(m in z.text() for m in ("Mama", "Otec", "Dcéra", "Doma")), "členovia na každom zariadení")
    s.ok("mama založila rodinu, otec a dcéra sa pridali kódom; všetci vidia všetkých troch")

    mama.rychly_zapis("Prázdniny\nkedy ideme na hory")
    mama.chod("poznamky")
    mama.otvor_poznamku("Prázdniny")
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    for z in (otec, dcera):
        z.ma_poznamku("Prázdniny")
        z.otvor_poznamku("Prázdniny")
        cakaj(lambda z=z: z.telo() == "kedy ideme na hory", "text spoločnej poznámky")
        z.zavri_poznamku()
    s.ok("spoločnú poznámku má otec aj dcéra")
    mama.zavri_poznamku()

    mama.rychly_zapis("Darček pre dcéru\nmodrý bicykel TAJNE")
    mama.otvor_poznamku("Darček pre dcéru")
    mama.menu("Ukázať len dospelým")
    mama.vidi("Vidia dospelí")
    otec.ma_poznamku("Darček pre dcéru")
    otec.otvor_poznamku("Darček pre dcéru")
    cakaj(lambda: "TAJNE" in otec.telo(), "poznámka pre dospelých u otca")
    otec.editor().click()
    otec.s.keyboard.press("Control+End")
    otec.s.keyboard.type(" a prilba")
    otec.zavri_poznamku()
    cakaj(lambda: "a prilba" in mama.telo(), "otcova zmena u mamy", 40)
    s.ok("poznámku len pre dospelých vidí a upravuje otec")
    mama.zavri_poznamku()

    # Dcéra: ani na obrazovke, ani v úložisku, ani v ničom, čo jej kedy prišlo zo siete.
    mama.rychly_zapis("Znamenie")
    mama.otvor_poznamku("Znamenie")
    mama.menu("Ukázať rodine")
    dcera.ma_poznamku("Znamenie")
    dcera.nema_poznamku("Darček")
    r = mama.priestory()["rodina"]
    riadky = server("sql", r, "SELECT hex(dok) d, hex(data) x FROM zmeny_1")
    s.over(len(riadky) >= 2, "na serveri je poznámka dospelých v ich vlastnom rade")
    # Rodina a dve spoločné poznámky sú tri dokumenty. Zmien môže byť rôzne veľa, rýchle úpravy za sebou odídu spolu.
    koniec = time.monotonic() + 10
    while True:
        spolocne = {x["d"] for x in server("sql", r, "SELECT hex(dok) d FROM zmeny_0")}
        dcera.s.wait_for_timeout(50)
        prislo = b"\n".join(x[2] for x in dcera.ramce)
        chyba = sum(bytes.fromhex(d) not in prislo for d in spolocne)
        if (len(spolocne) >= 3 and not chyba) or time.monotonic() > koniec:
            break
        dcera.s.wait_for_timeout(500)
    s.over(len(spolocne) >= 3 and not chyba, f"kontrola merania: zo spoločného radu dcére prišlo všetko (dokumentov {len(spolocne)}, chýba {chyba})")
    s.over(not any(bytes.fromhex(x["d"]) in prislo or bytes.fromhex(x["x"])[40:] in prislo for x in riadky), "dcéra z radu dospelých nedostala zo siete nič, ani Id dokumentu")
    miestne = json.dumps([dcera.databaza(o) for o in ("dokumenty", "snimky", "zmeny", "odlozene", "clenstvo", "priestory")])
    s.over(not any(x["d"].lower() in miestne for x in riadky) and "TAJNE" not in miestne, "ani v úložisku dcérinho zariadenia po nej nie je stopa")
    dcera.otvor_poznamku("Znamenie")
    dcera.tl("Ďalšie možnosti").last.click()
    s.over(dcera.s.get_by_role("menuitem", name="Ukázať len dospelým").count() == 0, "dieťaťu sa voľba „Ukázať len dospelým“ neponúka")
    dcera.s.keyboard.press("Escape")

    # Zo spoločnej poznámky sa stane poznámka dospelých: dcére zmizne.
    mama.zavri_poznamku()
    mama.otvor_poznamku("Prázdniny")
    mama.menu("Ukázať len dospelým")
    mama.vidi("Vidia dospelí")
    dcera.zavri_poznamku()
    cakaj(lambda: not any("Prázdniny" in p for p in dcera.poznamky()), "poznámka zmizla dcére", 40)
    s.ok("keď mama spoločnú poznámku nechá len dospelým, dcére zmizne")
    s.bez_chyb()


def skuska_c2(s: Skuska) -> None:
    """Do rodiny vstupuje človek, ktorý už vlastné poznámky má, a potom z nej odíde."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    mama.chod("nakupy")
    mama.pridaj_vec("chlieb")
    otec = ucet(s, "otec")
    otec.rychly_zapis("Otcova stará poznámka\nspred rodiny")
    otec.chod("nakupy")
    otec.pridaj_vec("klince")
    otec.chod("rodina")
    otec.tl("Pridať sa k rodine").click()
    otec.s.get_by_label("Ako ťa má rodina vidieť?").fill("Otec")
    otec.tl("Pokračovať").click()
    mama.ukaz_kod("clen")
    otec.nastav_kameru(mama)
    otec.tl("Nasnímať kód").click()
    otec.kontrolny_kod()
    s.over(otec.s.get_by_role("heading", name="Pripájaš sa k rodine Doma").count() == 1, "otec vidí, ku ktorej rodine sa pripája")
    vymen_cisla(mama, otec)
    cakaj(lambda: "Mama" in otec.text() and "Doma" in otec.text(), "rodina u otca")
    otec.ma_poznamku("Otcova stará poznámka")
    otec.chod("nakupy")
    cakaj(lambda: otec.veci() == {"Chlieb": False}, "spoločný nákup je u otca prvý")
    otec.tl(re.compile("Môj nákup"), presne=False).click()
    cakaj(lambda: otec.veci() == {"Klince": False}, "vlastný nákup ostal")
    s.ok("spoločný nákup aj vlastný nákup sú vedľa seba, nič sa nepomiešalo")
    time.sleep(3)
    s.over(not any("Otcova" in p for p in mama.poznamky()), "otcove súkromné poznámky mama nevidí")
    mama.chod("nakupy")
    s.over("Klince" not in mama.text(), "ani jeho vlastný nákup")

    # Mama je bez internetu, keď otec odíde s kópiou.
    otec.chod("rodina")
    otec.tl("Odísť z rodiny").click()
    otec.tl("Odísť s kópiou").click()
    otec.tl("Založiť rodinu").wait_for(timeout=30_000)
    otec.chod("nakupy")
    s.over("Chlieb" in otec.text() and "Klince" in otec.text() or otec.s.locator(".zoznamy button").count() >= 2, "po odchode má otec kópiu spoločných vecí aj svoje")
    mama.s.get_by_text("V rodine už nie je: Otec").wait_for(timeout=30_000)
    s.ok("mama dostane oznam, že otec odišiel")
    # Mama je posledná; rodinu môže zrušiť.
    mama.chod("rodina")
    mama.tl("Zrušiť rodinu").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Zrušiť rodinu").click()
    mama.tl("Založiť rodinu").wait_for(timeout=30_000)
    s.ok("posledný člen môže rodinu zrušiť")
    s.bez_chyb()


def skuska_c3(s: Skuska) -> None:
    """Spoločné zariadenie rodiny: tablet v kuchyni."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    mama.rychly_zapis("Len moje\ntajné")
    for nazov, komu in (("Rozvrh", "Ukázať rodine"), ("Darčeky", "Ukázať len dospelým")):
        mama.rychly_zapis(f"{nazov}\ntext")
        mama.otvor_poznamku(nazov)
        mama.menu(komu)
        mama.vidi("Vidí rodina" if komu == "Ukázať rodine" else "Vidia dospelí")
        mama.zavri_poznamku()

    tablet = s.nove("tablet").otvor()
    tablet.tl("Už Poznámkovník používam").click()
    tablet.tl(re.compile("^Spoločné zariadenie rodiny"), presne=False).click()
    tablet.s.get_by_label("Ako sa bude toto zariadenie volať?").fill("Kuchyňa")
    s.over(tablet.s.get_by_role("radio").count() == 0, "zariadenia sa nikto nepýta, či je dospelý")
    tablet.tl("Pokračovať").click()
    mama.chod("rodina")
    mama.tl(re.compile("^Pridať spoločné zariadenie"), presne=False).click()
    mama.s.get_by_text("Budú na ňom len poznámky a zoznamy pre celú rodinu").wait_for()
    tablet.nastav_kameru(mama)
    tablet.tl("Nasnímať kód").click()
    tablet.kontrolny_kod()
    mama.s.get_by_role("heading", name="Pripája sa Kuchyňa").wait_for()
    mama.s.get_by_text("nie to, čo je len pre dospelých").wait_for()
    s.over(mama.s.get_by_role("dialog").get_by_role("radio").count() == 0, "mama nevyberá rolu; čo zariadenie uvidí, jej povie veta")
    vymen_cisla(mama, tablet)
    tablet.ma_poznamku("Rozvrh")
    tablet.vsetko_odoslane()
    time.sleep(3)
    tablet.nema_poznamku("Len moje")
    tablet.nema_poznamku("Darčeky")
    s.over(set(tablet.priestory()) == {"rodina"} and not [r for r in tablet.databaza("dokumenty") if r["hodnota"]["okruh"] == 1], "na tablete je len spoločné: žiadny vlastný priestor a z vecí pre dospelých ani Id")
    s.over("sukromny" not in tablet.priestory() and "Odlož si záchranný kód" not in tablet.text(), "tablet nepripomína záchranný kód, žiadny nemá")

    tablet.rychly_zapis("Odkaz z kuchyne\nkúpte chlieb")
    mama.ma_poznamku("Odkaz z kuchyne")
    s.ok("čo sa napíše na tablete, vidí rodina")
    tablet.tl(re.compile("Nový zošit")).first.click()
    tablet.s.get_by_role("dialog").get_by_role("textbox").fill("Kuchárka")
    tablet.s.get_by_role("dialog").get_by_role("button", name="Pridať").or_(tablet.s.get_by_role("dialog").get_by_role("button", name="Uložiť")).first.click()
    cakaj(lambda: "Kuchárka" in tablet.text(), "nový zošit na tablete")
    s.ok("na tablete sa dá založiť spoločný zošit")
    tablet.chod("nakupy")
    tablet.pridaj_vec("mlieko 2 l")
    mama.chod("nakupy")
    cakaj(lambda: "Mlieko" in mama.veci(), "vec z tabletu u mamy")
    mama.odskrtni("Mlieko")
    cakaj(lambda: tablet.veci().get("Mlieko") is True, "odškrtnuté na tablete")
    s.ok("nákupný zoznam je na tablete spoločný")

    tablet.chod("rodina")
    t = tablet.text()
    s.over("Spoločné zariadenie" in t and not any(x in t for x in ("Moje zariadenia", "Záchranný kód", "Pridať člena", "Odísť z rodiny")), "Rodina na tablete ukazuje len to, čo tam patrí")
    tablet.chod("nastavenia")
    t = tablet.text()
    s.over(not any(x in t for x in ("Záchranný kód", "Zmazať účet", "Vrátiť poznámky")), "Nastavenia na tablete neponúkajú účet, ktorý nemá")
    tablet.zatvor()
    tablet.otvor()
    tablet.ma_poznamku("Rozvrh")
    s.ok("po zatvorení a otvorení tablet ostane spoločným zariadením")

    # Mama ho odoberie.
    mama.chod("rodina")
    mama.s.locator("button.riadok").filter(has_text="Kuchyňa").click()
    mama.tl("Odobrať z rodiny").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Odobrať z rodiny").click()
    tablet.s.get_by_text("Toto zariadenie už nie je v rodine").first.wait_for(timeout=30_000)
    cakaj(lambda: mama.s.locator("button.riadok").filter(has_text="Kuchyňa").count() == 0, "tablet zmizol zo zoznamu")
    mama.rychly_zapis("Po odobratí\nx")
    mama.otvor_poznamku("Po odobratí")
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.zavri_poznamku()
    time.sleep(3)
    tablet.nema_poznamku("Po odobratí")
    s.ok("odobratý tablet nové veci nedostane")
    tablet.chod("rodina")
    tablet.tl("Vymazať a začať odznova").click()
    tablet.tl("Začať písať").wait_for()
    zvysok = {o: len(tablet.databaza(o)) for o in ("dokumenty", "snimky", "zmeny", "odlozene", "priestory", "clenstvo", "prilohy")}
    s.over(not any(zvysok.values()) and not [r for r in tablet.databaza("kluce") if str(r["kluc"]).startswith("t:")], "po vymazaní v tablete neostala poznámka ani kľúč")

    # Druhá cesta: kód ukáže tablet a neskôr sa odpojí sám.
    tablet.tl("Už Poznámkovník používam").click()
    tablet.tl(re.compile("^Spoločné zariadenie rodiny"), presne=False).click()
    tablet.s.get_by_label("Ako sa bude toto zariadenie volať?").fill("Chodba")
    tablet.tl("Pokračovať").click()
    tablet.tl("Ukázať kód").click()
    mama.nastav_kameru(tablet)
    # Náhradný fotoaparát číta záber pri štarte prehliadača.
    mama.chod("rodina")
    mama.tl(re.compile("^Pridať spoločné zariadenie"), presne=False).click()
    mama.tl("Nasnímať kód").click()
    vymen_cisla(mama, tablet)
    tablet.ma_poznamku("Po odobratí")
    s.ok("pripojenie funguje aj opačne, keď kód ukáže tablet")
    tablet.chod("rodina")
    tablet.bez_siete()
    tablet.tl("Odpojiť toto zariadenie").click()
    tablet.s.get_by_role("dialog").get_by_role("button", name="Odpojiť toto zariadenie").click()
    tablet.s.get_by_text("Na odpojenie treba internet.").wait_for()
    tablet.so_sietou()

    def odpoj() -> bool:
        tablet.tl("Odpojiť toto zariadenie").first.click()
        tablet.s.get_by_role("dialog").get_by_role("button", name="Odpojiť toto zariadenie").click()
        tablet.tl("Začať písať").wait_for(timeout=4000)
        return True

    cakaj(odpoj, "odpojenie tabletu", 60, 2)
    mama.chod("rodina")
    cakaj(lambda: mama.s.locator("button.riadok").filter(has_text="Chodba").count() == 0, "tablet už nie je medzi členmi")
    s.ok("tablet sa vie odpojiť aj sám; bez internetu povie prečo nie")
    s.bez_chyb()


# ───────── d) Spoločný nákup ─────────


def rozdiel(z: Zariadenie, maju: dict[str, bool], cas: float) -> None:
    try:
        cakaj(lambda: z.veci() == maju, "rovnaký zoznam", cas)
    except AssertionError as e:
        raise AssertionError(f"{z.meno} má iný zoznam: navyše {z.veci().items() - maju.items()}, chýba {maju.items() - z.veci().items()}") from e


def skuska_d(s: Skuska) -> None:
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    # Otec má úzke okno prehliadača na počítači a kliká myšou.
    otec = s.nove("otec")
    otec.telefon, otec.uzke = False, True
    otec.otvor()
    pridaj_clena(mama, otec, "Otec")
    for z in (mama, otec):
        z.chod("nakupy")
        z.s.get_by_role("heading", name="Nákup", exact=True).wait_for()
    mama.pridaj_vec("mlieko 2 l", "chlieb", "maslo", "vajcia", "syr", "jablká")
    cakaj(lambda: len(otec.vsetky_veci()) == 6, "šesť vecí u otca")
    s.ok("mama napísala šesť vecí naraz a otec ich má")

    # Obaja naraz, s internetom.
    otec.tl("Ísť nakupovať").click()
    for a, b in (("Chlieb", "Syr"), ("Maslo", "Vajcia")):
        mama.odskrtni(a)
        otec.odskrtni(b)
    mama.pridaj_vec("ryža")
    otec.tl("Hotovo").click()
    otec.pridaj_vec("cukor")
    maju = {"Mlieko": False, "Chlieb": True, "Maslo": True, "Vajcia": True, "Syr": True, "Jablká": False, "Ryža": False, "Cukor": False}
    for z in (mama, otec):
        rozdiel(z, maju, 30)
        s.over(len(z.vsetky_veci()) == 8, f"{z.meno}: osem vecí, žiadna dvakrát")
    s.ok("odškrtávanie a pridávanie naraz: obaja majú rovnaký zoznam, nič nechýba ani nie je dvakrát")

    # Obaja bez internetu: každý niečo pridá, niečo odškrtne, jeden zmaže a tá istá vec u oboch.
    for z in (mama, otec):
        z.bez_siete()
    mama.odskrtni("Mlieko")
    mama.pridaj_vec("soľ", "banány")
    otec.odskrtni("Mlieko")
    otec.odskrtni("Jablká")
    otec.pridaj_vec("banány", "káva")
    otec.odskrtni("Chlieb")
    mama.s.get_by_label("Upraviť: Ryža").click()
    mama.s.get_by_label("Množstvo", exact=True).fill("3")
    mama.tl("Uložiť").click()
    otec.odskrtni("Ryža")
    time.sleep(1)
    s.over("Banány" in mama.veci() and "Káva" not in mama.veci() and "Soľ" not in otec.veci(), "bez internetu si každý píše ďalej a druhý o tom nevie")
    mama.zabi()
    mama.otvor("/#/nakupy")
    for z in (otec, mama):
        z.so_sietou()
    maju |= {"Mlieko": True, "Jablká": True, "Chlieb": False, "Soľ": False, "Banány": False, "Káva": False, "Ryža": True}
    for z in (mama, otec):
        rozdiel(z, maju, 60)
    s.ok("po spojení majú obaja všetky zmeny oboch, aj keď mamin telefón medzitým vypadol")
    s.over(mama.s.get_by_role("checkbox", name=re.compile("^Ryža, 3")).count() == 1, "zmena množstva a odškrtnutie tej istej veci platia obe")
    for z in (mama, otec):
        s.over([n for n, _ in z.vsetky_veci()].count("Banány") == 1, f"tú istú vec pridali obaja bez internetu a na zozname je raz ({z.meno})")
    otec.odskrtni("Banány")
    cakaj(lambda: mama.veci()["Banány"] is True and otec.veci()["Banány"] is True, "kúpené banány")
    time.sleep(1.5)
    s.over(all([n for n, k in z.vsetky_veci() if n == "Banány" and not k] == [] for z in (mama, otec)), "po kúpení banánov neostane na zozname druhý, nekúpený riadok")
    s.bez_chyb()


# ───────── e) Písanie ─────────


def skuska_e(s: Skuska) -> None:
    """Súbežné písanie do jednej poznámky a dlhá poznámka."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec", telefon=False).otvor()
    pridaj_clena(mama, otec, "Otec")
    mama.rychly_zapis("Chata\nprvý riadok\ndruhý riadok\ntretí riadok")
    mama.otvor_poznamku("Chata")
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    otec.ma_poznamku("Chata")
    otec.otvor_poznamku("Chata")
    cakaj(lambda: otec.telo().count("riadok") == 3, "tri riadky u otca")

    def na_koniec(z: Zariadenie, n: int) -> None:
        z.editor().locator("> *").nth(n).click()
        z.s.keyboard.press("End")

    na_koniec(mama, 0)
    na_koniec(otec, 2)
    for a, b in zip(" mama píše svoje slová", " otec píše tiež niečo"):
        mama.s.keyboard.type(a)
        otec.s.keyboard.type(b)
    maju = "prvý riadok mama píše svoje slov\ndruhý riadok\ntretí riadok otec píše tiež niečo"
    cakaj(lambda: mama.telo() == otec.telo() and "otec píše tiež niečo" in mama.telo() and "mama píše svoje slov" in otec.telo(), "rovnaký text u oboch", 60)
    s.over(mama.telo().startswith("prvý riadok mama píše svoje") and mama.telo().count("riadok") == 3, "písanie naraz do rôznych riadkov sa spojí bez straty")

    na_koniec(mama, 1)
    na_koniec(otec, 1)
    for a, b in zip(" AAAAAAAAAA", " BBBBBBBBBB"):
        mama.s.keyboard.type(a)
        otec.s.keyboard.type(b)
    cakaj(lambda: mama.telo() == otec.telo() and mama.telo().count("A") == 10 and mama.telo().count("B") == 10, "rovnaký text po písaní do jedného riadka", 60)
    s.ok("aj písanie naraz do toho istého riadka ostane celé u oboch")

    # Názov menia obaja: platí jeden, u oboch rovnaký.
    mama.s.get_by_label("Názov", exact=True).fill("Chata v lete")
    otec.s.get_by_label("Názov", exact=True).fill("Chata v zime")
    otec.s.get_by_label("Názov", exact=True).blur()
    mama.s.get_by_label("Názov", exact=True).blur()
    nazov = lambda z: z.s.get_by_label("Názov", exact=True).input_value()  # noqa: E731
    time.sleep(3)
    cakaj(lambda: nazov(mama) == nazov(otec) and nazov(mama).startswith("Chata v "), "rovnaký názov u oboch")
    s.ok(f"názov zmenený naraz je u oboch rovnaký („{nazov(mama)}“)")

    # Dlhá poznámka: 3 000 riadkov, asi 200 kB, vložená zo schránky.
    otec.zavri_poznamku()
    mama.zavri_poznamku()
    riadok = "Kronika obce, zápis o počasí, úrode a ľuďoch číslo"
    dlhy = "\n".join(f"{riadok} {i}" for i in range(3000))
    otec.rychly_zapis("Kronika")
    otec.otvor_poznamku("Kronika")
    otec.editor().click()
    t = time.monotonic()
    otec.s.evaluate("(t) => navigator.clipboard.writeText(t)", dlhy)
    otec.s.keyboard.press("Control+V")
    cakaj(lambda: otec.editor().locator("> *").count() >= 3000, "vložený text", 90)
    s.zmeraj(f"vloženie {len(dlhy.encode()) // 1000} kB textu (3 000 riadkov)", time.monotonic() - t)
    t = time.monotonic()
    otec.s.keyboard.type("KONIEC")
    cakaj(lambda: otec.telo().endswith("KONIEC"), "písanie na konci")
    s.zmeraj("napísanie 6 písmen na konci dlhej poznámky", time.monotonic() - t)
    t = time.monotonic()
    otec.menu("Ukázať rodine")
    otec.vidi("Vidí rodina", 60)
    mama.ma_poznamku("Kronika", 90)
    s.zmeraj("ukázanie dlhej poznámky rodine po jej objavenie u mamy", time.monotonic() - t)
    t = time.monotonic()
    mama.otvor_poznamku("Kronika")
    cakaj(lambda: mama.telo() == "Kronika" + dlhy + "KONIEC", "celý dlhý text u mamy", 90)
    s.zmeraj("otvorenie dlhej poznámky u mamy s celým textom", time.monotonic() - t)
    s.bez_chyb()


def dovez_poznamky(s: Skuska, a: Zariadenie, kolko: int = 1000) -> None:
    """Poznámky po sto slovách, dovezené zo súboru cez Nastavenia."""
    a.rychly_zapis("Vzor\ntext")
    zaloha = stiahni_zalohu(a)
    with zipfile.ZipFile(zaloha) as z:
        udaje = json.loads(z.read("poznamkovnik.json"))
    vzor = udaje["priestory"][0]["poznamky"][0]
    slova = "chata les potok huby výlet škola úloha lekár recept múka cukor bicykel dovolenka záhrada paradajky".split()
    udaje["priestory"][0]["poznamky"] = [
        {**vzor, "id": f"{i:08x}{'0' * 8}{i * 7919:016x}", "nazov": f"Poznámka {i} {slova[i % 15]}", "upravene": vzor["upravene"] - i * 3_600_000,
         "telo": [{**vzor["telo"][0], "text": [{"insert": " ".join(slova[(i * k + k) % 15] for k in range(25))}]} for _ in range(4)]}
        for i in range(1, kolko + 1)
    ]
    velka = s.priecinok / "poznamky.zip"
    with zipfile.ZipFile(velka, "w") as z:
        z.writestr("poznamkovnik.json", json.dumps(udaje))
    a.chod("nastavenia")
    t = time.monotonic()
    a.s.locator("input[type=file]").set_input_files(str(velka))
    a.s.get_by_text(f"Pridaných {kolko} vecí").wait_for(timeout=180_000)
    s.zmeraj(f"dovoz {kolko} poznámok zo súboru", time.monotonic() - t)


def skuska_e2(s: Skuska) -> None:
    """Tisíc poznámok."""
    # Nový účet má prvý týždeň na serveri menší denný podiel (0002 §8) a tisíc poznámok by posielal niekoľko nocí. Meria sa zabehnutý.
    ovladaj("novy", nastavenia={"CERSTVE_DNI": "0"})
    a = ucet(s, "pocitac", telefon=False)
    dovez_poznamky(s, a)
    a.chod("poznamky")
    s.over(len(a.poznamky()) == 1001, "všetkých 1 001 poznámok je v zozname")
    a.zatvor()
    t = time.monotonic()
    a.otvor()
    a.ma_poznamku("Poznámka 1 ", 60)
    s.zmeraj("otvorenie aplikácie s 1 001 poznámkami (aj s prehliadačom)", time.monotonic() - t)
    t = time.monotonic()
    a.s.get_by_label("Hľadať v poznámkach").fill("paradajky 14")
    cakaj(lambda: 0 < len(a.poznamky()) < 200, "výsledok hľadania")
    s.zmeraj("hľadanie v 1 001 poznámkach vrátane prvého prečítania textov", time.monotonic() - t)
    t = time.monotonic()
    a.s.get_by_label("Hľadať v poznámkach").fill("dovolenka 27")
    cakaj(lambda: any("dovolenka" in p for p in a.poznamky()), "druhé hľadanie")
    s.zmeraj("ďalšie hľadanie", time.monotonic() - t)
    a.s.get_by_label("Hľadať v poznámkach").fill("")
    t = time.monotonic()
    a.vsetko_odoslane(1200)
    s.zmeraj("odoslanie 1 000 poznámok na server (limit 120 za minútu)", time.monotonic() - t)
    b = s.nove("telefon").otvor()
    t = time.monotonic()
    pripoj_zariadenie(a, b)
    cakaj(lambda: len(b.poznamky()) == 1001, "všetky poznámky v telefóne", 180)
    s.zmeraj("nový telefón: párovanie a stiahnutie 1 001 poznámok", time.monotonic() - t)
    b.zatvor()
    t = time.monotonic()
    b.otvor()
    b.ma_poznamku("Poznámka 1 ", 60)
    s.zmeraj("otvorenie telefónu s 1 001 poznámkami (aj s prehliadačom)", time.monotonic() - t)
    s.bez_chyb()


def skuska_e3(s: Skuska) -> None:
    """Prvé hľadanie v tisíc poznámkach: názvy hneď, viditeľný priebeh, plynulé písanie, príprava vopred."""
    a = ucet(s, "telefon")
    dovez_poznamky(s, a)
    a.zatvor()

    def otvor() -> None:
        a.otvor()
        a.ma_poznamku("Poznámka 1 ", 60)

    sleduj = """() => {
      const m = (window.merania = { zaciatok: performance.now(), dlhe: [], prve: 0, priebeh: 0, koniec: 0 })
      new PerformanceObserver((l) => m.dlhe.push(...l.getEntries().map((x) => Math.round(x.duration)))).observe({ type: 'longtask' })
      const zoznam = document.querySelector('.poznamky .posun')
      new MutationObserver(() => {
        const teraz = performance.now() - m.zaciatok
        if (!m.prve && document.querySelector('.poznamky mark')) m.prve = teraz
        if (document.querySelector('.poznamky progress')) (m.priebeh ||= teraz), (m.koniec = 0)
        else if (m.priebeh && !m.koniec) m.koniec = teraz
      }).observe(zoznam, { childList: true, subtree: true })
    }"""

    # Človek hľadá hneď po otvorení, keď ešte nie je nič pripravené.
    otvor()
    pole = a.s.get_by_label("Hľadať v poznámkach")
    pole.click()
    a.s.evaluate(sleduj)
    slovo = "paradajky"
    t = time.monotonic()
    for znak in slovo:
        a.s.keyboard.type(znak)
        a.s.wait_for_timeout(60)
    napisane = a.s.evaluate("performance.now() - merania.zaciatok")
    s.zmeraj("napísanie 9 písmen počas prvého hľadania (aj s prestávkami 9 × 60 ms)", time.monotonic() - t)
    s.over(pole.input_value() == slovo, "v poli je všetko, čo sa napísalo")
    cakaj(lambda: a.s.evaluate("merania.koniec > 0"), "koniec prvého hľadania", 60)
    m = a.s.evaluate("merania")
    s.zmeraj("prvé výsledky po poslednom písmene", (m["prve"] - napisane) / 1000)
    s.zmeraj("celé prvé hľadanie od prvého písmena", m["koniec"] / 1000)
    s.zmeraj("najdlhšie zdržanie obrazovky", max(m["dlhe"], default=0) / 1000)
    s.over(0 < m["prve"] < m["koniec"], "výsledky z názvov sú skôr než koniec čítania a priebeh bolo vidno")
    s.over(len(a.poznamky()) == 200, "ukázalo sa prvých 200 poznámok so slovom v texte")
    pole.fill("traktor")
    a.s.get_by_text("Nič sa nenašlo pre „traktor“").wait_for()
    s.ok("„Nič sa nenašlo“ sa ukáže až po prehľadaní všetkého")
    a.zatvor()

    # Tentoraz nechá zariadenie chvíľu na pokoji.
    otvor()
    a.s.wait_for_timeout(20_000)
    a.s.evaluate(sleduj)
    t = time.monotonic()
    a.s.get_by_label("Hľadať v poznámkach").fill("dovolenka 27")
    cakaj(lambda: any("dovolenka" in p for p in a.poznamky()), "výsledok", krok=0.02)
    s.zmeraj("prvé hľadanie po 20 s pokoja", time.monotonic() - t)
    s.over(a.s.evaluate("merania.priebeh") == 0, "texty boli pripravené vopred, nič sa nečítalo")
    s.bez_chyb()


# ───────── f) Výpadky ─────────


def skuska_f(s: Skuska) -> None:
    a = ucet(s, "telefon")
    a.vsetko_odoslane()
    b = s.nove("pocitac", telefon=False).otvor()
    pripoj_zariadenie(a, b)

    # Spojenie sa pretrhne po rôznom počte odoslaných bajtov, aj uprostred rámca.
    for i, bajtov in enumerate((1, 300, 1500, 4000, 9000)):
        a.siet("ide", este=bajtov)
        a.rychly_zapis(f"Výpadok {i}\n" + "dlhší text " * 400)
        time.sleep(3)
        a.siet("ide")
    a.s.evaluate("window.dispatchEvent(new Event('online'))")
    for i in range(5):
        b.ma_poznamku(f"Výpadok {i}", 90)
    b.zavri_poznamku() if b.editor().count() else None
    mena = [p for p in b.poznamky() if p.startswith("Výpadok")]
    s.over(sorted(mena) == [f"Výpadok {i}" for i in range(5)], "päť výpadkov uprostred odosielania: každá poznámka dorazila práve raz")
    b.otvor_poznamku("Výpadok 3")
    cakaj(lambda: b.telo() == ("dlhší text " * 400).strip() or b.telo() == "dlhší text " * 400, "celý text po výpadku")
    s.ok("text po výpadku je celý")
    b.zavri_poznamku()

    # Hluché spojenie: sieť sa tvári, že ide, ale nič neprejde (vlak, výťah).
    a.siet("hlucha")
    a.rychly_zapis("Z výťahu")
    cakaj(lambda: a.s.get_by_label(re.compile("Všetko odoslané")).count() == 0, "stav čaká")
    time.sleep(12)
    s.over(a.s.get_by_label(re.compile("Všetko odoslané")).count() == 0, "kým server nepotvrdil, aplikácia netvrdí, že je odoslané")
    a.siet("ide")
    b.ma_poznamku("Z výťahu", 90)
    s.ok("po obnovení siete sa poznámka odoslala sama")

    # Zabitie prehliadača počas písania.
    a.rychly_zapis("Rozpísané")
    najviac = 0
    for i in range(6):
        a.ma_poznamku("Rozpísané")
        a.otvor_poznamku("Rozpísané")
        a.editor().click()
        a.s.keyboard.press("Control+End")
        pred = a.telo()
        text = f" kolo{i} " + "abcdefghij" * 3
        a.s.keyboard.type(text, delay=15)
        a.zabi()
        a.otvor()
        a.ma_poznamku("Rozpísané")
        a.otvor_poznamku("Rozpísané")
        cakaj(lambda: pred.strip() in a.telo(), "predošlý text")
        po = a.telo()
        s.over((pred + text).lstrip().startswith(po.lstrip()) and len(po) >= len(pred), f"zabitie č. {i + 1}: text je začiatkom napísaného, nič sa nepokazilo") if i in (0, 5) else None
        assert (pred + text).lstrip().startswith(po.lstrip()), (pred, text, po)
        najviac = max(najviac, len((pred + text).strip()) - len(po.strip()))
        a.zavri_poznamku()
    # Písmeno je každých 15 ms. Na pomalom stroji býva preč aj osem; keby sa ukladalo až po chvíli pokoja, chýbali by všetky.
    s.over(najviac <= 10, f"zabitie uprostred písania stojí najviac pár posledných písmen (tu {najviac})")

    # Uspanie servera: pamäť objektu preč, spojenia ostanú.
    id = a.priestory()["sukromny"]
    a.vsetko_odoslane()
    server("uspi", id)
    b.rychly_zapis("Po uspaní")
    a.ma_poznamku("Po uspaní")
    s.ok("po uspaní servera idú zmeny ďalej bez nového spojenia")
    server("prerus", id)
    a.rychly_zapis("Po páde servera")
    b.ma_poznamku("Po páde servera", 60)
    s.ok("po páde servera sa zariadenia pripoja samy")
    server("zabudni", id)
    b.rychly_zapis("Po strate servera")
    a.ma_poznamku("Po strate servera", 90)
    a.vsetko_odoslane(90)
    b.vsetko_odoslane(90)
    c = s.nove("tablet").otvor()
    a_pocet = len(a.poznamky())
    b.zatvor()
    pripoj_zariadenie(a, c)
    cakaj(lambda: sorted(c.poznamky()) == sorted(a.poznamky()) and len(c.poznamky()) == a_pocet, "všetko aj na novom zariadení", 60)
    s.ok("server stratil všetky dáta, zariadenia ich vrátili a nové zariadenie dostalo všetko")
    s.bez_chyb()


def skuska_f2(s: Skuska) -> None:
    """Vyčerpaný denný limit a pokračovanie po polnoci."""
    a = ucet(s, "telefon", hodiny=True)
    a.vsetko_odoslane()
    server("dennyLimit", True)
    for i in range(3):
        a.rychly_zapis(f"Cez limit {i}")
    stav = a.s.get_by_role("button", name=re.compile("Odíde v noci")).first
    stav.wait_for(timeout=60_000)
    stav.click()
    veta = a.s.locator(".vysvetlenie .hlavna").inner_text().replace("\u00a0", " ")
    s.over(re.search(r"Zmeny sú v zariadení a odošlú sa v noci po \d{1,2}[:.]\d{2}", veta), f"aplikácia povie, čo sa deje: „{veta}“")
    a.zavri_okno()
    a.zatvor()
    a.otvor()
    a.ma_poznamku("Cez limit 2")
    pred = len(a.spojenia)
    time.sleep(8)
    s.over(len(a.spojenia) - pred <= 1, "po reštarte aplikácia server do polnoci neobťažuje")
    server("dennyLimit", False)
    do_polnoci = DEN - int(time.time() * 1000) % DEN
    posun = do_polnoci + 35 * MINUTA
    server("posunHodiny", posun)
    a.ctx.clock.fast_forward(posun)
    a.vsetko_odoslane(90)
    s.ok("po polnoci sa zmeny odoslali samy")
    r = server("sql", a.priestory()["sukromny"], "SELECT count(DISTINCT dok) n FROM zmeny_0")
    b = s.nove("pocitac", telefon=False)
    a.zatvor()
    a.hodiny = False
    server("posunHodiny", 0)
    a.otvor()
    b.otvor()
    pripoj_zariadenie(a, b)
    cakaj(lambda: sorted(b.poznamky()) == [f"Cez limit {i}" for i in range(3)], "všetky tri poznámky na druhom zariadení")
    s.over(r[0]["n"] >= 4, "nič sa nestratilo ani nezdvojilo")
    s.bez_chyb()


def skuska_f3(s: Skuska) -> None:
    """Text poznámky sa v zariadení stratil a ostal len názov: povie to, prázdna sa neuloží a zo servera sa text vráti sám."""
    a = ucet(s, "telefon")
    a.rychly_zapis("Na serveri\nprvý riadok\ndruhý riadok")
    a.vsetko_odoslane()
    a.bez_siete()
    a.rychly_zapis("Len tu\nnikdy neodoslaná")
    a.s.wait_for_timeout(500)
    # Riadky dokumentov ostanú, ich obsah zmizne.
    a.s.evaluate("""async () => {
      const db = await new Promise((s, z) => { const r = indexedDB.open('poznamkovnik'); r.onsuccess = () => s(r.result); r.onerror = () => z(r.error) })
      const t = db.transaction(['dokumenty', 'snimky', 'zmeny'], 'readwrite')
      const vsetky = (o) => new Promise((s) => { const r = t.objectStore(o).getAll(); r.onsuccess = () => s(r.result) })
      const kluce = (o) => new Promise((s) => { const r = t.objectStore(o).getAllKeys(); r.onsuccess = () => s(r.result) })
      const poznamky = new Set((await vsetky('dokumenty')).filter((d) => d.druh === 'poznamka').map((d) => d.dok))
      for (const o of ['snimky', 'zmeny']) {
        const [k, h] = [await kluce(o), await vsetky(o)]
        h.forEach((x, i) => poznamky.has(x.dok) && t.objectStore(o).delete(k[i]))
      }
      await new Promise((s) => (t.oncomplete = s))
      db.close()
    }""")
    a.zatvor()
    a.otvor()
    a.bez_siete()
    a.ma_poznamku("Len tu")
    s.over(sorted(a.poznamky()) == ["Len tu", "Na serveri"], "názvy sú v zozname ďalej")
    otvor = lambda nazov: a.s.locator(".poznamky section.zoznam .harok li .nazov").filter(has_text=nazov).first.click()  # noqa: E731
    otvor("Na serveri")
    a.s.get_by_text("Text tejto poznámky sa v zariadení nenašiel. Keď bude internet, stiahne sa znova sám.").wait_for()
    a.fot(str(s.priecinok / "f3-chyba.png"))
    s.over(a.editor().count() == 0 and a.s.get_by_label("Názov", exact=True).get_attribute("readonly") is not None, "namiesto prázdneho okna je veta, čo sa stalo, a písať sa doň nedá")
    a.zavri_poznamku()
    otvor("Na serveri")
    a.so_sietou()
    a.editor().wait_for(timeout=60_000)
    cakaj(lambda: a.telo() == "prvý riadok\ndruhý riadok", "text zo servera", 20)
    s.ok("po pripojení sa text vrátil sám, rovno do otvorenej poznámky")
    a.editor().click()
    a.s.keyboard.press("Control+End")
    a.s.keyboard.type(" a tretí")
    a.zavri_poznamku()
    otvor("Len tu")
    a.s.get_by_text("Text tejto poznámky sa nenašiel v zariadení ani na serveri.").wait_for(timeout=60_000)
    a.fot(str(s.priecinok / "f3-nikde.png"))
    s.ok("čo na serveri nikdy nebolo, o tom to povie")
    a.menu("Zmazať")
    cakaj(lambda: a.poznamky() == ["Na serveri"], "poznámka bez textu preč zo zoznamu", 20)
    s.ok("poznámka, ktorej text nie je nikde, sa dá dať do koša")
    b = s.nove("pocitac", telefon=False).otvor()
    pripoj_zariadenie(a, b)
    b.ma_poznamku("Na serveri")
    b.otvor_poznamku("Na serveri")
    cakaj(lambda: b.telo() == "prvý riadok\ndruhý riadok a tretí", "celý text na druhom zariadení", 60)
    s.over(b.poznamky() == ["Na serveri"], "na druhom zariadení je celá poznámka a žiadna prázdna")
    s.bez_chyb()


# ───────── g) Záchranný kód a stratené zariadenie ─────────


def skuska_g(s: Skuska) -> None:
    mama = ucet(s, "telefon")
    mama.rychly_zapis("Číslo na inštalatéra\npýtať sa na pána Nováka")
    zaloz_rodinu(mama, "Mama", "Doma")
    mama.rychly_zapis("Spoločné\nvšetci")
    mama.otvor_poznamku("Spoločné")
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.zavri_poznamku()
    tablet = s.nove("tablet").otvor()
    pripoj_zariadenie(mama, tablet)
    tablet.ma_poznamku("Spoločné")
    mama.chod("rodina")
    mama.tl("Ukázať kód").click()
    skupiny = mama.s.locator("dialog .kod .cisla")
    cakaj(lambda: skupiny.count() == 8, "záchranný kód")
    kod = "-".join(skupiny.all_inner_texts())
    s.over(re.fullmatch(r"([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}", kod) is not None, "kód má osem skupín po štyroch znakoch")
    mama.tl("Mám ho odložený").click()
    mama.s.get_by_text("Kód máš odložený.").wait_for()
    mama.vsetko_odoslane() if mama.s.get_by_label(re.compile("Všetko odoslané")).count() else time.sleep(3)

    nove = s.nove("novy", telefon=False).otvor()
    nove.tl("Už Poznámkovník používam").click()
    nove.tl(re.compile("^Mám záchranný kód"), presne=False).click()
    pole = nove.s.get_by_label("Záchranný kód")
    zly = kod[:-1] + ("7" if kod[-1] != "7" else "8")
    pole.fill(zly)
    nove.tl("Obnoviť poznámky").click()
    nove.s.get_by_text("Kód nesedí.").wait_for()
    s.over(nove.priestory() == {}, "zlý kód: zrozumiteľná veta a nič sa nezaloží")
    pole.fill(kod.lower().replace("-", " "))
    t = time.monotonic()
    nove.tl("Obnoviť poznámky").click()
    nove.ma_poznamku("Číslo na inštalatéra", 60)
    nove.ma_poznamku("Spoločné", 60)
    s.zmeraj("obnova záchranným kódom po poslednú poznámku", time.monotonic() - t)
    nove.otvor_poznamku("Číslo na inštalatéra")
    cakaj(lambda: nove.telo() == "pýtať sa na pána Nováka", "obnovený text")
    s.ok("kód malými písmenami a s medzerami vráti súkromné aj rodinné poznámky")
    nove.chod("rodina")
    cakaj(lambda: "Mama" in nove.text() and "Doma" in nove.text(), "rodina po obnove")
    mama.s.get_by_text(re.compile(r"K\súčtu sa pripojilo zariadenie Linux")).wait_for(timeout=30_000)
    s.ok("ostatné zariadenia dostali oznam o novom zariadení")

    # Tablet sa stratil. Mama ho odpojí.
    mama.chod("rodina")
    mama.s.locator("[aria-labelledby=moje-zariadenia] button.riadok").filter(has=mama.s.locator(".nazov")).filter(has_not_text="toto zariadenie").filter(has_text="Android").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Odpojiť zariadenie").click()
    tablet.s.get_by_role("heading", name="Toto zariadenie bolo odpojené od účtu").wait_for(timeout=30_000)
    zvysok = {o: len(tablet.databaza(o)) for o in ("dokumenty", "snimky", "zmeny", "odlozene", "priestory", "clenstvo", "prilohy")}
    s.over(not any(zvysok.values()), "stratený tablet je odpojený a jeho poznámky aj kľúče sú zmazané")
    s.over(not [r for r in tablet.databaza("kluce") if str(r["kluc"]).startswith("t:")], "v tablete neostalo žiadne tajomstvo")
    cakaj(lambda: "odpojené" in mama.text(), "odpojené zariadenie v zozname")
    tablet.tl("Pokračovať").click()
    tablet.tl("Začať písať").wait_for()
    s.ok("na odpojenom zariadení sa dá začať odznova")
    mama.rychly_zapis("Po odpojení")
    nove.ma_poznamku("Po odpojení")
    s.ok("ostatné zariadenia pokračujú")
    s.bez_chyb()


def skuska_g2(s: Skuska) -> None:
    """Nový záchranný kód: starý prestane platiť, nový platí."""
    mama = ucet(s, "telefon")
    mama.rychly_zapis("Číslo na inštalatéra\npýtať sa na pána Nováka")
    tablet = s.nove("tablet").otvor()
    pripoj_zariadenie(mama, tablet)
    tablet.ma_poznamku("Číslo na inštalatéra")
    mama.chod("rodina")
    mama.tl("Ukázať kód").click()
    stary = precitaj_kod(mama)
    mama.tl("Mám ho odložený").click()
    mama.s.get_by_text("Kód máš odložený.").wait_for()

    # Bez internetu sa nesmie zmeniť nič.
    mama.tl("Ukázať kód").click()
    mama.tl("Vydať nový kód").click()
    mama.s.get_by_text("Starý prestane platiť, aj ten vytlačený alebo uložený v súbore.").wait_for()
    mama.bez_siete()
    mama.tl("Vydať nový kód").click()
    mama.s.get_by_text("Na nový kód treba internet. Nič sa nezmenilo, doterajší kód platí ďalej.").wait_for()
    mama.tl("Zrušiť").click()
    s.over(precitaj_kod(mama) == stary, "bez internetu to zrozumiteľne povie a kód ostane doterajší")
    mama.so_sietou()
    mama.tl("Vydať nový kód").click()
    mama.tl("Vydať nový kód").click()
    mama.s.get_by_text("Toto je tvoj nový kód.").wait_for()
    novy = precitaj_kod(mama)
    s.over(novy != stary, "nový kód sa ukáže hneď a je iný")
    with mama.s.expect_download() as d:
        mama.tl("Uložiť do súboru").click()
    s.over(novy in Path(d.value.path()).read_text() and stary not in Path(d.value.path()).read_text(), "do súboru sa uloží nový kód")
    list_na_tlac = mama.s.locator(".na-tlac").text_content()
    s.over(novy in list_na_tlac and stary not in list_na_tlac, "vytlačí sa nový kód")
    mama.zavri_okno()
    mama.s.get_by_text("Kód ešte nemáš odložený.").wait_for()
    s.ok("aplikácia znova pripomína, že kód treba odložiť")

    zlodej = s.nove("zlodej", telefon=False).otvor()
    obnov(zlodej, stary)
    zlodej.s.get_by_text("starý už neplatí").wait_for()
    s.over(zlodej.priestory() == {} and not [r for r in zlodej.databaza("kluce") if str(r["kluc"]).startswith("t:")], "starý kód účet neotvorí a v zariadení po ňom nič neostane")
    zlodej.zatvor()

    tablet.chod("rodina")
    tablet.tl("Ukázať kód").click()
    cakaj(lambda: precitaj_kod(tablet) == novy, "nový kód na druhom zariadení")
    s.ok("druhé zariadenie účtu ukazuje nový kód")
    tablet.zatvor()

    nove = s.nove("nove").otvor()
    obnov(nove, novy)
    nove.ma_poznamku("Číslo na inštalatéra", 60)
    s.ok("nový kód účet otvorí aj s poznámkou")

    # Výmena sa preruší presne medzi uložením nového kódu a zrušením starého.
    mama.tl("Ukázať kód").click()
    mama.tl("Vydať nový kód").click()
    zahodene = []

    def prerus(cesta, poziadavka) -> None:
        # Zrušenie je zápis bez zálohy, teda kratší než zápis nového kódu.
        if poziadavka.method == "PUT" and len(poziadavka.post_data_buffer or b"") < 150:
            zahodene.append(poziadavka.url)
            cesta.abort()
        else:
            cesta.continue_()

    mama.ctx.route(re.compile(re.escape(SYNC + "/")), prerus)
    mama.tl("Vydať nový kód").click()
    mama.s.get_by_text("Toto je tvoj nový kód.").wait_for()
    treti = precitaj_kod(mama)
    s.over(len(zahodene) > 0, "zrušenie predošlého kódu sa podarilo prerušiť")
    mama.ctx.unroute(re.compile(re.escape(SYNC + "/")))
    mama.zavri_okno()
    mama.s.reload()
    mama.s.get_by_role("heading", name="Záchranný kód").wait_for()
    zlodej = s.nove("zlodej2").otvor()

    def stary_neplati() -> bool:
        obnov(zlodej, novy)
        zlodej.s.get_by_text("starý už neplatí").wait_for(timeout=5000)
        return True

    cakaj(stary_neplati, "predošlý kód zrušený po novom spojení", 30, 1)
    s.ok("prerušené zrušenie starého kódu sa po najbližšom spojení dokončí samo")
    obnov(zlodej, treti)
    zlodej.ma_poznamku("Číslo na inštalatéra", 60)
    s.ok("najnovší kód platí")
    s.bez_chyb()


# ───────── h) Odobratie člena ─────────


def skuska_h(s: Skuska) -> None:
    mama, otec, dcera = rodina(s)
    mama.chod("nakupy")
    mama.pridaj_vec("chlieb")
    otec.chod("nakupy")
    cakaj(lambda: "Chlieb" in otec.veci(), "chlieb u otca")
    otec.rychly_zapis("Otcova vlastná\nlen moja")
    r = mama.priestory()["rodina"]
    mama.chod("rodina")
    mama.s.locator("button.riadok").filter(has_text="Otec").click()
    mama.tl("Odobrať z rodiny").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Odobrať z rodiny").click()
    otec.s.get_by_text("Už nie si v rodine. Tvoje vlastné poznámky ostali.").wait_for(timeout=30_000)
    s.ok("otec dostal zrozumiteľný oznam")
    cakaj(lambda: "Otec" not in mama.s.locator("section").first.inner_text(), "otec zmizol zo zoznamu")
    dcera.chod("rodina")
    cakaj(lambda: "Otec" not in dcera.s.locator("section").first.inner_text(), "aj u dcéry")
    s.ok("mama aj dcéra ho už v rodine nemajú")
    ramcov = len(otec.ramce)
    mama.chod("nakupy")
    mama.pridaj_vec("tajné prekvapenie")
    dcera.chod("nakupy")
    cakaj(lambda: "Tajné prekvapenie" in dcera.veci(), "nová vec u dcéry", 60)
    s.ok("ostatným ide spoločný nákup ďalej")
    time.sleep(4)
    epochy = server("sql", r, "SELECT DISTINCT okruh, epocha FROM kluce ORDER BY okruh, epocha")
    s.over([(x["okruh"], x["epocha"]) for x in epochy] == [(0, 0), (0, 1), (1, 0), (1, 1)] or max(x["epocha"] for x in epochy) >= 1, "kľúče oboch okruhov sa vymenili")
    prisli = [x for x in otec.ramce[ramcov:] if f"/s/{r}" in x[1] and x[0] == "dnu"]
    posledne = server("sql", r, "SELECT hex(data) x FROM zmeny_0 ORDER BY por DESC LIMIT 1")[0]["x"]
    s.over(not any(bytes.fromhex(posledne)[40:] in x[2] for x in prisli), "novú vec otec zo siete nedostal")
    otec.chod("poznamky")
    otec.ma_poznamku("Otcova vlastná")
    otec.chod("nakupy")
    s.over("Tajné prekvapenie" not in otec.text(), "ani ju nevidí")
    otec.vsetko_odoslane()
    s.ok("aplikácia mu netvrdí, že je bez internetu; jeho vlastné veci sú odoslané")
    otec.zatvor()
    otec.otvor()
    otec.ma_poznamku("Otcova vlastná")
    otec.chod("rodina")
    otec.s.get_by_role("heading", name="Už nie si v tejto rodine").wait_for()
    s.ok("po novom otvorení otec vidí, že v rodine nie je, a jeho poznámky ostali")
    otec.chod("nakupy")
    otec.odskrtni("Chlieb")
    otec.s.get_by_text("Spoločné veci tejto rodiny už nemôžeš meniť.").wait_for()
    s.ok("pokus o zmenu spoločnej veci sa odmietne vetou, ktorej sa dá rozumieť")
    otec.chod("rodina")
    otec.tl("Nechať si kópiu").click()
    otec.tl("Založiť rodinu").wait_for()
    otec.chod("nakupy")
    s.over("Chlieb" in otec.text() and "Tajné prekvapenie" not in otec.text(), "z vecí, ktoré mal, si nechal kópiu a z rodiny je preč")
    s.bez_chyb()


def zahradka_dvoch(s: Skuska) -> None:
    """Záhradka (0030): zasadiť, kvapka z hotovej veci, polievanie naraz bez siete, album, záhrada slovami a riadok na Prehľade."""
    mama = ucet(s, "zahrada-mama")
    zahradka = lambda z: (z.s.evaluate("location.hash = '#/hry/zahradka'"), z.s.locator(".zahradka [data-zahon]").first.wait_for())
    kvapky = lambda z: int(z.s.locator("[data-kvapky]").get_attribute("data-kvapky"))
    zahony = lambda z: {b.get_attribute("data-zahon"): int(b.get_attribute("data-kvapiek")) for b in z.s.locator("[data-zahon]").all()}
    pokoj = lambda z: cakaj(lambda: z.s.locator(".krhla.vidno").count() == 0, "krhla je späť", 10)

    # Sama: vlastná záhradka, darček k zasadeniu a kvapka za hotovú pripomienku.
    zahradka(mama)
    s.over(kvapky(mama) == 0 and len(zahony(mama)) == 1, "kto nemá rodinu, má vlastný záhon a kvapky ešte nezbiera")
    mama.s.get_by_role("button", name="Zasadiť", exact=True).last.click()
    mama.s.get_by_role("button", name="Ruža", exact=True).click()
    cakaj(lambda: kvapky(mama) == 1, "kvapka k zasadeniu")
    mama.s.locator("[data-zahon]").click()
    cakaj(lambda: list(zahony(mama).values()) == [1] and kvapky(mama) == 0, "prvé poliatie")
    s.over("mladá rastlinka" in mama.s.locator("[data-zahon]").get_attribute("aria-label"), "po prvej kvapke rastlinka hneď vyrastie")
    pokoj(mama)
    mama.chod("pripomienky")
    mama.pripomen("Poliať kvety dnes o 23:50")
    mama.uloha("Poliať kvety").get_by_role("checkbox").click()
    zahradka(mama)
    cakaj(lambda: kvapky(mama) == 1, "kvapka za pripomienku")
    s.ok("hotová pripomienka dala kvapku")
    mama.chod("prehlad")
    riadok = mama.s.locator("[data-kvapka]")
    riadok.wait_for()
    s.over("Máš kvapku pre záhradku" in riadok.inner_text().replace("\u00a0", " "), "Prehľad na ňu upozorní jedným riadkom")

    # V rodine: čo si vypestovala, prejde s ňou.
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("zahrada-otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    zahradka(mama)
    cakaj(lambda: len(zahony(mama)) == 2 and 1 in zahony(mama).values(), "vlastná rastlinka je v spoločnej záhrade", 40)
    cakaj(lambda: kvapky(mama) == 1, "nevyliata kvapka v rodine")
    time.sleep(2)
    s.over(kvapky(mama) == 1, "nevyliata kvapka sa vstupom do rodiny nestratila ani nezdvojila")
    zahradka(otec)
    cakaj(lambda: 1 in zahony(otec).values(), "otec vidí maminu ružu", 40)
    otec.s.get_by_role("button", name="Zasadiť", exact=True).last.click()
    otec.s.get_by_role("button", name="Mrkva", exact=True).click()
    cakaj(lambda: kvapky(otec) == 1, "otcova kvapka")
    mamin = next(k for k, v in zahony(otec).items() if v == 1)

    # Naraz na tú istú rastlinku a bez siete.
    mama.bez_siete()
    otec.bez_siete()
    for z in (mama, otec):
        z.s.locator(f"[data-zahon='{mamin}']").click()
        cakaj(lambda: zahony(z)[mamin] == 2 and kvapky(z) == 0, "poliate bez siete")
        pokoj(z)
    mama.so_sietou()
    otec.so_sietou()
    for z in (mama, otec):
        cakaj(lambda: zahony(z)[mamin] == 3, "obe kvapky", 60)
    s.ok("dvaja poliali naraz bez siete a ostali obe kvapky")
    mama.obnov_stranku()
    zahradka(mama)
    s.over(zahony(mama)[mamin] == 3 and kvapky(mama) == 0, "po novom otvorení je všetko na mieste a použitá kvapka sa nevrátila")

    # Album a záhrada slovami. Oberanie strážia skúšky jadra a pravidiel, sem by potrebovalo týždeň kvapiek.
    otec.s.get_by_role("button", name="Album").click()
    s.over("Sem prídu rastlinky" in otec.s.get_by_role("dialog").inner_text().replace("\u00a0", " "), "album je zatiaľ prázdny")
    otec.zavri_okno()
    otec.s.get_by_role("button", name="Ďalšie možnosti").last.click()
    otec.s.get_by_text("Záhrada slovami").click()
    slova = otec.s.get_by_role("dialog").inner_text().replace("\u00a0", " ")
    s.over("Mama" in slova and "Ruža, mladá rastlinka" in slova and "Mrkva, klíčok" in slova, "záhrada slovami povie, komu čo rastie")
    otec.zavri_okno()
    mama.chod("prehlad")
    s.over(mama.s.locator("[data-kvapka]").count() == 0, "bez kvapky na Prehľade nič nie je")


def skuska_h2(s: Skuska) -> None:
    """Otec je bez internetu, keď mama odoberie dcéru a vymenia sa kľúče."""
    mama, otec, dcera = rodina(s)
    for z in (mama, otec, dcera):
        z.chod("nakupy")
    mama.pridaj_vec("chlieb")
    for z in (otec, dcera):
        cakaj(lambda z=z: "Chlieb" in z.veci(), "chlieb")
    otec.bez_siete()
    dcera.bez_siete()
    otec.pridaj_vec("syr", "maslo")
    otec.odskrtni("Chlieb")
    dcera.pridaj_vec("čokoláda")
    mama.chod("rodina")
    mama.s.locator("button.riadok").filter(has_text="Dcéra").click()
    mama.tl("Odobrať z rodiny").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Odobrať z rodiny").click()
    cakaj(lambda: "Dcéra" not in mama.s.locator("section").first.inner_text(), "dcéra odobratá")
    mama.chod("nakupy")
    mama.pridaj_vec("ryba")
    time.sleep(3)
    otec.so_sietou()
    dcera.so_sietou()
    maju = {"Chlieb": True, "Syr": False, "Maslo": False, "Ryba": False}
    for z in (mama, otec):
        rozdiel(z, maju, 60)
    s.ok("otcove zmeny bez internetu dorazili aj cez výmenu kľúčov a otec vidí nové veci")
    dcera.s.get_by_text("Už nie si v rodine.").wait_for(timeout=60_000)
    time.sleep(3)
    s.over("Ryba" not in dcera.veci() and "Čokoláda" not in mama.veci(), "dcéra nové veci nevidí a jej zmena po odobratí sa k ostatným nedostala")
    zahradka_dvoch(s)
    s.bez_chyb()


# ───────── i) Export, dovoz, zmazanie ─────────


def stiahni_zalohu(z: Zariadenie) -> Path:
    z.chod("nastavenia")
    with z.s.expect_download() as d:
        z.tl(re.compile("^Stiahnuť všetky poznámky"), presne=False).click()
    kam = z.stiahnute / d.value.suggested_filename
    d.value.save_as(kam)
    return kam


def skuska_i(s: Skuska) -> None:
    a = ucet(s, "telefon")
    a.rychly_zapis("Rodinný recept\n# Suroviny\n- múka\n- cukor\nPečie sa hodinu.")
    a.otvor_poznamku("Rodinný recept")
    a.editor().click()
    a.s.keyboard.press("Control+End")
    a.s.keyboard.press("Enter")
    a.s.keyboard.type("[] kúpiť droždie")
    cakaj(lambda: a.editor().locator(".uloha").count() == 1, "zaškrtávací riadok")
    a.zavri_poznamku()
    a.rychly_zapis("Druhá\nživá")
    a.chod("nakupy")
    a.pridaj_vec("mlieko 2 l", "chlieb")
    a.odskrtni("Chlieb")
    b = s.nove("pocitac", telefon=False).otvor()
    pripoj_zariadenie(a, b)
    b.ma_poznamku("Druhá")

    zaloha = stiahni_zalohu(a)
    with zipfile.ZipFile(zaloha) as z:
        mena = z.namelist()
        vsetko = b"\n".join(z.read(m) for m in mena).decode()
    s.over(z.testzip is not None and any("Rodinný recept" in m and m.endswith(".md") for m in mena) and "- [ ] kúpiť droždie" in vsetko and "- [x] Chlieb" in vsetko, f"stiahnutý súbor sa dá otvoriť a čítať bez aplikácie ({len(mena)} súborov)")
    tajne = a.tajomstva()
    s.over(len(tajne) >= 2 and not any(t in vsetko.encode() for v in tajne.values() for t in podoby(v)), "v súbore nie je žiadny kľúč ani záchranný kód")

    # Zmazať účet, začať odznova a vrátiť poznámky zo súboru.
    ids = a.priestory()
    zachrana = cakaj(lambda: a.s.evaluate("1") and next((x[1] for z in (a, b) for x in z.ramce if "/k/z:" in x[1]), None), "nahratá záchranná záloha", 90).split("/k/")[1]
    a.chod("nastavenia")
    a.tl("Zmazať účet").click()
    s.over(a.tl("Zmazať natrvalo").is_disabled(), "bez zaškrtnutia sa účet zmazať nedá")
    a.s.get_by_label("Rozumiem, že sa to nedá vrátiť").check()
    a.tl("Zmazať natrvalo").click()
    a.tl("Začať písať").wait_for(timeout=30_000)
    s.over(not a.databaza("dokumenty") and not a.databaza("snimky") and not a.databaza("zmeny") and not [r for r in a.databaza("kluce") if str(r["kluc"]).startswith("t:")], "miestne dáta aj kľúče sú preč")
    tabulky = [t["name"] for t in server("sql", ids["sukromny"], "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_cf%' ESCAPE '\\'")]
    s.over(tabulky == ["meta"] and [r["k"] for r in server("sql", ids["sukromny"], "SELECT k FROM meta")] == ["vyrok"], "na serveri po účte ostal len podpísaný dôkaz, že ho zmazal jeho majiteľ")
    tabulky = server("sqlSchranky", zachrana, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_%' ESCAPE '\\'")
    zalohy = [r for t in tabulky for r in server("sqlSchranky", zachrana, f"SELECT * FROM {t['name']}")]
    s.over(not any(isinstance(v, dict) and len(v["hex"]) > 128 for r in zalohy for v in r.values()), "záchranná záloha je na serveri prázdna")
    b.s.get_by_role("heading", name="Tento účet je zmazaný").wait_for(timeout=40_000)
    b.tl("Zatiaľ nechať").click()
    b.ma_poznamku("Druhá")
    s.ok("druhé zariadenie sa opýta, čo s jeho poznámkami, a samo nič nezmaže")
    b.zatvor()
    b.otvor()
    b.s.get_by_role("heading", name="Tento účet je zmazaný").wait_for(timeout=40_000)
    b.tl("Zmazať aj tu").click()
    b.tl("Začať písať").wait_for()
    s.over(not b.databaza("dokumenty"), "po súhlase sa zmaže aj tam")

    a.zacni()
    a.chod("nastavenia")
    a.s.locator("input[type=file]").set_input_files(str(zaloha))
    a.s.get_by_text(re.compile("^Pridan")).wait_for()
    a.chod("poznamky")
    s.over(sorted(a.poznamky()) == ["Druhá", "Rodinný recept"], "poznámky zo súboru sú späť v novom účte")
    a.otvor_poznamku("Rodinný recept")
    s.over(a.editor().locator(".uloha").count() == 1 and "múka" in a.telo() and "Pečie sa hodinu." in a.telo(), "aj so zaškrtávaním a celým textom")
    a.zavri_poznamku()
    a.chod("nakupy")
    cakaj(lambda: a.veci() == {"Mlieko": False, "Chlieb": True}, "nákup zo súboru")
    s.ok("nákupný zoznam je späť aj s kúpenými vecami")
    a.chod("nastavenia")
    a.s.locator("input[type=file]").set_input_files(str(zaloha))
    a.s.get_by_text("Všetko z tohto súboru tu už je").wait_for()
    a.chod("poznamky")
    s.over(len(a.poznamky()) == 2, "druhý dovoz toho istého súboru nič nezdvojí")
    zly = s.priecinok / "obrazok.zip"
    zly.write_bytes(b"toto nie je zaloha")
    a.chod("nastavenia")
    a.s.locator("input[type=file]").set_input_files(str(zly))
    a.s.get_by_text("Tento súbor sa nedá použiť.").wait_for()
    s.ok("cudzí súbor aplikácia odmietne vetou, ktorej sa dá rozumieť")
    s.bez_chyb()


# ───────── j) Nová verzia ─────────


def skuska_j(s: Skuska) -> None:
    a = ucet(s, "telefon")
    a.rychly_zapis("Rozpísaná\nÚvod.")
    a.otvor_poznamku("Rozpísaná")
    a.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    a.zatvor()
    a.otvor("/#/poznamky")
    a.otvor_poznamku("Rozpísaná")
    nova = s.priecinok / "zostava-2"
    subprocess.run(["node", str(KOREN / "skusky/zostav.mjs"), str(nova), SYNC, "0.1.1"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ovladaj("web", kam=str(nova))
    a.editor().click()
    a.s.keyboard.press("Control+End")
    a.s.keyboard.type("Prvá polovica vety")
    a.s.evaluate("navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1)")
    a.s.get_by_text("Je tu nová verzia").wait_for(timeout=30_000)
    a.s.keyboard.type(" a druhá polovica")
    s.over("Prvá polovica vety a druhá polovica" in a.telo(), "nová verzia sa len ponúkne, písať sa dá ďalej")
    a.s.get_by_label("Názov", exact=True).fill("Rozpísaná s novým názvom")
    a.tl("Použiť").click()
    a.s.wait_for_event("load", timeout=30_000)
    a.editor().wait_for()
    cakaj(lambda: a.telo() == "Úvod.Prvá polovica vety a druhá polovica", "text po obnovení")
    s.over(a.s.get_by_label("Názov", exact=True).input_value() == "Rozpísaná s novým názvom", "po prechode na novú verziu je tam celý text aj práve písaný názov")
    a.zavri_poznamku()
    a.chod("nastavenia")
    cakaj(lambda: "Verzia 0.1.1" in a.text(), "beží nová verzia")
    s.ok("beží nová verzia")
    a.vsetko_odoslane() if a.s.get_by_label(re.compile("odoslané")).count() else None
    ovladaj("web", kam="/neexistuje")
    a.zatvor()
    a.otvor()
    a.ma_poznamku("Rozpísaná s novým názvom")
    s.ok("nová verzia sa otvorí aj bez internetu")
    s.bez_chyb()


# ───────── k) Kanárik ─────────


def podoby(bajty: bytes) -> list[bytes]:
    """Tvary, v akých by sa tajomstvo mohlo objaviť."""
    b64 = base64.b64encode(bajty).rstrip(b"=")
    return [bajty, bajty.hex().encode(), bajty.hex().upper().encode(), b64, b64.replace(b"+", b"-").replace(b"/", b"_")]


def skuska_k(s: Skuska) -> None:
    mama, otec, dcera = rodina(s)
    K = "KANARIK"
    mama.chod("rodina")
    mama.s.locator("button.riadok").filter(has_text="Mama").first.click()
    mama.s.get_by_label("Moje meno").fill(f"{K}-meno")
    mama.tl("Uložiť").click()
    mama.tl("Premenovať rodinu").click()
    mama.s.get_by_label("Názov", exact=True).fill(f"{K}-rodina")
    mama.tl("Uložiť").click()
    mama.s.locator("[aria-labelledby=moje-zariadenia] button.riadok").first.click()
    mama.s.get_by_label("Názov", exact=True).fill(f"{K}-zariadenie")
    mama.tl("Uložiť").click()
    mama.chod("poznamky")
    mama.tl("Nový zošit").click()
    mama.s.get_by_label("Názov", exact=True).fill(f"{K}-zosit")
    mama.tl("Uložiť").click()
    mama.rychly_zapis(f"{K}-sukromna\n{K}-text")
    mama.rychly_zapis(f"{K}-spolocna\n{K}-text2")
    mama.otvor_poznamku(f"{K}-spolocna")
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.zavri_poznamku()
    mama.rychly_zapis(f"{K}-dospeli\n{K}-text3")
    mama.otvor_poznamku(f"{K}-dospeli")
    mama.menu("Ukázať len dospelým")
    mama.vidi("Vidia dospelí")
    mama.zavri_poznamku()
    mama.chod("nakupy")
    mama.tl("Nový zoznam").click()
    mama.s.get_by_label("Názov", exact=True).fill(f"{K}-zoznam")
    mama.tl("Uložiť").click()
    mama.s.get_by_role("heading", name=f"{K}-zoznam").wait_for()
    mama.pridaj_vec(f"{K}-vec")
    for z in (otec, dcera):
        z.ma_poznamku(f"{K}-spolocna")
        z.chod("nakupy")
        cakaj(lambda z=z: f"{K}-zoznam" in z.text(), "spoločný zoznam")
    mama.chod("nastenka")
    mama.s.get_by_role("radio", name="Spoločná").check(force=True)
    mama.tl("Pridať na nástenku").click()
    okno = mama.s.get_by_role("dialog")
    okno.locator("textarea").fill(f"https://{K.lower()}.example/{K}-cesta")
    okno.get_by_label("Názov").fill(f"{K}-odkaz")
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    for z in (otec, dcera):
        z.chod("nastenka")
        z.s.get_by_role("radio", name="Spoločná").check(force=True)
        cakaj(lambda z=z: f"{K}-odkaz" in z.text(), "odkaz na spoločnej nástenke")
    otec.ma_poznamku(f"{K}-dospeli")
    mama.vsetko_odoslane()
    s.ok("kanáriky sú na všetkých zariadeniach, kde majú byť")

    tajne = {f"{z.meno}/{m}": b for z in (mama, otec, dcera) for m, b in z.tajomstva().items()}
    # Kľúče rodiny sú v dokumente účtu, ktorý na serveri musí byť len zašifrovaný. Vedľa nich je tam odtlačok
    # záznamu o členstve; ten je verejný a každý ďalší záznam ho nesie, preto sa z tajomstiev vynechá.
    r = mama.priestory()["rodina"]
    odtlacky = {hashlib.sha256(bytes.fromhex(x["x"])).digest() for x in server("sql", r, "SELECT hex(data) x FROM clenstvo")}
    for z in (mama, otec, dcera):
        for obchod in ("zmeny", "snimky"):
            for r in z.databaza(obchod):
                for m in set(re.findall(rb"(?<![\w-])[\w-]{43}(?![\w-])", bytes.fromhex(r["hodnota"]["data"]["hex"]))):
                    if (b := base64.urlsafe_b64decode(m + b"=")) not in odtlacky:
                        tajne[f"{z.meno}/z dokumentu/{m[:6].decode()}"] = b
    s.over(sum("z dokumentu" in m for m in tajne) >= 4 and len(tajne) >= 12, f"z prehliadačov sa na kontrolu prečítalo {len(tajne)} tajomstiev vrátane kľúčov rodiny")
    hladane = [("text", K.encode())] + [(m, p) for m, b in tajne.items() for p in podoby(b)]

    def najdi(kde: bytes) -> list[str]:
        return [m for m, h in hladane if h in kde]

    ramce = [r for z in (mama, otec, dcera) for r in z.ramce]
    s.over(len(ramce) > 100 and sum(len(r[2]) for r in ramce) > 20_000, f"zachytilo sa {len(ramce)} rámcov a požiadaviek, {sum(len(r[2]) for r in ramce) // 1000} kB")
    zle = sorted({m for r in ramce for m in najdi(r[2]) + najdi(r[1].encode())})
    s.over(not zle, "v sieti nie je žiadny text, meno ani kľúč" + (f": {zle}" if zle else ""))

    vypis = b""
    pocet = 0
    schranky = {u.split("/k/")[1] for z in (mama, otec, dcera) for u in [r[1] for r in z.ramce] + z.spojenia if "/k/" in u} | {"brana"}
    for co, mena in (("sql", {p for z in (mama, otec, dcera) for p in z.priestory().values()}), ("sqlSchranky", schranky)):
        for m in mena:
            for t in server(co, m, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_cf%' ESCAPE '\\'"):
                for r in server(co, m, f"SELECT * FROM \"{t['name']}\""):
                    pocet += 1
                    for k, v in r.items():
                        vypis += bytes.fromhex(v["hex"]) if isinstance(v, dict) else str(v).encode()
                        vypis += b"\n"
    s.over(pocet > 40, f"z databáz servera sa prečítalo {pocet} riadkov, {len(vypis) // 1000} kB")
    zle = sorted(set(najdi(vypis)))
    s.over(not zle, "v databáze servera nie je žiadny text, meno ani kľúč" + (f": {zle}" if zle else ""))
    s.over(K not in "\n".join(r for z in (mama, otec, dcera) for r in z.konzola), "v konzole prehliadača nie je žiadny text")
    zaznamy = Path(s.priecinok / "sluzby.log").read_bytes()
    s.over(not najdi(zaznamy), "ani v záznamoch servera")
    s.bez_chyb()


# ───────── l) Okná a drobné úpravy ─────────


def skuska_l(s: Skuska) -> None:
    """Každé okno, ktoré niečo mení: zmena sa naozaj zapíše a dostane sa aj na druhé zariadenie."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")

    def okno(z: Zariadenie):
        return z.s.get_by_role("dialog")

    mama.chod("rodina")
    mama.s.locator("button.riadok").filter(has_text="Otec").click()
    okno(mama).get_by_label("Meno", exact=True).fill("Tatino")
    okno(mama).get_by_role("radio", name=re.compile("^Dieťa")).check()
    mama.tl("Uložiť").click()
    cakaj(lambda: "Tatino" in mama.text() and "dieťa" in mama.text(), "nové meno a rola u mamy")
    otec.chod("rodina")
    cakaj(lambda: "Tatino" in otec.text() and "dieťa" in otec.text(), "nové meno a rola u otca", 40)
    s.ok("meno a rola člena sa zmenia na oboch zariadeniach")
    mama.s.locator("button.riadok").filter(has_text="Tatino").click()
    okno(mama).get_by_role("radio", name=re.compile("^Dospelý")).check()
    mama.tl("Uložiť").click()
    cakaj(lambda: "dospelý" in otec.text(), "rola späť", 40)
    mama.rychly_zapis("Len my dvaja\nvýročie")
    mama.otvor_poznamku("Len my dvaja")
    mama.menu("Ukázať len dospelým")
    otec.ma_poznamku("Len my dvaja", 40)
    s.ok("po povýšení na dospelého vidí aj poznámky dospelých")
    mama.zavri_poznamku()

    otec.chod("rodina")
    otec.s.locator("[aria-labelledby=moje-zariadenia] button.riadok").first.click()
    okno(otec).get_by_label("Názov", exact=True).fill("Otcov telefón")
    otec.tl("Uložiť").click()
    cakaj(lambda: "Otcov telefón" in otec.text(), "názov zariadenia")
    s.ok("zariadenie sa dá premenovať")

    mama.chod("poznamky")
    mama.tl("Nový zošit").click()
    okno(mama).get_by_label("Názov", exact=True).fill("Chata")
    mama.tl("Uložiť").click()
    zosity = lambda: mama.s.locator(".zoznam button").filter(has_text=re.compile("Chat|Chalupa")).all_inner_texts()  # noqa: E731
    cakaj(lambda: len(zosity()) == 1, "nový zošit")
    mama.menu("Upraviť zošit")
    okno(mama).get_by_label("Názov", exact=True).fill("Chalupa")
    mama.tl("Uložiť").click()
    cakaj(lambda: len(zosity()) == 1 and "Chalupa" in zosity()[0], "premenovaný zošit")
    s.ok("zošit sa premenuje, nezaloží sa druhý")
    mama.menu("Upraviť zošit")
    mama.tl("Zmazať zošit").click()
    cakaj(lambda: not zosity(), "zmazaný zošit")
    mama.s.get_by_role("status").or_(mama.s.locator("body")).get_by_role("button", name="Vrátiť").last.click()
    cakaj(lambda: len(zosity()) == 1, "vrátený zošit")
    s.ok("zošit sa dá zmazať aj vrátiť")

    mama.chod("nakupy")
    mama.tl("Nový zoznam").click()
    okno(mama).get_by_label("Názov", exact=True).fill("Drogéria")
    mama.tl("Uložiť").click()
    mama.s.get_by_role("heading", name="Drogéria", exact=True).wait_for()
    mama.menu("Premenovať")
    okno(mama).get_by_label("Názov", exact=True).fill("Lekáreň")
    mama.tl("Uložiť").click()
    mama.s.get_by_role("heading", name="Lekáreň", exact=True).wait_for()
    otec.chod("nakupy")
    cakaj(lambda: "Lekáreň" in otec.text() and "Drogéria" not in otec.text(), "premenovaný zoznam u otca")
    s.ok("zoznam sa premenuje aj u otca")
    mama.pridaj_vec("vitamíny")
    mama.s.get_by_label("Upraviť: Vitamíny").click()
    okno(mama).get_by_label("Poznámka", exact=True).fill("pre deti")
    mama.tl("Uložiť").click()
    otec.tl(re.compile("Lekáreň"), presne=False).click()
    cakaj(lambda: "pre deti" in otec.text(), "poznámka pri veci u otca")
    otec.s.get_by_label("Upraviť: Vitamíny").click()
    okno(otec).get_by_role("button", name="Zmazať").click()
    cakaj(lambda: "Vitamíny" not in mama.veci(), "zmazaná vec u mamy")
    s.ok("vec na zozname sa dá upraviť aj zmazať a druhý to vidí")
    mama.menu("Zmazať zoznam")
    cakaj(lambda: "Lekáreň" not in otec.s.locator(".zoznamy").inner_text(), "zmazaný zoznam u otca")
    s.ok("zmazaný zoznam zmizne aj otcovi")

    # Štítok, pripnutie, fotka, kôš.
    mama.rychly_zapis("S fotkou\ntext")
    mama.otvor_poznamku("S fotkou")
    from PIL import Image

    fotka = s.priecinok / "fotka.jpg"
    Image.effect_noise((2400, 1800), 90).convert("RGB").save(fotka, quality=92)
    mama.s.locator("input[type=file]").first.set_input_files(str(fotka))
    mama.s.locator(".fotky img").wait_for(timeout=30_000)
    s.ok("fotka sa pridá a zobrazí")
    mama.s.locator(".fotky li button").first.click()
    mama.tl("Odstrániť fotku").first.click()
    okno(mama).last.get_by_role("button", name="Odstrániť fotku").click()
    mama.s.locator(".fotky img").wait_for(state="detached")
    s.ok("fotka sa dá odstrániť")
    mama.s.locator("button.zaradenie").click()
    okno(mama).get_by_label("Nový štítok").fill("dôležité")
    okno(mama).get_by_role("button", name="Pridať").click()
    okno(mama).get_by_label("dôležité").wait_for()
    okno(mama).get_by_role("radio", name="Domov").check()
    mama.zavri_okno()
    cakaj(lambda: mama.s.locator("button.zaradenie").inner_text() == "Domov, dôležité", "zošit a štítok pri poznámke")
    mama.menu("Zmazať")
    cakaj(lambda: not any("S fotkou" in p for p in mama.poznamky()), "poznámka v koši")
    mama.menu("Kôš")
    mama.tl("Obnoviť: S fotkou").click()
    mama.spat()
    mama.ma_poznamku("S fotkou")
    # Oznam po zmazaní hovorí „Zoznam je v koši“; musí tam naozaj byť a dať sa vrátiť.
    mama.chod("nakupy")
    mama.menu("Kôš")
    mama.tl("Obnoviť: Lekáreň").click()
    cakaj(lambda: "Lekáreň" in otec.s.locator(".zoznamy").inner_text(), "vrátený zoznam u otca")
    s.ok("zmazaný nákupný zoznam sa dá vrátiť z koša")
    s.ok("štítok, zošit, kôš a obnovenie fungujú")
    s.bez_chyb()


# ───────── m) Prvé otvorenie na pomalej sieti ─────────


def skuska_m(s: Skuska) -> None:
    """Rýchlosť prvého otvorenia; sieť spomaľuje sám prehliadač."""
    for nazov, kbit, oneskorenie in (("bežné mobilné dáta, 9 Mbit/s", 9000, 60), ("slabý signál, 1,6 Mbit/s", 1600, 150)):
        z = s.nove(f"telefon{kbit}")
        z.otvor("/licencie.txt")
        cdp = z.ctx.new_cdp_session(z.s)
        cdp.send("Network.enable")
        cdp.send("Network.clearBrowserCache")
        cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": oneskorenie, "downloadThroughput": kbit * 125, "uploadThroughput": kbit * 60})
        t = time.monotonic()
        z.s.goto(WEB + "/", wait_until="commit")
        z.tl("Začať písať").wait_for()
        s.zmeraj(f"{nazov}: prvá obrazovka", time.monotonic() - t)
        z.tl("Začať písať").click()
        z.s.get_by_role("heading", name="Poznámky", exact=True).wait_for(timeout=60_000)
        s.zmeraj(f"{nazov}: dá sa písať (človek ťukne hneď)", time.monotonic() - t)
        z.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
        s.zmeraj(f"{nazov}: pripravené aj na otvorenie bez internetu", time.monotonic() - t)
        z.s.reload(wait_until="commit")
        t = time.monotonic()
        z.s.get_by_role("heading", name="Poznámky", exact=True).wait_for()
        s.zmeraj(f"{nazov}: ďalšie otvorenie", time.monotonic() - t)
        z.zatvor()


# ───────── n) Napíš nám ─────────


def zostav(kam: Path, *volby: str) -> None:
    subprocess.run(["node", str(KOREN / "skusky/zostav.mjs"), str(kam), SYNC, *volby], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def skuska_p(s: Skuska) -> None:
    """Zoznam načas (0006): na počítači sa píše, telefón je v obchode a nikdy netvrdí, že je aktuálny, keď nie je."""
    pc = ucet(s, "pocitac", telefon=False)
    tel = s.nove("telefon").otvor()
    pripoj_zariadenie(pc, tel)
    tel.s.evaluate("localStorage.setItem('vzhlad', JSON.stringify({ ...JSON.parse(localStorage.getItem('vzhlad') ?? '{}'), farba: 'vychod' }))")
    for z in (pc, tel):
        z.chod("nakupy")
    t = time.monotonic()
    pc.pridaj_vec("Mlieko", "Chlieb")
    cakaj(lambda: len(tel.veci()) == 2, "položky v telefóne")
    s.zmeraj("položka z počítača v telefóne", time.monotonic() - t)
    tel.s.get_by_text("Aktuálne", exact=True).wait_for()
    pc.s.get_by_text("Aktuálne", exact=True).wait_for()
    s.over(time.monotonic() - t < 6, "zoznam z počítača je v telefóne do pár sekúnd a obe strany hovoria „Aktuálne“")
    tel.fot(str(s.priecinok / "p-zoznam.png"))
    pc.fot(str(s.priecinok / "p-pocitac.png"))

    tel.tl("Ísť nakupovať").click()
    tel.s.get_by_text("Aktuálne", exact=True).wait_for()
    tel.bez_siete()
    tel.s.get_by_text(re.compile(r"^Bez internetu, stav z\s")).wait_for(timeout=90_000)
    tel.fot(str(s.priecinok / "p-bez-signalu.png"))
    pc.pridaj_vec("Maslo")
    pc.vsetko_odoslane()
    s.over(tel.s.get_by_text("Aktuálne", exact=True).count() == 0, "bez signálu telefón v obchode povie, z kedy zoznam je")
    tel.odskrtni("Mlieko")
    tel.so_sietou()
    tel.s.locator(".vec .nazov", has_text="Maslo").wait_for()
    tel.s.get_by_text("Aktuálne", exact=True).wait_for()
    cakaj(lambda: pc.veci().get("Mlieko") is not False, "odškrtnutie z obchodu na počítači", 15)
    s.ok("po návrate signálu príde, čo pribudlo, a odíde, čo sa v obchode odškrtlo")

    # Okno sa zatvára hneď po napísaní: zoznam odíde ešte pred odchodom.
    pc.pridaj_vec("Vajcia")
    pc.s.evaluate("window.dispatchEvent(new Event('blur'))")
    t = time.monotonic()
    tel.s.locator(".vec .nazov", has_text="Vajcia").wait_for(timeout=5000)
    s.zmeraj("položka po strate zamerania okna", time.monotonic() - t)
    s.ok("strata zamerania okna pošle zoznam hneď")

    # Odskok z aplikácie a hneď späť: spojenie nesmie zaspať človeku pred očami. Telefón už nič neposiela, len čaká.
    tel.vsetko_odoslane() if tel.s.get_by_label(re.compile("odoslané")).count() else None
    aktualizacia.odloz(tel, 0)
    tel.s.wait_for_timeout(4_000)
    pc.pridaj_vec("Kvasnice")
    t = time.monotonic()
    tel.s.locator(".vec .nazov", has_text="Kvasnice").wait_for(timeout=8000)
    s.zmeraj("položka po rýchlom odskoku a návrate", time.monotonic() - t)
    s.ok("po rýchlom odskoku a návrate zmeny od ostatných chodia ďalej")

    # Počítač zmizne s rozpísanou poznámkou (0008): telefón to povie pri obláčiku, nad zoznamom nič.
    tel.tl("Hotovo").click()
    pc.chod("poznamky")
    pc.rychly_zapis("Rozpísané na počítači")
    pc.otvor_poznamku("Rozpísané na počítači")
    pc.editor().click()
    znacka = tel.s.get_by_role("button", name=re.compile(r"Niečo z\siného zariadenia ešte neprišlo"))
    t = time.monotonic()
    while time.monotonic() - t < 12:
        pc.s.keyboard.type("slovo ")
        pc.s.wait_for_timeout(700)
    s.over(znacka.count() == 0, "kým sa píše a dávka má čas, telefón nič nehlási")
    pc.bez_siete()
    znacka.wait_for(timeout=60_000)
    s.over(tel.s.get_by_text("Tento zoznam preto nemusí byť celý").count() == 0, "nad zoznamom, ktorého sa to netýka, nič nie je")
    znacka.click()
    tel.s.get_by_text("kód 2").wait_for()
    tel.fot(str(s.priecinok / "p-predzvest.png"))
    tel.s.keyboard.press("Escape")
    pc.so_sietou()
    cakaj(lambda: znacka.count() == 0, "výstraha po návrate počítača", 90)
    s.ok("zmeny z počítača prišli a výstraha zmizla sama")
    s.bez_chyb()


def skuska_n(s: Skuska) -> None:
    """Autor si v aplikácii vezme verejný kľúč, človek pošle chybu, autor odpíše a človek odpoveď uvidí."""
    okno = lambda z: z.s.get_by_role("dialog")  # noqa: E731
    autor = ucet(s, "autor", hodiny=True)
    autor.chod("nastavenia")
    s.over(autor.s.get_by_text("Napíš nám").count() == 0, "bez kľúča v odkazy.json sa „Napíš nám“ neponúka")
    autor.s.evaluate("location.hash = '#/nastavenia/napis'")
    autor.s.get_by_role("heading", name="Nastavenia", exact=True).wait_for()
    s.over(autor.s.get_by_role("textbox").count() == 0, "a neotvorí sa ani cez adresu")
    verzia = autor.tl("Verzia 0.1.0")
    for _ in range(6):
        verzia.click()
    s.over(okno(autor).count() == 0, "šesť ťuknutí na verziu nič neotvorí")
    verzia.click()
    okno(autor).get_by_role("heading", name="Som autor aplikácie").wait_for()
    autor.fot(str(s.priecinok / "n-som-autor.png"))
    okno(autor).get_by_role("button", name="Skopírovať").click()
    kluc = cakaj(lambda: autor.s.evaluate("navigator.clipboard.readText()"), "kľúč v schránke")
    s.over(re.fullmatch(r"[\w-]{1622}\.[\w-]{2646}", kluc) is not None, "siedme ťuknutie ukáže verejný kľúč a dá sa skopírovať")
    autor.zavri_okno()
    autor.s.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    autor.vsetko_odoslane()

    # Vydanie s kľúčom: najprv server, potom aplikácia. Autor ju dostane ako každú inú novú verziu.
    nova = s.priecinok / "zostava-n"
    zostav(nova, "0.1.1", kluc)
    ovladaj("novy", nastavenia={"ODKAZY_KLUC": kluc})
    ovladaj("web", kam=str(nova))
    autor.s.evaluate("navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1)")
    autor.s.get_by_text("Je tu nová verzia").wait_for(timeout=30_000)
    autor.tl("Použiť").click()
    autor.s.wait_for_event("load", timeout=30_000)
    autor.chod("nastavenia")
    autor.tl(re.compile("^Odkazy od ľudí"), presne=False).wait_for()
    s.ok("po vydaní s kľúčom má autor „Odkazy od ľudí“")

    # Človek pošle chybu.
    mama = ucet(s, "mama", hodiny=True)
    mama.chod("nastavenia")
    s.over(mama.s.get_by_text("Odkazy od ľudí").count() == 0, "nikto iný „Odkazy od ľudí“ nevidí")
    mama.tl(re.compile("^Napíš nám"), presne=False).click()
    mama.s.get_by_role("radio", name="Niečo nefunguje").check(force=True)
    mama.tl("Odoslať").click()
    mama.s.get_by_role("alert").get_by_text("Najprv napíš pár slov.").wait_for()
    text = "KANARIK Keď otočím telefón, zoznam skočí na začiatok.\nPozri https://zly.example <b>x</b>"
    mama.s.get_by_label("Čo sa stalo a čo sa malo stať?").fill(text)
    # Rozpísaný text prežije obnovenie stránky.
    mama.s.wait_for_timeout(100)
    mama.ctx.clock.run_for(1000)
    mama.s.wait_for_timeout(300)
    mama.s.reload()
    pole = mama.s.get_by_label("Čo sa stalo a čo sa malo stať?")
    pole.wait_for()
    s.over(pole.input_value() == text, "rozpísaný odkaz prežije obnovenie stránky")
    # Po obnovení sa ešte chvíľu pripája a riadok „Odosielanie“ sa mení; človek vidí a pošle vždy ten dnešný.
    cakaj(lambda: "Odosielanie: synchronizovane" in mama.s.locator("pre.udaje").inner_text(), "ustálené údaje o zariadení")
    udaje = mama.s.locator("pre.udaje").inner_text()
    s.over(udaje.startswith("Verzia: 0.1.1 (web)\nSystém: Android 16, Chrome 158\n") and len(udaje.split("\n")) == 6, "pred odoslaním vidno presný text údajov o zariadení")
    mama.fot(str(s.priecinok / "n-chyba.png"))
    mama.tl("Odoslať").click()
    mama.s.get_by_text("Odoslané. Ďakujeme.").wait_for()
    cakaj(lambda: mama.s.get_by_text(re.compile("^Odoslané (práve teraz|dnes)")).count() == 1, "odkaz v „Moje odkazy“")
    s.over(mama.s.get_by_label("Čo sa stalo a čo sa malo stať?").input_value() == "", "po odoslaní sa pole vyprázdni a odkaz je v „Moje odkazy“")

    # Bez internetu odkaz počká.
    mama.bez_siete()
    mama.s.get_by_role("radio", name="Chcem pochváliť").check(force=True)
    mama.tl("Odoslať").click()
    mama.s.get_by_text("Uložené. Odošle sa samo, len čo to pôjde.").wait_for()
    s.over(mama.s.get_by_text("Čaká na odoslanie").count() == 1, "pochvala bez textu a bez internetu sa uloží a vidno, že čaká")
    mama.zatvor()
    mama.so_sietou_bez_okna()
    mama.otvor("/#/nastavenia/napis")
    cakaj(lambda: mama.s.get_by_text("Čaká na odoslanie").count() == 0 and mama.s.get_by_text(re.compile("^Odoslané ")).count() == 2, "odoslanie po návrate internetu")
    s.over(len(server("sqlSchranky", "odkazy", "SELECT id FROM odkazy")) == 2, "po zatvorení a návrate internetu odíde sama, na serveri sú práve dva odkazy")

    # Čo v aplikácii chýba.
    mama.s.get_by_role("radio", name="Niečo chýba").check(force=True)
    mama.s.get_by_label("Čo máme do aplikácie doplniť?").fill("KANARIK Dá sa to používať aj v práci?")
    s.over(mama.s.locator("pre.udaje").count() == 0, "pri „Niečo chýba“ sa údaje o zariadení neposielajú")
    mama.fot(str(s.priecinok / "n-ine.png"))
    mama.tl("Odoslať").click()
    cakaj(lambda: mama.s.get_by_text(re.compile("^Odoslané ")).count() >= 3 and len(server("sqlSchranky", "odkazy", "SELECT id FROM odkazy")) == 3, "tretí odkaz")

    # Čo videla sieť.
    von = [(u, b) for smer, u, b in mama.ramce if smer == "von" and "/o/" in u]
    ids = [mama.priestory()["sukromny"]] + [r["kluc"] for r in mama.databaza("dokumenty")][:1]
    id_uctu = ids[0]
    zle = [u for u, b in von if b"KANARIK" in b or id_uctu.encode() in b or bytes.fromhex(id_uctu) in b or id_uctu in u or b"Android" in b]
    s.over(len(von) >= 2 and not zle, "v požiadavkách nie je text, údaje o zariadení ani číslo účtu")

    # Autor odkaz uvidí a odpíše.
    autor.tl(re.compile("^Odkazy od ľudí"), presne=False).click()
    riadok = autor.tl(re.compile("KANARIK Keď otočím"), presne=False)
    riadok.wait_for()
    s.over(autor.s.get_by_role("heading", name="Pochvaly").count() == 1 and autor.s.get_by_text("Pochvala bez textu").count() == 1, "autor má chybu aj pochvalu, každú vo svojej skupine")
    s.over(autor.s.get_by_role("heading", name="Čo doplniť").count() == 1 and autor.s.get_by_text("Dá sa to používať aj v práci?").count() == 1, "čo doplniť má tiež zvlášť")
    autor.fot(str(s.priecinok / "n-od-ludi.png"))
    riadok.click()
    s.over(okno(autor).locator("p.cudzi").first.inner_text() == text, "text je presne taký, aký človek napísal")
    s.over(okno(autor).locator("pre").inner_text() == udaje, "údaje o zariadení sú presne tie, ktoré človek videl")
    s.over(okno(autor).locator("a, b").count() == 0, "adresa ani značky v texte nie sú odkazom ani formátom")
    okno(autor).get_by_label("Tvoja odpoveď").fill("Ďakujem, opravím to vo verzii 0.1.2.")
    autor.fot(str(s.priecinok / "n-odpoved.png"))
    okno(autor).get_by_role("button", name="Odpovedať").click()
    autor.s.get_by_text("Odpoveď je odoslaná").wait_for()
    autor.tl(re.compile("Pochvala bez textu"), presne=False).click()
    okno(autor).get_by_role("button", name="Označiť ako vybavené").click()
    autor.s.get_by_role("heading", name="Vybavené").wait_for()
    s.over(len(server("sqlSchranky", "odkazy", "SELECT id FROM odkazy")) == 2, "autor odpísal; vybavený odkaz zmizol zo servera a ostal v zariadení")

    # Človek odpoveď uvidí na druhý deň sám od seba.
    mama.chod("poznamky")
    s.over(mama.s.locator("nav .bodka").count() == 0, "kým sa aplikácia neopýtala, nič nesvieti")
    server("posunHodiny", DEN)
    mama.ctx.clock.fast_forward(DEN)
    mama.s.locator("nav .bodka").locator("visible=true").wait_for(timeout=30_000)
    mama.chod("nastavenia")
    mama.tl(re.compile("^Napíš nám Máš novú odpoveď"), presne=False).click()
    mama.s.get_by_text("Ďakujem, opravím to vo verzii 0.1.2.").wait_for()
    mama.fot(str(s.priecinok / "n-moje-odkazy.png"))
    s.over(mama.s.get_by_role("heading", level=2).first.inner_text() == "Moje odkazy" and "Ďakujem" in mama.s.locator(".stranka li").first.inner_text(), "na druhý deň svieti bodka a nová odpoveď je hneď hore")
    cakaj(lambda: mama.s.locator("nav .bodka").count() == 0, "bodka po prečítaní zmizne")
    cakaj(lambda: server("sqlSchranky", "odkazy", "SELECT id FROM odkazy WHERE odpoved IS NOT NULL") == [], "prevzatá odpoveď zmizne zo servera")
    s.ok("po prečítaní bodka zhasne a odpoveď na serveri už nie je")
    server("posunHodiny", 0)
    s.bez_chyb()

    # Aplikácia sa neotvorila: „Napísať o tom“ odošle odkaz aj bez jadra.
    mama.zatvor()
    pokaz = "const o = IDBFactory.prototype.open; let n = 0; IDBFactory.prototype.open = function (...a) { if (n++ < 1) throw new DOMException('KANARIK', 'UnknownError'); return o.apply(this, a) }"
    mama.otvor("/licencie.txt")
    mama.ctx.add_init_script(pokaz)
    mama.s.goto(WEB + "/#/poznamky")
    mama.s.get_by_text("Nepodarilo sa. Skús to znova.").first.wait_for()
    mama.tl("Napísať o tom").click()
    okno(mama).get_by_label("Čo sa stalo a čo sa malo stať?").fill("Aplikácia sa neotvorila.")
    chyby = okno(mama).locator("pre.udaje").inner_text().split("\n")[-1]
    s.over("UnknownError" in chyby and "KANARIK" not in chyby, f"v údajoch je kód chyby bez jej textu ({chyby})")
    mama.fot(str(s.priecinok / "n-napisat-o-tom.png"))
    okno(mama).get_by_role("button", name="Odoslať").click()
    mama.s.get_by_text("Odoslané. Ďakujeme.").wait_for()
    autor.tl("Pozrieť nové").click()
    autor.tl(re.compile("Aplikácia sa neotvorila"), presne=False).wait_for()
    s.ok("odkaz z chybovej obrazovky prišiel, hoci sa jadro neotvorilo")
    # Zahltenie: celá skupina naraz, ostatné skupiny ostanú.
    s.over(autor.tl("Zmazať všetky").count() == 1, "hromadné mazanie je len pri skupine s viacerými odkazmi")
    autor.tl("Zmazať všetky").click()
    okno(autor).get_by_role("heading", name="Zmazať naraz 2 odkazy?").wait_for()
    autor.fot(str(s.priecinok / "n-zmazat-vsetky.png"))
    okno(autor).get_by_role("button", name="Zmazať všetky").click()
    autor.s.get_by_role("heading", name="Chyby").wait_for(state="detached")
    s.over(autor.s.get_by_role("heading", name="Vybavené").count() == 1 and autor.s.get_by_role("heading", name="Čo doplniť").count() == 1 and len(server("sqlSchranky", "odkazy", "SELECT id FROM odkazy")) == 1, "autor zmazal všetky chyby naraz aj zo servera, vybavená pochvala a ostatné správy ostali")
    mama.tl("Skúsiť znova").click()
    mama.s.get_by_role("heading", name="Poznámky", exact=True).wait_for()
    mama.chod("nastavenia")
    mama.tl(re.compile("^Napíš nám"), presne=False).click()
    mama.s.get_by_text("Aplikácia sa neotvorila.").wait_for()
    s.ok("po odoslaní sa aplikácia dá otvoriť a odkaz je v „Moje odkazy“")


# Slovo na dvoch riadkoch a čo trčí do strany. Názvy vecí a poznámok sú cudzí text, tie sa zlomiť smú.
VELKE_PISMO = r"""() => {
  const koren = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body
  const v = []
  if (document.documentElement.scrollWidth > innerWidth + 1) v.push('stránka trčí do strany')
  for (const p of koren.querySelectorAll('.posun, .stranka, .telo, main'))
    if (p.checkVisibility() && p.scrollWidth > p.clientWidth + 1) v.push(`treba posúvať do strany: ${p.className.split(' ')[0]}`)
  for (const e of koren.querySelectorAll('button, a, h1, h2, h3, label, legend, b')) {
    if (!e.checkVisibility() || e.closest('.len-citacka, .preskoc, [data-poznamka], .vec')) continue
    const texty = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    for (let n; (n = texty.nextNode()); ) {
      if (n.parentElement.closest('svg, .len-citacka, textarea, select')) continue
      for (const m of n.data.matchAll(/[\p{L}\p{N}]{2,}/gu)) {
        const r = document.createRange()
        r.setStart(n, m.index)
        r.setEnd(n, m.index + m[0].length)
        if (new Set([...r.getClientRects()].filter((q) => q.width > 0.5).map((q) => Math.round(q.top / 6))).size > 1) v.push(`zlomené slovo: ${m[0]}`)
      }
    }
  }
  return [...new Set(v)]
}"""
VETA = {"sk": "budúci piatok o piatej zubár", "cs": "příští pátek v pět zubař", "en": "next Friday at 5 dentist", "de": "nächsten Freitag um fünf Zahnarzt", "ru": "в следующую пятницу в пять врач"}
JAZYKY = {"sk": "Slovenčina", "cs": "Čeština", "en": "English", "de": "Deutsch", "ru": "Русский"}


def skuska_r(s: Skuska) -> None:
    """Dvojnásobné písmo na telefóne: v piatich jazykoch nič netrčí do strany a žiadne slovo sa neláme uprostred."""
    z = s.nove("babka").otvor()
    z.ctx.new_cdp_session(z.s).send("Page.setFontSizes", {"fontSizes": {"standard": 32, "fixed": 26}})
    zle: list[str] = []
    dialog = lambda: z.s.get_by_role("dialog")  # noqa: E731

    def pozri(kde: str) -> None:
        for sirka in (390, 360, 320):
            z.s.set_viewport_size({"width": sirka, "height": 844})
            z.s.wait_for_timeout(120)
            zle.extend(f"{kde}, {sirka} bodov: {x}" for x in z.s.evaluate(VELKE_PISMO))

    def okno_a_spat(kde: str) -> None:
        dialog().wait_for()
        pozri(kde)
        z.s.keyboard.press("Escape")
        dialog().wait_for(state="detached")

    for j in JAZYKY:
        z.s.evaluate("(j) => localStorage.setItem('poznamkovnik-vzhlad', JSON.stringify({ jazyk: j }))", j)
        z.s.reload()
        z.s.locator(".tlacidla .velke").wait_for()
        pozri(f"{j} prvé spustenie")
        z.s.locator(".tlacidla .tiche").click()
        z.s.locator(".volba").first.wait_for()
        pozri(f"{j} čie je zariadenie")
        z.s.locator(".volba").last.click()
        z.s.locator("textarea").wait_for()
        pozri(f"{j} obnova kódom")
    s.over(zle == [], "prvé spustenie: " + ("všetko sa zmestí" if not zle else "; ".join(zle)))

    z.s.evaluate("localStorage.clear()")
    z.s.reload()
    z.zacni()

    def prepni_jazyk(j: str, meno: str) -> None:
        z.s.evaluate("location.hash = '#/nastavenia'")
        z.s.get_by_role("radio", name=meno, exact=True).check(force=True)
        cakaj(lambda: z.s.evaluate("document.documentElement.lang") == j, f"jazyk {j}")

    for j, meno in JAZYKY.items():
        prepni_jazyk(j, meno)
        z.s.evaluate("location.hash = '#/prehlad'")
        z.s.locator(".stlpce .riadok").last.wait_for()
        pozri(f"{j} prázdny prehľad")
    prepni_jazyk("sk", "Slovenčina")
    # Karta „Nové“ u toho, kto Poznámkovník používal už predtým.
    z.s.evaluate("localStorage.removeItem('poznamkovnik-start')")
    z.s.evaluate("location.hash = '#/poznamky'")
    z.s.reload()
    z.s.get_by_role("heading", name="Poznámky", exact=True).wait_for()
    for j, meno in JAZYKY.items():
        prepni_jazyk(j, meno)
        z.s.evaluate("location.hash = '#/poznamky'")
        z.s.locator("aside .tiche").wait_for()
        pozri(f"{j} karta Nové")
    prepni_jazyk("sk", "Slovenčina")
    z.s.evaluate("location.hash = '#/poznamky'")
    z.s.locator("aside .tiche").click()
    z.rychly_zapis("Recept na koláč\n2 vajcia")
    z.otvor_poznamku("Recept na koláč")
    z.tl("Pripnúť navrch").click()
    z.zavri_poznamku()
    # Najširšie, čo môže stáť na okraji: dátum a čas s „PM“.
    medzera = """(cas) => {
      const r = document.querySelector('[data-poznamka]')
      r.querySelector('time').firstChild.data = cas
      return r.querySelector('.nazov').getBoundingClientRect().left - r.querySelector('time').getBoundingClientRect().right
    }"""
    for sirka in (390, 320):
        z.s.set_viewport_size({"width": sirka, "height": 844})
        zle.extend(f"{sirka} bodov, {cas}: {m:.0f}" for cas in ("28. 12.", "10:00 PM") if (m := z.s.evaluate(medzera, cas)) < 4)
    s.over(zle == [], "čas pri poznámke neprejde cez jej názov" + ("" if not zle else ": " + "; ".join(zle)))
    z.chod("nakupy")
    z.pridaj_vec("Mlieko 2 l", "Chlieb")
    z.odskrtni("Chlieb")
    z.chod("pripomienky")
    z.pripomen("dnes 23:59 zavolať opravárovi")
    z.pripomen("každý prvý pondelok 18:00 krúžok")
    z.s.locator("label").filter(has_text="Termíny").click()
    z.s.get_by_label("Nový termín").locator("visible=true").fill("Technická kontrola o 3 dni")
    z.s.keyboard.press("Enter")
    z.chod("dni")
    for r in ("Katka, sestra, 12. 3. 1985", "výročie svadby 3. 12. 2001"):
        z.zapis_den(r)
    z.clovek("Katka")
    z.s.get_by_label("Nápad na darček", exact=True).fill("teplé papuče 25 €")
    z.s.keyboard.press("Enter")
    z.s.locator(".darcek").wait_for()
    z.spat()
    z.tl("Naplánovať darčeky").click()
    dialog().get_by_label("Rozpočet").fill("1250")
    dialog().get_by_role("button", name="Uložiť").click()
    z.s.locator(".suhrn").wait_for()
    plan = z.s.evaluate("location.hash")
    for j, meno in JAZYKY.items():
        prepni_jazyk(j, meno)
        z.s.evaluate("location.hash = '#/dni'")
        z.s.locator(".dni [data-osoba]").wait_for()
        pozri(f"{j} dôležité dni")
        z.s.locator(".dni .uzke textarea").fill("Eva, 24. 12. 1966" if j != "en" else "Eva, 24 December 1966")
        z.s.locator(".stitky button").first.wait_for()
        pozri(f"{j} štítky človeka")
        z.s.locator(".stitky button").first.click()
        okno_a_spat(f"{j} nový človek")
        z.s.locator(".dni .uzke textarea").fill("")
        z.s.locator(".dni [data-druh=vyrocie]").click()
        okno_a_spat(f"{j} výročie")
        z.s.locator(".dni header button").last.click()
        z.s.get_by_role("menuitem").first.click()
        okno_a_spat(f"{j} upozornenia pre všetkých")
        z.s.locator(".dni [data-osoba]").click()
        z.s.locator(".darcek").wait_for()
        pozri(f"{j} človek")
        z.s.locator(".darcek .otvor").click()
        okno_a_spat(f"{j} darček")
        z.s.evaluate("(p) => (location.hash = p)", plan)
        z.s.locator(".suhrn").wait_for()
        pozri(f"{j} plán darčekov")
        z.s.locator(".posun > .tl").click()
        okno_a_spat(f"{j} úprava plánu")
    prepni_jazyk("sk", "Slovenčina")
    z.s.evaluate("location.hash = '#/napady'")
    z.zapis_napad("Bylinky na balkóne")
    z.s.evaluate("location.hash = '#/nastavenia'")
    for j, meno in JAZYKY.items():
        prepni_jazyk(j, meno)
        pozri(f"{j} nastavenia")
        z.s.evaluate("location.hash = '#/prehlad'")
        z.s.locator(".stlpce .vec").first.wait_for()
        pozri(f"{j} prehľad")
        z.s.locator(".uprava").click()
        z.s.get_by_role("dialog").locator(".tlacidla .tl").first.click()
        dialog().last.locator("input").wait_for()
        pozri(f"{j} výber obce")
        z.s.keyboard.press("Escape")
        cakaj(lambda: dialog().count() == 1, "okno obce zatvorené", 5)
        okno_a_spat(f"{j} úprava prehľadu")
        z.s.evaluate("location.hash = '#/nastavenia'")
        z.s.locator("button.zmazat").click()
        okno_a_spat(f"{j} zmazanie účtu")
        z.s.evaluate("location.hash = '#/poznamky'")
        z.s.locator("aside .neskor").wait_for()
        pozri(f"{j} poznámky s pripomienkou kódu")
        z.s.locator(".zapisat").click()
        dialog().locator("textarea").fill(VETA[j])
        dialog().locator(".stitky button").first.wait_for()
        pozri(f"{j} rýchly zápis so štítkami")
        dialog().locator(".mikrofon button").click()
        dialog().locator(".navod").wait_for()
        dialog().locator(".ciele > .tiche").click()
        cakaj(lambda: dialog().count() == 2 and dialog().last.locator("[data-doplnit]").count() > 0, "doplniť do poznámky", 5)
        pozri(f"{j} doplniť do poznámky")
        z.s.keyboard.press("Escape")
        cakaj(lambda: dialog().count() == 1, "doplnenie zatvorené", 5)
        dialog().locator("textarea").fill("")
        okno_a_spat(f"{j} rýchly zápis s návodom na diktovanie")
        z.s.evaluate("location.hash = '#/napady'")
        z.s.locator("[data-napad]").first.wait_for()
        z.s.locator(".napady .uzke textarea").fill("bylinky")
        z.s.locator(".podobne").locator("visible=true").wait_for()
        pozri(f"{j} nápady")
        z.s.locator(".napady .uzke textarea").fill("")
        z.s.locator("[data-napad]").first.click()
        okno_a_spat(f"{j} nápad")
        z.s.evaluate("location.hash = '#/nakupy'")
        z.s.locator(".kupene-hlava").wait_for()
        pozri(f"{j} nákup")
        z.s.evaluate("location.hash = '#/nastenka'")
        z.s.locator(".posun section ol").wait_for()
        pozri(f"{j} prázdna nástenka")
        z.s.locator(".hore .hlavne").click()
        okno_a_spat(f"{j} nová kartička")
        z.s.evaluate("location.hash = '#/nakupy'")
        z.s.locator(".kupene-hlava").wait_for()
        z.s.evaluate(PRENOS, ["paste", "#obsah", [], {"text/plain": VETA[j]}])
        dialog().locator("[data-kam]").first.wait_for()
        okno_a_spat(f"{j} Kam to dáme?")
        z.s.locator(".toast .zavri").last.click()
        z.s.locator(".vec .tl-ikona").first.click()
        okno_a_spat(f"{j} úprava veci")
        z.s.locator(".stav-zoznamu .tl").click()
        z.s.locator(".obchod .posledne").wait_for()
        pozri(f"{j} v obchode")
        z.s.evaluate("location.hash = '#/pripomienky'")
        z.s.locator(".uloha .tl-ikona").first.wait_for()
        pozri(f"{j} pripomienky")
        z.s.locator(".uloha .tl-ikona").first.click()
        okno_a_spat(f"{j} odloženie")
        z.s.locator(".uloha .otvor").first.click()
        okno_a_spat(f"{j} podrobnosti pripomienky")
        z.s.locator(".pripomienky .uzke textarea").fill(VETA[j])
        z.s.locator(".stitky button").first.wait_for()
        pozri(f"{j} štítky zápisu")
        z.s.locator(".pripomienky .uzke textarea").fill("")
        z.s.evaluate("location.hash = '#/pripomienky/terminy'")
        z.s.locator(".ostava").first.wait_for()
        pozri(f"{j} termíny")
        z.s.locator(".uloha .otvor").first.click()
        okno_a_spat(f"{j} podrobnosti termínu")
        z.s.evaluate("location.hash = '#/nastavenia'")
        z.s.locator(".lista button").first.click()
        okno_a_spat(f"{j} úprava lišty")
        z.s.evaluate("location.hash = '#/rodina'")
        z.s.locator("#zachranny-kod").wait_for()
        pozri(f"{j} rodina")
        z.s.evaluate("location.hash = '#/rodina/kod'")
        okno_a_spat(f"{j} záchranný kód")
    z.fot(str(s.priecinok / "r-posledna.png"))

    # Oznam leží nad koncom zoznamu; posledný riadok sa musí dať vysunúť nad neho.
    z.s.evaluate("location.hash = '#/nastavenia'")
    z.s.get_by_role("radio", name="Slovenčina", exact=True).check(force=True)
    volne = """() => {
      const p = [...document.querySelectorAll('.posun')].find((x) => x.checkVisibility())
      p.scrollTop = p.scrollHeight
      const riadok = [...p.querySelectorAll('.vec, [data-poznamka]')].at(-1).getBoundingClientRect()
      return Math.round(document.querySelector('.toast').getBoundingClientRect().top - riadok.bottom)
    }"""
    for pismo in (16, 32):
        z.ctx.new_cdp_session(z.s).send("Page.setFontSizes", {"fontSizes": {"standard": pismo, "fixed": pismo - 3}})
        z.chod("nakupy")
        z.pridaj_vec(*(f"vec {pismo} {i}" for i in range(12)))
        z.s.locator(".toast").first.wait_for()
        cakaj(lambda: z.s.evaluate(volne) >= 0, f"nákup, písmo {pismo}: posledná vec nad oznamom", 5)
        z.s.get_by_role("button", name="Zmazať kúpené").click()
        z.s.get_by_text(re.compile("^Zmazan")).wait_for()
        cakaj(lambda: z.s.evaluate(volne) >= 0, f"nákup, písmo {pismo}: posledná vec nad dvoma oznamami", 5)
        z.odskrtni("Mlieko" if pismo == 16 else "Vec 16 0")
        z.chod("poznamky")
        for i in range(6):
            z.rychly_zapis(f"Poznámka {pismo} {i}")
        cakaj(lambda: z.s.evaluate(volne) >= 0, f"poznámky, písmo {pismo}: posledná poznámka nad oznamom", 5)
    s.ok("oznam neprekáža: posledný riadok sa dá vysunúť nad neho aj pri dvoch oznamoch a veľkom písme")
    s.over(zle == [], "poznámky, nákup, rodina, nastavenia a okná: " + ("všetko sa zmestí" if not zle else "; ".join(zle)))
    s.bez_chyb()


# Náhrada obalu pre Android: úschova a zdieľaný text prežijú zatvorenie aplikácie.
OBAL_ANDROID = """{
  const spatne = new Map()
  const prijemcovia = new Map()
  let cislo = 0
  let poradie = 0
  window.zdielaj = (text) => {
    localStorage.setItem('obal-zdielane', text)
    for (const f of prijemcovia.values()) f({ index: poradie, message: {} })
    poradie++
  }
  const PRIKAZY = {
    informacie: () => ({ zariadenie: 'Telefón' }),
    uschova_uloz: ({ nazov, bajty }) => (localStorage.setItem('obal-' + nazov, bajty), {}),
    uschova_nacitaj: ({ nazov }) => ({ bajty: localStorage.getItem('obal-' + nazov) ?? undefined }),
    uschova_zmaz: ({ nazov }) => (localStorage.removeItem('obal-' + nazov), {}),
    vezmi_zdielane: () => {
      const text = localStorage.getItem('obal-zdielane')
      localStorage.removeItem('obal-zdielane')
      return text === null ? {} : { zdielane: { nazov: '', text } }
    },
    register_listener: ({ event, handler }) => (event === 'zdielane' && prijemcovia.set(handler.id, spatne.get(handler.id)), {}),
  }
  window.__TAURI_INTERNALS__ = {
    transformCallback: (f) => (spatne.set(++cislo, f), cislo),
    unregisterCallback: (id) => (spatne.delete(id), prijemcovia.delete(id)),
    invoke: async (co, udaje) => PRIKAZY[co.split('|')[1]]?.(udaje) ?? {},
  }
}"""


def skuska_u(s: Skuska) -> None:
    """Prvé otvorenie na pomalom internete: účet a písanie nečakajú na celú knižnicu a pád uprostred nič nestratí."""
    zdrz = lambda: ovladaj("podrz", pripona=".wasm", ako="caka")  # noqa: E731
    pusti = lambda: ovladaj("podrz")  # noqa: E731
    pisanie = lambda z: z.s.get_by_role("textbox", name="Čo si chceš zapísať?")  # noqa: E731
    ulozene = lambda z: z.s.get_by_text("Text je uložený v tomto zariadení")  # noqa: E731

    zdrz()
    a = s.nove("pomaly").otvor()
    a.tl("Začať písať").click()
    a.s.get_by_role("heading", name="Môžeš už písať").wait_for()
    s.ok("uvítanie aj písanie sú na obrazovke, kým sa knižnica ešte len sťahuje")
    tajomstva = a.tajomstva()
    s.over("zariadenie./koren" in tajomstva and "zachranny-kod" in tajomstva, "účet je v zariadení celý, aj so záchranným kódom")
    s.over(a.databaza("dokumenty") == [], "a žiadny dokument ešte nevznikol")

    # Zápis do úložiska sa zdrží: obrazovka nesmie tvrdiť, že je uložené.
    a.s.evaluate("() => { const p = IDBObjectStore.prototype; window.__put = p.put; p.put = function () { throw new DOMException('plné', 'QuotaExceededError') } }")
    pisanie(a).fill("Doktor v utorok o 9")
    a.s.get_by_text("Poznámku sa nepodarilo uložiť").wait_for()
    s.over(ulozene(a).count() == 0, "keď zápis zlyhá, obrazovka to povie a netvrdí, že je uložené")
    a.s.evaluate("() => { IDBObjectStore.prototype.put = window.__put }")
    pisanie(a).fill("Doktor v utorok o 9\nvziať kartičku")
    ulozene(a).wait_for()
    a.zabi()
    s.ok("vybitá batéria hneď po „Text je uložený“, kým sa ešte sťahuje")

    a.otvor()
    cakaj(lambda: pisanie(a).count() == 1 and pisanie(a).input_value() == "Doktor v utorok o 9\nvziať kartičku", "rozpísaný text po páde")
    s.over({k: v for k, v in a.tajomstva().items() if v == tajomstva.get(k)} == tajomstva, "po páde je tu ten istý účet aj text")
    pusti()
    a.s.get_by_text("Všetko je stiahnuté").wait_for()
    a.tl("Uložiť ako poznámku").click()
    a.ma_poznamku("Doktor v utorok o 9")
    s.over(len(a.poznamky()) == 1, "po stiahnutí je z textu jedna poznámka")
    a.vsetko_odoslane()
    a.chod("rodina")
    a.tl("Ukázať kód").click()
    kod = precitaj_kod(a)
    novy = s.nove("novy").otvor()
    obnov(novy, kod)
    novy.ma_poznamku("Doktor v utorok o 9")
    s.ok("záchranný kód takto založeného účtu platí na inom zariadení")

    # Výpadok uprostred sťahovania, zavretie bez uloženia, a človek, ktorý nič nenapíše.
    ovladaj("podrz", pripona=".wasm", ako="zlyha")
    b = s.nove("vypadok").otvor()
    b.tl("Začať písať").click()
    b.s.get_by_text("Sťahovanie sa prerušilo").wait_for()
    pisanie(b).fill("Lístky na vlak")
    ulozene(b).wait_for()
    b.zatvor()
    pusti()
    b.otvor()
    okno = b.s.get_by_role("dialog").get_by_label("Čo si chceš zapísať?")
    cakaj(lambda: okno.count() == 1 and okno.input_value() == "Lístky na vlak", "text v rýchlom zápise")
    b.uloz_zapis()
    b.ma_poznamku("Lístky na vlak")
    b.obnov_stranku()
    b.ma_poznamku("Lístky na vlak")
    s.over(b.s.get_by_role("dialog").count() == 0, "po výpadku a zavretí text pokračuje v rýchlom zápise a uloží sa raz")

    zdrz()
    c = s.nove("prazdny").otvor()
    c.tl("Začať písať").click()
    pisanie(c).wait_for()
    pusti()
    c.s.get_by_role("heading", name="Poznámky", exact=True).wait_for()
    s.over(c.s.get_by_role("dialog").count() == 0, "kto nič nenapísal, sa do aplikácie dostane sám")

    # Android: text z prvého zápisu čaká a aplikácia sa nabudúce otvorí zdieľaním z inej aplikácie. Obal tu zastupuje náhrada.
    def telefon(cesta: str) -> None:
        d.otvor("/licencie.txt")
        d.ctx.add_init_script(OBAL_ANDROID)
        d.s.goto(WEB + cesta)

    zdielaj = lambda text: d.s.evaluate("(text) => window.zdielaj(text)", text)  # noqa: E731
    zdrz()
    d = s.nove("android")
    telefon("/")
    d.tl("Začať písať").click()
    pisanie(d).fill("Zavolať lekárovi 14:30")
    ulozene(d).wait_for()
    d.s.evaluate("localStorage.setItem('obal-zdielane', 'recept.example/babovka')")
    d.zatvor()
    pusti()
    telefon("/")
    okno = lambda: d.s.get_by_role("dialog").get_by_label("Čo si chceš zapísať?")  # noqa: E731
    uprav = d.s.get_by_role("dialog").get_by_role("button", name="Upraviť text")
    uprav.click()
    cakaj(lambda: okno().count() == 1 and okno().input_value() == "Zavolať lekárovi 14:30\nrecept.example/babovka", "oba texty v rýchlom zápise")
    zdielaj("recept.example/kolac")
    uprav.click()
    vsetko = "Zavolať lekárovi 14:30\nrecept.example/babovka\nrecept.example/kolac"
    cakaj(lambda: okno().count() == 1 and okno().input_value() == vsetko, "ďalší zdieľaný text sa v otvorenom okne pridá")
    d.s.wait_for_timeout(600)
    d.zatvor()
    telefon("/")
    d.s.get_by_role("button", name="Zapísať").first.click()
    cakaj(lambda: okno().count() == 1 and okno().input_value() == vsetko, "všetko v okne aj po novom otvorení")
    s.ok("zdieľaný text neprepíše, čo človek napísal pri prvom otvorení, ani čo je v otvorenom okne")
    s.bez_chyb()


# ───────── s) Zaškrtávací zoznam písaný na telefóne ─────────


def skuska_s(s: Skuska) -> None:
    """Enter a mazanie v zozname na Androide, iPhone a počítači: čo človek napísal, je v poznámke aj po otvorení."""
    # Editor sa na telefónoch správa inak podľa toho, ako sa prehliadač ohlási; klávesy a zmeny stránky robí Chrome.
    iphone = """
      Object.defineProperty(navigator, 'vendor', { get: () => 'Apple Computer, Inc.' })
      Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' })
    """
    # Klávesnica telefónu neposiela Backspace ako kláves, len ako úpravu textu.
    zmaz_znak = """() => {
      const e = document.querySelector('.telo-poznamky')
      if (e.dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteContentBackward', cancelable: true, bubbles: true }))) document.execCommand('delete')
    }"""
    riadky = "e => [...e.children].map((b) => `${b.className || 'text'}: ${b.innerText.replaceAll('\\n', '|')}`)"
    for meno in ("android", "iphone", "pocitac"):
        z = s.nove(meno, telefon=meno != "pocitac").otvor("/licencie.txt")
        if meno == "iphone":
            z.ctx.add_init_script(iphone)
        z.s.goto(WEB)
        z.zacni()
        z.rychly_zapis("Zbaliť\nstan")
        z.otvor_poznamku("Zbaliť")
        z.editor().click()
        z.s.keyboard.press("Control+End")
        z.tl("Zaškrtávanie").click()
        for vec in ("spacák", "mapa", "baterka"):
            z.s.keyboard.press("Enter")
            z.s.keyboard.type(vec, delay=20)
            cakaj(lambda: z.editor().evaluate(riadky)[-1] == f"uloha: {vec}", f"{meno}: nový riadok na zaškrtnutie „{vec}“", 5)
        # Prázdny riadok zoznam ukončí; mazanie na začiatku riadka zruší len jeho štvorček.
        z.s.keyboard.press("Enter")
        z.s.keyboard.press("Enter")
        z.s.keyboard.type("Odchod o šiestej", delay=20)
        z.s.keyboard.press("ArrowUp")
        z.s.keyboard.press("Home")
        time.sleep(0.3)  # editor sa o novom mieste kurzora dozvie až od prehliadača
        z.s.keyboard.press("Backspace") if meno == "pocitac" else z.s.evaluate(zmaz_znak)
        ma_byt = ["uloha: stan", "uloha: spacák", "uloha: mapa", "text: baterka", "text: Odchod o šiestej"]
        cakaj(lambda: z.editor().evaluate(riadky) == ma_byt, f"{meno}: zoznam na obrazovke", 5)
        z.zavri_poznamku()
        z.otvor_poznamku("Zbaliť")
        cakaj(lambda: z.editor().evaluate(riadky) == ma_byt, f"{meno}: zoznam po otvorení", 5)
        s.ok(f"{meno}: každý riadok zoznamu je v poznámke aj po zatvorení a otvorení")
        z.zatvor()
    s.bez_chyb()


# ───────── t) Očami človeka ─────────


def skuska_t(s: Skuska) -> None:
    """Celé príbehy tak, ako ich prejde rodina: napísané sa neschová, pozvaný trafí k spoločnému nákupu, v obchode sa vie, čo pribudlo."""
    tukni = "addEventListener('click', (e) => e.isTrusted && (window.tuknuti = (window.tuknuti ?? 0) + 1), true)"

    def pocitaj(z: Zariadenie) -> None:
        z.s.evaluate(tukni)

    def najviac(z: Zariadenie, kolko: int, co: str) -> None:
        n = z.s.evaluate("window.tuknuti ?? 0")
        s.over(n <= kolko, f"{co}: {n} ťuknutí (najviac {kolko})")
        z.s.evaluate("window.tuknuti = 0")

    # Odkaz otvorený v prehliadači: presné kroky, a kým aplikácia nie je na ploche, nezačne sa.
    odkaz = s.nove("odkaz", plocha=False).otvor("/")
    cakaj(lambda: odkaz.tl("Pridať na plochu").count() == 1, "ponuka prehliadača", 40)
    s.over(odkaz.tl("Začať písať").count() == 0, "prehliadač aplikáciu uzná za inštalovateľnú a prvé otvorenie odkazu ukáže jedno veľké tlačidlo")
    odkaz.ctx.add_init_script("addEventListener('beforeinstallprompt', (e) => e.isTrusted && e.stopImmediatePropagation())")
    odkaz.s.reload()
    cakaj(lambda: "Najprv si ho pridaj na plochu" in odkaz.text(), "výzva na pridanie na plochu")
    cakaj(lambda: "Ťukni na tri bodky" in odkaz.text(), "kroky")
    s.over("Ťukni na tri bodky (⋮) vpravo vedľa adresy." in odkaz.text() and "otvor Poznámkovník ikonou na ploche" in odkaz.text(), "kde prehliadač vlastné okno neponúkne, sú tam presné kroky")
    s.over(odkaz.tl("Začať písať").count() == 0 and odkaz.tl("Už Poznámkovník používam").count() == 0, "bez pridania na plochu sa začať nedá")
    ponuka = "(v) => dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => { window.pytal = (window.pytal ?? 0) + 1 }, userChoice: Promise.resolve({ outcome: v }) }))"
    odkaz.s.evaluate(ponuka, "dismissed")
    odkaz.tl("Pridať na plochu").click()
    cakaj(lambda: "Ťukni na tri bodky" in odkaz.text() and odkaz.tl("Začať písať").count() == 0, "po odmietnutí ostáva výzva")
    odkaz.s.evaluate(ponuka, "accepted")
    odkaz.tl("Pridať na plochu").click()
    cakaj(lambda: "Hotovo, teraz ho otvor z plochy" in odkaz.text() and odkaz.tl("Začať písať").count() == 0, "po pridaní")
    s.over(odkaz.s.evaluate("window.pytal") == 2, "jedno ťuknutie otvorí okno prehliadača a po pridaní aplikácia pošle človeka na plochu")
    # Pohodlný človek kartu nezavrie; aplikácia z plochy napriek tomu nesmie hlásiť, že už beží inde.
    ikona = odkaz.ctx.new_page()
    ikona.add_init_script(PLOCHA)
    ikona.goto(WEB)
    ikona.get_by_role("button", name="Začať písať").wait_for()
    s.ok("aplikácia z plochy sa otvorí, aj keď karta s výzvou ostala otvorená")
    odkaz.zatvor()
    # Ten istý profil otvorený z plochy a potom znova z odkazu: k svojim poznámkam sa človek dostane vždy.
    odkaz.plocha = True
    odkaz.otvor().zacni()
    odkaz.rychly_zapis("Z plochy")
    odkaz.zatvor()
    odkaz.plocha = False
    odkaz.otvor()
    cakaj(lambda: odkaz.poznamky() == ["Z plochy"], "poznámky v prehliadači")
    s.ok("kto už poznámky má, dostane sa k nim aj cez odkaz v prehliadači")
    odkaz.zatvor()

    # Rýchly zápis: okno sa dá zavrieť štyrmi spôsobmi a text vždy ostane medzi poznámkami, práve raz.
    mama = s.nove("mama").otvor()
    pocitaj(mama)
    mama.zacni()
    spat = lambda: mama.s.evaluate("history.back()")  # noqa: E731
    vedla = lambda: mama.s.mouse.click(200, 60)  # noqa: E731
    for i, zavri in enumerate((vedla, mama.zavri_okno, spat, lambda: mama.s.keyboard.press("Escape"))):
        mama.s.locator(".zapisat").tap()
        mama.s.keyboard.type(f"Kľúče visia na klinci {i}")
        zavri()
        mama.s.get_by_label("Čo si chceš zapísať?").wait_for(state="hidden")
        cakaj(lambda: len(mama.poznamky()) == i + 1, f"poznámka po zavretí okna {i}", 5)
        if i == 0:
            najviac(mama, 3, "od prvého spustenia po prvú poznámku")
    mama.s.locator(".zapisat").tap()
    s.over(mama.s.get_by_label("Čo si chceš zapísať?").input_value() == "", "zavreté okno zápisu text uloží ako poznámku a ďalší zápis je prázdny")
    mama.zavri_okno()
    s.over(len(mama.poznamky()) == 4, "prázdne okno poznámku nezaloží")
    mama.s.locator(".zapisat").tap()
    mama.s.keyboard.type("Dvakrát ťuknuté")
    # Kým sa načítajú ciele zápisu, je v okne náhradné tlačidlo; skript by ťukol na to, ktoré sa práve vymieňa.
    mama.s.get_by_role("dialog").get_by_role("radio").first.wait_for()
    mama.s.locator("dialog .hlavne").evaluate("(t) => { t.click(); t.click() }")
    mama.ma_poznamku("Dvakrát ťuknuté")
    time.sleep(0.5)
    s.over(len(mama.poznamky()) == 5, "dvojité ťuknutie na Uložiť nezaloží dve poznámky")

    # Zmazaná poznámka: nad „je v koši“ nesvieti starší oznam a po návrate z koša oznam o koši zmizne.
    mama.otvor_poznamku("Dvakrát ťuknuté")
    mama.menu("Zmazať")
    mama.s.locator(".toast").filter(has_text="v koši").wait_for()
    s.over(mama.s.locator(".toast").count() == 1, "po zmazaní svieti jediný oznam, ten o koši")
    mama.menu("Kôš")
    mama.tl("Obnoviť: Dvakrát ťuknuté").click()
    cakaj(lambda: mama.s.locator(".toast").all_inner_texts() and not any("v koši" in t for t in mama.s.locator(".toast").all_inner_texts()), "oznam o koši po obnovení", 5)
    s.ok("po obnovení z koša už nič netvrdí, že poznámka je v koši")
    mama.spat()

    # Pozvaný člen: na úvode nájde vetu, ktorú mu povie mama, a skončí pri spoločnom nákupe.
    mama.chod("nakupy")
    mama.tl("Nakupovať s rodinou").click()
    zaloz_rodinu(mama, "Mama", "Doma")
    mama.chod("nakupy")
    mama.pridaj_vec("mlieko", "chlieb", "jablká", "syr")
    otec = s.nove("otec").otvor()
    pocitaj(otec)
    otec.tl("Pridávam sa k rodine").tap()
    otec.s.get_by_label("Ako ťa má rodina vidieť?").fill("Otec")
    otec.tl("Pokračovať").tap()
    mama.ukaz_kod("clen")
    veta = mama.s.get_by_role("dialog").inner_text().replace("\u00a0", " ")
    s.over("„Pridávam sa k rodine“" in veta and mama.tl("Poslať adresu").count() == 1, "pokyn pre nového člena má presne meno tlačidla z úvodu a dá sa mu poslať adresa aplikácie")
    mama.tl("Poslať adresu").click()
    mama.s.get_by_text("Adresa je skopírovaná").wait_for()
    s.over("http://localhost:1/" in mama.s.evaluate("navigator.clipboard.readText()"), "adresa vedie na stránku, z ktorej sa aplikácia inštaluje")
    otec.nastav_kameru(mama)
    otec.tl("Nasnímať kód").tap()
    vymen_cisla(mama, otec)
    cakaj(lambda: "#/nakupy" in otec.s.url and len(otec.veci()) == 4, "otec hneď pri spoločnom nákupe", 40)
    najviac(otec, 5, "pridanie sa k rodine až po spoločný nákup, bez písania mena a čísel")

    # Kto poznámku vidí, je napísané pri nej; dá sa to zmeniť aj vziať späť.
    mama.chod("poznamky")
    mama.otvor_poznamku("klinci 0")
    komu = mama.s.locator("button.komu")
    s.over(komu.inner_text().strip() == "Len ja", "pri vlastnej poznámke je napísané, že ju vidím len ja")
    komu.click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Celá rodina").click()
    cakaj(lambda: komu.inner_text().strip() == "Vidí rodina", "poznámku vidí rodina")
    otec.ma_poznamku("klinci 0")
    mama.s.locator(".toast").filter(has_text="vidí rodina").get_by_role("button").first.click()
    cakaj(lambda: komu.inner_text().strip() == "Len ja", "poznámka znova len moja")
    cakaj(lambda: not any("klinci 0" in p for p in otec.poznamky()), "poznámka u otca zmizla", 40)
    mama.zavri_poznamku()
    # Zoznam sa po zavretí poznámky ešte vykresľuje; dvakrát však nesmie byť ani potom.
    mama.ma_poznamku("klinci 0")
    mama.s.wait_for_timeout(1_500)
    kolko = sum("klinci 0" in p for p in mama.poznamky())
    s.over(kolko == 1, f"ukázanie rodine sa dá jedným ťuknutím vziať späť a poznámka je stále jedna (v zozname {kolko}×)")

    # Pod fotkou je jedna veta o tom, kto ju uvidí a kde ostáva väčšia; podrobne to skúša časť foto.
    from PIL import Image

    blok = s.priecinok / "blok.png"
    Image.new("RGB", (800, 600), (80, 120, 90)).save(blok)
    mama.otvor_poznamku("klinci 1")
    mama.s.locator("input[type=file]").first.set_input_files(str(blok))
    mama.s.locator(".fotky img").wait_for(timeout=30_000)
    mama.menu("Ukázať rodine")
    mama.vidi("Vidí rodina")
    mama.s.get_by_text("Rodina uvidí zmenšenú fotku. Väčšia ostáva len v tomto zariadení.").wait_for()
    mama.zavri_poznamku()
    otec.ma_poznamku("klinci 1")
    otec.otvor_poznamku("klinci 1")
    otec.s.locator(".fotky img").wait_for(timeout=40_000)
    s.over([p.replace("\u00a0", " ") for p in otec.s.locator(".detail .fotky p").all_inner_texts()] == ["Toto je zmenšená fotka. Väčšia je v zariadení, kde vznikla."], "kto fotku dostal, vidí ju a má pod ňou napísané, čo to je")
    otec.zavri_poznamku()

    # Dve časti obchodu: „späť“ patrí tomu, kto odškrtol, a pribudnutá vec sa ohlási.
    for z in (mama, otec):
        z.chod("nakupy")
        z.tl("Ísť nakupovať").click()
    otec.odskrtni("Mlieko")
    cakaj(lambda: "Mlieko" not in [v for v, k in mama.vsetky_veci() if not k], "mama vidí mlieko v košíku")
    s.over(mama.s.locator(".posledne").count() == 0, "mame sa neponúka vrátiť to, čo vzal otec")
    mama.odskrtni("Chlieb")
    cakaj(lambda: "Chlieb" not in [v for v, k in otec.vsetky_veci() if not k], "otec vidí chlieb v košíku")
    s.over(otec.s.locator(".posledne span").inner_text() == "Kúpené: Mlieko", "otcovi ostáva na vrátenie jeho vlastná vec")
    mama.tl("Hotovo").click()
    mama.pridaj_vec("banány")
    otec.s.get_by_text("Pribudlo: Banány").wait_for()
    s.over(mama.s.get_by_text("Pribudlo:").count() == 0, "kto je v obchode, dozvie sa, čo mu doma pripísali")
    otec.s.locator(".posledne button").click()
    cakaj(lambda: "Mlieko" in [v for v, k in mama.vsetky_veci() if not k], "mlieko vrátené na zoznam")
    time.sleep(0.5)
    s.over(otec.s.get_by_text("Pribudlo: Mlieko").count() == 0, "vlastné vrátenie sa ako novinka neohlási")

    # Návrhy: čo kúpila mama, ponúkne aj otcovi, hoci to nikdy nenapísal a zo zoznamu to už zmizlo.
    mama.pridaj_vec("kvasnice")
    mama.odskrtni("Kvasnice")
    otec.tl("Hotovo").click()
    cakaj(lambda: otec.veci().get("Kvasnice") is True, "kúpené kvasnice u otca")
    time.sleep(2.5)
    mama.tl(re.compile("kúpené$")).click()
    cakaj(lambda: "Kvasnice" not in otec.veci(), "vyčistený zoznam")
    otec.s.get_by_role("textbox", name="Pridať na zoznam").locator("visible=true").first.click()
    cakaj(lambda: "Kvasnice" in otec.s.locator(".navrhy button:visible").all_inner_texts(), "návrh z toho, čo kupuje rodina", 5)
    s.ok("návrhy ponúkajú aj to, čo kupujú ostatní")

    # Telefón aplikáciu vo vrecku ukončí: po otvorení je človek zase v obchode, po „Hotovo“ už nie.
    otec.pridaj_vec("rožky")
    otec.s.evaluate("document.activeElement.blur()")
    otec.tl("Ísť nakupovať").click()
    otec.s.locator(".obchod").wait_for()
    otec.zatvor()
    otec.otvor("/")
    otec.s.locator(".obchod").wait_for()
    s.over(otec.s.get_by_role("heading", level=1).inner_text() == "Nákup", "aplikácia ukončená uprostred nákupu sa otvorí zase v obchode")
    otec.tl("Hotovo").click()
    otec.s.locator(".nakupy").wait_for()
    otec.zatvor()
    otec.otvor("/")
    otec.s.get_by_role("heading", name="Prehľad", exact=True).wait_for()
    s.ok("po skončenom nákupe sa aplikácia otvára zase Prehľadom")

    # Kto si z druhého zoznamu odskočí k poznámkam, vráti sa k nemu.
    otec.chod("nakupy")
    otec.tl("Nový zoznam").click()
    otec.s.get_by_role("dialog").get_by_label("Názov", exact=True).fill("Drogéria")
    otec.tl("Uložiť").click()
    otec.s.get_by_role("heading", name="Drogéria", exact=True).wait_for()
    otec.chod("poznamky")
    otec.chod("nakupy")
    s.over(otec.s.locator("h1:visible").inner_text() == "Drogéria", "Nákupy sa otvoria na zozname, ktorý bol naposledy otvorený")

    # Odpisovanie záchranného kódu z papiera.
    novy = s.nove("novy").otvor()
    novy.tl("Už Poznámkovník používam").click()
    novy.tl(re.compile("^Mám záchranný kód"), presne=False).click()
    pole = novy.s.get_by_label("Záchranný kód")
    pole.click()
    novy.s.keyboard.type("abcd efgh1")
    s.over(pole.input_value() == "abcd-efgh-1" and novy.s.get_by_text("Napísané: 9 z 32 znakov").count() == 1, "kód sa delí po štyroch a je vidieť, koľko ešte chýba")
    s.bez_chyb()


# ───────── w) Pripomienka pre druhého ─────────


def skuska_w(s: Skuska) -> None:
    """Mama pridelí pripomienku otcovi: otec ju dostane, vezme si ju a vybaví, mama vidí každý krok. Upozornenie počká, kým človek dopíše."""
    mama = ucet(s, "mama")
    mama.chod("pripomienky")
    mama.s.get_by_text("Napíš, čo a kedy").wait_for()
    s.ok("prázdna obrazovka povie, čo urobiť")
    pole = mama.s.get_by_label("Nová pripomienka").locator("visible=true")
    pole.fill("zajtra 7:00 zobrať kostým")
    stitky = mama.s.locator(".stitky")
    cakaj(lambda: "zajtra" in stitky.inner_text() and "7:00" in stitky.inner_text(), "štítky ešte pred uložením", 5)
    s.over("Komu" not in stitky.inner_text() and mama.s.locator(".uloha").count() == 0, "kým človek neťukne, nič sa neuloží a kto nemá rodinu, o „Komu“ nič nevidí")
    mama.pripomen("zajtra 7:00 zobrať kostým")
    cakaj(lambda: mama.ulohy() == {"Zajtra": ["Zobrať kostým"]}, "pripomienka medzi zajtrajšími", 5)
    zaciatok = time.monotonic()
    mama.s.get_by_text("len keď je otvorený").wait_for()
    s.zmeraj("veta o upozorneniach po prvej pripomienke", time.monotonic() - zaciatok)
    s.ok("pri prvej pripomienke je napísané, že pri zavretej aplikácii nič nepríde")
    s.over(mama.tl("Zapnúť upozornenia").count() == 0 and mama.dorucenie("Zobrať kostým") == "server", "kým ich server nedoručuje, nikto nič neponúka a pri pripomienke je pravda")
    mama.fot(str(s.priecinok / "w-prva.png"))
    mama.tl("Rozumiem").click()
    mama.uloha("Zobrať kostým").locator(".otvor").click()
    s.over(mama.s.get_by_role("group", name="Komu").count() == 0, "ani v podrobnostiach nie je „Komu“")
    mama.zavri_okno()

    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    mama.chod("pripomienky")
    mama.pripomen("zajtra o pol ôsmej kúpiť chlieb")
    mama.uloha("Kúpiť chlieb").locator(".otvor").click()
    mama.s.get_by_role("dialog").locator("label").filter(has_text="Otec").click()
    mama.fot(str(s.priecinok / "w-komu.png"))
    s.over("ostatným môže telefón zazvoniť aj tak" in mama.s.get_by_role("group", name="Komu").inner_text().replace("\u00a0", " "), "pri „Komu“ je pravda aj o veci, ktorú medzitým niekto vybaví")
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    cakaj(lambda: "Otec: zatiaľ nevidené" in mama.uloha("Kúpiť chlieb").inner_text(), "stav pridelenia", 10)
    s.ok("mama pridelila pripomienku a vidí, že ju otec ešte nevidel")

    otec.s.locator(".toast").filter(has_text="Od: Mama: Kúpiť chlieb").wait_for(timeout=40_000)
    otec.s.locator("nav .bodka").first.wait_for()
    otec.fot(str(s.priecinok / "w-pridelene.png"))
    s.ok("otec sa o nej dozvie, nech je na ktorejkoľvek obrazovke, a na lište svieti bodka")
    s.over("Otec: zatiaľ nevidené" in mama.uloha("Kúpiť chlieb").inner_text(), "samotné doručenie ešte neznamená videné")
    otec.chod("pripomienky")
    u = otec.uloha("Kúpiť chlieb")
    cakaj(lambda: "Od: Mama" in u.inner_text().replace("\u00a0", " ") and u.get_by_role("button", name="Hotovo").count() == 1, "kto ju poslal a tlačidlá", 10)
    s.over(otec.ulohy() == {"Zajtra": ["Kúpiť chlieb"]}, "otec vidí len pridelenú, mamina vlastná pripomienka ostala jej")
    cakaj(lambda: "Otec: videné" in mama.uloha("Kúpiť chlieb").inner_text(), "mama vidí, že ju otec videl", 40)
    otec.fot(str(s.priecinok / "w-otec.png"))
    u.get_by_role("button", name="Beriem").click()
    cakaj(lambda: "Berie to Otec" in mama.uloha("Kúpiť chlieb").inner_text(), "mama vidí, že to otec berie", 40)
    u.get_by_role("checkbox").click()
    cakaj(lambda: otec.ulohy() == {"Vybavené": ["Kúpiť chlieb"]}, "u otca vybavené", 5)
    cakaj(lambda: mama.ulohy().get("Vybavené") == ["Kúpiť chlieb"] and "Vybavené: Otec" in mama.uloha("Kúpiť chlieb").inner_text(), "u mamy vybavené", 40)
    s.ok("videné, „Beriem“ aj „Hotovo“ vidí mama bez toho, aby čokoľvek otvorila")
    otec.s.locator(".toast .akcia").click()
    cakaj(lambda: mama.ulohy().get("Zajtra") == ["Zobrať kostým", "Kúpiť chlieb"], "vrátený krok u mamy", 40)
    s.ok("vybavenie sa dá jedným ťuknutím vrátiť a vráti sa u oboch")

    # Upozornenie v otvorenej aplikácii. V noci by ho odložili tiché hodiny, preto sa najprv vypnú.
    mama.menu("Tiché hodiny")
    mama.s.get_by_role("switch", name="Neruší ma v noci").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    mama.pripomen("o 1 minútu vypnúť rúru")
    zaciatok = time.monotonic()
    cakaj(lambda: "Vypnúť rúru" in str(mama.ulohy()), "pripomienka o minútu", 5)
    mama.chod("nakupy")
    vec = mama.s.get_by_role("textbox", name="Pridať na zoznam").locator("visible=true").first
    pruh = mama.s.locator(".pruh")
    while time.monotonic() - zaciatok < 130:
        vec.press_sequentially("a")
        s_pruhom = pruh.count()
        if s_pruhom or mama.s.evaluate("new Date().getSeconds()") == 8 and time.monotonic() - zaciatok > 62:
            break
        time.sleep(0.7)
    s.over(pruh.count() == 0, "kým človek píše, upozornenie počká")
    vec.fill("")
    pruh.wait_for(timeout=30_000)
    s.over("Vypnúť rúru" in pruh.inner_text(), "keď dopísal, ukáže sa pruh s pripomienkou")
    prekryte = mama.s.evaluate("""() => {
      const p = document.querySelector('.pruh').getBoundingClientRect()
      return [...document.querySelectorAll('h1, .pole-pridat, .posun')].filter((e) => e.checkVisibility()).some((e) => { const r = e.getBoundingClientRect(); return r.top < p.bottom && r.bottom > p.top })
    }""")
    s.over(not prekryte, "pruh obsah odsunie, nič neprekryje")
    mama.fot(str(s.priecinok / "w-pruh.png"))
    pruh.get_by_role("button", name="Odložiť").click()
    mama.s.get_by_role("dialog").get_by_role("button", name=re.compile("^O hodinu")).click()
    pruh.wait_for(state="detached")
    mama.s.locator(".toast").filter(has_text="Odložené na").wait_for()
    s.ok("odloženie priamo z pruhu dvoma ťuknutiami")
    s.over(otec.s.locator(".pruh").count() == 0, "otca mamina vlastná pripomienka neruší")
    s.bez_chyb()


# ───────── x) Lišta s Viac a zápis jedným riadkom ─────────

# Klávesnica telefónu zmenší len viditeľnú časť stránky; Chrome bez obrazovky ju nemá.
KLAVESNICA = "(h) => { Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => h ?? innerHeight }); visualViewport.dispatchEvent(new Event('resize')) }"


def skuska_x(s: Skuska) -> None:
    """Lišta s najviac štyrmi časťami a „Viac“, zápis jedným riadkom, pripomienka z poznámky a zo zoznamu, zmeškané po návrate."""
    # Pevná hodina: v noci by „o 5 minút“ prešlo cez polnoc a „každý deň 9:00“ by bolo ešte dnes.
    z = ucet(s, "babka", hodiny=f"{time.strftime('%Y-%m-%d')}T14:00:00+01:00")
    lista = lambda: z.s.evaluate("[...document.querySelectorAll('nav .polozka')].filter((p) => p.checkVisibility()).map((p) => p.querySelector('.nazov').innerText)")  # noqa: E731
    s.over(lista() == ["Prehľad", "Poznámky", "Nákupy", "Pripomienky", "Viac"], "na telefóne sú štyri časti a Viac")
    z.chod("nastavenia")
    s.over(z.s.locator("nav [aria-current]").locator("visible=true").inner_text().strip() == "Viac", "na obrazovke spod „Viac“ je na lište vyznačené Viac")
    z.tl("Upraviť lištu").click()
    for _ in range(11):
        z.tl("Nastavenia vyššie").click()
    for modul in ("Nákupy", "Pripomienky", "Nástenka", "Dôležité dni", "Recepty", "Rozpočet", "Nápady", "Oddych"):
        z.s.get_by_role("switch", name=modul).click()
    z.fot(str(s.priecinok / "x-lista.png"))
    z.s.get_by_role("dialog").get_by_role("button", name="Hotovo").click()
    cakaj(lambda: lista() == ["Nastavenia", "Prehľad", "Poznámky", "Rodina"], "nové poradie bez vypnutých", 5)
    z.s.wait_for_timeout(1000)  # Zmenu vidno hneď, zápis na disk dobieha za ňou (U29).
    z.s.reload()
    z.s.locator("nav").wait_for()
    cakaj(lambda: lista() == ["Nastavenia", "Prehľad", "Poznámky", "Rodina"], "poradie po obnovení", 10)
    s.ok("poradie aj vypnutý modul ostanú po obnovení; keď sa všetko zmestí, Viac tam nie je")
    z.s.set_viewport_size({"width": 1200, "height": 850})
    s.over(lista() == ["Nastavenia", "Prehľad", "Poznámky", "Rodina"], "na počítači je v paneli všetko zapnuté a žiadne Viac")
    z.s.set_viewport_size({"width": 390, "height": 844})
    z.chod("nastavenia")
    z.tl("Upraviť lištu").click()
    for modul in ("Nákupy", "Pripomienky", "Dôležité dni", "Recepty"):
        z.s.get_by_role("switch", name=modul).click()
    z.s.get_by_role("dialog").get_by_role("button", name="Hotovo").click()

    # Zápis jedným riadkom.
    z.chod("pripomienky")
    z.pripomen("zubár zajtra o piatej")
    cakaj(lambda: "17:00" in z.uloha("Zubár").inner_text(), "zubár o 17:00", 5)
    s.ok("„o piatej“ je bez otázky poobede")
    oznam = z.s.locator(".toast").filter(has_text="Pripomenie sa")
    oznam.wait_for()
    z.s.get_by_label("Nová pripomienka").locator("visible=true").fill("zajtra 7:00 zobrať kostým")
    z.s.locator(".stitky").locator("visible=true").wait_for()
    z.ctx.clock.run_for(400)
    z.fot(str(s.priecinok / "x-zapis.png"))
    s.over(oznam.count() == 0 and not z.s.evaluate("""() => {
      const t = document.querySelector('.toast')?.getBoundingClientRect()
      return t && [...document.querySelectorAll('.stitky, .pole-pridat')].filter((e) => e.checkVisibility()).some((e) => { const r = e.getBoundingClientRect(); return r.top < t.bottom && r.bottom > t.top })
    }"""), "len čo človek píše ďalšiu, oznam o uloženej pripomienke uvoľní miesto štítkom")
    z.s.get_by_label("Nová pripomienka").locator("visible=true").fill("")
    z.chod("nastavenia")
    z.s.get_by_role("radio", name="5:00 PM").check(force=True)
    z.fot(str(s.priecinok / "x-hodiny.png"))
    z.chod("pripomienky")
    s.over("5:00 PM" in z.uloha("Zubár").inner_text().replace("\u202f", " "), "v Nastaveniach sa dá zvoliť aj 5:00 PM")
    z.chod("nastavenia")
    z.s.get_by_role("radio", name="17:00").check(force=True)
    z.chod("pripomienky")
    z.pripomen("kúpiť známky")
    okno = z.s.get_by_role("dialog")
    okno.wait_for()
    okno.get_by_role("button", name="Uložiť").click()
    okno.get_by_role("alert").wait_for()
    okno.get_by_role("button", name="Zajtra", exact=True).click()
    okno.get_by_role("button", name="Uložiť").click()
    cakaj(lambda: "Kúpiť známky" in z.ulohy().get("Zajtra", []), "známky zajtra", 5)
    # Pole sa vyčistí až po trvalom uložení, zoznam vec ukáže o chvíľu skôr.
    cakaj(lambda: z.s.get_by_label("Nová pripomienka").locator("visible=true").input_value() == "", "prázdne pole po uložení", 5)
    s.ok("bez dňa sa okno opýta kedy; potom je pole prázdne")
    z.pripomen("každý deň 9:00 lieky")
    cakaj(lambda: z.uloha("Lieky").count() == 1, "opakovaná pripomienka", 5)
    pred = z.uloha("Lieky").inner_text()
    s.over("každý deň" in pred, "pri opakovanej je napísané, ako často")
    z.uloha("Lieky").get_by_role("checkbox").evaluate("(t) => { t.click(); t.click() }")
    z.ctx.clock.run_for(600)
    cakaj(lambda: z.uloha("Lieky").inner_text() != pred, "opakovaná sa posunie", 5)
    z.s.locator(".toast").filter(has_text="Najbližšie").get_by_role("button", name="Vrátiť").click()
    cakaj(lambda: z.uloha("Lieky").inner_text() == pred, "vrátený krok", 5)
    s.ok("vybavená opakovaná sa posunie na ďalší deň, dvojité ťuknutie len raz, a dá sa vrátiť")

    # Termíny.
    z.s.locator("label").filter(has_text="Termíny").click()
    pole = z.s.get_by_label("Nový termín").locator("visible=true")
    pole.fill("STK o 10 dní")
    cakaj(lambda: "STK" in z.s.locator(".stitky").inner_text(), "druh termínu podľa názvu", 5)
    pole.press("Enter")
    cakaj(lambda: "o 10 dní" in z.uloha("STK").inner_text().replace("\u00a0", " ") and "Iné" not in z.uloha("STK").inner_text(), "termín s ostávajúcimi dňami", 5)
    s.over(list(z.ulohy()) == ["Do 30 dní"], "termín je v skupine Do 30 dní a dni sú napísané slovom")

    # Z poznámky a zo zoznamu; pripomienka ich otvorí.
    z.chod("poznamky")
    z.s.locator(".zapisat").click()
    z.s.get_by_label("Čo si chceš zapísať?").fill("Kúpiť sviečky")
    cakaj(lambda: z.navrh() == "Nákup", "návrh podľa slova kúpiť", 10)
    z.s.get_by_label("Čo si chceš zapísať?").fill("Zavolať Eve pozajtra 16:30")
    cakaj(lambda: z.navrh() == "Pripomienka", "návrh podľa dňa", 5)
    s.ok("rýchly zápis bez času pripomienku nenavrhne, s časom áno")
    z.tl("Zmeniť: 16:30").click()
    druhe = z.s.get_by_role("dialog").last
    cakaj(lambda: druhe.get_by_label("Čo treba pripomenúť").input_value() == "Zavolať Eve", "vyplnené okno", 5)
    z.fot(str(s.priecinok / "x-rychly-zapis.png"))
    druhe.get_by_role("button", name="Uložiť", exact=True).click()
    z.s.get_by_role("dialog").first.wait_for(state="detached")
    s.over(z.poznamky() == [], "z jedného riadka s časom je pripomienka, nie aj poznámka")
    z.rychly_zapis("Recept na koláč\n2 vajcia")
    z.otvor_poznamku("Recept na koláč")
    z.menu("Pripomenúť")
    okno.get_by_role("button", name="Zajtra", exact=True).click()
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    z.zavri_poznamku()
    z.chod("nakupy")
    z.menu("Pripomenúť")
    okno.get_by_role("button", name="Dnes", exact=True).click()
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    z.chod("pripomienky")
    z.s.locator("label").filter(has_text="Pripomienky").click()
    z.uloha("Nákup").locator(".otvor").click()
    okno.get_by_role("button", name="Nákup", exact=True).click()
    cakaj(lambda: "#/nakupy/" in z.s.url, "pripomienka otvorí zoznam", 5)
    z.chod("pripomienky")
    z.uloha("Recept na koláč").locator(".otvor").click()
    with z.s.expect_download() as d:
        okno.get_by_role("button", name="Pridať do kalendára").click()
    ics = Path(d.value.path()).read_text()
    s.over("SUMMARY:Recept na koláč" in ics and "BEGIN:VALARM" in ics and d.value.suggested_filename == "recept-na-kolac.ics", "pripomienka sa dá uložiť pre kalendár aj s upozornením")
    okno.get_by_role("button", name="Recept na koláč", exact=True).click()
    z.editor().wait_for()
    s.ok("pripomienka otvorí svoju poznámku aj zoznam")
    z.zavri_poznamku()

    # Klávesnica na malom telefóne: oznam o pridaní nezakryje zoznam ani pole.
    z.s.set_viewport_size({"width": 360, "height": 600})
    z.chod("nakupy")
    vec = z.s.get_by_role("textbox", name="Pridať na zoznam").locator("visible=true").first
    vec.click()
    z.s.evaluate(KLAVESNICA, 340)
    z.pridaj_vec("mlieko", "chlieb", "syr")
    z.s.locator(".toast").filter(has_text="Pridané 3 veci").wait_for()
    z.ctx.clock.run_for(400)
    prekryva = z.s.evaluate("""() => {
      const t = document.querySelector('.toast').getBoundingClientRect()
      return [...document.querySelectorAll('.harok, .stav-zoznamu, .uzke')].filter((e) => e.checkVisibility()).filter((e) => e.getBoundingClientRect().top < t.bottom).map((e) => e.className)
    }""")
    z.fot(str(s.priecinok / "x-klavesnica.png"))
    s.over(prekryva == [], "pri otvorenej klávesnici je oznam hore a zoznam aj pole ostanú voľné")
    z.s.evaluate(KLAVESNICA, None)
    z.s.set_viewport_size({"width": 390, "height": 844})

    # Telefón spal: po návrate je z toho, čo medzitým malo zaznieť, jeden súhrn.
    z.chod("pripomienky")
    z.menu("Tiché hodiny")
    z.s.get_by_role("switch", name="Neruší ma v noci").click()
    okno.get_by_role("button", name="Uložiť").click()
    z.pripomen("o 5 minút zaliať kvety")
    z.pripomen("o 6 minút vyvetrať")
    cakaj(lambda: z.uloha("Vyvetrať").count() == 1, "dve pripomienky", 5)
    z.chod("poznamky")
    z.ctx.clock.fast_forward(40 * MINUTA)
    z.s.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    z.ctx.clock.run_for(3000)
    pruh = z.s.locator(".pruh")
    pruh.filter(has_text="Zmeškané 2 pripomienky").wait_for(timeout=20_000)
    z.fot(str(s.priecinok / "x-zmeskane.png"))
    pruh.get_by_role("button", name="Ukázať").click()
    cakaj(lambda: z.ulohy().get("Zmeškané") == ["Zaliať kvety", "Vyvetrať"], "zmeškané navrchu", 10)
    s.over(pruh.count() == 0, "po návrate jeden súhrn „Zmeškané“, ukáže ich na zozname a zmizne")

    # Aj v obchode, kde ponuka novej verzie čaká.
    z.pripomen("o 5 minút ísť po deti")
    cakaj(lambda: z.uloha("Ísť po deti").count() == 1, "pripomienka pred nákupom", 5)
    z.chod("nakupy")
    z.tl("Ísť nakupovať").click()
    z.s.locator(".obchod").wait_for()
    z.ctx.clock.fast_forward(5 * MINUTA)
    z.ctx.clock.run_for(3000)
    pruh.filter(has_text="Ísť po deti").wait_for(timeout=20_000)
    z.fot(str(s.priecinok / "x-obchod.png"))
    pruh.get_by_role("button", name="Hotovo").click()
    z.s.locator(".toast").filter(has_text="Vybavené: Ísť po deti").wait_for()
    pruh.wait_for(state="detached")
    z.s.locator(".obchod").get_by_role("button", name="Hotovo").click()
    z.chod("pripomienky")
    cakaj(lambda: "Ísť po deti" in z.ulohy().get("Vybavené", []), "vybavená z pruhu", 5)
    s.ok("pripomienka zaznie aj v obchode a dá sa tam vybaviť")
    s.bez_chyb()


# ───────── y) Upozornenie do zavretej aplikácie ─────────


def skuska_y(s: Skuska) -> None:
    """Počítač zapíše pripomienku, zavretý telefón na ňu upozorní; server ani služba prehliadača nevedia, o čo ide."""
    ovladaj("novy", nastavenia={"UPOZORNENIA": "zapnute"})
    telefon = s.nove("telefon", push=True).otvor()
    telefon.zacni()
    telefon.chod("pripomienky")
    # V noci by upozornenie odložili tiché hodiny.
    telefon.menu("Tiché hodiny")
    telefon.s.get_by_role("switch", name="Neruší ma v noci").click()
    telefon.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    otazok = lambda: telefon.s.evaluate("Number(localStorage.getItem('skuska-otazok'))")  # noqa: E731
    s.over(telefon.tl("Zapnúť upozornenia").count() == 0, "kto pripomienku nemá, tomu nikto upozornenia neponúka")
    telefon.pripomen("zajtra 7:00 zobrať kostým")
    zapnut = telefon.tl("Zapnúť upozornenia")
    zapnut.wait_for(timeout=30_000)
    telefon.fot(str(s.priecinok / "y-ponuka.png"))
    s.over(telefon.dorucenie("Zobrať kostým") == "nezapnute" and otazok() == 0, "pri prvej pripomienke to ponúkne, ale prehliadač sa bez ťuknutia na nič neopýta")
    zapnut.click()
    zapnut.wait_for(state="detached")
    cakaj(lambda: telefon.dorucenie("Zobrať kostým") == "pride", "server má pripomienku pripravenú", 30, 1)
    telefon.uloha("Zobrať kostým").locator(".otvor").click()
    telefon.s.get_by_text("Príde, aj keď je aplikácia zavretá.").wait_for()
    telefon.fot(str(s.priecinok / "y-pride.png"))
    telefon.zavri_okno()
    s.over(otazok() == 1, "po ťuknutí sa opýta raz a pri pripomienke je pravda: príde, aj keď je aplikácia zavretá")

    pocitac = s.nove("pocitac", telefon=False).otvor()
    pripoj_zariadenie(telefon, pocitac)
    r = telefon.priestory()["sukromny"]
    telefon.odloz()
    pocitac.chod("pripomienky")
    pocitac.pripomen("o 2 minúty vypnúť rúru")
    adresa = telefon.odber["adresa"]
    na_serveri = lambda: list(json.loads(server("sql", r, "SELECT CAST(v AS TEXT) h FROM meta WHERE k = 'budiky'")[0]["h"])["zariadenia"].values())  # noqa: E731
    ulozene = cakaj(lambda: [z for z in na_serveri() if z.get("odber", {}).get("adresa") == adresa and len(z["budiky"]) == 2], "balík od počítača na serveri", 60, 1)
    vsetko = json.dumps(ulozene).encode() + b"".join(base64.b64decode(b["balik"] + "==", altchars=b"-_") for b in ulozene[0]["budiky"])
    kluce = [telefon.odber["p256dh"], telefon.odber["auth"]]
    s.over(not any(x in vsetko for x in ("rúru".encode(), "kostým".encode(), *[k[:20].encode() for k in kluce], *[base64.b64decode(k) for k in kluce])), "na serveri nie je názov ani kľúč, ktorým by sa dal obsah upozornenia prečítať")
    prislo = cakaj(lambda: ovladaj("prijate", adresa=adresa), "upozornenie u služby prehliadača", 150, 1)
    s.over(len(prislo) == 1 and prislo[0]["dlzka"] == 1126 and "rúru" not in json.dumps(prislo[0]["hlavicky"], ensure_ascii=False), "zavretý telefón dostal jedno upozornenie, dlhé ako každé iné")
    telefon.dostane(prislo[0]["text"])
    u = cakaj(telefon.upozornenia, "upozornenie na telefóne", 20)
    s.over(len(u) == 1 and u[0]["title"] == "Vypnúť rúru" and not u[0]["silent"], "na telefóne svieti „Vypnúť rúru“, hoci je aplikácia zavretá")

    telefon.vytiahni(u[0]["data"]["navigate"].removeprefix(WEB))
    pole = telefon.s.get_by_role("dialog").get_by_label("Čo treba pripomenúť")
    pole.wait_for()
    s.over(pole.input_value() == "Vypnúť rúru", "upozornenie otvorí rovno tú pripomienku")
    telefon.zavri_okno()
    telefon.chod("nakupy")
    time.sleep(4)
    s.over(telefon.s.locator(".pruh").count() == 0, "čo už telefón ukázal, aplikácia po otvorení nehlási druhý raz")
    telefon.dostane(prislo[0]["text"])
    cakaj(lambda: telefon.upozornenia()[0]["silent"], "druhé doručenie toho istého", 20)
    s.over(len(telefon.upozornenia()) == 1, "to isté doručené druhý raz nezazvoní a ostane jedno")
    telefon.chod("poznamky")
    telefon.tl("Zapísať").first.click()
    zapis = telefon.s.get_by_label("Čo si chceš zapísať?")
    zapis.fill("rozpísaná veta")
    telefon.skript("async () => { const [n] = await registration.getNotifications(); dispatchEvent(new NotificationEvent('notificationclick', { notification: n })) }")
    telefon.s.wait_for_timeout(2000)
    s.over(zapis.input_value() == "rozpísaná veta", "kto má otvorené okno, tomu ťuknutie nič rozpísané nezahodí")
    telefon.uloz_zapis()
    cakaj(lambda: telefon.s.get_by_role("dialog").count() == 1 and pole.input_value() == "Vypnúť rúru", "ťuknutie pri otvorenej aplikácii", 20)
    s.over(telefon.upozornenia() == [], "keď ho zavrie, aplikácia prejde na pripomienku a upozornenie zmizne")
    telefon.zavri_okno()

    telefon.chod("nastavenia")
    prepinac = telefon.s.get_by_role("switch", name="Upozorniť, aj keď je aplikácia zavretá")
    prepinac.scroll_into_view_if_needed()
    telefon.fot(str(s.priecinok / "y-nastavenia.png"))
    s.over(telefon.s.get_by_text("upozornenie môže prísť aj tak").count() == 1, "v Nastaveniach je pravda aj o pripomienke, ktorú medzitým vybavil niekto iný")
    prepinac.click()
    cakaj(lambda: adresa not in json.dumps(na_serveri()), "server na telefón zabudol", 30, 1)
    telefon.chod("pripomienky")
    s.over(telefon.dorucenie("Zobrať kostým") == "nezapnute" and telefon.s.evaluate("localStorage.getItem('skuska-odber')") is None, "po vypnutí v Nastaveniach server aj prehliadač na telefón zabudnú a aplikácia to povie")
    s.bez_chyb()


def skuska_y2(s: Skuska) -> None:
    """Zvonček nákupu: otvorená aplikácia povie, čo kto pridal, zavretý telefón zazvoní; server ani služba nevedia, čo pribudlo."""
    ovladaj("novy", nastavenia={"UPOZORNENIA": "zapnute"})
    mama = s.nove("mama", push=True).otvor()
    mama.zacni()
    mama.chod("pripomienky")
    # V noci by zvonenie odložili tiché hodiny.
    mama.menu("Tiché hodiny")
    mama.s.get_by_role("switch", name="Neruší ma v noci").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    # Obrazovka párovania sa ešte zatvára a má vlastné „Späť“.
    otec.s.get_by_role("navigation").get_by_role("link").first.wait_for()
    otec.chod("nakupy")
    otec.pridaj_vec("chlieb")
    mama.chod("nakupy")
    cakaj(lambda: "Chlieb" in mama.veci(), "prvá vec u mamy", 40)
    mama.s.wait_for_timeout(1_000)

    # Otvorená aplikácia na inej obrazovke.
    mama.chod("poznamky")
    otec.pridaj_vec("mlieko", "maslo", "vajcia", "syr")
    oznam = mama.s.locator(".toast").filter(has_text="Do nákupu pribudlo")
    oznam.wait_for(timeout=40_000)
    s.over("a ešte 1 (Otec)" in oznam.inner_text().replace("\u00a0", " "), "štyri veci naraz sú jeden oznam a je v ňom, kto ich pridal")
    lista = mama.s.get_by_role("navigation").get_by_role("link", name=re.compile("Nákupy"))
    s.over("4" in lista.inner_text() and "4 nové veci" in lista.text_content().replace("\u00a0", " "), "pri Nákupoch na lište svieti, koľko vecí je nových")
    mama.fot(str(s.priecinok / "y2-oznam.png"))
    s.over(otec.s.locator(".toast").filter(has_text="Do nákupu pribudlo").count() == 0, "kto vec pridal, tomu to nikto nehlási")
    oznam.get_by_role("button", name="Pozrieť").click()
    nove = lambda: sorted(mama.s.evaluate("[...document.querySelectorAll('.vec')].filter((v) => v.querySelector('.nova')).map((v) => v.querySelector('.nazov').textContent)"))  # noqa: E731
    cakaj(lambda: nove() == ["Maslo", "Mlieko", "Syr", "Vajcia"], "označené nové veci", 20)
    cakaj(lambda: "nové veci" not in lista.text_content(), "počet na lište zmizne", 10)
    s.ok("na zozname sú nové veci označené a počet na lište po pohľade zmizne")

    # Ponuka zapnúť upozornenia je až teraz, keď na niečo sú.
    zapnut = mama.tl("Zapnúť upozornenia")
    zapnut.wait_for()
    mama.fot(str(s.priecinok / "y2-ponuka.png"))
    s.over(mama.s.evaluate("Number(localStorage.getItem('skuska-otazok'))") == 0, "prehliadač sa bez ťuknutia na nič neopýta")
    zapnut.click()
    zapnut.wait_for(state="detached")
    adresa = mama.odber["adresa"]
    r = mama.priestory()["rodina"]
    zvonceky = lambda: [json.loads(x["h"]) for x in server("sql", r, "SELECT CAST(v AS TEXT) h FROM meta WHERE k LIKE 'zvoncek:%'")]  # noqa: E731
    moj = cakaj(lambda: [z for z in zvonceky() if z["adresa"] == adresa], "zvonček na serveri", 40, 1)[0]
    s.over(moj["opakovat"] is False and len(moj["okna"]) >= 30, "server má zvonček na mesiac dopredu; predvolene zvoní raz")

    # Zavretá aplikácia.
    mama.odloz()
    otec.pridaj_vec("horčica")
    otec.pridaj_vec("banány")
    prislo = cakaj(lambda: ovladaj("prijate", adresa=adresa), "zvonenie u služby prehliadača", 120, 1)
    time.sleep(3)
    prislo = ovladaj("prijate", adresa=adresa)
    s.over(len(prislo) == 1 and prislo[0]["dlzka"] == 1126 and prislo[0]["hlavicky"]["topic"] == moj["podpis"], "dve veci po sebe sú jedno zvonenie, dlhé ako každé iné upozornenie")
    vsetko = json.dumps(zvonceky()) + prislo[0]["text"]
    # Celé slová: v dlhých šifrovaných textoch sa štyri písmená za sebou nájdu aj náhodou.
    s.over(not re.search(r"\b(horčica|horcica|banány|otec)\b", vsetko.lower()), "čo pribudlo a kto to pridal, na serveri ani v upozornení nie je")
    mama.dostane(prislo[0]["text"])
    u = cakaj(mama.upozornenia, "upozornenie na telefóne", 20)
    s.over(len(u) == 1 and u[0]["title"] == "Nákup" and not u[0]["silent"], "zavretý telefón ukáže „Nákup“ a zapípa")
    mama.dostane(prislo[0]["text"])
    mama.s.wait_for_timeout(1_000)
    s.over(len(mama.upozornenia()) == 1 and not mama.upozornenia()[0]["silent"], "opakované zvonenie zapípa znova a na obrazovke ostane jedno")
    mama.vytiahni(u[0]["data"]["navigate"].removeprefix(WEB))
    cakaj(lambda: nove() == ["Banány", "Horčica"], "nové veci po otvorení", 40)
    cakaj(lambda: mama.upozornenia() == [], "upozornenie zhasne", 10)
    s.ok("ťuknutie otvorí nákup, nové veci sú označené a upozornenie zhasne")

    # Nastavenia tohto zariadenia.
    mama.chod("nastavenia")
    opakovat = mama.s.get_by_role("switch", name="Pripomínať každú polhodinu, kým zoznam neotvorím")
    opakovat.scroll_into_view_if_needed()
    s.over(opakovat.get_attribute("aria-checked") == "false" or not opakovat.is_checked(), "opakovanie je predvolene vypnuté")
    mama.fot(str(s.priecinok / "y2-nastavenia.png"))
    opakovat.click()
    cakaj(lambda: any(z["adresa"] == adresa and z["opakovat"] for z in zvonceky()), "opakovanie na serveri", 30, 1)
    mama.s.get_by_role("switch", name="Upozorniť na nové veci v nákupe").click()
    cakaj(lambda: not zvonceky(), "server na zvonček zabudol", 30, 1)
    s.ok("opakovanie aj vypnutie sa hneď prejavia na serveri")
    s.bez_chyb()


# Telefón s Androidom okolo stránky, ktorá beží na pozadí (Pozadie.kt): kľúče zo svojej úschovy jej prečíta a zapíše si, čo od neho chcela.
OBAL = """({ kluce, zaznelo, odskrtnute }) => {
  window.prikazy = []
  window.obal = { onmessage: null, postMessage(text) {
    const { id, prikaz, argumenty = {} } = JSON.parse(text)
    const ok = prikaz === 'uschova_nacitaj' ? (kluce[argumenty.nazov] ? { bajty: kluce[argumenty.nazov] } : {})
      : prikaz === 'budiky_stav' ? { povolenie: 'povolene', presne: true, obmedzene: false }
      : prikaz === 'budiky_zaznelo' ? zaznelo
      : prikaz === 'plocha_prevezmi' ? { veci: odskrtnute } : {}
    if (prikaz !== 'uschova_nacitaj') window.prikazy.push([prikaz, argumenty])
    setTimeout(() => window.obal.onmessage({ data: JSON.stringify({ id, ok }) }))
  } }
}"""


def skuska_y4(s: Skuska) -> None:
    """Krátke zobudenie telefónu s Androidom: bez otvorenia aplikácie sa dozvie, čo medzitým pridal a pridelil otec."""
    subprocess.run(["node", str(KOREN / "src-tauri/nastroje/web-pozadie.mjs"), SYNC, str(ZOSTAVA / "pozadie")], check=True, stdout=subprocess.DEVNULL)
    mama = ucet(s, "mama")
    mama.chod("pripomienky")
    # V noci by telefón mlčal.
    mama.menu("Tiché hodiny")
    mama.s.get_by_role("switch", name="Neruší ma v noci").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    tablet = s.nove("tablet", telefon=False).otvor()
    pripoj_zariadenie(mama, tablet)
    otec.s.get_by_role("navigation").get_by_role("link").first.wait_for()
    mama.chod("nakupy")
    mama.pridaj_vec("chlieb")
    mama.chod("pripomienky")
    mama.pripomen("zajtra 7:00 vyniesť smeti")
    mama.uloha("Vyniesť smeti").wait_for()
    otec.chod("nakupy")
    cakaj(lambda: "Chlieb" in otec.veci(), "vec u otca", 40)
    mama.vsetko_odoslane()

    # Úschova prehliadača je iná než v Androide, obsah majú rovnaký.
    kluce = mama.s.evaluate("""async () => {
      const db = await new Promise((s) => { const r = indexedDB.open('poznamkovnik'); r.onsuccess = () => s(r.result) })
      const slub = (r) => new Promise((s, z) => { r.onsuccess = () => s(r.result); r.onerror = () => z(r.error) })
      const o = db.transaction(['kluce']).objectStore('kluce')
      const [mena, h] = await Promise.all([slub(o.getAllKeys()), slub(o.getAll())])
      db.close()
      const von = {}
      for (const [i, m] of mena.entries()) {
        if (!String(m).startsWith('t:')) continue
        const b = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: h[i].iv, additionalData: new TextEncoder().encode('pn1-uschova|' + m.slice(2)) }, h[mena.indexOf('obal-v1')], h[i].data)
        von[m.slice(2)] = btoa(String.fromCharCode(...new Uint8Array(b)))
      }
      // Pomocný skript webu by namiesto stránky na pozadí podal aplikáciu; v Androide nie je.
      await Promise.all((await navigator.serviceWorker.getRegistrations()).map((r) => r.unregister()))
      return von
    }""")

    def zobud(zaznelo: dict | None = None, server_ide: bool = True, odskrtnute: list[dict] | None = None) -> tuple[dict, dict[str, dict]]:
        """Čo o sebe stránka povedala a posledné, čo telefónu odovzdala."""
        p = mama.ctx.new_page()
        mama._sleduj(p)
        p.add_init_script(f"({OBAL})({json.dumps({'kluce': kluce, 'zaznelo': zaznelo or {'udalosti': [], 'ukazane': []}, 'odskrtnute': odskrtnute or []})})")
        if not server_ide:
            # Spojenie, ktoré sa nenadviaže.
            p.add_init_script("window.WebSocket = class extends EventTarget { constructor() { super(); setTimeout(() => { for (const t of ['error', 'close']) { const e = new Event(t); this['on' + t]?.(e); this.dispatchEvent(e) } }, 50) } send() {} close() {} }")
            p.route(SYNC + "/**", lambda r: r.abort())
        p.goto(WEB + "/pozadie/pozadie.html")
        prikazy = lambda: p.evaluate("window.prikazy")  # noqa: E731
        cakaj(lambda: any(k == "hotovo" for k, _ in prikazy()), "zobudenie skončí", 45)
        v = dict(prikazy())
        v["prevzate"] = [x for k, a in prikazy() if k == "plocha_ukaz" for x in a["prevzate"]]
        p.close()
        return json.loads(v["hotovo"]["vysledok"]), v

    def nazvy(v: dict) -> list[str]:
        return [b["nadpis"] for b in json.loads(v["budiky_naplanuj"]["plan"])["budiky"]]

    # Aplikácia nebeží; otec medzitým nakupuje a prideľuje.
    mama.s.goto("about:blank")
    otec.pridaj_vec("mlieko 2 l")
    otec.chod("pripomienky")
    otec.pripomen("zajtra 8:00 zaplatiť krúžok")
    otec.uloha("Zaplatiť krúžok").locator(".otvor").click()
    okno = otec.s.get_by_role("dialog")
    okno.locator("label").filter(has_text="Mama").click()
    okno.get_by_role("button", name="Uložiť").click()
    otec.vsetko_odoslane()
    vysledok, v = zobud()
    s.over(vysledok["stav"] == "hotovo" and vysledok["aktualne"] == 2, f"telefón sa zobudil a dotiahol môj aj rodinný priestor: {vysledok}")
    plocha = json.loads(v["plocha_ukaz"]["obsah"])
    s.over([(x["nazov"], x["mnozstvo"].replace("\u00a0", " ")) for x in plocha["veci"]] == [("Chlieb", ""), ("Mlieko", "2 l")] and plocha["nadpis"] == "Nákup", f"na ploche je aj to, čo otec pridal medzitým: {plocha}")
    s.over(sorted(nazvy(v)) == ["Vyniesť smeti", "Zaplatiť krúžok"], "a telefón zazvoní aj na pripomienku, ktorú mame medzitým pridelil")
    hlasenia = {h["kluc"]: h for h in json.loads(v["budiky_ohlas"]["obsah"])["hlasenia"]}
    s.over(hlasenia["nakup"]["text"].replace("\u00a0", " ") == "Do nákupu pribudlo: Mlieko (Otec)" and hlasenia["nakup"]["kam"] == plocha["kam"] and (hlasenia["pridelene"]["nadpis"], hlasenia["pridelene"]["text"].replace("\u00a0", " ")) == ("Zaplatiť krúžok", "Od: Otec"), f"telefón povie, čo otec pridal a čo jej pridelil: {hlasenia}")
    s.over(not any(x in json.dumps([h["verejny"] for h in hlasenia.values()]) for x in ("Mlieko", "Otec", "krúžok")), "na zamknutej obrazovke so skrytým obsahom to nie je")
    s.over(not any(x in json.dumps(vysledok) for x in ("Mlieko", "Chlieb", "krúžok")), "do záznamov telefónu nejde nič z obsahu")

    # Čo človek urobil na upozornení bez aplikácie, sa dozvie aj jeho tablet.
    vynes = next(b for b in json.loads(v["budiky_naplanuj"]["plan"])["budiky"] if b["nadpis"] == "Vyniesť smeti")
    # Zajtra na poludnie, aby čas neposunuli tiché hodiny.
    dokedy = mama.s.evaluate("() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12).getTime() }")
    _, v = zobud({"udalosti": [{"cislo": 1, "druh": "odlozene", "kedy": int(time.time() * 1000), "kluce": vynes["kluce"], "zaznam": vynes["zaznam"], "dokedy": dokedy}], "ukazane": []})
    s.over("budiky_ohlas" not in v, "to isté druhý raz nepovie")
    s.over(v["budiky_naplanuj"]["potvrdene"] == 1 and any(b["nadpis"] == "Vyniesť smeti" and abs(b["kedy"] - dokedy) < 60_000 for b in json.loads(v["budiky_naplanuj"]["plan"])["budiky"]), "odloženie z upozornenia sa zapíše a telefón dostane nový čas")
    tablet.chod("pripomienky")
    cakaj(lambda: "12:00" in tablet.uloha("Vyniesť smeti").inner_text(), "nový čas na tablete", 30)

    # Bez internetu.
    vysledok, v = zobud(server_ide=False)
    s.over(vysledok["aktualne"] == 0 and [x["nazov"] for x in json.loads(v["plocha_ukaz"]["obsah"])["veci"]] == ["Chlieb", "Mlieko"] and "Zaplatiť krúžok" in nazvy(v), "bez internetu ostane na ploche aj v pláne to, čo v telefóne je")

    # Na ploche odškrtla chlieb; bez internetu sa to uloží v telefóne a otec sa to dozvie pri ďalšom zobudení.
    chlieb, mlieko = ({"id": x["id"], "podoba": x["podoba"], "kam": plocha["kam"]} for x in plocha["veci"])
    vysledok, v = zobud(server_ide=False, odskrtnute=[chlieb, {**mlieko, "podoba": 1}])
    s.over(vysledok["odskrtnute"] == 2 and v["prevzate"] == [chlieb["id"], mlieko["id"]] and [x["nazov"] for x in json.loads(v["plocha_ukaz"]["obsah"])["veci"]] == ["Mlieko"], f"čo mama odškrtla na ploche, je zapísané aj bez internetu; vec, ktorú medzitým niekto zmenil, ostala: {vysledok}")
    otec.chod("nakupy")
    s.over(otec.veci() == {"Chlieb": False, "Mlieko": False}, "otec o tom ešte nevie")
    # Telefón potvrdenie nedostal a pýta sa znova.
    zobud(odskrtnute=[chlieb])
    cakaj(lambda: otec.veci() == {"Chlieb": True, "Mlieko": False}, "odškrtnutie z plochy u otca", 40)
    s.ok("po zobudení s internetom to má aj otec")

    # Aplikácia po zobudeniach.
    mama.s.goto(WEB + "/#/nakupy")
    cakaj(lambda: mama.veci() == {"Chlieb": True, "Mlieko": False}, "zoznam po otvorení", 40)
    s.ok("aplikácia sa potom otvorí normálne a má všetko")
    s.bez_chyb()


def skuska_y3(s: Skuska) -> None:
    """Zvonček pridelenej pripomienky: otvorená aplikácia povie, čo a od koho, zavretý telefón zazvoní len tomu, komu vec patrí; server ani služba nevedia, čo to je."""
    ovladaj("novy", nastavenia={"UPOZORNENIA": "zapnute"})
    mama = s.nove("mama", push=True).otvor()
    mama.zacni()
    mama.chod("pripomienky")
    # V noci by zvonenie odložili tiché hodiny.
    mama.menu("Tiché hodiny")
    mama.s.get_by_role("switch", name="Neruší ma v noci").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec", push=True).otvor()
    pridaj_clena(mama, otec, "Otec")
    otec.s.get_by_role("navigation").get_by_role("link").first.wait_for()
    otec.chod("pripomienky")

    # Otvorená aplikácia na inej obrazovke. Prehliadač pustí zvuk, len keď sa človek stránky dotkol po tom, čo sa načítala
    # časť s upozorneniami; tá príde až chvíľu po otvorení, aby ho nezdržala.
    mama.chod("poznamky")
    mama.s.locator("main > .pruhy > .miesto").first.wait_for(state="attached", timeout=30_000)
    mama.s.wait_for_timeout(1_000)
    mama.s.get_by_role("heading", level=1).first.click()
    mama.s.evaluate("""() => {
      window.pipnuti = 0
      const povodne = AudioContext.prototype.createOscillator
      AudioContext.prototype.createOscillator = function () { window.pipnuti++; return povodne.call(this) }
    }""")
    otec.pripomen("zajtra 7:00 zobrať kostým")
    otec.uloha("Zobrať kostým").locator(".otvor").click()
    okno = otec.s.get_by_role("dialog")
    okno.locator("label").filter(has_text="Mama").click()
    veta = okno.get_by_role("group", name="Komu").inner_text().replace("\u00a0", " ")
    otec.fot(str(s.priecinok / "y3-komu.png"))
    s.over("telefón sa mu o chvíľu ozve" in veta and "Inak to uvidí, keď Poznámkovník otvorí" in veta, "pri „Komu“ je napísané, že tomu, kto má upozornenia zapnuté, telefón zazvoní")
    okno.get_by_role("button", name="Uložiť").click()
    oznam = mama.s.locator(".toast").filter(has_text="Od: Otec: Zobrať kostým")
    oznam.wait_for(timeout=40_000)
    mama.fot(str(s.priecinok / "y3-oznam.png"))
    cakaj(lambda: mama.s.evaluate("window.pipnuti") == 2, "pípnutie", 5)
    s.ok("v otvorenej aplikácii sa ukáže, čo a od koho, a krátko pípne")
    s.over(otec.s.locator(".toast").filter(has_text="Od:").count() == 0, "kto pridelil, tomu to nikto nehlási")
    oznam.get_by_role("button", name="Otvoriť").click()
    mama.s.get_by_role("dialog").wait_for()
    mama.zavri_okno()

    # Obaja si zapnú upozornenia.
    for z in (mama, otec):
        z.chod("nastavenia")
        z.s.get_by_role("switch", name="Upozorniť, aj keď je aplikácia zavretá").click()
    r = mama.priestory()["rodina"]
    riadky = lambda ako: {x["k"].rsplit(":", 1)[-1]: json.loads(x["h"]) for x in server("sql", r, f"SELECT k, CAST(v AS TEXT) h FROM meta WHERE k LIKE '{ako}'")}  # noqa: E731
    pridelene = lambda z: [x for x in riadky("zvoncek-pripomienky:%").values() if x["adresa"] == z.odber["adresa"]]  # noqa: E731
    cakaj(lambda: pridelene(mama) and pridelene(otec), "druhý zvonček oboch na serveri", 60, 1)
    s.over(len(riadky("zvoncek:%")) == 2 and len(pridelene(mama)[0]["okna"]) >= 30, "server má pri každom telefóne dva zvončeky, na nákup a na pridelené, na mesiac dopredu")
    moj = pridelene(mama)[0]

    # Zavretá aplikácia. Dve pridelenia za sebou, potom zmeny, ktoré sa pridelenia netýkajú.
    otec.chod("pripomienky")
    mama.odloz()
    otec.pridel("zajtra 8:00 zaplatiť krúžok", "Zaplatiť krúžok", "Mama")
    otec.pridel("zajtra 9:00 kúpiť lepidlo", "Kúpiť lepidlo", "Mama")
    stav = json.dumps(cakaj(lambda: (x := riadky("zvonenia")) and "kedy" in json.dumps(x) and x, "zvonenie čaká", 40, 0.5))
    adresa = mama.odber["adresa"]
    cakaj(lambda: ovladaj("prijate", adresa=adresa), "zvonenie u služby prehliadača", 120, 1)
    otec.uloha("Zaplatiť krúžok").get_by_role("checkbox").click()
    otec.uloha("Kúpiť lepidlo").locator(".otvor").click()
    otec.s.get_by_role("dialog").get_by_label("Čo treba pripomenúť").fill("Kúpiť lepidlo a nožnice")
    otec.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    otec.vsetko_odoslane()
    time.sleep(3)
    prislo = ovladaj("prijate", adresa=adresa)
    s.over(len(prislo) == 1 and prislo[0]["dlzka"] == 1126 and prislo[0]["hlavicky"]["topic"] == moj["podpis"], "dve pridelenia po sebe sú jedno zvonenie, dlhé ako každé iné upozornenie")
    s.over("kedy" not in json.dumps(riadky("zvonenia")), "vybavenie ani premenovanie ďalšie zvonenie nechystá")
    s.over(ovladaj("prijate", adresa=otec.odber["adresa"]) == [], "tomu, kto pridelil, nezazvoní nič")
    na_serveri = (json.dumps(riadky("zvon%")) + stav + json.dumps(prislo[0]["hlavicky"])).lower()
    # Zašifrované okná sú v base64 a tam sa štyri písmená za sebou občas stretnú náhodou; čitateľné meno má okolo seba úvodzovky alebo medzery.
    meno = re.compile(r"(?<![\w+/=-])(otec|mama)(?![\w+/=-])")
    vsade = na_serveri + " " + prislo[0]["text"].lower()
    s.over(not any(x in vsade for x in ("krúžok", "kruzok", "lepidlo")) and not meno.search(vsade), "čo to je a od koho, nie je na serveri ani v samotnom upozornení")
    s.over("pridel" not in na_serveri and [k for k, x in json.loads(stav)["zvonenia"]["zariadenia"].items() if x] == [f"p:{next(k for k, x in riadky('zvoncek-pripomienky:%').items() if x['adresa'] == adresa)}"], "server si poznačil len telefón, ktorému má zazvoniť; kto pridelil a akou vetou, nie")
    mama.dostane(prislo[0]["text"])
    u = cakaj(mama.upozornenia, "upozornenie na telefóne", 20)
    s.over(len(u) == 1 and (u[0]["title"], u[0]["body"].replace("\u00a0", " "), u[0]["silent"]) == ("Pripomienky", "Niekto z rodiny ti pridelil pripomienku.", False), f"zavretý telefón ukáže pevnú vetu a zapípa: {u[0]['body']}")
    mama.dostane(prislo[0]["text"])
    mama.s.wait_for_timeout(1_000)
    znova = mama.skript("async () => (await registration.getNotifications()).map((n) => [n.silent, n.renotify])")
    s.over(znova == [[False, True]], "ďalšie zvonenie zapípa znova a na obrazovke ostane jedno")
    mama.vytiahni(u[0]["data"]["navigate"].removeprefix(WEB))
    cakaj(lambda: "Kúpiť lepidlo a nožnice" in str(mama.ulohy()), "pridelené po otvorení", 40)
    cakaj(lambda: mama.upozornenia() == [], "upozornenie zhasne", 15)
    s.ok("ťuknutie otvorí Pripomienky, pridelené sú v zozname a upozornenie zhasne")
    cakaj(lambda: "Mama: videné" in otec.uloha("Kúpiť lepidlo a nožnice").inner_text().replace("\u00a0", " "), "videné u otca", 40)

    # Zoznam svieti na stole a nikto pri ňom nie je: minúta bez dotyku.
    mama.s.wait_for_timeout(62_000)
    otec.pridel("zajtra 10:30 vyzdvihnúť balík", "Vyzdvihnúť balík", "Mama")
    mama.s.locator(".toast").filter(has_text="Vyzdvihnúť balík").wait_for(timeout=40_000)
    mama.s.wait_for_timeout(6_000)
    caka = lambda: "kedy" in json.dumps(riadky("zvonenia"))  # noqa: E731
    s.over(caka() and "Mama: zatiaľ nevidené" in otec.uloha("Vyzdvihnúť balík").inner_text().replace("\u00a0", " "), "kým sa zariadenia nikto nedotkne, vec videná nie je a telefón sa má ozvať")
    mama.s.get_by_role("heading", level=1).first.click()
    cakaj(lambda: not caka() and "Mama: videné" in otec.uloha("Vyzdvihnúť balík").inner_text().replace("\u00a0", " "), "videné po dotyku", 40)
    s.ok("po dotyku je videná a zvonenie sa zruší")

    # Nastavenie tohto zariadenia.
    mama.chod("nastavenia")
    prepinac = mama.s.get_by_role("switch", name="Upozorniť, keď mi niekto pridelí pripomienku")
    prepinac.scroll_into_view_if_needed()
    s.over(prepinac.is_checked(), "upozornenie je predvolene zapnuté")
    mama.fot(str(s.priecinok / "y3-nastavenia.png"))
    prepinac.click()
    cakaj(lambda: not pridelene(mama), "server na zvonček zabudol", 30, 1)
    s.over(len(riadky("zvoncek:%")) == 2 and len(pridelene(otec)) == 1, "po vypnutí server zabudne len tento zvonček; nákup aj otcov ostali")
    otec.pridel("zajtra 10:00 zavolať babke", "Zavolať babke", "Mama")
    mama.s.locator("nav .bodka").first.wait_for(timeout=40_000)
    mama.s.wait_for_timeout(5_000)
    s.over(mama.s.locator(".toast").filter(has_text="Zavolať babke").count() == 0, "kto si to vypol, vidí len bodku na lište")


    s.bez_chyb()


# ───────── z) Prehľad ─────────

# Odpovede Open-Meteo; skutočná služba sa v skúškach nevolá.
OBCE = {"results": [
    {"name": "Lesná", "latitude": 48.9712, "longitude": 21.7034, "country": "Slovensko", "admin1": "Prešovský kraj", "admin2": "Okres Skúšobný"},
    {"name": "Lesná", "latitude": 49.7551, "longitude": 12.5402, "country": "Česko", "admin1": "Plzeňský kraj"},
]}
PREDPOVED = {
    "current": {"temperature_2m": -2.4, "weather_code": 71, "is_day": 1},
    "daily": {"time": [f"2026-12-{d}" for d in range(23, 28)], "weather_code": [71, 3, 0, 2, 61], "temperature_2m_max": [0.4, 1, 2, 3, 4], "temperature_2m_min": [-6, -5, -4, -3, -2], "precipitation_probability_max": [80, 10, 0, 5, 60]},
}


def skuska_z(s: Skuska) -> None:
    """Prehľad: čo je dnes dôležité, bez prázdnych krabíc a poskakovania; kto Poznámkovník už používal, nestratí, na čo je zvyknutý; počasie len na požiadanie."""
    # Pevný dátum: 23. decembra je pred sviatkami a meniny má Nadežda.
    z = s.nove("babka", hodiny="2026-12-23T16:00:00+01:00").otvor("/")
    z.zacni()
    s.over("Nové: Prehľad" not in z.text(), "nový človek najprv píše a kartu „Nové“ nevidí")
    z.zatvor()
    z.otvor("/")
    z.s.get_by_role("heading", name="Prehľad", exact=True).wait_for()
    panely = lambda: z.s.evaluate("[...document.querySelectorAll('.stlpce section')].map((p) => p.getAttribute('aria-label').replaceAll('\\u00a0', ' '))")  # noqa: E731
    panel = lambda nazov: z.s.get_by_role("region", name=nazov, exact=True)  # noqa: E731
    text = lambda nazov: panel(nazov).inner_text().replace("\u00a0", " ")  # noqa: E731
    cakaj(lambda: len(panely()) > 1, "panely", 10)
    s.over(panely() == ["Dnes", "Tu uvidíš, čo je dnes dôležité", "Najbližších 7 dní"], "nabudúce sa otvorí Prehľadom: jedna karta, čím začať, a žiadny prázdny panel")
    dnes = text("Dnes")
    s.over(all(x in dnes for x in ("Dobrý deň", "Streda 23. decembra", "Meniny: Nadežda, Naďa", "Zajtra: Adam, Eva")), "pozdrav, dátum a meniny sú na prvý pohľad")
    s.over("Štedrý deň" in text("Najbližších 7 dní") and "voľno" in text("Najbližších 7 dní"), "sviatky v najbližších dňoch aj s tým, či je voľno")
    z.fot(str(s.priecinok / "z-novy.png"))

    z.chod("pripomienky")
    z.pripomen("dnes 16:01 vypnúť rúru")
    z.pripomen("dnes 20:00 zavolať Eve")
    z.pripomen("zajtra 7:00 upiecť koláč")
    z.pripomen("o 20 dní 9:00 kontrola kotla")
    cakaj(lambda: z.uloha("Kontrola kotla").count() == 1, "štyri pripomienky", 5)
    z.chod("nakupy")
    z.pridaj_vec("mlieko 2 l", "chlieb")
    z.rychly_zapis("Zalievanie kvetov\nfikus raz za týždeň")
    z.otvor_poznamku("Zalievanie kvetov")
    z.tl("Pripnúť navrch").click()
    z.zavri_poznamku()
    z.ctx.clock.run_for(3 * MINUTA)
    z.chod("prehlad")
    cakaj(lambda: panely() == ["Dnes", "Zmeškané a po termíne", "Najbližších 7 dní", "Nákupy", "Pripnuté poznámky"], "panely s obsahom", 10)
    s.over("Vypnúť rúru" in text("Zmeškané a po termíne") and "Vypnúť rúru" not in text("Najbližších 7 dní"), "čo mešká, je hore a na Prehľade len raz")
    tyzden = text("Najbližších 7 dní")
    s.over(tyzden.index("Dnes") < tyzden.index("Zavolať Eve") < tyzden.index("Zajtra") < tyzden.index("Upiecť koláč") and "Kontrola kotla" not in tyzden, "agenda je po dňoch a siaha sedem dní")
    s.over("Ostávajú 2 veci" in text("Nákupy") and "fikus raz za týždeň" in text("Pripnuté poznámky"), "nákup s počtom a pripnutá poznámka")
    z.fot(str(s.priecinok / "z-telefon.png"))
    z.chod("nastavenia")
    z.s.get_by_role("radio", name="5:00 PM").check(force=True)
    z.chod("prehlad")
    cakaj(lambda: "8:00 PM" in text("Najbližších 7 dní") and "dnes 4:01 PM" in text("Zmeškané a po termíne"), "čas v zvolenom zápise", 5)
    z.chod("nastavenia")
    z.s.get_by_role("radio", name="17:00").check(force=True)
    z.chod("prehlad")
    cakaj(lambda: "20:00" in text("Najbližších 7 dní"), "čas naspäť", 5)
    s.ok("hodiny sú napísané tak, ako si ich človek zvolil v Nastaveniach")

    # Odškrtnutie priamo tu.
    z.odskrtni("Mlieko")
    z.ctx.clock.run_for(1000)
    cakaj(lambda: "Mlieko" not in text("Nákupy") and "Ostáva 1 vec" in text("Nákupy"), "kúpená vec zmizne", 5)
    z.s.locator(".toast").filter(has_text="Kúpené: Mlieko").get_by_role("button", name="Vrátiť").click()
    cakaj(lambda: "Mlieko" in text("Nákupy"), "vrátená vec", 5)
    z.odskrtni("Chlieb")
    z.odskrtni("Mlieko")
    z.ctx.clock.run_for(1000)
    cakaj(lambda: "Nákupy" not in panely(), "prázdny nákup sa neukazuje", 5)
    z.uloha("Vypnúť rúru").get_by_role("checkbox").click()
    z.ctx.clock.run_for(1000)
    cakaj(lambda: "Zmeškané a po termíne" not in panely(), "vybavené zmizlo", 5)
    z.chod("nakupy")
    s.over(z.veci() == {"Mlieko": True, "Chlieb": True}, "odškrtnutie na Prehľade je to isté ako v Nákupoch")
    z.pridaj_vec("maslo")
    s.ok("nákup aj pripomienka sa vybavia priamo na Prehľade a odškrtnutie sa dá vrátiť")
    z.chod("prehlad")
    z.uloha("Upiecť koláč").locator(".otvor").click()
    z.s.get_by_role("dialog").get_by_label("Čo treba pripomenúť").wait_for()
    z.zavri_okno()
    s.ok("ťuknutie na pripomienku ju otvorí v Pripomienkach")

    # Poradie a výber panelov.
    z.chod("prehlad")
    z.tl("Upraviť Prehľad").click()
    okno = z.s.get_by_role("dialog")
    for _ in range(6):
        okno.get_by_role("button", name="Nákupy vyššie").click()
    okno.get_by_role("switch", name="Pripnuté poznámky").click()
    z.fot(str(s.priecinok / "z-uprava.png"))
    okno.get_by_role("button", name="Hotovo").click()
    nove = ["Nákupy", "Dnes", "Najbližších 7 dní"]
    cakaj(lambda: panely() == nove, "nové poradie bez poznámok", 5)
    z.s.wait_for_timeout(1000)  # Zmenu vidno hneď, zápis na disk dobieha za ňou (U29).
    z.obnov_stranku()
    cakaj(lambda: panely() == nove, "poradie po obnovení", 10)
    s.ok("poradie a vypnutý panel ostanú po obnovení")
    stlpce = lambda: z.s.evaluate("[...document.querySelectorAll('.stlpce > div')].filter((d) => d.getBoundingClientRect().width > 0).length")  # noqa: E731
    pocty = {}
    for sirka in (390, 820, 1280):
        z.s.set_viewport_size({"width": sirka, "height": 850})
        z.s.wait_for_timeout(200)
        pocty[sirka] = stlpce()
        if sirka > 390:
            z.fot(str(s.priecinok / f"z-{sirka}.png"))
    s.over(pocty == {390: 1, 820: 2, 1280: 3}, "telefón má jeden stĺpec, tablet dva a počítač tri")
    z.s.set_viewport_size({"width": 390, "height": 844})

    # Počasie: kým si ho človek nezapne, cudzej službe sa nič nepošle.
    volania: list[str] = []
    pokazene = [False]

    def sluzba(route) -> None:
        volania.append(route.request.url)
        if pokazene[0]:
            return route.abort()
        route.fulfill(json=OBCE if "geocoding" in route.request.url else PREDPOVED, headers={"access-control-allow-origin": "*"})

    z.ctx.route("https://*.open-meteo.com/**", sluzba)
    cudzie: list[str] = []
    z.s.on("request", lambda r: None if r.url.startswith((WEB, SYNC, "blob:", "data:")) else cudzie.append(r.url))
    z.obnov_stranku()
    cakaj(lambda: panely() == nove, "Prehľad po obnovení", 10)
    s.over(cudzie == [], "predvolene ide Prehľad len z miestnych dát, nikam sa nepripája")
    z.tl("Upraviť Prehľad").click()
    okno.get_by_role("button", name="Zapnúť počasie").click()
    obec = z.s.get_by_role("dialog").last
    s.over("Open-Meteo. Uvidí, ktorú obec si zvolíš, a adresu tvojho internetového pripojenia" in obec.inner_text().replace("\u00a0", " ") and volania == [], "pred zapnutím je napísané, čo služba uvidí, a dovtedy nič neodišlo")
    obec.get_by_label("Názov obce").fill("Lesná")
    obec.get_by_role("button", name="Hľadať").click()
    obec.get_by_role("button", name=re.compile("Plzeňský kraj")).wait_for()
    z.fot(str(s.priecinok / "z-obec.png"))
    obec.get_by_role("button", name=re.compile("Prešovský kraj")).click()
    cakaj(lambda: z.s.get_by_role("dialog").count() == 1, "obec vybraná", 5)
    okno.get_by_role("button", name="Hotovo").click()
    cakaj(lambda: "Počasie" in panely() and "−2° teraz, sneženie" in text("Počasie"), "predpoveď", 10)
    s.over("Open-Meteo.com" in text("Počasie") and "Cez deň 0°, v noci −6°" in text("Počasie") and "Zrážky 80 %" in text("Počasie") and "Lesná" in text("Počasie"), "počasie v zvolenej obci aj so zdrojom")
    s.over([re.search(r"latitude=([\d.]+)&longitude=([\d.]+)", u).groups() for u in volania if "forecast" in u] == [("48.97", "21.7")], "služba dostala len zaokrúhlené miesto obce, a raz")
    panel("Počasie").scroll_into_view_if_needed()
    obrazky = "[...document.querySelectorAll('section[aria-label=\"Počasie\"] img')].filter((o) => o.complete && o.naturalWidth > 0).length"
    cakaj(lambda: z.s.evaluate(obrazky) == 5, "obrázky počasia", 10)
    z.fot(str(s.priecinok / "z-pocasie.png"))
    # Obrázky si zariadenie uloží, až keď ich naozaj ukázalo; potom sú tam aj bez internetu.
    cakaj(lambda: z.s.evaluate("caches.keys().then(async (m) => (await Promise.all(m.map(async (k) => (await (await caches.open(k)).keys()).filter((r) => /pocasie-.*webp$/.test(r.url)).length))).reduce((a, b) => a + b, 0))") == 5, "uložených päť obrázkov, nie všetky", 10)
    z.bez_siete()
    z.obnov_stranku()
    cakaj(lambda: z.s.evaluate(obrazky) == 5, "obrázky počasia bez internetu", 15)
    z.so_sietou()
    s.ok("počasie má obrázky aj bez internetu a stiahli sa len tie, ktoré treba")
    pokazene[0] = True
    z.ctx.clock.run_for(35 * MINUTA)
    cakaj(lambda: len([u for u in volania if "forecast" in u]) >= 2, "ďalší pokus po polhodine", 10)
    z.obnov_stranku()
    cakaj(lambda: "Počasie" in panely() and "sneženie" in text("Počasie") and "Predpoveď: dnes o 16:" in text("Počasie"), "posledná predpoveď s časom", 10)
    s.ok("bez internetu ostane posledná predpoveď aj s časom, ostatné panely to neovplyvní")
    pocet = len(volania)
    z.tl("Upraviť Prehľad").click()
    okno.get_by_role("button", name="Vypnúť počasie").click()
    okno.get_by_role("button", name="Zapnúť počasie").wait_for()
    okno.get_by_role("button", name="Hotovo").click()
    cakaj(lambda: "Počasie" not in panely(), "počasie vypnuté", 5)
    z.ctx.clock.run_for(35 * MINUTA)
    s.over(len(volania) == pocet and "Lesná" not in json.dumps(z.databaza("miestne")), "po vypnutí sa služba nevolá a obec v zariadení neostane")

    # Kto Poznámkovník používal už bez Prehľadu, nemá v zariadení o ňom nič zapísané.
    b = ucet(s, "existujuci")
    lista = lambda: b.s.evaluate("[...document.querySelectorAll('nav .polozka')].filter((p) => p.checkVisibility()).map((p) => p.querySelector('.nazov').innerText)")  # noqa: E731
    b.rychly_zapis("Stará poznámka")
    b.s.evaluate("localStorage.removeItem('poznamkovnik-start')")
    b.zatvor()
    b.otvor("/")
    b.s.get_by_role("heading", name="Nové: Prehľad").wait_for()
    s.over(b.s.get_by_role("heading", level=1).inner_text() == "Poznámky" and lista() == ["Poznámky", "Nákupy", "Pripomienky", "Prehľad", "Viac"], "po aktualizácii sa otvorí na poznámkach a pribudla karta „Nové“")
    b.fot(str(s.priecinok / "z-nove.png"))
    b.tl("Ukázať Prehľad").click()
    b.s.get_by_role("heading", name="Prehľad", exact=True).wait_for()
    b.zatvor()
    b.otvor("/")
    b.ma_poznamku("Stará poznámka")
    s.over("Nové: Prehľad" not in b.text(), "karta sa ukáže raz a aplikácia sa ďalej otvára na poznámkach")
    b.chod("nastavenia")
    b.tl("Upraviť Prehľad").click()
    b.s.get_by_role("dialog").get_by_role("switch", name="Otvárať aplikáciu Prehľadom").click()
    b.s.get_by_role("dialog").get_by_role("button", name="Hotovo").click()
    cakaj(lambda: lista() == ["Prehľad", "Poznámky", "Nákupy", "Pripomienky", "Viac"], "Prehľad prvý na lište", 5)
    b.zatvor()
    b.otvor("/")
    b.s.get_by_role("heading", name="Prehľad", exact=True).wait_for()
    s.ok("kto chce, zapne si otváranie Prehľadom a má ho na lište prvý")

    b.chod("nakupy")
    b.pridaj_vec("mlieko")
    b.s.evaluate("document.activeElement.blur()")
    b.tl("Ísť nakupovať").click()
    b.s.locator(".obchod").wait_for()
    b.zatvor()
    b.otvor("/")
    b.s.locator(".obchod").wait_for()
    s.ok("rozbehnutý nákup má prednosť: aplikácia zatvorená v obchode sa otvorí v obchode, nie Prehľadom")

    # Krajina sa z jazyka nedá poznať vždy; vtedy sa aplikácia opýta, polohu nezisťuje.
    c = s.nove("cudzinec").otvor("/licencie.txt")
    c.ctx.add_init_script("Object.defineProperty(Navigator.prototype, 'languages', { get: () => ['en-GB'] })")
    c.s.goto(WEB + "/#/poznamky")
    c.tl("Start writing").click()
    c.s.get_by_role("navigation").get_by_text("Overview", exact=True).click()
    c.tl("Choose a country for holidays and name days").click()
    c.s.get_by_role("dialog").get_by_label("Holidays and name days").select_option("CZ")
    c.s.get_by_role("dialog").get_by_role("button", name="Done").click()
    c.tl("Choose a country for holidays and name days").wait_for(state="detached")
    s.ok("kto nemá krajinu podľa jazyka, vyberie si ju; meniny a sviatky potom sedia podľa nej")

    # Pre mňa: čo mi pridelil niekto z rodiny.
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    mama.chod("pripomienky")
    mama.pripomen("zajtra o pol ôsmej kúpiť chlieb")
    mama.uloha("Kúpiť chlieb").locator(".otvor").click()
    mama.s.get_by_role("dialog").locator("label").filter(has_text="Otec").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    otec.chod("prehlad")
    pre_mna = otec.s.get_by_role("region", name="Pre mňa")
    pre_mna.wait_for(timeout=40_000)
    s.over("Od: Mama" in pre_mna.inner_text().replace("\u00a0", " ") and "zajtra 7:30" in pre_mna.inner_text().replace("\u00a0", " "), "otec má na Prehľade, čo mu mama pridelila a dokedy")
    otec.fot(str(s.priecinok / "z-pre-mna.png"))
    pre_mna.get_by_role("button", name="Beriem").click()
    cakaj(lambda: "Berie to Otec" in mama.uloha("Kúpiť chlieb").inner_text().replace("\u00a0", " "), "mama vidí, že to otec berie", 40)
    pre_mna.get_by_role("checkbox").click()
    pre_mna.wait_for(state="detached")
    cakaj(lambda: mama.ulohy().get("Vybavené") == ["Kúpiť chlieb"], "u mamy vybavené", 40)
    mama.chod("prehlad")
    mama.s.get_by_text("Tu uvidíš, čo je dnes dôležité").wait_for()
    s.ok("„Beriem“ aj „Hotovo“ priamo z Prehľadu; mama na svojom cudziu úlohu nemá")

    # Rýchlosť: 500 poznámok a procesor spomalený šesťkrát. Rozloženie sa pri otvorení nesmie pohnúť.
    r = ucet(s, "rychlost")
    dovez_poznamky(s, r, 500)
    r.chod("nakupy")
    r.pridaj_vec("mlieko", "chlieb")
    r.chod("pripomienky")
    r.pripomen("zajtra 7:00 zobrať kostým")
    r.zatvor()
    r.otvor("/licencie.txt")
    r.ctx.add_init_script("window.posun = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.posun += e.value }).observe({ type: 'layout-shift', buffered: true })")
    r.ctx.new_cdp_session(r.s).send("Emulation.setCPUThrottlingRate", {"rate": 6})
    hotove = "document.querySelectorAll('.stlpce section').length >= 3"
    r.s.goto(WEB + "/")
    cakaj(lambda: r.s.evaluate(hotove), "Prehľad na slabom telefóne", 30, 0.1)
    s.zmeraj("otvorenie aplikácie Prehľadom, 500 poznámok, procesor 6× pomalší", r.s.evaluate("performance.now()") / 1000)
    r.s.wait_for_timeout(1500)
    s.over(r.s.evaluate("window.posun") < 0.01, f"pri otvorení nič neposkočí ({r.s.evaluate('window.posun'):.4f})")
    r.chod("poznamky")
    r.s.wait_for_timeout(1500)
    trvalo = r.s.evaluate("""() => new Promise((hotovo) => {
      const od = performance.now()
      const o = new MutationObserver(() => document.querySelectorAll('.stlpce section').length >= 3 && (o.disconnect(), requestAnimationFrame(() => requestAnimationFrame(() => hotovo(performance.now() - od)))))
      o.observe(document, { childList: true, subtree: true })
      document.querySelector("nav a[href='#/prehlad']").click()
    })""")
    s.zmeraj("prechod na Prehľad, 500 poznámok, procesor 6× pomalší", trvalo / 1000)
    s.over(trvalo < 1000, "Prehľad je na slabom telefóne do sekundy")
    s.bez_chyb()


# ───────── v) Recepty a jedálniček ─────────

KOLAC = """Tvarohový koláč

Tento recept mám od susedy.
Suroviny (8 porcií):
Cesto:
300 g polohrubej múky
150 g masla
1 vajce
Plnka:
500 g tvarohu
štipka soli

Postup:
1. Z múky, masla a vajca vypracuj cesto a nechaj ho 30 minút v chlade.
2. Cesto naplň tvarohom a peč 40 až 45 minút.

https://recepty.example/tvarohovy-kolac"""


def skuska_v(s: Skuska) -> None:
    """Recepty a jedálniček v rodine: zápis, súbežná úprava, varenie, týždeň a suroviny do nákupu bez dvojníkov."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec", telefon=False).otvor()
    pridaj_clena(mama, otec, "Otec")
    mama.chod("recepty")
    cakaj(lambda: "Zbierka receptov" in mama.text() and "Moje recepty" not in mama.text(), "recepty bez vlastných", 10)
    s.ok("kto ešte nič nezapísal, vidí hneď zbierku")

    # Celý skopírovaný text vložený rovno do prázdneho poľa.
    mama.tl("Nový recept").click()
    mama.s.evaluate("(t) => navigator.clipboard.writeText(t)", KOLAC)
    mama.s.get_by_label("Názov", exact=True).click()
    mama.s.keyboard.press("Control+V")
    cakaj(lambda: mama.s.get_by_label("Názov", exact=True).input_value() == "Tvarohový koláč", "rozdelený text", 5)
    s.over("300 g polohrubej múky" in mama.s.get_by_label("Suroviny").input_value() and "8 porcií" in mama.text(), "prilepený recept sa sám rozdelil aj s počtom porcií")
    s.over("Tento recept mám od susedy." in mama.s.get_by_label("Postup").input_value(), "čo sa zaradiť nedá, sa nestratilo")
    mama.tl("Hotovo").click()
    mama.s.get_by_role("heading", name="Tvarohový koláč", level=1).wait_for()
    s.over(mama.s.get_by_role("link", name=re.compile("recepty.example")).get_attribute("rel") == "noreferrer noopener", "odkaz na zdroj nepošle, odkiaľ človek prišiel")

    mama.recept("Palacinky", "250 g múky\n500 ml mlieka\n2 vajcia\nštipka soli", "Vymiešaj hladké cesto.\nNechaj ho 20 minút odpočívať.\nPeč na panvici z oboch strán.")
    s.over(mama.suroviny() == ["250 g múky", "500 ml mlieka", "2 vajcia", "štipka soli"], "suroviny po riadkoch sú rozdelené na množstvo a názov")
    mama.fot(str(s.priecinok / "v-recept.png"))

    # Odchod bez „Hotovo“ nič nestratí a prázdny recept nevznikne.
    mama.chod("recepty")
    mama.tl("Nový recept").click()
    mama.s.get_by_label("Názov", exact=True).fill("Lečo")
    mama.chod("nakupy")
    mama.chod("recepty")
    mama.tl("Nový recept").click()
    mama.tl("Späť").click()
    karty = lambda z: z.s.locator(".karty:not(.zo-zbierky) b").all_inner_texts()  # noqa: E731
    cakaj(lambda: karty(mama) == ["Lečo", "Palacinky", "Tvarohový koláč"], "recepty mamy", 10)
    s.ok("rozpísaný recept sa uloží aj pri odchode inam a prázdny nevznikne")

    # Porcie a odškrtnutie len tu.
    otec.chod("recepty")
    cakaj(lambda: karty(otec) == ["Lečo", "Palacinky", "Tvarohový koláč"], "recepty u otca", 60)
    s.ok("recepty vidí celá rodina")
    for z in (mama, otec):
        z.s.locator(".karty:not(.zo-zbierky) .karta").filter(has_text="Palacinky").click()
        z.s.get_by_role("heading", name="Palacinky", level=1).wait_for()
    for _ in range(2):
        mama.tl("Viac porcií").click()
    s.over(mama.suroviny() == ["380 g múky", "750 ml mlieka", "3 vajcia", "štipka soli"] and "Recept je na 4 porcie" in mama.text(), "šesť porcií je prepočítaných a štipka ostala štipkou")
    s.over("Pri pečení" in mama.text(), "pri pečení je veta o čase a forme")
    mama.s.locator(".vsetky [role=checkbox]").first.click()
    # Zápis do zariadenia dobieha za ťuknutím (U29); skript by stránku obnovil skôr, než to človek stihne.
    mama.s.wait_for_timeout(500)
    mama.obnov_stranku()
    cakaj(lambda: mama.s.locator(".vsetky [aria-checked=true]").count() == 1 and mama.suroviny()[0] == "380 g múky", "odškrtnuté po obnovení", 15)
    s.over(otec.s.locator(".vsetky [aria-checked=true]").count() == 0 and otec.suroviny()[0] == "250 g múky", "odškrtnutie a porcie vidí len toto zariadenie")

    # Obaja upravujú naraz; mama medzitým uložila.
    otec.tl("Upraviť recept").click()
    mama.tl("Upraviť recept").click()
    mama.s.get_by_label("Suroviny").fill("250 g hladkej múky\n500 ml mlieka\n2 vajcia\nštipka soli\n1 lyžica oleja")
    mama.tl("Hotovo").click()
    mama.vsetko_odoslane()
    otec.s.wait_for_timeout(2_000)
    otec.s.get_by_label("Suroviny").fill("250 g múky\n500 ml mlieka\n3 vajcia\nštipka soli")
    otec.tl("Hotovo").click()
    spolu = ["250 g hladkej múky", "500 ml mlieka", "3 vajcia", "štipka soli", "1 lyžica oleja"]
    cakaj(lambda: otec.suroviny() == spolu, f"spojená úprava u otca: {otec.suroviny()}", 10)
    mama.s.wait_for_timeout(500)
    for _ in range(2):
        mama.tl("Menej porcií").click()
    cakaj(lambda: mama.suroviny() == spolu, f"spojená úprava u mamy: {mama.suroviny()}", 60)
    s.ok("keď recept upravia dvaja naraz, ostanú obe zmeny")
    otec.s.locator(".toast").filter(has_text="Recept je uložený").get_by_role("button", name="Vrátiť").click()
    cakaj(lambda: otec.suroviny() == ["250 g hladkej múky", "500 ml mlieka", "2 vajcia", "štipka soli", "1 lyžica oleja"], f"vrátená úprava: {otec.suroviny()}", 10)
    s.ok("úprava sa dá jedným ťuknutím vrátiť a cudzia zmena pritom ostane")

    # Jedálniček: recept, napísané jedlo a kto varí.
    mama.s.evaluate("location.hash = '#/recepty/jedalnicek'")
    mama.s.get_by_role("heading", name="Jedálniček", level=1).wait_for()
    dnes = mama.s.locator(".dni .dnes")
    den = dnes.locator("h3").text_content()
    dnes.get_by_role("button", name=re.compile("^Pridať jedlo")).click()
    okno = mama.s.get_by_role("dialog")
    okno.get_by_label("Jedlo alebo recept").fill("pala")
    okno.get_by_role("button", name="Palacinky").click()
    okno.get_by_role("radio", name="Otec").check(force=True)
    okno.get_by_role("button", name="Uložiť").click()
    dnes.get_by_role("button", name=re.compile("^Pridať jedlo")).click()
    okno.get_by_label("Jedlo alebo recept").fill("pizza")
    okno.get_by_role("button", name="Uložiť").click()
    cakaj(lambda: mama.jedla() == {den: ["Palacinky | Obed · Varí Otec", "pizza | Večera"]}, f"jedálniček: {mama.jedla()}", 10)
    s.ok("ku dňu sa dá pridať recept aj napísať „pizza“, druhé jedlo ide samo na večeru")
    mama.fot(str(s.priecinok / "v-jedalnicek.png"))
    otec.chod("prehlad")
    panel = otec.s.get_by_role("region", name="Dnes varíme", exact=True)
    panel.wait_for(timeout=60_000)
    cakaj(lambda: "Varí Otec" in panel.inner_text().replace("\u00a0", " ") and "pizza" in panel.inner_text(), "panel Dnes varíme", 20)
    panel.get_by_role("button", name="Palacinky").click()
    otec.s.get_by_role("heading", name="Palacinky", level=1).wait_for()
    s.ok("otec má na Prehľade panel „Dnes varíme“ a ťuknutie otvorí recept")

    # Suroviny do nákupu: z receptu, z týždňa a znova.
    otec.tl("Viac porcií").click()
    for _ in range(3):
        otec.tl("Viac porcií").click()
    otec.tl("Suroviny do nákupu").click()
    okno = otec.s.get_by_role("dialog")
    okno.get_by_role("checkbox", name=re.compile("^Soľ")).click()
    okno.get_by_role("button", name="Pridať na zoznam: 4").click()
    otec.chod("nakupy")
    kolko = lambda z: dict(z.s.evaluate("[...document.querySelectorAll('.vec')].map((v) => [v.querySelector('.nazov').textContent, (v.querySelector('.mnozstvo') ?? v.querySelector('.popis'))?.textContent.replaceAll('\u00a0', ' ') ?? ''])"))  # noqa: E731
    cakaj(lambda: kolko(otec) == {"Hladká múka": "500 g", "Mlieko": "1 l", "Vajcia": "4×", "Olej": "2 lyžice"}, f"nákup: {kolko(otec)}", 15)
    s.ok("suroviny na osem porcií sú na zozname tak, ako sa volajú v obchode; odškrtnutá soľ nie")
    otec.pridaj_vec("mlieko 1 l")
    cakaj(lambda: kolko(otec)["Mlieko"] == "2 l", "ručne pridané mlieko", 5)
    otec.s.evaluate("location.hash = '#/recepty/jedalnicek'")
    otec.tl("Suroviny na celý týždeň do nákupu").click()
    okno.get_by_role("button", name=re.compile("^Pridať na zoznam")).click()
    otec.chod("nakupy")
    # Nové veci pribudnú skôr, než sa zmenia tie, čo na zozname už sú; počká sa na všetko.
    cakaj(lambda: "Soľ" in kolko(otec) and kolko(otec)["Hladká múka"] == "250 g" and kolko(otec)["Mlieko"] == "1,5 l", "nákup po druhom odoslaní", 15)
    s.over(len(otec.vsetky_veci()) == len(otec.veci()) == 5, f"opakované odoslanie množstvo nahradilo a ručne pridaný liter ostal: {kolko(otec)}")
    otec.s.evaluate("location.hash = '#/recepty/jedalnicek'")
    otec.tl("Suroviny na celý týždeň do nákupu").click()
    cakaj(lambda: "Všetko z tohto už na zozname je." in okno.inner_text().replace("\u00a0", " "), "okno pri treťom odoslaní", 10)
    s.ok("tretíkrát už niet čo pridať")
    otec.zavri_okno()

    # Kôš a bez internetu.
    otec.s.evaluate("location.hash = '#/recepty'")
    otec.s.locator(".karty:not(.zo-zbierky) .karta").filter(has_text="Lečo").click()
    otec.menu("Zmazať recept")
    cakaj(lambda: karty(otec) == ["Palacinky", "Tvarohový koláč"], "zmazaný recept", 10)
    otec.s.evaluate("location.hash = '#/poznamky/kos'")
    otec.tl("Obnoviť: Lečo").click()
    otec.s.evaluate("location.hash = '#/recepty'")
    cakaj(lambda: "Lečo" in karty(otec), "obnovený recept", 10)
    s.ok("zmazaný recept sa dá vrátiť z koša")

    # Suroviny toho istého receptu pošlú obaja, kým o sebe nevedia.
    mama.recept("Chlebík", "500 g ražnej múky\n2 cesnaky", "Upeč.")
    otec.s.locator(".karty:not(.zo-zbierky) .karta").filter(has_text="Chlebík").wait_for(timeout=60_000)
    for z in (mama, otec):
        z.bez_siete()
        z.chod("recepty")
        z.s.locator(".karty:not(.zo-zbierky) .karta").filter(has_text="Chlebík").click()
        z.tl("Suroviny do nákupu").click()
        z.s.get_by_role("dialog").get_by_role("button", name="Pridať na zoznam: 2").click()
        z.s.get_by_role("dialog").wait_for(state="detached")
        z.chod("nakupy")
        cakaj(lambda: kolko(z).get("Ražná múka") == "500 g", "ražná múka", 10)  # noqa: B023
    for z in (mama, otec):
        z.so_sietou()
    for z in (mama, otec):
        z.vsetko_odoslane()
    z.s.wait_for_timeout(2_000)
    for z in (mama, otec):
        zoznam = z.vsetky_veci()
        s.over(kolko(z)["Ražná múka"] == "500 g" and len(zoznam) == len(dict(zoznam)), f"{z.meno}: suroviny poslané z dvoch telefónov naraz sú na zozname raz: {kolko(z)}")
    otec.tl("Upraviť: Ražná múka").click()
    s.over(okno.get_by_label("Množstvo").input_value() == "500", "okno veci má spoločné množstvo")
    okno.get_by_label("Poznámka").fill("celozrnná")
    okno.get_by_role("button", name="Uložiť").click()
    mama.s.get_by_text("celozrnná").wait_for(timeout=60_000)
    otec.odskrtni("Ražná múka")
    cakaj(lambda: mama.veci().get("Ražná múka") is True and len(mama.vsetky_veci()) == len(mama.veci()), "kúpená múka u mamy", 60)
    s.ok("úprava aj odškrtnutie platia pre celý riadok na oboch telefónoch")
    otec.chod("recepty")
    mama.s.evaluate("location.hash = '#/recepty/jedalnicek'")
    mama.bez_siete()
    mama.obnov_stranku()
    mama.s.get_by_role("heading", name="Jedálniček", level=1).wait_for()
    mama.recept("Bez signálu", "1 kg zemiakov", "Uvar.")
    mama.so_sietou()
    cakaj(lambda: "Bez signálu" in karty(otec), "recept zapísaný bez internetu", 60)
    s.ok("recepty aj jedálniček fungujú bez internetu a potom prídu ostatným")
    s.bez_chyb()


def skuska_v2(s: Skuska) -> None:
    """Varíme s časovačmi, súkromný recept a jeho zdieľanie, tlač, vypnutý modul a veľké písmo v piatich jazykoch."""
    z = ucet(s, "babka", hodiny=True)
    z.recept("Guláš", "800 g hovädzieho mäsa\n3 cibule\n2 lyžice masti", "Cibuľu na masti restuj 15 minút.\nPridaj mäso a dus 1 a pol hodiny.\nPodávaj.")
    s.over("Celá rodina" not in z.text(), "kto rodinu nemá, o zdieľaní sa nedozvie")
    z.tl("Varíme").click()
    cakaj(lambda: "Krok 1 z 3" in z.text(), "prvý krok", 5)
    s.over(z.s.get_by_role("navigation").count() == 0 and "3 cibule" in z.text() and "hovädzieho" not in z.text(), "jeden krok na obrazovke, pri ňom len jeho suroviny")
    velke = z.s.evaluate("[...document.querySelectorAll('.kroky button')].map((b) => b.getBoundingClientRect().height)")
    s.over(min(velke) >= 56, f"tlačidlá krokov sú vysoké aspoň 56 bodov: {velke}")
    z.tl("Spustiť časovač: 15 minút").click()
    z.s.locator(".cas.bezi").click()
    z.tl("Ďalej").click()
    z.tl("Spustiť časovač: 1 a pol hodiny").click()
    casovace = lambda: [x.replace("\u00a0", " ") for x in z.s.locator("ul[aria-label=Časovače] .co").all_inner_texts()]  # noqa: E731
    cakaj(lambda: len(casovace()) == 2 and "krok 1" in casovace()[0] and "1:" in casovace()[1], f"dva časovače: {casovace()}", 5)
    s.over("Časovač zazvoní, len kým je aplikácia otvorená" in z.text(), "bežia dva pomenované časovače, druhé ťuknutie nespustilo tretí a aplikácia povie, kedy nezazvonia")
    z.fot(str(s.priecinok / "v2-varime.png"))
    z.obnov_stranku()
    cakaj(lambda: len(casovace()) == 2 and "Krok 2 z 3" in z.text(), "časovače a krok po obnovení", 15)
    s.ok("časovače aj krok prežijú obnovenie stránky")
    z.tl("Skončiť varenie").click()
    z.chod("nakupy")
    z.ctx.clock.run_for(15 * MINUTA + 2000)
    oznam = z.s.locator(".toast").filter(has_text="Čas uplynul: Guláš, krok 1")
    oznam.wait_for()
    oznam.get_by_role("button", name="Vypnúť").click()
    oznam.wait_for(state="detached")
    s.ok("časovač sa ozve aj na inej obrazovke a dá sa vypnúť")
    z.chod("recepty")
    cakaj(lambda: len(casovace()) == 1, "jeden časovač", 5)
    z.s.get_by_role("button", name=re.compile("^Zrušiť časovač")).click()
    cakaj(lambda: casovace() == [], "žiadny časovač", 5)

    # Súkromný recept v rodine a jeho zdieľanie; jedálniček naň ukazuje ďalej.
    zaloz_rodinu(z, "Babka", "Doma")
    z.chod("recepty")
    z.s.locator(".karty:not(.zo-zbierky) .karta").filter(has_text="Len ja").click()
    z.menu("Dať do jedálnička")
    okno = z.s.get_by_role("dialog")
    s.over("Ostatní uvidia len jeho názov" in okno.inner_text().replace("\u00a0", " "), "pri súkromnom recepte povie, čo uvidia ostatní")
    okno.get_by_role("button", name="Uložiť").click()
    z.menu("Kto ho uvidí?")
    okno.get_by_role("button", name="Celá rodina").click()
    cakaj(lambda: "Celá rodina" in z.text(), "recept je spoločný", 10)
    z.s.evaluate("location.hash = '#/recepty/jedalnicek'")
    cakaj(lambda: any("Guláš" in x for j in z.jedla().values() for x in j), "guláš v jedálničku", 10)
    z.s.locator(".jedlo").first.click()
    z.s.get_by_role("heading", name="Guláš", level=1).wait_for()
    s.ok("po zdieľaní recept v jedálničku stále vedie na recept")

    # Tlač z počítača.
    def strana(cesta: str) -> tuple[int, tuple[int, int]]:
        z.s.evaluate("(c) => (location.hash = c)", cesta)
        z.s.wait_for_timeout(600)
        pdf = z.s.pdf(prefer_css_page_size=True)
        (s.priecinok / f"v2-{cesta.rsplit('/', 1)[-1][:12]}.pdf").write_bytes(pdf)
        rozmery = [tuple(round(float(x)) for x in m.split()[2:4]) for m in re.findall(rb"/MediaBox\s*\[([^\]]+)\]", pdf)]
        return len(rozmery), rozmery[0]

    recept = z.s.evaluate("location.hash")
    s.over(strana(recept) == (1, (420, 595)), "recept sa tlačí na jednu stranu A5")
    s.over(strana("#/recepty/jedalnicek") == (1, (595, 842)), "jedálniček sa tlačí na jednu stranu A4")

    # Vypnutý modul zmizne z lišty aj z Prehľadu, údaje ostanú.
    z.chod("prehlad")
    z.s.get_by_role("region", name="Dnes varíme", exact=True).wait_for()
    prepni = lambda: (z.chod("nastavenia"), z.tl("Upraviť lištu").click(), okno.get_by_role("switch", name="Recepty").click(), okno.get_by_role("button", name="Hotovo").click())  # noqa: E731
    prepni()
    z.chod("prehlad")
    z.s.get_by_role("region", name="Dnes", exact=True).wait_for()
    s.over(z.s.get_by_role("region", name="Dnes varíme", exact=True).count() == 0 and z.s.locator("nav a", has_text="Recepty").count() == 0, "vypnuté recepty nie sú na lište ani na Prehľade")
    prepni()
    z.chod("prehlad")
    z.s.get_by_role("region", name="Dnes varíme", exact=True).wait_for()
    s.ok("po zapnutí je všetko späť")

    # Dvojnásobné písmo.
    z.ctx.new_cdp_session(z.s).send("Page.setFontSizes", {"fontSizes": {"standard": 32, "fixed": 26}})
    zle: list[str] = []

    def pozri(kde: str) -> None:
        for sirka in (390, 320):
            z.s.set_viewport_size({"width": sirka, "height": 844})
            z.s.wait_for_timeout(120)
            zle.extend(f"{kde}, {sirka} bodov: {x}" for x in z.s.evaluate(VELKE_PISMO))

    def na(cesta: str, caka: str) -> None:
        z.s.evaluate("(c) => (location.hash = c)", cesta)
        z.s.locator(caka).first.wait_for()

    for j, meno in JAZYKY.items():
        na("#/nastavenia", "h1")
        z.s.get_by_role("radio", name=meno, exact=True).check(force=True)
        cakaj(lambda: z.s.evaluate("document.documentElement.lang") == j, f"jazyk {j}")
        na("#/recepty", ".karta")
        pozri(f"{j} recepty")
        na(recept, ".vsetky")
        z.s.locator(".hlava .tl-ikona").last.click()
        pozri(f"{j} recept")
        z.s.locator(".hlava .tl-ikona").first.click()
        z.s.locator(".akcie .tl").last.click()
        okno.wait_for()
        pozri(f"{j} do nákupu")
        z.s.keyboard.press("Escape")
        okno.wait_for(state="detached")
        na(f"{recept}/varit", ".kroky")
        z.s.locator(".cas").first.click()
        pozri(f"{j} varíme")
        z.s.locator("ul .tl-ikona").first.click()
        na("#/recepty/novy", "textarea")
        pozri(f"{j} nový recept")
        na("#/recepty/jedalnicek", ".dni")
        pozri(f"{j} jedálniček")
        z.s.locator(".den .tl-ikona").first.click()
        okno.wait_for()
        pozri(f"{j} jedlo")
        z.s.keyboard.press("Escape")
        okno.wait_for(state="detached")
    s.over(zle == [], "dvojnásobné písmo: " + ("všetko sa zmestí" if not zle else "; ".join(zle)))


HLAS = """() => {
  window.precitane = []
  window.SpeechSynthesisUtterance = function (text) { this.text = text }
  const hlasy = [{ lang: 'sk-SK', localService: false, default: true, name: 'zo siete' }, ...(window.bezHlasu ? [] : [{ lang: 'sk-SK', localService: true, default: false, name: 'v zariadeni' }])]
  let teraz
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => hlasy, addEventListener() {}, speak(v) { teraz = v; window.precitane.push([v.voice.name, v.text]) }, cancel() { teraz = undefined }, get speaking() { return teraz !== undefined } } })
}"""


def skuska_v3(s: Skuska) -> None:
    """Hotová zbierka receptov a čítanie krokov nahlas: vlastná kópia až na požiadanie, hlas len zo zariadenia."""
    z = ucet(s, "babka", hodiny=True)
    zaloz_rodinu(z, "Babka", "Doma")
    z.chod("recepty")
    z.s.get_by_role("heading", name="Zbierka receptov", level=2).wait_for()
    karty = lambda: z.s.locator(".karta b").all_inner_texts()  # noqa: E731
    casti = lambda: [x.replace("\u00a0", " ") for x in z.s.locator("h3.nadpis-casti").all_inner_texts()]  # noqa: E731
    cakaj(lambda: casti() == ["Polievky 16", "Jedlá s mäsom a rybou 39", "Jedlá bez mäsa 23", "Prílohy a šaláty 14", "Raňajky a desiata 22", "Chlieb a pečivo 8", "Sladké 30"], f"časti zbierky: {casti()}", 10)
    s.over(len(karty()) == 7 * 4, f"z každej časti sú na telefóne štyri recepty: {len(karty())}")
    # „Ukázať všetky“ otvorí časť, tlačidlo Späť vráti na to isté miesto a návrat z receptu tiež.
    posun = lambda: z.s.evaluate("document.querySelector('.posun').scrollTop")  # noqa: E731
    z.tl("Ukázať všetky (30): Sladké").scroll_into_view_if_needed()
    z.s.wait_for_timeout(200)
    odkial = posun()
    z.tl("Ukázať všetky (30): Sladké").click()
    cakaj(lambda: casti() == ["Sladké 30"] and len(karty()) >= 24 and z.tl("Sladké").get_attribute("aria-pressed") == "true", f"celá časť: {casti()}, kariet {len(karty())}", 15)
    s.over(z.s.evaluate("document.activeElement.id") == "zbierka-sladke", "čítačka pokračuje nadpisom otvorenej časti")
    # Zoznam pri posúvaní pridáva ďalšie karty, na konci ich je všetkých tridsať.
    cakaj(lambda: (z.s.locator(".karta").last.scroll_into_view_if_needed(), len(karty()) == 30)[1], f"koniec zoznamu: {len(karty())}", 10)
    z.s.locator(".karta").last.scroll_into_view_if_needed()
    z.s.wait_for_timeout(200)
    dolu = posun()
    z.s.locator(".karta").last.click()
    z.s.get_by_role("heading", name="Keď sa nepodarí", level=2).or_(z.tl("Varíme")).first.wait_for()
    z.tl("Späť").click()
    cakaj(lambda: abs(posun() - dolu) < 3 and casti() == ["Sladké 30"], f"po návrate z receptu: {posun()} namiesto {dolu}", 5)
    z.s.go_back()
    cakaj(lambda: len(casti()) == 7 and abs(posun() - odkial) < 3, f"po návrate z časti: {posun()} namiesto {odkial}", 5)
    s.ok("zbierka je rozdelená na časti, celá časť sa otvorí jedným ťuknutím a návrat vedie na to isté miesto")
    z.tl("Rýchle do 30 minút").click()
    cakaj(lambda: "Rascová polievka s vajcom" in karty() and "Hovädzí guláš" not in karty() and len(casti()) > 3 and not any(c.endswith(" 0") for c in casti()), f"rýchle recepty: {casti()}", 5)
    z.tl("Všetko").click()
    z.tl("Sladké").click()
    z.s.get_by_label("Hľadať recept").fill("bryndza")
    cakaj(lambda: karty() == ["Bryndzové halušky so slaninou", "Bryndzové pirohy", "Bryndzová nátierka"] and casti() == ["Jedlá s mäsom a rybou 1", "Jedlá bez mäsa 1", "Raňajky a desiata 1"], f"hľadanie v zbierke: {karty()} {casti()}", 5)
    nakreslene = lambda: z.s.evaluate("[...document.querySelectorAll('.obrazok-jedla img')].map((o) => o.complete && o.naturalWidth > 0)")  # noqa: E731
    cakaj(lambda: nakreslene() == [True] * 3, f"obrázky v zbierke: {nakreslene()}", 10)
    z.fot(str(s.priecinok / "v3-zbierka.png"))
    s.ok("zbierka hľadá vo všetkých častiach aj v surovinách a každý recept má obrázok")
    z.s.get_by_label("Hľadať recept").fill("")
    z.tl("Chlieb a pečivo").click()
    cakaj(lambda: "Chlieb z hrnca bez miesenia" in karty() and "Praženica" not in karty(), f"chleby: {karty()}", 5)
    z.fot(str(s.priecinok / "v3-chleby.png"))
    z.s.locator(".karta").filter(has_text="Chlieb z hrnca").click()
    z.s.get_by_role("heading", name="Keď sa nepodarí", level=2).wait_for()
    s.over("4 h, z toho práca 25 min, začni deň vopred" in z.text() and "Vnútri je lepkavý:" in z.text(), "pri chlebe je práca oddelená od čakania a rady, keď sa nepodarí")
    z.fot(str(s.priecinok / "v3-chlieb.png"))
    z.tl("Späť").click()
    z.s.get_by_label("Hľadať recept").fill("bryndza")
    z.s.locator(".karta").filter(has_text="halušky").click()
    z.s.get_by_role("heading", name="Bryndzové halušky so slaninou", level=1).wait_for()
    s.over("Zatiaľ nevyskúšané" in z.text() and "Napísané pre Poznámkovník, CC BY-SA 4.0" in z.text() and "50 min" in z.text(), "pri recepte je čas, zdroj, licencia a že ho podľa zápisu ešte nikto nevaril")
    s.over(z.tl("Upraviť recept").count() == 0, "recept zo zbierky sa priamo meniť nedá")
    z.fot(str(s.priecinok / "v3-recept.png"))

    # Čítanie nahlas; hlas zo siete sa nepoužije nikdy.
    z.s.evaluate(HLAS)
    precitane = lambda: z.s.evaluate("window.precitane")  # noqa: E731
    z.tl("Varíme").click()
    z.tl("Prečítať nahlas").click()
    cakaj(lambda: len(precitane()) == 1 and precitane()[0][0] == "v zariadeni" and precitane()[0][1].startswith("Slaninu nakrájaj"), f"prečítaný krok: {precitane()}", 5)
    z.tl("Prestať čítať").click()
    s.over(not z.s.evaluate("speechSynthesis.speaking"), "krok prečíta hlas zo zariadenia a druhé ťuknutie ho zastaví")
    z.s.get_by_role("switch", name="Čítať každý krok").click()
    z.tl("Ďalej").click()
    cakaj(lambda: len(precitane()) == 3 and precitane()[2][1].startswith("Vo veľkom hrnci"), "ďalší krok sa číta sám", 5)
    z.fot(str(s.priecinok / "v3-citanie.png"))
    z.tl("Späť").click()
    z.tl("Spustiť časovač: 10 minút").click()
    cakaj(lambda: z.s.evaluate("speechSynthesis.speaking"), "číta sa", 5)
    z.ctx.clock.run_for(10 * MINUTA + 2000)
    z.s.locator(".toast").filter(has_text="Čas uplynul: Bryndzové halušky so slaninou, krok 1").get_by_role("button", name="Vypnúť").wait_for()
    s.over(not z.s.evaluate("speechSynthesis.speaking"), "keď zazvoní časovač, čítanie stíchne")
    z.s.locator(".toast").get_by_role("button", name="Vypnúť").click()
    z.s.evaluate("() => (window.bezHlasu = true)")
    z.s.evaluate(HLAS)
    z.tl("Ďalej").click()
    z.s.locator(".toast").filter(has_text="nie je hlas").wait_for()
    s.over(precitane() == [] and z.s.get_by_role("switch", name="Čítať každý krok").get_attribute("aria-checked") == "false", "bez hlasu v zariadení sa nič neprečíta a aplikácia povie, kde ho pridať")
    z.tl("Skončiť varenie").click()

    # Do vlastných receptov a do rodiny ide až to, čo si človek pridá.
    z.s.evaluate("location.hash = '#/recepty'")
    cakaj(lambda: len(karty()) > 0, "recepty", 10)
    s.over("Moje recepty" not in z.text(), "prezeranie zbierky medzi vlastné recepty nič nepridalo")
    z.s.evaluate("location.hash = '#/recepty/zb-hovadzi-gulas'")
    z.menu("Dať do jedálnička")
    okno = z.s.get_by_role("dialog")
    s.over("len jeho názov" not in okno.inner_text().replace("\u00a0", " "), "o súkromnom recepte sa pri zbierke nehovorí")
    okno.get_by_role("button", name="Uložiť").click()
    z.tl("Otvoriť môj recept").click()
    z.tl("Upraviť recept").wait_for()
    s.over("Celá rodina" in z.text() and "Napísané pre Poznámkovník" in z.text(), "jedálniček vedie na vlastnú kópiu, ktorú vidí rodina a dá sa upraviť")
    z.s.evaluate("location.hash = '#/recepty/zb-palacinky'")
    z.tl("Pridať medzi moje").click()
    z.tl("Upraviť recept").wait_for()
    z.s.evaluate("location.hash = '#/recepty'")
    z.s.get_by_label("Hľadať recept").fill("")
    z.tl("Moje").click()
    cakaj(lambda: karty() == ["Hovädzí guláš", "Palacinky s džemom"], f"vlastné recepty: {karty()}", 5)
    z.tl("Všetko").click()
    z.s.get_by_label("Hľadať recept").fill("guláš")
    cakaj(lambda: karty().count("Hovädzí guláš") == 1, f"guláš raz: {karty()}", 5)
    z.s.get_by_label("Hľadať recept").fill("")
    s.ok("pridané recepty sú medzi vlastnými a každý raz, zbierka ich druhý raz neukáže")
    kresby = lambda: z.s.evaluate("[...document.querySelectorAll('.posun .kresba')].map((o) => o.tagName === 'IMG' && o.complete && o.naturalWidth > 0)")  # noqa: E731
    z.chod("nakupy")
    cakaj(lambda: kresby() == [True], f"obrázok prázdneho zoznamu: {kresby()}", 10)
    z.pridaj_vec("mlieko", "rožky")
    cakaj(lambda: kresby() == [True] * 2, f"obrázky oddelení: {kresby()}", 10)
    s.ok("prázdny nákup aj oddelenia majú obrázok")
    z.s.evaluate("location.hash = '#/recepty'")
    z.s.locator(".zo-zbierky").first.wait_for()
    z.bez_siete()
    z.obnov_stranku()
    cakaj(lambda: len(karty()) > 10, "zbierka bez internetu", 10)
    s.ok("zbierka je aj bez internetu")
    z.s.get_by_label("Hľadať recept").fill("bryndza")
    cakaj(lambda: nakreslene() == [True] * 3, f"videné obrázky bez internetu: {nakreslene()}", 10)
    z.s.evaluate("location.hash = '#/nakupy'")
    cakaj(lambda: kresby() == [True] * 2, f"obrázky oddelení bez internetu: {kresby()}", 10)
    z.s.evaluate("location.hash = '#/napady'")
    z.s.locator(".prazdne .obraz svg").wait_for()
    s.ok("obrázky, ktoré už človek videl, má aj bez internetu; namiesto nevideného je kresba zošita")
    z.s.evaluate("location.hash = '#/recepty/zbierka'")
    z.s.get_by_label("Hľadať recept").wait_for()
    z.so_sietou()

    # Vlastné recepty sa od ôsmich delia tiež. Kategóriu aplikácia odhadne a človek ju zmení jedným ťuknutím.
    for nazov, suroviny in (("Hrachová polievka od mamy", "200 g hrachu"), ("Nedeľný obed", ""), ("Kuracie na smotane", "500 g kuracích pŕs"), ("Cuketové placky", "1 cuketa\n2 vajcia"), ("Babkin koláč", "200 g cukru"), ("Rožky", "500 g múky\n7 g droždia")):
        z.recept(nazov, suroviny)
    z.chod("recepty")
    moje = lambda: [x.replace("\u00a0", " ") for x in z.s.locator("h2.nadpis-casti, h3.nadpis-casti").all_inner_texts()]  # noqa: E731
    cakaj(lambda: moje()[:7] == ["Moje recepty", "Polievky 1", "Jedlá s mäsom a rybou 2", "Jedlá bez mäsa 1", "Chlieb a pečivo 1", "Sladké 2", "Ostatné 1"], f"vlastné recepty po častiach: {moje()}", 10)
    z.fot(str(s.priecinok / "v3-moje.png"))
    z.s.locator(".karta").filter(has_text="Nedeľný obed").click()
    z.tl("Upraviť recept").click()
    s.over(z.s.get_by_role("radio", name="Ostatné", exact=True).is_checked(), "bez surovín aplikácia neháda, či je v jedle mäso")
    z.s.get_by_role("radio", name="Polievky", exact=True).check(force=True)
    z.fot(str(s.priecinok / "v3-kategoria.png"))
    z.tl("Hotovo").click()
    z.chod("recepty")
    cakaj(lambda: moje()[1] == "Polievky 2" and not any(x.startswith("Ostatné") for x in moje()), f"po zmene kategórie: {moje()}", 10)
    z.obnov_stranku()
    cakaj(lambda: len(moje()) > 1 and moje()[1] == "Polievky 2", f"kategória po obnovení: {moje()}", 20)
    s.ok("kategória vlastného receptu sa dá zmeniť vo formulári a ostane")
    z.s.locator(".karta").filter(has_text="Babkin koláč").click()
    z.tl("Upraviť recept").wait_for()
    vlastny = z.s.evaluate("location.hash")

    # Dvojnásobné písmo v oboch jazykoch zbierky; v ostatných o nej nie je nič, vlastné recepty sa však delia tiež.
    z.ctx.new_cdp_session(z.s).send("Page.setFontSizes", {"fontSizes": {"standard": 32, "fixed": 26}})
    zle: list[str] = []
    for j, meno in JAZYKY.items():
        z.s.evaluate("location.hash = '#/nastavenia'")
        z.s.get_by_role("radio", name=meno, exact=True).check(force=True)
        cakaj(lambda: z.s.evaluate("document.documentElement.lang") == j, f"jazyk {j}")
        z.s.evaluate("location.hash = '#/recepty'")
        z.s.locator(".karta").first.wait_for()
        ciele = [("#/recepty", ".stitky"), (f"{vlastny}/upravit", "form fieldset")]
        if j in ("sk", "cs"):
            ciele += [("#/recepty/cast/s_masom", ".zo-zbierky"), ("#/recepty/zb-svieckova", ".nevyskusane"), ("#/recepty/zb-chlieb-z-hrnca", ".rady"), ("#/recepty/zb-svieckova/varit", ".nahlas")]
        else:
            s.over(z.s.locator(".zo-zbierky").count() == 0 and z.s.locator("h2.nadpis-casti").count() >= 5, f"{j}: zbierka sa neponúka, vlastné recepty sú po častiach")
        for cesta, caka in ciele:
            z.s.evaluate("(c) => (location.hash = c)", cesta)
            z.s.locator(caka).first.wait_for()
            for sirka in (390, 320):
                z.s.set_viewport_size({"width": sirka, "height": 844})
                z.s.wait_for_timeout(120)
                zle.extend(f"{j} {cesta}, {sirka} bodov: {x}" for x in z.s.evaluate(VELKE_PISMO))
    s.over(zle == [], "dvojnásobné písmo: " + ("všetko sa zmestí" if not zle else "; ".join(zle)))
    s.bez_chyb()


# Hlas telefónu cez obal: anglický v ňom je, slovenský nie, kým ho človek nepridá v nastaveniach.
HLAS_OBALU = """{
  const invoke = window.__TAURI_INTERNALS__.invoke
  const spatne = window.__TAURI_INTERNALS__.transformCallback
  let ohlas
  window.hlas = { volania: [], jazyky: ['en'], docital: () => ohlas({ index: window.hlas.poradie++, message: { cislo: window.hlas.cislo } }), poradie: 0 }
  const funkcie = new Map()
  window.__TAURI_INTERNALS__.transformCallback = (f) => { const id = spatne(f); funkcie.set(id, f); return id }
  window.__TAURI_INTERNALS__.invoke = async (co, udaje) => {
    const prikaz = co.split('|')[1]
    if (prikaz === 'register_listener' && udaje.event === 'docitane') return void (ohlas = funkcie.get(udaje.handler.id))
    if (!prikaz.startsWith('hlas_')) return invoke(co, udaje)
    window.hlas.volania.push(prikaz === 'hlas_citaj' ? `${udaje.jazyk}: ${udaje.text}` : prikaz)
    if (prikaz === 'hlas_nastavenia') window.hlas.jazyky.push('sk')
    if (prikaz !== 'hlas_citaj') return {}
    if (!window.hlas.jazyky.includes(udaje.jazyk)) throw { code: 'bez_hlasu', message: 'bez_hlasu' }
    window.hlas.cislo = udaje.cislo
    return { hlas: 'v telefóne' }
  }
}"""


# Farba stredu obrázka tak, ako ho vidí človek (aj otočený); podľa nej sa spozná, ktorá fotka to je.
STRED = """(co) => {
  const i = [...document.querySelectorAll(co)].at(-1)
  if (!i || !i.complete || !i.naturalWidth || !i.src.startsWith('blob:')) return null
  const p = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
  p.drawImage(i, i.naturalWidth / 2 - 5, i.naturalHeight / 2 - 5, 10, 10, 0, 0, 1, 1)
  const [r, g, b] = p.getImageData(0, 0, 1, 1).data
  return r > g + 40 && r > b + 40 ? 'cervena' : g > r + 40 && g > b + 40 ? 'zelena' : b > r + 40 && b > g + 20 ? 'modra' : [r, g, b].join()
}"""
V_RECEPTE, V_KARTE, V_PREHLADE = ".ram .fotka img", ".karty:not(.zo-zbierky) .mala img", "section[aria-label='Dnes varíme'] .mala img"
FOTO_FARBY = {"cervena": "#c33a2c", "zelena": "#3f9b46", "modra": "#2f62c4"}


def skuska_v5(s: Skuska) -> None:
    """Vlastná fotka pri recepte (0021): pridanie, rodina, výmena, otočenie, dvaja naraz bez internetu, presun a odstránenie."""
    from PIL import Image

    subory = {f: s.priecinok / f"jedlo-{f}.jpg" for f in FOTO_FARBY}
    for f, subor in subory.items():
        fotky.blocek(subor, farba=FOTO_FARBY[f], sirka=2400, vyska=3200)
    mama = ucet(s, "kucharka")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("kuchar", telefon=False).otvor()
    pridaj_clena(mama, otec, "Otec")
    fotka = lambda z, kde=V_RECEPTE: z.s.evaluate(STRED, kde)  # noqa: E731
    ma = lambda z, f, kde=V_RECEPTE, cas=40: cakaj(lambda: fotka(z, kde) == f, f"{z.meno}: {f} fotka v {kde}, je {fotka(z, kde)}", cas)  # noqa: E731
    malovany = lambda z: z.s.locator(".ram .obrazok-jedla img").is_visible() and z.s.locator(V_RECEPTE).count() == 0  # noqa: E731
    vyber = lambda z, f: z.s.locator("input[type=file]:not([capture])").set_input_files(str(subory[f]))  # noqa: E731
    otazka = lambda z, tl: z.s.get_by_role("dialog").last.get_by_role("button", name=tl, exact=True).click()  # noqa: E731

    def otvor(z: Zariadenie) -> None:
        z.chod("recepty")
        z.s.locator(".karty:not(.zo-zbierky) .karta").filter(has_text="Lívance").click()
        z.s.get_by_role("heading", name="Lívance", level=1).wait_for()

    def ponuka(z: Zariadenie, co: str) -> None:
        z.tl("Fotka receptu").click()
        z.s.get_by_role("menuitem", name=co, exact=True).click()

    mama.recept("Lívance", "250 g múky\n400 ml mlieka", "Vymiešaj cesto.\nPeč z oboch strán.")
    cakaj(lambda: malovany(mama), "maľovaný obrázok", 10)
    mama.tl("Fotka receptu").click()
    s.over([x.strip() for x in mama.s.get_by_role("menuitem").all_inner_texts()] == ["Odfotiť", "Vybrať fotku"] and mama.s.locator("input[capture=environment]").count() == 1, "v telefóne sa recept dá odfotiť aj vybrať hotová fotka")
    mama.s.keyboard.press("Escape")
    s.over(mama.s.evaluate("document.activeElement.getAttribute('aria-label')") == "Fotka receptu", "Esc ponuku zavrie a kurzor ostane na jej tlačidle")
    pokazeny = s.priecinok / "pokazena.jpg"
    pokazeny.write_bytes(b"toto nie je fotka")
    mama.s.locator("input[type=file]:not([capture])").set_input_files(str(pokazeny))
    mama.s.get_by_text("sa nepodarilo otvoriť").first.wait_for()
    s.over(malovany(mama), "súbor, ktorý nie je fotka, sa odmietne s vysvetlením a obrázok ostane")
    vyber(mama, "cervena")
    ma(mama, "cervena")
    otvor(otec)
    ma(otec, "cervena")
    s.ok("fotka od mamy je v recepte aj u otca")
    s.over(otec.s.locator(".ram .obrazok-jedla img").is_visible() is False, "maľovaný obrázok pod ňou nepresvitá")

    # Čo k otcovi naozaj prišlo.
    otec.s.evaluate(fotky.PAMATAJ)
    otec.tl("Otvoriť fotku").click()
    okno = otec.s.locator("dialog:has(.plocha)")
    okno.get_by_text("Toto je zmenšená fotka.").wait_for()
    cakaj(lambda: okno.locator("img").evaluate("(i) => i.complete && i.naturalWidth > 0"), "fotka na celej obrazovke", 20)
    o = fotky.obrazok(okno)
    data = base64.b64decode(o.pop("data"))
    s.over(o["vyska"] == 1600 and o["bajtov"] <= 80_000 and b"Exif" not in data and b"KANARIK" not in data and not dict(Image.open(io.BytesIO(data)).getexif()), f"je čitateľná, do 80 kB a bez miesta, času a modelu telefónu: {o}")
    okno.get_by_role("button", name="Zavrieť", exact=True).click()
    okno.wait_for(state="detached")
    otec.chod("recepty")
    ma(otec, "cervena", V_KARTE)
    strana = otec.s.locator(V_KARTE).evaluate("(i) => [i.naturalWidth, i.getBoundingClientRect().width * devicePixelRatio]")
    s.over(strana[0] <= strana[1] * 1.1, f"v zozname je malý štvorec vypočítaný v zariadení: {strana}")
    otvor(otec)
    otec.menu("Dať do jedálnička")
    otazka(otec, "Uložiť")
    mama.chod("prehlad")
    ma(mama, "cervena", V_PREHLADE, 60)
    s.ok("fotka je aj v „Dnes varíme“ na Prehľade")
    mama.fot(str(s.priecinok / "v4-prehlad.png"))

    # Otočenie a výmena.
    ponuka(otec, "Otočiť doprava")
    otvor(mama)
    ma(mama, "cervena")
    cakaj(lambda: mama.s.locator(V_RECEPTE).evaluate("(i) => i.style.rotate") == "90deg", "otočenie u mamy", 40)
    rozmer = mama.s.evaluate("(c) => { const [i, r] = [document.querySelector(c), document.querySelector('.ram')].map((e) => e.getBoundingClientRect()); return [i.width - r.width, i.height - r.height] }", V_RECEPTE)
    s.over(all(abs(x) < 2 for x in rozmer), f"otočenie platí pre všetkých a otočená fotka vyplní svoje miesto: {rozmer}")
    vyber(mama, "zelena")
    mama.s.get_by_text("Doterajšia zmizne aj ostatným a nedá sa vrátiť.").wait_for()
    otazka(mama, "Zrušiť")
    s.over(fotka(mama) == "cervena", "kto výmenu zruší, má svoju fotku ďalej")
    vyber(mama, "zelena")
    otazka(mama, "Vymeniť")
    for z in (mama, otec):
        ma(z, "zelena", cas=60)
    s.ok("vymenená fotka je u oboch nová")
    mama.obnov_stranku()
    ma(mama, "zelena")

    # Obaja naraz bez internetu: nič sa bez slova nestratí.
    for z in (mama, otec):
        z.vsetko_odoslane()
    for z, f in ((mama, "cervena"), (otec, "modra")):
        z.bez_siete()
        vyber(z, f)
        otazka(z, "Vymeniť")
        ma(z, f)
    for z in (mama, otec):
        z.so_sietou()
    for z in (mama, otec):
        ma(z, "modra", cas=60)
    mama.tl("Otvoriť fotku 2 z 2").click()
    okno = mama.s.locator("dialog:has(.plocha)")
    okno.get_by_text("2 / 2").wait_for()
    okno.get_by_role("button", name="Odstrániť fotku").click()
    otazka(mama, "Odstrániť fotku")
    okno.wait_for(state="detached")
    for z in (mama, otec):
        ma(z, "cervena", cas=60)
        z.tl("Otvoriť fotku").wait_for()
    s.ok("keď fotku bez internetu vymenia dvaja, ostanú obe, všade je hlavná tá istá a prebytočná sa dá odstrániť")

    # Presun k sebe a späť do rodiny.
    mama.menu("Kto ho uvidí?")
    otazka(mama, "Len ja")
    cakaj(lambda: "Len ja" in mama.text(), "recept len pre mamu", 10)
    ma(mama, "cervena")
    otec.s.get_by_text("Tento recept tu už nie je").wait_for(timeout=60_000)
    mama.menu("Kto ho uvidí?")
    otazka(mama, "Celá rodina")
    cakaj(lambda: "Celá rodina" in mama.text(), "recept zase pre rodinu", 10)
    ma(mama, "cervena")
    cakaj(lambda: (otec.chod("recepty"), fotka(otec, V_KARTE))[1] == "cervena", "fotka po presune", 60, 1)
    s.ok("fotka ide s receptom k sebe aj späť do rodiny")

    # Vzhľad: deň, noc, telefón aj počítač.
    otvor(otec)
    ma(otec, "cervena")
    for z in (mama, otec):
        for rezim in ("light", "dark"):
            z.s.emulate_media(color_scheme=rezim)
            z.s.wait_for_timeout(300)
            z.fot(str(s.priecinok / f"v4-fotka-{'telefon' if z is mama else 'pocitac'}-{rezim}.png"))
        z.s.emulate_media(color_scheme="light")

    # Odstránenie klávesnicou.
    otec.tl("Fotka receptu").focus()
    otec.s.keyboard.press("Enter")
    s.over([x.strip() for x in otec.s.get_by_role("menuitem").all_inner_texts()] == ["Vybrať inú", "Otočiť doprava", "Odstrániť fotku"], "na počítači sa Odfotiť neponúka")
    otec.s.keyboard.press("End")
    otec.s.keyboard.press("Enter")
    otec.s.get_by_text("Zmizne aj ostatným a nedá sa vrátiť.").wait_for()
    otazka(otec, "Odstrániť fotku")
    for z in (otec, mama):
        cakaj(lambda: malovany(z), f"{z.meno}: maľovaný obrázok", 60)  # noqa: B023
    s.over(otec.tl("Pridať fotku").count() == 1, "po odstránení je u oboch zase maľovaný obrázok a fotka sa dá pridať znova")
    s.bez_chyb()


def skuska_v4(s: Skuska) -> None:
    """Čítanie nahlas hlasom telefónu v aplikácii pre Android a návod, ako dostať recept z fotky."""
    # ── v aplikácii pre Android číta hlas telefónu ──
    t = s.nove("telefon").otvor("/licencie.txt")
    t.ctx.add_init_script(OBAL_ANDROID)
    t.ctx.add_init_script(HLAS_OBALU)
    t.s.goto(WEB)
    t.tl("Začať písať").click()
    t.s.get_by_role("navigation").wait_for()
    t.s.evaluate("location.hash = '#/recepty/zb-bryndzove-halusky/varit'")
    volania = lambda: [v[:22] for v in t.s.evaluate("window.hlas.volania")]  # noqa: E731
    t.tl("Prečítať nahlas").click()
    oznam = t.s.locator(".toast").filter(has_text="nie je hlas")
    oznam.wait_for()
    s.over(volania()[0].startswith("sk: Slaninu") and t.tl("Prečítať nahlas").is_visible(), "bez slovenského hlasu to aplikácia povie a nič sa netvári, že číta")
    t.fot(str(s.priecinok / "v4-bez-hlasu.png"))
    oznam.get_by_role("button", name="Nastavenia hlasu").click()
    cakaj(lambda: volania()[-1] == "hlas_nastavenia", "tlačidlo vedie do nastavení hlasu", 5)
    t.tl("Prečítať nahlas").click()
    t.tl("Prestať čítať").wait_for()
    t.s.evaluate("window.hlas.docital()")
    t.tl("Prečítať nahlas").wait_for()
    s.ok("po návrate z nastavení sa krok prečíta a tlačidlo sa vráti, keď telefón dočíta")
    t.tl("Prečítať nahlas").click()
    t.tl("Prestať čítať").click()
    cakaj(lambda: volania()[-1] == "hlas_zastav", "zastavenie", 5)
    t.s.get_by_role("switch", name="Čítať každý krok").click()
    cakaj(lambda: volania()[-1].startswith("sk: Slaninu"), "číta sa každý krok", 5)
    t.tl("Skončiť varenie").click()
    cakaj(lambda: volania()[-1] == "hlas_zastav", "odchod z varenia čítanie zastaví", 5)
    s.ok("druhé ťuknutie aj odchod z varenia čítanie zastavia")

    # ── recept z fotky: návod na skopírovanie textu ──
    z = ucet(s, "babka")
    okno = z.s.get_by_role("dialog")
    z.s.evaluate("location.hash = '#/recepty/novy'")
    z.tl("Recept z fotky").click()
    cakaj(lambda: "Google Fotky" in z.text(), "návod", 5)
    s.over("Fotku pri tom spracuje Google" in z.text() and "Win + Shift" not in z.text(), "v telefóne s Androidom je len návod preň a hovorí, že fotku spracuje Google")
    z.fot(str(s.priecinok / "v4-navod.png"))
    okno.get_by_role("button", name="Vložiť celý recept").click()
    pole = z.s.get_by_label("Text receptu")
    pole.fill("Zemiaková polievka\n4 porcie\nSuroviny:\n500 g zemiakov\n2 lyž. oleja\nPostup:\nZemiaky uvaríme.\nPridáme olej.")
    okno.get_by_role("button", name="Rozdeliť", exact=True).click()
    okno.wait_for(state="detached")
    s.over(z.s.get_by_label("Názov").input_value() == "Zemiaková polievka" and "500 g zemiakov" in z.s.get_by_label("Suroviny").input_value(), "z návodu vedie jedno tlačidlo k vloženiu a skopírovaný text sa rozdelí")
    z.tl("Hotovo").click()
    z.s.get_by_role("heading", name="Zemiaková polievka", level=1).wait_for()
    cakaj(lambda: "2 lyžice" in z.text(), "skratka lyž. je lyžica", 5)

    # Dvojnásobné písmo vo všetkých jazykoch.
    z.ctx.new_cdp_session(z.s).send("Page.setFontSizes", {"fontSizes": {"standard": 32, "fixed": 26}})
    zle: list[str] = []
    for j, meno in JAZYKY.items():
        z.s.evaluate("location.hash = '#/nastavenia'")
        z.s.get_by_role("radio", name=meno, exact=True).check(force=True)
        cakaj(lambda: z.s.evaluate("document.documentElement.lang") == j, f"jazyk {j}")
        z.s.evaluate("location.hash = '#/recepty/novy'")
        z.s.locator(".vlozit button").nth(1).click()
        z.s.locator("dialog h2").wait_for()
        for sirka in (390, 320):
            z.s.set_viewport_size({"width": sirka, "height": 844})
            z.s.wait_for_timeout(400)
            zle.extend(f"{j}, {sirka} bodov: {x}" for x in z.s.evaluate(VELKE_PISMO))
        z.s.keyboard.press("Escape")
        z.s.locator("dialog[open]").wait_for(state="detached")
    s.over(zle == [], "dvojnásobné písmo: " + ("všetko sa zmestí" if not zle else "; ".join(zle)))

    s.bez_chyb()


# ───────── o) Dôležité dni a darčeky ─────────


def skuska_o(s: Skuska) -> None:
    """Dôležité dni: človek jedným riadkom aj s meninami, upozornenie včas a len mne, darčeky a plán na Vianoce."""
    z = s.nove("katka", hodiny="2026-11-18T16:00:00+01:00").otvor()
    z.zacni()
    cisty = lambda x: x.replace("\u00a0", " ")  # noqa: E731
    text = lambda nazov: cisty(z.cast(nazov).inner_text())  # noqa: E731

    def fot(meno: str, kto: Zariadenie = z) -> None:
        kto.s.wait_for_timeout(350)  # Okno sa ešte vysúva.
        kto.fot(str(s.priecinok / f"o-{meno}.png"))

    z.chod("dni")
    z.s.get_by_role("heading", name="Na koho nechceš zabudnúť?").wait_for()
    pole = z.s.get_by_label("Nový človek alebo výročie").locator("visible=true")
    s.over(cisty(pole.get_attribute("placeholder")) == "Katka, sestra, 12. 3. 1985" and "Vidíš to len ty" in z.text() and z.s.get_by_role("main").get_by_role("region").count() == 0, "prázdna obrazovka má jedno pole, jeden príklad a vetu, že to nikto iný neuvidí")
    fot("prazdne")

    pole.fill("Katka, sestra, 12. 3. 1985")
    stitky = lambda: [cisty(x) for x in z.s.locator(".stitky").locator("visible=true").locator("button").all_inner_texts()]  # noqa: E731
    cakaj(lambda: stitky() == ["narodeniny 12. marca 1985", "sestra", "meniny 25. novembra"], "štítky", 5)
    fot("stitky")
    pole.press("Enter")
    cakaj(lambda: "Katka" in text("Ľudia"), "Katka v zozname", 5)
    s.over(z.s.get_by_role("dialog").count() == 0 and pole.input_value() == "" and "o 7 dní" in text("Najbližšie dni") and "25. novembra" in text("Najbližšie dni"), "jeden riadok stačí: na nič sa nepýta a meniny zdrobneného mena doplní samo")
    fot("jeden")
    for r in ("Igor, otec, 24. 12. 1966", "Eva 1. 12.", "Milan, dedko, 29. 2. 1948", "výročie svadby 3. 12. 2001"):
        z.zapis_den(r)
    cakaj(lambda: "Výročie svadby" in text("Najbližšie dni"), "všetci zapísaní", 5)
    s.ok("rok netreba, spoznajú sa aj výročia")
    najblizsie = lambda: z.s.evaluate("[...document.querySelectorAll('[aria-label=\"Najbližšie dni\"] .den')].map((d) => [d.querySelector('.nazov').innerText, d.querySelector('.popis')?.innerText ?? '', d.querySelector('.ostava').innerText].map((t) => t.replaceAll('\\u00a0', ' ')))")  # noqa: E731
    s.over(najblizsie() == [["Katka", "meniny", "o 7 dní"], ["Milan", "meniny", "o 9 dní"], ["Eva", "narodeniny", "o 13 dní"], ["Výročie svadby", "25. výročie", "o 15 dní"], ["Igor", "narodeniny, 60 rokov", "o 36 dní"], ["Eva", "meniny", "o 36 dní"]], "najbližšie dni idú za sebou a vek je len tam, kde je známy rok")
    s.over(z.s.locator("[aria-label='Najbližšie dni'] .den", has=z.s.locator(".popis svg")).count() == 2 and "narodeniny 12. marca" in text("Ľudia"), "okrúhle roky majú hviezdu a pri človeku je dátum narodenín, aj keď sú ďaleko")
    fot("zoznam")

    # Človek a jeho darčeky.
    pole.press("Escape")
    z.clovek("Katka")
    napad = lambda: z.s.get_by_label("Nápad na darček", exact=True)  # noqa: E731
    napad().fill("teplé papuče 25 €")
    napad().press("Enter")
    darcek = lambda nazov: z.s.locator(".darcek").filter(has=z.s.locator(".nazov", has_text=re.compile(f"^{re.escape(nazov)}$")))  # noqa: E731
    stav = lambda nazov: cisty(darcek(nazov).locator(".popis").inner_text())  # noqa: E731
    cakaj(lambda: stav("Teplé papuče") == "nápad · 25 €", "nápad s cenou", 5)
    fot("clovek")
    darcek("Teplé papuče").get_by_role("button", name="Pridať do nákupu: Teplé papuče").click()
    z.s.locator(".toast").filter(has_text="vidíš ho len ty").wait_for()
    for tlacidlo, novy in (("Kúpené", "kúpené · 25 €"), ("Zabalené", "zabalené · 25 €")):
        darcek("Teplé papuče").get_by_role("button", name=f"{tlacidlo}: Teplé papuče").click()
        cakaj(lambda: stav("Teplé papuče") == novy, novy, 5)  # noqa: B023
    darcek("Teplé papuče").get_by_role("button", name="Odovzdané: Teplé papuče").click()
    cakaj(lambda: "odovzdané · 25 € · 2026" in text("Už darované"), "darované", 5)
    s.ok("darček ide jedným ťuknutím od nápadu cez kúpené a zabalené k odovzdanému")
    napad().fill("papuče")
    z.s.get_by_text(re.compile("Podobný darček tu už je: Teplé papuče, 2026")).wait_for()
    fot("podobny")
    napad().fill("")
    s.ok("na podobný darček z minulosti upozorní ešte pred uložením")
    z.spat()

    # Meniny sa dajú zmeniť, zosnulý má tichý deň.
    z.zapis_den("Anna, babka, 20. 11. 1940")
    cakaj(lambda: "Anna" in text("Ľudia"), "Anna", 5)
    z.clovek("Anna")
    z.tl("Upraviť").click()
    okno = z.s.get_by_role("dialog")
    fot("okno-osoby")
    okno.get_by_role("switch", name="Už nie je medzi nami").click()
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    cakaj(lambda: "deň spomienky" in text("Najbližšie dni"), "deň spomienky", 5)
    s.over("narodeniny" not in z.text() and "Darčeky" not in z.text() and "meniny" not in z.text().lower(), "kto už nie je medzi nami, nemá narodeniny, meniny ani darčeky, len deň spomienky")
    fot("spomienka")
    z.spat()

    # Plán na Vianoce.
    z.tl("Naplánovať darčeky").click()
    s.over(okno.get_by_label("Názov").input_value() == "Vianoce 2026", "plán sa sám volá podľa roka")
    okno.get_by_label("Rozpočet").fill("100")
    fot("novy-plan")
    okno.get_by_role("button", name="Uložiť").click()
    z.s.get_by_role("heading", level=1, name="Vianoce 2026").wait_for()
    s.over("Ešte bez darčeka: 4" in z.text() and "Anna" not in z.text(), "v pláne sú všetci okrem Anny a vidno, koľkí ešte nič nemajú")
    z.tl("Nápad na darček: Igor").click()
    z.s.get_by_label("Nápad na darček", exact=True).fill("kniha o horách 30 €")
    z.s.get_by_label("Nápad na darček", exact=True).press("Enter")
    darcek("Kniha o horách").get_by_role("button", name="Kúpené: Kniha o horách").click()
    cakaj(lambda: "Kúpené za 30 € z 100 €" in z.text() and "Ostáva 70 €" in z.text() and "Ešte bez darčeka: 3" in z.text(), "súčet plánu", 5)
    fot("plan")
    s.ok("plán ukáže, koľko už stojí, koľko ostáva a kto ešte nič nemá")
    z.spat()
    z.tl("Nový plán darčekov").click()
    okno.get_by_label("Názov").fill("Vianoce 2027")
    okno.get_by_role("checkbox", name=re.compile("Eva")).click()
    okno.get_by_role("button", name="Uložiť").click()
    z.s.get_by_role("heading", level=1, name="Vianoce 2027").wait_for()
    s.over("Eva" in text("Naposledy tu boli aj") and "Kúpené za 0 €" in z.text(), "nový rok pripomenie, kto bol v pláne naposledy a teraz chýba")
    fot("dalsi-rok")
    z.tl("Pridať do plánu: Eva").click()
    cakaj(lambda: z.cast("Naposledy tu boli aj").count() == 0 and "Ešte bez darčeka: 4" in z.text(), "Eva v pláne", 5)
    z.spat()

    # Upozornenia: plán je ten istý ako pri pripomienkach. Pamätný deň je tichý.
    pruh = z.s.locator(".pruh")

    def rano(den: str) -> None:
        z.ctx.clock.fast_forward(z.s.evaluate(f"new Date('{den}T08:00:05+01:00') - Date.now()"))
        z.ctx.clock.run_for(3000)

    z.chod("poznamky")
    rano("2026-11-19")
    pruh.wait_for()
    s.over("Výročie svadby" in cisty(pruh.inner_text()) and "O 14 dní, 25. výročie" in cisty(pruh.inner_text()), "štrnásť dní vopred ráno o ôsmej upozorní")
    fot("pruh")
    pruh.get_by_role("button", name="Zavrieť").click()
    rano("2026-11-20")
    pruh.wait_for()
    t = cisty(pruh.inner_text())
    s.over("Anna" in t and "deň spomienky" in t and "narodeniny" not in t and "tichy" in pruh.get_attribute("class"), "deň spomienky pripomenie potichu a bez slova narodeniny")
    fot("pruh-ticho")
    pruh.get_by_role("button", name="Zavrieť").click()
    rano("2026-11-25")
    pruh.wait_for()
    s.over("Dnes má meniny" in cisty(pruh.inner_text()), "meniny pripomenie v ten deň")
    pruh.get_by_role("button", name="Ukázať").click()
    z.s.get_by_role("heading", level=1, name="Katka").wait_for()
    s.ok("z upozornenia sa ide rovno na človeka")
    z.chod("prehlad")
    z.s.get_by_role("region", name="Dôležité dni").wait_for()
    s.over("Dnes má meniny" in text("Dôležité dni") and "Milan" in text("Najbližších 7 dní") and "Milan" not in text("Dôležité dni"), "Prehľad ukáže dnešné a zajtrajšie dni navrchu, ostatné v agende")
    fot("prehlad")
    z.cast("Dôležité dni").get_by_role("button", name=re.compile("Katka")).click()
    z.s.get_by_role("heading", level=1, name="Katka").wait_for()

    # Tablet, počítač a tma.
    for sirka, rezim in ((820, "den"), (1280, "den"), (1280, "noc"), (390, "noc")):
        z.s.set_viewport_size({"width": sirka, "height": 850})
        z.s.evaluate("([rezim]) => (document.documentElement.dataset.rezim = rezim)", [rezim])
        for adresa, meno in (("dni", "zoznam"), ("clovek", "clovek"), ("plan", "plan")):
            z.s.evaluate("location.hash = '#/dni'")
            z.s.get_by_role("heading", level=1, name="Dôležité dni").wait_for()
            if adresa == "clovek":
                z.clovek("Katka")
            elif adresa == "plan":
                z.cast("Plány darčekov").get_by_role("button", name=re.compile("Vianoce 2026")).click()
                z.s.get_by_role("heading", level=1, name="Vianoce 2026").wait_for()
            fot(f"{meno}-{sirka}-{rezim}")
    s.bez_chyb()


def skuska_o2(s: Skuska) -> None:
    """Dôležité dni sú len moje: rodina ani server ich nevidia, moje druhé zariadenie áno; upozornenie ukáže aj zavretý telefón, kôš vráti zmazané."""
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    mama.chod("dni")
    mama.zapis_den("Kvetoslava Skúšobná, kamarátka, 14. 5.")
    mama.clovek("Kvetoslava Skúšobná")
    mama.s.get_by_label("Nápad na darček", exact=True).fill("porcelánový slon")
    mama.s.keyboard.press("Enter")
    mama.tl("Pridať do nákupu: Porcelánový slon").click()
    mama.s.locator(".toast").filter(has_text="vidíš ho len ty").wait_for()
    mama.vsetko_odoslane()

    pocitac = s.nove("pocitac", telefon=False).otvor()
    pripoj_zariadenie(mama, pocitac)
    # Obrazovka párovania sa ešte zatvára a má vlastné „Späť“.
    pocitac.s.get_by_role("navigation").get_by_role("link").first.wait_for()
    pocitac.chod("dni")
    cakaj(lambda: "Kvetoslava Skúšobná" in pocitac.text(), "človek na druhom zariadení", 60)
    pocitac.clovek("Kvetoslava Skúšobná")
    s.over("Porcelánový slon" in pocitac.text() and "kamarátka" in pocitac.text(), "na mojom druhom zariadení je človek aj s darčekom")
    pocitac.tl("Kúpené: Porcelánový slon").click()
    mama.chod("dni")
    mama.clovek("Kvetoslava Skúšobná")
    cakaj(lambda: "kúpené" in mama.s.locator(".darcek .popis").inner_text(), "stav darčeka na telefóne", 40)
    s.ok("zmena z počítača je o chvíľu aj v telefóne")

    otec.chod("dni")
    otec.s.get_by_role("heading", name="Na koho nechceš zabudnúť?").wait_for()
    otec.chod("nakupy")
    time.sleep(3)
    s.over("slon" not in otec.text().lower(), "otec nevidí človeka, darček ani vec v nákupe")
    slova = [b for x in ("Kvetoslava", "Skúšobná", "kamarátka", "Porcelánový", "porcelánový") for b in podoby(x.encode())]
    poslane = [d for x in (mama, pocitac, otec) for (smer, _, d) in x.ramce if smer == "von"]
    s.over(len(poslane) > 5 and not any(b in d for b in slova for d in poslane), "zo zariadenia neodišlo čitateľné meno ani darček")

    # Kôš.
    mama.tl("Upraviť").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Zmazať").click()
    mama.s.get_by_role("heading", name="Na koho nechceš zabudnúť?").wait_for()
    mama.s.evaluate("location.hash = '#/poznamky/kos'")
    mama.s.get_by_text("Kvetoslava Skúšobná").first.wait_for()
    mama.fot(str(s.priecinok / "o2-kos.png"))
    mama.s.locator("li").filter(has_text="Kvetoslava Skúšobná").get_by_role("button", name=re.compile("Obnoviť")).first.click()
    mama.chod("dni")
    mama.clovek("Kvetoslava Skúšobná")
    s.over("Porcelánový slon" in mama.text(), "zmazaný človek sa z koša vráti aj s darčekmi")

    # Čo do zavretej aplikácie pošle server, má tvar z jadra (testy plánu a balíka); tu ide o to, čo s tým urobí telefón.
    telefon = s.nove("telefon", push=True).otvor()
    telefon.zacni()
    telefon.chod("dni")
    telefon.zapis_den("Oľga, teta, 1. 2. 1950")
    telefon.clovek("Oľga")
    kto = telefon.s.evaluate("location.hash")
    telefon.odloz()
    sprava = lambda kluc, title, body, kedy, **dalsie: json.dumps({"web_push": 8030, "mutable": True, "notification": {"title": title, "body": body, "lang": "sk", "navigate": f"{WEB}/{kto}", "tag": kluc, "data": {"kluc": kluc, "kedy": kedy, "zmeskane": "Zmeškané"}, **dalsie}})  # noqa: E731
    teraz = int(time.time() * 1000)
    telefon.dostane(sprava("skuska-1", "Oľga", "O 14 dní má narodeniny", teraz))
    u = cakaj(telefon.upozornenia, "upozornenie", 20)
    s.over(u[0]["title"] == "Oľga" and not u[0]["silent"], "zavretý telefón ukáže narodeniny")
    telefon.dostane(sprava("skuska-2", "Anna", "Dnes, deň spomienky", teraz - 60 * MINUTA, silent=True))
    tiche = lambda: [x for x in telefon.upozornenia() if x["tag"] == "skuska-2"]  # noqa: E731
    s.over(cakaj(tiche, "deň spomienky", 20)[0] == {**tiche()[0], "title": "Anna", "silent": True}, "deň spomienky príde bez zvuku a ani neskoro nie je „zmeškaný“")
    telefon.vytiahni(u[0]["data"]["navigate"].removeprefix(WEB))
    telefon.s.get_by_role("heading", level=1, name="Oľga").wait_for()
    s.ok("ťuknutie na upozornenie otvorí toho človeka")

    # Kto modul nechce, vypne si ho.
    telefon.chod("nastavenia")
    telefon.s.locator(".lista button").first.click()
    telefon.s.get_by_role("dialog").get_by_role("switch", name="Dôležité dni").click()
    telefon.s.get_by_role("dialog").get_by_role("button", name="Hotovo").click()
    telefon.s.get_by_role("navigation").get_by_text("Viac", exact=True).click()
    s.over("Dôležité dni" not in telefon.s.get_by_role("dialog").inner_text().replace("\u00a0", " "), "vypnutý modul zmizne z ponuky")
    s.bez_chyb()


def skuska_q(s: Skuska) -> None:
    """Rozpočet: výdavok jedným riadkom, mesiac na prvý pohľad, limity, vratka, pravidelná platba s pripomienkou, tabuľka pre Excel a panel, ktorý je najprv vypnutý."""
    z = s.nove("jana", hodiny="2026-12-23T16:00:00+01:00").otvor()
    z.zacni()
    cisty = lambda x: re.sub("[\u00a0\u202f]", " ", x)  # noqa: E731
    text = lambda nazov: cisty(z.cast(nazov).inner_text())  # noqa: E731
    okno = z.s.get_by_role("dialog")
    suma = lambda ktora: cisty(z.s.locator(f"section.mesiac [data-suma={ktora}]").inner_text())  # noqa: E731

    def fot(meno: str, kto: Zariadenie = z) -> None:
        kto.s.wait_for_timeout(350)  # Okno sa ešte vysúva.
        kto.fot(str(s.priecinok / f"q-{meno}.png"))

    z.chod("rozpocet")
    z.s.get_by_role("heading", name="Na čo išli peniaze dnes?").wait_for()
    pole = z.s.get_by_label("Nový výdavok alebo príjem").locator("visible=true")
    s.over(cisty(pole.get_attribute("placeholder")) == "23,40 potraviny" and "Vidíš to len ty." in cisty(z.text()) and z.s.get_by_role("main").get_by_role("region").count() == 0, "prázdna obrazovka má jedno pole, jeden príklad a vetu, že to nikto iný neuvidí")
    fot("prazdne")

    # Jeden riadok stačí.
    pole.fill("23,40 potraviny")
    stitky = lambda: [cisty(x) for x in z.s.locator(".stitky").locator("visible=true").locator("button").all_inner_texts()]  # noqa: E731
    cakaj(lambda: stitky() == ["Potraviny", "23,40 €"], "štítky", 5)
    pole.press("Enter")
    cakaj(lambda: suma("minute") == "23,40 €", "prvý výdavok", 5)
    s.over(okno.count() == 0 and pole.input_value() == "" and "Dnes" in text("Zápisy"), "jeden riadok stačí: na nič sa nepýta, kategória je zo slova a deň je dnešok")
    for r in ("nájom 550", "včera 12.50 obed", "lidl 41,10", "20. 12. darček mame 45", "14. 11. 80 topánky", "3. 10. benzín 52,30", "2. 9. 300 školné"):
        z.zapis_peniaze(r)
    cakaj(lambda: suma("minute") == "672 €", "súčet mesiaca", 5)
    s.over(text("Kategórie").split("\n")[1:9] == ["Bývanie", "550 €", "Potraviny", "77 €", "Darčeky", "45 €"], "kategórie sú od najväčšej a v decembri je len december")
    s.over("Ostáva" not in cisty(z.s.locator("section.mesiac").inner_text()), "kto príjem nezapísal, nevidí záporné „ostáva“")
    z.zapis_peniaze("mzda 1 200")
    cakaj(lambda: suma("ostava") == "528 €" and suma("prijate") == "1 200 €" and suma("minute") == "672 €", "ostáva", 5)
    s.ok("po príjme je na prvý pohľad prijaté, minuté a ostáva")
    fot("mesiac")

    # Tri naposledy použité kategórie sú po ruke a poznámka si pamätá, kam patrí.
    pole.fill("zmrzlina 5")
    naposledy = z.s.get_by_role("group", name="Naposledy použité kategórie")
    cakaj(lambda: stitky()[0] == "Ostatné", "neznáme slovo", 5)
    s.over(naposledy.get_by_role("button").count() == 3, "navrchu sú tri naposledy použité kategórie")
    naposledy.get_by_role("button", name="Škola").click()
    cakaj(lambda: stitky()[0] == "Škola", "zmena jedným ťuknutím", 5)
    fot("stitky")
    pole.press("Enter")
    cakaj(lambda: suma("minute") == "677 €", "zmrzlina", 5)
    pole.fill("zmrzlina 3")
    cakaj(lambda: stitky() == [*["Škola", "3 €"], *stitky()[2:]], "zapamätaná kategória", 5)
    z.s.locator(".stitky").locator("visible=true").get_by_role("button", name="Zmeniť: Škola").click()
    okno.get_by_label("Kategória").select_option(label="Voľný čas")
    okno.get_by_label("Poznámka").fill("Zmrzlina s deťmi")
    fot("okno-zapisu")
    okno.get_by_role("button", name="Uložiť").click()
    cakaj(lambda: suma("minute") == "680 €" and "Zmrzlina s deťmi" in text("Zápisy"), "z okna", 5)
    s.ok("zlá kategória sa opraví jedným ťuknutím a nabudúce už príde správna")
    pole.fill("neviem čo")
    pole.press("Enter")
    z.s.get_by_text("Napíš ešte sumu.").wait_for()
    s.over(pole.input_value() == "neviem čo", "bez sumy sa nič nestratí a povie sa, čo chýba")
    pole.fill("")

    # Limit.
    z.cast("Kategórie").get_by_role("button", name=re.compile("^Potraviny")).click()
    z.s.get_by_role("heading", level=1, name="Potraviny").wait_for()
    z.s.locator("[data-kategoria=potraviny]").click()
    okno.get_by_label("Limit na mesiac").fill("100")
    okno.get_by_role("button", name="Uložiť").click()
    cakaj(lambda: "ostáva 23 € z 100 €" in cisty(z.text()), "limit", 5)
    fot("kategoria")
    s.ok("s limitom pruh aj veta ukážu, koľko ostáva")
    z.spat()
    z.s.locator("section.mesiac").wait_for()
    pruh = z.s.locator(".pruh")
    z.zapis_peniaze("6 pekáreň")
    pruh.wait_for(timeout=30_000)
    s.over("Potraviny" in pruh.inner_text() and "Minutých je 80 % limitu" in cisty(pruh.inner_text()) and "€" not in pruh.inner_text(), "pri osemdesiatich percentách upozorní, bez súm")
    pruh.get_by_role("button", name="Zavrieť").click()
    z.zapis_peniaze("7 pekáreň")
    z.s.wait_for_timeout(3000)
    s.over(pruh.count() == 0, "to isté už tento mesiac nezopakuje")
    z.zapis_peniaze("22,50 mäso")
    pruh.wait_for(timeout=30_000)
    s.over("Limit je vyčerpaný" in cisty(pruh.inner_text()), "na sto percent upozorní druhý raz")
    pruh.get_by_role("button", name="Zavrieť").click()
    s.over("prekročené o 12,50 €, limit je 100 €" in text("Kategórie"), "prekročený limit je povedaný slovom, nielen farbou")
    fot("limit")
    z.obnov_stranku()
    z.s.locator("section.mesiac").wait_for()
    z.s.wait_for_timeout(3000)
    s.over(pruh.count() == 0, "ani po novom otvorení sa limit nehlási znova")

    # Oprava, vratka, zmazanie, kôš.
    zapis = lambda nazov: z.cast("Zápisy").get_by_role("button", name=re.compile(f"^{re.escape(nazov)}"))  # noqa: E731
    zapis("Mäso").click()
    okno.get_by_label("Suma").fill("20,50")
    okno.get_by_role("button", name="Uložiť").click()
    cakaj(lambda: "prekročené o 10,50 €" in text("Kategórie"), "oprava sumy", 5)
    z.zapis_peniaze("vratka 10,50 potraviny")
    cakaj(lambda: "limit 100 € je vyčerpaný" in text("Kategórie") and "+10,50 €" in text("Zápisy"), "vratka", 5)
    s.ok("oprava aj vratka hneď zmenia súčet kategórie")
    zapis("Nájom").click()
    okno.get_by_role("button", name="Zmazať").click()
    cakaj(lambda: "Bývanie" not in text("Kategórie"), "zmazané", 5)
    z.s.locator(".toast").filter(has_text="Zmazané").get_by_role("button", name="Vrátiť").click()
    cakaj(lambda: "Bývanie" in text("Kategórie"), "vrátené", 5)
    zapis("Darček mame").click()
    okno.get_by_role("button", name="Zmazať").click()
    cakaj(lambda: "Darčeky" not in text("Kategórie"), "zmazaný darček", 5)
    z.s.evaluate("location.hash = '#/poznamky/kos'")
    z.s.locator("li").filter(has_text="Darček mame").get_by_role("button", name=re.compile("Obnoviť")).click()
    z.chod("rozpocet")
    cakaj(lambda: "Darčeky" in text("Kategórie"), "z koša", 5)
    s.ok("zmazaný zápis sa dá vrátiť hneď aj z koša")

    # Šesť mesiacov a minulé mesiace.
    s.over(text("Posledných 6 mesiacov").count("€") >= 12 and z.cast("Posledných 6 mesiacov").get_by_role("table").get_by_role("row").count() == 7, "graf má pre čítačku tabuľku so všetkými šiestimi mesiacmi")
    z.cast("Posledných 6 mesiacov").scroll_into_view_if_needed()
    fot("graf")
    z.tl("Predošlý mesiac").click()
    z.s.get_by_role("heading", name="november 2026").wait_for()
    cakaj(lambda: suma("minute") == "80 €" and "Topánky" in text("Zápisy"), "november", 5)
    z.tl("Tento mesiac").click()
    z.s.get_by_role("heading", name="december 2026").wait_for()
    s.ok("medzi mesiacmi sa listuje a jedným ťuknutím sa vráti na tento")

    # Pravidelná platba z výdavku: pripomienka tri dni vopred a „Zaplatené“.
    zapis("Nájom").click()
    okno.get_by_role("button", name="Platím to pravidelne").click()
    okno.get_by_label("Najbližšie").fill("2027-01-05")
    s.over(okno.get_by_label("Za čo").input_value() == "Nájom" and okno.get_by_label("Suma").input_value() == "550" and okno.get_by_label("Upozorniť").input_value() == "3", "z výdavku je pravidelná platba na dve ťuknutia")
    fot("okno-platby")
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    z.menu("Pravidelné platby")
    z.s.get_by_text("Nájom").wait_for()
    s.over("5. januára 2027, každý mesiac" in cisty(z.text()) and z.s.get_by_role("button", name="Zaplatené: Nájom").count() == 0, "platba je v zozname a zaplatiť sa ponúkne, až keď je na rade")
    fot("platby")
    z.chod("poznamky")
    z.ctx.clock.fast_forward(z.s.evaluate("new Date('2027-01-02T08:00:05+01:00') - Date.now()"))
    z.ctx.clock.run_for(3000)
    pruh.wait_for()
    s.over("Nájom" in pruh.inner_text() and "Pravidelná platba, o 3 dni" in cisty(pruh.inner_text()) and "550" not in pruh.inner_text(), "tri dni vopred sa platba pripomenie, bez sumy")
    fot("pruh")
    pruh.get_by_role("button", name="Ukázať").click()
    okno.get_by_label("Za čo").wait_for()
    z.zavri_okno()
    s.ok("z pripomienky sa ide rovno na platbu")
    z.chod("rozpocet")
    s.over("O 3 dni, 5. januára" in text("Treba zaplatiť"), "platba na rade je hneď pod mesiacom")
    fot("zaplatit")
    z.tl("Zaplatené: Nájom").click()
    cakaj(lambda: z.cast("Treba zaplatiť").count() == 0 and suma("minute") == "550 €", "zaplatené", 5)
    z.menu("Pravidelné platby")
    cakaj(lambda: "5. februára" in cisty(z.text()), "ďalšia platba", 5)
    s.ok("„Zaplatené“ zapíše výdavok a platba sa posunie na ďalší mesiac")
    z.spat()

    # Tabuľka pre Excel.
    z.menu("Uložiť tabuľku")
    okno.get_by_role("button", name="Rok 2027").wait_for()
    okno.get_by_label("Od").fill("2026-09-01")
    okno.get_by_label("Do").fill("2027-01-31")
    fot("tabulka")
    with z.s.expect_download() as stiahnute:
        okno.get_by_role("button", name="Uložiť").click()
    obsah = Path(stiahnute.value.path()).read_bytes().decode()
    riadky = obsah.removeprefix("\ufeff").split("\r\n")
    s.over(stiahnute.value.suggested_filename == "rozpocet-2026-09-01-2027-01-31.csv" and obsah.startswith("\ufeff") and riadky[:3] == ["Dátum;Typ;Kategória;Suma;Mena;Poznámka;Kto platí", "2026-09-02;Výdavok;Škola;-300,00;EUR;Školné;", "2026-10-03;Výdavok;Doprava;-52,30;EUR;Benzín;"] and riadky[-2] == "2027-01-05;Výdavok;Bývanie;-550,00;EUR;Nájom;" + riadky[-2].split(";")[-1], "tabuľka má všetky zápisy za zvolené obdobie a presné sumy")

    # Mena a začiatok mesiaca.
    z.menu("Nastavenie rozpočtu")
    okno.get_by_label("Mesiac začína dňom").select_option("10")
    fot("nastavenie")
    okno.get_by_role("button", name="Uložiť").click()
    z.s.get_by_role("heading", name=re.compile("10. decembra – 9. januára")).wait_for()
    cakaj(lambda: suma("prijate") == "1 200 €", "mesiac od výplaty", 5)
    s.ok("mesiac môže začínať dňom výplaty")

    # Panel v Prehľade je vypnutý, kým si ho človek nezapne.
    z.chod("prehlad")
    z.s.locator(".uprava").wait_for()
    s.over(z.cast("Rozpočet").count() == 0, "v Prehľade rozpočet sám od seba nie je")
    z.s.locator(".uprava").click()
    okno.get_by_role("switch", name="Rozpočet").click()
    okno.get_by_role("button", name="Hotovo").click()
    z.cast("Rozpočet").wait_for()
    s.over("Tento mesiac ostáva" in text("Rozpočet"), "zapnutý panel ukáže, koľko tento mesiac ostáva")
    z.cast("Rozpočet").scroll_into_view_if_needed()
    fot("prehlad")
    z.cast("Rozpočet").get_by_role("button").click()
    z.s.locator("section.mesiac").wait_for()

    # Šírky, tma a jazyky s dvojnásobným písmom.
    for sirka, rezim in ((390, "noc"), (820, "den"), (1280, "den"), (1280, "noc"), (390, "den")):
        z.s.set_viewport_size({"width": sirka, "height": 850})
        z.s.evaluate("([rezim]) => (document.documentElement.dataset.rezim = rezim)", [rezim])
        fot(f"hlavna-{sirka}-{rezim}")
    z.ctx.new_cdp_session(z.s).send("Page.setFontSizes", {"fontSizes": {"standard": 32, "fixed": 26}})
    zle: list[str] = []

    def pozri(kde: str) -> None:
        for sirka in (390, 320):
            z.s.set_viewport_size({"width": sirka, "height": 844})
            z.s.wait_for_timeout(120)
            zle.extend(f"{kde}, {sirka} bodov: {x}" for x in z.s.evaluate(VELKE_PISMO))

    def na(cesta: str, caka: str) -> None:
        z.s.evaluate("(c) => (location.hash = c)", cesta)
        z.s.locator(caka).first.wait_for()

    def okno_a_spat(kde: str) -> None:
        okno.wait_for()
        pozri(kde)
        z.s.keyboard.press("Escape")
        okno.wait_for(state="detached")

    for j, meno in JAZYKY.items():
        na("#/nastavenia", "h1")
        z.s.get_by_role("radio", name=meno, exact=True).check(force=True)
        cakaj(lambda: z.s.evaluate("document.documentElement.lang") == j, f"jazyk {j}")  # noqa: B023
        na("#/rozpocet", "section.mesiac")
        pozri(f"{j} rozpočet")
        if j == "de":
            fot("velke-de")
        z.s.locator("[data-zapis]").first.click()
        okno_a_spat(f"{j} zápis")
        z.s.locator(".rozpocet .uzke textarea").fill("15,50 xyz")
        z.s.locator(".stitky button").first.wait_for()
        pozri(f"{j} štítky")
        z.s.locator(".rozpocet .uzke textarea").fill("")
        for i, kde in ((2, "tabuľka"), (3, "nastavenie")):
            z.s.locator(".rozpocet header .menu button").first.click()
            z.s.get_by_role("menuitem").nth(i).click()
            okno_a_spat(f"{j} {kde}")
        na("#/rozpocet/kategoria/potraviny", ".posun > header h1")
        pozri(f"{j} kategória")
        na("#/rozpocet/kategorie", "[data-kategoria]")
        pozri(f"{j} kategórie")
        z.s.locator("[data-kategoria=potraviny]").click()
        okno_a_spat(f"{j} limit")
        na("#/rozpocet/platby", "[data-platba]")
        pozri(f"{j} platby")
        z.s.locator("[data-platba] .co").click()
        okno_a_spat(f"{j} platba")
    s.over(zle == [], "dvojnásobné písmo v piatich jazykoch: " + ("všetko sa zmestí" if not zle else "; ".join(zle)))
    s.bez_chyb()


def skuska_q2(s: Skuska) -> None:
    """Spoločný rozpočet: vidia ho len dospelí, zapisujú naraz a súčty sa zhodnú; súkromný ostáva súkromný a server nečíta nič."""
    cisty = lambda x: re.sub("[\u00a0\u202f]", " ", x)  # noqa: E731
    mama = ucet(s, "mama")
    zaloz_rodinu(mama, "Mama", "Doma")
    otec, dieta = s.nove("otec").otvor(), s.nove("dieta").otvor()
    pridaj_clena(mama, otec, "Otec")
    pridaj_clena(mama, dieta, "Kubko", "Dieťa")

    def spolocny(z: Zariadenie) -> None:
        z.chod("rozpocet")
        z.s.get_by_role("radio", name="Dospelí").check(force=True)
        z.s.get_by_text("Vidia to dospelí v rodine.").wait_for()

    suma = lambda z, ktora="minute": cisty(z.s.locator(f"section.mesiac [data-suma={ktora}]").inner_text())  # noqa: E731
    mama.chod("rozpocet")
    s.over(mama.s.get_by_role("radio", name="Len ja").is_checked() and "Vidíš to len ty." in cisty(mama.text()), "predvolený je súkromný rozpočet a obrazovka to hovorí")
    mama.zapis_peniaze("prekvapenie 77,70")
    cakaj(lambda: suma(mama) == "77,70 €", "súkromný zápis", 5)
    spolocny(mama)
    mama.zapis_peniaze("spoločná polička 120")
    cakaj(lambda: suma(mama) == "120 €", "spoločný zápis", 5)
    spolocny(otec)
    cakaj(lambda: otec.s.locator("section.mesiac").count() == 1 and suma(otec) == "120 €", "druhý dospelý vidí spoločný zápis", 60)
    s.over("platí Mama" in cisty(otec.text()) and "Prekvapenie" not in otec.text(), "druhý dospelý vidí spoločný zápis aj to, kto platí, súkromný nie")
    otec.fot(str(s.priecinok / "q2-spolocny.png"))

    # Obaja naraz, jeden bez internetu.
    mama.bez_siete()
    for i in range(1, 6):
        mama.zapis_peniaze(f"nákup {i},10")
        otec.zapis_peniaze(f"benzín {i},03")
    mama.s.locator("[data-zapis]").filter(has_text="Spoločná polička").click()
    mama.s.get_by_role("dialog").get_by_label("Suma").fill("100")
    mama.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
    mama.so_sietou()
    spolu = "130,65 €"  # 100 + 15,50 + 15,15
    cakaj(lambda: suma(mama) == spolu and suma(otec) == spolu, "zhodné súčty", 60)
    s.ok("obaja zapisujú naraz, aj bez internetu, a súčty sú na cent rovnaké")

    # Dieťa.
    dieta.s.get_by_role("navigation").get_by_text("Viac", exact=True).click()
    s.over("Rozpočet" not in dieta.s.get_by_role("dialog").inner_text(), "dieťa rozpočet v ponuke nemá")
    dieta.s.keyboard.press("Escape")
    dieta.s.evaluate("location.hash = '#/rozpocet'")
    time.sleep(3)
    s.over("polička" not in dieta.text().lower() and "Dospelí" not in dieta.text(), "ani cez adresu sa k nemu nedostane")

    # Rýchly zápis z inej obrazovky: na štítku aj v ozname je, čí rozpočet to je. Naposledy otvorený bol spoločný.
    ktory = mama.s.get_by_role("dialog").get_by_role("button", name=re.compile("^Čí rozpočet"))
    oznam = lambda: cisty(mama.s.locator(".toast").last.inner_text())  # noqa: E731

    def rychlo(text: str) -> None:
        mama.chod("poznamky")
        mama.tl("Zapísať").first.click()
        mama.s.get_by_label("Čo si chceš zapísať?").fill(text)
        mama.s.get_by_role("dialog").get_by_role("button", name=re.compile("^Zmeniť: .*€")).wait_for()

    rychlo("darček pre otca 80 €")
    mama.fot(str(s.priecinok / "q2-darcek.png"))
    mama.uloz_zapis(None)
    cakaj(lambda: "Zapísané" in oznam(), "oznam o zápise", 10)
    darcek = oznam()
    mama.vsetko_odoslane()
    time.sleep(3)
    s.over("darček" not in otec.text().lower() and suma(otec) == spolu, "darček z rýchleho zápisu obdarovaný v spoločnom rozpočte nenájde")
    s.over("(Len ja)" in darcek, "oznam povie, že darček vidím len ja")
    mama.s.locator(".toast").last.get_by_role("button", name="Otvoriť").click()
    mama.s.get_by_text("Vidíš to len ty.").wait_for()
    cakaj(lambda: "Darček pre otca" in cisty(mama.text()), "otvorený ten rozpočet, do ktorého zápis išiel", 10)
    spolocny(mama)
    rychlo("obed 12,50 €")
    s.over(ktory.inner_text().strip() == "Dospelí", "bežný výdavok sa začína v rozpočte, ktorý bol otvorený naposledy, a štítok to hovorí")
    ktory.click()
    cakaj(lambda: ktory.inner_text().strip() == "Len ja", "prepnutý rozpočet", 5)
    s.over(mama.s.evaluate("document.activeElement.tagName") == "TEXTAREA", "prepnutie nechá kurzor v poli, klávesnica sa neschová")
    ktory.focus()
    mama.s.keyboard.press("Enter")
    cakaj(lambda: ktory.inner_text().strip() == "Dospelí", "prepnutie klávesnicou", 5)
    s.over(mama.s.evaluate("document.activeElement.innerText").strip() == "Dospelí", "štítok sa dá prepnúť aj klávesnicou a fokus na ňom ostane")
    mama.uloz_zapis(None)
    cakaj(lambda: "(Dospelí)" in oznam(), "oznam povie, že to vidia dospelí", 10)
    spolu = "143,15 €"
    cakaj(lambda: suma(otec) == spolu, "zápis u druhého dospelého", 60)
    s.ok("výdavok z rýchleho zápisu ide tam, čo je na štítku")
    mama.chod("rozpocet")
    mama.s.get_by_role("radio", name="Len ja").check(force=True)
    mama.s.locator("[data-zapis]").filter(has_text="Darček pre otca").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Zmazať").click()
    mama.s.get_by_role("dialog").wait_for(state="detached")

    # Presun jedného zápisu zo súkromného medzi dospelých.
    mama.s.get_by_role("radio", name="Len ja").check(force=True)
    mama.s.locator("[data-zapis]").filter(has_text="Prekvapenie").click()
    mama.s.get_by_role("dialog").get_by_role("button", name="Presunúť medzi dospelých").click()
    mama.s.get_by_role("heading", name="Na čo išli peniaze dnes?").wait_for()
    cakaj(lambda: "Prekvapenie" in otec.text(), "presunutý zápis u druhého", 60)
    s.over(suma(otec) == "220,85 €", "presunutý zápis je v spoločnom rozpočte práve raz")
    mama.vsetko_odoslane()
    otec.vsetko_odoslane()
    slova = [b for x in ("prekvapenie", "Prekvapenie", "polička", "benzín", "Benzín") for b in podoby(x.encode())]
    poslane = [d for x in (mama, otec) for (smer, _, d) in x.ramce if smer == "von"]
    s.over(len(poslane) > 5 and not any(b in d for b in slova for d in poslane), "zo zariadenia neodišla čitateľná poznámka")

    # Kto modul nechce, vypne si ho.
    otec.chod("nastavenia")
    otec.s.locator(".lista button").first.click()
    otec.s.get_by_role("dialog").get_by_role("switch", name="Rozpočet").click()
    otec.s.get_by_role("dialog").get_by_role("button", name="Hotovo").click()
    otec.s.get_by_role("navigation").get_by_text("Viac", exact=True).click()
    s.over("Rozpočet" not in otec.s.get_by_role("dialog").inner_text(), "vypnutý modul zmizne z ponuky")
    s.bez_chyb()


def skuska_n2(s: Skuska) -> None:
    """Nápady: jedna veta, tri stavy, pripomenutie v pruhu, poznámka s odkazom späť, týždenné prezretie, „Pamätáš si?“, kôš a dve zariadenia."""
    z = s.nove("jana", hodiny="2026-12-23T16:00:00+01:00").otvor()
    z.zacni()
    okno = z.s.get_by_role("dialog")
    pole = z.s.get_by_label("Nový nápad").locator("visible=true")
    toast = z.s.locator(".toast")
    riadok = lambda text: z.s.locator("[data-napad]").filter(has_text=text)  # noqa: E731
    stav = lambda nazov: z.s.locator("#obsah .prepinac label").filter(has_text=nazov).click()  # noqa: E731

    def fot(meno: str) -> None:
        z.s.wait_for_timeout(350)
        z.fot(str(s.priecinok / f"n2-{meno}.png"))

    def o_dni(dni: int) -> None:
        """Človek aplikáciu otvorí o toľko dní."""
        z.s.wait_for_timeout(1000)
        # Hodiny prehliadača preskočia naraz najviac 24 dní.
        for _ in range(dni):
            z.ctx.clock.fast_forward(DEN)
        z.obnov_stranku()
        z.s.locator("nav").wait_for()

    z.chod("napady")
    z.s.get_by_role("heading", name="Čo ti práve napadlo?").wait_for()
    s.over("Vidíš to len ty." in z.text() and z.s.locator("#obsah form").locator("visible=true").count() == 1, "prázdna obrazovka má jedno pole a vetu, že nápady nikto iný neuvidí")
    fot("prazdne")

    # Jedna veta stačí; podobné staršie sú pri písaní po ruke.
    zaciatok = time.monotonic()
    z.zapis_napad("záhradka na balkóne: bylinky a jahody")
    s.zmeraj("nápad od Enter po vyčistené pole", time.monotonic() - zaciatok)
    cakaj(lambda: z.napady() == ["Záhradka na balkóne: bylinky a jahody"], "prvý nápad", 5)
    s.over(okno.count() == 0, "na nič sa nepýta: ani na názov, ani na zošit")
    toast.get_by_role("button", name="Vrátiť").click()
    z.s.get_by_role("heading", name="Čo ti práve napadlo?").wait_for()
    for t in ("Záhradka na balkóne: bylinky a jahody", "Karavan na leto", "Kváskový chlieb", "Kniha fotiek pre starých rodičov", "Hvezdáreň na výročie"):
        z.zapis_napad(t)
    cakaj(lambda: len(z.napady()) == 5, "päť nápadov", 5)
    pole.fill("bylinka na parapet")
    podobne = z.s.get_by_role("group", name="Niečo podobné už máš").locator("visible=true")
    podobne.wait_for()
    s.over(podobne.get_by_role("button").count() == 1 and "Záhradka" in podobne.inner_text(), "pri písaní vidno podobný starší nápad, aj v inom tvare slova")
    fot("podobne")
    pole.fill("")

    # Diktovanie: tlačidlo zameria pole a povie, kde je mikrofón.
    z.s.get_by_role("button", name="Diktovať").locator("visible=true").click()
    navod = z.s.get_by_text("Ťukni na mikrofón na klávesnici telefónu.")
    navod.wait_for()
    s.over(pole.evaluate("(p) => document.activeElement === p") and "Poznámkovník zvuk nedostane" in z.text(), "mikrofón zameria pole, ukáže, kde je na klávesnici, a pravdivo povie, kto reč spracuje")
    fot("diktovanie")
    z.s.locator(".navod").get_by_role("button", name="Zavrieť").click()

    # Pripomenutie a stavy.
    riadok("Karavan").click()
    okno.get_by_role("button", name="Na prázdniny").click()
    s.over("1. 7." in okno.inner_text().replace("\u00a0", " ") and "9:00" in okno.inner_text(), "na prázdniny je 1. júla o 9:00")
    okno.get_by_role("button", name="O týždeň").click()
    fot("okno")
    okno.get_by_role("button", name="Uložiť").click()
    cakaj(lambda: "30. 12." in riadok("Karavan").inner_text().replace("\u00a0", " "), "deň pripomenutia na zozname", 5)
    s.ok("pri nápade je na zozname, kedy sa pripomenie")
    riadok("Kváskový").click()
    okno.locator("label").filter(has_text="Hotové").click()
    okno.get_by_role("button", name="Uložiť").click()
    cakaj(lambda: len(z.napady()) == 4, "hotový nápad odišiel", 5)
    stav("Hotové")
    cakaj(lambda: z.napady() == ["Kváskový chlieb"], "hotové", 5)

    # Rozpracovať: poznámka s textom a odkaz späť; Vrátiť oboje vezme späť.
    stav("Nové")
    riadok("Kniha fotiek").click()
    okno.get_by_role("button", name="Rozpracovať v poznámke").click()
    z.editor().wait_for()
    cakaj(lambda: "Kniha fotiek pre starých rodičov" in z.telo(), "text nápadu v poznámke", 5)
    fot("poznamka")
    z.tl("Z nápadu").click()
    okno.get_by_role("button", name="Otvoriť poznámku").wait_for()
    s.ok("z nápadu je poznámka s jeho textom, z poznámky vedie odkaz na nápad a z nápadu na poznámku")
    z.zavri_okno()
    s.over(z.napady() == ["Kniha fotiek pre starých rodičov"], "otvorí sa zoznam, v ktorom nápad je: Rozpracované")
    stav("Nové")

    # Zahodený je v koši.
    riadok("Hvezdáreň").click()
    okno.get_by_role("button", name="Zahodiť").click()
    cakaj(lambda: len(z.napady()) == 2, "zahodený", 5)
    z.menu("Kôš")
    z.tl("Obnoviť: Hvezdáreň na výročie").click()
    z.chod("napady")
    cakaj(lambda: len(z.napady()) == 3, "obnovený z koša", 5)
    s.ok("zahodený nápad je v koši a dá sa odtiaľ vrátiť")

    # O týždeň: pruh, prezretie. Bez upozornenia, len karta.
    pruh = z.s.locator(".pruh")
    z.s.wait_for_timeout(1000)
    z.ctx.clock.fast_forward(7 * DEN)
    pruh.wait_for(timeout=40_000)
    z.chod("poznamky")
    s.over("Karavan na leto" in pruh.inner_text() and "chceš vrátiť" in pruh.inner_text(), "o týždeň sa nápad pripomenie v pruhu")
    fot("pruh")
    pruh.get_by_role("button", name="Ukázať").click()
    cakaj(lambda: okno.count() == 1 and okno.get_by_label("Čo ti napadlo").input_value() == "Karavan na leto", "pruh otvorí nápad", 10)
    z.zavri_okno()
    karta = z.cast("Čo ti tento týždeň napadlo")
    karta.wait_for()
    s.over("3 nové nápady na prezretie" in karta.inner_text().replace("\u00a0", " "), "nové nápady raz za týždeň čakajú na karte")
    fot("prezretie")
    prvy = karta.locator(".text").inner_text()
    karta.get_by_role("button", name="Ponechať").click()
    cakaj(lambda: karta.locator(".text").inner_text() != prvy, "ďalší nápad", 5)
    z.s.wait_for_timeout(500)
    karta.get_by_role("button", name="Teraz nie").click()
    karta.wait_for(state="detached")
    z.s.wait_for_timeout(1000)
    z.obnov_stranku()
    z.s.locator("[data-napad]").first.wait_for()
    s.over(karta.count() == 0, "„Teraz nie“ platí do ďalšieho týždňa, aj po obnovení")

    # Pamätáš si?: až po mesiaci, jeden za deň, dá sa zavrieť aj vypnúť.
    z.chod("prehlad")
    z.s.locator(".uprava").wait_for()
    spomienka = z.s.locator("[data-spomienka]")
    s.over(spomienka.count() == 0, "týždeň starý nápad sa ešte nepripomína")
    z.chod("poznamky")  # Otvorený Prehľad by za ten mesiac ukázal každý deň iný a tie by sa už nevrátili.
    o_dni(30)
    z.chod("prehlad")
    spomienka.wait_for()
    prva = spomienka.get_attribute("data-spomienka")
    s.over("Pamätáš si?" in spomienka.inner_text() and spomienka.count() == 1, "po mesiaci Prehľad pripomenie jeden starší nápad")
    fot("pamatas")
    z.s.wait_for_timeout(1000)
    z.obnov_stranku()
    spomienka.wait_for()
    s.over(spomienka.get_attribute("data-spomienka") == prva, "v ten istý deň je to stále ten istý")
    z.tl("Dnes už neukazovať").click()
    spomienka.wait_for(state="detached")
    o_dni(1)
    z.chod("prehlad")
    spomienka.wait_for()
    s.over(spomienka.get_attribute("data-spomienka") != prva, "na druhý deň príde iný, zavretý sa nevráti")
    z.chod("napady")
    z.menu("Pripomínať staršie nápady")
    okno.get_by_role("switch", name="Pripomínať staršie nápady").click()
    okno.get_by_role("button", name="Hotovo").click()
    z.chod("prehlad")
    z.s.locator(".uprava").wait_for()
    s.over(spomienka.count() == 0, "pripomínanie starších nápadov sa dá vypnúť")
    # Odoslanie skúša časť n3; tu sú hodiny zariadenia o mesiac pred serverom a ten mu neverí.

    # Vypnutý modul zmizne aj z rýchleho zápisu, nápady ostanú.
    z.chod("nastavenia")
    z.s.get_by_role("switch", name="Tlačidlo na diktovanie").wait_for()
    s.ok("tlačidlo na diktovanie sa dá v Nastaveniach vypnúť")
    z.tl("Upraviť lištu").click()
    okno.get_by_role("switch", name="Nápady").click()
    okno.get_by_role("button", name="Hotovo").click()
    z.chod("poznamky")
    z.s.locator(".zapisat").click()
    okno.locator("textarea").fill("niečo")
    okno.get_by_role("radio", name="Poznámka", exact=True).wait_for()
    s.over(okno.get_by_role("radio", name="Nápad", exact=True).count() == 0, "vypnutý modul sa v rýchlom zápise neponúka")
    okno.locator("textarea").fill("")
    z.zavri_okno()
    s.bez_chyb()


def skuska_n3(s: Skuska) -> None:
    """Rýchly zápis: sám navrhne, kam to patrí, uloží sa na jedno ťuknutie, dá sa vrátiť aj otvoriť, doplniť do poznámky; nápady vidí len ten, čí sú."""
    mama = ucet(s, "mama")
    pole = mama.s.get_by_label("Čo si chceš zapísať?")
    okno = mama.s.get_by_role("dialog")
    toast = mama.s.locator(".toast")
    cisty = lambda x: re.sub("[\u00a0\u202f]", " ", x)  # noqa: E731

    def napis(text: str, kam: str) -> None:
        mama.chod("poznamky")
        mama.s.locator(".zapisat").click()
        pole.fill(text)
        okno.get_by_role("radio").first.wait_for()
        cakaj(lambda: mama.navrh() == kam, f"„{text}“ → {kam}", 5)
        mama.s.wait_for_timeout(350)
        mama.fot(str(s.priecinok / f"n3-{kam.split()[0].lower()}.png"))

    def uloz(sprava: str) -> None:
        zaciatok = time.monotonic()
        mama.uloz_zapis(None)
        toast.filter(has_text=sprava).wait_for()
        s.zmeraj(f"uloženie po oznam „{sprava}“", time.monotonic() - zaciatok)

    otvorit = lambda: toast.get_by_role("button", name="Otvoriť").click()  # noqa: E731
    vratit = lambda: toast.get_by_role("button", name="Vrátiť").click()  # noqa: E731

    napis("Kľúče visia na klinci", "Poznámka")
    uloz("Poznámka je uložená")
    # Prechod do sekundy po zápise k nemu patrí, preto človek najprv chvíľu počká.
    mama.s.wait_for_timeout(1_200)
    mama.chod("nastavenia")
    s.over(toast.count() == 0, "na inej obrazovke oznam o uložení nič nezakrýva")
    mama.chod("poznamky")
    vratit()
    cakaj(lambda: mama.poznamky() == [], "vrátená poznámka", 5)
    napis("o 3 dni 7:00 zobrať kostým", "Pripomienka")
    s.over("7:00" in cisty(okno.locator(".stitky").inner_text()), "čo sa z vety rozpoznalo, vidno ešte pred uložením")
    uloz("7:00")
    otvorit()
    cakaj(lambda: okno.count() == 1 and okno.get_by_label("Čo treba pripomenúť").input_value() == "Zobrať kostým", "otvorená pripomienka", 10)
    mama.zavri_okno()
    napis("kúpiť mlieko a chlieb", "Nákup")
    uloz("Pridané 2 veci")
    otvorit()
    cakaj(lambda: set(mama.veci()) == {"Mlieko", "Chlieb"}, "veci na zozname", 10)
    s.ok("„kúpiť mlieko a chlieb“ sú dve veci na nákupnom zozname, sloveso na ňom nie je")
    napis("23,40 potraviny", "Výdavok")
    uloz("23,40 €")
    otvorit()
    cakaj(lambda: cisty(mama.s.locator("section.mesiac [data-suma=minute]").inner_text()) == "23,40 €", "výdavok v rozpočte", 10)
    napis("Katka, sestra, 12. 3. 1985", "Dôležitý deň")
    uloz("Katka")
    otvorit()
    mama.s.get_by_role("heading", level=1, name="Katka").wait_for()
    napis("nápad: karavan na leto", "Nápad")
    uloz("Nápad je zapísaný")
    otvorit()
    cakaj(lambda: okno.count() == 1 and okno.get_by_label("Čo ti napadlo").input_value() == "Karavan na leto", "otvorený nápad", 10)
    mama.zavri_okno()
    s.ok("šesť viet, šesť správnych miest, každé na jedno ťuknutie; oznam ponúka Vrátiť aj Otvoriť")

    # Návrh sa zmení ťuknutím a drží; dlhší text sa pripomienkou nestratí.
    napis("Porada\nzajtra 7:00 u riaditeľa", "Poznámka")
    okno.get_by_role("radio", name="Pripomienka", exact=True).click()
    pole.fill("Porada\nzajtra 7:00 u riaditeľa\nvziať zošit")
    s.over(mama.navrh() == "Pripomienka", "zvolený cieľ ostane, aj keď človek píše ďalej")
    mama.uloz_zapis(None)
    mama.ma_poznamku("Porada")
    mama.chod("pripomienky")
    cakaj(lambda: "U riaditeľa" in mama.ulohy().get("Zajtra", []), "pripomienka z viacerých riadkov", 5)
    s.ok("z viacerých riadkov je pripomienka a celý text ostane aj ako poznámka")
    napis("kúpiť", "Nákup")
    okno.get_by_role("radio", name="Pripomienka", exact=True).click()
    okno.get_by_role("button", name="Uložiť", exact=True).click()
    mama.s.get_by_role("dialog").nth(1).wait_for()
    s.over(mama.s.get_by_role("dialog").last.get_by_label("Čo treba pripomenúť").input_value() == "Kúpiť", "bez dňa sa okno pripomienky opýta kedy a nič sa nestratí")
    mama.s.keyboard.press("Escape")
    cakaj(lambda: okno.count() == 1, "zavreté okno pripomienky", 5)
    okno.get_by_role("radio", name="Nákup", exact=True).click()
    pole.fill("")
    mama.zavri_okno()

    # Doplniť do poznámky.
    mama.rychly_zapis("Výlety\nhrad")
    napis("jaskyňa pri hrade", "Poznámka")
    okno.get_by_role("button", name="Doplniť do poznámky").click()
    druhe = mama.s.get_by_role("dialog").last
    druhe.locator("[data-doplnit]").first.wait_for()
    s.over("Výlety" in druhe.locator("[data-doplnit]").first.inner_text(), "najpodobnejšia poznámka je prvá")
    druhe.get_by_label("Hľadať v poznámkach").fill("porada")
    cakaj(lambda: druhe.locator("[data-doplnit]").count() == 1 and "Porada" in druhe.locator("[data-doplnit]").inner_text(), "hľadaná poznámka", 5)
    druhe.get_by_label("Hľadať v poznámkach").fill("výlet")
    cakaj(lambda: "Výlety" in druhe.locator("[data-doplnit]").first.inner_text(), "druhé hľadanie", 5)
    mama.fot(str(s.priecinok / "n3-doplnit.png"))
    druhe.locator("[data-doplnit]").first.click()
    toast.filter(has_text="Doplnené na koniec: Výlety").wait_for()
    otvorit()
    mama.editor().wait_for()
    cakaj(lambda: mama.telo().split("\n") == ["hrad", "jaskyňa pri hrade"], "doplnený text", 5)
    mama.zavri_poznamku()
    napis("doplnené omylom", "Poznámka")
    okno.get_by_role("button", name="Doplniť do poznámky").click()
    druhe.get_by_label("Hľadať v poznámkach").fill("výlet")
    cakaj(lambda: druhe.locator("[data-doplnit]").count() == 1, "Výlety", 5)
    druhe.locator("[data-doplnit]").first.click()
    toast.filter(has_text="Doplnené na koniec").wait_for()
    vratit()
    mama.otvor_poznamku("Výlety")
    cakaj(lambda: mama.telo().split("\n") == ["hrad", "jaskyňa pri hrade"], "vrátené doplnenie", 5)
    s.ok("text pribudne na konci poznámky a Vrátiť nechá poznámku presne takú, aká bola")
    mama.zavri_poznamku()

    # Rodina a druhé zariadenie.
    zaloz_rodinu(mama, "Mama", "Doma")
    otec = s.nove("otec").otvor()
    pridaj_clena(mama, otec, "Otec")
    pocitac = s.nove("pocitac", telefon=False).otvor()
    pripoj_zariadenie(mama, pocitac)
    pocitac.s.get_by_role("navigation").get_by_role("link").first.wait_for()
    pocitac.chod("napady")
    cakaj(lambda: pocitac.napady() == ["Karavan na leto"], "nápad na druhom zariadení", 40)
    s.over(pocitac.s.get_by_role("button", name="Diktovať").locator("visible=true").count() == 0, "kde klávesnica mikrofón nemá, tlačidlo sa neukáže")
    pocitac.fot(str(s.priecinok / "n3-pocitac.png"))
    otec.chod("napady")
    otec.s.get_by_role("heading", name="Čo ti práve napadlo?").wait_for()
    s.over(otec.napady() == [], "druhý člen rodiny nápady nevidí")
    s.bez_chyb()



# Údaje platia pre školský rok 2026/2027, preto má skúška pevný deň; inak by po jeho skončení padala.
SKOLSKY_DEN = "2027-01-12T10:00:00+01:00"


def zapni_ucitela(z: Zariadenie) -> None:
    z.chod("nastavenia")
    vypinac = z.s.get_by_role("switch", name="Pre učiteľov")
    vypinac.wait_for()
    if vypinac.get_attribute("aria-checked") == "false":
        vypinac.click()
    z.tl("Otvoriť").click()
    z.s.get_by_role("heading", level=1, name="Pre učiteľov").wait_for()


def skuska_u2(s: Skuska) -> None:
    """Prázdniny v Prehľade aj pre rodiča. Pre učiteľov: vypnuté, kým si to učiteľ nezapne; kraj sa vyberie raz pre všetky zariadenia; z termínu, návrhu a porady je obyčajná pripomienka."""
    cisto = lambda x: re.sub("[\u00a0\u202f]", " ", x)  # noqa: E731

    # Rodič si zapne len panel; kraj si vyberie hneď pri ňom a z panela ide na celý školský rok.
    m = s.nove("mama", hodiny=SKOLSKY_DEN).otvor()
    m.zacni()
    m.chod("prehlad")
    uprava = m.s.locator(".uprava")
    uprava.click()
    okno = m.s.get_by_role("dialog")
    okno.get_by_role("switch", name="Prázdniny").click()
    okno.get_by_label("Kraj alebo okres školy").select_option(label="Košický kraj")
    cakaj(lambda: "Košický kraj" in okno.locator(".zvolena").inner_text(), "zvolený kraj", 5)
    m.fot(str(s.priecinok / "u2-rodic-uprava.png"))
    okno.get_by_role("button", name="Hotovo").click()
    panel = m.cast("Prázdniny")
    panel.wait_for()
    s.over("Polročné prázdniny" in panel.inner_text() and "o 20 dní" in cisto(panel.inner_text()) and "Vyber kraj" not in cisto(panel.inner_text()), "rodič si v Prehľade zapne prázdniny a pri tom vyberie kraj")
    m.fot(str(s.priecinok / "u2-rodic.png"))
    panel.get_by_role("button").click()
    cakaj(lambda: "22. – 26. februára" in cisto(m.s.locator("[data-obdobie=jarne]").inner_text()), "jarné prázdniny kraja", 5)
    m.spat()
    panel.wait_for()
    s.over(m.s.evaluate("location.hash") == "#/prehlad", "z panela sa otvorí celý školský rok a späť je Prehľad")
    m.s.evaluate("location.replace('#/ucitel/rok')")
    m.s.locator("[data-obdobie=letne]").wait_for()
    m.s.evaluate("location.hash = '#/nastavenia'")
    m.s.get_by_role("radio", name="English", exact=True).check(force=True)
    cakaj(lambda: m.s.evaluate("document.documentElement.lang") == "en", "angličtina", 5)
    m.s.evaluate("location.hash = '#/prehlad'")
    uprava.click()
    okno.get_by_role("switch").first.wait_for()
    s.over(okno.get_by_role("switch", name="School holidays").count() == 0, "v jazyku, pre ktorý údaje nie sú, sa panel neponúka")
    m.s.wait_for_timeout(1000)
    m.zatvor()
    z = s.nove("eva", hodiny=SKOLSKY_DEN).otvor()
    z.zacni()
    ponuka = lambda k: k.s.evaluate("[...document.querySelectorAll('nav a, dialog a')].map((a) => a.textContent.trim())")  # noqa: E731
    z.s.get_by_role("navigation").get_by_text("Viac", exact=True).click()
    z.s.get_by_role("dialog").get_by_role("link").first.wait_for()
    s.over(not any("učiteľov" in x for x in ponuka(z)), "kto nie je učiteľ, časť na lište ani pod „Viac“ nemá")
    z.s.keyboard.press("Escape")
    z.chod("prehlad")
    z.cast("Dnes").wait_for()
    s.over(z.cast("Prázdniny").count() == 0, "ani v Prehľade nič nepribudlo")
    zapni_ucitela(z)

    # Kraj.
    hlavne = z.s.locator(".hlavne")
    s.over("Polročné prázdniny" in hlavne.inner_text() and "o 20 dní" in cisto(hlavne.inner_text()), "hore sú najbližšie prázdniny a o koľko dní")
    z.s.get_by_label("Kraj alebo okres školy").select_option(label="Košický kraj")
    cakaj(lambda: "Košický kraj" in z.s.locator(".zvolena").inner_text(), "zvolený kraj", 5)
    z.fot(str(s.priecinok / "u2-telefon.png"))
    z.tl("Celý školský rok").click()
    cakaj(lambda: "22. – 26. februára" in cisto(z.s.locator("[data-obdobie=jarne]").inner_text()), "jarné prázdniny kraja", 5)
    s.over("Do školy: pondelok 1. marca" in cisto(z.s.locator("[data-obdobie=jarne]").inner_text()) and z.tl("Vytlačiť na jednu stranu").count() == 0, "celý rok má jarné prázdniny zvoleného kraja; na telefóne sa netlačí")
    z.spat()

    # Z termínu, z návrhu a z porady vznikne pripomienka; nič iné sa neukladá.
    termin = z.s.locator("[data-termin=t9]")
    z.tl(re.compile("^Ukázať všetky"), presne=False).click()
    zdroj = termin.get_by_role("link")
    s.over(zdroj.get_attribute("href").startswith("https://www.minedu.sk/") and "17. – 18. marca" in cisto(termin.inner_text()) and "Termíny sú overené 23. 10. 2026" in cisto(z.text()), "termín má dátum, odkaz na oficiálny zdroj a deň overenia")
    termin.get_by_role("button").click()
    z.s.locator(".toast").filter(has_text="Pripomenie sa: streda 17. 3.").wait_for()
    cakaj(lambda: termin.get_by_role("button", name=re.compile("^Pripomenie sa: Testovanie 9")).count() == 1, "zvonček sa zmenil na fajku", 5)
    navrhy = lambda: z.s.locator("[data-navrh]").evaluate_all("(v) => v.map((x) => x.dataset.navrh)")  # noqa: E731
    pred = navrhy()
    s.over("hodnotenie-polrok" in pred and "vylet" not in pred, "návrhy sú len tie, ktoré patria k tomuto času roka")
    z.s.get_by_role("button", name="Pridať medzi pripomienky: Uzavrieť hodnotenie za 1. polrok").click()
    cakaj(lambda: navrhy() == [x for x in pred if x != "hodnotenie-polrok"], "prevzatý návrh zmizol", 5)
    z.s.get_by_role("button", name=re.compile("^Neukazovať: Vyskúšať si s deviatakmi")).click()
    cakaj(lambda: "forma-t9" not in navrhy(), "skrytý návrh zmizol", 5)
    z.s.locator(".toast").filter(has_text="Návrh sa už neukáže").get_by_role("button", name="Vrátiť").click()
    cakaj(lambda: "forma-t9" in navrhy(), "vrátený návrh", 5)
    z.s.locator("[data-udalost=porada]").click()
    okno = z.s.get_by_role("dialog")
    cakaj(lambda: okno.get_by_label("Čo treba pripomenúť").input_value() == "Porada", "okno s názvom Porada", 5)
    okno.get_by_label("Čo treba pripomenúť").fill("Porada k polroku")
    okno.get_by_role("button", name="Zajtra", exact=True).click()
    okno.get_by_role("button", name="Uložiť").click()
    okno.wait_for(state="detached")
    udalosti = lambda k: [cisto(x) for x in k.cast("Porady a akcie").locator(".uloha .nazov").all_inner_texts()]  # noqa: E731
    cakaj(lambda: udalosti(z) == ["Porada k polroku"], "porada v zozname", 5)
    s.over("Nepíš sem mená žiakov, známky ani dochádzku" in cisto(z.text()), "aplikácia povie, že údaje žiakov sem nepatria")
    z.chod("pripomienky")
    z.pripomen("dozor na chodbe pozajtra 7:30")
    z.pripomen("poradiť sa s mamou pozajtra")
    cakaj(lambda: sum(len(v) for v in z.ulohy().values()) == 5, f"päť pripomienok: {z.ulohy()}", 5)
    s.over({"Testovanie 9, do 18. marca", "Uzavrieť hodnotenie za 1. polrok"} <= {x for v in z.ulohy().values() for x in v}, "sú to obyčajné pripomienky medzi ostatnými")
    z.chod("ucitel")
    cakaj(lambda: udalosti(z) == ["Porada k polroku", "Dozor na chodbe"], "školské sú aj tie, ktoré človek napísal inde", 5)
    s.ok("dozor napísaný jedným riadkom je medzi školskými, bežná pripomienka nie")

    # Druhé zariadenie: zapnutie aj kraj platia hneď.
    z.s.wait_for_timeout(1000)
    pocitac = s.nove("pocitac", telefon=False, hodiny=SKOLSKY_DEN).otvor()
    pripoj_zariadenie(z, pocitac)
    pocitac.s.get_by_role("navigation").get_by_role("link").first.wait_for()
    cakaj(lambda: any("Pre učiteľov" in x for x in ponuka(pocitac)), "časť na druhom zariadení", 30)
    pocitac.chod("ucitel")
    cakaj(lambda: "Košický kraj" in pocitac.s.locator(".zvolena").inner_text() and udalosti(pocitac) == ["Porada k polroku", "Dozor na chodbe"], "kraj a porady na druhom zariadení", 30)
    s.ok("na druhom zariadení sa nič nezapína ani nevyberá znova")

    # Vypnutie a iný jazyk.
    z.chod("nastavenia")
    z.s.get_by_role("radio", name="English", exact=True).check(force=True)
    cakaj(lambda: z.s.evaluate("document.documentElement.lang") == "en", "angličtina", 5)
    cakaj(lambda: z.s.get_by_role("switch", name="For teachers").count() == 0, "v angličtine sa neponúka", 5)
    z.s.get_by_role("radio", name="Slovenčina", exact=True).check(force=True)
    vypinac = z.s.get_by_role("switch", name="Pre učiteľov")
    vypinac.wait_for()
    vypinac.click()
    cakaj(lambda: not any("Pre učiteľov" in x for x in ponuka(pocitac)), "vypnuté aj na druhom zariadení", 30)
    z.chod("pripomienky")
    s.over(sum(len(v) for v in z.ulohy().values()) == 5, "v angličtine sa neponúka; po vypnutí zmizne všade a pripomienky ostanú")
    s.bez_chyb()


def skuska_u3(s: Skuska) -> None:
    """Pre učiteľov: tlač roka na jednu stranu, odkazy s hľadaním, panel v Prehľade, české okresy, veľké písmo a deň po skončení školského roka."""
    cisto = lambda x: re.sub("[\u00a0\u202f]", " ", x)  # noqa: E731
    z = s.nove("jan", telefon=False, hodiny=SKOLSKY_DEN).otvor()
    z.zacni()
    zapni_ucitela(z)
    stlpce = lambda: z.s.evaluate("getComputedStyle(document.querySelector('.stlpce')).gridTemplateColumns.split(' ').length")  # noqa: E731
    s.over(stlpce() == 2, "na počítači sú dva stĺpce")
    z.s.get_by_label("Kraj alebo okres školy").select_option(label="Bratislavský kraj")
    cakaj(lambda: "Bratislavský kraj" in z.s.locator(".zvolena").inner_text(), "zvolený kraj", 5)
    z.fot(str(s.priecinok / "u3-pocitac.png"))

    # Tlač.
    z.tl("Celý školský rok").click()
    z.tl("Vytlačiť na jednu stranu").wait_for()
    def strany(meno: str) -> list[tuple[int, ...]]:
        pdf = z.s.pdf(prefer_css_page_size=True)
        (s.priecinok / f"u3-{meno}.pdf").write_bytes(pdf)
        return [tuple(round(float(x)) for x in m.split()[2:4]) for m in re.findall(rb"/MediaBox\s*\[([^\]]+)\]", pdf)]
    s.over(strany("rok") == [(595, 842)], "školský rok sa tlačí na jednu stranu A4")
    z.s.emulate_media(media="print")
    papier = z.s.locator(".na-tlac")
    s.over(papier.locator("table").count() == 12 and papier.locator("td.prazdniny").count() == 2 + 16 + 1 + 5 + 6 + 62 and "Bratislavský kraj" in papier.inner_text() and "1. – 5. marca" in cisto(papier.inner_text()), "na papieri je dvanásť mesiacov, vyznačené prázdniny a kraj")
    z.fot(str(s.priecinok / "u3-tlac.png"))
    z.s.emulate_media(media="screen")
    z.spat()

    # Odkazy.
    z.s.locator("button.odkazy").click()
    hladat = z.s.get_by_label("Hľadať v odkazoch")
    hladat.fill("financna")
    odkazy = lambda: z.s.locator("[data-odkaz]").evaluate_all("(v) => v.map((x) => x.dataset.odkaz)")  # noqa: E731
    cakaj(lambda: odkazy() == ["5penazi"], "hľadanie bez diakritiky", 5)
    hladat.fill("nič také")
    z.s.get_by_text("Taký odkaz tu nie je.").wait_for()
    hladat.fill("")
    z.s.get_by_role("button", name="Zákony a pokyny").click()
    cakaj(lambda: "skolsky-zakon" in odkazy() and "5penazi" not in odkazy(), "oblasť", 5)
    vonku = z.s.evaluate("[...document.querySelectorAll('[data-odkaz]')].every((a) => a.target === '_blank' && a.rel.includes('noopener') && a.rel.includes('noreferrer') && a.href.startsWith('https://'))")
    s.over(vonku, "odkazy sa hľadajú, triedia podľa oblasti a otvárajú sa mimo aplikácie")
    z.fot(str(s.priecinok / "u3-odkazy.png"))

    # Prehľad.
    z.chod("prehlad")
    panel = z.cast("Prázdniny")
    panel.wait_for()
    s.over("Polročné prázdniny" in panel.inner_text() and "o 20 dní" in cisto(panel.inner_text()), "Prehľad učiteľa hovorí, o koľko dní sú prázdniny, aj bez zapínania")
    prepni = lambda: (z.s.locator(".uprava").click(), z.s.get_by_role("dialog").get_by_role("switch", name="Prázdniny").click(), z.s.get_by_role("button", name="Hotovo").click())  # noqa: E731
    prepni()
    panel.wait_for(state="detached")
    prepni()
    panel.wait_for()
    s.ok("aj učiteľ ho vypne a znova zapne")
    panel.get_by_role("button").click()

    # Česko a veľké písmo; údaje sú po česky a termíny slovenských skúšok sa nepletú.
    cakaj(lambda: "#/ucitel" in z.s.url, "z panela do časti pre učiteľov", 5)
    z.tl(re.compile("^Zmeniť"), presne=False).click()
    z.s.get_by_label("Kraj alebo okres školy").select_option(label="Kladno")
    cakaj(lambda: "Kladno" in z.s.locator(".zvolena").inner_text(), "zvolený okres", 5)
    s.over(z.s.locator("[data-termin]").count() == 0 and "len pre Slovensko" in cisto(z.cast("Dôležité termíny").inner_text()) and "29. januára" in cisto(z.s.locator(".hlavne").inner_text()), "pri českom okrese sú české prázdniny a o termínoch skúšok povie pravdu")
    z.ctx.new_cdp_session(z.s).send("Page.setFontSizes", {"fontSizes": {"standard": 32, "fixed": 26}})
    s.over(stlpce() == 1, "pri dvojnásobnom písme je aj na počítači jeden stĺpec")
    zle: list[str] = []
    def pozri(kde: str) -> None:
        for sirka in (390, 360, 320):
            z.s.set_viewport_size({"width": sirka, "height": 844})
            z.s.wait_for_timeout(120)
            zle.extend(f"{kde}, {sirka} bodov: {x}" for x in z.s.evaluate(VELKE_PISMO))
    for jazyk, meno, oblast in (("cs", "Čeština", "CZ/Praha 1–5"), ("sk", "Slovenčina", "SK/BB")):
        z.s.evaluate("location.hash = '#/nastavenia'")
        z.s.get_by_role("radio", name=meno, exact=True).check(force=True)
        cakaj(lambda: z.s.evaluate("document.documentElement.lang") == jazyk, f"jazyk {jazyk}", 5)
        z.s.locator("section[aria-label='Pre učiteľov'], section[aria-label='Pro učitele']").wait_for()
        pozri(f"{jazyk} nastavenia")
        z.s.evaluate("location.hash = '#/ucitel'")
        z.s.locator(".zvolena button").click()
        z.s.locator(".oblast select").wait_for()
        pozri(f"{jazyk} výber kraja")
        z.s.locator(".oblast select").select_option(oblast)
        z.s.locator(".zvolena").wait_for()
        if jazyk == "sk":
            z.tl(re.compile("^Ukázať všetky"), presne=False).click()
        pozri(f"{jazyk} pre učiteľov")
        z.s.evaluate("location.hash = '#/ucitel/rok'")
        z.s.locator("[data-obdobie=letne]").wait_for()
        pozri(f"{jazyk} školský rok")
        z.s.evaluate("location.hash = '#/ucitel/odkazy'")
        z.s.locator("[data-odkaz]").first.wait_for()
        pozri(f"{jazyk} odkazy")
        z.s.evaluate("location.hash = '#/prehlad'")
        z.s.locator("[data-prazdniny]").wait_for()
        pozri(f"{jazyk} prehľad")
    z.s.evaluate("location.hash = '#/ucitel'")
    z.s.locator(".hlavne").wait_for()
    z.fot(str(s.priecinok / "u3-velke-pismo.png"))
    s.over(zle == [], "dvojnásobné písmo po slovensky aj po česky: " + ("všetko sa zmestí" if not zle else "; ".join(zle)))

    # Po skončení školského roka sa staré údaje neukazujú ako platné.
    z.s.wait_for_timeout(1000)
    z.zatvor()
    z.hodiny = "2027-09-01T08:00:00+02:00"
    z.otvor("/#/ucitel")
    z.s.get_by_role("heading", name="Školský rok 2026/2027 sa skončil").wait_for()
    s.over(z.s.locator(".hlavne, [data-termin], [data-navrh]").count() == 0 and z.cast("Porady a akcie").count() == 1, "od 1. septembra 2027 staré prázdniny, termíny ani návrhy neukazuje; porady a odkazy ostanú")
    z.s.evaluate("location.hash = '#/ucitel/rok'")
    z.s.wait_for_timeout(500)
    s.over(z.s.locator("[data-obdobie]").count() == 0, "ani na adrese celého roka")
    z.chod("prehlad")
    z.cast("Dnes").wait_for()
    z.s.locator(".uprava").wait_for()
    s.over(z.cast("Prázdniny").count() == 0, "a panel v Prehľade zmizne")
    s.bez_chyb()


# ───────── hry) Hry ─────────


def skuska_hry(s: Skuska) -> None:
    """Hry: úvod, ukladanie v zariadení, výsledok a hra bez internetu."""
    z = ucet(s, "hrac")
    z.chod("hry")
    z.s.locator(".hry .karta").first.wait_for()
    s.over(z.s.locator(".hry .karta").count() >= 4, "úvod ukazuje kartičky hier")
    kod = lambda: z.s.evaluate("performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\\/hry-(?!text-)[a-z]+-[\\w-]{8}\\.js/.test(n)).length")  # noqa: E731
    s.over(kod() == 0, "kód hier sa sťahuje, až keď niektorú otvorí")

    # Sudoku: číslo na pomoc, odchod, návrat na to isté miesto.
    def otvor(hra: str) -> None:
        z.s.evaluate(f"location.hash = '#/hry/{hra}'")
        z.s.locator(".vstup .dole .hlavne").wait_for()

    def hraj(obtaznost: str = "") -> None:
        if obtaznost:
            z.s.get_by_role("radio", name=obtaznost, exact=True).check(force=True)
        z.s.locator(".vstup .dole .hlavne").click()

    otvor("sudoku")
    hraj("Detské")
    cislic = lambda: z.s.locator(".policko.cislo").count()  # noqa: E731
    cakaj(lambda: cislic() >= 18, "zadanie sudoku", 10)
    zadanych = cislic()
    z.tl("Pomoc").click()
    cakaj(lambda: cislic() == zadanych + 1, "číslo na pomoc", 5)
    z.s.go_back()
    cakaj(lambda: "Sudoku" in z.s.locator(".pas").first.inner_text(), "rozohraná hra na úvode", 5)
    z.s.wait_for_timeout(1000)
    z.zatvor()
    z.otvor("/#/hry/sudoku")
    z.tl(re.compile("^Pokračovať"), presne=False).click()
    cakaj(lambda: cislic() == zadanych + 1, "rozohrané sudoku", 10)
    s.ok("rozohrané sudoku je po zatvorení aplikácie tam, kde ostalo")
    while z.s.locator("[role=dialog]").count() == 0 and cislic() < 36:
        z.tl("Pomoc").click()
        z.s.wait_for_timeout(60)
    z.s.get_by_role("dialog").get_by_text("S pomocou").wait_for()
    z.tl("Zmeniť hru").click()
    z.tl("Hrať").wait_for()
    s.over(z.s.get_by_text("Tvoj najlepší výsledok").count() == 0, "výsledok s pomocou sa medzi najlepšie neráta a dohratá hra už rozohraná nie je")

    # Mahjong: dvojica, ktorú ukáže pomoc, zmizne a dá sa vrátiť.
    otvor("mahjong")
    hraj("Srdce")
    kamene = lambda: z.s.locator("button.kamen").count()  # noqa: E731
    cakaj(lambda: kamene() == 60, "60 kameňov srdca", 10)
    z.s.wait_for_timeout(700)
    z.tl("Pomoc").click()
    for id_ in z.s.locator(".kamen.rada").evaluate_all("(k) => k.map((x) => x.dataset.id)"):
        z.s.locator(f"button.kamen[data-id='{id_}']").click()
    cakaj(lambda: kamene() == 58, "dvojica zmizla", 5)
    z.tl("Vrátiť").click()
    cakaj(lambda: kamene() == 60, "dvojica je späť", 5)
    s.ok("mahjong: dvojica zmizne a dá sa vrátiť")

    # Ovocný sad: šípka posunie debničku, ťah sa dá vrátiť a hra počká.
    otvor("ovocie")
    hraj()
    ovocie = lambda: z.s.locator(".debnicka [role=img]").evaluate_all("(k) => k.map((x) => x.getAttribute('aria-label')).sort()")  # noqa: E731
    cakaj(lambda: len(ovocie()) == 2, "dve ovocia na začiatku", 5)
    pred = ovocie()
    for klaves in ("ArrowLeft", "ArrowUp", "ArrowRight"):
        z.s.keyboard.press(klaves)
        if z.tl("Vrátiť").is_enabled():
            break
    cakaj(lambda: ovocie() != pred, "ovocie sa posunulo", 5)
    z.tl("Vrátiť").click()
    cakaj(lambda: ovocie() == pred, "vrátený ťah", 5)
    s.ok("ovocný sad: šípka posunie debničku a ťah sa dá vrátiť")

    # Krtkovia: prvé ťuknutie je bezpečné, pravé tlačidlo zapichne vlajku a s pomocou sa dá odkryť celá záhrada.
    otvor("krtko")
    hraj("Malá")
    policka = z.s.locator(".krtko .policko")
    cakaj(lambda: policka.count() == 63, "63 políčok malej záhrady", 5)
    policka.nth(31).click()
    odkrytych = lambda: z.s.locator(".krtko .policko.odkryte").count()  # noqa: E731
    cakaj(lambda: odkrytych() >= 9, "prvé ťuknutie odkryje aj okolie", 5)
    z.s.locator(".krtko .policko:not(.odkryte)").first.click(button="right")
    s.over(z.s.locator(".krtko .vlajka").count() == 1 and z.s.locator(".krtko .krt").count() == 0, "krtkovia: prvé ťuknutie je bezpečné a vlajka sa dá zapichnúť")
    for _ in range(63):
        if z.s.locator(".krtko .krt").count():
            break
        z.tl("Pomoc").click()
        z.s.wait_for_timeout(30)
    z.s.get_by_role("dialog").get_by_text("S pomocou").wait_for()
    s.ok("krtkovia: pomoc dôjde úvahou až na koniec a nikoho nezobudí")

    # Potrubie: dielik sa otočí a vráti, hra počká po odchode a s pomocou obíde voda celú záhradu.
    otvor("potrubie")
    hraj("Malá")
    dielik = z.s.locator(".potrubie .policko")
    cakaj(lambda: dielik.count() == 30, "30 políčok malej záhrady", 5)
    smery = lambda: dielik.evaluate_all("(p) => p.map((x) => x.getAttribute('aria-label')).join('|')")  # noqa: E731
    na_zaciatku = smery()
    dielik.first.click()
    cakaj(lambda: smery() != na_zaciatku, "dielik sa otočil", 5)
    z.tl("Vrátiť").click()
    cakaj(lambda: smery() == na_zaciatku, "dielik je späť", 5)
    dielik.first.click()
    otocene = smery()
    z.s.wait_for_timeout(900)
    otvor("had")
    z.s.evaluate("location.hash = '#/hry/potrubie'")
    z.tl(re.compile("^Pokračovať"), presne=False).click()
    cakaj(lambda: dielik.count() == 30 and smery() == otocene, "rozohrané potrubie", 5)
    s.ok("potrubie: dielik sa otočí, vráti a rozohraná záhrada počká")
    for _ in range(30):
        if z.s.locator(".potrubie .vyhrate").count():
            break
        z.tl("Pomoc").click()
        z.s.wait_for_timeout(30)
    z.s.get_by_role("dialog").get_by_text("S pomocou").wait_for()
    s.over(z.s.locator(".potrubie .policko:not(.mokre)").count() == 0, "potrubie: voda obíde celú záhradu a hra sa skončí výsledkom")

    # Pexeso: druhá karta otočí ťah.
    otvor("pexeso")
    hraj("12 kariet")
    z.s.wait_for_timeout(900)
    z.s.locator(".karta").nth(0).click()
    z.s.locator(".karta").nth(1).click()
    cakaj(lambda: re.search(r"Ťahy\s*1", z.s.locator(".udaje").inner_text()), "jeden ťah", 5)
    s.ok("pexeso ráta ťahy")

    # Pyramída: podľa pomoci zmizne dvojica alebo kráľ a dá sa vrátiť.
    otvor("pyramida")
    hraj()
    ostava = lambda: z.s.locator(".karta[data-k]:not(.tichy)").count()  # noqa: E731
    cakaj(lambda: ostava() == 52, "52 kariet na stole", 10)
    z.s.wait_for_timeout(1700)
    for _ in range(40):
        z.tl("Pomoc").click()
        z.s.locator(".sukno .rada").first.wait_for()
        for k in z.s.locator(".karta.rada").evaluate_all("(k) => k.map((x) => x.dataset.k)"):
            z.s.locator(f".karta[data-k='{k}']").evaluate("(e) => e.click()")
        if ostava() < 52:
            break
    s.over(ostava() in (50, 51), "pyramída: pomoc nájde dvojicu so súčtom 13 alebo kráľa")
    z.tl("Vrátiť").click()
    cakaj(lambda: ostava() == 52, "karty sú späť", 5)

    # Mlyn vo dvojici: tretí kameň v rade spraví mlyn, zoberie sa jeden súperov a všetko sa dá vrátiť.
    otvor("mlyn")
    z.s.get_by_role("radio", name="2", exact=True).check(force=True)
    hraj()
    bod = lambda p: z.s.locator(f"[data-bod='{p}']")  # noqa: E731
    for p in (0, 9, 1, 10, 2):
        bod(p).click()
    s.over(z.s.locator(".bod.branie").count() == 2, "mlyn: po troch v rade sa ponúkne, čo sa dá zobrať")
    bod(9).click()
    cakaj(lambda: z.s.locator(".figura:not(.prec)").count() == 4, "kameň je zobratý", 5)
    z.tl("Vrátiť").click()
    cakaj(lambda: z.s.locator(".figura:not(.prec)").count() == 4 and z.s.locator(".bod.branie").count() == 0, "ťah je späť", 5)
    bod(5).click()
    z.s.wait_for_timeout(1000)
    z.obnov_stranku()
    z.tl(re.compile("^Pokračovať"), presne=False).click()
    cakaj(lambda: z.s.locator(".figura:not(.prec)").count() == 5, "rozohraný mlyn", 10)
    s.ok("rozohraný mlyn ostal v zariadení")

    # Kocky vo dvojici: odložená kocka sa nehádže, zápis posunie ťah a dá sa vrátiť, celá hra má víťaza.
    otvor("kocky")
    z.s.get_by_role("radio", name="2", exact=True).check(force=True)
    hraj()
    hodit = z.s.locator("[data-hod]")
    hodnoty = lambda: z.s.locator("[data-kocka]").evaluate_all("(k) => k.map((x) => x.dataset.kocka)")  # noqa: E731
    hodit.click()
    z.s.locator("[data-kocka]:enabled").nth(2).click()
    nechana = hodnoty()[2]
    hodit.click()
    z.s.locator("[data-kocka]:enabled").first.wait_for()
    s.over(hodnoty()[2] == nechana, "kocky: odložená kocka ostala, ako bola")
    z.s.locator("[data-riadok='cokolvek']").click()
    s.over(z.s.locator(".hraci li").nth(1).get_attribute("aria-current") == "true", "po zápise ide ďalší hráč")
    z.tl("Vrátiť").click()
    s.over(z.s.locator(".hraci li").nth(0).get_attribute("aria-current") == "true", "zápis sa dá vrátiť, kým sa znova nehodí")
    for kolo in range(26):
        if kolo:
            z.s.locator("[data-hod]:enabled").click()
        z.s.locator("[data-riadok]:enabled").first.click()
    z.s.get_by_role("dialog").get_by_text(re.compile("Víťaz|Remíza")).first.wait_for()
    s.ok("po trinástich kolách oboch hráčov je výsledok")
    z.tl("Zmeniť hru").click()

    # Had narazí sám, keď ho nikto neotočí.
    otvor("had")
    hraj("Rýchla")
    z.s.wait_for_timeout(900)
    z.s.keyboard.press("ArrowRight")
    z.s.get_by_role("dialog").get_by_text("Had si zdriemol").wait_for(timeout=15_000)
    s.ok("had, ktorého nikto neotočí, narazí do plota a hra sa skončí výsledkom")
    z.s.wait_for_timeout(1500)

    # Dvojnásobné písmo v piatich jazykoch: úvod a voľby každej hry.
    z.ctx.new_cdp_session(z.s).send("Page.setFontSizes", {"fontSizes": {"standard": 32, "fixed": 26}})
    zle: list[str] = []
    for jazyk, meno in JAZYKY.items():
        z.s.evaluate("location.hash = '#/nastavenia'")
        z.s.get_by_role("radio", name=meno, exact=True).check(force=True)
        cakaj(lambda: z.s.evaluate("document.documentElement.lang") == jazyk, f"jazyk {jazyk}", 5)
        for hra in ("", "had", "mahjong", "sudoku", "pexeso", "ovocie", "krtko", "potrubie"):
            z.s.evaluate(f"location.hash = '#/hry/{hra}'")
            z.s.locator(".vstup" if hra else ".hry .karta").first.wait_for()
            for sirka in (390, 360, 320):
                z.s.set_viewport_size({"width": sirka, "height": 740})
                z.s.wait_for_timeout(80)
                zle.extend(f"{jazyk} {hra or 'úvod'}, {sirka} bodov: {x}" for x in z.s.evaluate(VELKE_PISMO))
            if hra and jazyk == "de":
                z.s.locator(".vstup .dole .hlavne").click()
                z.s.locator(".stol :is(canvas, .doska, .mriezka, .debnicka)").first.wait_for()
                z.s.wait_for_timeout(300)
                zle.extend(f"{jazyk} {hra} pri hre: {x}" for x in z.s.evaluate(VELKE_PISMO))
    s.over(zle == [], "dvojnásobné písmo v piatich jazykoch: " + ("všetko sa zmestí" if not zle else "; ".join(sorted(set(zle)))))
    z.s.evaluate("location.hash = '#/nastavenia'")
    z.s.get_by_role("radio", name="Slovenčina", exact=True).check(force=True)
    z.s.wait_for_timeout(1000)
    z.zatvor()

    # Bez internetu: čo raz otvoril, to ide; hra sa nikam neposielala.
    ovladaj("web", kam="/neexistuje")
    z.siet("odpojena")
    z.otvor("/#/hry/had")
    hraj()
    z.s.locator(".had canvas").first.wait_for()
    s.ok("raz otvorená hra ide aj bez internetu")
    # Prvú pomoc v tejto skúške nikto neotvoril, stiahla sa s úvodom Oddychu.
    z.s.evaluate("location.hash = '#/hry/prvapomoc'")
    z.s.locator(".situacie button").first.click()
    z.s.locator(".karta .text").first.wait_for()
    s.over(z.s.locator("a[href='tel:112']").count() > 0, "prvá pomoc ide bez internetu aj tomu, kto ju ešte neotvoril")
    z.zatvor()
    ovladaj("web", kam=str(ZOSTAVA))
    z.siet("ide")
    s.bez_chyb()


CASTI = {f.__name__.removeprefix("skuska_"): f for f in (
    skuska_a, skuska_b, skuska_b2, skuska_b3, skuska_b4, skuska_b5, skuska_b6, skuska_c, skuska_c2, skuska_c3, skuska_d, skuska_e, skuska_e2, skuska_e3, skuska_f, skuska_f2, skuska_f3, skuska_g, skuska_g2, skuska_h, skuska_h2, skuska_hry, skuska_i, skuska_j, *aktualizacia.CASTI, *prechod.CASTI, *fotky.CASTI, skuska_k, skuska_l, skuska_m, skuska_n, skuska_n2, skuska_n3, skuska_o, skuska_o2, skuska_p, skuska_q, skuska_q2, skuska_r, skuska_s, skuska_t, skuska_u, skuska_u2, skuska_u3, skuska_v, skuska_v2, skuska_v3, skuska_v4, skuska_v5, skuska_w, skuska_x, skuska_y, skuska_y2, skuska_y3, skuska_y4, skuska_z,
)}
ZOSTAVA = Path()


def main() -> int:
    global ZOSTAVA
    vybrane = sys.argv[1:] or list(CASTI)
    praca = Path(tempfile.mkdtemp(prefix="skusky-celku-"))
    ZOSTAVA = praca / "zostava"
    subprocess.run(["node", str(KOREN / "skusky/zostav.mjs"), str(ZOSTAVA), SYNC], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    sluzby = subprocess.Popen(["node", str(KOREN / "skusky/sluzby.mjs"), str(ZOSTAVA)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=(praca / "sluzby.log").open("w"), text=True)
    vysledky = {}
    try:
        assert sluzby.stdout.readline().strip() == "pripravené", "služby sa nespustili"
        with sync_playwright() as pw:
            for f in [CASTI[c] for c in vybrane]:
                meno = f.__name__.removeprefix("skuska_")
                print(f"── {meno}: {(f.__doc__ or '').strip()}", flush=True)
                ovladaj("novy", nastavenia={})
                ovladaj("web", kam=str(ZOSTAVA))
                ovladaj("podrz")
                s = Skuska(pw, meno, praca)
                zaciatok = time.monotonic()
                try:
                    f(s)
                    vysledky[meno] = {"presla": True}
                except Exception as e:  # noqa: BLE001 – ďalšie časti majú bežať aj po chybe
                    traceback.print_exc()
                    vysledky[meno] = {"presla": False, "chyba": str(e)[:600]}
                    for z in s.zariadenia:
                        if z.s and not z.s.is_closed():
                            try:
                                z.fot(str(praca / f"chyba-{z.meno}.png"))
                                print(f"  {z.meno}: {praca}/chyba-{z.meno}.png · {[r for r in z.konzola if not r.startswith('info')][-6:]}", flush=True)
                            except Exception:  # noqa: BLE001
                                pass
                finally:
                    for z in s.zariadenia:
                        try:
                            z.zatvor()
                        except Exception:  # noqa: BLE001
                            z.zabi()
                        shutil.rmtree(z.profil, ignore_errors=True)
                vysledky[meno] |= {"overene": s.overene, "merania": s.merania, "sekund": round(time.monotonic() - zaciatok, 1)}
    finally:
        sluzby.stdin.close()
        sluzby.wait(15)
    (praca / "vysledky.json").write_text(json.dumps(vysledky, ensure_ascii=False, indent=1))
    zle = [m for m, v in vysledky.items() if not v["presla"]]
    print(f"\n{len(vysledky) - len(zle)} z {len(vysledky)} častí prešlo" + (f"; neprešli: {', '.join(zle)}" if zle else "") + f"\n{praca}/vysledky.json")
    return 1 if zle else 0


if __name__ == "__main__":
    sys.exit(main())
