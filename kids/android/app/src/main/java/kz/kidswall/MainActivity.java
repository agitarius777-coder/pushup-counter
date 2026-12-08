package kz.kidswall;

import android.Manifest;
import android.app.Activity;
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
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * «Волшебная стена» для Android-проектора: игра (kids/index.html) во весь экран внутри WebView.
 *
 * Что добавляет приложение к веб-версии:
 *  - доступ к камере (USB-камера, если Android проектора её поддерживает);
 *  - голос через синтезатор речи Android (в WebView нет speechSynthesis);
 *  - кадры с телефона по Wi-Fi (приложение IP Webcam) — если проектор не работает с USB-камерами;
 *  - кнопки пульта «Назад» и «Меню», экран не гаснет.
 *
 * Страница открывается с адреса https://appassets.androidplatform.net/ — файлы отдаёт само приложение
 * (так у страницы «безопасный» адрес, без которого браузер не даёт камеру, и сохраняются настройки).
 */
public class MainActivity extends Activity {
    private static final String TAG = "KidsWall";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";
    private static final int REQ_CAMERA = 1;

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
        if (web != null) web.onResume();
        if (wasStopped) js("window.__wallResume&&window.__wallResume()");
        wasStopped = false;
    }

    @Override
    protected void onStop() {
        js("window.__wallPause&&window.__wallPause()");
        if (web != null) web.onPause();
        wasStopped = true;
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { tts.shutdown(); tts = null; }
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
