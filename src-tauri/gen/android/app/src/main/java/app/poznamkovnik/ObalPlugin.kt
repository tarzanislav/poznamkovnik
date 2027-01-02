// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.Settings
import android.util.Base64
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.result.ActivityResult
import androidx.appcompat.app.AppCompatActivity
import app.tauri.PermissionState
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.IOException
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONObject

@InvokeArg
internal class NazovArg {
  lateinit var nazov: String
}

@InvokeArg
internal class UschovaArg {
  lateinit var nazov: String
  lateinit var bajty: String
}

@InvokeArg
internal class TextArg {
  var nazov: String? = null
  lateinit var text: String
}

@InvokeArg
internal class OdkazArg {
  lateinit var adresa: String
}

@InvokeArg
internal class SuborArg {
  lateinit var nazov: String
  lateinit var typ: String
  lateinit var bajty: String
}

@InvokeArg
internal class SvietitArg {
  var zapnute: Boolean = false
}

@InvokeArg
internal class VzhladArg {
  var tmavy: Boolean = false
  /** `#rrggbb` */
  lateinit var farba: String
}

@InvokeArg
internal class HlasArg {
  /** Podľa neho webová časť spozná, ktoré čítanie sa skončilo. */
  var cislo: Int = 0
  lateinit var text: String
  /** Dvojpísmenový kód, napríklad „sk“. */
  lateinit var jazyk: String
}

@InvokeArg
internal class PlanArg {
  /** Celý plán ako JSON; jeho tvar pozná `Budiky`. */
  lateinit var plan: String
  /** Číslo poslednej udalosti, ktorú už jadro zapísalo. */
  var potvrdene: Long = 0
  var zhasni: List<String> = emptyList()
}

@InvokeArg
internal class PlochaArg {
  /** Čo má byť na ploche alebo v upozornení, ako JSON; jeho tvar pozná `Plocha` a `Budiky.ohlas`. */
  lateinit var obsah: String
  /** Id vecí odškrtnutých na ploche, ktoré už jadro uložilo. */
  var prevzate: List<String> = emptyList()
}

@InvokeArg
internal class PrevezmiArg {
  /** Nečakať, či človek na ploche ťuká ďalej. */
  var hned: Boolean = false
}

@InvokeArg
internal class NastaveniaArg {
  /** Nastavenia celej aplikácie (batéria), nie jej upozornení. */
  var aplikacia: Boolean = false
}

/**
 * Jediné miesto, cez ktoré webová časť volá Android (`app/src/platforma/android.ts`).
 * Chyby majú len krátky kód; obsah poznámok ani kľúče sa do záznamov ani do chýb nedostanú.
 */
@TauriPlugin(permissions = [Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "upozornenia")])
class ObalPlugin(private val aktivita: Activity) : Plugin(aktivita) {
  // Úschova beží v poradí, v akom prišla. Ostatné majú vlastné vlákna: uloženie súboru nesmie čakať na sieť
  // a otázka na novú verziu na jej sťahovanie, ktoré vie trvať aj minúty.
  private val vlaknoUschovy = Executors.newSingleThreadExecutor()
  private val vlaknoSuborov = Executors.newSingleThreadExecutor()
  private val vlaknoVerzie = Executors.newSingleThreadExecutor()
  private val vlaknoStahovania = Executors.newSingleThreadExecutor()
  private val vlaknoBudikov = Executors.newSingleThreadExecutor()
  /** Fotku z inej aplikácie môže tá aplikácia najprv sťahovať z internetu. */
  private val vlaknoFotiek = Executors.newSingleThreadExecutor()
  private val vlaknoPlochy = Executors.newSingleThreadExecutor()
  private val uschova = UschovaKlucov(aktivita.applicationContext)
  private val aktualizacia = Aktualizacia(aktivita)
  private val hlas = Hlas(aktivita.applicationContext) { trigger("docitane", JSObject().apply { put("cislo", it) }) }

  private var web: WebView? = null
  private var zdielane: JSObject? = null
  private var zdielaneFotky: List<Uri> = emptyList()
  /** Fotky k textu, ktorý si webová časť už vzala; ďalšie volania ich vydajú po jednej. */
  private val fotkyNaVydanie = ArrayDeque<Uri>()
  /** Pripomienka z upozornenia, na ktoré človek ťukol; prázdna je zoznam. */
  @Volatile private var otvorit: String? = null
  @Volatile private var ponuka: Aktualizacia.Ponuka? = null

  /** Ako sa človek rozhodol v okne systému; kód chyby alebo `null`. Obe sa menia len na hlavnom vlákne. */
  private class Vysledok(val kod: String?)
  private var vysledokOkna: Vysledok? = null
  private var cakaNaVysledok: Invoke? = null

  override fun load(webView: WebView) {
    web = webView
    Pozadie.pripoj(this)
    Budiky.popredie(aktivita, true)
    // Otvorenie zo zoznamu posledných aplikácií by ten istý text prinieslo druhý raz.
    if (aktivita.intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) prijmi(aktivita.intent)
  }

  /** Kým doplnok nie je pripravený, zámer si vezme `load`; dva razy by ťuknutie na upozornenie zabudlo, čo má otvoriť. */
  override fun onNewIntent(intent: Intent) {
    if (web != null) prijmi(intent)
  }

  override fun onRestart(activity: AppCompatActivity) = Budiky.popredie(aktivita, true)

  override fun onStop(activity: AppCompatActivity) = Budiky.popredie(aktivita, false)

  override fun onDestroy(activity: AppCompatActivity) {
    Pozadie.odpoj(this)
    hlas.uvolni()
  }

  // ── zdieľanie do aplikácie ──

  private fun prijmi(zamer: Intent) {
    if (zamer.action == Budiky.OTVOR) return prijmiUpozornenie(zamer.data?.schemeSpecificPart ?: "")
    if (zamer.action == Plocha.OTVOR) return prijmiPlochu(zamer.data?.schemeSpecificPart ?: "")
    val fotky = ZdielaneFotky.zo(zamer, aktivita)
    if (fotky.isEmpty() && (zamer.action != Intent.ACTION_SEND || zamer.type?.startsWith("text/") != true)) return
    val text = zamer.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.trim() ?: ""
    if (fotky.isEmpty() && text.isEmpty()) return
    zdielane = JSObject().apply {
      put("nazov", zamer.getStringExtra(Intent.EXTRA_SUBJECT)?.trim()?.take(200) ?: "")
      put("text", text.take(NAJVIAC_ZDIELANE))
      put("fotiek", fotky.size)
    }
    zdielaneFotky = fotky
    trigger("zdielane", JSObject())
  }

  /** Vydá čakajúci text najviac raz a po ňom, každým ďalším volaním, jednu z jeho fotiek. */
  @Command
  fun vezmiZdielane(invoke: Invoke) {
    val fotka = fotkyNaVydanie.removeFirstOrNull()
    if (fotka != null) return vydajFotku(invoke, fotka)
    val vysledok = JSObject()
    zdielane?.let { vysledok.put("zdielane", it) }
    fotkyNaVydanie.addAll(zdielaneFotky)
    zdielane = null
    zdielaneFotky = emptyList()
    invoke.resolve(vysledok)
  }

  /**
   * Čo človek skopíroval. Webová časť to volá len po ťuknutí na „Vložiť skopírované“; vydá sa rovnako ako zdieľané, fotka
   * ďalším volaním `vezmiZdielane`.
   */
  @Command
  fun vezmiSchranku(invoke: Invoke) {
    val vec = aktivita.getSystemService(ClipboardManager::class.java)?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)
    // Odkaz niektoré aplikácie kopírujú ako adresu, nie ako text. Obsah cudzieho súboru sa ako text nečíta.
    val text = (vec?.text?.toString() ?: vec?.uri?.takeIf { it.scheme == "https" || it.scheme == "http" }?.toString() ?: "").trim()
    val fotky = if (text.isEmpty()) ZdielaneFotky.zoSchranky(vec?.uri, aktivita) else emptyList()
    fotkyNaVydanie.clear()
    fotkyNaVydanie.addAll(fotky)
    invoke.resolve(JSObject().apply {
      put("zdielane", JSObject().apply {
        put("nazov", "")
        put("text", text.take(NAJVIAC_ZDIELANE))
        put("fotiek", fotky.size)
      })
    })
  }

  /** Fotka, ktorá sa nedá prečítať, je prázdna; webová časť to povie tak ako pri každej inej. */
  private fun vydajFotku(invoke: Invoke, adresa: Uri) = praca(invoke, vlaknoFotiek) {
    val fotka = try {
      ZdielaneFotky.precitaj(aktivita, adresa)
    } catch (_: Exception) {
      ZdielaneFotky.Fotka("image/jpeg", ByteArray(0))
    }
    JSObject().apply {
      put("typ", fotka.typ)
      put("fotka", Base64.encodeToString(fotka.bajty, Base64.NO_WRAP))
    }
  }

  // ── úschova kľúčov ──

  @Command
  fun uschovaUloz(invoke: Invoke) {
    val a = argumenty(invoke, UschovaArg::class.java) ?: return
    praca(invoke, vlaknoUschovy) {
      val bajty = Base64.decode(a.bajty, Base64.NO_WRAP)
      try {
        uschova.uloz(a.nazov, bajty)
      } finally {
        bajty.fill(0)
      }
      JSObject()
    }
  }

  @Command
  fun uschovaNacitaj(invoke: Invoke) {
    val a = argumenty(invoke, NazovArg::class.java) ?: return
    praca(invoke, vlaknoUschovy) {
      val vysledok = JSObject()
      uschova.nacitaj(a.nazov)?.let {
        vysledok.put("bajty", Base64.encodeToString(it, Base64.NO_WRAP))
        it.fill(0)
      }
      vysledok
    }
  }

  @Command
  fun uschovaZmaz(invoke: Invoke) {
    val a = argumenty(invoke, NazovArg::class.java) ?: return
    praca(invoke, vlaknoUschovy) {
      Pozadie.zmazTajomstvo(aktivita.applicationContext, a.nazov)
      JSObject()
    }
  }

  // ── systém ──

  @Command
  fun informacie(invoke: Invoke) {
    val meno = Settings.Global.getString(aktivita.contentResolver, Settings.Global.DEVICE_NAME)?.trim()
    invoke.resolve(JSObject().apply {
      put("zariadenie", if (meno.isNullOrEmpty()) "${Build.MANUFACTURER} ${Build.MODEL}" else meno.take(60))
      put("android", Build.VERSION.SDK_INT)
      put("webview", WebView.getCurrentWebViewPackage()?.versionName ?: "")
      put("verzia", BuildConfig.VERSION_NAME)
    })
  }

  @Command
  fun zdielaj(invoke: Invoke) {
    val a = argumenty(invoke, TextArg::class.java) ?: return
    praca(invoke, null) {
      val zamer = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, a.text)
      a.nazov?.takeIf { it.isNotEmpty() }?.let { zamer.putExtra(Intent.EXTRA_SUBJECT, it) }
      // Bez vlastného nadpisu: systém ukáže svoj, v jazyku telefónu.
      val okno = Intent.createChooser(zamer, null)
      // Zdieľať sám do seba nemá zmysel.
      okno.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, arrayOf(aktivita.componentName))
      aktivita.startActivity(okno)
      JSObject()
    }
  }

  @Command
  fun skopiruj(invoke: Invoke) {
    val a = argumenty(invoke, TextArg::class.java) ?: return
    praca(invoke, null) {
      val schranka = aktivita.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      schranka.setPrimaryClip(ClipData.newPlainText("Poznámkovník", a.text))
      JSObject()
    }
  }

  /** Odkaz z aplikácie, vždy do inej. Volá ho len Rust (lib.rs), webová časť naň povolenie nemá. */
  @Command
  fun odkazOtvor(invoke: Invoke) {
    val a = argumenty(invoke, OdkazArg::class.java) ?: return
    praca(invoke, null) {
      val adresa = Uri.parse(a.adresa)
      val zamer = when (adresa.scheme) {
        "https", "http" -> Intent(Intent.ACTION_VIEW, adresa).addCategory(Intent.CATEGORY_BROWSABLE)
        "mailto" -> Intent(Intent.ACTION_SENDTO, adresa)
        // Číslo sa len predvyplní, zavolať musí človek sám.
        "tel" -> Intent(Intent.ACTION_DIAL, adresa)
        else -> throw IllegalArgumentException()
      }
      aktivita.startActivity(zamer)
      JSObject()
    }
  }

  @Command
  fun svietit(invoke: Invoke) {
    val a = argumenty(invoke, SvietitArg::class.java) ?: return
    praca(invoke, null) {
      val priznak = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
      if (a.zapnute) aktivita.window.addFlags(priznak) else aktivita.window.clearFlags(priznak)
      JSObject()
    }
  }

  /**
   * Výber televízora na prenos obrazovky (0033). Samsung má vlastný (Smart View), ostatné telefóny systémový; ktorý v telefóne
   * je, sa dá len vyskúšať. Obraz posiela telefón, aplikácia sa k nemu nedostane.
   */
  @Command
  fun televizor(invoke: Invoke) = praca(invoke, null) {
    val otvoreny = listOf("com.samsung.wfd.LAUNCH_WFD_PICKER_DLG", Settings.ACTION_CAST_SETTINGS, "android.settings.WIFI_DISPLAY_SETTINGS").any {
      try {
        aktivita.startActivity(Intent(it))
        true
      } catch (e: Exception) {
        false
      }
    }
    if (!otvoreny) throw IllegalStateException()
    JSObject()
  }

  @Command
  fun vzhlad(invoke: Invoke) {
    val a = argumenty(invoke, VzhladArg::class.java) ?: return
    praca(invoke, null) {
      (aktivita as? MainActivity)?.nastavVzhlad(a.tmavy, Color.parseColor(a.farba))
      JSObject()
    }
  }

  @Command
  fun vytlac(invoke: Invoke) = praca(invoke, null) {
    val stranka = web ?: throw IllegalStateException()
    val tlac = aktivita.getSystemService(Context.PRINT_SERVICE) as PrintManager
    val nazov = "Poznámkovník"
    tlac.print(nazov, stranka.createPrintDocumentAdapter(nazov), PrintAttributes.Builder().build())
    JSObject()
  }

  // ── čítanie nahlas ──

  /** Splní sa, keď sa čítanie začne; koniec ohlási udalosť „docitane“ s rovnakým číslom. */
  @Command
  fun hlasCitaj(invoke: Invoke) {
    val a = argumenty(invoke, HlasArg::class.java) ?: return
    hlas.citaj(a.cislo, a.text, a.jazyk) { vysledok ->
      vysledok.fold(
        { invoke.resolve(JSObject().apply { put("hlas", it) }) },
        { odmietni(invoke, it) }
      )
    }
  }

  @Command
  fun hlasZastav(invoke: Invoke) = praca(invoke, null) {
    hlas.zastav()
    JSObject()
  }

  /** Obrazovka „Prevod textu na reč“ nemá v Androide verejné meno; keď ju telefón nepozná, otvoria sa nastavenia. */
  @Command
  fun hlasNastavenia(invoke: Invoke) = praca(invoke, null) {
    hlas.uvolni()
    try {
      aktivita.startActivity(Intent("com.android.settings.TTS_SETTINGS"))
    } catch (e: Exception) {
      aktivita.startActivity(Intent(Settings.ACTION_SETTINGS))
    }
    JSObject()
  }

  // ── uloženie súboru ──

  @Command
  fun ulozSubor(invoke: Invoke) {
    val a = argumenty(invoke, SuborArg::class.java) ?: return
    val zamer = Intent(Intent.ACTION_CREATE_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE)
      .setType(a.typ.substringBefore(';').ifEmpty { "application/octet-stream" })
      .putExtra(Intent.EXTRA_TITLE, a.nazov)
    try {
      startActivityForResult(invoke, zamer, "suborVybrany")
    } catch (e: Exception) {
      invoke.reject("nejde", "nejde")
    }
  }

  @ActivityCallback
  fun suborVybrany(invoke: Invoke, vysledok: ActivityResult) {
    val kam = vysledok.data?.data
    if (vysledok.resultCode != Activity.RESULT_OK || kam == null) {
      invoke.reject("zrusene", "zrusene")
      return
    }
    val a = argumenty(invoke, SuborArg::class.java) ?: return
    praca(invoke, vlaknoSuborov) {
      // „wt“: pri prepísaní dlhšieho súboru nesmie ostať jeho koniec.
      val von = aktivita.contentResolver.openOutputStream(kam, "wt") ?: throw IOException()
      von.use { it.write(Base64.decode(a.bajty, Base64.NO_WRAP)) }
      JSObject()
    }
  }

  // ── aktualizácie ──

  @Command
  fun aktualizaciaZisti(invoke: Invoke) = praca(invoke, vlaknoVerzie) {
    val nova = aktualizacia.zisti()
    ponuka = nova
    JSObject().apply {
      if (nova != null) {
        put("verzia", nova.verzia)
        put("sucet", nova.sha256)
        put("velkost", nova.velkost)
        put("mame", aktualizacia.mame(nova))
        put("stiahnute", aktualizacia.jeStiahnuta(nova))
        put("merane", aktualizacia.meranePripojenie())
      }
    }
  }

  @Command
  fun aktualizaciaStiahni(invoke: Invoke) {
    // Zapamätá sa už tu: keď človek zruší sťahovanie, ktoré ešte len čaká v rade, nezačne sa.
    val pred = aktualizacia.zruseni
    praca(invoke, vlaknoStahovania) {
      val nova = ponuka ?: throw Stahovanie.Chyba("nenajdene")
      var naposledy = 0L
      aktualizacia.stiahni(nova, pred) { spolu ->
        // Najviac asi 100 hlásení, nech stránka nerobí zbytočnú prácu.
        if (spolu - naposledy >= nova.velkost / 100 || spolu == nova.velkost) {
          naposledy = spolu
          trigger("postup", JSObject().apply {
            put("stiahnute", spolu)
            put("velkost", nova.velkost)
          })
        }
      }
      JSObject().apply { put("povolenie", aktualizacia.maPovolenie()) }
    }
  }

  @Command
  fun aktualizaciaZrus(invoke: Invoke) {
    aktualizacia.zrus()
    praca(invoke, vlaknoVerzie) {
      aktualizacia.prerus()
      JSObject()
    }
  }

  @Command
  fun aktualizaciaPovolenie(invoke: Invoke) = praca(invoke, null) {
    aktualizacia.ukazPovolenie()
    JSObject()
  }

  /** Splní sa, keď systém ukáže svoje okno. Na človeka v ňom nečaká, aplikácia sa dovtedy nedá ovládať. */
  @Command
  fun aktualizaciaNainstaluj(invoke: Invoke) {
    vysledokOkna = null
    vlaknoVerzie.execute {
      val odpovedane = AtomicBoolean()
      try {
        val nova = ponuka ?: throw Stahovanie.Chyba("nenajdene")
        aktualizacia.nainstaluj(
          nova,
          otvorene = { if (odpovedane.compareAndSet(false, true)) invoke.resolve(JSObject()) },
          hotovo = { kod ->
            // Skončilo to skôr, než sa okno ukázalo.
            if (odpovedane.compareAndSet(false, true)) odpovedz(invoke, kod) else oznamVysledok(kod)
          }
        )
      } catch (e: Exception) {
        if (odpovedane.compareAndSet(false, true)) odmietni(invoke, e)
      }
    }
  }

  /** Splní sa, až keď sa človek v okne systému rozhodne. Keď z neho odíde, nemusí sa splniť nikdy. */
  @Command
  fun aktualizaciaVysledok(invoke: Invoke) {
    cakaNaVysledok?.let { odpovedz(it, "nahradene") }
    cakaNaVysledok = null
    val vysledok = vysledokOkna
    if (vysledok == null) cakaNaVysledok = invoke else odpovedz(invoke, vysledok.kod)
  }

  private fun oznamVysledok(kod: String?) {
    vysledokOkna = Vysledok(kod)
    cakaNaVysledok?.let { odpovedz(it, kod) }
    cakaNaVysledok = null
  }

  private fun odpovedz(invoke: Invoke, kod: String?) {
    if (kod == null) invoke.resolve(JSObject()) else invoke.reject(kod, kod)
  }

  // ── pripomienky pri zavretej aplikácii ──

  /** Beží pred každou otázkou aplikácie na to, čo zaznelo, lebo majú spoločné vlákno. */
  private fun prijmiUpozornenie(kluc: String) = vlaknoBudikov.execute {
    otvorit = runCatching { Budiky.otvorene(aktivita, kluc) }.getOrDefault("")
    trigger("upozornenie", JSObject())
  }

  @Command
  fun budikyStav(invoke: Invoke) = invoke.resolve(stavBudikov())

  /** Opýta sa len raz a len po ťuknutí človeka. Kto odmietol, zapne ich v nastaveniach telefónu. */
  @Command
  fun budikyPovolenie(invoke: Invoke) {
    if (daSaOpytat()) requestPermissionForAlias("upozornenia", invoke, "povolenieVybrane") else invoke.resolve(stavBudikov())
  }

  @PermissionCallback
  fun povolenieVybrane(invoke: Invoke) = invoke.resolve(stavBudikov())

  private fun daSaOpytat() =
    Build.VERSION.SDK_INT >= 33 && !Budiky.suPovolene(aktivita) && getPermissionState("upozornenia") == PermissionState.PROMPT

  private fun stavBudikov() = JSObject().apply {
    put("povolenie", if (Budiky.suPovolene(aktivita)) "povolene" else if (daSaOpytat()) "mozno" else "odmietnute")
    put("presne", Budiky.smiePresne(aktivita))
    put("obmedzene", Budiky.suObmedzene(aktivita))
    put("vyrobca", Build.MANUFACTURER.lowercase())
  }

  @Command
  fun budikyNastavenia(invoke: Invoke) {
    val a = argumenty(invoke, NastaveniaArg::class.java) ?: return
    praca(invoke, null) {
      aktivita.startActivity(
        if (a.aplikacia) Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${aktivita.packageName}"))
        else Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, aktivita.packageName)
      )
      JSObject()
    }
  }

  @Command
  fun budikyNaplanuj(invoke: Invoke) {
    val a = argumenty(invoke, PlanArg::class.java) ?: return
    praca(invoke, vlaknoBudikov) {
      JSObject().apply { put("presne", Budiky.naplanuj(aktivita, JSONObject(a.plan), a.potvrdene, a.zhasni.toSet())) }
    }
  }

  @Command
  fun budikyZaznelo(invoke: Invoke) = praca(invoke, vlaknoBudikov) {
    JSObject.fromJSONObject(Budiky.zazneloJson(aktivita)).apply {
      otvorit?.let { put("otvorit", it) }
      otvorit = null
    }
  }

  @Command
  fun budikyZmaz(invoke: Invoke) = praca(invoke, vlaknoBudikov) {
    Budiky.zmaz(aktivita)
    JSObject()
  }

  // ── nákup na ploche a krátke zobudenie ──

  /** Ťuknutie na plochu; bez obsahu len otvorí aplikáciu. Cestu si webová časť prevezme ako z upozornenia. */
  private fun prijmiPlochu(kam: String) {
    if (kam.isEmpty()) return
    otvorit = kam
    trigger("upozornenie", JSObject())
  }

  fun zobud() = trigger("zobudenie", JSObject())

  @Command
  fun pozadieHotovo(invoke: Invoke) = praca(invoke, null) {
    Pozadie.hotovo()
    JSObject()
  }

  @Command
  fun plochaStav(invoke: Invoke) = praca(invoke, vlaknoPlochy) {
    JSObject().apply {
      put("daSa", Plocha.daSaPridat(aktivita))
      put("pridany", Plocha.je(aktivita))
    }
  }

  @Command
  fun plochaPridaj(invoke: Invoke) = praca(invoke, null) {
    if (!Plocha.pridaj(aktivita)) throw IllegalStateException()
    JSObject()
  }

  @Command
  fun budikyOhlas(invoke: Invoke) {
    val a = argumenty(invoke, PlochaArg::class.java) ?: return
    praca(invoke, vlaknoBudikov) {
      Budiky.ohlas(aktivita.applicationContext, JSONObject(a.obsah))
      JSObject()
    }
  }

  @Command
  fun plochaUkaz(invoke: Invoke) {
    val a = argumenty(invoke, PlochaArg::class.java) ?: return
    praca(invoke, vlaknoPlochy) {
      Plocha.ukaz(aktivita.applicationContext, a.obsah, a.prevzate)
      JSObject()
    }
  }

  @Command
  fun plochaPrevezmi(invoke: Invoke) {
    val a = argumenty(invoke, PrevezmiArg::class.java) ?: return
    praca(invoke, vlaknoPlochy) { JSObject.fromJSONObject(Plocha.prevezmi(aktivita.applicationContext, a.hned)) }
  }

  // ── spoločné ──

  /** Chyba rozboru od Jacksonu cituje vstup, teda aj kľúče. Preto sa nikdy neposiela ďalej. */
  private fun <T> argumenty(invoke: Invoke, trieda: Class<T>): T? = try {
    invoke.parseArgs(trieda)
  } catch (e: Exception) {
    invoke.reject("neplatne", "neplatne")
    null
  }

  /** `kde = null` je hlavné vlákno, na ktorom Tauri príkazy volá. */
  private fun praca(invoke: Invoke, kde: ExecutorService?, robota: () -> JSObject) {
    val uloha = Runnable {
      val vysledok = try {
        robota()
      } catch (e: Exception) {
        odmietni(invoke, e)
        return@Runnable
      }
      invoke.resolve(vysledok)
    }
    if (kde == null) uloha.run() else kde.execute(uloha)
  }

  private fun odmietni(invoke: Invoke, e: Throwable) {
    val kod = when (e) {
      is UschovaKlucov.Chyba -> e.kod
      is Stahovanie.Chyba -> e.kod
      is Hlas.Chyba -> "bez_hlasu"
      is IllegalArgumentException -> "neplatne"
      is IOException -> "io"
      else -> "nejde"
    }
    invoke.reject(kod, kod)
  }

  private companion object {
    const val NAJVIAC_ZDIELANE = 100_000
  }
}
