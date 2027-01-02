// Rovnaké verzie ako src-tauri/gen/android: spoločné sú aj odtlačky knižníc (nastroje/web.mjs ich sem skopíruje).
buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle:9.5.2")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.2.10")
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}
