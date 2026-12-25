package de.blinkt.openvpn;

import java.io.Serializable;
import java.util.HashSet;

/**
 * Compatibility stub for the missing vpnLib submodule.
 */
public class VpnProfile implements Serializable {
    public static final int TYPE_CERTIFICATES = 0;
    public static final int TYPE_PKCS12 = 1;
    public static final int TYPE_KEYSTORE = 2;
    public static final int TYPE_USERPASS = 3;
    public static final int TYPE_STATICKEYS = 4;
    public static final int TYPE_USERPASS_CERTIFICATES = 5;
    public static final int TYPE_USERPASS_PKCS12 = 6;
    public static final int TYPE_USERPASS_KEYSTORE = 7;

    public String mName = "";
    public int mCompatMode = 0;
    public boolean mOverrideDNS = false;
    public String mDNS1 = "";
    public String mDNS2 = "";
    public boolean mServerIdentityWarning = false;
    public HashSet<String> mAllowedAppsVpn = new HashSet<>();
    public boolean mAllowedAppsVpnAreDisallowed = true;
    public boolean mAllowAppVpnBypass = false;
    public int mAuthenticationType = TYPE_CERTIFICATES;
    public String mUsername = null;
    public String mPassword = null;
    public String mClientCertFilename = null;
    public String mClientKeyFilename = null;
}
