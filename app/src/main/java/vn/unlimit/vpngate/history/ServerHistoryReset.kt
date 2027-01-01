package vn.unlimit.vpngate.history

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import vn.unlimit.vpngate.App
import vn.unlimit.vpngate.automode.AutoModeEngine
import vn.unlimit.vpngate.state.GlobalVpnTracker
import vn.unlimit.vpngate.utils.DataUtil

/**
 * Resets all server connection-attempt history (successes, failures, timeouts,
 * per-protocol counters, throughput/performance stats, Wi-Fi SSID records, and
 * in-memory Auto Mode cooldown/quarantine trackers) back to default.
 *
 * Preserves the server catalogue, favourites, pinned server, excluded apps,
 * emergency sources, and all user preferences.
 */
object ServerHistoryReset {

    suspend fun resetAll(context: Context): Boolean = withContext(Dispatchers.IO) {
        val app = (context.applicationContext as? App) ?: App.instance
        val dao = app?.serverHistoryDao ?: return@withContext false
        val dataUtil = app.dataUtil ?: DataUtil(app)
        val isTunnelActive = GlobalVpnTracker.vpnState.value.status.isActiveOrBusy

        val ok = runCatching {
            WifiSsidAccess.withPersistenceLock {
                resetPersistedState(
                    historyDao = dao,
                    clearLastSuccessPreference = { dataUtil.clearAutoLastSuccess() },
                )
            }
        }.isSuccess

        if (ok) {
            AutoModeEngine.resetConnectionHistory(isTunnelActive = isTunnelActive)
        }
        ok
    }

    internal fun resetPersistedState(
        historyDao: ServerHistoryDao,
        clearLastSuccessPreference: () -> Unit,
    ) {
        historyDao.clearAllHistory()
        clearLastSuccessPreference()
    }
}
