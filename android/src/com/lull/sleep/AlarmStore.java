package com.lull.sleep;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;

public final class AlarmStore {
    private static final String PREFS = "lull_native_prefs";
    private static final String KEY_ALARMS = "alarms_json";
    private static final String KEY_TIMER_END = "timer_end_at";
    private static final String KEY_TIMER_LABEL = "timer_label";
    private static final String KEY_TIMER_FIRED_AT = "timer_fired_at";
    private static final String KEY_SNOOZE_AT = "snooze_at";
    private static final String KEY_SNOOZE_PAYLOAD = "snooze_payload";
    private static final String KEY_ACTIVE_RINGING = "active_ringing";
    private static final String KEY_DISABLED_ONESHOTS = "disabled_oneshot_ids";
    private static final String KEY_SCHEDULED_CODES = "scheduled_codes";
    private static final String KEY_NEXT_SCHEDULED_AT = "next_scheduled_at";
    private static final String KEY_THEME = "theme";
    private static final String KEY_APP_SETTINGS = "app_settings_json";

    private AlarmStore() {}

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static synchronized void saveAlarmsJson(Context ctx, String json) {
        prefs(ctx).edit().putString(KEY_ALARMS, json != null ? json : "[]").apply();
    }

    public static synchronized JSONArray loadAlarms(Context ctx) {
        String raw = prefs(ctx).getString(KEY_ALARMS, "[]");
        try {
            return new JSONArray(raw);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    public static synchronized void saveTimer(Context ctx, long endAtMillis, String label) {
        SharedPreferences.Editor ed = prefs(ctx).edit();
        if (endAtMillis > 0) {
            ed.putLong(KEY_TIMER_END, endAtMillis);
            ed.putString(KEY_TIMER_LABEL, label != null && !label.isEmpty() ? label : "Timer finished");
            ed.remove(KEY_TIMER_FIRED_AT);
        } else {
            ed.remove(KEY_TIMER_END);
            ed.remove(KEY_TIMER_LABEL);
        }
        ed.apply();
    }

    public static synchronized long getTimerEndAt(Context ctx) {
        return prefs(ctx).getLong(KEY_TIMER_END, 0L);
    }

    public static synchronized String getTimerLabel(Context ctx) {
        return prefs(ctx).getString(KEY_TIMER_LABEL, "Timer finished");
    }

    public static synchronized void markTimerFired(Context ctx, long firedAt) {
        prefs(ctx).edit()
            .remove(KEY_TIMER_END)
            .putLong(KEY_TIMER_FIRED_AT, firedAt)
            .apply();
    }

    public static synchronized void saveSnooze(Context ctx, long snoozeAtMillis, String payloadJson) {
        SharedPreferences.Editor ed = prefs(ctx).edit();
        if (snoozeAtMillis > 0 && payloadJson != null && !payloadJson.isEmpty()) {
            ed.putLong(KEY_SNOOZE_AT, snoozeAtMillis);
            ed.putString(KEY_SNOOZE_PAYLOAD, payloadJson);
        } else {
            ed.remove(KEY_SNOOZE_AT);
            ed.remove(KEY_SNOOZE_PAYLOAD);
        }
        ed.apply();
    }

    public static synchronized long getSnoozeAt(Context ctx) {
        return prefs(ctx).getLong(KEY_SNOOZE_AT, 0L);
    }

    public static synchronized String getSnoozePayload(Context ctx) {
        return prefs(ctx).getString(KEY_SNOOZE_PAYLOAD, "");
    }

    public static synchronized void setActiveRinging(Context ctx, JSONObject payload) {
        SharedPreferences.Editor ed = prefs(ctx).edit();
        if (payload == null) {
            ed.remove(KEY_ACTIVE_RINGING);
        } else {
            ed.putString(KEY_ACTIVE_RINGING, payload.toString());
        }
        ed.apply();
    }

    public static synchronized JSONObject getActiveRinging(Context ctx) {
        String raw = prefs(ctx).getString(KEY_ACTIVE_RINGING, "");
        if (raw == null || raw.isEmpty()) return null;
        try {
            return new JSONObject(raw);
        } catch (JSONException e) {
            return null;
        }
    }

    public static synchronized void handleOneShotFired(Context ctx, String alarmId) {
        if (alarmId == null || alarmId.isEmpty()) return;
        JSONArray alarms = loadAlarms(ctx);
        boolean modified = false;
        boolean wasOneShot = false;
        for (int i = 0; i < alarms.length(); i++) {
            JSONObject obj = alarms.optJSONObject(i);
            if (obj != null && alarmId.equals(obj.optString("id"))) {
                JSONArray days = obj.optJSONArray("days");
                if (days == null || days.length() == 0) {
                    wasOneShot = true;
                    try {
                        obj.put("enabled", false);
                        modified = true;
                    } catch (JSONException ignored) {}
                }
                break;
            }
        }
        if (modified) {
            saveAlarmsJson(ctx, alarms.toString());
        }
        if (wasOneShot) {
            Set<String> disabled = new HashSet<>(prefs(ctx).getStringSet(KEY_DISABLED_ONESHOTS, new HashSet<String>()));
            disabled.add(alarmId);
            prefs(ctx).edit().putStringSet(KEY_DISABLED_ONESHOTS, disabled).apply();
        }
    }

    public static synchronized JSONObject consumeSyncState(Context ctx) {
        SharedPreferences p = prefs(ctx);
        Set<String> disabled = new HashSet<>(p.getStringSet(KEY_DISABLED_ONESHOTS, new HashSet<String>()));
        long timerFiredAt = p.getLong(KEY_TIMER_FIRED_AT, 0L);
        JSONObject active = getActiveRinging(ctx);

        SharedPreferences.Editor ed = p.edit();
        if (!disabled.isEmpty()) ed.remove(KEY_DISABLED_ONESHOTS);
        if (timerFiredAt > 0) ed.remove(KEY_TIMER_FIRED_AT);
        ed.apply();

        JSONObject out = new JSONObject();
        try {
            JSONArray arr = new JSONArray();
            for (String id : disabled) arr.put(id);
            out.put("disabledOneShotIds", arr);
            out.put("activeRinging", active != null ? active : JSONObject.NULL);
            out.put("timerFiredAt", timerFiredAt > 0 ? timerFiredAt : JSONObject.NULL);
        } catch (JSONException ignored) {}
        return out;
    }

    public static synchronized Set<String> getScheduledCodes(Context ctx) {
        return new HashSet<>(prefs(ctx).getStringSet(KEY_SCHEDULED_CODES, new HashSet<String>()));
    }

    public static synchronized void saveScheduledCodes(Context ctx, Set<String> codes, long nextAt) {
        prefs(ctx).edit()
            .putStringSet(KEY_SCHEDULED_CODES, codes)
            .putLong(KEY_NEXT_SCHEDULED_AT, nextAt)
            .apply();
    }

    public static synchronized long getNextScheduledAt(Context ctx) {
        return prefs(ctx).getLong(KEY_NEXT_SCHEDULED_AT, 0L);
    }

    public static synchronized void saveTheme(Context ctx, String theme) {
        prefs(ctx).edit().putString(KEY_THEME, "dark".equals(theme) ? "dark" : "light").apply();
    }

    public static synchronized String getTheme(Context ctx) {
        return prefs(ctx).getString(KEY_THEME, "light");
    }

    public static synchronized void saveAppSettings(Context ctx, String json) {
        prefs(ctx).edit().putString(KEY_APP_SETTINGS, json != null ? json : "{}").apply();
    }

    private static JSONObject loadAppSettingsObj(Context ctx) {
        String raw = prefs(ctx).getString(KEY_APP_SETTINGS, "{}");
        try {
            return new JSONObject(raw);
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    public static synchronized String getAlarmTone(Context ctx) {
        return loadAppSettingsObj(ctx).optString("alarmTone", "chime");
    }

    public static synchronized double getAlarmVolume(Context ctx) {
        double v = loadAppSettingsObj(ctx).optDouble("alarmVolume", 0.85);
        return Math.max(0.2, Math.min(1.0, v));
    }

    public static synchronized boolean isGentleFadeIn(Context ctx) {
        return loadAppSettingsObj(ctx).optBoolean("gentleFadeIn", true);
    }

    public static synchronized boolean isVibrationEnabled(Context ctx) {
        return loadAppSettingsObj(ctx).optBoolean("vibrationEnabled", true);
    }

    public static synchronized String getVibrationPattern(Context ctx) {
        return loadAppSettingsObj(ctx).optString("vibrationPattern", "gentle");
    }

    public static synchronized int getSnoozeMinutes(Context ctx) {
        int m = loadAppSettingsObj(ctx).optInt("snoozeMinutes", 9);
        return (m >= 1 && m <= 60) ? m : 9;
    }

    public static synchronized boolean isUse24Hour(Context ctx) {
        return loadAppSettingsObj(ctx).optBoolean("use24Hour", false);
    }

    public static int requestCodeForAlarmId(String id) {
        if (id == null) return 1000;
        return (id.hashCode() & 0x0fffffff) + 1000;
    }

    public static long computeNextOccurrenceMillis(JSONObject alarm, long fromMillis) {
        if (alarm == null || !alarm.optBoolean("enabled", false)) return -1L;
        String timeStr = alarm.optString("time", "07:00");
        String[] parts = timeStr.split(":");
        int hour = 7;
        int minute = 0;
        try {
            if (parts.length >= 1) hour = Integer.parseInt(parts[0]) % 24;
            if (parts.length >= 2) minute = Integer.parseInt(parts[1]) % 60;
        } catch (NumberFormatException ignored) {}

        JSONArray days = alarm.optJSONArray("days");
        boolean anyDay = (days == null || days.length() == 0);
        Set<Integer> allowedCalDays = new HashSet<>();
        if (!anyDay) {
            for (int i = 0; i < days.length(); i++) {
                int jsDay = days.optInt(i, -1);
                if (jsDay >= 0 && jsDay <= 6) {
                    allowedCalDays.add(jsDay + 1); // JS 0=Sun..6=Sat -> Calendar.SUNDAY(1)..SATURDAY(7)
                }
            }
        }

        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(fromMillis);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);

        for (int offset = 0; offset <= 7; offset++) {
            Calendar candidate = (Calendar) cal.clone();
            candidate.add(Calendar.DAY_OF_YEAR, offset);
            candidate.set(Calendar.HOUR_OF_DAY, hour);
            candidate.set(Calendar.MINUTE, minute);
            if (candidate.getTimeInMillis() <= fromMillis) continue;
            if (anyDay || allowedCalDays.contains(candidate.get(Calendar.DAY_OF_WEEK))) {
                return candidate.getTimeInMillis();
            }
        }
        return -1L;
    }
}
