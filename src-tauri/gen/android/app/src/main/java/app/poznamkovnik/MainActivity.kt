// SPDX-License-Identifier: MPL-2.0
package app.poznamkovnik

import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  /** Čo si vyžiadala aplikácia; `null` = podľa systému. */
  private var vzhladAplikacie: Pair<Boolean, Int>? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    // Obsah odsúvame od líšt, výrezu a klávesnice tu, nie v CSS: starší WebView
    // `env(safe-area-inset-*)` pre lišty nepozná. Webová časť dostane nuly, nič sa nezdvojí.
    val obsah = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(obsah) { pohlad, okraje ->
      val o = okraje.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      pohlad.setPadding(o.left, o.top, o.right, o.bottom)
      WindowInsetsCompat.CONSUMED
    }
    obnovListy()
  }

  /**
   * Keď aplikáciu zavrel systém a človek ju otvorí ťuknutím na upozornenie alebo zdieľaním, zámer príde skôr, než je
   * doplnok pripravený. Prečíta si ho potom odtiaľto.
   */
  override fun onNewIntent(intent: Intent) {
    setIntent(intent)
    super.onNewIntent(intent)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    obnovListy()
  }

  /** Farba za lištami a svetlé alebo tmavé ikony v nich. Volať z hlavného vlákna. */
  fun nastavVzhlad(tmavy: Boolean, farba: Int) {
    vzhladAplikacie = tmavy to farba
    obnovListy()
  }

  private fun obnovListy() {
    val systemTmavy = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
      Configuration.UI_MODE_NIGHT_YES
    val (tmavy, farba) = vzhladAplikacie ?: (systemTmavy to getColor(R.color.pozadie))
    window.setBackgroundDrawable(ColorDrawable(farba or Color.BLACK))
    WindowCompat.getInsetsController(window, window.decorView).apply {
      isAppearanceLightStatusBars = !tmavy
      isAppearanceLightNavigationBars = !tmavy
    }
  }
}
