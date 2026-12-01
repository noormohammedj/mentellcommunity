package co.mentell.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.View;

/**
 * A split-flap counter (railway-board style) for the EMI-free date and the "days closer" number.
 * Characters that change flip one after another with a soft clack. Separators ('-', ' ', '.') are drawn
 * without a tile.
 */
public class FlipView extends View {
    private String shown = "", target = "";
    private long[] flipStart = new long[0];
    private String from = "";
    private final Paint tile = new Paint(Paint.ANTI_ALIAS_FLAG), txt = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint();
    private final float d;
    private int tileColor = Ui.INK, textColor = Ui.YELLOW;
    private float maxTile;
    private static final long FLIP = 280, STAGGER = 90;

    public FlipView(Context c, float maxTileDp) {
        super(c);
        d = c.getResources().getDisplayMetrics().density;
        maxTile = maxTileDp * d;
        txt.setTypeface(Ui.font(c, 800));
        txt.setTextAlign(Paint.Align.CENTER);
        line.setStrokeWidth(Math.max(1, d));
    }

    public void setColors(int tileC, int textC) {
        tileColor = tileC;
        textColor = textC;
        invalidate();
    }

    /** Show text; if animate, changed characters flip. */
    public void set(String text, boolean animate) {
        if (text == null) text = "";
        if (text.equals(target)) return;
        String old = target.length() == text.length() ? target : pad(target, text.length());
        target = text;
        if (!animate || !isShown()) {
            shown = text;
            from = text;
            flipStart = new long[text.length()];
            requestLayout();
            invalidate();
            return;
        }
        from = old;
        shown = text;
        flipStart = new long[text.length()];
        long now = SystemClock.uptimeMillis(), k = 0;
        for (int i = 0; i < text.length(); i++) {
            if (old.charAt(i) != text.charAt(i) && !sep(text.charAt(i))) {
                flipStart[i] = now + (k++) * STAGGER;
                final long delay = flipStart[i] - now;
                postDelayed(() -> Sounds.flip(getContext()), delay);
            }
        }
        requestLayout();
        postInvalidateOnAnimation();
    }

    private static String pad(String s, int n) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n; i++) b.append(i < s.length() ? s.charAt(i) : ' ');
        return b.toString();
    }

    private static boolean sep(char ch) {
        return ch == ' ' || ch == '-' || ch == '.' || ch == '/' || ch == ',';
    }

    private float tileW(float width) {
        int n = Math.max(1, shown.length());
        float gap = 4 * d;
        float units = 0;
        for (int i = 0; i < n; i++) units += sep(shown.charAt(i)) ? 0.45f : 1f;
        return Math.min(maxTile, (width - gap * (n - 1)) / Math.max(1, units));
    }

    @Override
    protected void onMeasure(int wSpec, int hSpec) {
        int w = MeasureSpec.getSize(wSpec);
        float tw = tileW(w);
        setMeasuredDimension(w, Math.round(tw * 1.42f + 4 * d));
    }

    @Override
    protected void onDraw(Canvas c) {
        if (shown.isEmpty()) return;
        long now = SystemClock.uptimeMillis();
        float tw = tileW(getWidth()), th = tw * 1.42f, gap = 4 * d;
        float total = 0;
        for (int i = 0; i < shown.length(); i++) total += (sep(shown.charAt(i)) ? 0.45f * tw : tw) + (i > 0 ? gap : 0);
        float x = (getWidth() - total) / 2f, y = 2 * d;
        txt.setTextSize(th * 0.66f);
        boolean busy = false;
        for (int i = 0; i < shown.length(); i++) {
            char nc = shown.charAt(i);
            char oc = i < from.length() ? from.charAt(i) : ' ';
            if (sep(nc)) {
                txt.setColor(tileColor);
                drawChar(c, nc, x + 0.225f * tw, y, th);
                x += 0.45f * tw + gap;
                continue;
            }
            float p = 1f;
            if (flipStart.length > i && flipStart[i] > 0) {
                p = (now - flipStart[i]) / (float) FLIP;
                if (p < 0) { p = 0; busy = true; }
                else if (p < 1) busy = true;
                else p = 1;
            }
            drawTile(c, x, y, tw, th, oc, nc, p);
            x += tw + gap;
        }
        if (busy) postInvalidateOnAnimation();
    }

    private void drawTile(Canvas c, float x, float y, float w, float h, char oldC, char newC, float p) {
        float mid = y + h / 2f, r = 4 * d;
        RectF full = new RectF(x, y, x + w, y + h);
        // static halves: top shows the new char (revealed behind the falling flap), bottom the old one until phase 2
        // top half
        c.save();
        c.clipRect(x, y, x + w, mid);
        tile.setColor(tileColor);
        c.drawRoundRect(full, r, r, tile);
        txt.setColor(textColor);
        drawChar(c, p >= 1 ? newC : newC, x + w / 2, y, h);
        c.restore();
        // bottom half
        c.save();
        c.clipRect(x, mid, x + w, y + h);
        tile.setColor(shade(tileColor));
        c.drawRoundRect(full, r, r, tile);
        txt.setColor(textColor);
        drawChar(c, p < 0.5f ? oldC : newC, x + w / 2, y, h);
        c.restore();
        // the moving flap
        if (p > 0 && p < 1) {
            c.save();
            if (p < 0.5f) {   // old top half folds down
                float s = 1 - p * 2;
                c.scale(1, s, 0, mid);
                c.clipRect(x, y, x + w, mid);
                tile.setColor(tileColor);
                c.drawRoundRect(full, r, r, tile);
                txt.setColor(textColor);
                drawChar(c, oldC, x + w / 2, y, h);
            } else {          // new bottom half unfolds
                float s = (p - 0.5f) * 2;
                c.scale(1, s, 0, mid);
                c.clipRect(x, mid, x + w, y + h);
                tile.setColor(shade(tileColor));
                c.drawRoundRect(full, r, r, tile);
                txt.setColor(textColor);
                drawChar(c, newC, x + w / 2, y, h);
            }
            c.restore();
        }
        if (p == 0) {   // waiting its turn: still the old char on top
            c.save();
            c.clipRect(x, y, x + w, mid);
            tile.setColor(tileColor);
            c.drawRoundRect(full, r, r, tile);
            txt.setColor(textColor);
            drawChar(c, oldC, x + w / 2, y, h);
            c.restore();
        }
        line.setColor(0x66000000);
        c.drawLine(x, mid, x + w, mid, line);
    }

    private void drawChar(Canvas c, char ch, float cx, float top, float h) {
        Paint.FontMetrics fm = txt.getFontMetrics();
        float base = top + h / 2f - (fm.ascent + fm.descent) / 2f;
        c.drawText(String.valueOf(ch), cx, base, txt);
    }

    private static int shade(int color) {
        int a = color >>> 24, r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
        return (a << 24) | ((int) (r * 0.86f) << 16) | ((int) (g * 0.86f) << 8) | (int) (b * 0.86f);
    }
}
