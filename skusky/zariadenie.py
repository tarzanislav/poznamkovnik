# SPDX-License-Identifier: MPL-2.0
"""Jedno „zariadenie“ skúšky: samostatný profil skutočného prehliadača, ktorý sa ovláda len cez
obrazovku, tak ako ho ovláda človek. Do vnútra aplikácie sa siaha iba pri kontrole výsledku."""

from __future__ import annotations

import base64
import json
import os
import re
import shutil
import signal
import struct
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import Browser, BrowserContext, Locator, Page, Playwright, TimeoutError as PlaywrightTimeoutError, expect

# Tri porty za sebou, tie isté ako v sluzby.mjs. Iný prvý port dovolí dve skúšobne naraz.
PORT = int(os.environ.get("SKUSKY_PORT", 4873))
WEB, SYNC, OVLADANIE = (f"http://localhost:{PORT + i}" for i in range(3))
KOREN = Path(__file__).resolve().parent.parent
CHROME = "/usr/bin/google-chrome"


def ovladaj(prikaz: str, **udaje):
    telo = json.dumps({"prikaz": prikaz, **udaje}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(OVLADANIE, telo), timeout=60) as o:
            return json.loads(o.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{prikaz}: {e.read().decode()}") from e


def server(co: str, *udaje):
    return ovladaj("server", co=co, udaje=list(udaje))


def cakaj(podmienka, popis: str, cas: float = 30, krok: float = 0.25):
    """Počká, kým `podmienka()` vráti pravdivú hodnotu, a vráti ju."""
    koniec = time.monotonic() + cas
    posledna = None
    while True:
        try:
            v = podmienka()
            if v:
                return v
            posledna = v
        except Exception as e:  # noqa: BLE001 – stránka sa práve mení
            posledna = e
        if time.monotonic() > koniec:
            raise AssertionError(f"Nedočkal som sa: {popis} (naposledy {posledna!r})")
        time.sleep(krok)

# Odber upozornení namiesto služby prehliadača: Chrome by si ho pýtal od Googlu. Povolenie sa pamätá ako v prehliadači
# a ráta sa, koľkokrát sa naň stránka opýtala.
PUSH = """({ adresa, p256dh, auth }) => {
  const u = localStorage, bajty = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer
  const odber = { endpoint: adresa, getKey: (co) => bajty(co === 'auth' ? auth : p256dh), unsubscribe: async () => (u.removeItem('skuska-odber'), true) }
  PushManager.prototype.getSubscription = async () => (u.getItem('skuska-odber') ? odber : null)
  PushManager.prototype.subscribe = async () => (u.setItem('skuska-odber', '1'), odber)
  Object.defineProperty(Notification, 'permission', { get: () => u.getItem('skuska-povolenie') ?? 'default' })
  Notification.requestPermission = async () => (u.setItem('skuska-otazok', Number(u.getItem('skuska-otazok')) + 1), u.setItem('skuska-povolenie', 'granted'), 'granted')
}"""

# Aplikácia otvorená z plochy. Prehliadač bez hlavy ju pridať nevie, preto sa len ohlási jej okno.
PLOCHA = """(() => {
  const povodne = matchMedia.bind(window)
  window.matchMedia = (q) => q === '(display-mode: standalone)' ? povodne('all') : povodne(q)
})()"""

OPIS_PRVE = "Napíš sem 6 čísel z druhého zariadenia"


class Zariadenie:
    def __init__(self, pw: Playwright, meno: str, priecinok: Path, telefon: bool = True, hodiny: bool | str = False, push: bool = False, plocha: bool = True):
        self.pw, self.meno, self.telefon, self.hodiny = pw, meno, telefon, hodiny
        self.odber = ovladaj("odber") if push else None
        self.plocha = plocha
        self.profil = priecinok / f"profil-{meno}"
        self.kamera = priecinok / f"kamera-{meno}.y4m"
        self.stiahnute = priecinok / f"stiahnute-{meno}"
        self.stiahnute.mkdir(parents=True, exist_ok=True)
        if not self.kamera.exists():
            y4m(self.kamera, None)
        self.uzke = telefon
        self.ctx: BrowserContext | None = None
        self.s: Page | None = None
        self.konzola: list[str] = []
        # Všetko, čo zariadenie poslalo a dostalo: (smer, cieľ, bajty).
        self.ramce: list[tuple[str, str, bytes]] = []
        self.spojenia: list[str] = []

    # ───────── Život prehliadača ─────────

    def otvor(self, cesta: str = "/#/poznamky") -> "Zariadenie":
        """Bez cesty na poznámkach. Čím sa aplikácia otvorí sama od seba (`/`), skúša časť z a obchod v časti t."""
        agent = "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36" if self.telefon else "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36"
        self.ctx = self.pw.chromium.launch_persistent_context(
            str(self.profil),
            executable_path=CHROME,
            headless=True,
            viewport={"width": 390, "height": 844} if self.uzke else {"width": 1200, "height": 850},
            has_touch=self.telefon,
            user_agent=f"{agent} zariadenie/{self.meno}",
            locale="sk-SK",
            timezone_id="Europe/Bratislava",
            accept_downloads=True,
            args=[
                "--use-fake-device-for-media-stream",
                "--use-fake-ui-for-media-stream",
                f"--use-file-for-fake-video-capture={self.kamera}",
                "--disable-dev-shm-usage",
                "--renderer-process-limit=2",
                # Skúška nemá nič hľadať na internete; prehliadač pozná len tento stroj.
                "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost",
                "--no-proxy-server",
            ],
        )
        self.ctx.set_default_timeout(20_000)
        self.ctx.grant_permissions(["clipboard-read", "clipboard-write", "camera"], origin=WEB)
        if self.plocha:
            self.ctx.add_init_script(PLOCHA)
        if self.odber:
            self.ctx.grant_permissions(["notifications"], origin=WEB)
            self.ctx.add_init_script(f"({PUSH})({json.dumps(self.odber)})")
        if self.hodiny:
            self.ctx.clock.install(**({} if self.hodiny is True else {"time": self.hodiny}))
        self.s = self.ctx.pages[0] if self.ctx.pages else self.ctx.new_page()
        self._sleduj(self.s)
        self.s.goto(WEB + cesta)
        return self

    def _sleduj(self, s: Page) -> None:
        s.on("console", lambda m: self.konzola.append(f"{m.type}: {m.text}"))
        s.on("pageerror", lambda e: self.konzola.append(f"chyba stránky: {e}"))
        s.on("request", self._poziadavka)
        s.on("websocket", self._soket)

    def _poziadavka(self, r) -> None:
        if r.url.startswith(SYNC):
            self.ramce.append(("von", r.url, r.post_data_buffer or b""))

    def _soket(self, w) -> None:
        self.spojenia.append(w.url)
        bajty = lambda d: d.encode() if isinstance(d, str) else d  # noqa: E731
        w.on("framesent", lambda d: self.ramce.append(("von", w.url, bajty(d))))
        w.on("framereceived", lambda d: self.ramce.append(("dnu", w.url, bajty(d))))

    def zatvor(self) -> None:
        if self.ctx:
            self.ctx.close()
        self.ctx = self.s = None

    def procesy(self) -> list[int]:
        """Procesy len tohto profilu prehliadača."""
        v = []
        for p in Path("/proc").iterdir():
            if p.name.isdigit():
                try:
                    if f"--user-data-dir={self.profil}".encode() in (p / "cmdline").read_bytes().split(b"\0"):
                        v.append(int(p.name))
                except OSError:
                    pass
        return v

    def zabi(self) -> None:
        """Násilné ukončenie bez akéhokoľvek upozornenia aplikácie (vybitá batéria, zabitie systémom)."""
        for p in self.procesy():
            try:
                os.kill(p, signal.SIGKILL)
            except ProcessLookupError:
                pass
        try:
            self.ctx.close()
        except Exception:  # noqa: BLE001
            pass
        self.ctx = self.s = None
        cakaj(lambda: not self.procesy(), "koniec prehliadača", 10)
        for zamok in self.profil.glob("Singleton*"):
            zamok.unlink(missing_ok=True)

    def zahod(self) -> None:
        if self.ctx:
            self.zatvor()
        shutil.rmtree(self.profil, ignore_errors=True)

    # ───────── Sieť ─────────

    def bez_siete(self) -> None:
        ovladaj("siet", zariadenie=self.meno, stav="odpojena")
        self.ctx.set_offline(True)

    def so_sietou_bez_okna(self) -> None:
        """Internet sa vrátil, kým bola aplikácia zatvorená."""
        ovladaj("siet", zariadenie=self.meno, stav="ide")

    def so_sietou(self) -> None:
        ovladaj("siet", zariadenie=self.meno, stav="ide")
        self.ctx.set_offline(False)

    def siet(self, stav: str, este: int | None = None) -> None:
        ovladaj("siet", zariadenie=self.meno, stav=stav, **({} if este is None else {"este": este}))

    # ───────── Ovládanie ─────────

    def tl(self, nazov: str | re.Pattern, presne: bool = True):
        return self.s.get_by_role("button", name=nazov, exact=presne)

    def fot(self, kam: str) -> None:
        self.s.screenshot(path=kam)

    def text(self) -> str:
        return self.s.locator("body").inner_text().replace("\u00a0", " ")

    def zacni(self) -> None:
        """Prvé spustenie bez otázok."""
        self.tl("Začať písať").click()
        self.s.get_by_role("heading", name="Poznámky", exact=True).wait_for()

    def chod(self, modul: str) -> None:
        nazov = {"prehlad": "Prehľad", "nastenka": "Nástenka", "poznamky": "Poznámky", "nakupy": "Nákupy", "pripomienky": "Pripomienky", "dni": "Dôležité dni", "rozpocet": "Rozpočet", "napady": "Nápady", "hry": "Oddych", "ucitel": "Pre učiteľov", "rodina": "Rodina", "recepty": "Recepty", "nastavenia": "Nastavenia"}[modul]
        lista = self.s.get_by_role("navigation")
        priamo, viac = lista.get_by_text(nazov, exact=True), lista.get_by_text("Viac", exact=True)
        # Z otvorenej poznámky na telefóne vedie cesta cez Späť, lišta tam nie je.
        # Obrazovka sa môže práve vymieňať a Späť zmizne skôr, než naň prst ťukne; človek sa pozrie znova.
        for pokus in range(4):
            if priamo.first.is_visible() or viac.is_visible():
                break
            try:
                self.tl("Späť").first.click(timeout=5_000)
                lista.get_by_role("link").first.wait_for(timeout=20_000 if pokus == 3 else 5_000)
            except PlaywrightTimeoutError:
                if pokus == 3:
                    raise
        if priamo.first.is_visible():
            priamo.first.click()
        else:
            viac.click()
            self.s.get_by_role("dialog").get_by_role("link", name=re.compile(f"^{nazov}")).click()
        cakaj(lambda: f"#/{modul}" in self.s.url, f"obrazovka {modul}")
        # Prst na telefóne po ťuknutí neostane; myš by ostala nad oznamom a ten by nezmizol.
        self.s.mouse.move(1, 1)

    def spat(self) -> None:
        self.tl("Späť").first.click()

    def rychly_zapis(self, text: str, kam: str = "Poznámka") -> None:
        """`kam`: na ktorý cieľ človek ťukne."""
        tl = self.s.get_by_role("button", name="Zapísať")
        if tl.count() == 0:
            self.chod("poznamky")
        tl.first.click()
        self.s.get_by_label("Čo si chceš zapísať?").fill(text)
        self.uloz_zapis(kam)

    def uloz_zapis(self, kam: str | None = "Poznámka") -> None:
        """Uloží rýchly zápis; bez `kam` tam, kam to navrhla aplikácia. Kým sa ciele nenačítali (a vo verzii 0.1.2 vždy), je tam len „Uložiť ako poznámku“."""
        okno = self.s.get_by_role("dialog").filter(has=self.s.get_by_label("Čo si chceš zapísať?"))
        ciele, priamo = okno.get_by_role("radio"), okno.get_by_role("button", name="Uložiť ako poznámku", exact=True)
        for pokus in range(5):
            ciele.first.or_(priamo).first.wait_for()
            try:
                if ciele.count() == 0:
                    if kam != "Poznámka" and pokus < 4:
                        self.s.wait_for_timeout(500)
                        continue
                    priamo.click(timeout=1500)
                else:
                    if kam:
                        okno.get_by_role("radio", name=kam, exact=True).click()
                    okno.get_by_role("button", name="Uložiť", exact=True).click()
                break
            except PlaywrightTimeoutError:
                continue
        self.s.get_by_label("Čo si chceš zapísať?").wait_for(state="hidden")

    def navrh(self) -> str:
        """Cieľ, ktorý je v rýchlom zápise práve vyznačený."""
        return self.s.locator("dialog .vybrane").filter(has=self.s.get_by_role("radio")).first.inner_text().strip()

    def zapis_napad(self, veta: str) -> None:
        pole = self.s.get_by_label("Nový nápad").locator("visible=true")
        pole.fill(veta)
        pole.press("Enter")
        cakaj(lambda: pole.input_value() == "", "zapísaný nápad", 5)

    def napady(self) -> list[str]:
        """Texty nápadov, ktoré sú práve na zozname."""
        return [x.replace("\u00a0", " ") for x in self.s.locator("[data-napad] .text").all_inner_texts()]

    def poznamky(self) -> list[str]:
        """Názvy poznámok na obrazovke."""
        if "#/poznamky" not in self.s.url and "#/" in self.s.url:
            self.chod("poznamky")
        self.cely_zoznam(".poznamky section.zoznam")
        return self.s.locator(".poznamky section.zoznam .harok li .nazov").all_inner_texts()

    def cely_zoznam(self, kde: str) -> None:
        """Dlhý zoznam sa dopĺňa pri posúvaní; človek by šiel na koniec tiež posúvaním."""
        self.s.evaluate(
            """async (kde) => {
              const posun = document.querySelector(`${kde} .posun`)
              if (!posun) return
              const predtym = posun.scrollTop
              for (let e; (e = posun.querySelector('.este')); ) { e.scrollIntoView(); await new Promise((s) => setTimeout(s, 20)) }
              posun.scrollTop = predtym
            }""",
            kde,
        )

    def ma_poznamku(self, nazov: str, cas: float = 30) -> None:
        cakaj(lambda: any(nazov in p for p in self.poznamky()), f"{self.meno}: poznámka „{nazov}“ v zozname", cas)

    def nema_poznamku(self, nazov: str) -> None:
        assert not any(nazov in p for p in self.poznamky()), f"{self.meno}: poznámka „{nazov}“ tu nemá byť"

    def otvor_poznamku(self, nazov: str) -> None:
        self.s.locator(".poznamky section.zoznam .harok li .nazov").filter(has_text=nazov).first.click()
        self.editor().wait_for()

    def editor(self):
        return self.s.locator(".telo-poznamky")

    def telo(self) -> str:
        return "\n".join(self.editor().locator("> *").all_inner_texts())

    def vidi(self, kto: str, cas: float = 20) -> None:
        """Veta pod názvom otvorenej poznámky: kto ju vidí."""
        self.s.locator("button.komu").filter(has_text=kto).wait_for(timeout=cas * 1000)

    def zavri_poznamku(self) -> None:
        if self.uzke:
            self.spat()
        else:
            self.s.evaluate("location.hash = '#/poznamky'")
        self.editor().wait_for(state="detached")

    def menu(self, polozka: str) -> None:
        self.tl("Ďalšie možnosti").last.click()
        self.s.get_by_role("menuitem", name=polozka).or_(self.s.get_by_role("menuitemradio", name=polozka)).or_(self.s.get_by_role("menuitemcheckbox", name=polozka)).first.click()

    def zavri_okno(self) -> None:
        self.s.get_by_role("dialog").get_by_role("button", name="Zavrieť", exact=True).click()
        self.s.get_by_role("dialog").wait_for(state="detached")

    def obnov_stranku(self) -> None:
        """Človek obnoví stránku. Zatvorené okno sa ešte vracia o krok v histórii a ten by práve začaté obnovenie zrušil."""
        cakaj(lambda: self.s.get_by_role("dialog").count() == 0 and self.s.evaluate("history.state?.vrstva === undefined"), "okno zatvorené aj v histórii", 10, 0.05)
        self.s.reload()

    # ───────── Nákup ─────────

    def pridaj_vec(self, *veci: str) -> None:
        pole = self.s.get_by_role("textbox", name="Pridať na zoznam").locator("visible=true").first
        pole.fill(", ".join(veci))
        pole.press("Enter")

    def veci(self) -> dict[str, bool]:
        """Názov veci → či je kúpená; dvakrát to isté je chyba, ktorú volajúci uvidí v `vsetky_veci`."""
        return {n: k for n, k in self.vsetky_veci()}

    def vsetky_veci(self) -> list[tuple[str, bool]]:
        self.cely_zoznam("#obsah")
        return [tuple(x) for x in self.s.evaluate(
            "[...document.querySelectorAll('.vec')].map(v => [v.querySelector('.nazov').textContent, v.querySelector('[role=checkbox]').getAttribute('aria-checked') === 'true'])"
        )]

    def odskrtni(self, vec: str) -> None:
        riadok = self.s.locator(".vec").filter(has=self.s.locator(".nazov", has_text=re.compile(f"^{re.escape(vec)}$"))).get_by_role("checkbox")
        # Na telefóne prstom, na počítači myšou: pri zmene rozloženia sa správajú inak.
        riadok.tap() if self.telefon else riadok.click()

    # ───────── Pripomienky ─────────

    def pripomen(self, veta: str) -> None:
        """Zápis jedným riadkom."""
        self.s.get_by_label("Nová pripomienka").locator("visible=true").fill(veta)
        self.s.locator(".pripomienky .pridat").locator("visible=true").click()

    def pridel(self, veta: str, nazov: str, komu: str) -> None:
        """Zapíše pripomienku a v jej okne ju pridelí členovi."""
        self.pripomen(veta)
        self.uloha(nazov).locator(".otvor").click()
        okno = self.s.get_by_role("dialog")
        okno.locator("label").filter(has_text=komu).click()
        okno.get_by_role("button", name="Uložiť").click()
        okno.wait_for(state="detached")

    def uloha(self, nazov: str):
        return self.s.locator(".uloha").filter(has=self.s.locator(".nazov", has_text=re.compile(f"^{re.escape(nazov)}$")))

    def ulohy(self) -> dict[str, list[str]]:
        """Nadpis skupiny → názvy v nej."""
        return dict(self.s.evaluate("[...document.querySelectorAll('.pripomienky section')].map((s) => [s.querySelector('h2').innerText.replaceAll('\\u00a0', ' '), [...s.querySelectorAll('.uloha .nazov')].map((n) => n.innerText.replaceAll('\\u00a0', ' '))])"))

    # ───────── Recepty ─────────

    def recept(self, nazov: str, suroviny: str, postup: str = "") -> None:
        """Zapíše nový recept a skončí na jeho čítaní."""
        self.chod("recepty")
        self.tl("Nový recept").click()
        self.s.get_by_label("Názov", exact=True).fill(nazov)
        self.s.get_by_label("Suroviny").fill(suroviny)
        self.s.get_by_label("Postup").fill(postup)
        self.tl("Hotovo").click()
        self.s.get_by_role("heading", name=nazov, level=1).wait_for()

    def suroviny(self) -> list[str]:
        """„200 g múky“ tak, ako sú na obrazovke receptu."""
        return [x.replace("\u00a0", " ").strip() for x in self.s.evaluate("[...document.querySelectorAll('.vsetky [role=checkbox]')].map((b) => [b.querySelector('.miera').textContent, b.querySelector('.co').textContent].filter(Boolean).join(' '))")]

    def jedla(self) -> dict[str, list[str]]:
        """Deň v jedálničku → čo je naň napísané; prázdne dni vynechá."""
        return dict(self.s.evaluate("[...document.querySelectorAll('.dni > li')].map((d) => [d.querySelector('h3').textContent, [...d.querySelectorAll('.jedlo')].map((j) => [...j.children].map((x) => x.textContent.replaceAll('\u00a0', ' ')).join(' | '))]).filter(([, j]) => j.length > 0)"))

    # ───────── Dôležité dni ─────────

    def zapis_den(self, riadok: str) -> None:
        """Človek alebo výročie jedným riadkom."""
        pole = self.s.get_by_label("Nový človek alebo výročie").locator("visible=true")
        pole.fill(riadok)
        pole.press("Enter")

    def zapis_peniaze(self, riadok: str) -> None:
        """Výdavok alebo príjem jedným riadkom."""
        pole = self.s.get_by_label("Nový výdavok alebo príjem").locator("visible=true")
        pole.fill(riadok)
        pole.press("Enter")
        cakaj(lambda: pole.input_value() == "", "zápis uložený", 5)

    def cast(self, nazov: str):
        """Karta na obrazovke podľa názvu."""
        return self.s.get_by_role("region", name=nazov, exact=True)

    def clovek(self, meno: str) -> None:
        """Otvorí obrazovku človeka zo zoznamu ľudí."""
        self.cast("Ľudia").get_by_role("button", name=re.compile(re.escape(meno))).click()
        self.s.get_by_role("heading", level=1, name=meno).wait_for()

    # ───────── Upozornenia do zavretej aplikácie ─────────

    def odloz(self) -> None:
        """Zavrie okno aplikácie; prehliadač ostane, ako v telefóne vo vrecku."""
        okno, self.s = self.s, self.ctx.new_page()
        okno.close()

    def vytiahni(self, cesta: str = "/") -> None:
        self._sleduj(self.s)
        self.s.goto(WEB + cesta)

    def dostane(self, text: str) -> None:
        """Prehliadač odovzdá pomocnému skriptu, čo prišlo od služby."""
        cdp = self.ctx.new_cdp_session(self.s)
        registracie: list[str] = []
        cdp.on("ServiceWorker.workerRegistrationUpdated", lambda u: registracie.extend(r["registrationId"] for r in u["registrations"] if r["scopeURL"].startswith(WEB)))
        # Kým sa aplikácia ešte ukladá do zariadenia, skript nebeží a správa by sa stratila; naozajstná služba ju vtedy ešte nepozná.
        bezia: set[str] = set()
        cdp.on("ServiceWorker.workerVersionUpdated", lambda u: bezia.update(v["registrationId"] for v in u["versions"] if v["status"] == "activated"))
        cdp.send("ServiceWorker.enable")
        for _ in range(600):
            if registracie and registracie[0] in bezia:
                break
            self.s.wait_for_timeout(100)
        cdp.send("ServiceWorker.deliverPushMessage", {"origin": WEB, "registrationId": registracie[0], "data": text})
        # Skript sa môže ešte len rozbiehať; bez spojenia by mu správa nemusela prísť.
        self.s.wait_for_timeout(500)
        cdp.detach()

    def skript(self, kod: str, udaj=None):
        """Spustí kód v pomocnom skripte."""
        return cakaj(lambda: [w for w in self.ctx.service_workers if w.url.startswith(WEB)], "pomocný skript", 20)[-1].evaluate(kod, udaj)

    def upozornenia(self) -> list[dict]:
        """Čo svieti medzi upozorneniami telefónu."""
        return self.skript("async () => (await registration.getNotifications()).map(({ title, body, tag, silent, data }) => ({ title, body, tag, silent, data }))")

    def dorucenie(self, nazov: str) -> str | None:
        """Čo aplikácia tvrdí o upozornení na jednu vec: `pride`, `posiela_sa`, `server`, `nezapnute`…"""
        self.uloha(nazov).locator(".otvor").click()
        stav = self.s.get_by_role("dialog").locator("[data-dorucenie]")
        stav.wait_for()
        v = stav.get_attribute("data-dorucenie")
        self.zavri_okno()
        return v

    # ───────── Párovanie ─────────

    def nastav_kameru(self, od: "Zariadenie", obraz: Locator | None = None) -> None:
        """Pred fotoaparát dá skutočný obraz obrazovky druhého zariadenia s QR kódom."""
        obraz = obraz or od.s.locator("svg[aria-label='Kód na nasnímanie druhým zariadením']")
        obraz.wait_for()
        cesta = self.kamera.with_suffix(".png")
        obraz.screenshot(path=str(cesta))
        y4m(self.kamera, cesta)

    def ukaz_kod(self, ucel: str) -> None:
        """Rodina → Pridať moje zariadenie alebo Pridať člena; ukáže QR kód."""
        self.chod("rodina")
        self.tl({"zariadenie": "Pridať moje zariadenie", "clen": "Pridať člena"}[ucel]).click()
        self.s.locator("svg[aria-label='Kód na nasnímanie druhým zariadením']").wait_for()

    def kontrolny_kod(self) -> str:
        """Čísla, ktoré zariadenie práve ukazuje druhému."""
        p = self.s.locator(".parovanie .cislice")
        p.wait_for()
        return re.sub(r"\D", "", p.inner_text())

    def opis_kod(self, kod: str) -> None:
        """Zariadenie, ktoré účet alebo rodinu odovzdáva: čísla z toho, ktoré sa pripája."""
        self.s.get_by_label(OPIS_PRVE).fill(kod)
        self.tl("Pokračovať").click()

    def druhy_kod(self) -> str:
        """Odovzdávajúce zariadenie prvé čísla overilo a ukazuje svoje."""
        self.s.get_by_text("Teraz napíš tieto čísla na druhom zariadení").wait_for()
        return self.kontrolny_kod()

    def opis_druhy_kod(self, kod: str, tlacidlo: str = "Pripojiť") -> None:
        """Zariadenie, ktoré sa pripája: čísla z toho, ktoré odovzdáva."""
        self.s.get_by_label("2. Potom sem napíš čísla, ktoré ukáže druhé zariadenie").fill(kod)
        self.tl(tlacidlo).click()

    def pripojene(self, cas: float = 30) -> None:
        self.s.get_by_role("heading", name="Pripojené").wait_for(timeout=cas * 1000)
        self.tl("Hotovo").click()

    # ───────── Kontrola vnútra ─────────

    def vsetko_odoslane(self, cas: float = 75) -> None:
        """Podľa toho, čo aplikácia sama hovorí človeku. Poznámka jediného pripojeného zariadenia čaká na dávku až 45 s (0006)."""
        cakaj(lambda: self.s.get_by_text("Všetko odoslané").count() > 0 or self.s.get_by_label(re.compile("Všetko odoslané")).count() > 0, f"{self.meno}: „Všetko odoslané“", cas)

    def databaza(self, obchod: str) -> list:
        """Riadky obchodu IndexedDB; bajty ako hex."""
        return self.s.evaluate(
            """async (obchod) => {
              const db = await new Promise((s, z) => { const r = indexedDB.open('poznamkovnik'); r.onsuccess = () => s(r.result); r.onerror = () => z(r.error) })
              const slub = (r) => new Promise((s, z) => { r.onsuccess = () => s(r.result); r.onerror = () => z(r.error) })
              try {
                const o = db.transaction([obchod]).objectStore(obchod)
                const [k, h] = await Promise.all([slub(o.getAllKeys()), slub(o.getAll())])
                const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
                const von = (x) => x instanceof Uint8Array ? { hex: hex(x) } : x instanceof ArrayBuffer ? { hex: hex(new Uint8Array(x)) } : x instanceof CryptoKey ? 'kluc' : Array.isArray(x) ? x.map(von) : x instanceof Map ? [...x].map(von) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([a, b]) => [a, von(b)])) : x
                return h.map((x, i) => ({ kluc: von(k[i]), hodnota: von(x) }))
              } finally { db.close() }
            }""",
            obchod,
        )

    def tajomstva(self) -> dict[str, bytes]:
        """Obsah úschovy: kľúče a záchranný kód. Rozbalí ich kľúčom, ktorý z prehliadača nejde vybrať."""
        v = self.s.evaluate(
            """async () => {
              const db = await new Promise((s) => { const r = indexedDB.open('poznamkovnik'); r.onsuccess = () => s(r.result) })
              const slub = (r) => new Promise((s, z) => { r.onsuccess = () => s(r.result); r.onerror = () => z(r.error) })
              try {
                const o = db.transaction(['kluce']).objectStore('kluce')
                const [mena, h] = await Promise.all([slub(o.getAllKeys()), slub(o.getAll())])
                const kluc = h[mena.indexOf('obal-v1')]
                const von = {}
                for (const [i, m] of mena.entries()) {
                  if (!String(m).startsWith('t:')) continue
                  const b = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: h[i].iv, additionalData: new TextEncoder().encode('pn1-uschova|' + m.slice(2)) }, kluc, h[i].data)
                  von[m.slice(2)] = [...new Uint8Array(b)]
                }
                return von
              } finally { db.close() }
            }"""
        )
        von = {}
        for meno, bajty in v.items():
            b = bytes(bajty)
            try:
                # Zložené tajomstvo je JSON; na hľadanie treba jeho časti.
                for k, h in _listy(json.loads(b)):
                    # Karta, osvedčenie a odtlačky sú verejné, server ich má mať.
                    if re.search(r"karta|osvedcenie|odtlacok|hlava|priestor", k):
                        continue
                    if isinstance(h, str) and len(h) >= 40 and re.fullmatch(r"[\w+/=-]+", h):
                        von[f"{meno}.{k}"] = base64.b64decode(h.replace("-", "+").replace("_", "/") + "=" * (-len(h) % 4))
            except (ValueError, UnicodeDecodeError):
                von[meno] = b
        return von

    def priestory(self) -> dict[str, str]:
        """Druh priestoru → Id."""
        return {r["hodnota"]["druh"]: r["hodnota"]["priestor"] for r in self.databaza("priestory")}


# ───────── Postupy viacerých zariadení ─────────


def vymen_cisla(odovzdava: Zariadenie, prijima: Zariadenie) -> None:
    """Človek opíše čísla z pripájaného zariadenia do druhého a potom naopak."""
    odovzdava.opis_kod(prijima.kontrolny_kod())
    prijima.opis_druhy_kod(odovzdava.druhy_kod())
    odovzdava.pripojene()
    prijima.pripojene()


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
    vymen_cisla(stare, nove)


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
    hlavny.s.get_by_role("heading", name=f"Pripája sa {meno}").wait_for()
    vymen_cisla(hlavny, novy)


def precitaj_kod(z: Zariadenie) -> str:
    skupiny = z.s.locator("dialog .kod .cisla")
    cakaj(lambda: skupiny.count() == 8, "záchranný kód")
    return "-".join(skupiny.all_inner_texts())


def obnov(z: Zariadenie, kod: str) -> None:
    pole = z.s.get_by_label("Záchranný kód")
    if pole.count() == 0:
        z.tl("Už Poznámkovník používam").click()
        z.tl(re.compile("^Mám záchranný kód"), presne=False).click()
    pole.fill(kod)
    z.tl("Obnoviť poznámky").click()


def _listy(x, cesta=""):
    if isinstance(x, dict):
        for k, h in x.items():
            yield from _listy(h, f"{cesta}/{k}")
    elif isinstance(x, list):
        for i, h in enumerate(x):
            yield from _listy(h, f"{cesta}/{i}")
    else:
        yield cesta, x


def y4m(kam: Path, obraz: Path | None, sirka: int = 960, vyska: int = 720) -> None:
    """Záber pre náhradný fotoaparát: biela stena a na nej (ak je) kód, trochu naklonený a rozostrený."""
    from PIL import Image, ImageFilter

    platno = Image.new("L", (sirka, vyska), 205)
    if obraz:
        kod = Image.open(obraz).convert("L").resize((520, 520), Image.LANCZOS)
        kod = kod.rotate(4, expand=True, fillcolor=205, resample=Image.BICUBIC)
        platno.paste(kod, ((sirka - kod.width) // 2 + 12, (vyska - kod.height) // 2 - 8))
        platno = platno.filter(ImageFilter.GaussianBlur(0.8))
    y = platno.tobytes()
    uv = b"\x80" * (sirka // 2 * (vyska // 2) * 2)
    docasny = kam.with_suffix(".tmp")
    with docasny.open("wb") as f:
        f.write(f"YUV4MPEG2 W{sirka} H{vyska} F10:1 Ip A1:1 C420jpeg\n".encode())
        for _ in range(4):
            f.write(b"FRAME\n" + y + uv)
    docasny.rename(kam)
