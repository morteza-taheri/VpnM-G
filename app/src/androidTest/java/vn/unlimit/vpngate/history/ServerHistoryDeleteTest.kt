package vn.unlimit.vpngate.history

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ServerHistoryDeleteTest {
    private lateinit var database: ServerHistoryDatabase

    @Before
    fun createDatabase() {
        database = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext<Context>(),
            ServerHistoryDatabase::class.java,
        ).allowMainThreadQueries().build()
    }

    @After
    fun closeDatabase() {
        database.close()
    }

    private fun seed(host: String) {
        val dao = database.serverHistoryDao()
        dao.upsertSummary(ServerHistorySummary(hostName = host, successCount = 1))
        dao.upsertProtocol(ServerProtocolSummary(hostName = host, protocol = "OPENVPN_TCP"))
        dao.insertEvent(
            ServerHistoryEvent(
                hostName = host,
                eventType = "CONNECTED",
                outcome = "SUCCESS",
                networkType = "WIFI",
                protocol = "OPENVPN_TCP",
                createdAt = 100L,
            ),
        )
        dao.upsertPerformance(
            ServerPerformanceSummary(
                hostName = host,
                protocol = "OPENVPN_TCP",
                networkType = "WIFI",
                trafficSessionCount = 1,
            ),
        )
        dao.upsertWifiSsidSummary(
            ServerHistoryWifiSsidSummary(
                hostName = host,
                wifiSsid = "Test Wi-Fi",
                lastQualifiedSuccessAt = 100L,
                lastObservedAt = 100L,
            ),
        )
    }

    @Test
    fun deletingOneServerRemovesEveryHistoryProjectionOnlyForThatHost() {
        val dao = database.serverHistoryDao()
        seed("delete.example")
        seed("keep.example")

        dao.deleteServerHistory(" delete.example ")

        assertEquals(null, dao.summary("delete.example"))
        assertEquals(emptyList<ServerProtocolSummary>(), dao.protocols("delete.example"))
        assertEquals(emptyList<ServerHistoryEvent>(), dao.eventsFor("delete.example", 20))
        assertEquals(null, dao.performanceSummary("delete.example", "OPENVPN_TCP", "WIFI"))
        assertEquals(null, dao.wifiSsidSummary("delete.example", "Test Wi-Fi"))

        assertEquals(1, dao.summary("keep.example")?.successCount)
        assertEquals(1, dao.protocols("keep.example").size)
        assertEquals(1, dao.eventsFor("keep.example", 20).size)
        assertEquals(1, dao.performanceSummary("keep.example", "OPENVPN_TCP", "WIFI")?.trafficSessionCount)
        assertEquals("Test Wi-Fi", dao.wifiSsidSummary("keep.example", "Test Wi-Fi")?.wifiSsid)
    }

    @Test
    fun purgeExceptConnectedHostKeepsItsHistoryAndRemovesAllOtherHosts() {
        val dao = database.serverHistoryDao()
        seed("connected.example")
        seed("removed.example")

        dao.deleteHistoryExceptHost("connected.example")

        assertEquals(1, dao.summary("connected.example")?.successCount)
        assertEquals(1, dao.protocols("connected.example").size)
        assertEquals(1, dao.eventsFor("connected.example", 20).size)
        assertEquals(1, dao.performanceSummary("connected.example", "OPENVPN_TCP", "WIFI")?.trafficSessionCount)
        assertEquals("Test Wi-Fi", dao.wifiSsidSummary("connected.example", "Test Wi-Fi")?.wifiSsid)

        assertEquals(null, dao.summary("removed.example"))
        assertEquals(emptyList<ServerProtocolSummary>(), dao.protocols("removed.example"))
        assertEquals(emptyList<ServerHistoryEvent>(), dao.eventsFor("removed.example", 20))
        assertEquals(null, dao.performanceSummary("removed.example", "OPENVPN_TCP", "WIFI"))
        assertEquals(null, dao.wifiSsidSummary("removed.example", "Test Wi-Fi"))
    }
}
