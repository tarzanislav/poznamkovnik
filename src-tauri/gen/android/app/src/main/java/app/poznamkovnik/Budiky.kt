// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.app.ActivityManager
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * Upozornenia do zavretej aplikácie (0009 B3). Celý plán je v jednom zašifrovanom súbore, v systéme je z neho vždy len
 * najbližší budík; keď zazvoní, naplánuje sa ďalší. Kedy a čo má zaznieť, rozhodlo jadro, výber je v `Rozvrh`.
 *
 * Názov pripomienky ide len do súboru a do samotného upozornenia, nikdy do budíka, záznamov ani chýb.
 */
internal object Budiky {
  /** Kým je aplikácia na obrazovke, upozorňuje ona. */
  @Volatile private var vPopredi = false

  /** Nahradí celý plán naraz. Vráti, či budíky zvonia presne. */
  @Synchronized
  fun naplanuj(k: Context, plan: JSONObject, potvrdene: Long, zhasni: Set<String>): Boolean {
    val novy = zJson(plan)
    // Nečitateľný starý plán sa nedá zachrániť a nový ho aj tak celý nahrádza; čo z neho visí, už nemá kto zhasnúť.
    val stary = runCatching { nacitaj(k) }.onFailure { oznamenia(k).cancelAll() }.getOrNull()
    val rozvrh = (stary ?: Rozvrh(novy.slova)).nahrad(novy, potvrdene, zhasni)
    pripravKanal(k, rozvrh.slova)
    uloz(k, rozvrh)
    (zhasni + NECITATELNY).forEach { oznamenia(k).cancel(it, CISLO) }
    nastavBudik(k, rozvrh)
    Pozadie.naplanuj(k)
    return smiePresne(k)
  }

  /** Chce človek pripomienky v tomto telefóne? Kto áno, tomu sa plán raz za hodinu obnoví aj bez otvorenia aplikácie. */
  fun suZapnute(k: Context): Boolean = suPovolene(k) && runCatching { nacitaj(k)?.zapnute }.getOrNull() == true

  /** Človek sa odhlásil alebo zmazal všetko. */
  @Synchronized
  fun zmaz(k: Context) {
    uschova(k).zmaz(PLAN)
    budiky(k).cancel(zvonenie(k))
    oznamenia(k).cancelAll()
    Pozadie.naplanuj(k)
  }

  /** Čo sa stalo, kým jadro nebežalo, a čo ešte v telefóne visí. */
  @Synchronized
  fun zaznelo(k: Context): Pair<List<Udalost>, List<String>> {
    val r = nacitaj(k) ?: return emptyList<Udalost>() to emptyList()
    return r.udalosti to r.ukazane.map { it.kluc }
  }

  /** To isté tak, ako to číta jadro (android-most.ts). */
  fun zazneloJson(k: Context): JSONObject {
    val (udalosti, ukazane) = zaznelo(k)
    return JSONObject().put("udalosti", JSONArray(udalosti.map(::naJson))).put("ukazane", JSONArray(ukazane))
  }

  /** Človek ťukol na upozornenie; vráti, čo sa má otvoriť. */
  @Synchronized
  fun otvorene(k: Context, kluc: String): String {
    val r = nacitaj(k) ?: return ""
    val zaznam = r.ukazane.find { it.kluc == kluc }?.zaznam ?: ""
    ulozANastav(k, r.reaguj(kluc, System.currentTimeMillis()))
    return zaznam
  }

  @Synchronized
  fun zavrete(k: Context, kluc: String) {
    nacitaj(k)?.let { ulozANastav(k, it.reaguj(kluc, System.currentTimeMillis())) }
  }

  @Synchronized
  fun odlozene(k: Context, kluc: String) {
    nacitaj(k)?.let { ulozANastav(k, it.odloz(kluc, System.currentTimeMillis())) }
    oznamenia(k).cancel(kluc, CISLO)
  }

  /** Ukáže, čo je na rade, a naplánuje ďalšie. */
  @Synchronized
  fun zazvon(k: Context) {
    val r = nacitaj(k) ?: return
    if (vPopredi) return nastavBudik(k, r)
    // Čo človek nemohol vidieť, nezaznelo; keď upozornenia znova povolí, systém prijímač zavolá.
    if (!suPovolene(k)) return budiky(k).cancel(zvonenie(k))
    val teraz = System.currentTimeMillis()
    val (po, ukaz) = r.zazvon(teraz)
    // Najprv zapísať: po páde medzi týmito krokmi je lepšie „Zmeškané“ v aplikácii než zvonenie dookola.
    if (ukaz.isNotEmpty()) uloz(k, po)
    nastavBudik(k, po)
    val zvoni = ukaz.indexOfFirst { !it.ticho }
    ukaz.forEachIndexed { i, b -> ukaz(k, b, r.slova, prve = i == zvoni, odlozit = r.daSaOdlozit(b, teraz)) }
  }

  /**
   * Plán sa nedá prečítať, takže nevedno, čo a kedy malo zaznieť. Mlčať by bolo horšie: človek sa na telefón spolieha.
   * Text je pevný, v jazyku telefónu; nový plán dostane telefón, len čo sa aplikácia otvorí.
   */
  fun vyzvi(k: Context) {
    if (vPopredi) return
    val otvor = Intent(k, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val oznamenie = stavba(k)
      .setContentTitle("Poznámkovník")
      .setContentText(k.getString(R.string.plan_necitatelny))
      .setStyle(Notification.BigTextStyle().bigText(k.getString(R.string.plan_necitatelny)))
      .setAutoCancel(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(PendingIntent.getActivity(k, 0, otvor, PRIZNAKY))
    oznamenia(k).notify(NECITATELNY, CISLO, oznamenie.build())
  }

  /**
   * Nové od rodiny po krátkom zobudení (0020). Ukáže sa hneď a plánu pripomienok sa netýka. Tvar pozná android-most.ts.
   */
  fun ohlas(k: Context, o: JSONObject) {
    if (vPopredi) return
    oznamenia(k).createNotificationChannel(NotificationChannel(RODINA, o.getString("kanal"), NotificationManager.IMPORTANCE_DEFAULT))
    o.getJSONArray("hlasenia").objekty {
      fun stavba() = stavba(k, RODINA)
      stavba()
        .setContentTitle(it.getString("nadpis"))
        .setContentText(it.getString("text"))
        .setStyle(Notification.BigTextStyle().bigText(it.getString("text")))
        .setCategory(Notification.CATEGORY_SOCIAL)
        .setAutoCancel(true)
        .setContentIntent(Plocha.otvorenie(k, it.getString("kam")))
        .setVisibility(Notification.VISIBILITY_PRIVATE)
        .setPublicVersion(stavba().setContentTitle(it.getString("verejny")).build())
        .let { n -> oznamenia(k).notify(it.getString("kluc"), RODINNE, n.build()) }
    }
  }

  /** Aplikácia prišla na obrazovku alebo z nej odišla. Čo nestihla ukázať, ukáže o chvíľu telefón. */
  fun popredie(k: Context, ano: Boolean) {
    if (vPopredi == ano) return
    vPopredi = ano
    // Novinky od rodiny povie odteraz aplikácia sama.
    if (ano) oznamenia(k).activeNotifications.filter { it.id == RODINNE }.forEach { oznamenia(k).cancel(it.tag, it.id) }
    if (!ano) synchronized(this) { runCatching { nacitaj(k)?.let { nastavBudik(k, it) } } }
  }

  // ── stav ──

  fun smiePresne(k: Context): Boolean = Build.VERSION.SDK_INT < 31 || budiky(k).canScheduleExactAlarms()

  /** Zapnuté v telefóne pre celú aplikáciu aj pre jej jediný druh upozornení. */
  fun suPovolene(k: Context): Boolean =
    oznamenia(k).areNotificationsEnabled() &&
      oznamenia(k).getNotificationChannel(KANAL)?.importance != NotificationManager.IMPORTANCE_NONE

  /** Človek alebo telefón zakázal aplikácii prácu na pozadí; budíky vtedy systém nespustí. */
  fun suObmedzene(k: Context): Boolean =
    Build.VERSION.SDK_INT >= 28 && k.getSystemService(ActivityManager::class.java).isBackgroundRestricted

  // ── systém ──

  private fun nastavBudik(k: Context, r: Rozvrh) {
    val teraz = System.currentTimeMillis()
    val kedy = if (vPopredi) r.dalsiBuduci(teraz) else r.dalsi(teraz)
    if (kedy == null) return budiky(k).cancel(zvonenie(k))
    // Pár sekúnd po odchode z aplikácie, aby stihla odovzdať, čo práve ukázala.
    nastav(k, maxOf(kedy, teraz + PO_ODCHODE), zvonenie(k))
  }

  private fun nastav(k: Context, kedy: Long, zamer: PendingIntent) {
    if (smiePresne(k)) {
      try {
        return budiky(k).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kedy, zamer)
      } catch (e: SecurityException) {
        // Povolenie sa stratilo medzi otázkou a budíkom.
      }
    }
    budiky(k).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kedy, zamer)
  }

  /** Úschova systému zlyhala; plán je celý, skúsi sa to o pár minút. Keď nepomôže ani to, treba to povedať človeku. */
  fun skusNeskor(k: Context, pokus: Int) {
    if (pokus < POKUSOV) nastav(k, System.currentTimeMillis() + PO_CHYBE, zvonenie(k, pokus + 1)) else vyzvi(k)
  }

  private fun zvonenie(k: Context, pokus: Int = 0) = vysielanie(k, prijimac(k, ZVONI).putExtra(POKUS, pokus))

  private fun prijimac(k: Context, akcia: String) = Intent(k, BudikyPrijimac::class.java).setAction(akcia)

  private fun vysielanie(k: Context, zamer: Intent): PendingIntent = PendingIntent.getBroadcast(k, 0, zamer, PRIZNAKY)

  private fun budiky(k: Context) = k.getSystemService(AlarmManager::class.java)

  private fun oznamenia(k: Context) = k.getSystemService(NotificationManager::class.java)

  // Zvuk, vibrovanie aj dôležitosť si potom človek mení v telefóne; opakované volanie zmení len názov.
  private fun pripravKanal(k: Context, slova: Slova) {
    val kanal = NotificationChannel(KANAL, slova.kanal, NotificationManager.IMPORTANCE_HIGH)
    kanal.enableVibration(true)
    oznamenia(k).createNotificationChannel(kanal)
  }

  private fun stavba(k: Context, kanal: String = KANAL) = Notification.Builder(k, kanal)
    .setSmallIcon(R.drawable.ikona_upozornenia)
    .setColor(k.getColor(R.color.ikona_pozadie))
    .setShowWhen(true)

  private fun ukaz(k: Context, b: Budik, slova: Slova, prve: Boolean, odlozit: Boolean) {
    fun stavba() = stavba(k).setWhen(b.kedy)
    // Kľúč v adrese rozlišuje zámery navzájom; je v ňom len náhodné Id a čas.
    val adresa = Uri.fromParts("pripomienka", b.kluc, null)
    val otvor = Intent(k, MainActivity::class.java).setAction(OTVOR).setData(adresa).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val oznamenie = stavba()
      .setContentTitle(b.nadpis)
      .setContentText(b.text)
      .setStyle(Notification.BigTextStyle().bigText(b.text))
      .setCategory(Notification.CATEGORY_REMINDER)
      .setAutoCancel(true)
      .setContentIntent(PendingIntent.getActivity(k, 0, otvor, PRIZNAKY))
      .setDeleteIntent(vysielanie(k, prijimac(k, ZAVRETE).setData(adresa)))
      // Kto v telefóne skrýva citlivý obsah, uvidí na uzamknutej obrazovke len všeobecné slovo.
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setPublicVersion(stavba().setContentTitle(slova.kanal).build())
    if (odlozit) {
      val zamer = vysielanie(k, prijimac(k, ODLOZ).setData(adresa))
      oznamenie.addAction(Notification.Action.Builder(null, slova.odlozit, zamer).build())
    }
    // Viac vecí v tej istej minúte zazvoní raz, pamätný deň vôbec.
    if (!prve) oznamenie.setGroup("spolu").setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY)
    oznamenia(k).notify(b.kluc, CISLO, oznamenie.build())
  }

  // ── uloženie ──

  private fun uschova(k: Context) = UschovaKlucov(k, "budiky")

  private fun nacitaj(k: Context): Rozvrh? = uschova(k).nacitaj(PLAN)?.let { zJson(JSONObject(String(it))) }

  private fun uloz(k: Context, r: Rozvrh) = uschova(k).uloz(PLAN, naJson(r).toString().toByteArray())

  private fun ulozANastav(k: Context, r: Rozvrh) {
    uloz(k, r)
    nastavBudik(k, r)
  }

  /** Ten istý tvar má plán z aplikácie (android-most.ts) aj uložený súbor; aplikácia posiela len prvé tri polia. */
  private fun zJson(o: JSONObject): Rozvrh {
    val s = o.getJSONObject("slova")
    return Rozvrh(
      Slova(s.getString("kanal"), s.getString("odlozit"), s.getString("zmeskane"), s.getString("zmeskaneNadpis"), s.getString("zmeskaneText")),
      o.getJSONArray("budiky").objekty(::budikZ),
      o.getJSONArray("ticho").objekty { Okno(it.getLong("od"), it.getLong("do")) },
      o.optJSONArray("ukazane").objekty(::budikZ),
      o.optJSONArray("udalosti").objekty {
        Udalost(it.getLong("cislo"), it.getString("druh"), it.getLong("kedy"), it.getJSONArray("kluce").texty(), it.getJSONArray("rusi").texty(),
          it.getString("zaznam"), it.getLong("dokedy"), it.getString("novy"))
      },
      o.optLong("poradie"),
      o.optBoolean("zapnute", true)
    )
  }

  private fun budikZ(o: JSONObject) = Budik(
    o.getString("kluc"), o.getLong("kedy"), o.getString("nadpis"), o.getString("text"), o.getString("zaznam"),
    o.getJSONArray("kluce").texty(), o.getJSONArray("rusi").texty(), o.getBoolean("odlozit"), o.optBoolean("ticho")
  )

  private fun naJson(r: Rozvrh) = JSONObject()
    .put("slova", r.slova.run {
      JSONObject().put("kanal", kanal).put("odlozit", odlozit).put("zmeskane", zmeskane)
        .put("zmeskaneNadpis", zmeskaneNadpis).put("zmeskaneText", zmeskaneText)
    })
    .put("budiky", JSONArray(r.budiky.map(::naJson)))
    .put("ticho", JSONArray(r.ticho.map { JSONObject().put("od", it.od).put("do", it.koniec) }))
    .put("ukazane", JSONArray(r.ukazane.map(::naJson)))
    .put("udalosti", JSONArray(r.udalosti.map(::naJson)))
    .put("poradie", r.poradie)
    .put("zapnute", r.zapnute)

  private fun naJson(b: Budik) = JSONObject()
    .put("kluc", b.kluc).put("kedy", b.kedy).put("nadpis", b.nadpis).put("text", b.text).put("zaznam", b.zaznam)
    .put("kluce", JSONArray(b.kluce)).put("rusi", JSONArray(b.rusi)).put("odlozit", b.odlozit).put("ticho", b.ticho)

  fun naJson(u: Udalost): JSONObject = JSONObject()
    .put("cislo", u.cislo).put("druh", u.druh).put("kedy", u.kedy).put("kluce", JSONArray(u.kluce)).put("rusi", JSONArray(u.rusi))
    .put("zaznam", u.zaznam).put("dokedy", u.dokedy).put("novy", u.novy)

  private fun <T> JSONArray?.objekty(f: (JSONObject) -> T): List<T> = if (this == null) emptyList() else (0 until length()).map { f(getJSONObject(it)) }

  private fun JSONArray.texty(): List<String> = (0 until length()).map { getString(it) }

  const val OTVOR = "app.poznamkovnik.OTVOR"
  const val ZVONI = "app.poznamkovnik.ZVONI"
  const val ZAVRETE = "app.poznamkovnik.ZAVRETE"
  const val ODLOZ = "app.poznamkovnik.ODLOZ"
  const val POKUS = "pokus"
  private const val KANAL = "pripomienky"
  private const val PLAN = "plan"
  private const val NECITATELNY = "plan_necitatelny"
  private const val CISLO = 1
  private const val RODINA = "rodina"
  private const val RODINNE = 2
  private const val PO_ODCHODE = 3_000L
  private const val PO_CHYBE = 10 * 60_000L
  private const val POKUSOV = 5
  private const val PRIZNAKY = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
}

/**
 * Budík, ťuknutie na „Odložiť“ a zavretie upozornenia. Budíky systém zruší pri reštarte telefónu a aktualizácii aplikácie
 * a po zmene hodín, pásma alebo povolenia treba určiť najbližší znova; vtedy ho zavolá sám (AndroidManifest.xml).
 */
class BudikyPrijimac : BroadcastReceiver() {
  override fun onReceive(k: Context, zamer: Intent) {
    val kluc = zamer.data?.schemeSpecificPart ?: ""
    try {
      when (zamer.action) {
        Budiky.ZAVRETE -> Budiky.zavrete(k, kluc)
        Budiky.ODLOZ -> Budiky.odlozene(k, kluc)
        else -> Budiky.zazvon(k)
      }
    } catch (e: UschovaKlucov.Chyba) {
      if (e.kod == "uschova_poskodena") Budiky.vyzvi(k) else Budiky.skusNeskor(k, zamer.getIntExtra(Budiky.POKUS, 0))
    } catch (e: JSONException) {
      // Tvar, ktorému táto verzia nerozumie.
      Budiky.vyzvi(k)
    }
  }
}
