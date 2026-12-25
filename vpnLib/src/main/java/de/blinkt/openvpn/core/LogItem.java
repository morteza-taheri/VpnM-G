package de.blinkt.openvpn.core;

import androidx.annotation.NonNull;

public class LogItem {
    private final String message;

    public LogItem(String message) {
        this.message = message != null ? message : "";
    }

    @NonNull
    @Override
    public String toString() {
        return message;
    }
}
