package com.mymoneytracker.app

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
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
    private val onRequestImport: () -> Unit,
    private val onRequestPickPhoto: () -> Unit,
    private val onRequestGoogleSignIn: () -> Unit,
    private val onRequestDriveAuth: (String?) -> Unit,
    private val onRequestDriveAuthSilent: (String?) -> Unit,
    private val onClearDriveToken: () -> Unit,
    private val onThemeChanged: (Boolean) -> Unit
) {
    private val fileLock = Any()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val dataFile: File
        get() = File(context.filesDir, "money_tracker_data.json")

    @JavascriptInterface
    fun isAndroidApp(): Boolean = true

    @JavascriptInterface
    fun getNetworkStatus(): String {
        return try {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val network = cm.activeNetwork
            val caps = if (network != null) cm.getNetworkCapabilities(network) else null
            val hasInternet = caps != null &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
            val type = when {
                !hasInternet -> "none"
                caps!!.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "wifi"
                else -> "other"
            }
            JSONObject().put("online", hasInternet).put("type", type).toString()
        } catch (e: Exception) {
            JSONObject().put("online", false).put("type", "none").toString()
        }
    }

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
    fun pickProfilePhoto() {
        onRequestPickPhoto()
    }

    @JavascriptInterface
    fun startGoogleSignIn() {
        onRequestGoogleSignIn()
    }

    @JavascriptInterface
    fun requestDriveAuth() {
        onRequestDriveAuth(null)
    }

    @JavascriptInterface
    fun requestDriveAuthForEmail(email: String?) {
        onRequestDriveAuth(email)
    }

    @JavascriptInterface
    fun requestDriveAuthSilent() {
        onRequestDriveAuthSilent(null)
    }

    @JavascriptInterface
    fun requestDriveAuthSilentForEmail(email: String?) {
        onRequestDriveAuthSilent(email)
    }

    @JavascriptInterface
    fun clearDriveToken() {
        onClearDriveToken()
    }

    @JavascriptInterface
    fun setTheme(dark: Boolean) {
        mainHandler.post {
            onThemeChanged(dark)
        }
    }

    @JavascriptInterface
    fun showToast(message: String) {
        mainHandler.post {
            Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
        }
    }
}
