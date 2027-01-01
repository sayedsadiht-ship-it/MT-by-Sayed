package com.mymoneytracker.app

import android.accounts.Account
import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.view.View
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
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.Scope
import androidx.activity.result.IntentSenderRequest
import android.app.Activity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.nio.charset.StandardCharsets
import java.security.MessageDigest

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var rootView: FrameLayout? = null
    private var pendingBackupJson: String? = null
    private var connectivityManager: ConnectivityManager? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private var lastNetKey: String = ""
    private val uiScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val googleWebClientId =
        "1045079905077-6jhtl33293tquoaqkb2280e4mqmt2cfm.apps.googleusercontent.com"
    private val driveScope = "https://www.googleapis.com/auth/drive.appdata"
    // Strict security: Google Drive access token lives ONLY in memory (never written to disk).
    private var memoryDriveAccessToken: String? = null
    private var signedInGoogleEmail: String? = null

    private val driveAuthLauncher =
        registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { result ->
            if (result.resultCode == Activity.RESULT_OK && result.data != null) {
                try {
                    val authResult = Identity.getAuthorizationClient(this)
                        .getAuthorizationResultFromIntent(result.data!!)
                    val token = authResult.accessToken
                    if (!token.isNullOrBlank()) {
                        memoryDriveAccessToken = token
                        pushDriveToken(token)
                    } else {
                        notifyDriveError("Google Drive permission was not granted.")
                    }
                } catch (e: Exception) {
                    notifyDriveError(e.message ?: "Could not complete Google Drive authorization.")
                }
            } else {
                notifyDriveCancelled()
            }
        }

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

    private val pickProfilePhotoLauncher =
        registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            if (uri == null) return@registerForActivityResult
            try {
                val dataUrl = decodeSquarePhotoDataUrl(uri)
                if (dataUrl != null) {
                    val quoted = JSONObject.quote(dataUrl)
                    webView.evaluateJavascript("window.onProfilePhotoSelected($quoted);", null)
                } else {
                    Toast.makeText(this, "Could not load selected image.", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this, "Could not load selected image.", Toast.LENGTH_SHORT).show()
            }
        }

    private fun decodeSquarePhotoDataUrl(uri: Uri): String? {
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, boundsOpts)
        }
        if (boundsOpts.outWidth <= 0 || boundsOpts.outHeight <= 0) return null

        var sampleSize = 1
        while (boundsOpts.outWidth / sampleSize > 1024 || boundsOpts.outHeight / sampleSize > 1024) {
            sampleSize *= 2
        }

        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val decoded = contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, decodeOpts)
        } ?: return null

        val side = minOf(decoded.width, decoded.height)
        val x = (decoded.width - side) / 2
        val y = (decoded.height - side) / 2
        val cropped = Bitmap.createBitmap(decoded, x, y, side, side)
        val scaled = Bitmap.createScaledBitmap(cropped, 256, 256, true)

        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 82, out)

        if (cropped !== decoded) cropped.recycle()
        if (scaled !== cropped) scaled.recycle()
        decoded.recycle()

        val encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        return "data:image/jpeg;base64,$encoded"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.parseColor("#0e2620")
        window.navigationBarColor = Color.parseColor("#101a16")
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0b1310"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        rootView = root

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0b1310"))
        }

        root.addView(webView)
        setContentView(root)
        applySystemBarTheme(true)

        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val bottom = maxOf(bars.bottom, ime.bottom)
            view.setPadding(bars.left, bars.top, bars.right, bottom)
            insets
        }

        configureWebView()
        setupBackNavigation()
        registerNetworkMonitor()

        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    private fun readCurrentNetwork(): Pair<Boolean, String> {
        return try {
            val cm = connectivityManager ?: (getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager)
            val network = cm.activeNetwork
            val caps = if (network != null) cm.getNetworkCapabilities(network) else null
            val online = caps != null &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
            val type = when {
                !online -> "none"
                caps!!.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "wifi"
                else -> "other"
            }
            Pair(online, type)
        } catch (_: Exception) {
            Pair(false, "none")
        }
    }

    private fun pushNetworkStatus(force: Boolean = false) {
        val (online, type) = readCurrentNetwork()
        val key = "$online:$type"
        if (!force && key == lastNetKey) return
        lastNetKey = key
        val quotedType = JSONObject.quote(type)
        runOnUiThread {
            if (!isFinishing && !isDestroyed) {
                webView.evaluateJavascript(
                    "window.onNetworkChanged && window.onNetworkChanged($online, $quotedType);",
                    null
                )
            }
        }
    }

    private fun registerNetworkMonitor() {
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            connectivityManager = cm
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    pushNetworkStatus()
                }
                override fun onLost(network: Network) {
                    pushNetworkStatus()
                }
                override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
                    pushNetworkStatus()
                }
            }
            networkCallback = callback
            cm.registerDefaultNetworkCallback(callback)
        } catch (_: Exception) {}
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
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                offscreenPreRaster = true
            }
        }
        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.isVerticalScrollBarEnabled = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true)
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
            },
            onRequestPickPhoto = {
                runOnUiThread {
                    pickProfilePhotoLauncher.launch(arrayOf("image/*"))
                }
            },
            onRequestGoogleSignIn = {
                runOnUiThread {
                    launchGoogleAccountPicker()
                }
            },
            onRequestDriveAuth = { email ->
                runOnUiThread {
                    requestGoogleDriveAuth(silent = false, accountEmail = email)
                }
            },
            onRequestDriveAuthSilent = { email ->
                runOnUiThread {
                    requestGoogleDriveAuth(silent = true, accountEmail = email)
                }
            },
            onClearDriveToken = {
                memoryDriveAccessToken = null
                signedInGoogleEmail = null
            },
            onThemeChanged = { dark ->
                applySystemBarTheme(dark)
            }
        )
        webView.addJavascriptInterface(bridge, "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                pushNetworkStatus(force = true)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString().orEmpty()
                if (url.startsWith("tel:")) {
                    try {
                        startActivity(Intent(Intent.ACTION_DIAL, Uri.parse(url)))
                    } catch (_: Exception) {}
                    return true
                }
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

    private fun launchGoogleAccountPicker() {
        val credentialManager = CredentialManager.create(this)
        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(googleWebClientId)
            .setAutoSelectEnabled(false)
            .build()
        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        uiScope.launch {
            try {
                val result = credentialManager.getCredential(this@MainActivity, request)
                handleGoogleCredentialResult(result.credential)
            } catch (_: NoCredentialException) {
                try {
                    val signInOption = GetSignInWithGoogleOption.Builder(googleWebClientId).build()
                    val fallbackRequest = GetCredentialRequest.Builder()
                        .addCredentialOption(signInOption)
                        .build()
                    val fallbackResult = credentialManager.getCredential(this@MainActivity, fallbackRequest)
                    handleGoogleCredentialResult(fallbackResult.credential)
                } catch (_: GetCredentialCancellationException) {
                    notifyGoogleCancelled()
                } catch (e: NoCredentialException) {
                    notifyGoogleError("No Google account found on this phone. Please add one in Settings.")
                } catch (e: GetCredentialException) {
                    notifyGoogleError(e.message ?: "Google Sign-In failed. Check SHA-1 setup in Firebase.")
                } catch (e: Exception) {
                    notifyGoogleError(e.message ?: "Google Sign-In failed.")
                }
            } catch (_: GetCredentialCancellationException) {
                notifyGoogleCancelled()
            } catch (e: GetCredentialException) {
                notifyGoogleError(e.message ?: "Google Sign-In failed. Try again.")
            } catch (e: Exception) {
                notifyGoogleError(e.message ?: "Google Sign-In failed.")
            }
        }
    }

    private fun handleGoogleCredentialResult(credential: androidx.credentials.Credential) {
        if (credential is CustomCredential &&
            credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
        ) {
            try {
                val tokenCred = GoogleIdTokenCredential.createFrom(credential.data)
                signedInGoogleEmail = tokenCred.id.trim().takeIf { it.contains("@") }
                val quotedToken = JSONObject.quote(tokenCred.idToken)
                val quotedEmail = JSONObject.quote(tokenCred.id)
                val quotedName = JSONObject.quote(tokenCred.displayName.orEmpty())
                val quotedPhoto = JSONObject.quote(tokenCred.profilePictureUri?.toString().orEmpty())
                if (!isFinishing && !isDestroyed) {
                    webView.evaluateJavascript(
                        "window.onGoogleIdToken && window.onGoogleIdToken($quotedToken, $quotedEmail, $quotedName, $quotedPhoto);",
                        null
                    )
                }
            } catch (_: GoogleIdTokenParsingException) {
                notifyGoogleError("Could not read Google sign-in token.")
            }
        } else {
            notifyGoogleError("Unexpected credential type returned by Google.")
        }
    }

    private fun notifyGoogleCancelled() {
        if (!isFinishing && !isDestroyed) {
            webView.evaluateJavascript("window.onGoogleSignInCancelled && window.onGoogleSignInCancelled();", null)
        }
    }

    private fun notifyGoogleError(message: String) {
        val quoted = JSONObject.quote(message)
        if (!isFinishing && !isDestroyed) {
            webView.evaluateJavascript("window.onGoogleSignInError && window.onGoogleSignInError($quoted);", null)
        }
    }

    @Suppress("DEPRECATION")
    private fun getAppSha1(): String {
        return try {
            val sigBytes = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val info = packageManager.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES)
                val signers = info.signingInfo
                if (signers?.hasMultipleSigners() == true) {
                    signers.apkContentsSigners?.firstOrNull()?.toByteArray()
                } else {
                    signers?.signingCertificateHistory?.firstOrNull()?.toByteArray()
                }
            } else {
                val info = packageManager.getPackageInfo(packageName, PackageManager.GET_SIGNATURES)
                info.signatures?.firstOrNull()?.toByteArray()
            } ?: return "unavailable"
            val md = MessageDigest.getInstance("SHA-1")
            md.digest(sigBytes).joinToString(":") { "%02X".format(it) }
        } catch (_: Exception) {
            "unavailable"
        }
    }

    private fun formatDriveAuthError(e: Exception): String {
        val raw = e.message.orEmpty()
        val code = if (e is ApiException) e.statusCode else -1
        val lower = raw.lowercase()
        val needsSha = code == 10 ||
            lower.contains("developer_error") ||
            lower.contains("permission_denied") ||
            lower.contains("permission denied") ||
            lower.contains("access_denied") ||
            lower.contains("16:")
        return if (needsSha) {
            val sha1 = getAppSha1()
            "Google Drive Permission Denied (code $code). Add this APK SHA-1 in Google Cloud Console (Android OAuth client for $packageName) & add your Gmail as a Test User: $sha1"
        } else {
            raw.ifBlank { "Google Drive authorization failed. Check SHA-1 & OAuth consent." }
        }
    }

    private fun requestGoogleDriveAuth(
        silent: Boolean = false,
        accountEmail: String? = null,
        allowFallbackNoAccount: Boolean = true
    ) {
        try {
            val targetEmail = if (allowFallbackNoAccount) {
                accountEmail?.trim()?.takeIf { it.contains("@") }
                    ?: signedInGoogleEmail?.trim()?.takeIf { it.contains("@") }
            } else {
                null
            }
            val reqBuilder = AuthorizationRequest.builder()
                .setRequestedScopes(listOf(Scope(driveScope)))
            if (targetEmail != null) {
                reqBuilder.setAccount(Account(targetEmail, "com.google"))
            }
            val request = reqBuilder.build()
            Identity.getAuthorizationClient(this)
                .authorize(request)
                .addOnSuccessListener { result ->
                    if (result.hasResolution()) {
                        if (silent) return@addOnSuccessListener
                        val pendingIntent = result.pendingIntent
                        if (pendingIntent != null) {
                            try {
                                val senderReq = IntentSenderRequest.Builder(pendingIntent.intentSender).build()
                                driveAuthLauncher.launch(senderReq)
                            } catch (e: Exception) {
                                notifyDriveError(formatDriveAuthError(e))
                            }
                        } else {
                            notifyDriveError("Google Drive authorization intent missing.")
                        }
                    } else {
                        val token = result.accessToken
                        if (!token.isNullOrBlank()) {
                            memoryDriveAccessToken = token
                            pushDriveToken(token)
                        } else if (!silent) {
                            notifyDriveError("No Google Drive access token received.")
                        }
                    }
                }
                .addOnFailureListener { e ->
                    // If binding to a specific email failed interactively, retry once without setAccount
                    // so Google Play Services can let the user pick the authorized account directly.
                    if (!silent && targetEmail != null && allowFallbackNoAccount) {
                        requestGoogleDriveAuth(
                            silent = false,
                            accountEmail = null,
                            allowFallbackNoAccount = false
                        )
                    } else if (!silent) {
                        notifyDriveError(formatDriveAuthError(e))
                    }
                }
        } catch (e: Exception) {
            if (!silent && allowFallbackNoAccount) {
                requestGoogleDriveAuth(
                    silent = false,
                    accountEmail = null,
                    allowFallbackNoAccount = false
                )
            } else if (!silent) {
                notifyDriveError(formatDriveAuthError(e))
            }
        }
    }

    private fun pushDriveToken(token: String) {
        val quoted = JSONObject.quote(token)
        if (!isFinishing && !isDestroyed) {
            webView.evaluateJavascript("window.onDriveAccessToken && window.onDriveAccessToken($quoted);", null)
        }
    }

    private fun notifyDriveCancelled() {
        if (!isFinishing && !isDestroyed) {
            webView.evaluateJavascript("window.onDriveAuthCancelled && window.onDriveAuthCancelled();", null)
        }
    }

    private fun notifyDriveError(message: String) {
        val quoted = JSONObject.quote(message)
        if (!isFinishing && !isDestroyed) {
            webView.evaluateJavascript("window.onDriveAuthError && window.onDriveAuthError($quoted);", null)
        }
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized && !isFinishing && !isDestroyed) {
            pushNetworkStatus(force = false)
            webView.evaluateJavascript("window.onAppResume && window.onAppResume();", null)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    private fun applySystemBarTheme(dark: Boolean) {
        if (isFinishing || isDestroyed) return
        val statusColor = if (dark) "#0e2620" else "#173f35"
        val navColor = if (dark) "#101a16" else "#ffffff"
        val bgColor = if (dark) "#0b1310" else "#f3f8f6"
        window.statusBarColor = Color.parseColor(statusColor)
        window.navigationBarColor = Color.parseColor(navColor)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = !dark
        }
        rootView?.setBackgroundColor(Color.parseColor(bgColor))
        if (::webView.isInitialized) {
            webView.setBackgroundColor(Color.parseColor(bgColor))
        }
    }

    override fun onDestroy() {
        uiScope.cancel()
        try {
            networkCallback?.let { connectivityManager?.unregisterNetworkCallback(it) }
        } catch (_: Exception) {}
        networkCallback = null
        connectivityManager = null
        memoryDriveAccessToken = null
        webView.removeJavascriptInterface("AndroidBridge")
        webView.destroy()
        super.onDestroy()
    }
}
