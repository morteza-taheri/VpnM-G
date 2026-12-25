package de.blinkt.openvpn.utils;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Compatibility stub for TotalTraffic persistence.
 */
public class TotalTraffic {
    private static final String PREF_NAME = "openvpn_total_traffic_stub";
    private static final String KEY_IN = "in_total";
    private static final String KEY_OUT = "out_total";

    public static volatile long inTotal = 0L;
    public static volatile long outTotal = 0L;

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
    }

    public static void saveTotal(Context context) {
        if (context == null) return;
        prefs(context).edit()
                .putLong(KEY_IN, Math.max(0L, inTotal))
                .putLong(KEY_OUT, Math.max(0L, outTotal))
                .apply();
    }

    public static void clearTotal(Context context) {
        inTotal = 0L;
        outTotal = 0L;
        if (context == null) return;
        prefs(context).edit().clear().apply();
    }

    public static void getTotalTraffic(Context context) {
        if (context == null) return;
        if (inTotal == 0L && outTotal == 0L) {
            SharedPreferences p = prefs(context);
            inTotal = p.getLong(KEY_IN, 0L);
            outTotal = p.getLong(KEY_OUT, 0L);
        }
    }

    public static void ensureAtLeast(Context context, long minIn, long minOut) {
        boolean changed = false;
        if (minIn > inTotal) {
            inTotal = minIn;
            changed = true;
        }
        if (minOut > outTotal) {
            outTotal = minOut;
            changed = true;
        }
        if (changed) {
            saveTotal(context);
        }
    }
}
