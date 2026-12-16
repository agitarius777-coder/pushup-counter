package kz.kidswall;

import java.util.ArrayList;
import java.util.List;

/**
 * «Подержи руку — нажмётся». Где появилась рука, ставим якорь и рисуем вокруг кольцо;
 * пока рука там, кольцо заполняется; заполнилось — нажимаем. Убрали руку — кольцо гаснет.
 *
 * Кольцо рисуется снаружи от места, где следим за рукой: иначе его анимация закрыла бы руку
 * (там, где картинка меняется сама, движение не считается).
 */
final class Pointer {
    interface Actions {
        void tap(float x, float y);       // доли экрана
        void button(String id);
    }

    static final class Button {
        final String id; final float x, y, r;   // центр (доли экрана), радиус (доли ширины)
        Button(String id, float x, float y, float r) { this.id = id; this.x = x; this.y = y; this.r = r; }
    }

    final List<Button> buttons = new ArrayList<>();
    float R = 0.055f;          // радиус слежения за рукой, доли ширины экрана
    double dwell = 1.0;        // сколько держать руку, с
    double aspect = 16 / 9.0;  // ширина/высота экрана
    /** Можно ли нажимать где угодно (а не только на кнопки). Без снимков экрана служба выключает это, пока играет звук (идёт видео). */
    volatile boolean freeTaps = true;

    // состояние (читает рисование)
    volatile boolean active;
    volatile float ax, ay;
    volatile double progress;      // 0..1
    volatile Button btn;
    volatile double firedAt = -1e9; volatile float firedX, firedY;

    private double charge, lastSeen, bornAt, cooldownUntil;
    private int trustedFor = -1;
    private float sx, sy; private int sn;

    void update(VisionCore v, double now, double dt, Actions act) {
        dt = Math.min(dt, 0.2);
        if (trustedFor != buttons.size()) {   // под кнопками картинка неподвижна — там видна и неподвижная ладонь
            List<float[]> z = new ArrayList<>();
            for (Button b : buttons) z.add(new float[]{b.x, b.y, b.r * 1.15f});
            v.setTrusted(z);
            trustedFor = buttons.size();
        }
        int need = Math.max(6, v.handNeed());
        if (now < cooldownUntil) { reset(v); return; }
        if (active) {
            float r = btn != null ? btn.r * 1.1f : R;
            int k = v.countIn(ax, ay, r);
            boolean present = k >= need;
            if (present) {
                charge += dt; lastSeen = now;
                // уточняем точку нажатия по пятнам движения внутри круга
                for (VisionCore.Blob b : v.blobs) if (dist(b.x, b.y, ax, ay) <= r) { sx += b.x * b.n; sy += b.y * b.n; sn += b.n; }
            } else {
                charge -= dt * 0.35;
            }
            if (charge <= 0 && now - bornAt > 0.3 || now - lastSeen > 1.2) { reset(v); return; }
            progress = Math.max(0, Math.min(1, charge / dwell));
            if (charge >= dwell) {
                Button b = btn;
                float tx = ax, ty = ay;
                if (b == null && sn > 0) { tx = sx / sn; ty = sy / sn; if (dist(tx, ty, ax, ay) > R) { tx = ax; ty = ay; } }
                firedAt = now; firedX = b != null ? b.x : tx; firedY = b != null ? b.y : ty;
                cooldownUntil = now + 0.9;
                reset(v);
                if (b != null) act.button(b.id); else act.tap(tx, ty);
            }
            return;
        }
        // новый якорь — по самому крупному пятну движения (не огромному: это человек проходит мимо)
        int maxN = v.n / 4;
        for (VisionCore.Blob b : v.blobs) {
            if (b.n < need || b.n > maxN) continue;
            Button hit = null;
            for (Button bt : buttons) if (dist(b.x, b.y, bt.x, bt.y) <= bt.r * 1.1f) { hit = bt; break; }
            if (hit != null) { start(hit.x, hit.y, hit, now); }
            else {
                // рядом с кнопками (в их кольцах) якорь не ставим — там рисуется подсветка кнопок
                boolean nearBtn = false;
                for (Button bt : buttons) if (dist(b.x, b.y, bt.x, bt.y) <= bt.r * 1.8f) nearBtn = true;
                if (nearBtn || !freeTaps) continue;
                // без снимков экрана руку от видео не отличить — ждём её только там, где до неё было тихо
                if (!v.screenFeed && (!v.warmedUp() || v.busyIn(b.x, b.y, R * 1.3f) > 0.25f)) continue;
                start(b.x, b.y, null, now);
            }
            return;
        }
    }

    private void start(float x, float y, Button b, double now) {
        active = true; ax = x; ay = y; btn = b; charge = 0.05; progress = 0; bornAt = now; lastSeen = now; sx = sy = 0; sn = 0;
    }

    void reset(VisionCore v) {
        active = false; btn = null; charge = 0; progress = 0;
    }

    /** Расстояние в долях ширины экрана. */
    float dist(float x1, float y1, float x2, float y2) {
        float dx = x1 - x2, dy = (float) ((y1 - y2) / aspect);
        return (float) Math.sqrt(dx * dx + dy * dy);
    }
}
