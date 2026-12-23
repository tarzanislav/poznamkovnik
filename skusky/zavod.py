# SPDX-License-Identifier: MPL-2.0
"""DOČASNÉ: opakuje časť u a pri zaseknutom obnovení stránky vypíše, čo visí. Do vydania nepatrí."""
import re, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import skusky
from zariadenie import Zariadenie
KOLKO = int(sys.argv.pop())
odosli = Zariadenie.vsetko_odoslane
def rychlo(self, cas=75):
    for _ in range(40):
        self.s.evaluate("() => { window.dispatchEvent(new Event('blur')) }"); time.sleep(0.25)
        if self.s.get_by_label(re.compile("Všetko odoslané")).count() or self.s.get_by_text("Všetko odoslané").count(): return
    odosli(self, cas)
Zariadenie.vsetko_odoslane = rychlo
sled = Zariadenie._sleduj
STAV = """navigator.serviceWorker.getRegistration().then((r) => JSON.stringify([document.readyState, r?.installing?.state, r?.waiting?.state, r?.active?.state, !!navigator.serviceWorker.controller]))"""
CASY = """JSON.stringify(performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource')).filter((x) => x.duration > 500).map((x) => [x.name.split('/').pop(), ...[x.startTime, x.workerStart, x.fetchStart, x.requestStart, x.responseStart, x.responseEnd, x.loadEventEnd ?? 0].map(Math.round)]))"""
def sleduj(self, s):
    sled(self, s); idu = {}
    s.on("request", lambda r: idu.__setitem__(r.url, r.resource_type)); s.on("requestfinished", lambda r: idu.pop(r.url, 0)); s.on("requestfailed", lambda r: idu.pop(r.url, 0))
    s.on("dialog", lambda d: (print("   !! DIALÓG", d.type, d.message, flush=True), d.dismiss()))
    povodne = s.reload
    def reload(**k):
        pred = s.evaluate(STAV); t = time.time(); konz = len(self.konzola)
        try: return povodne(**{"timeout": 60000, **k})
        except Exception as e: print("   !! ZLYHALO", str(e)[:80], flush=True); raise
        finally: print("   ·· obnovenie", self.meno, round(time.time() - t, 2), "s; pred", pred, "po", s.evaluate(STAV), "visí", idu, "pomalé", s.evaluate(CASY), "konzola", self.konzola[konz:][-5:], flush=True)
    s.reload = reload
Zariadenie._sleduj = sleduj
povodna = skusky.skuska_u
def dokola(s):
    """Časť u dokola."""
    for i in range(KOLKO):
        s.zariadenia_predtym = s.zariadenia; s.meno = f"u{i}"; s.zariadenia = []
        skusky.ovladaj("novy", nastavenia={}); skusky.ovladaj("podrz"); povodna(s)
        for z in s.zariadenia: z.zahod()
skusky.CASTI["u"] = dokola
sys.exit(skusky.main())
