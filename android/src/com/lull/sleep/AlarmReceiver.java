package com.lull.sleep;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;
import android.util.Log;
import org.json.JSONException;
import org.json.JSONObject;

public final class AlarmReceiver extends BroadcastReceiver {
    private static final String TAG = "LullAlarm";

    @Override
    public void onReceive(Context context, Intent intent) {
        PowerManager pm = context.getSystemService(PowerManager.class);
        PowerManager.WakeLock wl = null;
        if (pm != null) {
            wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "com.lull.sleep:ReceiverWakeLock");
            wl.acquire(15_000L);
        }
        try {
            String kind = intent.getStringExtra("kind");
            if (kind == null || kind.isEmpty()) kind = "alarm";
            String alarmId = intent.getStringExtra("alarm_id");
            String label = intent.getStringExtra("label");
            String time = intent.getStringExtra("time");
            boolean isSnooze = intent.getBooleanExtra("is_snooze", false);

            Log.i(TAG, "AlarmReceiver fired kind=" + kind + " id=" + alarmId + " label=" + label + " snooze=" + isSnooze);

            if ("timer".equals(kind)) {
                AlarmStore.markTimerFired(context, System.currentTimeMillis());
            } else if (isSnooze) {
                AlarmStore.saveSnooze(context, 0L, "");
            } else {
                AlarmStore.handleOneShotFired(context, alarmId);
            }

            AlarmScheduler.rescheduleAll(context);

            JSONObject payload = new JSONObject();
            try {
                payload.put("kind", kind);
                payload.put("alarmId", alarmId != null ? alarmId : "");
                payload.put("label", label != null ? label : "");
                payload.put("time", time != null ? time : "07:00");
            } catch (JSONException ignored) {}
            AlarmStore.setActiveRinging(context, payload);

            Intent serviceIntent = new Intent(context, AlarmService.class);
            serviceIntent.setAction(AlarmService.ACTION_START_RINGING);
            serviceIntent.putExtra("payload", payload.toString());
            context.startForegroundService(serviceIntent);

            Intent uiBroadcast = new Intent(LullApp.ACTION_ALARM_STATE_CHANGED);
            uiBroadcast.setPackage(context.getPackageName());
            context.sendBroadcast(uiBroadcast);
        } finally {
            if (wl != null && wl.isHeld()) {
                try {
                    wl.release();
                } catch (RuntimeException ignored) {}
            }
        }
    }
}
