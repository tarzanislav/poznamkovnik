#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Holé okno WebKitGTK pre skúšku webkit.py: šírka telefónu, trvalý profil a slovenčina.

MiniBrowser na to nestačí: jeho lišta okno rozšíri na 447 px a pri ovládaní cez WebDriver si nič
neukladá, takže by sa nedalo overiť, či poznámky prežijú nové spustenie. Knižnice sa volajú cez
ctypes, netreba ich hlavičkové súbory ani ďalšie balíky Pythonu.

    --profil= --stiahnute= --agent=     spúšťa WebKitWebDriver
    --url= --prikazy=PRIECINOK          bez ovládača: vykoná súbory *.js v poradí mien, konzola ide na výstup
"""
import ctypes as C
import os
import sys

volby = dict(x[2:].split("=", 1) for x in sys.argv[1:] if x.startswith("--") and "=" in x)
W, G, O, L = (C.CDLL(k) for k in ("libwebkit2gtk-4.1.so.0", "libgtk-3.so.0", "libgobject-2.0.so.0", "libglib-2.0.so.0"))
P, S, I = C.c_void_p, C.c_char_p, C.c_int


def f(kniznica, meno, vysledok, *typy):
    x = getattr(kniznica, meno)
    x.restype, x.argtypes = vysledok, typy
    return x


def novy(typ, *vlastnosti):
    """g_object_new(typ, meno, hodnota, …); hodnota je ukazovateľ alebo text."""
    x = f(O, "g_object_new", P, C.c_size_t, *([S, S if isinstance(h, bytes) else P if h is None or h > 1 else I][k] for _, h in vlastnosti for k in (0, 1)), P)
    return x(f(W, typ, C.c_size_t)(), *(c for v in vlastnosti for c in v), None)


drzane = []  # ctypes funkciu, ktorú nikto nedrží, zahodí


def pri(objekt, signal, vysledok, typy, funkcia, udaje=None):
    c = C.CFUNCTYPE(vysledok, *typy)(funkcia)
    drzane.append(c)
    f(O, "g_signal_connect_data", C.c_ulong, P, S, P, P, P, I)(objekt, signal, C.cast(c, P), udaje, None, 0)


G.gtk_init(None, None)
os.makedirs(volby["profil"], exist_ok=True)
sprava = novy("webkit_website_data_manager_get_type", (b"base-data-directory", f"{volby['profil']}/data".encode()), (b"base-cache-directory", f"{volby['profil']}/cache".encode()))
kontext = novy("webkit_web_context_get_type", (b"website-data-manager", sprava))
f(W, "webkit_web_context_set_automation_allowed", None, P, I)(kontext, 1)
f(W, "webkit_web_context_set_preferred_languages", None, P, P)(kontext, (S * 3)(b"sk-SK", b"sk", None))


# Aplikácia otvorená z plochy; s `skuska-prehliadac` v úložisku stránky obyčajný prehliadač.
PLOCHA = b"Object.defineProperty(Navigator.prototype, 'standalone', { get: () => localStorage.getItem('skuska-prehliadac') === null })"


def okno(ovladane):
    skripty = f(W, "webkit_user_content_manager_new", P)()
    f(W, "webkit_user_content_manager_add_script", None, P, P)(skripty, f(W, "webkit_user_script_new", P, S, I, I, P, P)(PLOCHA, 0, 0, None, None))
    v = novy("webkit_web_view_get_type", (b"web-context", kontext), (b"user-content-manager", skripty), (b"is-controlled-by-automation", int(ovladane)))
    n = f(W, "webkit_web_view_get_settings", P, P)(v)
    f(W, "webkit_settings_set_enable_write_console_messages_to_stdout", None, P, I)(n, 1)
    f(W, "webkit_settings_set_user_agent", None, P, S)(n, volby["agent"].encode())
    w = f(G, "gtk_window_new", P, I)(0)
    f(G, "gtk_window_set_default_size", None, P, I, I)(w, 390, 844)
    f(G, "gtk_container_add", None, P, P)(w, v)
    pri(v, b"close", None, (P, P), lambda _v, x: f(G, "gtk_widget_destroy", None, P)(x), w)
    f(G, "gtk_widget_show_all", None, P)(w)
    f(G, "gtk_widget_grab_focus", None, P)(v)
    return v


def zacala(_kontext, relacia, _u):
    info = f(W, "webkit_application_info_new", P)()
    f(W, "webkit_application_info_set_name", None, P, S)(info, b"webkit_okno")
    f(W, "webkit_automation_session_set_application_info", None, P, P)(relacia, info)
    pri(relacia, b"create-web-view", P, (P, P), lambda *_: okno(True))


def stahuje(_kontext, subor, _u):
    def kam(s, navrh, _u):
        f(W, "webkit_download_set_destination", None, P, S)(s, os.path.join(volby["stiahnute"], os.path.basename(navrh.decode())).encode())
        return 1

    pri(subor, b"decide-destination", I, (P, S, P), kam)


pri(kontext, b"automation-started", None, (P, P, P), zacala)
if "stiahnute" in volby:
    pri(kontext, b"download-started", None, (P, P, P), stahuje)

if "url" in volby:
    pohlad = okno(False)
    f(W, "webkit_web_view_load_uri", None, P, S)(pohlad, volby["url"].encode())
    vykonane = set()

    def pozri(_u):
        for meno in sorted(os.listdir(volby["prikazy"])):
            if meno.endswith(".js") and meno not in vykonane:
                vykonane.add(meno)
                with open(os.path.join(volby["prikazy"], meno), "rb") as s:
                    f(W, "webkit_web_view_run_javascript", None, P, S, P, P, P)(pohlad, s.read(), None, None, None)
        return 1

    c = C.CFUNCTYPE(I, P)(pozri)
    f(L, "g_timeout_add", C.c_uint, C.c_uint, P, P)(200, C.cast(c, P), None)

G.gtk_main()
