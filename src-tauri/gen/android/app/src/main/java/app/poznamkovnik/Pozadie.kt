// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.annotation.SuppressLint
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Build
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
import org.json.JSONArray
import org.json.JSONObject

/**
 * Krátke zobudenie bez obrazovky (0020): stránka `pozadie.html` otvorí to isté jadro nad tými istými údajmi ako aplikácia,
 * dotiahne novinky a skončí. Kým je otvorená aplikácia, nebeží; keď sa aplikácia otvára, hneď uvoľní zariadenie.
 *
 * Do záznamov ide len to, ako dlho to trvalo a koľko vecí bolo, nikdy obsah.
 */
internal object Pozadie {
  private const val KAZDU_HODINU = 7
  private const val HNED = 8
  private const val HODINA = 60 * 60_000L
  /** Dlhšie zobudenie by míňalo batériu; čo sa nestihlo, dobehne nabudúce. */
  private const val NAJVIAC = 45_000L
  private const val STRANKA = "https://tauri.localhost"
  /** Stavy z app/src/pozadie.ts, po ktorých práca ešte čaká. */
  private val NEUROBENE = setOf("uz_otvorene", "chyba")

  private val hlavne = Handler(Looper.getMainLooper())
  /** Úschova a kreslenie nesmú zdržať hlavné vlákno. */
  private val vlakno = Executors.newSingleThreadExecutor()
  /** Koľko obrazoviek aplikácie žije; pri rýchlom znovuotvorení vznikne nová skôr, než stará zanikne. */
  private var obrazovky = 0
  /** Aplikácia, ktorá už vie na zobudenie odpovedať. */
  private var ziva: ObalPlugin? = null
  private var beh: Beh? = null

  /** `web` chýba, keď prácu robí aplikácia, ktorá čaká na pozadí. */
  private class Beh(val web: WebView?, val koniec: (Boolean) -> Unit)

  /** Raz za hodinu, keď je internet, a len pre toho, kto má nákup na ploche alebo pripomienky v telefóne. Opakované volanie nič nemení. */
  fun naplanuj(k: Context) {
    val planovac = k.getSystemService(JobScheduler::class.java)
    if (!Plocha.je(k) && !Budiky.suZapnute(k)) return planovac.cancel(KAZDU_HODINU)
    if (planovac.getPendingJob(KAZDU_HODINU) != null) return
    planovac.schedule(
      uloha(k, KAZDU_HODINU)
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
        .setRequiresBatteryNotLow(true)
        .setPersisted(true)
        .setPeriodic(HODINA)
        .build()
    )
  }

  /**
   * Raz a čo najskôr, aj bez internetu: človek si práve dal nákup na plochu alebo na ňom vec odškrtol. Zobudenie, ktoré ešte
   * beží z predošlého ťuknutia, systém nahradí týmto.
   */
  fun hned(k: Context) {
    val planovac = k.getSystemService(JobScheduler::class.java)
    // Kto svoj denný podiel naliehavých zobudení minul, tomu ho systém odmietne.
    if (Build.VERSION.SDK_INT >= 31 && planovac.schedule(uloha(k, HNED).setExpedited(true).build()) == JobScheduler.RESULT_SUCCESS) return
    planovac.schedule(uloha(k, HNED).setOverrideDeadline(0).build())
  }

  private fun uloha(k: Context, cislo: Int) = JobInfo.Builder(cislo, ComponentName(k, PozadieSluzba::class.java))

  /** Volať z hlavného vlákna, skôr než sa začne otvárať jadro aplikácie. */
  fun otvaraSa() {
    obrazovky++
    zastav(false)
  }

  fun zatvorilaSa() {
    obrazovky--
    if (beh != null && beh?.web == null) zastav(false)
  }

  fun pripoj(a: ObalPlugin) {
    ziva = a
  }

  fun odpoj(a: ObalPlugin) {
    if (ziva === a) ziva = null
  }

  /** Volať z hlavného vlákna. `koniec` povie, či sa to podarilo; keď nie, systém to po chvíli skúsi znova. */
  fun spusti(k: Context, koniec: (Boolean) -> Unit) {
    if (beh != null) return koniec(false)
    val b = if (obrazovky > 0) {
      val a = ziva ?: return koniec(false)
      Beh(null, koniec).also { beh = it; a.zobud() }
    } else {
      if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return koniec(true)
      // Kým sa v telefóne aktualizuje systémový prehliadač, vytvoriť sa nedá; skúsi sa to nabudúce.
      val web = runCatching { stranka(k) }.getOrNull() ?: return koniec(false)
      Beh(web, koniec).also { beh = it; web.loadUrl("$STRANKA/pozadie/pozadie.html") }
    }
    hlavne.postDelayed({ if (beh === b) zastav(false) }, NAJVIAC)
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun stranka(k: Context): WebView {
    val zaciatok = System.currentTimeMillis()
    val web = WebView(k)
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
    return web
  }

  /** Aplikácia na pozadí skončila prácu, o ktorú ju požiadalo zobudenie. Volať z hlavného vlákna. */
  fun hotovo() {
    if (beh == null || beh?.web != null) return
    Log.i("Poznamkovnik", "pozadie aplikacia")
    zastav(true)
  }

  /** Volať z hlavného vlákna. */
  fun zastav(uspech: Boolean) {
    val b = beh ?: return
    beh = null
    b.web?.stopLoading()
    b.web?.destroy()
    b.koniec(uspech)
  }

  /** Len to, čo jadro bez obrazovky potrebuje: kľúče prečítať alebo po odpojení zariadenia zmazať, nikdy nie zapísať. */
  private fun prikaz(k: Context, sprava: String, odpoved: JavaScriptReplyProxy, zaciatok: Long) {
    val s = JSONObject(sprava)
    val a = s.optJSONObject("argumenty") ?: JSONObject()
    if (s.getString("prikaz") == "hotovo") {
      Log.i("Poznamkovnik", "pozadie ${System.currentTimeMillis() - zaciatok} ms ${a.optString("vysledok")}")
      // Čo sa neurobilo (jadro ešte držal niekto iný, alebo nastala chyba), systém po chvíli zopakuje.
      return zastav(JSONObject(a.optString("vysledok", "{}")).optString("stav") !in NEUROBENE)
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
    "uschova_zmaz" -> JSONObject().also { zmazTajomstvo(k, a.getString("nazov")) }
    "plocha_ukaz" -> JSONObject().also { Plocha.ukaz(k, a.getString("obsah"), texty(a.getJSONArray("prevzate"))) }
    "plocha_prevezmi" -> Plocha.prevezmi(k, a.getBoolean("hned"))
    // Na povolenie sa bez obrazovky opýtať nedá; „mozno“ aj „odmietnute“ znamená, že telefón zatiaľ nezvoní.
    "budiky_stav" -> JSONObject()
      .put("povolenie", if (Budiky.suPovolene(k)) "povolene" else "odmietnute")
      .put("presne", Budiky.smiePresne(k))
      .put("obmedzene", Budiky.suObmedzene(k))
    "budiky_zaznelo" -> Budiky.zazneloJson(k)
    "budiky_naplanuj" ->
      JSONObject().put("presne", Budiky.naplanuj(k, JSONObject(a.getString("plan")), a.getLong("potvrdene"), texty(a.getJSONArray("zhasni")).toSet()))
    "budiky_ohlas" -> JSONObject().also { Budiky.ohlas(k, JSONObject(a.getString("obsah"))) }
    "budiky_zmaz" -> JSONObject().also { Budiky.zmaz(k) }
    else -> throw UschovaKlucov.Chyba("nejde")
  }

  private fun texty(a: JSONArray): List<String> = (0 until a.length()).map(a::getString)

  /** S účtom zmizne aj to, čo z neho visí na ploche. */
  fun zmazTajomstvo(k: Context, nazov: String) {
    UschovaKlucov(k).zmaz(nazov)
    if (nazov == "zariadenie") Plocha.zmaz(k)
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
  override fun onStartJob(uloha: JobParameters): Boolean {
    Pozadie.spusti(applicationContext) { uspech -> jobFinished(uloha, !uspech) }
    return true
  }

  override fun onStopJob(uloha: JobParameters): Boolean {
    Pozadie.zastav(false)
    return true
  }
}
