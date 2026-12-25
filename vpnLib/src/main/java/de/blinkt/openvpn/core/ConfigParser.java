package de.blinkt.openvpn.core;

import de.blinkt.openvpn.VpnProfile;

import java.io.IOException;
import java.io.Reader;

/**
 * Compatibility stub for OpenVPN ConfigParser.
 */
public class ConfigParser {
    public static class ConfigParseError extends Exception {
        public ConfigParseError(String message) {
            super(message);
        }

        public ConfigParseError(String message, Throwable cause) {
            super(message, cause);
        }
    }

    private String rawConfig = "";

    public void parseConfig(Reader reader) throws IOException, ConfigParseError {
        if (reader == null) {
            throw new ConfigParseError("Empty OpenVPN config");
        }
        StringBuilder sb = new StringBuilder();
        char[] buffer = new char[1024];
        int read;
        while ((read = reader.read(buffer)) != -1) {
            sb.append(buffer, 0, read);
        }
        rawConfig = sb.toString();
        if (rawConfig.trim().isEmpty()) {
            throw new ConfigParseError("Empty OpenVPN config");
        }
    }

    public VpnProfile convertProfile() throws ConfigParseError {
        VpnProfile profile = new VpnProfile();
        if (rawConfig.contains("<cert>")) {
            profile.mClientCertFilename = "[[INLINE]]";
        }
        if (rawConfig.contains("<key>")) {
            profile.mClientKeyFilename = "[[INLINE]]";
        }
        if (rawConfig.contains("\nauth-user-pass") || rawConfig.startsWith("auth-user-pass")) {
            profile.mAuthenticationType = VpnProfile.TYPE_USERPASS_CERTIFICATES;
        } else {
            profile.mAuthenticationType = VpnProfile.TYPE_CERTIFICATES;
        }
        profile.mServerIdentityWarning = !rawConfig.contains("verify-x509-name")
                && !rawConfig.contains("remote-cert-tls");
        return profile;
    }
}
