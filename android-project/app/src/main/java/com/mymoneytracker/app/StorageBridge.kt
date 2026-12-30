package com.mymoneytracker.app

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
    private val onRequestImport: () -> Unit,
    private val onRequestPickPhoto: () -> Unit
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
    fun pickProfilePhoto() {
        onRequestPickPhoto()
    }

    @JavascriptInterface
    fun showToast(message: String) {
        mainHandler.post {
            Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
        }
    }
}
