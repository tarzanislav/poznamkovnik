# SPDX-License-Identifier: MPL-2.0
"""DOČASNÉ: opakuje časť u a pri zaseknutom obnovení stránky vypíše, čo visí. Do vydania nepatrí."""
import re, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import skusky
from zariadenie import Zariadenie
sled = Zariadenie._sleduj
STAV = """navigator.serviceWorker.getRegistration().then((r) => JSON.stringify([document.readyState, r?.installing?.state, r?.waiting?.state, r?.active?.state, !!navigator.serviceWorker.controller]))"""
CASY = """JSON.stringify(performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource')).filter((x) => x.duration > 500).map((x) => [x.name.split('/').pop(), ...[x.startTime, x.workerStart, x.fetchStart, x.requestStart, x.responseStart, x.responseEnd, x.loadEventEnd ?? 0].map(Math.round)]))"""
def sleduj(self, s):
    sled(self, s); idu = {}
    s.on("request", lambda r: idu.__setitem__(r.url, r.resource_type)); s.on("requestfinished", lambda r: idu.pop(r.url, 0)); s.on("requestfailed", lambda r: idu.pop(r.url, 0))
    s.on("dialog", lambda d: (print("   !! DIALÓG", d.type, d.message, flush=True), d.dismiss()))
    povodne = s.reload
    def zisti(co, js):
        try: print("      ", co, s.evaluate(f"Promise.race([(async () => JSON.stringify({js}))(), new Promise((h) => setTimeout(h, 3000, 'neodpovedá'))])"), flush=True)
        except Exception as e: print("      ", co, "chyba", str(e)[:120], flush=True)
    def reload(**k):
        t = time.time(); konz = len(self.konzola); volne = "timeout" not in k
        try: return povodne(**({"timeout": 12000} if volne else {}) | k)
        except Exception as e:
            if not volne: raise
            print("   !! VISÍ", self.meno, str(e)[:60], "požiadavky", idu, "konzola", self.konzola[konz:][-6:], flush=True)
            zisti("stránka", "[document.readyState, location.href, performance.now() | 0, document.body?.innerText.slice(0, 60)]")
            zisti("skript", "await navigator.serviceWorker.getRegistration().then((r) => [r?.installing?.state, r?.waiting?.state, r?.active?.state, !!navigator.serviceWorker.controller])")
            zisti("odpoveď skriptu", "await new Promise((h) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = ({ data }) => h(data ?? 'prázdna'); navigator.serviceWorker.controller ? navigator.serviceWorker.controller.postMessage('stav', [port2]) : h('bez skriptu') })")
            zisti("zásobárne", "await caches.keys()"); zisti("súbor", "await fetch('/vzhlad.js').then((o) => o.status)"); zisti("časy", CASY.replace("JSON.stringify(", "(", 1))
            try:
                d = self.ctx.new_cdp_session(s); print("       ciele", [(x["type"], x["url"][-40:], x["attached"]) for x in d.send("Target.getTargets")["targetInfos"]], flush=True)
            except Exception as e2: print("       ciele", str(e2)[:120], flush=True)
            t2 = time.time()
            try: s.wait_for_load_state("load", timeout=60000); print("       nakoniec sa načítala, spolu", round(time.time() - t, 1), "s", flush=True)
            except Exception as e3: print("       ani po minúte:", str(e3)[:60], flush=True)
            raise
        finally:
            if time.time() - t > 1: print("   ·· obnovenie", self.meno, round(time.time() - t, 2), "s", flush=True)
    s.reload = reload
Zariadenie._sleduj = sleduj
sys.exit(skusky.main())
