package de.blinkt.openvpn.core;

import android.content.Context;
import android.content.Intent;
import android.util.Log;

import java.util.concurrent.CopyOnWriteArraySet;

/**
 * Compatibility stub for VpnStatus.
 * Written in Java so Kotlin callers with either nullable or non-null String overrides compile.
 */
public class VpnStatus {
    private static final String TAG = "VpnStatusStub";
    private static final CopyOnWriteArraySet<StateListener> sStateListeners = new CopyOnWriteArraySet<>();
    private static final CopyOnWriteArraySet<ByteCountListener> sByteCountListeners = new CopyOnWriteArraySet<>();
    private static final CopyOnWriteArraySet<LogListener> sLogListeners = new CopyOnWriteArraySet<>();

    private static volatile boolean sVpnActive = false;
    private static volatile String sLastCleanLogMessage = "Disconnected";

    public interface StateListener {
        void updateState(
                String state,
                String logmessage,
                int localizedResId,
                ConnectionStatus level,
                Intent intent
        );

        void setConnectedVPN(String uuid);
    }

    public interface ByteCountListener {
        void updateByteCount(long in, long out, long diffIn, long diffOut);
    }

    public interface LogListener {
        void newLog(LogItem logItem);
    }

    public static void addStateListener(StateListener listener) {
        if (listener != null) {
            sStateListeners.add(listener);
        }
    }

    public static void removeStateListener(StateListener listener) {
        if (listener != null) {
            sStateListeners.remove(listener);
        }
    }

    public static void addByteCountListener(ByteCountListener listener) {
        if (listener != null) {
            sByteCountListeners.add(listener);
        }
    }

    public static void removeByteCountListener(ByteCountListener listener) {
        if (listener != null) {
            sByteCountListeners.remove(listener);
        }
    }

    public static void addLogListener(LogListener listener) {
        if (listener != null) {
            sLogListeners.add(listener);
        }
    }

    public static void removeLogListener(LogListener listener) {
        if (listener != null) {
            sLogListeners.remove(listener);
        }
    }

    public static boolean isVPNActive() {
        return sVpnActive;
    }

    public static String getLastCleanLogMessage(Context context) {
        return sLastCleanLogMessage;
    }

    public static void updateStateString(
            String state,
            String msg,
            int resid,
            ConnectionStatus level
    ) {
        sVpnActive = level == ConnectionStatus.LEVEL_CONNECTED;
        if (msg != null && !msg.isEmpty()) {
            sLastCleanLogMessage = msg;
        } else if (state != null && !state.isEmpty()) {
            sLastCleanLogMessage = state;
        }
        LogItem item = new LogItem(sLastCleanLogMessage);
        for (LogListener listener : sLogListeners) {
            listener.newLog(item);
        }
        for (StateListener listener : sStateListeners) {
            listener.updateState(state, msg, resid, level, null);
        }
    }

    public static void logError(int resourceId) {
        LogItem item = new LogItem("OpenVPN error resourceId=" + resourceId);
        for (LogListener listener : sLogListeners) {
            listener.newLog(item);
        }
    }

    public static void logError(String message) {
        sLastCleanLogMessage = message != null ? message : "";
        LogItem item = new LogItem(sLastCleanLogMessage);
        for (LogListener listener : sLogListeners) {
            listener.newLog(item);
        }
    }

    public static void logException(Exception e) {
        Log.e(TAG, "OpenVPN exception", e);
        logError(e != null && e.getMessage() != null ? e.getMessage() : "Unknown error");
    }
}
