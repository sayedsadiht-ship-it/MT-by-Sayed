export interface AndroidProjectFile {
  path: string;
  folder: string;
  name: string;
  language: 'kotlin' | 'xml' | 'html' | 'gradle' | 'properties' | 'yaml' | 'markdown' | 'proguard' | 'bash' | 'text';
  description: string;
  content: string;
}

export const OFFLINE_TRACKER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="theme-color" content="#173f35">
<meta name="description" content="Personal money tracker with income and expense history.">
<title>My Money Tracker</title>
<style>
:root{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#17221d;background:#f4f7f5;-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box}
body{margin:0;padding:16px 14px 96px;max-width:560px;margin-inline:auto;overscroll-behavior-y:contain}
h1{font-size:21px;margin:4px 0 14px;color:#17221d;font-weight:700}
h2{color:#17221d;margin:18px 0 10px}
.card{background:#173f35;color:white;border-radius:18px;padding:18px;margin-bottom:16px}
.balance-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.muted{color:#c7e1d5;font-size:13px}
.balance{font-size:30px;font-weight:700;margin:5px 0 15px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.edit{border:0;background:white;color:#173f35;border-radius:10px;min-width:40px;height:40px;font-size:18px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.edit:active{opacity:.85;transform:scale(.97)}
.icon-btn{border:1px solid #dce5df;background:white;color:#173f35;border-radius:10px;min-width:40px;height:40px;font-size:17px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.icon-btn:active{background:#edf2ee}
.stats{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #55766a;padding-top:12px;font-size:14px;font-variant-numeric:tabular-nums}
.panel{background:white;border:1px solid #e0e8e3;border-radius:16px;padding:15px;margin:12px 0}
label{display:block;font-size:13px;font-weight:600;margin:11px 0 6px;color:#17221d}
label:first-of-type{margin-top:2px}
input,select,textarea{width:100%;font:inherit;font-size:16px;padding:12px;border:1px solid #cbd8d0;border-radius:10px;background:white;color:#17221d;min-height:46px}
input:focus,select:focus,textarea:focus{outline:2px solid #198754;outline-offset:1px;border-color:#198754}
textarea{min-height:76px;resize:vertical}
button.primary{width:100%;border:0;border-radius:11px;padding:13px;font:inherit;font-weight:700;color:white;background:#198754;margin-top:12px;min-height:48px;cursor:pointer}
button.primary:active{opacity:.9;transform:scale(.99)}
button.danger{background:#c53b42}
.tabs{display:flex;gap:5px;background:#edf2ee;border-radius:11px;padding:4px;margin:10px 0}
.tabs button{flex:1;border:0;background:transparent;padding:10px 6px;border-radius:8px;font:inherit;font-size:14px;font-weight:600;color:#52645a;min-height:42px;cursor:pointer}
.tabs button.active{background:white;color:#173f35;box-shadow:0 1px 4px rgba(0,0,0,.08)}
.tx{padding:13px 2px;border-bottom:1px solid #e7ece8}
.tx:last-child{border-bottom:0;padding-bottom:4px}
.txhead{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-weight:600;font-variant-numeric:tabular-nums}
.plus{color:#16834b;white-space:nowrap}
.minus{color:#c53b42;white-space:nowrap}
.date{font-size:12px;color:#718078;margin-top:7px}
.note{font-size:14px;color:#59675f;margin-top:5px;white-space:pre-wrap;overflow-wrap:anywhere}
.nav{position:fixed;bottom:0;left:0;right:0;background:white;border-top:1px solid #dce5df;display:flex;justify-content:center;gap:16px;padding:6px max(12px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom));z-index:5}
.nav button{border:0;background:transparent;color:#68776e;font:inherit;font-size:13px;padding:8px 24px;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer}
.nav button.active{color:#16834b;font-weight:700}
.icon{font-size:18px;line-height:1}
.hidden{display:none!important}
.empty{text-align:center;color:#7a8980;padding:35px 8px;font-size:14px}
.error{color:#bd2933;font-size:13px;margin-top:8px;min-height:16px}
.hint{font-size:12px;color:#68776e;line-height:1.5}
.topbar-actions{display:flex;gap:8px;align-items:center}
</style>
</head>
<body>
<h1>My Money Tracker</h1>
<div id="appArea">
  <div class="balance-row" style="margin-bottom:12px">
    <span id="signedInAs" class="hint">Offline Mode on this device</span>
    <div class="topbar-actions">
      <button id="restoreBtn" class="icon-btn" title="Restore backup" aria-label="Restore backup">↥</button>
      <button id="logoutBtn" class="icon-btn" title="Download backup" aria-label="Download backup">↓</button>
      <input id="restoreFile" type="file" accept="application/json,.json" class="hidden">
    </div>
  </div>
</div>

<section id="home">
  <div class="card">
    <div class="balance-row">
      <div>
        <div class="muted">Total Available Balance</div>
        <div class="balance" id="balance">৳0</div>
      </div>
      <button class="edit" id="openAdd" aria-label="Add money" title="Add money">✎</button>
    </div>
    <div class="stats">
      <div><div class="muted">Total Added</div><b id="income">৳0</b></div>
      <div style="text-align:right"><div class="muted">Total Spent</div><b id="spent">৳0</b></div>
    </div>
  </div>

  <section class="panel hidden" id="addPanel">
    <div class="balance-row" style="margin-bottom:6px">
      <b>Add Money</b>
      <button class="icon-btn" id="closeAdd" aria-label="Close" title="Close">×</button>
    </div>
    <label for="addAmount">Amount (৳)</label>
    <input id="addAmount" type="number" min="0.01" step="any" inputmode="decimal" placeholder="Enter amount">
    <label for="addNote">Note (Optional)</label>
    <input id="addNote" placeholder="Enter a note (optional)">
    <div class="error" id="addError"></div>
    <button class="primary" id="saveAdd">Save Money</button>
  </section>

  <h2 style="font-size:18px">Expense Entry</h2>
  <section class="panel">
    <label for="expenseAmount">Amount (৳)</label>
    <input id="expenseAmount" type="number" min="0.01" step="any" inputmode="decimal" placeholder="Enter expense amount">
    <label for="category">Expense Category</label>
    <select id="category">
      <option>Fuel</option>
      <option>House Rent</option>
      <option>Electricity Bill</option>
      <option>Groceries</option>
      <option>Mini Spends</option>
    </select>
    <label for="expenseNote">Expense Note</label>
    <textarea id="expenseNote" placeholder="Describe the expense"></textarea>
    <div class="error" id="expenseError"></div>
    <button class="primary danger" id="saveExpense">− Add Expense</button>
  </section>
</section>

<section id="historyPage" class="hidden">
  <h2 style="font-size:21px;margin-top:4px">Transaction History</h2>
  <div class="tabs" role="tablist">
    <button class="active" data-filter="All" role="tab">All</button>
    <button data-filter="Added" role="tab">Added</button>
    <button data-filter="Expense" role="tab">Expense</button>
  </div>
  <div class="panel" id="transactions"><div class="empty">No transactions yet.</div></div>
</section>

<nav class="nav" id="mainNav">
  <button id="homeNav" class="active"><span class="icon">▣</span><span>Home</span></button>
  <button id="historyNav"><span class="icon">◷</span><span>Transaction History</span></button>
</nav>

<script>
const $ = id => document.getElementById(id);
const STORAGE_KEY = 'moneyTrackerData_offline_local';
const hasBridge = typeof window.AndroidBridge !== 'undefined' && window.AndroidBridge !== null;

let data = { balance: 0, income: 0, spent: 0, history: [] };
let filter = 'All';
let currentPage = 'home';

const round2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const money = n => '৳' + Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 });

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function timestamp() {
  try {
    return new Date().toLocaleString('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  } catch (e) {
    return new Date().toLocaleString('en-GB');
  }
}

function isValidStore(v) {
  return v && Array.isArray(v.history) && Number.isFinite(Number(v.balance));
}

function readLocal() {
  try {
    if (hasBridge && typeof window.AndroidBridge.loadData === 'function') {
      const raw = window.AndroidBridge.loadData();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isValidStore(parsed)) {
          data = {
            balance: round2(parsed.balance),
            income: round2(parsed.income || 0),
            spent: round2(parsed.spent || 0),
            history: parsed.history
          };
          return;
        }
      }
    }
    const localRaw = localStorage.getItem(STORAGE_KEY);
    if (localRaw) {
      const parsed = JSON.parse(localRaw);
      if (isValidStore(parsed)) {
        data = {
          balance: round2(parsed.balance),
          income: round2(parsed.income || 0),
          spent: round2(parsed.spent || 0),
          history: parsed.history
        };
      }
    }
  } catch (e) {
    console.warn('Could not read saved data', e);
  }
}

function notify(msg) {
  if (hasBridge && typeof window.AndroidBridge.showToast === 'function') {
    window.AndroidBridge.showToast(msg);
  } else {
    alert(msg);
  }
}

function persist() {
  const payload = JSON.stringify(data);
  try {
    localStorage.setItem(STORAGE_KEY, payload);
  } catch (e) {}

  if (hasBridge && typeof window.AndroidBridge.saveData === 'function') {
    try {
      const ok = window.AndroidBridge.saveData(payload);
      if (!ok) {
        notify('Could not save data. Create a backup or free up device storage.');
      }
    } catch (e) {
      notify('Could not save data. Create a backup or free up device storage.');
    }
  }
  render();
}

function render() {
  $('balance').textContent = money(data.balance);
  $('income').textContent = money(data.income);
  $('spent').textContent = money(data.spent);
  const list = data.history.filter(x =>
    filter === 'All' || (filter === 'Added' ? x.mode === 'add' : x.mode === 'expense')
  );
  $('transactions').innerHTML = list.length
    ? list.map(x =>
        '<article class="tx">' +
          '<div class="txhead">' +
            '<span>' + esc(x.mode === 'add' ? 'Money Added' : x.category) + '</span>' +
            '<span class="' + (x.mode === 'add' ? 'plus' : 'minus') + '">' +
              (x.mode === 'add' ? '+' : '−') + ' ' + money(x.amount) +
            '</span>' +
          '</div>' +
          (x.note ? '<div class="note">' + esc(x.note) + '</div>' : '') +
          '<div class="date">◷ ' + esc(x.date) + '</div>' +
        '</article>'
      ).join('')
    : '<div class="empty">No transactions yet.</div>';
}

function page(which) {
  currentPage = which;
  $('home').classList.toggle('hidden', which !== 'home');
  $('historyPage').classList.toggle('hidden', which !== 'history');
  $('homeNav').classList.toggle('active', which === 'home');
  $('historyNav').classList.toggle('active', which === 'history');
  window.scrollTo(0, 0);
}

function setFilterButtons() {
  document.querySelectorAll('[data-filter]').forEach(b => {
    b.classList.toggle('active', b.dataset.filter === filter);
  });
  render();
}

function buildBackupJson() {
  return JSON.stringify({ app: 'My Money Tracker', version: 1, data }, null, 2);
}

function downloadBackup() {
  const json = buildBackupJson();
  if (hasBridge && typeof window.AndroidBridge.exportBackup === 'function') {
    window.AndroidBridge.exportBackup(json);
    return;
  }
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'My_Money_Tracker_Backup.json';
  a.click();
  URL.revokeObjectURL(url);
}

function restoreFromJsonText(text) {
  try {
    const parsed = JSON.parse(text);
    const restored = parsed && parsed.data ? parsed.data : parsed;
    if (!isValidStore(restored)) {
      throw new Error('Invalid backup file');
    }
    if (!confirm('Replace current data with the backup data?')) return;
    data = {
      balance: round2(restored.balance || 0),
      income: round2(restored.income || 0),
      spent: round2(restored.spent || 0),
      history: restored.history
    };
    persist();
    notify('Backup restored successfully.');
  } catch (err) {
    alert('The backup file is invalid.');
  }
}

window.onBackupImported = function(jsonText) {
  if (!jsonText) return;
  restoreFromJsonText(jsonText);
};

window.onAndroidBack = function() {
  if (!$('addPanel').classList.contains('hidden')) {
    $('addPanel').classList.add('hidden');
    return true;
  }
  if (currentPage !== 'home') {
    page('home');
    return true;
  }
  return false;
};

$('logoutBtn').onclick = downloadBackup;

$('restoreBtn').onclick = () => {
  if (hasBridge && typeof window.AndroidBridge.importBackup === 'function') {
    window.AndroidBridge.importBackup();
    return;
  }
  $('restoreFile').click();
};

$('restoreFile').onchange = async e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const text = await file.text();
  restoreFromJsonText(text);
  e.target.value = '';
};

$('openAdd').onclick = () => {
  $('addPanel').classList.remove('hidden');
  $('addError').textContent = '';
  $('addAmount').focus();
};

$('closeAdd').onclick = () => $('addPanel').classList.add('hidden');

$('saveAdd').onclick = () => {
  const n = Number($('addAmount').value);
  if (!Number.isFinite(n) || n <= 0) {
    $('addError').textContent = 'Enter a valid amount.';
    return;
  }
  const amount = round2(n);
  data.balance = round2(data.balance + amount);
  data.income = round2(data.income + amount);
  data.history.unshift({
    mode: 'add',
    amount,
    note: $('addNote').value.trim(),
    date: timestamp()
  });
  $('addAmount').value = '';
  $('addNote').value = '';
  $('addError').textContent = '';
  $('addPanel').classList.add('hidden');
  filter = 'Added';
  setFilterButtons();
  persist();
  notify('Money added.');
};

$('saveExpense').onclick = () => {
  const n = Number($('expenseAmount').value);
  if (!Number.isFinite(n) || n <= 0) {
    $('expenseError').textContent = 'Enter a valid amount.';
    return;
  }
  const amount = round2(n);
  if (amount > data.balance) {
    $('expenseError').textContent = 'Insufficient balance!';
    return;
  }
  data.balance = round2(data.balance - amount);
  data.spent = round2(data.spent + amount);
  data.history.unshift({
    mode: 'expense',
    amount,
    category: $('category').value,
    note: $('expenseNote').value.trim(),
    date: timestamp()
  });
  $('expenseAmount').value = '';
  $('expenseNote').value = '';
  $('expenseError').textContent = '';
  filter = 'Expense';
  setFilterButtons();
  persist();
  notify('Expense saved.');
};

document.querySelectorAll('[data-filter]').forEach(b => {
  b.onclick = () => {
    filter = b.dataset.filter;
    setFilterButtons();
  };
});

$('homeNav').onclick = () => page('home');
$('historyNav').onclick = () => page('history');

readLocal();
render();
</script>
</body>
</html>
`;

export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = [
  {
    path: 'settings.gradle.kts',
    folder: 'Root',
    name: 'settings.gradle.kts',
    language: 'gradle',
    description: 'Defines project name, repositories, and includes the :app module.',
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

rootProject.name = "MyMoneyTracker"
include(":app")
`
  },
  {
    path: 'build.gradle.kts',
    folder: 'Root',
    name: 'build.gradle.kts',
    language: 'gradle',
    description: 'Top-level Gradle plugins for Android application and Kotlin.',
    content: `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`
  },
  {
    path: 'gradle.properties',
    folder: 'Root',
    name: 'gradle.properties',
    language: 'properties',
    description: 'JVM memory settings and AndroidX configuration flags.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    folder: 'gradle/wrapper',
    name: 'gradle-wrapper.properties',
    language: 'properties',
    description: 'Pins Gradle 8.9 for consistent builds in Android Studio and CLI.',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`
  },
  {
    path: '.gitignore',
    folder: 'Root',
    name: '.gitignore',
    language: 'text',
    description: 'Ignores build outputs, local SDK path, and signing keystores.',
    content: `*.iml
.gradle/
/local.properties
/.idea/
.DS_Store
/build/
/app/build/
/captures/
.externalNativeBuild/
.cxx/
*.jks
*.keystore
`
  },
  {
    path: 'app/build.gradle.kts',
    folder: 'app',
    name: 'build.gradle.kts',
    language: 'gradle',
    description: 'App module config targeting Android 7.0 (API 24) through Android 15 (API 35).',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.mymoneytracker.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.mymoneytracker.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        debug {
            applicationIdSuffix = ""
            isDebuggable = true
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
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
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("com.google.android.material:material:1.12.0")
}
`
  },
  {
    path: 'app/proguard-rules.pro',
    folder: 'app',
    name: 'proguard-rules.pro',
    language: 'proguard',
    description: 'Keeps JavaScript bridge methods intact when building minified release APKs.',
    content: `-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.mymoneytracker.app.StorageBridge { *; }
`
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    folder: 'app/src/main',
    name: 'AndroidManifest.xml',
    language: 'xml',
    description: 'Manifest with zero network permissions so the app stays completely offline.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:allowBackup="true"
        android:dataExtractionRules="@xml/data_extraction_rules"
        android:fullBackupContent="@xml/backup_rules"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.MyMoneyTracker">

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

    </application>
</manifest>
`
  },
  {
    path: 'app/src/main/java/com/mymoneytracker/app/MainActivity.kt',
    folder: 'app/src/main/java/com/mymoneytracker/app',
    name: 'MainActivity.kt',
    language: 'kotlin',
    description: 'Hosts the offline WebView, system bar insets, back button handling, native dialogs, and SAF backup export/restore.',
    content: `package com.mymoneytracker.app

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject
import java.nio.charset.StandardCharsets

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var pendingBackupJson: String? = null

    private val exportBackupLauncher =
        registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
            val payload = pendingBackupJson
            pendingBackupJson = null
            if (uri == null || payload == null) return@registerForActivityResult

            try {
                contentResolver.openOutputStream(uri)?.use { stream ->
                    stream.write(payload.toByteArray(StandardCharsets.UTF_8))
                    stream.flush()
                }
                Toast.makeText(this, "Backup saved successfully.", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(this, "Could not save backup file.", Toast.LENGTH_LONG).show()
            }
        }

    private val importBackupLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) return@registerForActivityResult

            try {
                val content = contentResolver.openInputStream(uri)?.use { stream ->
                    stream.bufferedReader(StandardCharsets.UTF_8).readText()
                } ?: return@registerForActivityResult

                val quoted = JSONObject.quote(content)
                webView.evaluateJavascript("window.onBackupImported($quoted);", null)
            } catch (e: Exception) {
                Toast.makeText(this, "Could not read backup file.", Toast.LENGTH_LONG).show()
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.parseColor("#173f35")
        window.navigationBarColor = Color.WHITE
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = true
        }

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#f4f7f5"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#f4f7f5"))
        }

        root.addView(webView)
        setContentView(root)

        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val bottom = maxOf(bars.bottom, ime.bottom)
            view.setPadding(bars.left, bars.top, bars.right, bottom)
            insets
        }

        configureWebView()
        setupBackNavigation()

        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100
        }

        val bridge = StorageBridge(
            context = this,
            onRequestExport = { json ->
                runOnUiThread {
                    pendingBackupJson = json
                    exportBackupLauncher.launch("My_Money_Tracker_Backup.json")
                }
            },
            onRequestImport = {
                runOnUiThread {
                    importBackupLauncher.launch(arrayOf("application/json", "text/plain", "*/*"))
                }
            }
        )
        webView.addJavascriptInterface(bridge, "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString().orEmpty()
                return !url.startsWith("file:///android_asset/")
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult?
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle(getString(R.string.app_name))
                    .setMessage(message.orEmpty())
                    .setPositiveButton("OK") { _, _ -> result?.confirm() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }

            override fun onJsConfirm(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult?
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle(getString(R.string.app_name))
                    .setMessage(message.orEmpty())
                    .setPositiveButton("Confirm") { _, _ -> result?.confirm() }
                    .setNegativeButton("Cancel") { _, _ -> result?.cancel() }
                    .setOnCancelListener { result?.cancel() }
                    .show()
                return true
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("window.onAndroidBack && window.onAndroidBack()") { result ->
                    if (result != "true") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                        isEnabled = true
                    }
                }
            }
        })
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        webView.removeJavascriptInterface("AndroidBridge")
        webView.destroy()
        super.onDestroy()
    }
}
`
  },
  {
    path: 'app/src/main/java/com/mymoneytracker/app/StorageBridge.kt',
    folder: 'app/src/main/java/com/mymoneytracker/app',
    name: 'StorageBridge.kt',
    language: 'kotlin',
    description: 'Persists ledger JSON atomically inside private internal storage so cache clears never lose records.',
    content: `package com.mymoneytracker.app

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.widget.Toast
import org.json.JSONObject
import java.io.File
import java.nio.charset.StandardCharsets

class StorageBridge(
    private val context: Context,
    private val onRequestExport: (String) -> Unit,
    private val onRequestImport: () -> Unit
) {
    private val fileLock = Any()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val dataFile: File
        get() = File(context.filesDir, "money_tracker_data.json")

    @JavascriptInterface
    fun isAndroidApp(): Boolean = true

    @JavascriptInterface
    fun loadData(): String {
        synchronized(fileLock) {
            return try {
                if (dataFile.exists()) {
                    dataFile.readText(StandardCharsets.UTF_8)
                } else {
                    ""
                }
            } catch (e: Exception) {
                ""
            }
        }
    }

    @JavascriptInterface
    fun saveData(json: String): Boolean {
        synchronized(fileLock) {
            return try {
                val parsed = JSONObject(json)
                if (!parsed.has("history") || !parsed.has("balance")) {
                    return false
                }
                val tempFile = File(context.filesDir, "money_tracker_data.json.tmp")
                tempFile.writeText(json, StandardCharsets.UTF_8)
                if (!tempFile.renameTo(dataFile)) {
                    dataFile.writeText(json, StandardCharsets.UTF_8)
                    tempFile.delete()
                }
                true
            } catch (e: Exception) {
                false
            }
        }
    }

    @JavascriptInterface
    fun exportBackup(json: String) {
        onRequestExport(json)
    }

    @JavascriptInterface
    fun importBackup() {
        onRequestImport()
    }

    @JavascriptInterface
    fun showToast(message: String) {
        mainHandler.post {
            Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
        }
    }
}
`
  },
  {
    path: 'app/src/main/assets/index.html',
    folder: 'app/src/main/assets',
    name: 'index.html',
    language: 'html',
    description: 'Complete offline Money Tracker interface wired to the native Android storage and backup bridge.',
    content: OFFLINE_TRACKER_HTML
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    folder: 'app/src/main/res/values',
    name: 'strings.xml',
    language: 'xml',
    description: 'App display name shown on the Android launcher and dialogs.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">My Money Tracker</string>
</resources>
`
  },
  {
    path: 'app/src/main/res/values/colors.xml',
    folder: 'app/src/main/res/values',
    name: 'colors.xml',
    language: 'xml',
    description: 'Brand color palette matching the deep pine and emerald tracker UI.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="primary_pine">#173f35</color>
    <color name="primary_emerald">#198754</color>
    <color name="expense_red">#c53b42</color>
    <color name="canvas_sage">#f4f7f5</color>
    <color name="white">#ffffff</color>
</resources>
`
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    folder: 'app/src/main/res/values',
    name: 'themes.xml',
    language: 'xml',
    description: 'No-action-bar Material theme with pine status bar and light navigation bar.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.MyMoneyTracker" parent="Theme.MaterialComponents.Light.NoActionBar">
        <item name="colorPrimary">@color/primary_pine</item>
        <item name="colorPrimaryVariant">@color/primary_pine</item>
        <item name="colorSecondary">@color/primary_emerald</item>
        <item name="android:windowBackground">@color/canvas_sage</item>
        <item name="android:statusBarColor">@color/primary_pine</item>
        <item name="android:navigationBarColor">@color/white</item>
    </style>
</resources>
`
  },
  {
    path: 'app/src/main/res/xml/backup_rules.xml',
    folder: 'app/src/main/res/xml',
    name: 'backup_rules.xml',
    language: 'xml',
    description: 'Includes internal money ledger JSON in Android Auto Backup.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
    <include domain="file" path="money_tracker_data.json" />
</full-backup-content>
`
  },
  {
    path: 'app/src/main/res/xml/data_extraction_rules.xml',
    folder: 'app/src/main/res/xml',
    name: 'data_extraction_rules.xml',
    language: 'xml',
    description: 'Android 12+ device transfer and cloud backup rules for offline data.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
        <include domain="file" path="money_tracker_data.json" />
    </cloud-backup>
    <device-transfer>
        <include domain="file" path="money_tracker_data.json" />
    </device-transfer>
</data-extraction-rules>
`
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    folder: 'app/src/main/res/drawable',
    name: 'ic_launcher_background.xml',
    language: 'xml',
    description: 'Adaptive launcher icon deep pine background.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#173f35"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    folder: 'app/src/main/res/drawable',
    name: 'ic_launcher_foreground.xml',
    language: 'xml',
    description: 'Adaptive launcher icon wallet and balance glyph inside the Android safe zone.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M34,36h40c3.31,0 6,2.69 6,6v24c0,3.31 -2.69,6 -6,6H34c-3.31,0 -6,-2.69 -6,-6V42c0,-3.31 2.69,-6 6,-6z" />
    <path
        android:fillColor="#173f35"
        android:pathData="M34,40h40c1.1,0 2,0.9 2,2v24c0,1.1 -0.9,2 -2,2H34c-1.1,0 -2,-0.9 -2,-2V42c0,-1.1 0.9,-2 2,-2z" />
    <path
        android:fillColor="#198754"
        android:pathData="M62,48h16v12h-16c-3.31,0 -6,-2.69 -6,-6s2.69,-6 6,-6z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M62,54m-2.5,0a2.5,2.5 0,1 1,5 0a2.5,2.5 0,1 1,-5 0" />
    <path
        android:fillColor="#c7e1d5"
        android:pathData="M38,48h12v3H38zM38,55h9v3H38z" />
</vector>
`
  },
  {
    path: 'app/src/main/res/mipmap-anydpi/ic_launcher.xml',
    folder: 'app/src/main/res/mipmap-anydpi',
    name: 'ic_launcher.xml',
    language: 'xml',
    description: 'Fallback launcher icon for Android 7.0–7.1 (API 24–25) devices.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@drawable/ic_launcher_background" />
    <item android:drawable="@drawable/ic_launcher_foreground" />
</layer-list>
`
  },
  {
    path: 'app/src/main/res/mipmap-anydpi/ic_launcher_round.xml',
    folder: 'app/src/main/res/mipmap-anydpi',
    name: 'ic_launcher_round.xml',
    language: 'xml',
    description: 'Fallback round launcher icon for Android 7.0–7.1 (API 24–25) devices.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@drawable/ic_launcher_background" />
    <item android:drawable="@drawable/ic_launcher_foreground" />
</layer-list>
`
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    folder: 'app/src/main/res/mipmap-anydpi-v26',
    name: 'ic_launcher.xml',
    language: 'xml',
    description: 'Standard adaptive icon binding for Android 8.0+ launchers.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    folder: 'app/src/main/res/mipmap-anydpi-v26',
    name: 'ic_launcher_round.xml',
    language: 'xml',
    description: 'Round adaptive icon binding for Pixel and circular Android launchers.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
  },
  {
    path: '.github/workflows/build-apk.yml',
    folder: '.github/workflows',
    name: 'build-apk.yml',
    language: 'yaml',
    description: 'Automated GitHub Actions workflow to compile a downloadable debug APK with zero local setup.',
    content: `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Set up Android SDK 35
        uses: android-actions/setup-android@v3

      - name: Install Android 35 platform and build tools
        run: sdkmanager "platforms;android-35" "build-tools;35.0.0"

      - name: Set up Gradle 8.9
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.9'

      - name: Build Debug APK
        run: gradle assembleDebug --stacktrace

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: MyMoneyTracker-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`
  },
  {
    path: 'README.md',
    folder: 'Root',
    name: 'README.md',
    language: 'markdown',
    description: 'Complete instructions for building debug and signed release APKs.',
    content: `# My Money Tracker (Android APK Project)

Complete offline Android project converted from the HTML money tracker.

## Preserved Features (English)
- Total Available Balance card with quick Add Money edit button
- Total Added and Total Spent summary stats (formatted in \`৳\`)
- Add Money panel with Amount and Optional Note
- Expense Entry with Amount, Expense Category (Fuel, House Rent, Electricity Bill, Groceries, Mini Spends), Expense Note, and insufficient balance validation
- Transaction History page with All / Added / Expense filter tabs
- Asia/Dhaka (\`en-GB\`) timestamps on every entry
- Portable JSON Backup export (\`My_Money_Tracker_Backup.json\`) and Restore import
- Offline Mode with zero internet permission required

## Android Improvements
- Atomic internal file storage (\`filesDir/money_tracker_data.json\`) that survives WebView cache clears
- Native Android Storage Access Framework (SAF) file picker for reliable backup export and restore on Android 10–15
- Edge-to-edge status bar (\`#173f35\`), light navigation bar, and soft-keyboard inset handling
- Native Material confirmation and alert dialogs
- Android Back button closes Add Money or returns to Home before exiting
- Adaptive vector launcher icon

## Method 1: Build APK with Android Studio (Recommended)
1. Install Android Studio (Ladybug or newer) with Android SDK 35.
2. Open this folder via **File → Open**.
3. Wait for Gradle Sync to finish downloading dependencies.
4. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Click **locate** in the notification banner to find:
   \`app/build/outputs/apk/debug/app-debug.apk\`

### Build a Signed Release APK
1. Click **Build → Generate Signed Bundle / APK...**
2. Select **APK** → **Next**.
3. Create a new keystore (save the \`.jks\` file and passwords safely).
4. Choose **release** build variant and click **Create**.
5. Output location: \`app/release/app-release.apk\`

## Method 2: Build APK from Command Line
Make sure JDK 17, Android SDK 35, and Gradle 8.9 are installed and \`ANDROID_HOME\` is set.

\`\`\`bash
# Debug APK
gradle assembleDebug

# Output:
# app/build/outputs/apk/debug/app-debug.apk
\`\`\`

## Method 3: Cloud Build via GitHub Actions (No Android Studio Needed)
1. Create a new GitHub repository and upload this project folder.
2. Open the **Actions** tab and run **Build Android APK**.
3. When the job completes, download \`MyMoneyTracker-debug-apk\` and extract \`app-debug.apk\`.

## Install on an Android Phone
1. Copy \`app-debug.apk\` (or signed \`app-release.apk\`) to your Android phone.
2. Open the file from your **Files** app.
3. If prompted, enable **Install unknown apps** for your file manager.
4. Tap **Install**, then **Open**.

## Compatibility
- Minimum Android version: Android 7.0 (API 24)
- Target Android version: Android 15 (API 35)
- Permissions required: None (100% offline)
`
  }
];
