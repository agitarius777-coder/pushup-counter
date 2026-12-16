package kz.kidswall;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.media.projection.MediaProjectionManager;
import android.provider.Settings;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * «Волшебная стена» для Android-проектора: игра (kids/index.html) во весь экран внутри WebView.
 *
 * Что добавляет приложение к веб-версии:
 *  - доступ к камере (USB-камера, если Android проектора её поддерживает);
 *  - голос через синтезатор речи Android (в WebView нет speechSynthesis);
 *  - кадры с телефона по Wi-Fi (приложение IP Webcam) — если проектор не работает с USB-камерами;
 *  - кнопки пульта «Назад» и «Меню», экран не гаснет;
 *  - плитка «Приложения» (YouTube и др.) и управление проектором со стены во всех приложениях
 *    (WallService — служба специальных возможностей, CaptureService — снимки экрана).
 *
 * Страница открывается с адреса https://appassets.androidplatform.net/ — файлы отдаёт само приложение
 * (так у страницы «безопасный» адрес, без которого браузер не даёт камеру, и сохраняются настройки).
 */
public class MainActivity extends Activity {
    private static final String TAG = "KidsWall";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";
    private static final int REQ_CAMERA = 1, REQ_CAPTURE = 2;

    private WebView web;
    private TextToSpeech tts;
    private volatile boolean ttsReady, ttsRussian;
    private int utterance;
    private PermissionRequest pendingRequest;
    private boolean wasStopped;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        setContentView(web);
        hideSystemUi();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);   // крупный шрифт в настройках проектора не ломает вёрстку

        web.addJavascriptInterface(new Bridge(), "KidsWall");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                return HOST.equals(u.getHost()) ? serve(u) : null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOST.equals(request.getUrl().getHost());   // никуда не уходим со своей страницы
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !HOST.equals(Uri.parse(url).getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() { handlePermission(request); }
                });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingRequest == request) pendingRequest = null;
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.d(TAG, m.message() + " (" + m.lineNumber() + ")");
                return true;
            }
        });

        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status != TextToSpeech.SUCCESS || tts == null) return;
                int r = tts.setLanguage(new Locale("ru", "RU"));
                ttsRussian = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
                ttsReady = true;
            }
        });

        web.loadUrl(START_URL);
        web.requestFocus();
    }

    // ---------- Камера: страница просит камеру → спрашиваем разрешение Android → отдаём ----------

    private void handlePermission(PermissionRequest request) {
        boolean video = false;
        for (String r : request.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) video = true;
        if (!video || !HOST.equals(request.getOrigin().getHost())) {
            request.deny();
            return;
        }
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            if (pendingRequest != null) pendingRequest.deny();
            pendingRequest = request;
            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA);
        } else {
            request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        if (requestCode != REQ_CAMERA || pendingRequest == null) return;
        PermissionRequest r = pendingRequest;
        pendingRequest = null;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else r.deny();
    }

    // ---------- Файлы страницы и кадры с телефона ----------

    private WebResourceResponse serve(Uri u) {
        String path = u.getPath();
        if (path == null || path.isEmpty() || path.equals("/")) path = "/index.html";
        if (path.equals("/ipcam")) return proxyCamera(u.getQueryParameter("u"));
        if (path.equals("/appicon")) return appIcon(u.getQueryParameter("pkg"));
        String name = path.substring(1);
        if (name.contains("..")) return error(404, "Not Found");
        try {
            return response(mimeOf(name), getAssets().open(name));
        } catch (IOException e) {
            return error(404, "Not Found");
        }
    }

    /** Снимок с телефона (IP Webcam, например http://192.168.1.5:8080/shot.jpg) — отдаём странице как свой файл. */
    private WebResourceResponse proxyCamera(String target) {
        if (target == null || !(target.startsWith("http://") || target.startsWith("https://"))) return error(400, "Bad Request");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(target).openConnection();
            c.setConnectTimeout(3000);
            c.setReadTimeout(5000);
            c.setUseCaches(false);
            if (c.getResponseCode() != 200) return error(502, "Bad Gateway");
            String type = c.getContentType();
            type = type != null && type.startsWith("image/") ? type.split(";")[0].trim() : "image/jpeg";
            byte[] data = readAll(c.getInputStream(), 8 << 20);
            return response(type, new ByteArrayInputStream(data));
        } catch (Exception e) {
            return error(504, "Gateway Timeout");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** Картинка приложения для плитки: широкий баннер Android TV, если есть, иначе значок. */
    private WebResourceResponse appIcon(String pkg) {
        if (pkg == null) return error(400, "Bad Request");
        try {
            PackageManager pm = getPackageManager();
            Drawable d = null;
            Intent tv = pm.getLeanbackLaunchIntentForPackage(pkg);
            if (tv != null && tv.getComponent() != null) {
                try { d = pm.getActivityBanner(tv.getComponent()); } catch (Exception ignored) { }
            }
            if (d == null) d = pm.getApplicationBanner(pkg);
            boolean banner = d != null;
            if (d == null) d = pm.getApplicationIcon(pkg);
            int w = banner ? 320 : 192, h = banner ? 180 : 192;
            if (d instanceof BitmapDrawable && ((BitmapDrawable) d).getBitmap() != null) {
                Bitmap src = ((BitmapDrawable) d).getBitmap();
                if (banner) { w = Math.min(640, src.getWidth()); h = Math.max(1, Math.round(w * src.getHeight() / (float) src.getWidth())); }
            }
            Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(b);
            d.setBounds(0, 0, w, h);
            d.draw(c);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
            b.recycle();
            Map<String, String> hd = new HashMap<>();
            hd.put("Cache-Control", "max-age=3600");
            hd.put("X-Banner", banner ? "1" : "0");
            return new WebResourceResponse("image/png", null, 200, "OK", hd, new ByteArrayInputStream(out.toByteArray()));
        } catch (Exception e) {
            return error(404, "Not Found");
        }
    }

    /** Приложения, которые можно открыть с плитки (без настроек и без самой игры). YouTube — первым. */
    private String appsJson() {
        PackageManager pm = getPackageManager();
        Map<String, String> found = new LinkedHashMap<>();
        Map<String, Boolean> tvApp = new HashMap<>();
        String[] cats = {Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER};
        for (String cat : cats) {
            Intent q = new Intent(Intent.ACTION_MAIN).addCategory(cat);
            List<ResolveInfo> list;
            try { list = pm.queryIntentActivities(q, 0); } catch (Exception e) { continue; }
            for (ResolveInfo r : list) {
                String pkg = r.activityInfo.packageName;
                if (found.containsKey(pkg) || pkg.equals(getPackageName()) || isHidden(pkg)) continue;
                CharSequence l = r.loadLabel(pm);
                found.put(pkg, l != null ? l.toString() : pkg);
                tvApp.put(pkg, cat.equals(Intent.CATEGORY_LEANBACK_LAUNCHER));
            }
        }
        List<String> keys = new ArrayList<>(found.keySet());
        final Map<String, String> labels = found;
        Collections.sort(keys, new Comparator<String>() {
            @Override
            public int compare(String a, String b) {
                int ra = rank(a), rb = rank(b);
                if (ra != rb) return ra - rb;
                return labels.get(a).compareToIgnoreCase(labels.get(b));
            }
        });
        JSONArray arr = new JSONArray();
        try {
            for (String k : keys) arr.put(new JSONObject().put("pkg", k).put("label", found.get(k)).put("tv", tvApp.get(k)));
        } catch (Exception ignored) {
        }
        return arr.toString();
    }

    private static int rank(String pkg) {
        String p = pkg.toLowerCase(Locale.ROOT);
        if (p.contains("youtube.tv") || p.equals("com.google.android.youtube")) return 0;
        if (p.contains("youtube")) return 1;
        return 2;
    }

    private static boolean isHidden(String pkg) {
        String p = pkg.toLowerCase(Locale.ROOT);
        return p.contains("settings") || p.equals("com.android.vending") || p.contains("packageinstaller") || p.contains("launcher")
                || p.contains("tvlauncher") || p.contains("setupwizard") || p.contains("factory");
    }

    private boolean launch(String pkg) {
        PackageManager pm = getPackageManager();
        Intent i = null;
        try { i = pm.getLeanbackLaunchIntentForPackage(pkg); } catch (Exception ignored) { }
        if (i == null) i = pm.getLaunchIntentForPackage(pkg);
        if (i == null) return false;
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(i); return true; } catch (Exception e) { return false; }
    }

    // ---------- Управление со стены ----------

    private boolean wallEnabledInSettings() {
        if (WallService.instance != null) return true;
        String s = Settings.Secure.getString(getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (s == null) return false;
        ComponentName me = new ComponentName(this, WallService.class);
        for (String part : s.split(":")) if (me.equals(ComponentName.unflattenFromString(part))) return true;
        return false;
    }

    private String wallStatus() {
        JSONObject o = new JSONObject();
        try {
            o.put("enabled", wallEnabledInSettings());
            o.put("connected", WallService.instance != null);
            o.put("running", WallService.running);
            o.put("capture", CaptureService.active());
            o.put("noCapture", WallService.running && !CaptureService.active());
            o.put("dpad", Build.VERSION.SDK_INT >= 33);
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("android", Build.VERSION.RELEASE);
        } catch (Exception ignored) {
        }
        return o.toString();
    }

    private void wallStart(boolean withoutCapture) {
        if (WallService.instance == null) { showAccessibilityHelp(); return; }
        if (withoutCapture) {
            WallService.instance.startWall(CaptureService.GW, Math.round(CaptureService.GW * 9 / 16f));
            wallChanged("started");
            return;
        }
        try {
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            startActivityForResult(mpm.createScreenCaptureIntent(), REQ_CAPTURE);
        } catch (Exception e) {
            Log.w(TAG, "screen capture", e);
            wallChanged("noCapture");
        }
    }

    private void wallStop() {
        CaptureService c = CaptureService.instance;
        if (c != null) c.stopAll();
        WallService w = WallService.instance;
        if (w != null) w.stopWall();
        wallChanged("stopped");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQ_CAPTURE) { super.onActivityResult(requestCode, resultCode, data); return; }
        if (resultCode != RESULT_OK || data == null) { wallChanged("declined"); return; }
        Intent svc = new Intent(this, CaptureService.class)
                .putExtra(CaptureService.EXTRA_CODE, resultCode)
                .putExtra(CaptureService.EXTRA_DATA, data);
        try {
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(svc); else startService(svc);
            wallChanged("started");
        } catch (Exception e) {
            Log.e(TAG, "capture service", e);
            wallChanged("noCapture");
        }
    }

    private void wallChanged(String what) {
        js("window.__wallChanged&&window.__wallChanged(" + JSONObject.quote(what) + ")");
    }

    /** Служба выключена — объясняем, где её включить, и открываем «Специальные возможности». */
    private void showAccessibilityHelp() {
        String msg = "Чтобы дети могли нажимать на стене в любых приложениях, включите службу «Волшебная стена — управление со стены»:\n\n"
                + "Настройки → Специальные возможности → «Волшебная стена…» → Включить.\n\n"
                + "Потом вернитесь сюда и нажмите «Включить» ещё раз."
                + (Build.VERSION.SDK_INT >= 33 ? "\n\nЕсли пункт серый и не включается: Настройки → Приложения → Волшебная стена → ⋮ → «Разрешить настройки с ограниченным доступом», затем снова Специальные возможности." : "");
        new AlertDialog.Builder(this)
                .setTitle("🖐 Управление со стены")
                .setMessage(msg)
                .setPositiveButton("Открыть настройки", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) { openAccessibilitySettings(); }
                })
                .setNegativeButton("Отмена", null)
                .show();
    }

    private void openAccessibilitySettings() {
        try {
            startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) {
            try { startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
        }
    }

    private static byte[] readAll(InputStream in, int limit) throws IOException {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream(64 * 1024);
            byte[] buf = new byte[16 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > limit) throw new IOException("too big");
            }
            return out.toByteArray();
        } finally {
            in.close();
        }
    }

    private static String mimeOf(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        if (n.endsWith(".html")) return "text/html";
        if (n.endsWith(".js")) return "text/javascript";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".svg")) return "image/svg+xml";
        if (n.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    private static WebResourceResponse response(String mime, InputStream in) {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-store");
        return new WebResourceResponse(mime, mime.startsWith("text/") ? "utf-8" : null, 200, "OK", h, in);
    }

    private static WebResourceResponse error(int code, String reason) {
        return new WebResourceResponse("text/plain", "utf-8", code, reason, new HashMap<String, String>(),
                new ByteArrayInputStream(reason.getBytes()));
    }

    // ---------- Мост для страницы: window.KidsWall ----------

    public class Bridge {
        @JavascriptInterface
        public boolean speak(String text, float rate, float pitch, float volume, boolean flush) {
            if (!ttsReady || tts == null) return false;
            tts.setSpeechRate(rate);
            tts.setPitch(pitch);
            Bundle p = new Bundle();
            p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume);
            tts.speak(text, flush ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, p, "kw" + (++utterance));
            return true;
        }

        @JavascriptInterface
        public String ttsInfo() {
            return "{\"ready\":" + ttsReady + ",\"ru\":" + ttsRussian + "}";
        }

        @JavascriptInterface
        public void openTtsSettings() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivity(new Intent("com.android.settings.TTS_SETTINGS"));
                    } catch (ActivityNotFoundException e) {
                        try {
                            startActivity(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA));
                        } catch (ActivityNotFoundException ignored) {
                        }
                    }
                }
            });
        }

        /** Что видит Android: камеры Camera2 и USB-устройства класса «видео» — чтобы объяснить, почему нет камеры. */
        @JavascriptInterface
        public String cameraInfo() {
            JSONObject o = new JSONObject();
            try {
                JSONArray cams = new JSONArray();
                try {
                    CameraManager cm = (CameraManager) getSystemService(Context.CAMERA_SERVICE);
                    for (String id : cm.getCameraIdList()) {
                        Integer f = cm.getCameraCharacteristics(id).get(CameraCharacteristics.LENS_FACING);
                        cams.put(id + ":" + (f == null ? "?" : f == 0 ? "front" : f == 1 ? "back" : "external"));
                    }
                } catch (Exception e) {
                    o.put("cameraError", e.toString());
                }
                JSONArray usb = new JSONArray();
                try {
                    UsbManager um = (UsbManager) getSystemService(Context.USB_SERVICE);
                    if (um != null) for (UsbDevice d : um.getDeviceList().values()) {
                        boolean video = d.getDeviceClass() == UsbConstants.USB_CLASS_VIDEO;
                        for (int i = 0; i < d.getInterfaceCount(); i++)
                            if (d.getInterface(i).getInterfaceClass() == UsbConstants.USB_CLASS_VIDEO) video = true;
                        if (!video) continue;
                        String name = null;
                        try { name = d.getProductName(); } catch (Exception ignored) { }
                        usb.put(name != null && !name.trim().isEmpty() ? name.trim() : "USB-камера");
                    }
                } catch (Exception e) {
                    o.put("usbError", e.toString());
                }
                o.put("cameras", cams);
                o.put("usbVideo", usb);
                o.put("externalCameraFeature", getPackageManager().hasSystemFeature("android.hardware.camera.external"));
                o.put("android", Build.VERSION.RELEASE);
                o.put("model", Build.MANUFACTURER + " " + Build.MODEL);
            } catch (Exception ignored) {
            }
            return o.toString();
        }

        /** Настройки игры (адрес телефона, углы, чувствительность) — их читает служба управления со стены. */
        @JavascriptInterface
        public void saveSettings(String json) {
            getSharedPreferences("kidswall", Context.MODE_PRIVATE).edit().putString("settings", json).apply();
            WallService w = WallService.instance;
            if (w != null) w.applySettings();
        }

        @JavascriptInterface
        public String apps() { return appsJson(); }

        @JavascriptInterface
        public boolean launch(final String pkg) {
            if (getPackageManager().getLaunchIntentForPackage(pkg) == null && getPackageManager().getLeanbackLaunchIntentForPackage(pkg) == null) return false;
            runOnUiThread(new Runnable() { @Override public void run() { MainActivity.this.launch(pkg); } });
            return true;
        }

        @JavascriptInterface
        public String wallStatus() { return MainActivity.this.wallStatus(); }

        @JavascriptInterface
        public void wallStart(final boolean withoutCapture) {
            runOnUiThread(new Runnable() { @Override public void run() { MainActivity.this.wallStart(withoutCapture); } });
        }

        @JavascriptInterface
        public void wallStop() {
            runOnUiThread(new Runnable() { @Override public void run() { MainActivity.this.wallStop(); } });
        }

        @JavascriptInterface
        public void openAccessibility() {
            runOnUiThread(new Runnable() { @Override public void run() { openAccessibilitySettings(); } });
        }

        @JavascriptInterface
        public void exit() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() { finish(); }
            });
        }
    }

    // ---------- Пульт ----------

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (k == KeyEvent.KEYCODE_BACK) {
            // «Назад» решает страница: закрыть панель, выйти в меню… На приветствии — закрываем приложение
            if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled()) {
                web.evaluateJavascript("(function(){try{return window.__wallBack?!!window.__wallBack():false}catch(e){return false}})()",
                        new ValueCallback<String>() {
                            @Override
                            public void onReceiveValue(String v) {
                                if (!"true".equals(v)) finish();
                            }
                        });
            }
            return true;
        }
        if (k == KeyEvent.KEYCODE_MENU) {
            if (e.getAction() == KeyEvent.ACTION_UP) js("window.__wallMenu&&window.__wallMenu()");
            return true;
        }
        return super.dispatchKeyEvent(e);   // стрелки и OK получает сама страница
    }

    private void js(String code) {
        if (web != null) web.evaluateJavascript(code, null);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    // ---------- Свернули — отпускаем камеру, вернулись — включаем снова ----------

    @Override
    protected void onStart() {
        super.onStart();
        WallService.setAppVisible(true);
        js("window.__wallChanged&&window.__wallChanged('resume')");
        if (web != null) web.onResume();
        if (wasStopped) js("window.__wallResume&&window.__wallResume()");
        wasStopped = false;
    }

    @Override
    protected void onStop() {
        js("window.__wallPause&&window.__wallPause()");
        if (web != null) web.onPause();
        wasStopped = true;
        WallService.setAppVisible(false);
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { tts.shutdown(); tts = null; }
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
