import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Každá zostava je skúšobná, kým to postup vydania výslovne nezmení; ostrá a skúšobná môžu byť v zariadení vedľa seba.
val ostra = providers.environmentVariable("PREDAJNA_OSTRA").orNull == "1"
val verzia = providers.environmentVariable("PREDAJNA_VERZIA").orNull ?: "0.0.1"
val cisla = verzia.split(".").map { it.toInt() }

android {
    compileSdk = 37
    namespace = "app.poznamkovnik.predajna"
    defaultConfig {
        // Po prvom vydaní sa nemení (docs/rozhodnutia/0034).
        applicationId = "app.poznamkovnik.predajna"
        minSdk = 26
        targetSdk = 37
        versionCode = cisla[0] * 1_000_000 + cisla[1] * 1_000 + cisla[2]
        versionName = verzia
        manifestPlaceholders["nazov"] = if (ostra) "Cvičná predajňa" else "Cvičná predajňa skúška"
        if (!ostra) {
            applicationIdSuffix = ".skuska"
            versionNameSuffix = "-skuska"
        }
    }
    buildTypes {
        getByName("release") {
            optimization {
                enable = true
            }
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

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    // Len aby knižnice, ktoré si prinesú vyššie dve, mali verzie ako v Poznámkovníku; odtlačky máme práve tie.
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
    implementation("androidx.versionedparcelable:versionedparcelable:1.1.1")
    implementation("androidx.collection:collection:1.1.0")
}
