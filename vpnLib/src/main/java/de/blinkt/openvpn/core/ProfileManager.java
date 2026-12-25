package de.blinkt.openvpn.core;

import android.content.Context;

import de.blinkt.openvpn.VpnProfile;

public class ProfileManager {
    private static volatile VpnProfile sTemporaryProfile = null;

    public static void setTemporaryProfile(Context context, VpnProfile profile) {
        sTemporaryProfile = profile;
    }

    public static VpnProfile getTemporaryProfile() {
        return sTemporaryProfile;
    }

    public static void setConntectedVpnProfileDisconnected(Context context) {
        VpnStatus.updateStateString(
                "NOPROCESS",
                "Disconnected",
                0,
                ConnectionStatus.LEVEL_NOTCONNECTED
        );
    }
}
