package de.blinkt.openvpn.core;

import android.app.job.JobParameters;
import android.app.job.JobService;

public class keepVPNAlive extends JobService {
    @Override
    public boolean onStartJob(JobParameters params) {
        return false;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
