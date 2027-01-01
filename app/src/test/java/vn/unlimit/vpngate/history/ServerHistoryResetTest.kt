package vn.unlimit.vpngate.history

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.unlimit.vpngate.automode.WedgeTracker

class ServerHistoryResetTest {

    @Test
    fun resetPersistedStateClearsAllHistoryTablesAndLastSuccessPreference() {
        var clearedSummaries = false
        var clearedProtocols = false
        var clearedEvents = false
        var clearedPerformance = false
        var clearedWifiSsids = false
        var clearedLastSuccessPref = false

        val fakeDao = object : ServerHistoryDao {
            override fun historyViews(): List<ServerHistoryView> = emptyList()
            override fun wifiSsidHistoryViews(ssid: String): List<ServerWifiSsidHistoryView> = emptyList()
            override fun wifiSsidSummary(hostName: String, ssid: String): ServerHistoryWifiSsidSummary? = null
            override fun upsertWifiSsidSummary(row: ServerHistoryWifiSsidSummary) = Unit
            override fun pruneWifiSsidSummaries(hostName: String) = Unit
            override fun throughputSamplesSince(networkType: String, since: Long, limit: Int): List<ServerThroughputSampleView> = emptyList()
            override fun performanceViews(networkType: String): List<ServerPerformanceView> = emptyList()
            override fun recentQualifiedSessionsForNetwork(networkType: String, limit: Int): List<NetworkProtocolSuccessView> = emptyList()
            override fun recentQualifiedSessionsForWifiSsid(ssid: String, limit: Int): List<NetworkProtocolSuccessView> = emptyList()
            override fun summary(hostName: String): ServerHistorySummary? = null
            override fun protocols(hostName: String): List<ServerProtocolSummary> = emptyList()
            override fun protocolSummary(hostName: String, protocol: String): ServerProtocolSummary? = null
            override fun performanceSummary(hostName: String, protocol: String, networkType: String): ServerPerformanceSummary? = null
            override fun eventsFor(hostName: String, limit: Int): List<ServerHistoryEvent> = emptyList()
            override fun wifiNamesFor(hostName: String, limit: Int): List<String> = emptyList()
            override fun clearEventWifiSsidValues(): Int = 0
            override fun clearWifiSsidSummaries(): Int {
                clearedWifiSsids = true
                return 1
            }
            override fun pruneDiagnosticEvents(hostName: String) = Unit
            override fun eventCount(): Long = 0L
            override fun summaryCount(): Int = 0
            override fun countToken(token: String, eventType: String): Int = 0
            override fun countQualifiedTrafficSession(token: String): Int = 0
            override fun pruneThroughputSamples(hostName: String, protocol: String, networkType: String) = Unit
            override fun pruneQualifiedThroughputSamples(hostName: String, protocol: String, networkType: String, wifiSsid: String?) = Unit
            override fun pruneOldThroughputSamples(before: Long) = Unit
            override fun upsertSummary(row: ServerHistorySummary) = Unit
            override fun upsertProtocol(row: ServerProtocolSummary) = Unit
            override fun upsertPerformance(row: ServerPerformanceSummary) = Unit
            override fun insertEvent(row: ServerHistoryEvent) = Unit
            override fun insertMissingSummaries(rows: List<ServerHistorySummary>) = Unit
            override fun updateSeenSummaries(hostNames: List<String>, marker: Long): Int = 0
            override fun incrementMissedRefresh(marker: Long) = Unit
            override fun allSummaries(): List<ServerHistorySummary> = emptyList()
            override fun allProtocolSummaries(): List<ServerProtocolSummary> = emptyList()
            override fun allEvents(): List<ServerHistoryEvent> = emptyList()
            override fun allPerformanceSummaries(): List<ServerPerformanceSummary> = emptyList()
            override fun allWifiSsidSummaries(): List<ServerHistoryWifiSsidSummary> = emptyList()
            override fun clearSummaries() { clearedSummaries = true }
            override fun clearProtocolSummaries() { clearedProtocols = true }
            override fun clearEvents() { clearedEvents = true }
            override fun clearPerformanceSummaries() { clearedPerformance = true }
            override fun insertSummaries(rows: List<ServerHistorySummary>) = Unit
            override fun insertProtocolSummaries(rows: List<ServerProtocolSummary>) = Unit
            override fun insertEvents(rows: List<ServerHistoryEvent>) = Unit
            override fun insertPerformanceSummaries(rows: List<ServerPerformanceSummary>) = Unit
            override fun insertWifiSsidSummaries(rows: List<ServerHistoryWifiSsidSummary>) = Unit
        }

        ServerHistoryReset.resetPersistedState(
            historyDao = fakeDao,
            clearLastSuccessPreference = { clearedLastSuccessPref = true },
        )

        assertTrue(clearedSummaries)
        assertTrue(clearedProtocols)
        assertTrue(clearedEvents)
        assertTrue(clearedPerformance)
        assertTrue(clearedWifiSsids)
        assertTrue(clearedLastSuccessPref)
    }

    @Test
    fun qualityRejectWindowAndWedgeTrackerClearResetsTrackedEntries() {
        val window = QualityRejectWindow(windowMs = 60_000L, clock = { 1000L })
        assertTrue(window.shouldRecord("vpn-1"))
        assertFalse(window.shouldRecord("vpn-1"))

        window.clear()
        assertEquals(0, window.trackedKeyCount())
        assertTrue(window.shouldRecord("vpn-1"))

        val tracker = WedgeTracker()
        tracker.record("vpn-1")
        tracker.record("vpn-1")
        assertTrue(tracker.isExcluded("vpn-1"))

        tracker.clearAll()
        assertEquals(0, tracker.countFor("vpn-1"))
        assertFalse(tracker.isExcluded("vpn-1"))
    }
}
