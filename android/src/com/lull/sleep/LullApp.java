package com.lull.sleep;

import android.app.Application;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;

public final class LullApp extends Application {
    public static final String ALARM_CHANNEL_ID = "lull_alarm_channel";
    public static final String ACTION_ALARM_STATE_CHANGED = "com.lull.sleep.ALARM_STATE_CHANGED";

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannels();
    }

    public void ensureChannels() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (nm.getNotificationChannel(ALARM_CHANNEL_ID) == null) {
            NotificationChannel ch = new NotificationChannel(
                ALARM_CHANNEL_ID,
                "Lull Alarms & Timers",
                NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("Wake-up alarms, bedtime reminders, and nap timers");
            ch.setBypassDnd(true);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.setSound(null, null);
            ch.enableVibration(false);
            nm.createNotificationChannel(ch);
        }
    }
}
