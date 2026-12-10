package com.lull.sleep;

import android.Manifest;
import android.animation.ValueAnimator;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;

public final class MainActivity extends Activity {
    private static final String APP_ORIGIN = "https://lull.local";
    private static final int REQ_NOTIF_PERM = 901;

    private FrameLayout rootContainer;
    private WebView webView;

    private final BroadcastReceiver alarmStateReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            pushNativeStateToWeb();
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String initialTheme = AlarmStore.getTheme(this);
        int bgColor = Color.parseColor("dark".equals(initialTheme) ? "#202136" : "#FCFAF6");
        currentBarColor = bgColor;

        rootContainer = new FrameLayout(this);
        rootContainer.setBackgroundColor(bgColor);

        webView = new WebView(this);
        webView.setBackgroundColor(bgColor);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setAllowFileAccess(false);
        ws.setAllowContentAccess(false);

        webView.addJavascriptInterface(new LullNativeInterface(), "LullNative");
        webView.setWebViewClient(new LocalAssetsClient());
        rootContainer.addView(webView, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));
        rootContainer.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                v.setPadding(
                    insets.getSystemWindowInsetLeft(),
                    insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(),
                    insets.getSystemWindowInsetBottom()
                );
            }
            return insets;
        });
        setContentView(rootContainer);
        applySystemBarsTheme(initialTheme);

        webView.loadUrl(APP_ORIGIN + "/");

        IntentFilter filter = new IntentFilter(LullApp.ACTION_ALARM_STATE_CHANGED);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(alarmStateReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(alarmStateReceiver, filter);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            pushNativeStateToWeb();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        try {
            unregisterReceiver(alarmStateReceiver);
        } catch (IllegalArgumentException ignored) {}
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIF_PERM) {
            pushNativeStateToWeb();
        }
    }

    private void pushNativeStateToWeb() {
        if (webView == null) return;
        webView.post(() -> {
            if (webView != null) {
                webView.evaluateJavascript("window.__onNativeAlarmState && window.__onNativeAlarmState()", null);
            }
        });
    }

    private int currentBarColor = Color.parseColor("#FCFAF6");

    private void applySystemBarsTheme(String theme) {
        boolean isDark = "dark".equals(theme);
        int targetColor = Color.parseColor(isDark ? "#202136" : "#FCFAF6");
        final Window window = getWindow();
        window.getDecorView();

        if (currentBarColor != targetColor) {
            final int startColor = currentBarColor;
            ValueAnimator anim = ValueAnimator.ofArgb(startColor, targetColor);
            anim.setDuration(220);
            anim.addUpdateListener(a -> {
                int c = (Integer) a.getAnimatedValue();
                currentBarColor = c;
                window.setStatusBarColor(c);
                window.setNavigationBarColor(c);
                if (rootContainer != null) {
                    rootContainer.setBackgroundColor(c);
                }
            });
            anim.start();
        } else {
            currentBarColor = targetColor;
            window.setStatusBarColor(targetColor);
            window.setNavigationBarColor(targetColor);
            if (rootContainer != null) {
                rootContainer.setBackgroundColor(targetColor);
            }
        }

        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int lightFlags = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(isDark ? 0 : lightFlags, lightFlags);
            }
        } else {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility();
            if (isDark) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            } else {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            decor.setSystemUiVisibility(flags);
        }
    }

    private boolean notificationsAllowed() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        NotificationManager nm = getSystemService(NotificationManager.class);
        return nm == null || nm.areNotificationsEnabled();
    }

    private final class LullNativeInterface {
        @JavascriptInterface
        public void syncAlarms(String alarmsJson) {
            AlarmStore.saveAlarmsJson(MainActivity.this, alarmsJson);
            AlarmScheduler.rescheduleAll(MainActivity.this);
        }

        @JavascriptInterface
        public void syncTimer(long endAtMillis, String label) {
            AlarmStore.saveTimer(MainActivity.this, endAtMillis, label);
            AlarmScheduler.rescheduleAll(MainActivity.this);
        }

        @JavascriptInterface
        public void syncAppSettings(String settingsJson) {
            AlarmStore.saveAppSettings(MainActivity.this, settingsJson);
        }

        @JavascriptInterface
        public void stopRinging() {
            Intent i = new Intent(MainActivity.this, AlarmService.class);
            i.setAction(AlarmService.ACTION_STOP);
            startService(i);
        }

        @JavascriptInterface
        public void snoozeAlarm(long snoozeAtMillis, String payloadJson) {
            AlarmStore.saveSnooze(MainActivity.this, snoozeAtMillis, payloadJson);
            AlarmStore.setActiveRinging(MainActivity.this, null);
            AlarmScheduler.rescheduleAll(MainActivity.this);
            Intent i = new Intent(MainActivity.this, AlarmService.class);
            i.setAction(AlarmService.ACTION_STOP);
            startService(i);
        }

        @JavascriptInterface
        public void setTheme(final String theme) {
            AlarmStore.saveTheme(MainActivity.this, theme);
            runOnUiThread(() -> applySystemBarsTheme(theme));
        }

        @JavascriptInterface
        public String getAlarmStatus() {
            JSONObject obj = new JSONObject();
            try {
                obj.put("isNative", true);
                obj.put("canScheduleExactAlarms", AlarmScheduler.canScheduleExactAlarms(MainActivity.this));
                obj.put("notificationsEnabled", notificationsAllowed());
                obj.put("nextScheduledAt", AlarmStore.getNextScheduledAt(MainActivity.this));
            } catch (JSONException ignored) {}
            return obj.toString();
        }

        @JavascriptInterface
        public String getNativeSyncState() {
            return AlarmStore.consumeSyncState(MainActivity.this).toString();
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            if (Build.VERSION.SDK_INT >= 33) {
                if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    runOnUiThread(() -> requestPermissions(
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        REQ_NOTIF_PERM
                    ));
                }
            }
        }

        @JavascriptInterface
        public void openExactAlarmSettings() {
            if (Build.VERSION.SDK_INT >= 31) {
                runOnUiThread(() -> {
                    Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                    i.setData(Uri.parse("package:" + getPackageName()));
                    try {
                        startActivity(i);
                    } catch (Exception ignored) {}
                });
            }
        }
    }

    private final class LocalAssetsClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String host = uri.getHost();
            if (!"lull.local".equalsIgnoreCase(host)) {
                return new WebResourceResponse(
                    "text/plain",
                    "utf-8",
                    403,
                    "Blocked",
                    null,
                    new ByteArrayInputStream(new byte[0])
                );
            }

            String rawPath = uri.getPath();
            if (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath)) {
                rawPath = "/index.html";
            } else if ("/timer".equals(rawPath) || "/timer/".equals(rawPath)) {
                rawPath = "/timer/index.html";
            } else if ("/unwind".equals(rawPath) || "/unwind/".equals(rawPath)) {
                rawPath = "/unwind/index.html";
            } else if (rawPath.endsWith("/")) {
                rawPath = rawPath + "index.html";
            }

            if (rawPath.contains("..")) {
                return notFound();
            }

            if (rawPath.startsWith("/_next/")) {
                rawPath = "/next_assets/" + rawPath.substring("/_next/".length());
            }

            String assetPath = "web" + rawPath;
            try {
                InputStream stream = getAssets().open(assetPath);
                return new WebResourceResponse(guessMimeType(assetPath), "utf-8", stream);
            } catch (IOException e) {
                // Fallback for clean path without trailing slash
                if (!rawPath.endsWith(".html")) {
                    try {
                        String fallback = "web" + rawPath + "/index.html";
                        return new WebResourceResponse("text/html", "utf-8", getAssets().open(fallback));
                    } catch (IOException ignored) {}
                }
                return notFound();
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            return !"lull.local".equalsIgnoreCase(uri.getHost());
        }

        private WebResourceResponse notFound() {
            return new WebResourceResponse(
                "text/plain",
                "utf-8",
                404,
                "Not Found",
                null,
                new ByteArrayInputStream(new byte[0])
            );
        }

        private String guessMimeType(String path) {
            if (path.endsWith(".html")) return "text/html";
            if (path.endsWith(".js") || path.endsWith(".mjs")) return "application/javascript";
            if (path.endsWith(".css")) return "text/css";
            if (path.endsWith(".woff2")) return "font/woff2";
            if (path.endsWith(".woff")) return "font/woff";
            if (path.endsWith(".svg")) return "image/svg+xml";
            if (path.endsWith(".png")) return "image/png";
            if (path.endsWith(".json")) return "application/json";
            if (path.endsWith(".txt")) return "text/plain";
            return "application/octet-stream";
        }
    }
}
