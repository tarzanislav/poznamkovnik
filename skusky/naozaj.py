"""Upozornenie do zavretej aplikácie cez skutočnú službu výrobcu prehliadača: python3 skusky/naozaj.py chrome|edge|firefox"""
import json, subprocess, sys, tempfile, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import os
os.environ["SKUSKY_SLUZBA"] = "naozaj"
from playwright.sync_api import sync_playwright
from zariadenie import KOREN, PLOCHA, SYNC, WEB, Zariadenie, cakaj, ovladaj, pridaj_clena, server, zaloz_rodinu

PREHLIADAC = sys.argv[1]
CESTY = {"chrome": "/usr/bin/google-chrome", "edge": "/usr/bin/microsoft-edge"}
praca = Path(tempfile.mkdtemp(prefix="naozaj-"))
odpovede = lambda: server("stav")["odpovede"]


class Skutocne(Zariadenie):
    def otvor(self, cesta="/#/poznamky"):
        self.ctx = self.pw.chromium.launch_persistent_context(
            str(self.profil), executable_path=CESTY[PREHLIADAC], headless=False, viewport={"width": 1200, "height": 850}, locale="sk-SK", timezone_id="Europe/Bratislava",
            ignore_default_args=["--disable-background-networking", "--disable-component-extensions-with-background-pages", "--disable-default-apps", "--disable-extensions", "--disable-component-update"],
        )
        self.ctx.set_default_timeout(30_000)
        self.ctx.grant_permissions(["notifications"], origin=WEB)
        self.s = self.ctx.pages[0]
        self._sleduj(self.s)
        self.s.goto(WEB + cesta)
        return self


def chromium():
    """Celá cesta zvončeka: otec v inom prehliadači pridá vec, mamin zavretý prehliadač zazvoní cez skutočnú službu."""
    with sync_playwright() as pw:
        z = Skutocne(pw, "naozaj", praca, telefon=False).otvor()
        otec = Zariadenie(pw, "otec", praca).otvor()
        try:
            z.zacni()
            z.chod("pripomienky")
            z.menu("Tiché hodiny")
            z.s.get_by_role("switch", name="Neruší ma v noci").click()
            z.s.get_by_role("dialog").get_by_role("button", name="Uložiť").click()
            zaloz_rodinu(z, "Mama", "Doma")
            pridaj_clena(z, otec, "Otec")
            otec.s.get_by_role("navigation").get_by_role("link").first.wait_for()
            z.chod("nastavenia")
            z.s.get_by_role("switch", name="Upozorniť, aj keď je aplikácia zavretá").click()
            print("adresa odberu:", cakaj(lambda: z.s.evaluate("navigator.serviceWorker.getRegistration().then((r) => r.pushManager.getSubscription()).then((s) => s && new URL(s.endpoint).host)"), "odber", 60, 1))
            r = z.priestory()["rodina"]
            cakaj(lambda: server("sql", r, "SELECT k FROM meta WHERE k LIKE 'zvoncek:%'"), "zvonček na serveri", 60, 2)
            z.s.goto("about:blank")
            print("aplikácia zavretá")
            otec.chod("nakupy")
            otec.pridaj_vec("horčica")
            print("odpoveď služby:", cakaj(odpovede, "server zazvonil", 150, 1))
            u = cakaj(z.upozornenia, "upozornenie v prehliadači", 90, 1)
            print("svieti:", json.dumps(u, ensure_ascii=False))
            assert u[0]["title"] == "Nákup" and not u[0]["silent"]
            # Druhé zvonenie tým istým balíkom.
            otec.pridaj_vec("chlieb")
            time.sleep(8)
            ovladaj("server", co="posunHodiny", udaje=[12 * 60_000])
            ovladaj("server", co="budik", udaje=[r])
            print("druhé zvonenie:", cakaj(lambda: len(odpovede()) > 1 and odpovede(), "druhé zvonenie", 90, 1))
        finally:
            z.s.screenshot(path=str(praca / f"{PREHLIADAC}.png"))
            z.zatvor()
            otec.zatvor()


def firefox():
    from selenium import webdriver
    from selenium.webdriver.common.by import By
    o = webdriver.FirefoxOptions()
    for k, v in {"permissions.default.desktop-notification": 1, "dom.push.connection.enabled": True, "dom.push.enabled": True, "alerts.useSystemBackend": False, "dom.push.serverURL": "wss://push.services.mozilla.com/", "intl.accept_languages": "sk-SK, sk", "network.captive-portal-service.enabled": False}.items():
        o.set_preference(k, v)
    # Tam, kde je deň: v noci by pripomienku odložili tiché hodiny.
    os.environ["TZ"] = "America/New_York"
    d = webdriver.Firefox(options=o)
    d.set_script_timeout(30)
    tl = lambda t: next(b for b in d.find_elements(By.TAG_NAME, "button") if b.is_displayed() and b.text.replace("\u00a0", " ").strip() == t)
    klik = lambda t: cakaj(lambda: (tl(t).click(), True)[1], t, 40)
    asyn = lambda kod: d.execute_async_script(f"const h = arguments[0]; (async () => {{ {kod} }})().then(h, (e) => h(String(e)))")
    try:
        d.get(WEB + "/#/poznamky")
        klik("Začať písať")
        time.sleep(2)
        d.execute_script("location.hash = '#/pripomienky'")
        pole = cakaj(lambda: next(x for x in d.find_elements(By.CSS_SELECTOR, "[aria-label='Nová pripomienka'], .pripomienky input") if x.is_displayed()), "pole", 40)
        pole.send_keys("o 3 minúty vypnúť rúru")
        next(x for x in d.find_elements(By.CSS_SELECTOR, ".pripomienky .pridat") if x.is_displayed()).click()
        klik("Zapnúť upozornenia")
        print("adresa odberu:", cakaj(lambda: asyn("const s = await (await navigator.serviceWorker.getRegistration()).pushManager.getSubscription(); return s && new URL(s.endpoint).host"), "odber", 60, 1))
        def stav():
            d.find_element(By.CSS_SELECTOR, ".uloha .otvor").click()
            time.sleep(1)
            v = d.find_element(By.CSS_SELECTOR, "[role=dialog] [data-dorucenie], dialog [data-dorucenie]").get_attribute("data-dorucenie")
            next(b for b in d.find_elements(By.TAG_NAME, "button") if b.is_displayed() and (b.text == "Zavrieť" or b.get_attribute("aria-label") == "Zavrieť")).click()
            time.sleep(1)
            print("  stav:", v)
            return v == "pride"
        cakaj(stav, "server má pripomienku", 60, 2)
        print("aplikácia tvrdí: príde, aj keď je zavretá")
        # Stránka tej istej adresy, ale nie aplikácia. Okienko Firefoxu bez systémovej služby samo zmizne, preto sa pozerá stále.
        d.get(WEB + "/manifest.webmanifest")
        u = cakaj(lambda: asyn("const r = await navigator.serviceWorker.getRegistration('/'); return (await r.getNotifications()).map((n) => ({ title: n.title, body: n.body }))"), "upozornenie v prehliadači", 270, 0.3)
        print("odpoveď služby:", odpovede())
        print("svieti:", json.dumps(u, ensure_ascii=False))
        assert isinstance(u, list) and u[0]["title"] == "Vypnúť rúru"
    finally:
        d.save_screenshot(str(praca / "firefox.png"))
        d.quit()


zostava = praca / "zostava"
subprocess.run(["node", str(KOREN / "skusky/zostav.mjs"), str(zostava), SYNC], check=True, stdout=subprocess.DEVNULL)
sluzby = subprocess.Popen(["node", str(KOREN / "skusky/sluzby.mjs"), str(zostava)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
try:
    assert sluzby.stdout.readline().strip() == "pripravené"
    ovladaj("novy", nastavenia={"UPOZORNENIA": "zapnute"})
    (firefox if PREHLIADAC == "firefox" else chromium)()
    print("PREŠLO", PREHLIADAC)
finally:
    print("odpovede:", odpovede())
    sluzby.terminate()
