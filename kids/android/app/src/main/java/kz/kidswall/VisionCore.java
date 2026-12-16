package kz.kidswall;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Зрение для управления со стены (тот же алгоритм, что в index.html, но для любой картинки на экране).
 *
 * Кадр камеры пересчитывается в сетку GW×GH клеток в координатах экрана (по четырём углам проекции).
 * «Движение» — клетки, где кадр камеры заметно изменился. Но картинка на стене меняется и сама
 * (видео, анимации), поэтому мы помним, что было на экране (снимки экрана той же сеткой), и с учётом
 * задержки «экран → камера» не считаем движением клетки, где менялась сама картинка.
 *
 * Без Android: все данные — массивы яркостей, время — миллисекунды. Это позволяет проверять алгоритм на обычной Java.
 */
final class VisionCore {
    static final class Blob {
        final float x, y;   // центр, доли экрана 0..1
        final int n;        // сколько клеток
        Blob(float x, float y, int n) { this.x = x; this.y = y; this.n = n; }
    }

    final int GW, GH, n;
    // камера
    private int PW, PH;
    private int[] lut;                 // клетка → пиксель камеры (левый верхний из блока 2×2)
    private float[][] corners;         // углы проекции в кадре камеры, доли 0..1
    private final float[][] hist = new float[3][];
    private final double[] histT = new double[3];
    private int histN;
    private byte[] motion, m2;
    private final byte[] camChg, mask, seen;
    private final int[] stack;
    // экран
    static final int RN = 160;
    private final byte[][] ringRaw, ringDil, ringLum;
    private final double[] ringT = new double[RN];
    private final int[] ringSz = new int[RN];
    private int ringHead, ringCount;
    private final float[][] rhist = new float[3][];
    private int rhistN;
    private final byte[] chg, tmp, dil, slow;
    // задержка
    static final int NB = 31;
    private final float[] lagScore = new float[NB];
    private final float[] ov = new float[RN], ovS = new float[RN];
    private final double[] ovT = new double[RN];
    private int estK;

    volatile double latency = 250, spread = 30;
    volatile int sens = 6;           // 1..10
    volatile int marginMin = 70;     // мс
    int dilR = 1;
    boolean screenFeed;              // есть ли снимки экрана (иначе маски нет — только защита от общих изменений)
    final List<Blob> blobs = new ArrayList<>();
    int frames;
    double fps, fpsT;
    int lastChanged, lastMasked;     // для отладки
    // Фон: как стена выглядит без руки — чтобы видеть и неподвижную ладонь, а не только движение.
    // Фону в клетке верим («подтверждён»), только если рядом 3 с не было движения; иначе он просто
    // следует за камерой. Так рука, попавшая в фон (например, экран сменился под ней), не оставляет «призрака».
    private final float[] bg;
    private final double[] lastMot;
    private final byte[] stable, conf, fg, near, near2;
    private boolean bgInit;
    int lastFg;
    // «Здесь всё время что-то шевелится» (видео, мультик): 0..1, растёт за ~1 с движения, спадает за ~4 с тишины.
    // Нужна, когда нет снимков экрана: новую руку ждём только там, где до неё было тихо.
    private final float[] busy;
    private double busyT, startT = -1;
    // Клетки, где картинка точно не меняется (под непрозрачными кнопками службы): фону там верим и без снимков экрана
    private final byte[] trusted;

    VisionCore(int gw, int gh) {
        GW = gw; GH = gh; n = gw * gh;
        for (int i = 0; i < 3; i++) { hist[i] = new float[n]; rhist[i] = new float[n]; }
        motion = new byte[n]; m2 = new byte[n]; camChg = new byte[n]; mask = new byte[n]; seen = new byte[n];
        stack = new int[n];
        ringRaw = new byte[RN][n]; ringDil = new byte[RN][n]; ringLum = new byte[RN][n];
        chg = new byte[n]; tmp = new byte[n]; dil = new byte[n]; slow = new byte[n];
        bg = new float[n]; lastMot = new double[n]; stable = new byte[n]; conf = new byte[n]; fg = new byte[n];
        near = new byte[n]; near2 = new byte[n];
        busy = new float[n]; trusted = new byte[n];
    }

    /** Круги (x, y — доли экрана; r — доля ширины), где картинка всегда неподвижна. */
    synchronized void setTrusted(List<float[]> circles) {
        Arrays.fill(trusted, (byte) 0);
        for (float[] q : circles)
            for (int j = 0; j < GH; j++) for (int i = 0; i < GW; i++) {
                float dx = (i + 0.5f) / GW - q[0], dy = ((j + 0.5f) / GH - q[1]) * GH / GW;
                if (dx * dx + dy * dy <= q[2] * q[2]) trusted[j * GW + i] = 1;
            }
    }

    synchronized void setCorners(float[][] c) { corners = c; lut = null; histN = 0; bgInit = false; }

    /** Камера прерывалась (например, пока была открыта игра) — начинаем историю и фон заново. */
    synchronized void resetCamera() { histN = 0; bgInit = false; startT = -1; busyT = 0; Arrays.fill(busy, 0f); }

    /** Камера смотрит уже несколько секунд — карта «где всё время шевелится» успела набраться. */
    synchronized boolean warmedUp() { return startT >= 0 && busyT - startT > 3000; }

    int diffT() { return (int) (10 + (10 - sens) * 3.5); }
    int handNeed() { return 3 + (10 - sens) * 2; }
    double margin() { return clamp(Math.max(marginMin, 20 + spread * 1.8), 40, 450); }

    // ---------------- экран ----------------

    /** Снимок экрана: яркость 0..255 по клеткам сетки. */
    synchronized void addScreen(int[] lum, double t) {
        screenFeed = true;
        float[] r0 = rhist[2]; rhist[2] = rhist[1]; rhist[1] = rhist[0]; rhist[0] = r0;
        byte[] L = ringLum[ringHead];
        for (int c = 0; c < n; c++) { int v = lum[c]; r0[c] = v; L[c] = (byte) v; }
        float[] r1 = rhist[1], r2 = rhist[2];
        int sz = 0;
        if (++rhistN < 3) { Arrays.fill(chg, (byte) 1); sz = n; }
        else for (int c = 0; c < n; c++) {
            boolean v = Math.abs(r0[c] - r1[c]) > 12 || Math.abs(r0[c] - r2[c]) > 12;
            chg[c] = (byte) (v ? 1 : 0); if (v) sz++;
        }
        int k = ringHead;
        if (sz > 0) {
            Arrays.fill(dil, (byte) 0);
            dilateInto(chg, dil);
            System.arraycopy(chg, 0, ringRaw[k], 0, n);
            System.arraycopy(dil, 0, ringDil[k], 0, n);
        }
        ringT[k] = t; ringSz[k] = sz;
        ringHead = (k + 1) % RN; ringCount = Math.min(RN, ringCount + 1);
    }

    // ---------------- камера ----------------

    /**
     * Кадр камеры (ARGB, w×h). Возвращает true, если кадр обработан (blobs обновлены).
     * paused — только копим историю (например, пока открыта своя игра).
     */
    synchronized boolean addCamera(int[] argb, int w, int h, double now) {
        if (corners == null) return false;
        if (lut == null || w != PW || h != PH) { PW = w; PH = h; buildLut(); histN = 0; }
        if (lut == null) return false;
        float[] cur = hist[2]; hist[2] = hist[1]; hist[1] = hist[0]; hist[0] = cur;
        histT[2] = histT[1]; histT[1] = histT[0]; histT[0] = now;
        for (int c = 0; c < n; c++) {
            int p = lut[c];
            cur[c] = (lum(argb[p]) + lum(argb[p + 1]) + lum(argb[p + PW]) + lum(argb[p + PW + 1])) / 4f;
        }
        frames++;
        if (now - fpsT > 1000) { fps = frames * 1000.0 / (now - fpsT); frames = 0; fpsT = now; }
        if (++histN < 3) return false;
        float[] ref = hist[2];
        double tRef = histT[2];
        int T = diffT();
        buildMask(tRef, now);
        byte[] m = motion;
        int cnt = 0, un = 0, changed = 0, masked = 0;
        for (int c = 0; c < n; c++) {
            boolean v = Math.abs(cur[c] - ref[c]) > T;
            camChg[c] = (byte) (v ? 1 : 0);
            if (v) changed++;
            if (mask[c] != 0) { m[c] = 0; masked++; continue; }
            un++; m[c] = (byte) (v ? 1 : 0); if (v) cnt++;
        }
        lastChanged = changed; lastMasked = masked;
        if (startT < 0) startT = now;
        double dB = busyT > 0 ? Math.min(0.5, (now - busyT) / 1000.0) : 0;
        busyT = now;
        float up = (float) Math.min(1, dB / 1.0), dn = (float) Math.min(1, dB / 4.0);
        for (int c = 0; c < n; c++) busy[c] += m[c] != 0 ? (1 - busy[c]) * up : -busy[c] * dn;
        updateBackground(cur, T, un, now);
        if (screenFeed && ++estK % 2 == 0) estimateLatency(tRef, now);
        // одиночный шум: клетка считается, если рядом есть ещё хотя бы 2 «шевелящихся»
        byte[] o = m2;
        for (int j = 0; j < GH; j++) for (int i = 0; i < GW; i++) {
            int c = j * GW + i;
            if (m[c] == 0) { o[c] = 0; continue; }
            int k = 0;
            for (int dj = -1; dj <= 1; dj++) {
                int jj = j + dj; if (jj < 0 || jj >= GH) continue;
                for (int di = -1; di <= 1; di++) { int ii = i + di; if ((di != 0 || dj != 0) && ii >= 0 && ii < GW) k += m[jj * GW + ii]; }
            }
            o[c] = (byte) (k >= 2 ? 1 : 0);
        }
        motion = o; m2 = m;
        // слишком много движения сразу (камера подстроила яркость, кто-то прошёл перед объективом)
        if (un > 60 && cnt > un * 0.35) Arrays.fill(motion, (byte) 0);
        findBlobs();
        return true;
    }

    private void updateBackground(float[] cur, int T, int un, double now) {
        if (!bgInit) {
            System.arraycopy(cur, 0, bg, 0, n); Arrays.fill(conf, (byte) 0); Arrays.fill(stable, (byte) 0);
            Arrays.fill(lastMot, now); bgInit = true;
        }
        // где было движение (с запасом в 3 клетки)
        for (int c = 0; c < n; c++) near[c] = (byte) (camChg[c] != 0 && mask[c] == 0 ? 1 : 0);
        int R = 3;
        for (int j = 0; j < GH; j++) for (int i = 0; i < GW; i++) {
            byte v = 0; for (int di = -R; di <= R && v == 0; di++) { int ii = i + di; if (ii >= 0 && ii < GW) v = near[j * GW + ii]; }
            near2[j * GW + i] = v;
        }
        for (int j = 0; j < GH; j++) for (int i = 0; i < GW; i++) {
            byte v = 0; for (int dj = -R; dj <= R && v == 0; dj++) { int jj = j + dj; if (jj >= 0 && jj < GH) v = near2[jj * GW + i]; }
            if (v != 0) lastMot[j * GW + i] = now;
        }
        int fgCnt = 0;
        for (int c = 0; c < n; c++) {
            // картинка тут менялась — фон заново, и верить ему снова только после 3 с тишины
            if (mask[c] != 0) { conf[c] = 0; stable[c] = 0; fg[c] = 0; lastMot[c] = now; continue; }
            stable[c] = (byte) (camChg[c] != 0 ? 0 : Math.min(100, stable[c] + 1));
            double quiet = now - lastMot[c];
            if (conf[c] == 0) {
                if (stable[c] >= 3) bg[c] = cur[c];
                // без снимков экрана смена картинки неотличима от руки — тогда фону не верим вовсе
                if (stable[c] >= 3 && quiet > 3000 && (screenFeed || trusted[c] != 0)) conf[c] = 1;
                fg[c] = 0;
                continue;
            }
            boolean f = Math.abs(cur[c] - bg[c]) > T * 1.3f;
            // отличие держится, а движения рядом давно нет — это не рука (призрак, предмет): фон заново
            if (f && quiet > 4000) { bg[c] = cur[c]; conf[c] = 0; f = false; }
            fg[c] = (byte) (f ? 1 : 0);
            if (f) fgCnt++;
        }
        // отличается сразу большая часть стены — это не рука (свет, экспозиция камеры): фон заново
        if (un > 60 && fgCnt > un * 0.3) {
            Arrays.fill(fg, (byte) 0); Arrays.fill(conf, (byte) 0); System.arraycopy(cur, 0, bg, 0, n); fgCnt = 0;
        }
        lastFg = fgCnt;
    }

    private static float lum(int c) { return (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255)) / 3f; }

    private void buildLut() {
        lut = null;
        if (corners == null || PW < 4 || PH < 4) return;
        double[][] C = new double[4][];
        for (int i = 0; i < 4; i++) C[i] = new double[]{corners[i][0] * PW, corners[i][1] * PH};
        double[] hm = homography(new double[][]{{0, 0}, {1, 0}, {1, 1}, {0, 1}}, C);
        if (hm == null) return;
        int[] L = new int[n];
        for (int j = 0; j < GH; j++) for (int i = 0; i < GW; i++) {
            double u = (i + 0.5) / GW, v = (j + 0.5) / GH;
            double w = hm[6] * u + hm[7] * v + hm[8];
            double x = (hm[0] * u + hm[1] * v + hm[2]) / w, y = (hm[3] * u + hm[4] * v + hm[5]) / w;
            int px = (int) clamp(Math.round(x - 0.5), 0, PW - 2), py = (int) clamp(Math.round(y - 0.5), 0, PH - 2);
            L[j * GW + i] = py * PW + px;
        }
        lut = L;
    }

    // ---------------- маска «картинка менялась сама» ----------------

    private void buildMask(double tRef, double tCur) {
        Arrays.fill(mask, (byte) 0);
        if (!screenFeed) return;
        double L = latency, J = margin();
        double a = tRef - L - J, b = tCur - L + J;
        if (ringCount == 0) { Arrays.fill(mask, (byte) 1); return; }
        double oldest = Double.POSITIVE_INFINITY;
        for (int q = 0; q < ringCount; q++) {
            int k = (ringHead - 1 - q + RN) % RN; double t = ringT[k];
            oldest = t;
            if (t < a) { oldest = Double.NEGATIVE_INFINITY; break; }
            if (t > b || ringSz[k] == 0) continue;
            byte[] dl = ringDil[k];
            for (int c = 0; c < n; c++) if (dl[c] != 0) mask[c] = 1;
        }
        if (oldest > a) { Arrays.fill(mask, (byte) 1); return; }
        // медленные изменения: сравниваем снимки, разнесённые на тот же промежуток, что и кадры камеры
        Arrays.fill(slow, (byte) 0);
        double D = tCur - tRef;
        boolean any = false;
        for (int s = -2; s <= 2; s++) {
            double t0 = tRef - L + J * s / 2;
            byte[] A = lumAt(t0), B = lumAt(t0 + D);
            if (A == null || B == null || A == B) continue;
            for (int c = 0; c < n; c++) {
                int dv = (A[c] & 255) - (B[c] & 255);
                if (dv > 12 || dv < -12) { slow[c] = 1; any = true; }
            }
        }
        if (any) dilateInto(slow, mask);
    }

    private byte[] lumAt(double t) {
        for (int q = 0; q < ringCount; q++) { int k = (ringHead - 1 - q + RN) % RN; if (ringT[k] <= t) return ringLum[k]; }
        return null;
    }

    private void dilateInto(byte[] src, byte[] out) {
        int R = dilR;
        for (int j = 0; j < GH; j++) for (int i = 0; i < GW; i++) {
            byte v = 0;
            for (int di = -R; di <= R && v == 0; di++) { int ii = i + di; if (ii >= 0 && ii < GW) v = src[j * GW + ii]; }
            tmp[j * GW + i] = v;
        }
        for (int j = 0; j < GH; j++) for (int i = 0; i < GW; i++) {
            byte v = 0;
            for (int dj = -R; dj <= R && v == 0; dj++) { int jj = j + dj; if (jj >= 0 && jj < GH) v = tmp[jj * GW + i]; }
            if (v != 0) out[j * GW + i] = 1;
        }
    }

    // ---------------- задержка «экран → камера» подстраивается сама ----------------

    private void estimateLatency(double tRef, double tCur) {
        byte[] C = camChg;
        int cs = 0; for (int c = 0; c < n; c += 2) cs += C[c];
        if (cs < 8) return;
        int m = 0;
        for (int q = 0; q < ringCount; q++) {
            int k = (ringHead - 1 - q + RN) % RN; double t = ringT[k];
            if (tCur - t > NB * 33 + 200) break;
            int o = 0;
            if (ringSz[k] != 0) { byte[] raw = ringRaw[k]; for (int c = 0; c < n; c += 2) o += raw[c] & C[c]; }
            ov[m] = o; ovT[m] = t; ovS[m] = ringSz[k] / 2f; m++;
        }
        float best = -1, sum = 0, fb = -1; int bi = 0, fbi = -1, cntB = 0;
        for (int b = 0; b < NB; b++) {
            double lag = b * 33, a = tRef - lag, z = tCur - lag; float so = 0, ss = 0;
            for (int q = 0; q < m; q++) { double t = ovT[q]; if (t >= a && t <= z) { so += ov[q]; ss += ovS[q]; } }
            if (ss > 30) { float sc = so / ss; lagScore[b] = lagScore[b] * 0.93f + sc * 0.07f; if (sc > fb) { fb = sc; fbi = b; } }
            sum += lagScore[b]; cntB++;
            if (lagScore[b] > best) { best = lagScore[b]; bi = b; }
        }
        float mean = sum / cntB;
        if (best > 0.12f && best > mean * 1.8f) {
            latency += (bi * 33 + 16 - latency) * 0.12;
            if (fb > 0.25f) { double dev = Math.abs(fbi * 33 + 16 - latency); spread += (Math.min(dev, 400) - spread) * 0.05; }
        }
    }

    // ---------------- пятна движения ----------------

    private void findBlobs() {
        blobs.clear();
        byte[] m = motion;
        Arrays.fill(seen, (byte) 0);
        ArrayList<Blob> out = new ArrayList<>();
        for (int c0 = 0; c0 < n; c0++) {
            if (m[c0] == 0 || seen[c0] != 0) continue;
            int sp = 0, k = 0; long sx = 0, sy = 0;
            stack[sp++] = c0; seen[c0] = 1;
            while (sp > 0) {
                int q = stack[--sp], qi = q % GW, qj = q / GW;
                sx += qi; sy += qj; k++;
                for (int dj = -1; dj <= 1; dj++) for (int di = -1; di <= 1; di++) {
                    int ii = qi + di, jj = qj + dj;
                    if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
                    int nc = jj * GW + ii;
                    if (m[nc] != 0 && seen[nc] == 0) { seen[nc] = 1; stack[sp++] = nc; }
                }
            }
            if (k >= 4) out.add(new Blob((float) ((sx / (double) k + 0.5) / GW), (float) ((sy / (double) k + 0.5) / GH), k));
        }
        java.util.Collections.sort(out, new java.util.Comparator<Blob>() {
            @Override public int compare(Blob p, Blob q) { return q.n - p.n; }
        });
        for (int i = 0; i < Math.min(8, out.size()); i++) blobs.add(out.get(i));
    }

    /** Сколько клеток в круге, где видна рука (движение или отличие от фона). Доли экрана; радиус — в долях ширины. */
    /** Средняя «занятость» шевелящихся сейчас клеток в круге (0..1): у новой руки она низкая, у видео — высокая. */
    synchronized float busyIn(float cx, float cy, float r) {
        int i0 = (int) Math.floor((cx - r) * GW), i1 = (int) Math.ceil((cx + r) * GW);
        float ry = r * GW / GH;
        int j0 = (int) Math.floor((cy - ry) * GH), j1 = (int) Math.ceil((cy + ry) * GH);
        float s = 0; int k = 0;
        for (int j = Math.max(0, j0); j <= Math.min(GH - 1, j1); j++)
            for (int i = Math.max(0, i0); i <= Math.min(GW - 1, i1); i++) {
                float dx = ((i + 0.5f) / GW - cx), dy = ((j + 0.5f) / GH - cy) * GH / GW;
                int c = j * GW + i;
                if (dx * dx + dy * dy <= r * r && motion[c] != 0) { s += busy[c]; k++; }
            }
        return k > 0 ? s / k : 0;
    }

    synchronized int countIn(float cx, float cy, float r) {
        int i0 = (int) Math.floor((cx - r) * GW), i1 = (int) Math.ceil((cx + r) * GW);
        float ry = r * GW / GH;   // в долях высоты
        int j0 = (int) Math.floor((cy - ry) * GH), j1 = (int) Math.ceil((cy + ry) * GH);
        int k = 0;
        for (int j = Math.max(0, j0); j <= Math.min(GH - 1, j1); j++)
            for (int i = Math.max(0, i0); i <= Math.min(GW - 1, i1); i++) {
                float dx = ((i + 0.5f) / GW - cx), dy = ((j + 0.5f) / GH - cy) * GH / GW;
                int c = j * GW + i;
                if (dx * dx + dy * dy <= r * r && (motion[c] != 0 || fg[c] != 0)) k++;
            }
        return k;
    }

    // ---------------- математика ----------------

    static double clamp(double v, double a, double b) { return Math.max(a, Math.min(b, v)); }

    static double[] homography(double[][] src, double[][] dst) {
        double[][] A = new double[8][9];
        for (int i = 0; i < 4; i++) {
            double x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
            A[2 * i] = new double[]{x, y, 1, 0, 0, 0, -u * x, -u * y, u};
            A[2 * i + 1] = new double[]{0, 0, 0, x, y, 1, -v * x, -v * y, v};
        }
        int N = 8;
        for (int c = 0; c < N; c++) {
            int p = c;
            for (int r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
            if (Math.abs(A[p][c]) < 1e-10) return null;
            double[] t = A[c]; A[c] = A[p]; A[p] = t;
            for (int r = 0; r < N; r++) if (r != c) {
                double k = A[r][c] / A[c][c];
                for (int k2 = c; k2 <= N; k2++) A[r][k2] -= k * A[c][k2];
            }
        }
        double[] h = new double[9];
        for (int i = 0; i < N; i++) h[i] = A[i][N] / A[i][i];
        h[8] = 1;
        return h;
    }
}
