// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.annotation.SuppressLint
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * Krátke zobudenie bez obrazovky (0020): stránka `pozadie.html` otvorí to isté jadro nad tými istými údajmi ako aplikácia,
 * dotiahne novinky a skončí. Kým je otvorená aplikácia, nebeží; keď sa aplikácia otvára, hneď uvoľní zariadenie.
 *
 * Do záznamov ide len to, ako dlho to trvalo a koľko vecí bolo, nikdy obsah.
 */
internal object Pozadie {
  private const val ULOHA = 7
  private const val HODINA = 60 * 60_000L
  /** Dlhšie zobudenie by míňalo batériu; čo sa nestihlo, dobehne nabudúce. */
  private const val NAJVIAC = 45_000L
  private const val STRANKA = "https://tauri.localhost"

  private val hlavne = Handler(Looper.getMainLooper())
  /** Úschova a kreslenie nesmú zdržať hlavné vlákno. */
  private val vlakno = Executors.newSingleThreadExecutor()
  @Volatile private var aplikacia = false
  private var beh: Beh? = null

  private class Beh(val web: WebView, val koniec: (Boolean) -> Unit)

  /** Raz za hodinu, keď je internet. Opakované volanie nič nemení. */
  fun naplanuj(k: Context) {
    val planovac = k.getSystemService(JobScheduler::class.java)
    if (planovac.getPendingJob(ULOHA) != null) return
    planovac.schedule(
      JobInfo.Builder(ULOHA, ComponentName(k, PozadieSluzba::class.java))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
        .setRequiresBatteryNotLow(true)
        .setPersisted(true)
        .setPeriodic(HODINA)
        .build()
    )
  }

  /** Volať z hlavného vlákna, skôr než sa začne otvárať aplikácia. */
  fun aplikacia(otvorena: Boolean) {
    aplikacia = otvorena
    if (otvorena) zastav(false)
  }

  /** Volať z hlavného vlákna. Vráti `false`, keď niet čo robiť. */
  @SuppressLint("SetJavaScriptEnabled")
  fun spusti(k: Context, koniec: (Boolean) -> Unit): Boolean {
    if (aplikacia || beh != null || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return false
    val zaciatok = System.currentTimeMillis()
    val web = WebView(k)
    beh = Beh(web, koniec)
    web.settings.javaScriptEnabled = true
    web.settings.domStorageEnabled = true
    web.settings.blockNetworkLoads = false
    val subory = WebViewAssetLoader.Builder().setDomain("tauri.localhost").addPathHandler("/pozadie/", Subory(k)).build()
    web.webViewClient = object : WebViewClient() {
      override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = subory.shouldInterceptRequest(request.url)

      /** Stránka nikam neodchádza. */
      override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

      /** Bez tejto odpovede by systém zavrel celú aplikáciu. */
      override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
        zastav(false)
        return true
      }
    }
    WebViewCompat.addWebMessageListener(web, "obal", setOf(STRANKA)) { _, sprava, _, hlavnyRam, odpoved ->
      if (hlavnyRam) sprava.data?.let { prikaz(k, it, odpoved, zaciatok) }
    }
    web.resumeTimers()
    web.loadUrl("$STRANKA/pozadie/pozadie.html")
    hlavne.postDelayed({ if (beh?.web === web) zastav(false) }, NAJVIAC)
    return true
  }

  /** Volať z hlavného vlákna. */
  fun zastav(uspech: Boolean) {
    val b = beh ?: return
    beh = null
    b.web.stopLoading()
    b.web.destroy()
    b.koniec(uspech)
  }

  /** Len to, čo jadro bez obrazovky potrebuje: kľúče prečítať alebo po odpojení zariadenia zmazať, nikdy nie zapísať. */
  private fun prikaz(k: Context, sprava: String, odpoved: JavaScriptReplyProxy, zaciatok: Long) {
    val s = JSONObject(sprava)
    val a = s.optJSONObject("argumenty") ?: JSONObject()
    if (s.getString("prikaz") == "hotovo") {
      Log.i("Poznamkovnik", "pozadie ${System.currentTimeMillis() - zaciatok} ms ${a.optString("vysledok")}")
      return zastav(true)
    }
    vlakno.execute {
      val von = JSONObject().put("id", s.getInt("id"))
      try {
        von.put("ok", vykonaj(k, s.getString("prikaz"), a))
      } catch (e: UschovaKlucov.Chyba) {
        von.put("kod", e.kod)
      } catch (e: Exception) {
        von.put("kod", "nejde")
      }
      hlavne.post { if (beh != null) odpoved.postMessage(von.toString()) }
    }
  }

  private fun vykonaj(k: Context, prikaz: String, a: JSONObject): Any = when (prikaz) {
    "uschova_nacitaj" -> JSONObject().apply {
      UschovaKlucov(k).nacitaj(a.getString("nazov"))?.let { put("bajty", Base64.encodeToString(it, Base64.NO_WRAP)); it.fill(0) }
    }
    "uschova_zmaz" -> JSONObject().also { UschovaKlucov(k).zmaz(a.getString("nazov")) }
    "plocha" -> JSONObject()
    else -> throw UschovaKlucov.Chyba("nejde")
  }

  /** `application/wasm` vyžaduje prehliadač, aby súbor prekladal už počas čítania. */
  private class Subory(k: Context) : WebViewAssetLoader.PathHandler {
    private val aktiva = k.assets
    override fun handle(cesta: String): WebResourceResponse? {
      val typ = TYPY[cesta.substringAfterLast('.')] ?: return null
      if (cesta.contains("..")) return null
      return try {
        WebResourceResponse(typ, if (typ == "application/wasm") null else "utf-8", aktiva.open("pozadie/$cesta"))
      } catch (e: java.io.IOException) {
        null
      }
    }
  }
  private val TYPY = mapOf("html" to "text/html", "js" to "text/javascript", "wasm" to "application/wasm")
}

/** Systém ju spúšťa podľa `Pozadie.naplanuj`; nikto iný ju zavolať nesmie. */
class PozadieSluzba : JobService() {
  override fun onStartJob(uloha: JobParameters): Boolean = Pozadie.spusti(applicationContext) { uspech -> jobFinished(uloha, !uspech) }

  override fun onStopJob(uloha: JobParameters): Boolean {
    Pozadie.zastav(false)
    return true
  }
}
