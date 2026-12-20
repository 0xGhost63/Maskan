package com.example.maskan.data

import android.content.Context
import com.example.maskan.data.model.DemoAccount
import com.example.maskan.data.model.MaskanState
import com.example.maskan.data.seed.INITIAL_MASKAN_STATE
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File

class MaskanRepository(context: Context) {
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private val stateFile = File(context.filesDir, "maskan_v2_state.json")
    private val accountsFile = File(context.filesDir, "maskan_demo_accounts.json")
    private val sessionFile = File(context.filesDir, "maskan_demo_session.json")
    private val prefs = context.getSharedPreferences("maskan_prefs", Context.MODE_PRIVATE)

    fun loadState(): MaskanState = runCatching {
        if (!stateFile.exists()) return INITIAL_MASKAN_STATE
        json.decodeFromString<MaskanState>(stateFile.readText())
    }.getOrElse { INITIAL_MASKAN_STATE }

    fun saveState(state: MaskanState) {
        runCatching { stateFile.writeText(json.encodeToString(state)) }
    }

    fun resetState(): MaskanState {
        runCatching { if (stateFile.exists()) stateFile.delete() }
        return INITIAL_MASKAN_STATE
    }

    fun loadCustomAccounts(): List<DemoAccount> = runCatching {
        if (!accountsFile.exists()) return emptyList()
        json.decodeFromString<List<DemoAccount>>(accountsFile.readText())
    }.getOrElse { emptyList() }

    fun saveCustomAccounts(accounts: List<DemoAccount>) {
        runCatching { accountsFile.writeText(json.encodeToString(accounts)) }
    }

    fun loadSession(): DemoAccount? = runCatching {
        if (!sessionFile.exists()) return null
        json.decodeFromString<DemoAccount>(sessionFile.readText())
    }.getOrNull()

    fun saveSession(account: DemoAccount?) {
        runCatching {
            if (account == null) {
                if (sessionFile.exists()) sessionFile.delete()
            } else {
                sessionFile.writeText(json.encodeToString(account.copy(password = "")))
            }
        }
    }

    fun loadDarkTheme(defaultDark: Boolean = false): Boolean =
        prefs.getBoolean("dark_theme", defaultDark)

    fun saveDarkTheme(dark: Boolean) {
        prefs.edit().putBoolean("dark_theme", dark).apply()
    }
}
