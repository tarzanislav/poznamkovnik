// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.Settings
import android.util.Base64
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.result.ActivityResult
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.IOException
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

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

/**
 * Jediné miesto, cez ktoré webová časť volá Android (`app/src/platforma/android.ts`).
 * Chyby majú len krátky kód; obsah poznámok ani kľúče sa do záznamov ani do chýb nedostanú.
 */
@TauriPlugin
class ObalPlugin(private val aktivita: Activity) : Plugin(aktivita) {
  // Úschova beží v poradí, v akom prišla. Sieť a súbory majú vlastné vlákno, nech ju nezdržia.
  private val vlaknoUschovy = Executors.newSingleThreadExecutor()
  private val vlaknoPrace = Executors.newSingleThreadExecutor()
  private val uschova = UschovaKlucov(aktivita.applicationContext)
  private val aktualizacia = Aktualizacia(aktivita)

  private var web: WebView? = null
  private var zdielane: JSObject? = null
  @Volatile private var ponuka: Aktualizacia.Ponuka? = null

  override fun load(webView: WebView) {
    web = webView
    // Otvorenie zo zoznamu posledných aplikácií by ten istý text prinieslo druhý raz.
    if (aktivita.intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) prijmi(aktivita.intent)
  }

  override fun onNewIntent(intent: Intent) = prijmi(intent)

  // ── zdieľanie do aplikácie ──

  private fun prijmi(zamer: Intent) {
    if (zamer.action != Intent.ACTION_SEND || zamer.type?.startsWith("text/") != true) return
    val text = zamer.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.trim()
    if (text.isNullOrEmpty()) return
    zdielane = JSObject().apply {
      put("nazov", zamer.getStringExtra(Intent.EXTRA_SUBJECT)?.trim()?.take(200) ?: "")
      put("text", text.take(NAJVIAC_ZDIELANE))
    }
    trigger("zdielane", JSObject())
  }

  /** Vydá čakajúci text najviac raz. */
  @Command
  fun vezmiZdielane(invoke: Invoke) {
    val vysledok = JSObject()
    zdielane?.let { vysledok.put("zdielane", it) }
    zdielane = null
    invoke.resolve(vysledok)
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
      uschova.zmaz(a.nazov)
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
      val okno = Intent.createChooser(zamer, aktivita.getString(R.string.zdielat_cez))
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

  @Command
  fun svietit(invoke: Invoke) {
    val a = argumenty(invoke, SvietitArg::class.java) ?: return
    praca(invoke, null) {
      val priznak = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
      if (a.zapnute) aktivita.window.addFlags(priznak) else aktivita.window.clearFlags(priznak)
      JSObject()
    }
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
    praca(invoke, vlaknoPrace) {
      // „wt“: pri prepísaní dlhšieho súboru nesmie ostať jeho koniec.
      val von = aktivita.contentResolver.openOutputStream(kam, "wt") ?: throw IOException()
      von.use { it.write(Base64.decode(a.bajty, Base64.NO_WRAP)) }
      JSObject()
    }
  }

  // ── aktualizácie ──

  @Command
  fun aktualizaciaZisti(invoke: Invoke) = praca(invoke, vlaknoPrace) {
    val nova = aktualizacia.zisti()
    ponuka = nova
    JSObject().apply {
      if (nova != null) {
        put("verzia", nova.verzia)
        put("velkost", nova.velkost)
        put("stiahnute", aktualizacia.jeStiahnuta(nova))
        put("merane", aktualizacia.meranePripojenie())
      }
    }
  }

  @Command
  fun aktualizaciaStiahni(invoke: Invoke) = praca(invoke, vlaknoPrace) {
    val nova = ponuka ?: throw Aktualizacia.Chyba("nenajdene")
    var naposledy = 0L
    aktualizacia.stiahni(nova) { spolu ->
      // Najviac asi 50 hlásení, nech stránka nerobí zbytočnú prácu.
      if (spolu - naposledy >= nova.velkost / 50 || spolu == nova.velkost) {
        naposledy = spolu
        trigger("postup", JSObject().apply {
          put("stiahnute", spolu)
          put("velkost", nova.velkost)
        })
      }
    }
    JSObject().apply { put("povolenie", aktualizacia.maPovolenie()) }
  }

  @Command
  fun aktualizaciaPovolenie(invoke: Invoke) = praca(invoke, null) {
    aktualizacia.ukazPovolenie()
    JSObject()
  }

  @Command
  fun aktualizaciaNainstaluj(invoke: Invoke) {
    vlaknoPrace.execute {
      try {
        val nova = ponuka ?: throw Aktualizacia.Chyba("nenajdene")
        aktualizacia.nainstaluj(nova) { chyba ->
          if (chyba == null) invoke.resolve(JSObject()) else invoke.reject(chyba, chyba)
        }
      } catch (e: Exception) {
        odmietni(invoke, e)
      }
    }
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

  private fun odmietni(invoke: Invoke, e: Exception) {
    val kod = when (e) {
      is UschovaKlucov.Chyba -> e.kod
      is Aktualizacia.Chyba -> e.kod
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
