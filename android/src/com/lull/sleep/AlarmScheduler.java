package com.lull.sleep;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.HashSet;
import java.util.Set;

public final class AlarmScheduler {
    private static final String TAG = "LullAlarm";
    public static final int REQ_TIMER = 100;
    public static final int REQ_SNOOZE = 200;
    private static final int REQ_SHOW_APP = 1;

    private AlarmScheduler() {}

    public static boolean canScheduleExactAlarms(Context ctx) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am == null) return false;
        if (Build.VERSION.SDK_INT >= 31) {
            return am.canScheduleExactAlarms();
        }
        return true;
    }

    public static synchronized void rescheduleAll(Context ctx) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am == null) return;

        // Cancel previously scheduled alarms first
        Set<String> prevCodes = AlarmStore.getScheduledCodes(ctx);
        for (String codeStr : prevCodes) {
            try {
                int code = Integer.parseInt(codeStr);
                PendingIntent cancelPi = PendingIntent.getBroadcast(
                    ctx,
                    code,
                    new Intent(ctx, AlarmReceiver.class),
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                );
                if (cancelPi != null) {
                    am.cancel(cancelPi);
                    cancelPi.cancel();
                }
            } catch (Exception ignored) {}
        }

        // Also ensure timer/snooze intents are cleared before re-evaluating
        cancelFixed(ctx, am, REQ_TIMER);
        cancelFixed(ctx, am, REQ_SNOOZE);

        Set<String> activeCodes = new HashSet<>();
        long now = System.currentTimeMillis();
        long earliest = Long.MAX_VALUE;

        JSONArray alarms = AlarmStore.loadAlarms(ctx);
        for (int i = 0; i < alarms.length(); i++) {
            JSONObject alarm = alarms.optJSONObject(i);
            if (alarm == null || !alarm.optBoolean("enabled", false)) continue;
            long triggerAt = AlarmStore.computeNextOccurrenceMillis(alarm, now);
            if (triggerAt <= now) continue;

            String id = alarm.optString("id", "alarm-" + i);
            int reqCode = AlarmStore.requestCodeForAlarmId(id);
            Intent intent = new Intent(ctx, AlarmReceiver.class);
            intent.putExtra("kind", "alarm");
            intent.putExtra("alarm_id", id);
            intent.putExtra("label", alarm.optString("label", ""));
            intent.putExtra("time", alarm.optString("time", "07:00"));
            intent.putExtra("is_snooze", false);

            scheduleAlarmClock(ctx, am, reqCode, triggerAt, intent);
            activeCodes.add(String.valueOf(reqCode));
            if (triggerAt < earliest) earliest = triggerAt;
            Log.i(TAG, "Scheduled alarm id=" + id + " time=" + alarm.optString("time") + " at=" + triggerAt);
        }

        long timerEndAt = AlarmStore.getTimerEndAt(ctx);
        if (timerEndAt > now) {
            Intent intent = new Intent(ctx, AlarmReceiver.class);
            intent.putExtra("kind", "timer");
            intent.putExtra("alarm_id", "timer");
            intent.putExtra("label", AlarmStore.getTimerLabel(ctx));
            intent.putExtra("time", "");
            intent.putExtra("is_snooze", false);
            scheduleAlarmClock(ctx, am, REQ_TIMER, timerEndAt, intent);
            activeCodes.add(String.valueOf(REQ_TIMER));
            if (timerEndAt < earliest) earliest = timerEndAt;
            Log.i(TAG, "Scheduled timer at=" + timerEndAt);
        }

        long snoozeAt = AlarmStore.getSnoozeAt(ctx);
        String snoozePayloadRaw = AlarmStore.getSnoozePayload(ctx);
        if (snoozeAt > now && !snoozePayloadRaw.isEmpty()) {
            try {
                JSONObject p = new JSONObject(snoozePayloadRaw);
                Intent intent = new Intent(ctx, AlarmReceiver.class);
                intent.putExtra("kind", p.optString("kind", "alarm"));
                intent.putExtra("alarm_id", p.optString("alarmId", "snooze"));
                intent.putExtra("label", p.optString("label", "Snoozed alarm"));
                intent.putExtra("time", p.optString("time", "07:00"));
                intent.putExtra("is_snooze", true);
                scheduleAlarmClock(ctx, am, REQ_SNOOZE, snoozeAt, intent);
                activeCodes.add(String.valueOf(REQ_SNOOZE));
                if (snoozeAt < earliest) earliest = snoozeAt;
                Log.i(TAG, "Scheduled snooze at=" + snoozeAt);
            } catch (JSONException ignored) {}
        }

        AlarmStore.saveScheduledCodes(ctx, activeCodes, earliest == Long.MAX_VALUE ? 0L : earliest);
    }

    private static void cancelFixed(Context ctx, AlarmManager am, int reqCode) {
        PendingIntent pi = PendingIntent.getBroadcast(
            ctx,
            reqCode,
            new Intent(ctx, AlarmReceiver.class),
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        if (pi != null) {
            am.cancel(pi);
            pi.cancel();
        }
    }

    private static void scheduleAlarmClock(Context ctx, AlarmManager am, int reqCode, long triggerAt, Intent intent) {
        PendingIntent triggerPi = PendingIntent.getBroadcast(
            ctx,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Intent showIntent = new Intent(ctx, MainActivity.class);
        showIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent showPi = PendingIntent.getActivity(
            ctx,
            REQ_SHOW_APP,
            showIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        try {
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(triggerAt, showPi), triggerPi);
        } catch (SecurityException se) {
            Log.w(TAG, "Exact alarm permission missing, falling back to setAndAllowWhileIdle", se);
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, triggerPi);
        }
    }
}
