package de.blinkt.openvpn.core;

import android.content.Context;
import android.content.Intent;
import android.content.res.Resources;
import android.net.VpnService;
import android.os.IBinder;

import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * Compatibility stub for the missing vpnLib submodule's OpenVPNService.
 */
public class OpenVPNService extends VpnService {
    public static final String START_SERVICE = "de.blinkt.openvpn.START_SERVICE";
    public static final String DISCONNECT_VPN = "de.blinkt.openvpn.DISCONNECT_VPN";

    public static volatile boolean mDisplaySpeed = false;
    public static volatile boolean mShowDisconnectNotifications = true;
    private static volatile Class<?> sNotificationActivityClass = null;
    private static volatile List<String> sSplitRoutingBypassCidrs = Collections.emptyList();

    private final IOpenVPNServiceInternal.Stub mBinder = new IOpenVPNServiceInternal.Stub() {
        @Override
        public boolean stopVPN(boolean replaceConnection) {
            VpnStatus.updateStateString(
                    "NOPROCESS",
                    "Disconnected (OpenVPN library unavailable in this build)",
                    0,
                    ConnectionStatus.LEVEL_NOTCONNECTED
            );
            return false;
        }
    };

    public static void setNotificationActivityClass(Class<?> activityClass) {
        sNotificationActivityClass = activityClass;
    }

    public static Class<?> getNotificationActivityClass() {
        return sNotificationActivityClass;
    }

    public static void cancelDisconnectNotifications(Context context) {
        // No-op stub
    }

    public static void setSplitRoutingBypassCidrs(List<String> cidrs) {
        sSplitRoutingBypassCidrs = cidrs != null ? cidrs : Collections.emptyList();
    }

    public static List<String> getSplitRoutingBypassCidrs() {
        return sSplitRoutingBypassCidrs;
    }

    public static String humanReadableByteCount(long bytes, boolean speed, Resources res) {
        long safeBytes = Math.max(0L, bytes);
        if (speed) {
            safeBytes *= 8L;
        }
        int unit = speed ? 1000 : 1024;
        if (safeBytes < unit) {
            return safeBytes + (speed ? " bit/s" : " B");
        }
        int exp = (int) (Math.log(safeBytes) / Math.log(unit));
        String units = speed ? "kMGTPE" : "KMGTPE";
        int clampedExp = Math.min(exp, units.length());
        String pre = units.charAt(clampedExp - 1) + (speed ? "" : "i");
        double value = safeBytes / Math.pow(unit, clampedExp);
        if (speed) {
            return String.format(Locale.getDefault(), "%.1f %sbit/s", value, pre);
        }
        return String.format(Locale.getDefault(), "%.1f %sB", value, pre);
    }

    @Override
    public IBinder onBind(Intent intent) {
        if (intent != null && START_SERVICE.equals(intent.getAction())) {
            return mBinder;
        }
        return super.onBind(intent);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && DISCONNECT_VPN.equals(intent.getAction())) {
            VpnStatus.updateStateString(
                    "NOPROCESS",
                    "Disconnected",
                    0,
                    ConnectionStatus.LEVEL_NOTCONNECTED
            );
            stopSelf();
        }
        return START_NOT_STICKY;
    }
}
