# SPDX-License-Identifier: MPL-2.0
"""Hlavná cesta aplikácie vo WebKite, jadre prehliadača Safari. Miestne:

    python3 skusky/webkit.py            všetko (asi 2 minúty)
    python3 skusky/webkit.py strata     len vybrané časti: zapis, dve, strata, verzia, oddych

Potrebuje balíky webkit2gtk-driver a xvfb a Python s balíkom pillow (do projektu nepatria).
WebKitGTK nie je iPhone: klávesnicu, výrez, fotoaparát, zdieľanie, tlač a aplikáciu na ploche neoverí.
Na to je docs/prevadzka/skuska-iphone.md."""

from __future__ import annotations

import base64
import glob
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import traceback
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

PORT = int(os.environ.get("SKUSKY_PORT", 4883))
# V rýchlom zápise ťukne na Poznámka (kým sa ciele nenačítali, netreba) a uloží.
ULOZ_POZNAMKU = "document.querySelector('dialog input[value=poznamka]')?.click(); document.querySelector('dialog .hlavne').click()"
WEB, SYNC, OVLADANIE = (f"http://localhost:{PORT + i}" for i in range(3))
KOREN = Path(__file__).resolve().parent.parent
AGENT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1 zariadenie/"
PRVOK = "element-6066-11e4-a52e-4f735466cecf"
CTRL, ENTER, DELETE, HOME = "\ue009", "\ue007", "\ue017", "\ue011"

PROSTREDIE = {k: h for k, h in os.environ.items() if not k.lower().endswith("_proxy")}
PROSTREDIE |= {"WEBKIT_DISABLE_COMPOSITING_MODE": "1", "LIBGL_ALWAYS_SOFTWARE": "1"}
if os.geteuid() == 0:
    # Ako root sa izolácia procesov WebKitu nespustí. Otvára sa len naša stránka z tohto stroja.
    PROSTREDIE["WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS"] = "1"
siet = urllib.request.build_opener(urllib.request.ProxyHandler({}))


class Chyba(Exception):
    pass


def cakaj(podmienka, popis: str, cas: float = 20):
    koniec, posledna = time.monotonic() + cas, None
    while time.monotonic() < koniec:
        try:
            posledna = podmienka()
            if posledna:
                return posledna
        except Chyba as e:  # stránka sa práve mení
            posledna = e
        time.sleep(0.15)
    raise AssertionError(f"Nedočkal som sa: {popis} (naposledy {posledna!r})")


def ovladaj(prikaz: str, **udaje) -> None:
    siet.open(urllib.request.Request(OVLADANIE, json.dumps({"prikaz": prikaz, **udaje}).encode()), timeout=60).read()


def zavri_skupinu(p: subprocess.Popen) -> None:
    for s in (signal.SIGTERM, signal.SIGKILL):
        try:
            os.killpg(p.pid, s)
        except ProcessLookupError:
            break
        time.sleep(1)
    p.wait()


class Telefon:
    """Jedno zariadenie: vlastný profil, ovládané protokolom W3C WebDriver."""

    def __init__(self, meno: str, priecinok: Path, port: int):
        self.meno, self.stiahnute = meno, priecinok / f"stiahnute-{meno}"
        self.stiahnute.mkdir(exist_ok=True)
        self.p = subprocess.Popen(
            ["xvfb-run", "-a", "-s", "-screen 0 1400x1200x24", "WebKitWebDriver", f"--port={port}"],
            env=PROSTREDIE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True,
        )
        self.zaklad = f"http://127.0.0.1:{port}"
        try:
            cakaj(lambda: self.v("GET", "/status"), "WebKitWebDriver")
            argumenty = [f"--profil={priecinok / f'profil-{meno}'}", f"--agent={AGENT}{meno}", f"--stiahnute={self.stiahnute}"]
            r = self.v("POST", "/session", {"capabilities": {"alwaysMatch": {"webkitgtk:browserOptions": {"binary": str(priecinok / "okno"), "args": argumenty}}}})
            self.zaklad += f"/session/{r['sessionId']}"
            self.v("POST", "/window/rect", {"width": 390, "height": 844})
        except BaseException:
            zavri_skupinu(self.p)
            raise

    def __enter__(self) -> "Telefon":
        return self

    def __exit__(self, *_) -> None:
        zavri_skupinu(self.p)

    def v(self, sposob: str, cesta: str, udaje: dict | None = None):
        r = urllib.request.Request(self.zaklad + cesta, None if sposob != "POST" else json.dumps(udaje or {}).encode(), method=sposob)
        try:
            with siet.open(r, timeout=60) as o:
                return json.loads(o.read())["value"]
        except urllib.error.HTTPError as e:
            raise Chyba(e.read().decode()[:500]) from e
        except urllib.error.URLError as e:
            raise Chyba(str(e)) from e

    def js(self, kod: str, *a):
        return self.v("POST", "/execute/sync", {"script": kod, "args": list(a)})

    def text(self) -> str:
        return self.js("return document.body.innerText").replace("\u00a0", " ")

    def je(self, text: str, cas: float = 20) -> None:
        cakaj(lambda: text in self.text(), f"{self.meno}: „{text}“", cas)

    def prvok(self, css: str):
        """Prvý viditeľný prvok."""
        return cakaj(lambda: self.js("return [...document.querySelectorAll(arguments[0])].find((x) => x.checkVisibility()) ?? null", css), f"{self.meno}: {css}")

    def klik(self, prvok) -> None:
        # Cez tlačidlo sa ešte môže zatvárať predošlé okno; človek počká, kým zmizne.
        for pokus in range(20):
            try:
                return self.v("POST", f"/element/{prvok[PRVOK]}/click")
            except Chyba as e:
                if pokus == 19 or "click intercepted" not in str(e):
                    raise
                time.sleep(0.25)

    def pis(self, prvok, text: str) -> None:
        self.v("POST", f"/element/{prvok[PRVOK]}/value", {"text": text})

    def tl(self, nazov: str) -> None:
        """Ťukne na tlačidlo podľa viditeľného alebo čítaného mena; pri zhode na posledné."""
        self.klik(cakaj(lambda: self.js(
            "const n = arguments[0], m = (t) => t?.replaceAll('\\u00a0', ' ').trim(); return [...document.querySelectorAll('button, a')].filter((x) => x.checkVisibility() && [m(x.ariaLabel), m(x.innerText), m(x.innerText).split('\\n')[0]].includes(n)).at(-1) ?? null",
            nazov), f"{self.meno}: tlačidlo „{nazov}“"))

    def klavesy(self, *k: str | tuple[str, ...]) -> None:
        """Text sa píše znak po znaku, n-tica sú klávesy stlačené naraz."""
        a = []
        for x in k:
            if isinstance(x, tuple):
                a += [{"type": "keyDown", "value": c} for c in x] + [{"type": "keyUp", "value": c} for c in reversed(x)]
            else:
                a += [{"type": t, "value": c} for c in x for t in ("keyDown", "keyUp")]
        self.v("POST", "/actions", {"actions": [{"type": "key", "id": "k", "actions": a}]})
        time.sleep(0.3)

    def fot(self, kam: Path) -> None:
        kam.write_bytes(base64.b64decode(self.v("GET", "/screenshot")))

    def otvor(self) -> None:
        self.v("POST", "/url", {"url": WEB + "/#/poznamky"})

    def obnov(self) -> None:
        self.v("POST", "/refresh")

    def chod(self, modul: str) -> None:
        odkaz = f"a[href='#/{modul}']"
        # Po obnovení stránky lišta chvíľu nie je. Čo sa na ňu nezmestí, je pod „Viac“.
        self.prvok("nav .polozka")
        if not self.js(f"return document.querySelector(\"nav {odkaz}\")?.checkVisibility() ?? false"):
            self.klik(self.prvok("nav .len-uzke button"))
            # Okno sa štvrť sekundy vysúva a oznam v ňom letí s ním; človek ťukne až potom.
            time.sleep(0.5)
            odkaz = f"dialog {odkaz}"
        else:
            odkaz = f"nav {odkaz}"
        self.klik(self.prvok(odkaz))
        time.sleep(0.6)

    def nazvy(self) -> list[str]:
        return self.js("return [...document.querySelectorAll('.poznamky .harok li .nazov')].map((x) => x.innerText)")

    def zapis(self, text: str) -> None:
        self.tl("Zapísať")
        self.pis(self.prvok("dialog textarea"), text)
        self.js(ULOZ_POZNAMKU)
        cakaj(lambda: text in self.nazvy() and not self.js("return !!document.querySelector('dialog')"), f"poznámka „{text}“")
        # Oznam s Vrátiť a Otvoriť svieti 9 s a na ďalšej obrazovke leží nad jej koncom; tu ho človek zavrie.
        self.js("document.querySelectorAll('.toast .zavri').forEach((x) => x.click())")


def ok(plati, co: str) -> None:
    if not plati:
        raise AssertionError(co)
    print(f"  ✓ {co}", flush=True)


def zapis(priecinok: Path) -> None:
    from PIL import Image

    with Telefon("a", priecinok, PORT + 3) as a:
        a.otvor()
        a.je("Začať písať")
        a.js("localStorage.setItem('skuska-prehliadac', '1')")
        a.obnov()
        a.je("Najprv si ho pridaj na plochu")
        ok("Ťukni na „Zdieľať“" in a.text() and "Začať písať" not in a.text(), "na iPhone v Safari ukáže kroky na pridanie na plochu a inak sa nezačne")
        a.js("localStorage.removeItem('skuska-prehliadac')")
        a.obnov()
        a.tl("Začať písať")
        a.zapis("Výlet")
        a.klik(a.prvok(".poznamky .harok li button, .poznamky .harok li a"))
        a.klik(a.prvok(".telo-poznamky"))
        telo = lambda: a.js("return document.querySelector('.telo-poznamky').innerHTML")  # noqa: E731
        a.klavesy(ENTER, "ľščťžýáí ")
        a.tl("Tučné")
        a.klavesy("dôležité")
        a.tl("Tučné")
        a.klavesy(ENTER)
        a.tl("Odrážky")
        a.klavesy("stan")
        ok("ľščťžýáí <strong>dôležité</strong>" in telo() and re.search(r'class="bod"[^>]*>stan<', telo()), "písanie, tučné a odrážky, kurzor ostáva v texte")
        a.js("const d = new DataTransfer(); d.setData('text/html', '<p>vložené <b>hrubo</b></p>'); document.querySelector('.telo-poznamky').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }))")
        cakaj(lambda: "vložené <strong>hrubo" in telo(), "vloženie")
        a.klavesy((CTRL, "z"))
        ok("vložené" not in telo(), "vloženie a krok späť")

        # Fotka na výšku tak, ako ju uloží telefón: obraz naležato a v údajoch otočenie.
        fotka, exif = priecinok / "fotka.jpg", Image.Exif()
        exif[0x0112] = 6
        Image.new("RGB", (1200, 800), "#3a7").save(fotka, exif=exif)
        a.pis(a.js("return document.querySelector('input[accept=\"image/*\"]')"), str(fotka))
        cakaj(lambda: a.js("return document.querySelector('.detail .fotky li img')?.naturalWidth > 0"), "malá fotka v poznámke")
        a.klik(a.prvok(".detail .fotky li button"))
        rozmer = cakaj(lambda: a.js("const i = document.querySelector('.plocha img'); return i?.naturalWidth ? [i.naturalWidth, i.naturalHeight] : null"), "fotka")
        ok(rozmer[1] > rozmer[0], "fotka je na celej obrazovke otočená správne")
        a.tl("Zavrieť")
        cakaj(lambda: a.js("return document.querySelector('.plocha') === null"), "zavretá fotka")
        a.tl("Späť")

        a.zapis("Do koša")
        a.js("[...document.querySelectorAll('.harok li .nazov')].find((x) => x.innerText === 'Do koša').closest('button, a').click()")
        a.prvok(".telo-poznamky")
        a.tl("Ďalšie možnosti")
        a.tl("Zmazať")
        cakaj(lambda: "Do koša" not in a.nazvy(), "zmazaná zmizne")
        a.js("location.hash = '#/poznamky/kos'")
        a.tl("Obnoviť")
        a.chod("poznamky")
        cakaj(lambda: "Do koša" in a.nazvy(), "vrátená z koša")
        ok(True, "kôš a vrátenie z neho")

        hladat = a.prvok(".poznamky input")
        a.pis(hladat, "vylet")
        cakaj(lambda: a.nazvy() == ["Výlet"], "hľadanie")
        ok(True, "hľadanie bez diakritiky")
        a.klik(hladat)
        a.klavesy((CTRL, "a"), DELETE)

        a.chod("nakupy")
        a.klik(a.prvok(".pole-pridat textarea"))
        a.klavesy("mlieko 2 l, chlieb", ENTER)
        veci = lambda: a.js("return Object.fromEntries([...document.querySelectorAll('.vec')].map((v) => [v.querySelector('.nazov').innerText, v.querySelector('[role=checkbox]').ariaChecked]))")  # noqa: E731
        cakaj(lambda: veci() == {"Mlieko": "false", "Chlieb": "false"}, "dve veci na zozname")
        a.klik(a.prvok(".navrhy button"))
        cakaj(lambda: len(veci()) == 3, "návrh sa pridal")
        ok(a.js("return document.activeElement.tagName") == "TEXTAREA", "nákup: písanie aj návrh, pole ostáva zaostrené")
        a.js("document.activeElement.blur()")
        a.tl("Ísť nakupovať")
        a.klik(a.prvok(".vec.velka [role=checkbox]"))
        a.je("Kúpené:")
        a.tl("Hotovo")
        cakaj(lambda: list(veci().values()).count("true") == 1, "kúpená vec")
        ok(True, "režim v obchode")

        prve = a.v("GET", "/window")
        druhe = a.v("POST", "/window/new", {"type": "window"})["handle"]
        a.v("POST", "/window", {"handle": druhe})
        a.otvor()
        a.je("Poznámkovník už máš otvorený")
        a.v("POST", "/window", {"handle": prve})
        a.v("DELETE", "/window")
        a.v("POST", "/window", {"handle": druhe})
        a.tl("Otvoriť tu")
        a.prvok("nav a")
        ok(True, "druhé okno sa nepobije s prvým a po jeho zavretí sa otvorí")

    with Telefon("a", priecinok, PORT + 3) as a:
        a.otvor()
        cakaj(lambda: set(a.nazvy()) == {"Výlet", "Do koša"}, "poznámky po novom spustení")
        ok(True, "nové spustenie prehliadača: poznámky aj kľúč na ne ostali")
        a.chod("nastavenia")
        zmensene = a.js("return [...document.querySelectorAll('input, textarea, select')].filter((x) => !/file|radio|checkbox/.test(x.type) && parseFloat(getComputedStyle(x).fontSize) < 16).length")
        ok(zmensene == 0, "žiadne pole nemá písmo pod 16 px")
        a.tl("Stiahnuť všetky poznámky")
        zip_ = cakaj(lambda: next(iter(glob.glob(f"{a.stiahnute}/*.zip")), None), "stiahnutý súbor")
        cakaj(lambda: zipfile.is_zipfile(zip_), "celý súbor")
        ok(any("Výlet" in n for n in zipfile.ZipFile(zip_).namelist()), "export")
        a.pis(a.js("return document.querySelector('input[accept*=zip]')"), zip_)
        a.je("Všetko z tohto súboru tu už je")
        ok(True, "dovoz toho istého súboru nič nezdvojí")

        cakaj(lambda: a.js("return !!navigator.serviceWorker.controller"), "pomocný skript", 40)
        ovladaj("siet", zariadenie="a", stav="odpojena")
        ovladaj("web", kam="/nie-je")
        try:
            a.obnov()
            a.chod("poznamky")
            a.zapis("Bez internetu")
            a.obnov()
            cakaj(lambda: "Bez internetu" in a.nazvy(), "zápis bez internetu ostal")
            ok(True, "bez internetu sa otvorí, zapíše a nič nestratí")
        finally:
            ovladaj("siet", zariadenie="a", stav="ide")
            ovladaj("web", kam=str(priecinok / "zostava"))


QR = """const s = document.querySelector("svg[aria-label='Kód na nasnímanie druhým zariadením']"); if (!s) return null
const c = s.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', 420); c.setAttribute('height', 420); return c.outerHTML"""
# Namiesto fotoaparátu obraz s kódom z druhého zariadenia; čítanie kódu je skutočné.
KAMERA = """const p = Object.assign(document.createElement('canvas'), { width: 640, height: 480 }), k = p.getContext('2d'), i = new Image()
i.src = 'data:image/svg+xml,' + encodeURIComponent(arguments[0])
setInterval(() => { k.fillStyle = '#ccc'; k.fillRect(0, 0, 640, 480); if (i.naturalWidth) k.drawImage(i, 110, 30) }, 60)
Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => (window.prud = p.captureStream(15)) } })"""


def dve(priecinok: Path) -> None:
    cisla = lambda z: cakaj(lambda: re.sub(r"\D", "", z.js("return document.querySelector('.parovanie .cislice')?.innerText ?? ''")), f"{z.meno}: čísla", 40)  # noqa: E731
    with Telefon("b", priecinok, PORT + 3) as b, Telefon("c", priecinok, PORT + 4) as c:
        b.otvor()
        b.tl("Začať písať")
        b.zapis("Zo starého")
        b.chod("rodina")
        b.tl("Pridať moje zariadenie")
        kod = cakaj(lambda: b.js(QR), "QR kód")
        c.otvor()
        c.tl("Už Poznámkovník používam")
        c.tl("Moje")
        c.js(KAMERA, kod)
        c.tl("Nasnímať kód")
        prve = cisla(c)
        ok(c.js("return window.prud.getTracks().every((s) => s.readyState === 'ended')"), "QR kód prečítaný, fotoaparát vypnutý")
        b.pis(b.prvok("input.opis"), prve)
        b.tl("Pokračovať")
        b.je("Teraz napíš tieto čísla na druhom zariadení")
        c.pis(c.prvok("input.opis"), cisla(b))
        c.tl("Pripojiť")
        for z in (b, c):
            z.je("Pripojené", 40)
            z.tl("Hotovo")
        for z in (b, c):
            cakaj(lambda: z.js("return !!navigator.serviceWorker.controller"), "pomocný skript", 40)  # noqa: B023
        ok(not any("Je tu nová verzia" in z.text() for z in (b, c)), "prvá inštalácia sa nehlási ako nová verzia")
        cakaj(lambda: "Zo starého" in c.nazvy(), "poznámka prišla", 40)
        c.zapis("Z nového")
        b.chod("poznamky")
        cakaj(lambda: "Z nového" in b.nazvy(), "poznámka prišla späť", 40)
        ok(True, "spárované zariadenia si poznámky vymenia oboma smermi")
        b.chod("nastavenia")
        b.tl("Záchranný kód")
        zachranny = cakaj(lambda: (lambda t: t if len(t) == 39 else None)("-".join(b.js("return document.querySelector('.kod')?.innerText ?? ''").split())), "záchranný kód")
    with Telefon("d", priecinok, PORT + 3) as d:
        d.otvor()
        d.tl("Už Poznámkovník používam")
        d.tl("Mám záchranný kód")
        d.pis(d.prvok("textarea.kod"), zachranny)
        d.tl("Obnoviť poznámky")
        cakaj(lambda: {"Zo starého", "Z nového"} <= set(d.nazvy()), "poznámky zo záchranného kódu", 40)
        ok(True, "záchranný kód vráti poznámky do prázdneho zariadenia")


def strata(priecinok: Path) -> None:
    """iPhone vie bežiacej aplikácii odpojiť databázu. Tu ju odpojí koniec procesu, v ktorom WebKit databázy drží.
    WebDriver by ten koniec ohlásil ako pád, preto sa stránka ovláda bez neho."""
    prikazy, zaznam = priecinok / "prikazy", priecinok / "strata.log"
    prikazy.mkdir()
    with zaznam.open("w") as z:
        p = subprocess.Popen(["xvfb-run", "-a", str(priecinok / "okno"), f"--profil={priecinok / 'profil-s'}", f"--agent={AGENT}s", f"--url={WEB}/", f"--prikazy={prikazy}"], env=PROSTREDIE, stdout=z, stderr=z, start_new_session=True)
    n = 0

    def js(kod: str):
        nonlocal n
        n += 1
        docasny = prikazy / f"{n:04}.tmp"
        docasny.write_text(f"(async () => {{ {kod} }})().then((v) => console.log('VYSLEDOK {n} ' + JSON.stringify(v ?? null)), (e) => console.log('VYSLEDOK {n} ' + JSON.stringify('CHYBA ' + e)))")
        docasny.rename(docasny.with_suffix(".js"))
        m = cakaj(lambda: re.search(rf"VYSLEDOK {n} (.*)", zaznam.read_text(errors="replace")), "odpoveď stránky")
        return json.loads(m[1])

    def odpoj() -> None:
        for r in subprocess.run(["ps", "-eo", "pid=,pgid=,args="], capture_output=True, text=True).stdout.splitlines():
            pid, skupina, prikaz = r.split(None, 2)
            if int(skupina) == p.pid and "WebKitNetworkProcess" in prikaz:
                os.kill(int(pid), signal.SIGKILL)
        time.sleep(1)
        ok(js("return (await indexedDB.databases()).length") == 0, "databáza je odpojená")

    tl = lambda nazov: js(f"const x = [...document.querySelectorAll('button')].findLast((x) => x.checkVisibility() && x.innerText.trim() === {json.dumps(nazov)}); x?.click(); return !!x")  # noqa: E731
    zapis_ = lambda text: (tl("Zapísať"), js(f"const t = document.querySelector('dialog textarea'); t.value = {json.dumps(text)}; t.dispatchEvent(new Event('input', {{ bubbles: true }}))"), js(ULOZ_POZNAMKU))  # noqa: E731
    nazvy = lambda: js("return [...document.querySelectorAll('.poznamky .harok li .nazov')].map((x) => x.innerText)")  # noqa: E731
    try:
        time.sleep(3)
        cakaj(lambda: tl("Začať písať"), "Začať písať")
        cakaj(lambda: js("return !!document.querySelector('nav a')"), "nový účet")
        zapis_("Pred stratou")
        cakaj(lambda: "Pred stratou" in nazvy(), "prvá poznámka")
        js("window.stara = true")
        odpoj()
        # Ešte minútu po poslednom písmene sa berie, že človek píše (lib/pokoj.ts), a aplikácia by sa najprv spýtala.
        js("const d = Date.now.bind(Date); Date.now = () => d() + 120000; document.dispatchEvent(new Event('visibilitychange'))")
        cakaj(lambda: js("return !window.stara && !!document.querySelector('nav a')"), "nové načítanie po návrate z pozadia")
        zapis_("Po strate")
        cakaj(lambda: {"Pred stratou", "Po strate"} <= set(nazvy()), "obe poznámky")
        ok(True, "po návrate z pozadia sa aplikácia načíta sama a zase ukladá")
        odpoj()
        cakaj(lambda: js("return document.querySelector('dialog h2')?.innerText === 'Zmeny sa teraz neukladajú'"), "otázka", 30)
        js("window.stara = true")
        ok(tl("Načítať znova"), "pri písaní sa najprv opýta")
        cakaj(lambda: js("return !window.stara") and {"Pred stratou", "Po strate"} <= set(nazvy()), "stránka načítaná odznova aj s poznámkami")
        ok(True, "po načítaní sú všetky poznámky")
    finally:
        zavri_skupinu(p)


# Aplikácia bola na pozadí `ms` a človek sa vrátil; posunú sa hodiny stránky a ohlási sa zmena viditeľnosti.
ODLOZ = """
  const d = Date.now.bind(Date), zmen = (v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')) }
  zmen('hidden'); Date.now = () => d() + arguments[0]; zmen('visible')"""


def verzia(priecinok: Path) -> None:
    """Nová verzia: prvá inštalácia, samočinné použitie po dlhšom čase na pozadí, pri štarte a záchrana."""
    def nasad(cislo: str, *druh: str) -> None:
        kam = priecinok / f"zostava-{cislo}"
        subprocess.run(["node", "skusky/zostav.mjs", str(kam), SYNC, cislo, "", *druh], cwd=KOREN, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ovladaj("web", kam=str(kam))

    stiahni = "navigator.serviceWorker.getRegistration().then((r) => r.update()).catch(() => {})"
    caka_nova = "const r = (window.reg ??= {}); navigator.serviceWorker.getRegistration().then((x) => (r.v = !!x?.waiting && !!x.active)); return r.v === true"
    with Telefon("v", priecinok, PORT + 3) as z:
        z.otvor()
        z.tl("Začať písať")
        z.zapis("Z prvej verzie")
        z.js("window.prvaStranka = true")
        cakaj(lambda: z.js("return !!navigator.serviceWorker.controller"), "pomocný skript", 60)
        time.sleep(2)
        z.js(ODLOZ, 20 * 60_000)
        time.sleep(3)
        ok(z.js("return window.prvaStranka === true") and "Je tu nová verzia" not in z.text(), "prvá inštalácia stránku neobnoví ani po dlhom pozadí a nehlási sa ako nová verzia")
        z.obnov()
        cakaj(lambda: "Z prvej verzie" in z.nazvy(), "poznámka po obnovení", 40)

        nasad("0.1.1")
        z.js(f"window.stara = true; {stiahni}")
        cakaj(lambda: z.js(caka_nova), "nová verzia čaká", 60)
        z.je("Je tu nová verzia")
        z.js(ODLOZ, 20 * 60_000)
        cakaj(lambda: z.js("return !window.stara"), "stránka sa po dlhom pozadí obnovila sama", 30)
        cakaj(lambda: "Z prvej verzie" in z.nazvy(), "poznámka v novej verzii", 40)
        z.chod("nastavenia")
        z.je("Verzia 0.1.1")
        ok(True, "po dlhšom čase na pozadí sa nová verzia použila sama a poznámka ostala")

        nasad("0.1.2")
        z.tl("Skontrolovať novú verziu")
        z.je("Nová verzia je stiahnutá.", 60)
    with Telefon("v", priecinok, PORT + 3) as z:
        z.otvor()
        cakaj(lambda: "Z prvej verzie" in z.nazvy(), "poznámka po novom otvorení", 40)
        z.chod("nastavenia")
        z.je("Verzia 0.1.2")
        ok("Je tu nová verzia" not in z.text(), "pri štarte sa stiahnutá verzia použila bez otázky")
        z.chod("poznamky")
        nasad("0.1.3", "pokazena")
        z.js(stiahni)
        cakaj(lambda: z.js(caka_nova), "pokazená verzia čaká", 60)
    with Telefon("v", priecinok, PORT + 3) as z:
        z.otvor()
        z.je("Poznámkovník sa nespustil", 60)
        z.tl("Použiť predošlú verziu")
        cakaj(lambda: "Z prvej verzie" in z.nazvy(), "poznámky v predošlej verzii", 40)
        z.zapis("Po záchrane")
        ok(True, "z pokazenej verzie sa človek dostane k poznámkam a píše ďalej")


def oddych(priecinok: Path) -> None:
    """Každá aktivita Oddychu sa v jadre Safari otvorí, niečo nakreslí a nehlási chybu. Snímky idú do SNIMKY, keď je nastavená."""
    zdroj = (KOREN / "app/src/moduly/hry/zoznam.ts").read_text()
    aktivity = re.findall(r"^  \{ id: '([a-z]+)'", zdroj, re.M)
    snimky = os.environ.get("SNIMKY")
    # Časť „verzia“ necháva na webe pokazenú zostavu.
    ovladaj("web", kam=str(priecinok / "zostava"))
    with Telefon("o", priecinok, PORT + 3) as z:
        z.otvor()
        z.tl("Začať písať")
        z.prvok("nav .polozka")
        z.js("""window.chyby = []; addEventListener('error', (e) => chyby.push(String(e.message)))
addEventListener('unhandledrejection', (e) => chyby.push(String(e.reason)))
const povodna = console.error; console.error = (...a) => (chyby.push(a.map(String).join(' ')), povodna(...a))""")
        zle = []
        for a in aktivity:
            z.js("chyby.length = 0; location.hash = arguments[0]", f"#/hry/{a}")
            try:
                cakaj(lambda: z.js("return [...document.querySelectorAll('main canvas, main svg, main img')].some((x) => x.checkVisibility() && x.getBoundingClientRect().width > 40)"), a, 15)
            except AssertionError:
                zle.append(f"{a}: nič sa nenakreslilo")
            time.sleep(2)
            if snimky:
                z.fot(Path(snimky) / f"{a}.png")
            zle += [f"{a}: {x[:160]}" for x in z.js("return chyby")]
            if z.js("return document.documentElement.scrollWidth > innerWidth + 1"):
                zle.append(f"{a}: stránka trčí do strany")
        ok(len(aktivity) > 40 and zle == [], f"Oddych: {len(aktivity)} aktivít sa otvorí bez chyby" + "".join(f"\n    {x}" for x in zle))


CASTI = {"zapis": zapis, "dve": dve, "strata": strata, "oddych": oddych, "verzia": verzia}


def main() -> int:
    vybrane = sys.argv[1:] or list(CASTI)
    if zle := set(vybrane) - set(CASTI):
        sys.exit(f"Neznáme časti: {', '.join(sorted(zle))}. Na výber: {', '.join(CASTI)}")
    if chyba := [x for x in ("WebKitWebDriver", "xvfb-run") if not shutil.which(x)]:
        sys.exit(f"Chýba {', '.join(chyba)}: apt install webkit2gtk-driver xvfb")
    zle_casti = []
    with tempfile.TemporaryDirectory(prefix="webkit-") as t:
        priecinok = Path(t)
        # Ovládač spúšťa okno ako program, spustiteľné súbory však do repozitára nepatria.
        shutil.copyfile(KOREN / "skusky/webkit_okno.py", priecinok / "okno")
        (priecinok / "okno").chmod(0o755)
        subprocess.run(["node", "skusky/zostav.mjs", str(priecinok / "zostava"), SYNC], cwd=KOREN, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        sluzby = subprocess.Popen(["node", "skusky/sluzby.mjs", str(priecinok / "zostava")], cwd=KOREN, env={**os.environ, "SKUSKY_PORT": str(PORT)}, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        try:
            if "pripravené" not in (sluzby.stdout.readline() or ""):
                sys.exit("Služby sa nespustili")
            for c in vybrane:
                print(f"\n{c}", flush=True)
                try:
                    CASTI[c](priecinok)
                except Exception:  # noqa: BLE001
                    traceback.print_exc()
                    zle_casti.append(c)
        finally:
            sluzby.stdin.close()
            sluzby.wait(30)
    print(f"\n{'Neprešli: ' + ', '.join(zle_casti) if zle_casti else 'Všetko prešlo.'}")
    return bool(zle_casti)


if __name__ == "__main__":
    sys.exit(main())
