package de.blinkt.openvpn.core;

import android.content.Context;

import de.blinkt.openvpn.VpnProfile;

public class VPNLaunchHelper {
    public static void startOpenVpn(
            VpnProfile profile,
            Context context,
            String startReason,
            boolean replaceRunning
    ) {
        VpnStatus.logError("OpenVPN native engine (vpnLib submodule) is unavailable in this build.");
        VpnStatus.updateStateString(
                "NOPROCESS",
                "OpenVPN unavailable (vpnLib submodule missing)",
                0,
                ConnectionStatus.LEVEL_NOTCONNECTED
        );
    }
}
