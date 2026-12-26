package vn.unlimit.softether.controller

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.unlimit.softether.model.ConnectionConfig
import vn.unlimit.softether.model.UdpAccelerationPolicy

class SoftEtherSpeedTuningTest {

    @Test
    fun connectionConfigDefaultsFavorThroughput() {
        val cfg = ConnectionConfig(
            serverHost = "vpn.example.opengw.net",
            serverPort = 443,
            username = "vpn",
            password = "vpn",
        )
        assertEquals(16, cfg.maxConnections)
        assertEquals(1400, cfg.mtu)
        assertEquals(UdpAccelerationPolicy.AUTO, cfg.udpAccelerationPolicy)
        assertNull(cfg.fullDuplex)
    }

    @Test
    fun autoUdpPolicyRequestsAccelerationEvenOnTcpOnlyServers() {
        val tcpOnlyCfg = ConnectionConfig(
            serverHost = "vpn.example.opengw.net",
            serverPort = 443,
            username = "vpn",
            password = "vpn",
            useTcp = true,
            useUdp = false,
            udpPort = 0,
            udpOnly = false,
            udpAccelerationPolicy = UdpAccelerationPolicy.AUTO,
        )
        assertTrue(OfficialSoftEtherEngine.shouldEnableUdpAcceleration(tcpOnlyCfg))
    }

    @Test
    fun advertisedOnlyUdpPolicyRespectsServerCapability() {
        val withoutUdp = ConnectionConfig(
            serverHost = "vpn.example.opengw.net",
            serverPort = 443,
            username = "vpn",
            password = "vpn",
            useTcp = true,
            useUdp = false,
            udpPort = 0,
            udpOnly = false,
            udpAccelerationPolicy = UdpAccelerationPolicy.ONLY_ADVERTISED_UDP,
        )
        assertFalse(OfficialSoftEtherEngine.shouldEnableUdpAcceleration(withoutUdp))

        val withUdpPort = withoutUdp.copy(udpPort = 4500)
        assertTrue(OfficialSoftEtherEngine.shouldEnableUdpAcceleration(withUdpPort))

        val withUseUdp = withoutUdp.copy(useUdp = true)
        assertTrue(OfficialSoftEtherEngine.shouldEnableUdpAcceleration(withUseUdp))
    }

    @Test
    fun offUdpPolicyAlwaysDisablesAcceleration() {
        val cfg = ConnectionConfig(
            serverHost = "vpn.example.opengw.net",
            serverPort = 443,
            username = "vpn",
            password = "vpn",
            useUdp = true,
            udpPort = 4500,
            udpOnly = true,
            udpAccelerationPolicy = UdpAccelerationPolicy.OFF,
        )
        assertFalse(OfficialSoftEtherEngine.shouldEnableUdpAcceleration(cfg))
    }

    @Test
    fun telemetryParserLeavesUnreportedFieldsNullAndParsesSelfDescribingTokens() {
        val cfg = ConnectionConfig(
            serverHost = "vpn.example.opengw.net",
            serverPort = 443,
            username = "vpn",
            password = "vpn",
            maxConnections = 16,
            mtu = 1400,
        )
        val opaque = OfficialSoftEtherEngine.parseRuntimeTelemetry(
            connInfo = arrayOf("vpn.example.opengw.net", "443", "vpngate", "AES256", "TLS1.3", "ok", "deadbeef"),
            config = cfg,
            fullDuplexApplied = true,
            engineName = "SoftEther 5.2",
        )
        assertNull(opaque.udpAccelActive)
        assertNull(opaque.activeConnections)
        assertEquals(16, opaque.requestedConnections)
        assertEquals(true, opaque.fullDuplexApplied)
        assertEquals(1400, opaque.effectiveMtu)

        val selfDescribing = OfficialSoftEtherEngine.parseRuntimeTelemetry(
            connInfo = arrayOf("udp_accel=active", "connections=12"),
            config = cfg,
            fullDuplexApplied = true,
            engineName = "SoftEther 5.2",
        )
        assertEquals(true, selfDescribing.udpAccelActive)
        assertEquals(12, selfDescribing.activeConnections)
    }
}
