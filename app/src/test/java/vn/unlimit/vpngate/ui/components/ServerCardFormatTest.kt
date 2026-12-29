package vn.unlimit.vpngate.ui.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.unlimit.vpngate.data.model.VpnPortSource
import vn.unlimit.vpngate.models.VPNGateConnection
import vn.unlimit.vpngate.repository.OpenVpnProfileStatus

class ServerCardFormatTest {

    @Test
    fun `formatUpTimeShort prints clear units including seconds for sub-minute uptimes`() {
        assertEquals("0s", formatUpTimeShort(-500))
        assertEquals("0s", formatUpTimeShort(0))
        assertEquals("45s", formatUpTimeShort(45_000))
        assertEquals("2m", formatUpTimeShort(120_000))
        assertEquals("2h", formatUpTimeShort(7_200_000))
        assertEquals("24d", formatUpTimeShort(24 * 86_400_000))
    }

    @Test
    fun `protocol badges disambiguate OpenVPN TCP and UDP from SoftEther and SSTP`() {
        val conn = VPNGateConnection().apply {
            tcpPort = 1195
            udpPort = 1791
            seTcpPort = 443
            seUdpSupported = true
            isSSTPSupport = 1
            sstpPort = 443
            sstpPortSource = VpnPortSource.EXPLICIT
        }

        val badges = ProtocolBadges.forConnection(conn)

        assertEquals(
            listOf(
                "OpenVPN TCP :1195",
                "OpenVPN UDP :1791",
                "SoftEther TCP :443",
                "SoftEther UDP",
                "SSTP :443",
            ),
            badges,
        )
        assertTrue(supportsOpenVpnProtocol(conn))
    }

    @Test
    fun `config-only OpenVPN server still produces OpenVPN badge and readiness`() {
        val conn = VPNGateConnection().apply {
            openVpnConfigData = "client\ndev tun\n"
            seTcpPort = 995
        }

        val badges = ProtocolBadges.forConnection(conn)

        assertEquals(listOf("OpenVPN", "SoftEther TCP :995"), badges)
        assertTrue(supportsOpenVpnProtocol(conn))
        assertTrue(hasEmbeddedOpenVpnProfile(conn, OpenVpnProfileStatus.IDLE))
    }

    @Test
    fun `on-demand downloadable OpenVPN server reports idle readiness until downloaded`() {
        val conn = VPNGateConnection().apply {
            tcpPort = 443
            openVpnDownloadSid = "123"
            openVpnDownloadHid = "456"
        }

        assertTrue(supportsOpenVpnProtocol(conn))
        assertFalse(hasEmbeddedOpenVpnProfile(conn, OpenVpnProfileStatus.IDLE))
        assertTrue(hasEmbeddedOpenVpnProfile(conn, OpenVpnProfileStatus.DOWNLOADED))
    }
}
