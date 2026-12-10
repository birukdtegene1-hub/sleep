package com.lull.sleep;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.concurrent.atomic.AtomicBoolean;

public final class AlarmService extends Service {
    private static final String TAG = "LullAlarm";
    private static final int NOTIF_ID = 7001;

    public static final String ACTION_START_RINGING = "com.lull.sleep.ACTION_START_RINGING";
    public static final String ACTION_STOP = "com.lull.sleep.ACTION_STOP";
    public static final String ACTION_SNOOZE = "com.lull.sleep.ACTION_SNOOZE";

    private final AtomicBoolean ringing = new AtomicBoolean(false);
    private Thread audioThread;
    private PowerManager.WakeLock wakeLock;
    private Vibrator vibrator;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START_RINGING;
        if (ACTION_STOP.equals(action)) {
            handleStop();
            return START_NOT_STICKY;
        }
        if (ACTION_SNOOZE.equals(action)) {
            handleSnooze();
            return START_NOT_STICKY;
        }

        String rawPayload = intent != null ? intent.getStringExtra("payload") : null;
        JSONObject payload = parsePayload(rawPayload);
        if (payload == null) {
            payload = AlarmStore.getActiveRinging(this);
        }
        if (payload == null) {
            payload = new JSONObject();
            try {
                payload.put("kind", "alarm");
                payload.put("label", "Alarm");
                payload.put("time", "07:00");
            } catch (JSONException ignored) {}
        }
        AlarmStore.setActiveRinging(this, payload);

        ((LullApp) getApplication()).ensureChannels();
        Notification notification = buildNotification(payload);
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIF_ID, notification);
        }

        acquireWakeLock();
        startAudioLoop();
        startVibration();
        launchAlarmActivity(payload);
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        stopMediaAndWakeLock();
        super.onDestroy();
    }

    private void handleStop() {
        Log.i(TAG, "AlarmService stopping alarm");
        AlarmStore.setActiveRinging(this, null);
        stopMediaAndWakeLock();
        broadcastStateChanged();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void handleSnooze() {
        int snoozeMinutes = AlarmStore.getSnoozeMinutes(this);
        Log.i(TAG, "AlarmService snoozing alarm " + snoozeMinutes + "m");
        JSONObject current = AlarmStore.getActiveRinging(this);
        if (current != null) {
            long snoozeAt = System.currentTimeMillis() + (long) snoozeMinutes * 60_000L;
            AlarmStore.saveSnooze(this, snoozeAt, current.toString());
            AlarmScheduler.rescheduleAll(this);
        }
        AlarmStore.setActiveRinging(this, null);
        stopMediaAndWakeLock();
        broadcastStateChanged();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void broadcastStateChanged() {
        Intent i = new Intent(LullApp.ACTION_ALARM_STATE_CHANGED);
        i.setPackage(getPackageName());
        sendBroadcast(i);
    }

    private void launchAlarmActivity(JSONObject payload) {
        Intent activityIntent = new Intent(this, AlarmActivity.class);
        activityIntent.putExtra("payload", payload.toString());
        activityIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK |
            Intent.FLAG_ACTIVITY_CLEAR_TOP |
            Intent.FLAG_ACTIVITY_SINGLE_TOP
        );
        try {
            startActivity(activityIntent);
        } catch (Exception e) {
            Log.w(TAG, "Background activity launch relied on fullScreenIntent", e);
        }
    }

    private Notification buildNotification(JSONObject payload) {
        String kind = payload.optString("kind", "alarm");
        String label = payload.optString("label", "");
        String time = payload.optString("time", "");
        boolean isAlarm = "alarm".equals(kind);
        boolean use24h = AlarmStore.isUse24Hour(this);
        int snoozeMinutes = AlarmStore.getSnoozeMinutes(this);

        String title = !label.isEmpty() ? label : (isAlarm ? "Lull Alarm" : "Timer finished");
        String text = isAlarm && !time.isEmpty() ? ("Scheduled for " + formatClock(time, use24h)) : "Tap to open Lull";

        Intent fullScreenIntent = new Intent(this, AlarmActivity.class);
        fullScreenIntent.putExtra("payload", payload.toString());
        fullScreenIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent fullScreenPi = PendingIntent.getActivity(
            this,
            301,
            fullScreenIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent openMainIntent = new Intent(this, MainActivity.class);
        openMainIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openMainPi = PendingIntent.getActivity(
            this,
            302,
            openMainIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, AlarmService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(
            this,
            303,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder nb = new Notification.Builder(this, LullApp.ALARM_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_alarm_notif)
            .setContentTitle(title)
            .setContentText(text)
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(openMainPi)
            .setFullScreenIntent(fullScreenPi, true)
            .addAction(new Notification.Action.Builder(null, "Stop", stopPi).build());

        if (isAlarm) {
            Intent snoozeIntent = new Intent(this, AlarmService.class);
            snoozeIntent.setAction(ACTION_SNOOZE);
            PendingIntent snoozePi = PendingIntent.getService(
                this,
                304,
                snoozeIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            nb.addAction(new Notification.Action.Builder(null, "Snooze " + snoozeMinutes + " min", snoozePi).build());
        }

        return nb.build();
    }

    private void acquireWakeLock() {
        PowerManager pm = getSystemService(PowerManager.class);
        if (pm == null) return;
        if (wakeLock == null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "com.lull.sleep:AlarmServiceLock");
            wakeLock.setReferenceCounted(false);
        }
        if (!wakeLock.isHeld()) {
            wakeLock.acquire(10 * 60_000L);
        }
    }

    private void startVibration() {
        if (!AlarmStore.isVibrationEnabled(this)) return;
        vibrator = getSystemService(Vibrator.class);
        if (vibrator == null || !vibrator.hasVibrator()) return;
        String patId = AlarmStore.getVibrationPattern(this);
        long[] pattern;
        if ("heartbeat".equals(patId)) {
            pattern = new long[]{0, 180, 160, 260, 680};
        } else if ("steady".equals(patId)) {
            pattern = new long[]{0, 520, 240, 520, 240};
        } else {
            pattern = new long[]{0, 300, 380, 300, 680};
        }
        VibrationEffect effect = VibrationEffect.createWaveform(pattern, 0);
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        vibrator.vibrate(effect, attrs);
    }

    private void startAudioLoop() {
        if (!ringing.compareAndSet(false, true)) return;
        final String tone = AlarmStore.getAlarmTone(this);
        final double volume = AlarmStore.getAlarmVolume(this);
        final boolean fade = AlarmStore.isGentleFadeIn(this);

        audioThread = new Thread(() -> {
            final int sampleRate = 44100;
            final short[] baseLoop = buildToneBuffer(sampleRate, tone, volume);
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            AudioFormat format = new AudioFormat.Builder()
                .setSampleRate(sampleRate)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build();
            int minBuf = AudioTrack.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            int bufBytes = Math.max(minBuf, 8192);
            AudioTrack track = new AudioTrack.Builder()
                .setAudioAttributes(attrs)
                .setAudioFormat(format)
                .setBufferSizeInBytes(bufBytes)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build();
            try {
                track.play();
                final int chunk = 2048;
                final short[] scaled = new short[chunk];
                int offset = 0;
                long playedSamples = 0;
                final double fadeSamples = 8.0 * sampleRate;

                while (ringing.get()) {
                    int count = Math.min(chunk, baseLoop.length - offset);
                    if (fade && playedSamples < fadeSamples) {
                        for (int i = 0; i < count; i++) {
                            double prog = Math.min(1.0, (playedSamples + i) / fadeSamples);
                            double gain = 0.25 + 0.75 * prog;
                            scaled[i] = (short) Math.round(baseLoop[offset + i] * gain);
                        }
                        int written = track.write(scaled, 0, count);
                        if (written <= 0) break;
                        offset += written;
                        playedSamples += written;
                    } else {
                        int written = track.write(baseLoop, offset, count);
                        if (written <= 0) break;
                        offset += written;
                        playedSamples += written;
                    }
                    if (offset >= baseLoop.length) offset = 0;
                }
            } catch (Exception e) {
                Log.w(TAG, "AudioTrack stopped", e);
            } finally {
                try {
                    track.stop();
                } catch (IllegalStateException ignored) {}
                track.release();
            }
        }, "LullAlarmAudio");
        audioThread.start();
    }

    private static short[] buildToneBuffer(int sampleRate, String tone, double volumeScale) {
        double durationSec;
        double[] freqs;
        double[] starts;
        double[] durations;
        double decayRate;
        boolean triangle = false;

        if ("dawn".equals(tone)) {
            durationSec = 2.2;
            freqs = new double[]{293.66, 440.0, 554.37, 659.25};
            starts = new double[]{0.02, 0.35, 0.70, 1.00};
            durations = new double[]{1.40, 1.35, 1.25, 1.15};
            decayRate = 2.9;
            triangle = true;
        } else if ("harp".equals(tone)) {
            durationSec = 1.9;
            freqs = new double[]{659.25, 587.33, 493.88, 392.0, 329.63};
            starts = new double[]{0.02, 0.24, 0.46, 0.68, 0.92};
            durations = new double[]{0.65, 0.65, 0.65, 0.80, 0.95};
            decayRate = 5.6;
        } else if ("pulse".equals(tone)) {
            durationSec = 1.45;
            freqs = new double[]{880.0, 1174.66, 880.0};
            starts = new double[]{0.02, 0.26, 0.56};
            durations = new double[]{0.35, 0.45, 0.55};
            decayRate = 6.8;
        } else {
            durationSec = 1.75;
            freqs = new double[]{523.25, 659.25, 783.99, 1046.5};
            starts = new double[]{0.02, 0.22, 0.42, 0.62};
            durations = new double[]{0.75, 0.75, 0.75, 0.85};
            decayRate = 5.4;
        }

        int totalSamples = (int) (sampleRate * durationSec);
        short[] out = new short[totalSamples];

        for (int i = 0; i < totalSamples; i++) {
            double t = (double) i / sampleRate;
            double mix = 0.0;
            for (int n = 0; n < freqs.length; n++) {
                double local = t - starts[n];
                if (local >= 0.0 && local <= durations[n]) {
                    double env = local < 0.035 ? (local / 0.035) : Math.exp(-decayRate * (local - 0.035));
                    double phase = freqs[n] * local;
                    double wave = (triangle && n == 0)
                        ? (2.0 * Math.abs(2.0 * (phase - Math.floor(phase + 0.5))) - 1.0)
                        : Math.sin(2.0 * Math.PI * phase);
                    mix += wave * env * 0.30 * volumeScale;
                }
            }
            double clamped = Math.max(-0.98, Math.min(0.98, mix));
            out[i] = (short) (clamped * 32767.0);
        }
        return out;
    }

    private void stopMediaAndWakeLock() {
        ringing.set(false);
        if (audioThread != null) {
            audioThread.interrupt();
            audioThread = null;
        }
        if (vibrator != null) {
            try {
                vibrator.cancel();
            } catch (Exception ignored) {}
            vibrator = null;
        }
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (RuntimeException ignored) {}
        }
    }

    private static JSONObject parsePayload(String raw) {
        if (raw == null || raw.isEmpty()) return null;
        try {
            return new JSONObject(raw);
        } catch (JSONException e) {
            return null;
        }
    }

    private static String formatClock(String hhmm, boolean use24h) {
        String[] parts = hhmm.split(":");
        int h = 7;
        int m = 0;
        try {
            if (parts.length >= 1) h = Integer.parseInt(parts[0]) % 24;
            if (parts.length >= 2) m = Integer.parseInt(parts[1]) % 60;
        } catch (NumberFormatException ignored) {}
        String mm = m < 10 ? "0" + m : String.valueOf(m);
        if (use24h) {
            return (h < 10 ? "0" + h : String.valueOf(h)) + ":" + mm;
        }
        int clockH = h % 12 == 0 ? 12 : h % 12;
        return clockH + ":" + mm + (h < 12 ? " AM" : " PM");
    }
}
