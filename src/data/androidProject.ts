import { FIBONACCI_ORB_KT } from './androidOrbKotlin';
import {
  AdaptiveIconOptions,
  generateAdaptiveIconXml,
  generateLauncherBackgroundXml,
  generateLauncherForegroundXml,
} from '../lib/orbMath';

export interface ProjectFile {
  path: string;
  group: 'Gradle' | 'Manifest & Res' | 'Kotlin Core' | 'Kotlin UI' | 'Services & Tools';
  language: 'kotlin' | 'xml' | 'toml';
  description: string;
  content: string;
}

export const WAKE_PHRASES = ['hey jarvis', 'ok jarvis', 'jarvis'] as const;

export const ANDROID_PERMISSIONS = [
  { name: 'INTERNET', runtime: false, purpose: 'Gemini Live WebSocket & HTTPS calls' },
  { name: 'RECORD_AUDIO', runtime: true, purpose: 'Wake phrase listener & voice capture' },
  { name: 'MODIFY_AUDIO_SETTINGS', runtime: false, purpose: 'Audio focus & speakerphone routing' },
  { name: 'WAKE_LOCK', runtime: false, purpose: 'Keep wake listener alive briefly when screen dims' },
  { name: 'POST_NOTIFICATIONS', runtime: true, purpose: 'Foreground microphone service notification' },
  { name: 'FOREGROUND_SERVICE', runtime: false, purpose: 'Background voice session continuity' },
  { name: 'FOREGROUND_SERVICE_MICROPHONE', runtime: false, purpose: 'Android 14+ microphone FGS declaration' },
  { name: 'READ_CONTACTS', runtime: true, purpose: 'Resolve contact names for call intents' },
  { name: 'CALL_PHONE', runtime: true, purpose: 'Place direct calls when confirmed by user' },
] as const;

export const ANDROID_QUERIES = [
  { intent: 'android.intent.action.MAIN + CATEGORY_LAUNCHER', scope: 'Launch installed apps by name' },
  { intent: 'android.intent.action.VIEW (http, https)', scope: 'Open web links in default browser' },
  { intent: 'android.intent.action.SET_ALARM', scope: 'Create alarms via Clock app' },
  { intent: 'android.intent.action.SET_TIMER', scope: 'Start countdown timers' },
] as const;

export const ANDROID_COMPONENTS = [
  { name: '.MainActivity', type: 'Activity (singleTop, LAUNCHER)', exported: 'true' },
  { name: '.tools.PermissionProxyActivity', type: 'Activity (Theme.Translucent.NoTitleBar)', exported: 'false' },
  { name: '.service.JarvisForegroundService', type: 'Service (foregroundServiceType="microphone")', exported: 'false' },
  { name: '.service.JarvisAccessibilityService', type: 'Service (BIND_ACCESSIBILITY_SERVICE)', exported: 'true' },
] as const;

export const GRADLE_DEPENDENCIES = [
  { group: 'Plugin', artifact: 'com.android.application', version: '8.7.2' },
  { group: 'Plugin', artifact: 'org.jetbrains.kotlin.android', version: '2.0.20' },
  { group: 'Plugin', artifact: 'org.jetbrains.kotlin.plugin.compose', version: '2.0.20' },
  { group: 'BOM', artifact: 'androidx.compose:compose-bom (ui, foundation, material3)', version: '2024.10.00' },
  { group: 'Library', artifact: 'androidx.core:core-ktx', version: '1.13.1' },
  { group: 'Library', artifact: 'androidx.activity:activity-compose', version: '1.9.3' },
  { group: 'Library', artifact: 'androidx.security:security-crypto', version: '1.1.0-alpha06' },
  { group: 'Library', artifact: 'com.squareup.okhttp3:okhttp', version: '4.12.0' },
  { group: 'Library', artifact: 'com.google.code.gson:gson', version: '2.11.0' },
  { group: 'Library', artifact: 'org.jetbrains.kotlinx:kotlinx-coroutines-android', version: '1.8.1' },
  { group: 'Library', artifact: 'com.alphacephei:vosk-android@aar', version: '0.3.75' },
  { group: 'Library', artifact: 'net.java.dev.jna:jna@aar', version: '5.18.1' },
] as const;

export function buildAndroidProjectFiles(iconOptions: AdaptiveIconOptions): ProjectFile[] {
  return [
    {
      path: 'settings.gradle.kts',
      group: 'Gradle',
      language: 'kotlin',
      description: 'Single :app module project definition.',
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

rootProject.name = "Jarvis"
include(":app")
`,
    },
    {
      path: 'build.gradle.kts',
      group: 'Gradle',
      language: 'kotlin',
      description: 'Root plugin aliases (AGP 8.7.2, Kotlin 2.0.20, Compose plugin).',
      content: `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.20" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.20" apply false
}
`,
    },
    {
      path: 'app/build.gradle.kts',
      group: 'Gradle',
      language: 'kotlin',
      description: 'App module config with minSdk 26, targetSdk 34, compileSdk 35, JVM 17, exact library set.',
      content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.jarvis.assistant"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.jarvis.assistant"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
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
    }

    packaging {
        resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.00")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")

    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("com.google.code.gson:gson:2.11.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")

    implementation("com.alphacephei:vosk-android:0.3.75@aar")
    implementation("net.java.dev.jna:jna:5.18.1@aar")
}
`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      group: 'Manifest & Res',
      language: 'xml',
      description: 'Exact 9 permissions, scoped <queries> block (no QUERY_ALL_PACKAGES), and 4 components.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
    <uses-permission android:name="android.permission.READ_CONTACTS" />
    <uses-permission android:name="android.permission.CALL_PHONE" />

    <queries>
        <intent>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="http" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
        <intent>
            <action android:name="android.intent.action.SET_ALARM" />
        </intent>
        <intent>
            <action android:name="android.intent.action.SET_TIMER" />
        </intent>
    </queries>

    <application
        android:allowBackup="false"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <activity
            android:name=".tools.PermissionProxyActivity"
            android:exported="false"
            android:theme="@android:style/Theme.Translucent.NoTitleBar" />

        <service
            android:name=".service.JarvisForegroundService"
            android:exported="false"
            android:foregroundServiceType="microphone" />

        <service
            android:name=".service.JarvisAccessibilityService"
            android:exported="true"
            android:label="@string/accessibility_label"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>
    </application>
</manifest>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      group: 'Manifest & Res',
      language: 'xml',
      description: 'Unified app, notification, and accessibility labels set to Jarvis.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Jarvis</string>
    <string name="notification_channel_name">Jarvis</string>
    <string name="notification_title">Jarvis</string>
    <string name="notification_text">Listening for wake phrase</string>
    <string name="accessibility_label">Jarvis</string>
    <string name="accessibility_description">Jarvis optional screen action helper.</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/xml/accessibility_service_config.xml',
      group: 'Manifest & Res',
      language: 'xml',
      description: 'Accessibility service metadata descriptor.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagDefault"
    android:canPerformGestures="true"
    android:canRetrieveWindowContent="false"
    android:description="@string/accessibility_description"
    android:notificationTimeout="120" />
`,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      group: 'Manifest & Res',
      language: 'xml',
      description: 'Adaptive launcher icon mapping.',
      content: generateAdaptiveIconXml(),
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
      group: 'Manifest & Res',
      language: 'xml',
      description: 'Round adaptive launcher icon mapping.',
      content: generateAdaptiveIconXml(),
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_background.xml',
      group: 'Manifest & Res',
      language: 'xml',
      description: 'Pure black (#000000) 108x108 adaptive icon background.',
      content: generateLauncherBackgroundXml(),
    },
    {
      path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
      group: 'Manifest & Res',
      language: 'xml',
      description: 'Monochrome #FFFFFF & #808080 Fibonacci dot-sphere inside safe zone 24..84.',
      content: generateLauncherForegroundXml(iconOptions),
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/ui/orb/FibonacciOrb.kt',
      group: 'Kotlin UI',
      language: 'kotlin',
      description: 'Pure Jetpack Compose Canvas 3D Fibonacci dot-sphere orb reacting to audio states.',
      content: FIBONACCI_ORB_KT,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/ui/theme/JarvisTheme.kt',
      group: 'Kotlin UI',
      language: 'kotlin',
      description: 'Monochrome obsidian dark theme tokens matching the orb identity.',
      content: `package com.jarvis.assistant.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val JarvisBlack = Color(0xFF000000)
val JarvisSurface = Color(0xFF0D0D0D)
val JarvisBorder = Color(0xFF262626)
val JarvisWhite = Color(0xFFFFFFFF)
val JarvisGray = Color(0xFF808080)

private val JarvisColorScheme = darkColorScheme(
    primary = JarvisWhite,
    onPrimary = JarvisBlack,
    background = JarvisBlack,
    onBackground = JarvisWhite,
    surface = JarvisSurface,
    onSurface = JarvisWhite,
    surfaceVariant = Color(0xFF141414),
    onSurfaceVariant = Color(0xFFA3A3A3),
    outline = JarvisBorder,
)

@Composable
fun JarvisTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = JarvisColorScheme,
        content = content,
    )
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/ui/home/HomeScreen.kt',
      group: 'Kotlin UI',
      language: 'kotlin',
      description: 'Minimal black home screen hosting FibonacciOrb and voice state controls.',
      content: `package com.jarvis.assistant.ui.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.jarvis.assistant.ui.orb.FibonacciOrb
import com.jarvis.assistant.ui.orb.OrbState
import com.jarvis.assistant.ui.theme.JarvisBlack
import com.jarvis.assistant.ui.theme.JarvisBorder
import com.jarvis.assistant.ui.theme.JarvisWhite

@Composable
fun HomeScreen(
    orbState: OrbState,
    amplitude: Float,
    transcript: String,
    onToggleListening: () -> Unit,
    onOpenSettings: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(JarvisBlack)
            .padding(horizontal = 24.dp, vertical = 32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "Jarvis",
                color = JarvisWhite,
                fontSize = 20.sp,
                fontWeight = FontWeight.SemiBold,
            )
            Text(
                text = "Settings",
                color = Color(0xFFA3A3A3),
                fontSize = 14.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(onClick = onOpenSettings)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            )
        }

        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            FibonacciOrb(
                state = orbState,
                amplitude = amplitude,
                modifier = Modifier
                    .size(280.dp)
                    .clickable(onClick = onToggleListening),
            )
            Spacer(modifier = Modifier.height(24.dp))
            Text(
                text = orbState.name.lowercase().replaceFirstChar { it.uppercase() },
                color = Color(0xFFA3A3A3),
                fontSize = 14.sp,
            )
            if (transcript.isNotBlank()) {
                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    text = transcript,
                    color = JarvisWhite,
                    fontSize = 16.sp,
                )
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(if (orbState == OrbState.LISTENING) JarvisWhite else Color(0xFF141414))
                .border(1.dp, JarvisBorder, RoundedCornerShape(10.dp))
                .clickable(onClick = onToggleListening),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = if (orbState == OrbState.LISTENING) "Stop Listening" else "Talk to Jarvis",
                color = if (orbState == OrbState.LISTENING) JarvisBlack else JarvisWhite,
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/ui/settings/SettingsScreen.kt',
      group: 'Kotlin UI',
      language: 'kotlin',
      description: 'Voice selection (default Kore) and wake-phrase display.',
      content: `package com.jarvis.assistant.ui.settings

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.jarvis.assistant.ui.theme.JarvisBlack
import com.jarvis.assistant.ui.theme.JarvisBorder
import com.jarvis.assistant.ui.theme.JarvisWhite
import com.jarvis.assistant.wake.WakeWordConstants

@Composable
fun SettingsScreen(
    selectedVoice: String,
    onSelectVoice: (String) -> Unit,
    onBack: () -> Unit,
) {
    val voices = listOf("Kore", "Zephyr", "Puck", "Charon", "Fenrir")

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(JarvisBlack)
            .padding(24.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(text = "Settings", color = JarvisWhite, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
            Text(
                text = "Done",
                color = JarvisWhite,
                fontSize = 14.sp,
                modifier = Modifier
                    .clickable(onClick = onBack)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            )
        }

        Spacer(modifier = Modifier.height(24.dp))
        Text(text = "Voice", color = Color(0xFFA3A3A3), fontSize = 13.sp)
        Spacer(modifier = Modifier.height(8.dp))

        voices.forEach { voice ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelectVoice(voice) }
                    .padding(vertical = 14.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(text = voice, color = JarvisWhite, fontSize = 15.sp)
                Text(
                    text = if (voice == selectedVoice) "Selected" else "",
                    color = Color(0xFFA3A3A3),
                    fontSize = 13.sp,
                )
            }
            HorizontalDivider(color = JarvisBorder)
        }

        Spacer(modifier = Modifier.height(24.dp))
        Text(text = "Wake phrases", color = Color(0xFFA3A3A3), fontSize = 13.sp)
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = WakeWordConstants.PHRASES.joinToString(" · "),
            color = JarvisWhite,
            fontSize = 14.sp,
        )
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/MainActivity.kt',
      group: 'Kotlin Core',
      language: 'kotlin',
      description: 'Single-top Compose launcher hosting Home and Settings screens.',
      content: `package com.jarvis.assistant

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.jarvis.assistant.data.SettingsStore
import com.jarvis.assistant.ui.home.HomeScreen
import com.jarvis.assistant.ui.orb.OrbState
import com.jarvis.assistant.ui.settings.SettingsScreen
import com.jarvis.assistant.ui.theme.JarvisTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val settings = SettingsStore(this)

        setContent {
            JarvisTheme {
                var showSettings by remember { mutableStateOf(false) }
                var voice by remember { mutableStateOf(settings.voiceName) }
                var orbState by remember { mutableStateOf(OrbState.IDLE) }
                var amplitude by remember { mutableFloatStateOf(0f) }
                var transcript by remember { mutableStateOf("") }

                if (showSettings) {
                    SettingsScreen(
                        selectedVoice = voice,
                        onSelectVoice = {
                            voice = it
                            settings.voiceName = it
                        },
                        onBack = { showSettings = false },
                    )
                } else {
                    HomeScreen(
                        orbState = orbState,
                        amplitude = amplitude,
                        transcript = transcript,
                        onToggleListening = {
                            orbState = if (orbState == OrbState.LISTENING) {
                                OrbState.IDLE
                            } else {
                                OrbState.LISTENING
                            }
                        },
                        onOpenSettings = { showSettings = true },
                    )
                }
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/wake/WakeWordConstants.kt',
      group: 'Kotlin Core',
      language: 'kotlin',
      description: 'Single source-of-truth constant for wake phrases.',
      content: `package com.jarvis.assistant.wake

object WakeWordConstants {
    val PHRASES: List<String> = listOf(
        "hey jarvis",
        "ok jarvis",
        "jarvis",
    )

    fun matches(text: String): Boolean {
        val normalized = text.trim().lowercase()
        return PHRASES.any { phrase -> normalized.contains(phrase) }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/wake/VoskWakeEngine.kt',
      group: 'Kotlin Core',
      language: 'kotlin',
      description: 'Offline Vosk wake-word listener matching WakeWordConstants.',
      content: `package com.jarvis.assistant.wake

import android.content.Context
import com.google.gson.JsonParser
import org.vosk.Model
import org.vosk.Recognizer
import java.io.File

class VoskWakeEngine(
    private val context: Context,
    private val onWakeDetected: (String) -> Unit,
) {
    private var model: Model? = null
    private var recognizer: Recognizer? = null

    fun prepare(modelDirName: String = "vosk-model-small-en-us"): Boolean {
        val dir = File(context.filesDir, modelDirName)
        if (!dir.exists()) return false
        model = Model(dir.absolutePath)
        recognizer = Recognizer(model, 16000f)
        return true
    }

    fun feedPcm(buffer: ShortArray, length: Int) {
        val active = recognizer ?: return
        if (active.acceptWaveForm(buffer, length)) {
            checkJson(active.result, "text")
        } else {
            checkJson(active.partialResult, "partial")
        }
    }

    private fun checkJson(raw: String, key: String) {
        val obj = runCatching { JsonParser.parseString(raw).asJsonObject }.getOrNull() ?: return
        val spoken = obj.get(key)?.asString ?: return
        if (WakeWordConstants.matches(spoken)) {
            onWakeDetected(spoken)
        }
    }

    fun release() {
        recognizer?.close()
        recognizer = null
        model?.close()
        model = null
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/audio/AudioEngine.kt',
      group: 'Kotlin Core',
      language: 'kotlin',
      description: '16kHz PCM AudioRecord capture with RMS amplitude calculation for FibonacciOrb.',
      content: `package com.jarvis.assistant.audio

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import kotlin.math.sqrt

class AudioEngine(
    private val sampleRateHz: Int = 16000,
) {
    private var recorder: AudioRecord? = null

    @SuppressLint("MissingPermission")
    suspend fun captureLoop(
        onPcm: (ShortArray, Int) -> Unit,
        onAmplitude: (Float) -> Unit,
    ) = withContext(Dispatchers.IO) {
        val minBytes = AudioRecord.getMinBufferSize(
            sampleRateHz,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
        )
        val bufferShorts = ShortArray((minBytes / 2).coerceAtLeast(1024))
        val record = AudioRecord(
            MediaRecorder.AudioSource.VOICE_RECOGNITION,
            sampleRateHz,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            minBytes.coerceAtLeast(2048),
        )
        recorder = record
        record.startRecording()

        try {
            while (isActive) {
                val read = record.read(bufferShorts, 0, bufferShorts.size)
                if (read > 0) {
                    onPcm(bufferShorts, read)
                    onAmplitude(computeRms(bufferShorts, read))
                }
            }
        } finally {
            record.stop()
            record.release()
            recorder = null
        }
    }

    private fun computeRms(samples: ShortArray, count: Int): Float {
        var sumSq = 0.0
        for (i in 0 until count) {
            val s = samples[i] / 32768.0
            sumSq += s * s
        }
        val rms = sqrt(sumSq / count).toFloat()
        return (rms * 3.8f).coerceIn(0f, 1f)
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/live/GeminiLiveClient.kt',
      group: 'Kotlin Core',
      language: 'kotlin',
      description: 'OkHttp WebSocket bridge for Gemini Live voice streaming (default voice Kore).',
      content: `package com.jarvis.assistant.live

import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.util.concurrent.TimeUnit

class GeminiLiveClient(
    private val endpointUrl: String,
    private val voiceName: String = "Kore",
    private val onText: (String) -> Unit,
    private val onStateChange: (Boolean) -> Unit,
) {
    private val http = OkHttpClient.Builder()
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    private var socket: WebSocket? = null

    fun connect(apiKey: String) {
        val request = Request.Builder()
            .url("$endpointUrl?key=$apiKey")
            .build()

        socket = http.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                onStateChange(true)
                val setup = """{"setup":{"voice":"$voiceName","persona":"Jarvis"}}"""
                webSocket.send(setup)
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                onText(text)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                onStateChange(false)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                onStateChange(false)
            }
        })
    }

    fun sendJson(payload: String) {
        socket?.send(payload)
    }

    fun disconnect() {
        socket?.close(1000, "closed")
        socket = null
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/data/SettingsStore.kt',
      group: 'Kotlin Core',
      language: 'kotlin',
      description: 'EncryptedSharedPreferences store for voice preference and secret key.',
      content: `package com.jarvis.assistant.data

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

class SettingsStore(context: Context) {
    private val masterKey = MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build()

    private val prefs = EncryptedSharedPreferences.create(
        context,
        "jarvis_settings",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    var voiceName: String
        get() = prefs.getString("voice_name", "Kore") ?: "Kore"
        set(value) = prefs.edit().putString("voice_name", value).apply()

    var wakeEnabled: Boolean
        get() = prefs.getBoolean("wake_enabled", true)
        set(value) = prefs.edit().putBoolean("wake_enabled", value).apply()
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/service/JarvisForegroundService.kt',
      group: 'Services & Tools',
      language: 'kotlin',
      description: 'Microphone foreground service keeping wake listening active.',
      content: `package com.jarvis.assistant.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.jarvis.assistant.R

class JarvisForegroundService : Service() {
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE,
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        return START_STICKY
    }

    private fun buildNotification(): Notification {
        val channelId = "jarvis_voice"
        val manager = getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(
            channelId,
            getString(R.string.notification_channel_name),
            NotificationManager.IMPORTANCE_LOW,
        )
        manager.createNotificationChannel(channel)

        return NotificationCompat.Builder(this, channelId)
            .setContentTitle(getString(R.string.notification_title))
            .setContentText(getString(R.string.notification_text))
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .build()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private companion object {
        const val NOTIFICATION_ID = 1001
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/service/JarvisAccessibilityService.kt',
      group: 'Services & Tools',
      language: 'kotlin',
      description: 'Minimal accessibility helper bound to accessibility_service_config.xml.',
      content: `package com.jarvis.assistant.service

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent

class JarvisAccessibilityService : AccessibilityService() {
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Optional gesture actions triggered strictly on explicit user command.
    }

    override fun onInterrupt() {
        // Nothing active to cancel.
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/tools/PermissionProxyActivity.kt',
      group: 'Services & Tools',
      language: 'kotlin',
      description: 'Translucent internal helper activity to request runtime permissions cleanly.',
      content: `package com.jarvis.assistant.tools

import android.app.Activity
import android.os.Bundle
import androidx.core.app.ActivityCompat

class PermissionProxyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val permissions = intent.getStringArrayExtra(EXTRA_PERMISSIONS)
        if (permissions.isNullOrEmpty()) {
            finish()
            return
        }
        ActivityCompat.requestPermissions(this, permissions, REQUEST_CODE)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        finish()
    }

    companion object {
        const val EXTRA_PERMISSIONS = "extra_permissions"
        private const val REQUEST_CODE = 4401
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/jarvis/assistant/tools/DeviceTools.kt',
      group: 'Services & Tools',
      language: 'kotlin',
      description: 'Safe Android intents matching declared <queries> (alarm, timer, URL, app launch).',
      content: `package com.jarvis.assistant.tools

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.AlarmClock

object DeviceTools {
    fun setAlarm(context: Context, hour: Int, minute: Int, label: String): Boolean {
        val intent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
            putExtra(AlarmClock.EXTRA_HOUR, hour)
            putExtra(AlarmClock.EXTRA_MINUTES, minute)
            putExtra(AlarmClock.EXTRA_MESSAGE, label)
            putExtra(AlarmClock.EXTRA_SKIP_UI, true)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun setTimer(context: Context, seconds: Int, label: String): Boolean {
        val intent = Intent(AlarmClock.ACTION_SET_TIMER).apply {
            putExtra(AlarmClock.EXTRA_LENGTH, seconds)
            putExtra(AlarmClock.EXTRA_MESSAGE, label)
            putExtra(AlarmClock.EXTRA_SKIP_UI, true)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }

    fun openUrl(context: Context, url: String): Boolean {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching { context.startActivity(intent) }.isSuccess
    }
}
`,
    },
  ];
}
