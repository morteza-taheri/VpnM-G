package vn.unlimit.vpngate.automode

import de.blinkt.openvpn.core.ConnectionStatus
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import vn.unlimit.softether.SoftEtherVpnService
import vn.unlimit.vpngate.history.NetworkType
import vn.unlimit.vpngate.state.GlobalVpnTracker
import vn.unlimit.vpngate.state.VpnConnectionStatus
import java.io.File

/**
 * JVM tests covering the "Auto-Reconnect in Auto Mode" control loop:
 * - Live toggle ON/OFF cancellation and resumption
 * - Immediate wake-up of persistent network retry when connectivity returns
 * - Wi-Fi <-> Mobile Data handover survival vs dead-tunnel reconnect
 * - Physical uplink loss grace vs stranded-tunnel teardown
 * - Single-tunnel & protocol-attributed teardown contracts
 */
class AutoModeControlLoopTest {

    private class ScriptedAdapter(
        private val syncGlobalTracker: Boolean = false,
    ) : AutoModeController.ConnectionAdapter {
        val logs = mutableListOf<String>()
        val connects = mutableListOf<Pair<String?, AutoModeProtocol>>()
        var disconnectCalls = 0
        var requestDisconnectCalls = 0
        var lastProtocolName: String? = null

        override suspend fun connect(candidate: AutoModeCandidate, protocol: AutoModeProtocol) {
            logs += "connect:${candidate.hostname}:${protocol.id}"
            connects += candidate.hostname to protocol
            if (syncGlobalTracker) {
                val protoName = when (protocol) {
                    AutoModeProtocol.SOFTETHER_TCP, AutoModeProtocol.SOFTETHER_UDP -> "SoftEther"
                    AutoModeProtocol.OPENVPN_TCP, AutoModeProtocol.OPENVPN_UDP -> "OpenVPN"
                    AutoModeProtocol.MS_SSTP -> "SSTP"
                    else -> protocol.id
                }
                lastProtocolName = protoName
                GlobalVpnTracker.updateState(VpnConnectionStatus.CONNECTED, protocol = protoName)
            }
        }

        override suspend fun disconnect() {
            disconnectCalls++
            logs += "disconnect"
            if (syncGlobalTracker) {
                lastProtocolName?.let {
                    GlobalVpnTracker.updateState(VpnConnectionStatus.DISCONNECTED, protocol = it)
                }
                lastProtocolName = null
            }
        }

        override fun requestDisconnect() {
            requestDisconnectCalls++
            logs += "requestDisconnect"
            if (syncGlobalTracker) {
                lastProtocolName?.let {
                    GlobalVpnTracker.updateState(VpnConnectionStatus.DISCONNECTED, protocol = it)
                }
                lastProtocolName = null
            }
        }

        override suspend fun awaitTunnel(protocol: AutoModeProtocol, timeoutMs: Long): Boolean = true

        override fun log(message: String) {
            logs += message
        }
    }

    private lateinit var scope: CoroutineScope
    private lateinit var adapter: ScriptedAdapter

    @Before
    fun setUp() {
        scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
        adapter = ScriptedAdapter()
    }

    @After
    fun tearDown() {
        scope.cancel()
        TunnelStateWatcher.onTunnelLost = null
        listOf("SoftEther", "OpenVPN", "SSTP").forEach {
            GlobalVpnTracker.updateState(VpnConnectionStatus.DISCONNECTED, protocol = it)
        }
    }

    private fun server(host: String, ip: String = "10.0.0.1") = AutoModeCandidate(
        hostname = host,
        ip = ip,
        speed = 10_000_000,
        ping = 40,
        sessions = 50,
        score = 1000,
        sources = 1,
        seTcpPort = 443,
        seUdpPort = 0,
        seUdpSupported = true,
        openVpnTcpPort = 1194,
        openVpnUdpPort = 1194,
        openVpnConfigAvailable = true,
        l2tpSupported = false,
        sstpSupported = false,
    )

    private suspend fun AutoModeController.awaitState(
        timeoutMs: Long = 5_000,
        predicate: (AutoModeState) -> Boolean,
    ): AutoModeState {
        val deadline = System.currentTimeMillis() + timeoutMs
        while (System.currentTimeMillis() < deadline) {
            val s = state.value
            if (predicate(s)) return s
            delay(15)
        }
        error("timed out waiting for expected state; last=${state.value}, logs=${adapter.logs.takeLast(10)}")
    }

    private fun sourceOf(relativePath: String): String {
        for (path in listOf(relativePath, "../$relativePath", "app/$relativePath")) {
            val file = File(path)
            if (file.isFile) return file.readText(Charsets.UTF_8)
        }
        error("source file not found: $relativePath (cwd=${File(".").absolutePath})")
    }

    @Test
    fun toggleOffCancelsPendingRecoveryBackoff() = runBlocking {
        var autoReconnect = true
        val c = AutoModeController(
            scope = scope,
            adapter = adapter,
            protocolPriorityProvider = { listOf(AutoModeProtocol.SOFTETHER_UDP) },
            serverProvider = { listOf(server("alpha")) },
            autoReconnectEnabled = { autoReconnect },
            reconnectInitialDelayMs = 600L,
            livenessProbeFactory = null,
        )

        c.start()
        c.awaitState { it is AutoModeState.Connected }
        val connectsBefore = adapter.connects.size

        c.onUnexpectedDisconnectForTests()
        delay(100)
        autoReconnect = false
        c.onAutoReconnectSettingChanged(false)
        delay(800)

        assertEquals(connectsBefore, adapter.connects.size)
        assertTrue(c.state.value is AutoModeState.Disconnected)
        assertTrue(adapter.logs.any { it.contains("cancelled pending recovery/retry loops") })
    }

    @Test
    fun toggleOffStopsWaitingNetworkRetryEvenWhenInternetReturns() = runBlocking {
        var autoReconnect = true
        var online = false
        val c = AutoModeController(
            scope = scope,
            adapter = adapter,
            protocolPriorityProvider = { listOf(AutoModeProtocol.SOFTETHER_UDP) },
            serverProvider = { listOf(server("alpha")) },
            autoReconnectEnabled = { autoReconnect },
            isNetworkAvailable = { online },
            livenessProbeFactory = null,
        )

        c.start()
        c.awaitState { it is AutoModeState.Error && it.message == AutoModeController.ERROR_NO_NETWORK }

        autoReconnect = false
        c.onAutoReconnectSettingChanged(false)
        online = true
        c.onPhysicalNetworkChanged(available = true, networkType = NetworkType.WIFI)
        delay(400)

        assertTrue(adapter.connects.isEmpty())
    }

    @Test
    fun toggleOnWhileNoNetworkResumesRetryAndWakesImmediately() = runBlocking {
        var autoReconnect = false
        var online = false
        val c = AutoModeController(
            scope = scope,
            adapter = adapter,
            protocolPriorityProvider = { listOf(AutoModeProtocol.SOFTETHER_UDP) },
            serverProvider = { listOf(server("alpha")) },
            autoReconnectEnabled = { autoReconnect },
            isNetworkAvailable = { online },
            livenessProbeFactory = null,
        )

        c.start()
        c.awaitState { it is AutoModeState.Error && it.message == AutoModeController.ERROR_NO_NETWORK }
        assertTrue(adapter.connects.isEmpty())

        autoReconnect = true
        c.onAutoReconnectSettingChanged(true)
        delay(50)

        val t0 = System.currentTimeMillis()
        online = true
        c.onPhysicalNetworkChanged(available = true, networkType = NetworkType.CELLULAR)
        c.awaitState(timeoutMs = 1_500) { it is AutoModeState.Connected }
        val elapsedMs = System.currentTimeMillis() - t0

        assertTrue("expected immediate wake well under 2000ms poll, took ${elapsedMs}ms", elapsedMs < 1_500L)
        assertEquals(1, adapter.connects.size)
    }

    @Test
    fun transientPhysicalLossDoesNotTearDownHealthyTunnel() = runBlocking {
        adapter = ScriptedAdapter(syncGlobalTracker = true)
        var online = true
        val c = AutoModeController(
            scope = scope,
            adapter = adapter,
            protocolPriorityProvider = { listOf(AutoModeProtocol.SOFTETHER_UDP) },
            serverProvider = { listOf(server("alpha")) },
            autoReconnectEnabled = { true },
            isNetworkAvailable = { online },
            networkTypeProvider = { NetworkType.WIFI },
            physicalLossGraceMs = 300L,
            livenessProbeFactory = { probeScope ->
                TunnelLivenessProbe(probeScope, intervalMs = 60_000L, probeAction = { true })
            },
        )

        c.start()
        c.awaitState { it is AutoModeState.Connected }

        online = false
        c.onPhysicalNetworkChanged(available = false, networkType = NetworkType.UNKNOWN)
        delay(100)
        online = true
        c.onPhysicalNetworkChanged(available = true, networkType = NetworkType.WIFI)
        delay(400)

        assertTrue(c.state.value is AutoModeState.Connected)
        assertEquals(0, adapter.requestDisconnectCalls)
        assertEquals(1, adapter.connects.size)
    }

    @Test
    fun persistentPhysicalLossTearsDownTunnelAndReconnectsWhenOnline() = runBlocking {
        adapter = ScriptedAdapter(syncGlobalTracker = true)
        var online = true
        val c = AutoModeController(
            scope = scope,
            adapter = adapter,
            protocolPriorityProvider = { listOf(AutoModeProtocol.SOFTETHER_UDP) },
            serverProvider = { listOf(server("alpha")) },
            autoReconnectEnabled = { true },
            isNetworkAvailable = { online },
            networkTypeProvider = { NetworkType.WIFI },
            physicalLossGraceMs = 150L,
            livenessProbeFactory = { probeScope ->
                TunnelLivenessProbe(probeScope, intervalMs = 60_000L, probeAction = { true })
            },
        )

        c.start()
        c.awaitState { it is AutoModeState.Connected }

        online = false
        c.onPhysicalNetworkChanged(available = false, networkType = NetworkType.UNKNOWN)
        c.awaitState(timeoutMs = 5_000) {
            it is AutoModeState.Error && it.message == AutoModeController.ERROR_NO_NETWORK
        }
        assertEquals(1, adapter.requestDisconnectCalls)

        online = true
        c.onPhysicalNetworkChanged(available = true, networkType = NetworkType.CELLULAR)
        c.awaitState(timeoutMs = 5_000) { it is AutoModeState.Connected }
        assertEquals(2, adapter.connects.size)
    }

    @Test
    fun wifiToCellularHandoverKeepsTunnelWhenProbeSucceeds() = runBlocking {
        adapter = ScriptedAdapter(syncGlobalTracker = true)
        var currentNet = NetworkType.WIFI
        val c = AutoModeController(
            scope = scope,
            adapter = adapter,
            protocolPriorityProvider = {
                if (currentNet == NetworkType.WIFI) listOf(AutoModeProtocol.SOFTETHER_UDP)
                else listOf(AutoModeProtocol.OPENVPN_TCP)
            },
            serverProvider = { listOf(server("alpha")) },
            autoReconnectEnabled = { true },
            isNetworkAvailable = { true },
            networkTypeProvider = { currentNet },
            handoverProbeAttempts = 1,
            handoverProbeRetryDelayMs = 50L,
            livenessProbeFactory = { probeScope ->
                TunnelLivenessProbe(probeScope, intervalMs = 60_000L, probeAction = { true })
            },
        )

        c.start()
        c.awaitState { it is AutoModeState.Connected }

        currentNet = NetworkType.CELLULAR
        c.onPhysicalNetworkChanged(available = true, networkType = NetworkType.CELLULAR)
        delay(350)

        assertTrue(c.state.value is AutoModeState.Connected)
        assertEquals(1, adapter.connects.size)
        assertTrue(adapter.logs.any { it.contains("survived network switch") })
    }

    @Test
    fun wifiToCellularHandoverReconnectsOnNewProfileWhenTunnelIsDead() = runBlocking {
        adapter = ScriptedAdapter(syncGlobalTracker = true)
        var currentNet = NetworkType.WIFI
        var probeAlive = true
        val c = AutoModeController(
            scope = scope,
            adapter = adapter,
            protocolPriorityProvider = {
                if (currentNet == NetworkType.WIFI) listOf(AutoModeProtocol.SOFTETHER_UDP)
                else listOf(AutoModeProtocol.OPENVPN_TCP)
            },
            serverProvider = { listOf(server("alpha")) },
            autoReconnectEnabled = { true },
            isNetworkAvailable = { true },
            networkTypeProvider = { currentNet },
            reconnectInitialDelayMs = 0L,
            handoverProbeAttempts = 2,
            handoverProbeRetryDelayMs = 20L,
            livenessProbeFactory = { probeScope ->
                TunnelLivenessProbe(probeScope, intervalMs = 60_000L, probeAction = { probeAlive })
            },
        )

        c.start()
        c.awaitState { it is AutoModeState.Connected }
        assertEquals(AutoModeProtocol.SOFTETHER_UDP, adapter.connects.first().second)

        probeAlive = false
        currentNet = NetworkType.CELLULAR
        c.onPhysicalNetworkChanged(available = true, networkType = NetworkType.CELLULAR)

        val deadline = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < deadline && adapter.connects.size < 2) {
            delay(25)
        }
        assertEquals("expected reconnect on new cellular profile", 2, adapter.connects.size)
        assertEquals(AutoModeProtocol.OPENVPN_TCP, adapter.connects.last().second)
        assertTrue("unresponsive tunnel must be torn down before reconnect", adapter.disconnectCalls >= 1)
    }

    @Test
    fun notifySystemVpnLostPreventsDuplicatePerStackLoss() {
        var losses = 0
        TunnelStateWatcher.onTunnelLost = { losses++ }
        TunnelStateWatcher.beginAttempt(AutoModeProtocol.OPENVPN_TCP) {}
        TunnelStateWatcher.updateState("CONNECTED", "", 0, ConnectionStatus.LEVEL_CONNECTED, null)

        TunnelStateWatcher.notifySystemVpnLost()
        TunnelStateWatcher.updateState("DISCONNECTED", "", 0, ConnectionStatus.LEVEL_NOTCONNECTED, null)
        TunnelStateWatcher.onSoftEtherStateChanged(SoftEtherVpnService.STATE_DISCONNECTED, "")

        assertEquals(1, losses)
    }

    @Test
    fun singleTunnelAndToggleWiringContractsHoldInSource() {
        val tracker = sourceOf("src/main/java/vn/unlimit/vpngate/state/GlobalVpnTracker.kt")
        assertTrue(tracker.contains("""updateState(VpnConnectionStatus.DISCONNECTED, protocol = "SSTP")"""))
        assertTrue(tracker.contains("displacedProtocols.forEach { displaced -> stopStackService(ctx, displaced) }"))
        assertTrue(tracker.contains("registerPhysicalNetworkWatcher("))
        assertTrue(tracker.contains("TunnelStateWatcher.notifySystemVpnLost()"))
        assertFalse(tracker.contains("val seIntent = Intent(ctx, SoftEtherVpnService::class.java)"))

        val adapterSource = sourceOf("src/main/java/vn/unlimit/vpngate/automode/AndroidConnectionAdapter.kt")
        assertTrue(adapterSource.contains("private fun stopOtherStacks(target: AutoModeProtocol)"))
        assertEquals(
            "all three protocol connectors must stop competing stacks",
            3,
            Regex("""stopOtherStacks\(""").findAll(adapterSource).count() - 1,
        )

        val screen = sourceOf("src/main/java/vn/unlimit/vpngate/ui/screens/automode/AutoModeScreen.kt")
        assertTrue(screen.contains("AutoModeEngine.onAutoReconnectSettingChanged(it)"))
    }
}
