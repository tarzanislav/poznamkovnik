// Pôvod: šablóna tauri-cli 2.13.1 (MIT alebo Apache-2.0), upravené.
import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

val tauriProperties = Properties().apply {
    val propFile = file("tauri.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}

// Každá zostava je skúšobná (app.poznamkovnik.skuska), kým to postup vydania výslovne nezmení.
// Skúšobná a ostrá aplikácia tak môžu byť v telefóne vedľa seba a navzájom si neprepíšu dáta.
val ostra = providers.environmentVariable("POZNAMKOVNIK_OSTRA").orNull == "1"

android {
    compileSdk = 37
    namespace = "app.poznamkovnik"
    defaultConfig {
        applicationId = "app.poznamkovnik"
        minSdk = 26
        targetSdk = 37
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "1").toInt()
        versionName = tauriProperties.getProperty("tauri.android.versionName", "1.0")
        manifestPlaceholders["nazov"] = if (ostra) "Poznámkovník" else "Poznámkovník skúška"
        if (!ostra) {
            applicationIdSuffix = ".skuska"
            versionNameSuffix = "-skuska"
        }
    }
    buildTypes {
        getByName("debug") {
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
        }
        getByName("release") {
            optimization {
               enable = true
            }
            proguardFiles(
                *fileTree(".") {
                  include("**/*.pro")
                  exclude("build/**")
                }.files.toTypedArray()
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    buildFeatures {
        buildConfig = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

rust {
    rootDirRel = "../../../"
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
}

apply(from = file("tauri.build.gradle.kts"))
