// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.app.KeyguardManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.text.SpannableString
import android.text.style.StrikethroughSpan
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.util.UUID
import java.util.concurrent.Executors
import org.json.JSONArray
import org.json.JSONObject

/**
 * Nákup na ploche telefónu (0020). Čo na ňom má byť, zložilo jadro (app/src/lib/nakup-na-ploche.ts); tu sa to len zašifruje,
 * uloží a nakreslí. Kto si ho na plochu nedal, tomu sa neuloží nič.
 *
 * Do údajov sa odtiaľto nezapisuje. Vec, na ktorú človek ťukol, sa preškrtne a čaká v zašifrovanom rade, kým si ho neprevezme
 * jadro; to ju odškrtne a až potom sa z radu zmaže.
 *
 * Obsah nesmie ísť do záznamov, chýb ani do zámerov; v zámere je len náhodné Id zoznamu alebo odtlačok Id veci.
 */
internal object Plocha {
  const val OTVOR = "app.poznamkovnik.PLOCHA"
  const val ODSKRTNI = "app.poznamkovnik.ODSKRTNI"
  const val VRAT = "app.poznamkovnik.VRAT"
  private const val OBSAH = "obsah"
  private const val RAD = "rad"
  /** Kým človek ťuká ďalej, jadro rad nepreberá: stihne vrátiť preklik a riadky sa mu pod prstom neposunú. */
  private const val POKOJ = 4_000L

  private fun uschova(k: Context) = UschovaKlucov(k, "plocha")

  private fun ktore(k: Context): IntArray = AppWidgetManager.getInstance(k)?.getAppWidgetIds(meno(k)) ?: IntArray(0)

  private fun meno(k: Context) = ComponentName(k, PlochaNakup::class.java)

  fun je(k: Context): Boolean = ktore(k).isNotEmpty()

  /** Telefón ju vie pridať z aplikácie. Niektoré programy plochy to nevedia a človek ju pridá podržaním prsta. */
  fun daSaPridat(k: Context): Boolean = AppWidgetManager.getInstance(k)?.isRequestPinAppWidgetSupported == true

  fun pridaj(k: Context): Boolean = AppWidgetManager.getInstance(k).requestPinAppWidget(meno(k), null, null)

  /** Prázdny `obsah` z plochy zmizne; ťuknutia, ktoré jadro ešte neprevzalo, ostanú. `prevzate` sú Id vecí z radu, ktoré už uložilo. */
  @Synchronized
  fun ukaz(k: Context, obsah: String, prevzate: List<String>) {
    // Zariadenie bez účtu nemá čo ukazovať, ani keby to jadro stihlo poslať tesne pred odhlásením.
    if (!je(k) || !UschovaKlucov(k).je("zariadenie")) return zmaz(k)
    if (obsah.isEmpty()) uschova(k).zmaz(OBSAH) else uschova(k).uloz(OBSAH, obsah.toByteArray())
    // Až po obsahu, v ktorom už nie sú: po páde medzi tým by sa vec vrátila na plochu nepreškrtnutá.
    if (prevzate.isNotEmpty()) ulozRad(k, rad(k).filter { it.getString("id") !in prevzate })
    kresli(k, if (obsah.isEmpty()) null else JSONObject(obsah))
  }

  @Synchronized
  fun zmaz(k: Context) {
    uschova(k).zmaz(RAD)
    uschova(k).zmaz(OBSAH)
    kresli(k, null)
  }

  // ── odškrtávanie ──

  /** Ťuknutie na riadok. Platí len pre vec, ktorá na ploche naozaj je, a zopakované nič nezmení. */
  @Synchronized
  fun tukni(k: Context, ktora: String, odskrtni: Boolean) {
    if (!je(k) || k.getSystemService(KeyguardManager::class.java).isKeyguardLocked || !UschovaKlucov(k).je("zariadenie")) return
    val obsah = uschova(k).nacitaj(OBSAH)?.let { JSONObject(String(it)) } ?: return
    val vec = obsah.getJSONArray("veci").objekty().find { it.has("id") && odtlacok(it.getString("id")) == ktora } ?: return
    val id = vec.getString("id")
    val rad = rad(k)
    val caka = rad.find { it.getString("id") == id }
    if (odskrtni && caka == null) {
      ulozRad(k, rad + JSONObject().put("id", id).put("podoba", vec.get("podoba")).put("kam", obsah.getString("kam")).put("kedy", System.currentTimeMillis()))
    } else if (!odskrtni && caka != null && !caka.optBoolean("prevzate")) {
      ulozRad(k, rad - caka)
    }
    // Najprv zobudenie: uložené ťuknutie sa má prevziať, aj keby sa plocha prekresliť nedala.
    if (odskrtni) Pozadie.hned(k)
    kresli(k, obsah)
  }

  /** Vydá jadru rad; čo si raz prevzalo, sa už na ploche vrátiť nedá. Bez `hned` povie, koľko ešte počkať, kým človek ťuká. */
  @Synchronized
  fun prevezmi(k: Context, hned: Boolean): JSONObject {
    val rad = rad(k)
    val ostava = (rad.maxOfOrNull { it.getLong("kedy") } ?: 0L) + POKOJ - System.currentTimeMillis()
    // Viac než `POKOJ` by ostávalo, len keby človek posunul hodiny dozadu.
    if (!hned && ostava in 1L..POKOJ) return JSONObject().put("pockaj", ostava)
    if (rad.any { !it.optBoolean("prevzate") }) ulozRad(k, rad.onEach { it.put("prevzate", true) })
    return JSONObject().put("veci", JSONArray(rad))
  }

  /** Poškodený rad sa zachrániť nedá a začne sa nový. Iná chyba je prechodná a ide ďalej, aby ho prázdny neprepísal. */
  private fun rad(k: Context): List<JSONObject> = try {
    uschova(k).nacitaj(RAD)?.let { JSONArray(String(it)).objekty() } ?: emptyList()
  } catch (e: UschovaKlucov.Chyba) {
    if (e.kod == "uschova_poskodena") emptyList() else throw e
  }

  private fun ulozRad(k: Context, rad: List<JSONObject>) {
    if (rad.isEmpty()) uschova(k).zmaz(RAD) else uschova(k).uloz(RAD, JSONArray(rad).toString().toByteArray())
  }

  private fun JSONArray.objekty(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }

  /** Rozlíši zámery riadkov; samotné Id by z nich systém mohol vypísať do záznamov. */
  private fun odtlacok(id: String): String = UUID.nameUUIDFromBytes(id.toByteArray()).toString()

  private fun tuknutie(k: Context, akcia: String, id: String): PendingIntent {
    val zamer = Intent(k, PlochaNakup::class.java).setAction(akcia).setData(Uri.fromParts("plocha", odtlacok(id), null)).addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
    return PendingIntent.getBroadcast(k, 0, zamer, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  // ── kreslenie ──

  /** Nakreslí znova to, čo je uložené: po reštarte, po zmene veľkosti, pri ďalšom okienku. */
  @Synchronized
  fun kresli(k: Context) {
    if (!je(k)) return
    // Pred prvým odomknutím po reštarte alebo po poškodení sa obsah prečítať nedá; výzva ostane, kým ho aplikácia nepošle znova.
    kresli(k, runCatching { uschova(k).nacitaj(OBSAH)?.let { JSONObject(String(it)) } }.getOrNull())
  }

  private fun kresli(k: Context, obsah: JSONObject?) {
    val spravca = AppWidgetManager.getInstance(k) ?: return
    val preskrtnute: Set<String> = if (obsah == null) emptySet() else runCatching { rad(k).map { it.getString("id") }.toSet() }.getOrDefault(emptySet())
    for (id in ktore(k)) {
      val m = spravca.getAppWidgetOptions(id)
      // Na výšku platí väčšia výška, na šírku menšia; systém si z dvojice vyberie sám.
      val naVysku = pohlad(k, obsah, preskrtnute, m.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT))
      val naSirku = pohlad(k, obsah, preskrtnute, m.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT))
      spravca.updateAppWidget(id, RemoteViews(naSirku, naVysku))
    }
  }

  private fun pohlad(k: Context, obsah: JSONObject?, preskrtnute: Set<String>, vyska: Int): RemoteViews {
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
      // Obsah, ktorý uložila staršia verzia, Id nemá; ťuknutie vtedy ako predtým otvorí aplikáciu.
      val id = vec.optString("id")
      val uz = id in preskrtnute
      r.setTextViewText(R.id.plocha_vec, if (uz) preskrtni(vec.getString("nazov")) else vec.getString("nazov"))
      r.setTextViewText(R.id.plocha_mnozstvo, if (uz) preskrtni(vec.getString("mnozstvo")) else vec.getString("mnozstvo"))
      if (uz) r.setContentDescription(R.id.plocha_riadok, vec.getString("kupene"))
      if (id.isNotEmpty()) r.setOnClickPendingIntent(R.id.plocha_riadok, tuknutie(k, if (uz) VRAT else ODSKRTNI, id))
      v.addView(R.id.plocha_riadky, r)
    }
    v.setViewVisibility(R.id.plocha_viac, if (kolko < spolu) View.VISIBLE else View.GONE)
    v.setTextViewText(R.id.plocha_viac, "+ ${spolu - kolko}")
    return v
  }

  private fun preskrtni(text: String) = SpannableString(text).apply { setSpan(StrikethroughSpan(), 0, length, 0) }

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
    val riadok = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 16f, miera) / miera.density * 1.2f + 16
    // Nadpis nie je vyšší než jeden riadok, 24 dp sú okraje.
    return ((vyska - 24) / riadok - 1).toInt().coerceIn(1, 40)
  }

  /** Zámer, ktorý otvorí aplikáciu na danom mieste. */
  fun otvorenie(k: Context, kam: String): PendingIntent {
    val zamer = Intent(k, MainActivity::class.java).setAction(OTVOR).setData(Uri.fromParts("plocha", kam, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(k, 0, zamer, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }
}

/** Volá ho len systém (pridanie, zmena veľkosti, reštart telefónu a odobratie z plochy) a ťuknutie na riadok. */
class PlochaNakup : AppWidgetProvider() {
  override fun onReceive(k: Context, zamer: Intent) {
    if (zamer.action != Plocha.ODSKRTNI && zamer.action != Plocha.VRAT) return super.onReceive(k, zamer)
    naVlakne { Plocha.tukni(k, zamer.data?.schemeSpecificPart ?: "", zamer.action == Plocha.ODSKRTNI) }
  }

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
        // Nakreslí sa pri najbližšej zmene; ťuknutie, ktoré sa neuložilo, riadok nepreškrtlo.
      } finally {
        hotovo?.finish()
      }
    }
  }

  private companion object {
    val VLAKNO = Executors.newSingleThreadExecutor()
  }
}
