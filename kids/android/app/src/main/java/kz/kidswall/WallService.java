package kz.kidswall;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.RectF;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;

/**
 * Управление проектором со стены. Служба специальных возможностей (её включают в настройках Android):
 *  - берёт кадры с телефона (IP Webcam) и снимки экрана (CaptureService) → VisionCore → Pointer;
 *  - рисует поверх всех приложений кольцо «подержи руку» и кнопки на краю стены;
 *  - нажимает там, где держали руку (жест касания), и выполняет «Домой» / «Назад» / пауза / стрелки.
 * Пока на экране сама игра, служба молчит: игра видит руки сама.
 */
public class WallService extends AccessibilityService {
    private static final String TAG = "KidsWall";
    static volatile WallService instance;
    static volatile boolean running;
    static volatile boolean appVisible;

    private Handler main;
    private AudioManager audio;
    private WindowManager wm;
    private OverlayView overlay;
    private final Object lock = new Object();
    private VisionCore vision;
    private Pointer pointer;
    private volatile int camGen;
    private volatile String camUrl;
    private volatile long lastFrameAt, lastErrorAt;
    private long seq, seqDone;
    private double lastPtrT;
    private int screenW = 1920, screenH = 1080;
    private boolean dpad = true;
    private float[][] appliedCorners;

    @Override
    protected void onServiceConnected() {
        instance = this;
        main = new Handler(Looper.getMainLooper());
        wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        CaptureService c = CaptureService.instance;
        if (c != null && CaptureService.active()) c.restartWall();   // службу перезапустили, а снимки экрана идут
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) { }

    @Override
    public void onInterrupt() { }

    @Override
    public boolean onUnbind(Intent intent) {
        stopWall();
        CaptureService c = CaptureService.instance;
        if (c != null) c.stopAll();
        instance = null;
        return super.onUnbind(intent);
    }

    // ---------------- включение / выключение ----------------

    /** Вызывает CaptureService, когда снимки экрана пошли. gw×gh — размер сетки. */
    void startWall(int gw, int gh) {
        stopWall();
        JSONObject s = settings(this);
        String url = normUrl(s.optString("ipAddr", ""));
        float[][] corners = corners(s);
        if (url == null || corners == null) { Log.w(TAG, "нет камеры или калибровки"); return; }
        Point sz = new Point();
        wm.getDefaultDisplay().getRealSize(sz);
        screenW = Math.max(sz.x, sz.y); screenH = Math.min(sz.x, sz.y);
        VisionCore v = new VisionCore(gw, gh);
        v.setCorners(corners);
        appliedCorners = corners;
        v.sens = s.optInt("sens", 6);
        v.marginMin = s.optInt("margin", 70);
        v.latency = Math.max(80, s.optDouble("latency", 250));
        Pointer p = new Pointer();
        p.aspect = screenW / (double) screenH;
        p.dwell = s.optDouble("wallDwell", 1.0);
        dpad = s.optBoolean("wallDpad", true);
        layoutButtons(p);
        synchronized (lock) { vision = v; pointer = p; seq = seqDone = 0; lastPtrT = 0; }
        camUrl = url;
        running = true;
        final int gen = ++camGen;
        for (int i = 0; i < 2; i++) {   // два запроса сразу — кадры идут чаще
            Thread t = new Thread(new Runnable() { @Override public void run() { camLoop(gen); } }, "wall-cam-" + i);
            t.setDaemon(true);
            t.start();
        }
        showOverlay();
    }

    /** Игра сохранила настройки (перекалибровали, сменили адрес телефона) — применяем на ходу. */
    void applySettings() {
        if (!running) return;
        JSONObject s = settings(this);
        String url = normUrl(s.optString("ipAddr", ""));
        float[][] c = corners(s);
        if (url != null) camUrl = url;
        synchronized (lock) {
            if (vision == null) return;
            if (c != null && !Arrays.deepEquals(c, appliedCorners)) { vision.setCorners(c); appliedCorners = c; }
            vision.sens = s.optInt("sens", 6);
            vision.marginMin = s.optInt("margin", 70);
        }
    }

    void stopWall() {
        running = false;
        camGen++;
        synchronized (lock) { vision = null; pointer = null; }
        if (main != null) main.post(new Runnable() { @Override public void run() { hideOverlay(); } });
    }

    static void setAppVisible(boolean visible) {
        appVisible = visible;
        final WallService w = instance;
        if (w == null || w.main == null) return;
        w.main.post(new Runnable() {
            @Override public void run() {
                if (w.overlay != null) w.overlay.setVisibility(appVisible || !running ? View.GONE : View.VISIBLE);
                synchronized (w.lock) { if (w.pointer != null) w.pointer.reset(w.vision); if (w.vision != null) w.vision.resetCamera(); }
            }
        });
    }

    // ---------------- кнопки на краю стены ----------------

    private void layoutButtons(Pointer p) {
        p.buttons.clear();
        float r = 0.03f, k = (float) p.aspect;     // радиус — доли ширины; по высоте он в aspect раз больше
        p.buttons.add(new Pointer.Button("home", 0.045f, 0.14f, r));
        p.buttons.add(new Pointer.Button("back", 0.045f, 0.14f + 2.7f * r * k, r));
        p.buttons.add(new Pointer.Button("play", 0.045f, 0.14f + 5.4f * r * k, r));
        if (dpad) {
            float cx = 0.885f, cy = 0.74f, d = 2.6f * r;
            p.buttons.add(new Pointer.Button("ok", cx, cy, r));
            p.buttons.add(new Pointer.Button("up", cx, cy - d * k, r));
            p.buttons.add(new Pointer.Button("down", cx, cy + d * k, r));
            p.buttons.add(new Pointer.Button("left", cx - d, cy, r));
            p.buttons.add(new Pointer.Button("right", cx + d, cy, r));
        }
    }

    // ---------------- кадры ----------------

    void onScreen(int[] lum, double t) {
        VisionCore v = vision;
        if (v != null && running) v.addScreen(lum, t);
    }

    private void camLoop(int gen) {
        while (running && camGen == gen) {
            if (appVisible) { sleep(300); continue; }
            long s;
            synchronized (lock) { s = ++seq; }
            try {
                byte[] jpg = httpGet(camUrl);
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(jpg, 0, jpg.length, o);
                int sample = 1;
                while (o.outWidth / (sample * 2) >= 320) sample *= 2;
                BitmapFactory.Options o2 = new BitmapFactory.Options();
                o2.inSampleSize = sample;
                o2.inPreferredConfig = Bitmap.Config.ARGB_8888;
                Bitmap b = BitmapFactory.decodeByteArray(jpg, 0, jpg.length, o2);
                if (b == null) throw new Exception("кадр не читается");
                int w = b.getWidth(), h = b.getHeight();
                int[] px = new int[w * h];
                b.getPixels(px, 0, w, 0, 0, w, h);
                b.recycle();
                double now = SystemClock.uptimeMillis();
                lastFrameAt = (long) now;
                synchronized (lock) {
                    if (s < seqDone || vision == null || appVisible) continue;   // кадр устарел — пришёл более новый
                    seqDone = s;
                    if (vision.addCamera(px, w, h, now)) {
                        double t = now / 1000.0, dt = lastPtrT > 0 ? t - lastPtrT : 0.05;
                        lastPtrT = t;
                        // без снимков экрана видео не отличить от руки: пока играет звук — только кнопки на краю
                        pointer.freeTaps = vision.screenFeed || !audio.isMusicActive();
                        pointer.update(vision, t, dt, actions);
                    }
                }
                OverlayView ov = overlay;
                if (ov != null) ov.postInvalidateIfChanged();
            } catch (Exception e) {
                lastErrorAt = SystemClock.uptimeMillis();
                OverlayView ov = overlay;
                if (ov != null) ov.postInvalidate();
                sleep(500);
            }
        }
    }

    private static byte[] httpGet(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(3000);
            c.setReadTimeout(5000);
            c.setUseCaches(false);
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            InputStream in = c.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream(128 * 1024);
            byte[] buf = new byte[16 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > (8 << 20)) throw new Exception("слишком большой кадр");
            }
            in.close();
            return out.toByteArray();
        } finally {
            c.disconnect();
        }
    }

    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { } }

    // ---------------- действия ----------------

    private final Pointer.Actions actions = new Pointer.Actions() {
        @Override
        public void tap(final float x, final float y) {
            main.post(new Runnable() { @Override public void run() { doTap(x * screenW, y * screenH); } });
        }

        @Override
        public void button(final String id) {
            main.post(new Runnable() { @Override public void run() { doButton(id); } });
        }
    };

    private void doTap(float x, float y) {
        Path path = new Path();
        path.moveTo(x, y);
        GestureDescription g = new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(path, 0, 60)).build();
        dispatchGesture(g, null, null);
    }

    private void doButton(String id) {
        switch (id) {
            case "home": {
                Intent i = new Intent(this, MainActivity.class);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
                startActivity(i);
                break;
            }
            case "back": performGlobalAction(GLOBAL_ACTION_BACK); break;
            case "play": {
                AudioManager am = audio;
                long t = SystemClock.uptimeMillis();
                am.dispatchMediaKeyEvent(new KeyEvent(t, t, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, 0));
                am.dispatchMediaKeyEvent(new KeyEvent(t, t, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, 0));
                break;
            }
            case "up": dpad(GLOBAL_ACTION_DPAD_UP, View.FOCUS_UP); break;
            case "down": dpad(GLOBAL_ACTION_DPAD_DOWN, View.FOCUS_DOWN); break;
            case "left": dpad(GLOBAL_ACTION_DPAD_LEFT, View.FOCUS_LEFT); break;
            case "right": dpad(GLOBAL_ACTION_DPAD_RIGHT, View.FOCUS_RIGHT); break;
            case "ok": dpad(GLOBAL_ACTION_DPAD_CENTER, 0); break;
        }
    }

    /**
     * Стрелки и OK. С Android 13 у служб есть настоящие «стрелки пульта» (GLOBAL_ACTION_DPAD_*).
     * На старых версиях двигаем фокус сами через дерево элементов экрана (работает не во всех приложениях).
     */
    private void dpad(int globalAction, int dir) {
        if (Build.VERSION.SDK_INT >= 33) { performGlobalAction(globalAction); return; }
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return;
        AccessibilityNodeInfo f = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (dir == 0) {
            if (f != null) {
                AccessibilityNodeInfo n = f;
                while (n != null && !n.isClickable()) n = n.getParent();
                (n != null ? n : f).performAction(AccessibilityNodeInfo.ACTION_CLICK);
            }
            return;
        }
        if (f == null) { root.performAction(AccessibilityNodeInfo.ACTION_FOCUS); return; }
        AccessibilityNodeInfo next = f.focusSearch(dir);
        if (next != null) next.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
    }

    // ---------------- рисование поверх всех приложений ----------------

    private void showOverlay() {
        main.post(new Runnable() {
            @Override
            public void run() {
                if (overlay == null) {
                    overlay = new OverlayView(WallService.this);
                    WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                                    | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                            PixelFormat.TRANSLUCENT);
                    try {
                        wm.addView(overlay, lp);
                    } catch (Exception e) {
                        Log.e(TAG, "overlay", e);
                        overlay = null;
                        return;
                    }
                }
                overlay.setVisibility(appVisible ? View.GONE : View.VISIBLE);
                overlay.invalidate();
            }
        });
    }

    private void hideOverlay() {
        if (overlay != null) {
            try { wm.removeView(overlay); } catch (Exception ignored) { }
            overlay = null;
        }
    }

    private static final String[] ICONS = {"home", "🏠", "back", "↩", "play", "⏯", "ok", "OK", "up", "▲", "down", "▼", "left", "◀", "right", "▶"};

    /** Кольцо «подержи руку» и кнопки. Внутри круга, где следим за рукой, ничего не меняется — иначе маска закрыла бы руку. */
    final class OverlayView extends View {
        private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), stroke = new Paint(Paint.ANTI_ALIAS_FLAG), txt = new Paint(Paint.ANTI_ALIAS_FLAG);
        private String drawnKey = "";

        OverlayView(Context c) {
            super(c);
            stroke.setStyle(Paint.Style.STROKE);
            stroke.setStrokeCap(Paint.Cap.ROUND);
            txt.setTextAlign(Paint.Align.CENTER);
            txt.setFakeBoldText(true);
        }

        /** Перерисовываем, только когда что-то видимое поменялось: неподвижная картинка не мешает видеть руку. */
        void postInvalidateIfChanged() {
            Pointer p = pointer;
            if (p == null) return;
            double t = SystemClock.uptimeMillis() / 1000.0;
            boolean ripple = t - p.firedAt < 0.5;
            String key = p.active + ":" + Math.round(p.progress * 24) + ":" + (p.btn != null ? p.btn.id : "") + ":" + Math.round(p.ax * 200) + "," + Math.round(p.ay * 200)
                    + ":" + (ripple ? Math.round((t - p.firedAt) * 20) : -1) + ":" + camOk();
            if (!key.equals(drawnKey)) { drawnKey = key; postInvalidate(); }
            if (ripple) postInvalidateDelayed(50);
        }

        private boolean camOk() { return SystemClock.uptimeMillis() - lastFrameAt < 3000; }

        @Override
        protected void onDraw(Canvas c) {
            Pointer p = pointer;
            if (p == null || appVisible) return;
            float W = getWidth(), H = getHeight();
            // кнопки
            for (Pointer.Button b : p.buttons) {
                float x = b.x * W, y = b.y * H, r = b.r * W;
                // кнопка непрозрачная: под ней ничего не меняется, и камера видит даже неподвижную ладонь
                fill.setColor(Color.WHITE);
                c.drawCircle(x, y, r, fill);
                String label = b.id;
                for (int i = 0; i < ICONS.length; i += 2) if (ICONS[i].equals(b.id)) label = ICONS[i + 1];
                boolean arrow = label.length() == 1 && "▲▼◀▶".contains(label) || label.equals("OK");
                txt.setColor(arrow ? Color.rgb(70, 60, 200) : Color.BLACK);
                txt.setTextSize(r * (arrow ? 0.9f : 1.1f));
                c.drawText(label, x, y + txt.getTextSize() * 0.36f, txt);
                if (p.active && p.btn == b && p.progress > 0.03) {
                    stroke.setColor(Color.rgb(255, 211, 77));
                    stroke.setStrokeWidth(r * 0.22f);
                    float rr = r * 1.5f;
                    c.drawArc(new RectF(x - rr, y - rr, x + rr, y + rr), -90, (float) (360 * p.progress), false, stroke);
                }
            }
            // кольцо вокруг руки
            if (p.active && p.btn == null && p.progress > 0.06) {
                float x = p.ax * W, y = p.ay * H, rr = p.R * 1.6f * W;
                stroke.setStrokeWidth(W * 0.006f);
                stroke.setColor(Color.argb(150, 255, 255, 255));
                c.drawCircle(x, y, rr, stroke);
                stroke.setStrokeWidth(W * 0.011f);
                stroke.setColor(Color.rgb(255, 211, 77));
                c.drawArc(new RectF(x - rr, y - rr, x + rr, y + rr), -90, (float) (360 * p.progress), false, stroke);
            }
            // «нажалось»: расходящийся круг снаружи
            double t = SystemClock.uptimeMillis() / 1000.0, age = t - p.firedAt;
            if (age >= 0 && age < 0.5) {
                float x = p.firedX * W, y = p.firedY * H, rr = (float) (p.R * 1.6f * W * (1 + age * 1.6));
                stroke.setStrokeWidth(W * 0.008f);
                stroke.setColor(Color.argb((int) (255 * (1 - age / 0.5)), 255, 255, 255));
                c.drawCircle(x, y, rr, stroke);
            }
            // камера телефона не отвечает
            if (!camOk()) {
                fill.setColor(Color.argb(200, 200, 40, 40));
                float r = W * 0.012f;
                c.drawCircle(W - r * 2, r * 2, r, fill);
                txt.setColor(Color.WHITE);
                txt.setTextSize(W * 0.016f);
                txt.setTextAlign(Paint.Align.RIGHT);
                c.drawText("📱 камера телефона не отвечает", W - r * 4, r * 2 + txt.getTextSize() * 0.35f, txt);
                txt.setTextAlign(Paint.Align.CENTER);
            }
        }
    }

    // ---------------- настройки (их сохраняет игра) ----------------

    static JSONObject settings(Context c) {
        SharedPreferences p = c.getSharedPreferences("kidswall", Context.MODE_PRIVATE);
        try { return new JSONObject(p.getString("settings", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static float[][] corners(JSONObject s) {
        JSONArray a = s.optJSONArray("corners");
        if (a == null || a.length() != 4) return null;
        float[][] c = new float[4][2];
        for (int i = 0; i < 4; i++) {
            JSONArray p = a.optJSONArray(i);
            if (p == null || p.length() < 2) return null;
            c[i][0] = (float) p.optDouble(0); c[i][1] = (float) p.optDouble(1);
        }
        return c;
    }

    /** Адрес IP Webcam → снимок: «192.168.1.5:8080» → http://192.168.1.5:8080/shot.jpg (как в игре). */
    static String normUrl(String a) {
        a = a == null ? "" : a.trim().replaceAll("\\s+", "");
        if (a.isEmpty()) return null;
        if (!a.matches("(?i)^https?://.*")) a = "http://" + a;
        try {
            URL u = new URL(a);
            String path = u.getPath();
            if (path == null || path.isEmpty() || path.equals("/") || path.matches("(?i)/(video|videofeed|mjpegfeed)")) path = "/shot.jpg";
            return new URL(u.getProtocol(), u.getHost(), u.getPort(), path + (u.getQuery() != null ? "?" + u.getQuery() : "")).toString();
        } catch (Exception e) {
            return null;
        }
    }
}
