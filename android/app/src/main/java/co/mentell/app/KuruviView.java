package co.mentell.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.os.SystemClock;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.view.MotionEvent;
import android.view.View;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Kuruvi in her loan cage. The real sparrow sprites from the website (/kuruvi/*.webp) drawn on one canvas.
 *
 *  - one yellow padlock per loan that is still running; a lock drops off when a loan's projected end passes
 *  - BARS cage bars; bars break as the 30-day freedom bar fills (Freedom.barsLeft)
 *  - door shut and Kuruvi inside until something is logged today; then she hops out onto the perch
 *  - freedom complete: she flies laps around the cage
 *  - cheer(): a lap of the screen with a song, after every entry
 */
public class KuruviView extends View {
    private static final class Sheet {
        Bitmap bmp; int w, h, n, ax, ay;
        Sheet(Bitmap b, int w, int h, int n, int ax, int ay) { bmp = b; this.w = w; this.h = h; this.n = n; this.ax = ax; this.ay = ay; }
    }

    private Sheet perch, takeoff, fly;
    private final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG), brass = new Paint(Paint.ANTI_ALIAS_FLAG), brassFill = new Paint(Paint.ANTI_ALIAS_FLAG), fill = new Paint(Paint.ANTI_ALIAS_FLAG), bmpPaint = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final TextPaint sayPaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final Random rnd = new Random();
    private final float d;   // density

    // state from the tracker
    private int locks = 0, bars = Freedom.BARS;
    private boolean caged = true, free = false, inited = false;

    // animation state
    private boolean running;
    private long t0 = SystemClock.uptimeMillis();
    private float doorOpen = 0f;          // 0 shut .. 1 open
    private long cheerAt = -1;            // when the current lap started
    private final List<float[]> fallingLocks = new ArrayList<>();   // {x, startMs}
    private final List<float[]> fallingBars = new ArrayList<>();    // {barIndex, startMs}
    private String say = null;
    private long sayUntil = 0;
    private String[] tapLines = new String[0];
    private final RectF birdHit = new RectF();

    public KuruviView(Context c) {
        super(c);
        d = c.getResources().getDisplayMetrics().density;
        perch = load(c, "kuruvi/perch.webp", 140, 225, 33, 70, 210);
        takeoff = load(c, "kuruvi/takeoff.webp", 300, 255, 15, 170, 240);
        fly = load(c, "kuruvi/fly.webp", 230, 230, 18, 115, 170);
        ink.setColor(Ui.INK);
        ink.setStyle(Paint.Style.STROKE);
        ink.setStrokeCap(Paint.Cap.ROUND);
        brass.setStyle(Paint.Style.STROKE);
        brass.setStrokeCap(Paint.Cap.ROUND);
        brassFill.setStyle(Paint.Style.FILL);
        sayPaint.setColor(Ui.CREAM);
        sayPaint.setTypeface(Ui.font(c, 600));
        sayPaint.setTextSize(14 * c.getResources().getDisplayMetrics().scaledDensity);
        setContentDescription(c.getString(R.string.kuruvi_desc));
    }

    private static Sheet load(Context c, String path, int w, int h, int n, int ax, int ay) {
        try (InputStream in = c.getAssets().open(path)) {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inScaled = false;
            return new Sheet(BitmapFactory.decodeStream(in, null, o), w, h, n, ax, ay);
        } catch (Exception e) {
            return null;
        }
    }

    /* ---------------- API ---------------- */

    public void setTapLines(String[] lines) {
        tapLines = lines;
    }

    public void setState(int openLoans, int barsLeft, boolean inCage, boolean isFree) {
        long now = SystemClock.uptimeMillis();
        if (!inited) {   // first paint: no falling animations for what was already gone
            inited = true;
            locks = openLoans;
            bars = barsLeft;
            doorOpen = inCage ? 0f : 1f;
        }
        if (openLoans < locks) {
            for (int i = Math.max(0, openLoans); i < Math.min(locks, 6); i++) fallingLocks.add(new float[]{i, now, Math.min(locks, 6)});
            Sounds.clink(getContext());
        }
        if (barsLeft < bars) {
            for (int i = barsLeft; i < bars; i++) fallingBars.add(new float[]{i, now});
            Sounds.clink(getContext());
        }
        locks = Math.max(0, openLoans);
        bars = Math.max(0, Math.min(Freedom.BARS, barsLeft));
        caged = inCage;
        free = isFree;
        invalidate();
    }

    public void cheer() {
        cheerAt = SystemClock.uptimeMillis();
        Sounds.flutter(getContext());
        postDelayed(() -> Sounds.chirp(getContext()), 500);
        postDelayed(() -> Sounds.chirp(getContext()), 1300);
        kick();
    }

    public void say(String s) {
        say = s;
        sayUntil = SystemClock.uptimeMillis() + 3200;
        kick();
    }

    public void setRunning(boolean on) {
        running = on;
        if (on) kick();
    }

    private void kick() {
        if (running) postInvalidateOnAnimation();
    }

    @Override
    protected void onMeasure(int wSpec, int hSpec) {
        int w = MeasureSpec.getSize(wSpec);
        setMeasuredDimension(w, Math.round(250 * d));
    }

    @Override
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        running = true;
        kick();
    }

    @Override
    protected void onDetachedFromWindow() {
        running = false;
        super.onDetachedFromWindow();
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (e.getAction() == MotionEvent.ACTION_DOWN) return true;
        if (e.getAction() == MotionEvent.ACTION_UP) {
            if (birdHit.contains(e.getX(), e.getY())) {
                Sounds.chirp(getContext());
                if (tapLines.length > 0) say(tapLines[rnd.nextInt(tapLines.length)]);
                performClick();
            }
            return true;
        }
        return super.onTouchEvent(e);
    }

    @Override
    public boolean performClick() {
        return super.performClick();
    }

    /* ---------------- drawing ---------------- */

    @Override
    protected void onDraw(Canvas c) {
        long now = SystemClock.uptimeMillis();
        float W = getWidth(), H = getHeight();
        float cx = W * 0.40f, baseY = H - 28 * d;
        float cw = 140 * d, ch = 170 * d;
        float left = cx - cw / 2, right = cx + cw / 2, top = baseY - ch;
        float domeH = 46 * d;

        // door eases toward its target
        float target = caged ? 0f : 1f;
        doorOpen += (target - doorOpen) * 0.12f;
        if (Math.abs(target - doorOpen) < 0.01f) doorOpen = target;

        // perch for when she is out: a twig on a stand to the right
        float perchX = Math.min(W - 40 * d, right + 62 * d), perchY = baseY - 70 * d;
        // brass, like the cage on the website (one look on site and app, Dec 2026)
        android.graphics.Shader sh = new android.graphics.LinearGradient(left - 8 * d, 0, right + 8 * d, 0,
                new int[]{0xFFA8781F, 0xFFF3D27A, 0xFF8A5F14}, new float[]{0f, 0.45f, 1f}, android.graphics.Shader.TileMode.CLAMP);
        brass.setShader(sh);
        brassFill.setShader(sh);
        ink.setStrokeWidth(4 * d);
        ink.setColor(0xFF7A4E2A);
        c.drawLine(perchX, perchY, perchX, baseY + 6 * d, ink);
        c.drawLine(perchX - 30 * d, perchY, perchX + 26 * d, perchY - 4 * d, ink);
        c.drawLine(perchX - 18 * d, baseY + 6 * d, perchX + 18 * d, baseY + 6 * d, ink);
        ink.setColor(Ui.INK);

        // cage back: dome, ring, rim
        brass.setStrokeWidth(3.5f * d);
        RectF dome = new RectF(left, top, right, top + domeH * 2);
        c.drawArc(dome, 180, 180, false, brass);
        c.drawCircle(cx, top - 9 * d, 8 * d, brass);
        c.drawLine(cx, top - 1 * d, cx, top + 2 * d, brass);

        // floor
        fill.setStyle(Paint.Style.FILL);
        RectF floor = new RectF(left - 8 * d, baseY, right + 8 * d, baseY + 14 * d);
        c.drawRoundRect(floor, 4 * d, 4 * d, brassFill);

        // where Kuruvi is
        float bx, by;
        boolean flying = false, facingLeft = false;
        Sheet sheet = perch;
        int frame;
        float scale = 0.42f * d;
        long since = now - t0;
        long lap = cheerAt < 0 ? -1 : now - cheerAt;
        if (lap > 2600) { cheerAt = -1; lap = -1; }
        float homeX = caged ? cx : perchX - 4 * d, homeY = caged ? baseY - 2 * d : perchY;

        if (lap >= 0 || free) {
            // a lap around the cage (cheer) or endless laps when free
            float p = lap >= 0 ? lap / 2600f : (since % 4200) / 4200f;
            double a = Math.PI * 2 * p - Math.PI / 2;
            float rx = Math.min(W * 0.42f, 180 * d), ry = 70 * d;
            float ox = W * 0.5f, oy = H * 0.42f;
            if (lap >= 0 && p > 0.85f) {   // glide back home
                float k = (p - 0.85f) / 0.15f;
                bx = lerp(ox + (float) Math.cos(a) * rx, homeX, k);
                by = lerp(oy + (float) Math.sin(a) * ry, homeY, k);
            } else {
                bx = ox + (float) Math.cos(a) * rx;
                by = oy + (float) Math.sin(a) * ry;
            }
            facingLeft = Math.sin(a) > 0;   // moving left on the lower half
            sheet = fly;
            frame = (int) ((since / 45) % Math.max(1, fly != null ? fly.n : 1));
            flying = true;
            scale = 0.36f * d;
        } else {
            bx = homeX;
            by = homeY;
            frame = (int) ((since / 90) % Math.max(1, perch != null ? perch.n : 1));
            facingLeft = !caged;   // outside she looks back at the cage
        }

        // bird behind the front bars when caged
        if (caged && !flying) drawBird(c, sheet, frame, bx, by, scale, facingLeft);

        // front bars
        float barTop = top + domeH * 0.55f;
        for (int i = 0; i < Freedom.BARS; i++) {
            float x = left + cw * (i + 0.5f) / Freedom.BARS;
            float alpha = 1f;
            float drop = 0f;
            boolean standing = i < bars;
            for (float[] fb : fallingBars) {
                if ((int) fb[0] == i) {
                    float k = Math.min(1f, (now - fb[1]) / 700f);
                    alpha = 1f - k;
                    drop = k * 40 * d;
                    standing = true;
                }
            }
            if (!standing) {
                // a broken stub where the bar was
                brass.setAlpha(80);
                c.drawLine(x, baseY, x, baseY - 14 * d, brass);
                c.drawLine(x, barTop, x, barTop + 10 * d, brass);
                brass.setAlpha(255);
                continue;
            }
            brass.setAlpha((int) (255 * alpha));
            float yTop = barTop + (float) (domeH * 0.45f * (1 - Math.sin(Math.PI * (i + 0.5f) / Freedom.BARS))) + drop;
            c.drawLine(x, yTop, x, baseY + drop, brass);
            brass.setAlpha(255);
        }
        // middle hoop
        c.drawLine(left, baseY - ch * 0.42f, right, baseY - ch * 0.42f, brass);

        // door: front-centre panel that swings open
        float dw = 46 * d, dh = 62 * d, dl = cx - dw / 2, dt = baseY - dh;
        c.save();
        c.scale(1f - 1.3f * doorOpen, 1f, dl, 0);
        fill.setColor(0x22F3D27A);
        c.drawRect(dl, dt, dl + dw, baseY, fill);
        brass.setStrokeWidth(2.5f * d);
        c.drawRect(dl, dt, dl + dw, baseY, brass);
        c.drawLine(dl + dw / 2, dt, dl + dw / 2, baseY, brass);
        brass.setStrokeWidth(3.5f * d);
        c.restore();
        ink.setStrokeWidth(3 * d);

        // padlocks on the rim, one per running loan
        int shown = Math.min(locks, 6);
        float lockGap = 22 * d, lx0 = cx - (shown - 1) * lockGap / 2;
        for (int i = 0; i < shown; i++) drawLock(c, lx0 + i * lockGap, baseY + 20 * d, 0, 255);
        for (int i = fallingLocks.size() - 1; i >= 0; i--) {
            float[] fl = fallingLocks.get(i);
            float k = (now - fl[1]) / 900f;
            if (k >= 1) { fallingLocks.remove(i); continue; }
            float x = cx - (fl[2] - 1) * lockGap / 2 + fl[0] * lockGap;
            drawLock(c, x, baseY + 20 * d + k * k * 120 * d, k * 50, (int) (255 * (1 - k)));
        }
        if (locks > 6) {
            fill.setColor(Ui.INK);
            sayPaint.setColor(Ui.INK);
            c.drawText("+" + (locks - 6), right + 12 * d, baseY + 30 * d, sayPaint);
            sayPaint.setColor(Ui.CREAM);
        }

        if (!caged || flying) drawBird(c, sheet, frame, bx, by, scale, facingLeft);

        // speech bubble
        if (say != null && now < sayUntil) {
            drawSay(c, say, Math.max(10 * d, Math.min(W - 230 * d, bx - 40 * d)), Math.max(8 * d, by - 120 * d));
        }

        // clean finished bar animations
        for (int i = fallingBars.size() - 1; i >= 0; i--) if (now - fallingBars.get(i)[1] > 700) fallingBars.remove(i);

        if (running) postInvalidateOnAnimation();
    }

    private void drawBird(Canvas c, Sheet s, int frame, float x, float y, float scale, boolean flipX) {
        if (s == null || s.bmp == null) return;
        frame = Math.max(0, Math.min(s.n - 1, frame));
        Rect src = new Rect(frame * s.w, 0, frame * s.w + s.w, s.h);
        RectF dst = new RectF(x - s.ax * scale, y - s.ay * scale, x + (s.w - s.ax) * scale, y + (s.h - s.ay) * scale);
        birdHit.set(dst.left - 10 * d, dst.top, dst.right + 10 * d, dst.bottom + 10 * d);
        c.save();
        if (flipX) c.scale(-1, 1, x, y);
        c.drawBitmap(s.bmp, src, dst, bmpPaint);
        c.restore();
    }

    private void drawLock(Canvas c, float x, float y, float rot, int alpha) {
        c.save();
        c.rotate(rot, x, y);
        ink.setAlpha(alpha);
        ink.setStrokeWidth(2.5f * d);
        c.drawArc(new RectF(x - 6 * d, y - 9 * d, x + 6 * d, y + 3 * d), 180, 180, false, ink);
        fill.setColor(Ui.YELLOW);
        fill.setAlpha(alpha);
        RectF body = new RectF(x - 8.5f * d, y - 3 * d, x + 8.5f * d, y + 11 * d);
        c.drawRoundRect(body, 2 * d, 2 * d, fill);
        c.drawRoundRect(body, 2 * d, 2 * d, ink);
        fill.setColor(Ui.INK);
        fill.setAlpha(alpha);
        c.drawCircle(x, y + 3.5f * d, 1.8f * d, fill);
        fill.setAlpha(255);
        ink.setAlpha(255);
        ink.setStrokeWidth(3 * d);
        c.restore();
    }

    private void drawSay(Canvas c, String text, float x, float y) {
        int maxW = Math.round(210 * d);
        StaticLayout sl = StaticLayout.Builder.obtain(text, 0, text.length(), sayPaint, maxW)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL).build();
        float w = 0;
        for (int i = 0; i < sl.getLineCount(); i++) w = Math.max(w, sl.getLineWidth(i));
        float pad = 10 * d;
        RectF r = new RectF(x, y, x + w + pad * 2, y + sl.getHeight() + pad * 1.6f);
        fill.setColor(Ui.INK);
        c.drawRoundRect(r, 6 * d, 6 * d, fill);
        Path tail = new Path();
        tail.moveTo(r.left + 24 * d, r.bottom);
        tail.lineTo(r.left + 36 * d, r.bottom);
        tail.lineTo(r.left + 26 * d, r.bottom + 9 * d);
        tail.close();
        c.drawPath(tail, fill);
        c.save();
        c.translate(r.left + pad, r.top + pad * 0.8f);
        sl.draw(c);
        c.restore();
    }

    private static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }
}
