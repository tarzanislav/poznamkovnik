// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik.predajna

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.util.Base64
import android.view.View
import android.view.WindowManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

/** Adresa, ktorú Google vyhradil súborom z balíka aplikácie; na internete nič nie je. */
private const val DOMENA = "appassets.androidplatform.net"
private const val POVOD = "https://$DOMENA"
private const val STRANKA = "$POVOD/predajna.html"

/** Najväčší súbor, ktorý si stránka smie dať uložiť (doplnok má strop 5 MB, 0034). */
private const val NAJVIAC_BAJTOV = 8 * 1024 * 1024

/** Jedno okno s cvičnou predajňou. Celá je v balíku aplikácie, povolenie na internet nemá (docs/rozhodnutia/0034). */
class MainActivity : ComponentActivity() {
  private lateinit var web: WebView

  /** Stránka čaká na vybrané súbory (doplnok, fotka tovaru). */
  private var vyber: ValueCallback<Array<Uri>>? = null
  private val otvorSubor = registerForActivityResult(ActivityResultContracts.OpenDocument()) { adresa ->
    vyber?.onReceiveValue(if (adresa == null) emptyArray() else arrayOf(adresa))
    vyber = null
  }

  /** Súbor, ktorý čaká, kým človek vyberie miesto, a kam sa má povedať výsledok. */
  private var naUlozenie: Pair<ByteArray, (Boolean) -> Unit>? = null
  private val ulozSubor = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { v ->
    val (bajty, hotovo) = naUlozenie ?: return@registerForActivityResult
    naUlozenie = null
    val kam = v.data?.data
    hotovo(kam != null && runCatching { contentResolver.openOutputStream(kam, "wt")!!.use { it.write(bajty) } }.isSuccess)
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
    web = WebView(this)
    setContentView(web)
    // Starší WebView okraje líšt v CSS nepozná, preto sa odsunie celé okno; stránka dostane nuly.
    ViewCompat.setOnApplyWindowInsetsListener(findViewById<View>(android.R.id.content)) { pohlad, okraje ->
      val o = okraje.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
      pohlad.setPadding(o.left, o.top, o.right, o.bottom)
      WindowInsetsCompat.CONSUMED
    }
    web.settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true
      allowFileAccess = false
      allowContentAccess = false
      setSupportMultipleWindows(false)
    }
    web.webViewClient = Podavac(WebViewAssetLoader.Builder().setDomain(DOMENA).addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this)).build())
    web.webChromeClient = object : WebChromeClient() {
      override fun onShowFileChooser(okno: WebView, spat: ValueCallback<Array<Uri>>, co: FileChooserParams): Boolean {
        vyber?.onReceiveValue(emptyArray())
        vyber = spat
        val druhy = co.acceptTypes.filter { it.contains('/') }.toTypedArray()
        otvorSubor.launch(if (druhy.isEmpty()) arrayOf("*/*") else druhy)
        return true
      }
    }
    if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
      WebViewCompat.addWebMessageListener(web, "obal", setOf(POVOD)) { _, sprava, _, hlavna, odpoved ->
        if (hlavna) sprava.data?.let { prikaz(it, odpoved) }
      }
    }
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        if (web.canGoBack()) web.goBack() else finish()
      }
    })
    if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(STRANKA)
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    web.saveState(outState)
  }

  override fun onDestroy() {
    web.destroy()
    super.onDestroy()
  }

  /** Čo stránka sama nevie. Čomu obal nerozumie, na to odpovie `nejde`; tvar je v app/src/predajna/obal.ts. */
  private fun prikaz(text: String, odpoved: JavaScriptReplyProxy) {
    val p = runCatching { JSONObject(text) }.getOrNull() ?: return
    val cislo = p.optInt("cislo")
    val povedz = { ano: Boolean -> odpoved.postMessage(JSONObject().put("cislo", cislo).put("vysledok", if (ano) "hotovo" else "nejde").toString()) }
    runCatching {
      when (p.optString("co")) {
        "uloz" -> {
          val bajty = Base64.decode(p.getString("bajty"), Base64.DEFAULT)
          require(bajty.size <= NAJVIAC_BAJTOV && naUlozenie == null)
          naUlozenie = bajty to povedz
          ulozSubor.launch(
            Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(p.getString("typ"))
              .putExtra(Intent.EXTRA_TITLE, p.getString("nazov").take(120))
          )
        }
        "tlac" -> {
          val nazov = "Cvičná predajňa"
          (getSystemService(Context.PRINT_SERVICE) as PrintManager).print(nazov, web.createPrintDocumentAdapter(nazov), PrintAttributes.Builder().build())
          povedz(true)
        }
        // Na tabuli a pri dlhej úlohe obrazovka nemá zhasnúť.
        "svietit" -> {
          if (p.getBoolean("ano")) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
          else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
          povedz(true)
        }
        else -> povedz(false)
      }
    }.onFailure {
      naUlozenie = null
      povedz(false)
    }
  }

  /** Podáva len súbory z balíka aplikácie. Odkaz na zdroj faktu otvorí prehliadač, a to len po ťuknutí. */
  private inner class Podavac(private val subory: WebViewAssetLoader) : WebViewClient() {
    override fun shouldInterceptRequest(okno: WebView, co: WebResourceRequest): WebResourceResponse =
      subory.shouldInterceptRequest(co.url) ?: WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), null)

    override fun shouldOverrideUrlLoading(okno: WebView, co: WebResourceRequest): Boolean {
      if (co.url.host == DOMENA) return false
      if (co.hasGesture() && co.url.scheme == "https") {
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, co.url).addCategory(Intent.CATEGORY_BROWSABLE)) }
      }
      return true
    }
  }
}
