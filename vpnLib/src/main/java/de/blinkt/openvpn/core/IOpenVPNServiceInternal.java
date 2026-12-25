package de.blinkt.openvpn.core;

import android.os.Binder;
import android.os.IBinder;
import android.os.IInterface;
import android.os.RemoteException;

public interface IOpenVPNServiceInternal extends IInterface {
    boolean stopVPN(boolean replaceConnection) throws RemoteException;

    abstract class Stub extends Binder implements IOpenVPNServiceInternal {
        public static IOpenVPNServiceInternal asInterface(IBinder obj) {
            if (obj == null) return null;
            IInterface iin = obj.queryLocalInterface(IOpenVPNServiceInternal.class.getName());
            if (iin instanceof IOpenVPNServiceInternal) {
                return (IOpenVPNServiceInternal) iin;
            }
            return null;
        }

        @Override
        public IBinder asBinder() {
            return this;
        }
    }
}
