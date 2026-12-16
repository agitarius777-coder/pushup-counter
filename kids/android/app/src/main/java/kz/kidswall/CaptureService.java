package kz.kidswall;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.SystemClock;
import android.util.Log;
import android.view.WindowManager;

import java.nio.ByteBuffer;

/**
 * Снимки экрана для управления со стены. Нужны, чтобы отличать руку от того, что меняется на самой картинке
 * (видео, анимации): где экран сам поменялся, движение на камере не считается.
 * Снимаем крошечную копию экрана (256×144) — только яркость по клеткам, ничего не сохраняем и никуда не отправляем.
 */
public class CaptureService extends Service {
    private static final String TAG = "KidsWall";
    static final String EXTRA_CODE = "code", EXTRA_DATA = "data";
    static final int GW = 128;
    private static final String CHANNEL = "wall";
    static volatile CaptureService instance;

    private MediaProjection projection;
    private VirtualDisplay display;
    private ImageReader reader;
    private HandlerThread thread;
    private int gw, gh, cw, ch;
    private int[] lum;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        instance = this;
        startForegroundNow();
        if (intent == null || projection != null) return START_NOT_STICKY;
        int code = intent.getIntExtra(EXTRA_CODE, 0);
        Intent data = intent.getParcelableExtra(EXTRA_DATA);
        try {
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            projection = mpm.getMediaProjection(code, data);
        } catch (Exception e) {
            Log.e(TAG, "getMediaProjection", e);
        }
        if (projection == null) { stopAll(); return START_NOT_STICKY; }
        thread = new HandlerThread("wall-screen");
        thread.start();
        Handler h = new Handler(thread.getLooper());
        projection.registerCallback(new MediaProjection.Callback() {
            @Override
            public void onStop() { stopAll(); }   // запись экрана остановили из системы
        }, h);

        Point sz = new Point();
        ((WindowManager) getSystemService(Context.WINDOW_SERVICE)).getDefaultDisplay().getRealSize(sz);
        int W = Math.max(sz.x, sz.y), H = Math.min(sz.x, sz.y);
        gw = GW; gh = Math.max(8, Math.round(GW * H / (float) W));
        cw = gw * 2; ch = gh * 2;
        lum = new int[gw * gh];
        reader = ImageReader.newInstance(cw, ch, PixelFormat.RGBA_8888, 3);
        reader.setOnImageAvailableListener(new ImageReader.OnImageAvailableListener() {
            @Override
            public void onImageAvailable(ImageReader r) { onFrame(r); }
        }, h);
        try {
            display = projection.createVirtualDisplay("kidswall", cw, ch, 80,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.getSurface(), null, h);
        } catch (Exception e) {
            Log.e(TAG, "createVirtualDisplay", e);
            stopAll();
            return START_NOT_STICKY;
        }
        WallService w = WallService.instance;
        if (w != null) w.startWall(gw, gh);
        return START_NOT_STICKY;
    }

    private void onFrame(ImageReader r) {
        Image img = null;
        try {
            img = r.acquireLatestImage();
            if (img == null) return;
            double t = SystemClock.uptimeMillis();
            Image.Plane p = img.getPlanes()[0];
            ByteBuffer b = p.getBuffer();
            int rs = p.getRowStride(), ps = p.getPixelStride();
            int w = Math.min(img.getWidth(), cw), h = Math.min(img.getHeight(), ch);
            for (int j = 0; j < gh; j++) {
                for (int i = 0; i < gw; i++) {
                    int s = 0, k = 0;
                    for (int dy = 0; dy < 2; dy++) {
                        int y = j * 2 + dy; if (y >= h) continue;
                        for (int dx = 0; dx < 2; dx++) {
                            int x = i * 2 + dx; if (x >= w) continue;
                            int o = y * rs + x * ps;
                            s += (b.get(o) & 255) + (b.get(o + 1) & 255) + (b.get(o + 2) & 255);
                            k += 3;
                        }
                    }
                    lum[j * gw + i] = k > 0 ? s / k : 0;
                }
            }
            WallService ws = WallService.instance;
            if (ws != null) ws.onScreen(lum, t);
        } catch (Exception e) {
            Log.w(TAG, "screen frame", e);
        } finally {
            if (img != null) img.close();
        }
    }

    private void startForegroundNow() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder nb;
        if (Build.VERSION.SDK_INT >= 26) {
            if (nm.getNotificationChannel(CHANNEL) == null)
                nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Управление со стены", NotificationManager.IMPORTANCE_LOW));
            nb = new Notification.Builder(this, CHANNEL);
        } else {
            nb = new Notification.Builder(this);
        }
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = nb.setContentTitle("Волшебная стена")
                .setContentText("Управление со стены включено")
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setContentIntent(pi)
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        else startForeground(1, n);
    }

    void restartWall() {
        WallService w = WallService.instance;
        if (w != null && gw > 0) w.startWall(gw, gh);
    }

    /** Выключить всё: снимки экрана и управление со стены. */
    synchronized void stopAll() {
        WallService w = WallService.instance;
        if (w != null) w.stopWall();
        if (display != null) { display.release(); display = null; }
        if (reader != null) { reader.setOnImageAvailableListener(null, null); reader.close(); reader = null; }
        MediaProjection p = projection;
        projection = null;
        if (p != null) try { p.stop(); } catch (Exception ignored) { }
        if (thread != null) { thread.quitSafely(); thread = null; }
        instance = null;
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (projection != null) stopAll();
        instance = null;
        super.onDestroy();
    }

    static boolean active() { return instance != null && instance.projection != null; }
}
