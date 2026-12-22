# SPDX-License-Identifier: MPL-2.0
"""Skúšky celku: aplikácia v skutočnom prehliadači, skutočný server v miestnom workerd a viac
zariadení naraz, ovládaných cez obrazovku. Spúšťa sa len ručne a miestne, nie v CI:

    python3 skusky/skusky.py            všetko
    python3 skusky/skusky.py a c f      len vybrané časti

Potrebuje /usr/bin/google-chrome a Python s balíkmi playwright a pillow (do projektu nepatria)."""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright  # noqa: E402

from zariadenie import KOREN, Zariadenie, cakaj, ovladaj, server  # noqa: E402

SYNC = "http://localhost:4874"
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


def pripoj_zariadenie(stare: Zariadenie, nove: Zariadenie, *, snima: str = "nove") -> None:
    """Nové čisté zariadenie k môjmu účtu. `snima`: ktoré zariadenie drží fotoaparát."""
    nove.tl("Už Poznámkovník používam").click()
    nove.tl(re.compile("^Moje"), presne=False).click()
    if snima == "nove":
        stare.ukaz_kod("zariadenie")
        nove.nastav_kameru(stare)
        nove.tl("Nasnímať kód").click()
    else:
        nove.tl("Ukázať kód").click()
        stare.nastav_kameru(nove)
        stare.chod("rodina")
        stare.tl("Pridať moje zariadenie").click()
        stare.tl("Nasnímať kód").click()
    kod = nove.kontrolny_kod()
    nove.tl("Pripojiť").click()
    stare.opis_kod(kod)
    stare.pripojene()
    nove.pripojene()


def zaloz_rodinu(z: Zariadenie, meno: str, nazov: str) -> None:
    z.chod("rodina")
    z.tl("Založiť rodinu").click()
    z.s.get_by_label("Ako ťa majú ostatní vidieť?").fill(meno)
    z.s.get_by_label("Ako sa bude volať?").fill(nazov)
    z.s.get_by_role("dialog").get_by_role("button", name="Založiť rodinu").click()
    z.s.get_by_role("heading", name=nazov).wait_for()
    z.tl("Pridať člena").wait_for()


def pridaj_clena(hlavny: Zariadenie, novy: Zariadenie, meno: str, rola: str = "Dospelý") -> None:
    """Čisté zariadenie nového človeka nasníma kód od toho, kto rodinu spravuje."""
    novy.tl("Už Poznámkovník používam").click()
    novy.tl(re.compile("^Pridávam sa k rodine"), presne=False).click()
    novy.s.get_by_label("Ako ťa má rodina vidieť?").fill(meno)
    novy.s.get_by_role("radio", name=rola, exact=True).click()
    novy.tl("Pokračovať").click()
    hlavny.ukaz_kod("clen")
    novy.nastav_kameru(hlavny)
    novy.tl("Nasnímať kód").click()
    kod = novy.kontrolny_kod()
    novy.tl("Pripojiť").click()
    hlavny.s.get_by_role("heading", name=f"Pripája sa {meno}").wait_for()
    hlavny.opis_kod(kod)
    hlavny.pripojene()
    novy.pripojene()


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
    z.zabi()
    z.otvor()
    z.otvor_poznamku("Zalievanie kvetov")
    s.over(z.telo() == "fikus raz za týždeň a kaktus raz za mesiac", "dopísaný text prežije násilné ukončenie hneď po zatvorení poznámky")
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
    druhe.goto("http://localhost:4873/")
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
    c.tl("Pripojiť").click()
    a.opis_kod("%06d" % ((int(kod) + 1) % 1_000_000))
    a.s.get_by_text("Čísla nesedia.").wait_for()
    s.over(c.s.get_by_text("Pripája sa…").count() == 1, "po zlom kóde sa nič neodovzdá a dá sa opísať znova")
    a.opis_kod(kod)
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
    c.tl("Pripojiť").click()
    for i in range(3):
        a.opis_kod("%06d" % ((int(kod) + 7 + i) % 1_000_000))
        if i < 2:
            a.s.get_by_text("Čísla nesedia.").wait_for()
            cakaj(lambda: a.s.get_by_label("Opíš 6 čísel z druhého zariadenia").input_value() == "", "vymazané pole")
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
    kod_c = c.kontrolny_kod()
    kod_a = a.kontrolny_kod()
    s.over(kod_a != kod_c, "obe strany ukazujú vlastné čísla")
    c.opis_kod(kod_a)
    a.opis_kod(kod_c)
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


# ───────── c) Rodina ─────────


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
    mama.s.get_by_text("Vidí rodina.").wait_for()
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
    mama.s.get_by_text("Vidia dospelí.").wait_for()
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
    prislo = b"\n".join(x[2] for x in dcera.ramce)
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
    mama.s.get_by_text("Vidia dospelí.").wait_for()
    dcera.zavri_poznamku()
    cakaj(lambda: not any("Prázdniny" in p for p in dcera.poznamky()), "poznámka zmizla dcére", 40)
    s.ok("keď mama spoločnú poznámku nechá len dospelým, dcére zmizne")
    s.bez_chyb()


CASTI = {"a": [skuska_a], "b": [skuska_b, skuska_b2], "c": [skuska_c]}
ZOSTAVA = Path()


def main() -> int:
    global ZOSTAVA
    vybrane = sys.argv[1:] or list(CASTI)
    praca = Path(tempfile.mkdtemp(prefix="skusky-celku-"))
    ZOSTAVA = praca / "zostava"
    subprocess.run(["node", str(KOREN / "skusky/zostav.mjs"), str(ZOSTAVA), SYNC], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    sluzby = subprocess.Popen(["node", str(KOREN / "skusky/sluzby.mjs"), str(ZOSTAVA)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    vysledky = {}
    try:
        assert sluzby.stdout.readline().strip() == "pripravené", "služby sa nespustili"
        with sync_playwright() as pw:
            for f in [f for c in vybrane for f in CASTI.get(c) or [globals()[f"skuska_{c}"]]]:
                meno = f.__name__.removeprefix("skuska_")
                print(f"── {meno}: {(f.__doc__ or '').strip()}", flush=True)
                ovladaj("novy", nastavenia={})
                ovladaj("web", kam=str(ZOSTAVA))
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
