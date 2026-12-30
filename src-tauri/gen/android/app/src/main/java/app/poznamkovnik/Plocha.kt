// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * Nákup na ploche telefónu (0020). Čo na ňom má byť, zložilo jadro (app/src/lib/nakup-na-ploche.ts); tu sa to len zašifruje,
 * uloží a nakreslí. Kto si ho na plochu nedal, tomu sa neuloží nič.
 *
 * Obsah nesmie ísť do záznamov, chýb ani do zámerov; v zámere je len náhodné Id zoznamu.
 */
internal object Plocha {
  const val OTVOR = "app.poznamkovnik.PLOCHA"
  private const val OBSAH = "obsah"

  private fun uschova(k: Context) = UschovaKlucov(k, "plocha")

  private fun ktore(k: Context): IntArray = AppWidgetManager.getInstance(k)?.getAppWidgetIds(meno(k)) ?: IntArray(0)

  private fun meno(k: Context) = ComponentName(k, PlochaNakup::class.java)

  fun je(k: Context): Boolean = ktore(k).isNotEmpty()

  /** Telefón ju vie pridať z aplikácie. Niektoré programy plochy to nevedia a človek ju pridá podržaním prsta. */
  fun daSaPridat(k: Context): Boolean = AppWidgetManager.getInstance(k)?.isRequestPinAppWidgetSupported == true

  fun pridaj(k: Context): Boolean = AppWidgetManager.getInstance(k).requestPinAppWidget(meno(k), null, null)

  /** Prázdny `obsah` uložené zmaže. */
  @Synchronized
  fun ukaz(k: Context, obsah: String) {
    // Zariadenie bez účtu nemá čo ukazovať, ani keby to jadro stihlo poslať tesne pred odhlásením.
    if (obsah.isEmpty() || !je(k) || !UschovaKlucov(k).je("zariadenie")) return zmaz(k)
    uschova(k).uloz(OBSAH, obsah.toByteArray())
    kresli(k, JSONObject(obsah))
  }

  @Synchronized
  fun zmaz(k: Context) {
    uschova(k).zmaz(OBSAH)
    kresli(k, null)
  }

  /** Nakreslí znova to, čo je uložené: po reštarte, po zmene veľkosti, pri ďalšom okienku. */
  @Synchronized
  fun kresli(k: Context) {
    if (!je(k)) return
    // Pred prvým odomknutím po reštarte alebo po poškodení sa obsah prečítať nedá; výzva ostane, kým ho aplikácia nepošle znova.
    kresli(k, runCatching { uschova(k).nacitaj(OBSAH)?.let { JSONObject(String(it)) } }.getOrNull())
  }

  private fun kresli(k: Context, obsah: JSONObject?) {
    val spravca = AppWidgetManager.getInstance(k) ?: return
    for (id in ktore(k)) {
      val m = spravca.getAppWidgetOptions(id)
      // Na výšku platí väčšia výška, na šírku menšia; systém si z dvojice vyberie sám.
      val naVysku = pohlad(k, obsah, m.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT))
      val naSirku = pohlad(k, obsah, m.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT))
      spravca.updateAppWidget(id, RemoteViews(naSirku, naVysku))
    }
  }

  private fun pohlad(k: Context, obsah: JSONObject?, vyska: Int): RemoteViews {
    val v = RemoteViews(k.packageName, R.layout.plocha)
    v.setOnClickPendingIntent(R.id.plocha, otvorenie(k, obsah?.optString("kam") ?: ""))
    v.removeAllViews(R.id.plocha_riadky)
    if (obsah == null) {
      v.setTextViewText(R.id.plocha_nadpis, k.getString(R.string.plocha_nazov))
      v.setViewVisibility(R.id.plocha_kedy, View.GONE)
      return sVetou(v, k.getString(R.string.plocha_otvor))
    }
    v.setTextViewText(R.id.plocha_nadpis, obsah.getString("nadpis"))
    v.setTextViewText(R.id.plocha_kedy, obsah.getString("kedy"))
    v.setViewVisibility(R.id.plocha_kedy, if (obsah.getString("kedy").isEmpty()) View.GONE else View.VISIBLE)
    val veta = obsah.getString("veta")
    if (veta.isNotEmpty()) return sVetou(v, veta)

    v.setViewVisibility(R.id.plocha_veta, View.GONE)
    val veci = obsah.getJSONArray("veci")
    val spolu = obsah.getInt("spolu")
    val miesta = miesta(k, vyska)
    // Posledný riadok patrí „+ 7“, keď sa všetko nezmestí.
    val kolko = if (spolu <= miesta && spolu == veci.length()) spolu else minOf(miesta - 1, veci.length())
    for (i in 0 until kolko) {
      val vec = veci.getJSONObject(i)
      val r = RemoteViews(k.packageName, R.layout.plocha_riadok)
      r.setTextViewText(R.id.plocha_vec, vec.getString("nazov"))
      r.setTextViewText(R.id.plocha_mnozstvo, vec.getString("mnozstvo"))
      v.addView(R.id.plocha_riadky, r)
    }
    v.setViewVisibility(R.id.plocha_viac, if (kolko < spolu) View.VISIBLE else View.GONE)
    v.setTextViewText(R.id.plocha_viac, "+ ${spolu - kolko}")
    return v
  }

  private fun sVetou(v: RemoteViews, veta: String): RemoteViews {
    v.setViewVisibility(R.id.plocha_viac, View.GONE)
    v.setViewVisibility(R.id.plocha_veta, View.VISIBLE)
    v.setTextViewText(R.id.plocha_veta, veta)
    return v
  }

  /** Koľko riadkov sa zmestí pod nadpis; s väčším písmom telefónu menej. Rozmery sedia s layout/plocha*.xml. */
  private fun miesta(k: Context, vyska: Int): Int {
    val miera = k.resources.displayMetrics
    // Väčšie písmo Android nezväčšuje rovnomerne, preto sa prepočíta veľkosť písma a až z nej výška riadka.
    val riadok = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 16f, miera) / miera.density * 1.2f + 10
    // Nadpis je vysoký ako jeden riadok, 24 dp sú okraje.
    return ((vyska - 24) / riadok - 1).toInt().coerceIn(1, 40)
  }

  /** Zámer, ktorý otvorí aplikáciu na danom mieste. */
  fun otvorenie(k: Context, kam: String): PendingIntent {
    val zamer = Intent(k, MainActivity::class.java).setAction(OTVOR).setData(Uri.fromParts("plocha", kam, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(k, 0, zamer, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }
}

/** Volá ho len systém: pridanie, zmena veľkosti, reštart telefónu a odobratie z plochy. */
class PlochaNakup : AppWidgetProvider() {
  override fun onUpdate(k: Context, spravca: AppWidgetManager, ktore: IntArray) = naVlakne { Plocha.kresli(k) }

  override fun onAppWidgetOptionsChanged(k: Context, spravca: AppWidgetManager, id: Int, moznosti: Bundle) = naVlakne { Plocha.kresli(k) }

  /** Prvý na ploche: obsah ešte nemá, lebo dovtedy sa nikam neukladal. */
  override fun onEnabled(k: Context) {
    Pozadie.naplanuj(k)
    Pozadie.hned(k)
  }

  /** Posledný z plochy zmizol; nič po ňom neostane. */
  override fun onDisabled(k: Context) {
    Pozadie.naplanuj(k)
    naVlakne { Plocha.zmaz(k) }
  }

  private fun naVlakne(praca: () -> Unit) {
    val hotovo: BroadcastReceiver.PendingResult? = goAsync()
    VLAKNO.execute {
      try {
        praca()
      } catch (_: Exception) {
        // Nakreslí sa pri najbližšej zmene.
      } finally {
        hotovo?.finish()
      }
    }
  }

  private companion object {
    val VLAKNO = Executors.newSingleThreadExecutor()
  }
}
