export interface ProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'proguard' | 'properties' | 'markdown';
  group: 'Gradle & Manifest' | 'Launcher Icons' | 'Core & MVVM' | 'Compose Screens';
  content: string;
}

export const GRADLE_AND_RESOURCE_FILES: ProjectFile[] = [
  {
    path: 'README.md',
    language: 'markdown',
    group: 'Gradle & Manifest',
    content: `# Jovix — Native Android (Kotlin + Jetpack Compose)

Package: \`com.myzyra.jovix\`
Version: \`1.0.0\` (\`versionCode = 1\`)
SDK: \`minSdk = 24\`, \`targetSdk = 34\`, \`compileSdk = 34\`

## Setup
1. Open this folder in **Android Studio Ladybug or newer**.
2. Sync Gradle. \`SUPABASE_URL\` and \`SUPABASE_ANON_KEY\` are already configured as \`buildConfigField\` strings inside \`app/build.gradle.kts\`.
3. Ensure your Supabase \`media\` storage bucket is public and RLS policies allow authenticated reads/writes on all 11 tables.
4. Run on an emulator or physical Android device (API 24+).
`,
  },
  {
    path: 'settings.gradle.kts',
    language: 'gradle',
    group: 'Gradle & Manifest',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "Jovix"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    language: 'gradle',
    group: 'Gradle & Manifest',
    content: `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.serialization") version "2.0.21" apply false
}
`,
  },
  {
    path: 'gradle.properties',
    language: 'properties',
    group: 'Gradle & Manifest',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: 'app/proguard-rules.pro',
    language: 'proguard',
    group: 'Gradle & Manifest',
    content: `-keepattributes *Annotation*, InnerClasses, Signature
-keepclassmembers class kotlinx.serialization.** { *; }
-keep class com.myzyra.jovix.data.models.** { *; }
-dontwarn io.ktor.**
`,
  },
  {
    path: 'app/build.gradle.kts',
    language: 'gradle',
    group: 'Gradle & Manifest',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

android {
    namespace = "com.myzyra.jovix"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.myzyra.jovix"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }

        // Strict direct BuildConfig configuration (no .env or secrets-gradle-plugin)
        buildConfigField(
            "String",
            "SUPABASE_URL",
            "\\"https://abpcsxyhmeqelkxlyhqi.supabase.co\\""
        )
        buildConfigField(
            "String",
            "SUPABASE_ANON_KEY",
            "\\"sb_publishable_tJ0fn2wxKOVO6GduQxWVKg_NSU7BuEw\\""
        )
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.foundation:foundation")

    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.6")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.6")
    implementation("androidx.navigation:navigation-compose:2.8.3")

    // Coroutines & Serialization
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.7.3")

    // Supabase-kt (Postgrest, Auth, Storage, Realtime) + Ktor OkHttp
    implementation(platform("io.github.jan-tennert.supabase:bom:3.0.3"))
    implementation("io.github.jan-tennert.supabase:postgrest-kt")
    implementation("io.github.jan-tennert.supabase:auth-kt")
    implementation("io.github.jan-tennert.supabase:storage-kt")
    implementation("io.github.jan-tennert.supabase:realtime-kt")
    implementation("io.ktor:ktor-client-okhttp:3.0.1")

    // Image loading (Coil)
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("io.coil-kt:coil-video:2.7.0")

    // Video & Background Audio Playback (Media3 ExoPlayer)
    implementation("androidx.media3:media3-exoplayer:1.4.1")
    implementation("androidx.media3:media3-ui:1.4.1")

    // In-App Live Camera (CameraX)
    val cameraxVersion = "1.4.0"
    implementation("androidx.camera:camera-core:\$cameraxVersion")
    implementation("androidx.camera:camera-camera2:\$cameraxVersion")
    implementation("androidx.camera:camera-lifecycle:\$cameraxVersion")
    implementation("androidx.camera:camera-video:\$cameraxVersion")
    implementation("androidx.camera:camera-view:\$cameraxVersion")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    group: 'Gradle & Manifest',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
    <uses-permission
        android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />

    <uses-feature
        android:name="android.hardware.camera"
        android:required="false" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.Jovix"
        android:usesCleartextTraffic="false">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:theme="@style/Theme.Jovix"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    language: 'xml',
    group: 'Gradle & Manifest',
    content: `<resources>
    <string name="app_name">Jovix</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    language: 'xml',
    group: 'Gradle & Manifest',
    content: `<resources>
    <style name="Theme.Jovix" parent="android:Theme.Material.NoActionBar">
        <item name="android:windowBackground">#050507</item>
        <item name="android:statusBarColor">#050507</item>
        <item name="android:navigationBarColor">#050507</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    language: 'xml',
    group: 'Launcher Icons',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    language: 'xml',
    group: 'Launcher Icons',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    language: 'xml',
    group: 'Launcher Icons',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#07070A"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#07070A"
        android:strokeWidth="5"
        android:pathData="M30,10 L78,10 A20,20 0 0 1 98,30 L98,78 A20,20 0 0 1 78,98 L30,98 A20,20 0 0 1 10,78 L10,30 A20,20 0 0 1 30,10 Z">
        <aapt:attr name="android:strokeColor">
            <gradient
                android:endX="96"
                android:endY="96"
                android:startX="12"
                android:startY="12"
                android:type="linear">
                <item android:color="#FFFF6B2B" android:offset="0.0" />
                <item android:color="#FFEC4899" android:offset="0.5" />
                <item android:color="#FF8B5CF6" android:offset="1.0" />
            </gradient>
        </aapt:attr>
    </path>
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    language: 'xml',
    group: 'Launcher Icons',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <!-- Crisp white stylized J hook -->
    <path
        android:pathData="M58,29 L58,61 C58,72.05 49.05,81 38,81 C32.5,81 28.5,78.6 26.2,75.5"
        android:strokeColor="#FFFFFFFF"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:strokeWidth="9.5" />
    <!-- Integrated play triangle -->
    <path
        android:fillColor="#FFFFFFFF"
        android:strokeColor="#FFFFFFFF"
        android:strokeLineJoin="round"
        android:strokeWidth="2.5"
        android:pathData="M54,31 L78,44.5 L54,58 Z" />
</vector>
`,
  },
];
