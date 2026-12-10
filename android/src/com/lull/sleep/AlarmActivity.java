package com.lull.sleep;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONException;
import org.json.JSONObject;

public final class AlarmActivity extends Activity {
    private TextView timeView;
    private TextView labelView;
    private Button snoozeBtn;

    private final BroadcastReceiver stateReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (AlarmStore.getActiveRinging(context) == null) {
                finish();
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        getWindow().addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON |
            WindowManager.LayoutParams.FLAG_ALLOW_LOCK_WHILE_SCREEN_ON
        );

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(Color.parseColor("#1E1F36"));
        int pad = dp(28);
        root.setPadding(pad, dp(72), pad, dp(48));

        View orb = new View(this);
        GradientDrawable orbBg = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[]{Color.parseColor("#677CE0"), Color.parseColor("#9B72DF"), Color.parseColor("#DFA56A")}
        );
        orbBg.setShape(GradientDrawable.OVAL);
        orb.setBackground(orbBg);
        LinearLayout.LayoutParams orbLp = new LinearLayout.LayoutParams(dp(96), dp(96));
        orbLp.bottomMargin = dp(36);
        root.addView(orb, orbLp);

        timeView = new TextView(this);
        timeView.setTextColor(Color.parseColor("#ECE8DF"));
        timeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 56);
        timeView.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        timeView.setGravity(Gravity.CENTER);
        root.addView(timeView);

        labelView = new TextView(this);
        labelView.setTextColor(Color.parseColor("#A4A8C2"));
        labelView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        labelView.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams labelLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        labelLp.topMargin = dp(12);
        root.addView(labelView, labelLp);

        View spacer = new View(this);
        LinearLayout.LayoutParams spacerLp = new LinearLayout.LayoutParams(0, 0, 1.0f);
        root.addView(spacer, spacerLp);

        Button stopBtn = new Button(this);
        stopBtn.setText("Stop");
        stopBtn.setAllCaps(false);
        stopBtn.setTextColor(Color.parseColor("#161724"));
        stopBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        stopBtn.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD));
        GradientDrawable stopBg = new GradientDrawable();
        stopBg.setColor(Color.parseColor("#DDD8EA"));
        stopBg.setCornerRadius(dp(999));
        stopBtn.setBackground(stopBg);
        stopBtn.setOnClickListener(v -> {
            Intent i = new Intent(this, AlarmService.class);
            i.setAction(AlarmService.ACTION_STOP);
            startService(i);
            finish();
        });
        LinearLayout.LayoutParams stopLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(60)
        );
        root.addView(stopBtn, stopLp);

        snoozeBtn = new Button(this);
        snoozeBtn.setText("Snooze " + AlarmStore.getSnoozeMinutes(this) + " min");
        snoozeBtn.setAllCaps(false);
        snoozeBtn.setTextColor(Color.parseColor("#F1EDE4"));
        snoozeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        GradientDrawable snoozeBg = new GradientDrawable();
        snoozeBg.setColor(Color.parseColor("#2E304B"));
        snoozeBg.setStroke(dp(1), Color.parseColor("#26FFFFFF"));
        snoozeBg.setCornerRadius(dp(999));
        snoozeBtn.setBackground(snoozeBg);
        snoozeBtn.setOnClickListener(v -> {
            Intent i = new Intent(this, AlarmService.class);
            i.setAction(AlarmService.ACTION_SNOOZE);
            startService(i);
            finish();
        });
        LinearLayout.LayoutParams snoozeLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(54)
        );
        snoozeLp.topMargin = dp(12);
        root.addView(snoozeBtn, snoozeLp);

        setContentView(root);
        bindPayload(getIntent());

        IntentFilter filter = new IntentFilter(LullApp.ACTION_ALARM_STATE_CHANGED);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(stateReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(stateReceiver, filter);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        bindPayload(intent);
    }

    @Override
    protected void onDestroy() {
        try {
            unregisterReceiver(stateReceiver);
        } catch (IllegalArgumentException ignored) {}
        super.onDestroy();
    }

    private void bindPayload(Intent intent) {
        JSONObject payload = null;
        String raw = intent != null ? intent.getStringExtra("payload") : null;
        if (raw != null && !raw.isEmpty()) {
            try {
                payload = new JSONObject(raw);
            } catch (JSONException ignored) {}
        }
        if (payload == null) {
            payload = AlarmStore.getActiveRinging(this);
        }
        String kind = payload != null ? payload.optString("kind", "alarm") : "alarm";
        String label = payload != null ? payload.optString("label", "") : "";
        String time = payload != null ? payload.optString("time", "") : "";
        boolean isAlarm = "alarm".equals(kind);
        boolean use24h = AlarmStore.isUse24Hour(this);

        if (isAlarm && !time.isEmpty()) {
            timeView.setText(formatClock(time, use24h));
        } else {
            timeView.setText("Time's up");
        }
        labelView.setText(!label.isEmpty() ? label : (isAlarm ? "Alarm" : "Timer finished"));
        snoozeBtn.setText("Snooze " + AlarmStore.getSnoozeMinutes(this) + " min");
        snoozeBtn.setVisibility(isAlarm ? View.VISIBLE : View.GONE);
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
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
