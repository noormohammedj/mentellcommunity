package co.mentell.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;
import android.view.ViewGroup;

/** Two small views: the 30-day freedom strip and a wrapping row for chips. */
public final class Widgets {

    /** 30 cells: purple = full day, yellow = half day, peach with a cross = missed, outline = today/future. */
    public static class Strip extends View {
        private int[] cells = new int[Freedom.DAYS];
        private int today = 0;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float d;

        public Strip(Context c) {
            super(c);
            d = c.getResources().getDisplayMetrics().density;
        }

        public void set(Freedom f) {
            cells = f.cells;
            today = f.day - 1;
            invalidate();
        }

        @Override
        protected void onMeasure(int w, int h) {
            setMeasuredDimension(MeasureSpec.getSize(w), Math.round(22 * d));
        }

        @Override
        protected void onDraw(Canvas c) {
            int n = cells.length;
            float gap = 2.5f * d, w = (getWidth() - gap * (n - 1)) / n, h = getHeight() - 4 * d;
            for (int i = 0; i < n; i++) {
                float x = i * (w + gap);
                RectF r = new RectF(x, 2 * d, x + w, 2 * d + h);
                int s = cells[i];
                p.setStyle(Paint.Style.FILL);
                if (s == Freedom.FULL) { p.setColor(Ui.PURPLE); c.drawRoundRect(r, 2 * d, 2 * d, p); }
                else if (s == Freedom.HALF) {
                    p.setColor(Ui.YELLOW); c.drawRoundRect(r, 2 * d, 2 * d, p);
                    p.setColor(Ui.PURPLE); c.drawRect(r.left, r.centerY(), r.right, r.bottom - 1 * d, p);
                } else if (s == Freedom.REST) {
                    p.setColor(Ui.PEACH); c.drawRoundRect(r, 2 * d, 2 * d, p);
                } else if (s == Freedom.MISS) {
                    p.setColor(Ui.PEACH); c.drawRoundRect(r, 2 * d, 2 * d, p);
                    p.setColor(Ui.INK); p.setStrokeWidth(1.4f * d);
                    c.drawLine(r.left + w * 0.25f, r.top + h * 0.3f, r.right - w * 0.25f, r.bottom - h * 0.3f, p);
                }
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth((i == today ? 2.2f : 1f) * d);
                p.setColor(s == Freedom.FUTURE ? 0x552B1840 : Ui.INK);
                c.drawRoundRect(r, 2 * d, 2 * d, p);
            }
        }
    }

    /** Lays children left to right and wraps to a new line when the row is full. */
    public static class Flow extends ViewGroup {
        private final int gap;

        public Flow(Context c) {
            super(c);
            gap = Math.round(8 * c.getResources().getDisplayMetrics().density);
        }

        @Override
        protected void onMeasure(int wSpec, int hSpec) {
            int maxW = MeasureSpec.getSize(wSpec);
            int x = 0, y = 0, rowH = 0;
            for (int i = 0; i < getChildCount(); i++) {
                View v = getChildAt(i);
                if (v.getVisibility() == GONE) continue;
                v.measure(MeasureSpec.makeMeasureSpec(maxW, MeasureSpec.AT_MOST), MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED));
                if (x > 0 && x + v.getMeasuredWidth() > maxW) { x = 0; y += rowH + gap; rowH = 0; }
                x += v.getMeasuredWidth() + gap;
                rowH = Math.max(rowH, v.getMeasuredHeight());
            }
            setMeasuredDimension(maxW, y + rowH);
        }

        @Override
        protected void onLayout(boolean changed, int l, int t, int r, int b) {
            int maxW = r - l, x = 0, y = 0, rowH = 0;
            for (int i = 0; i < getChildCount(); i++) {
                View v = getChildAt(i);
                if (v.getVisibility() == GONE) continue;
                int w = v.getMeasuredWidth(), h = v.getMeasuredHeight();
                if (x > 0 && x + w > maxW) { x = 0; y += rowH + gap; rowH = 0; }
                v.layout(x, y, x + w, y + h);
                x += w + gap;
                rowH = Math.max(rowH, h);
            }
        }
    }

    /** The Today week strip: 7 circles (aqua = full, half aqua = half, peach dashed = rest, red slash = missed). */
    public static class Week extends View {
        private int[] st = new int[7];
        private String[] labels = new String[7];
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final android.text.TextPaint tp = new android.text.TextPaint(Paint.ANTI_ALIAS_FLAG);
        private final float d;

        public Week(Context c) {
            super(c);
            d = c.getResources().getDisplayMetrics().density;
            tp.setTypeface(Ui.font(c, 600));
            tp.setTextSize(12 * c.getResources().getDisplayMetrics().scaledDensity);
            tp.setColor(Ui.INK_SOFT);
            tp.setTextAlign(Paint.Align.CENTER);
        }

        public void set(int[] states, String[] dayLabels) {
            st = states;
            labels = dayLabels;
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 7; i++) sb.append(dayLabels[i]).append(' ').append(states[i] == Freedom.FULL ? "full" : states[i] == Freedom.HALF ? "half" : states[i] == Freedom.REST ? "rest" : states[i] == Freedom.MISS ? "missed" : "").append(", ");
            setContentDescription(sb.toString());
            invalidate();
        }

        @Override
        protected void onMeasure(int w, int h) {
            setMeasuredDimension(MeasureSpec.getSize(w), Math.round(58 * d));
        }

        @Override
        protected void onDraw(Canvas c) {
            float cw = getWidth() / 7f, r = Math.min(16 * d, cw / 2 - 3 * d), cy = r + 3 * d;
            for (int i = 0; i < 7; i++) {
                float cx = cw * i + cw / 2;
                int s = st[i];
                p.setStyle(Paint.Style.FILL);
                p.setColor(Ui.CARD);
                if (s == Freedom.FULL) p.setColor(Ui.AQUA);
                if (s == Freedom.REST) p.setColor(Ui.PEACH);
                c.drawCircle(cx, cy, r, p);
                if (s == Freedom.HALF) {
                    p.setColor(Ui.AQUA);
                    c.drawArc(new RectF(cx - r, cy - r, cx + r, cy + r), 90, 180, true, p);
                }
                p.setStyle(Paint.Style.STROKE);
                boolean today = i == 6;
                p.setStrokeWidth((today ? 2.6f : 1.5f) * d);
                p.setColor(today ? Ui.PURPLE : s == Freedom.MISS ? Ui.LINE : Ui.INK);
                if (s == Freedom.REST) p.setPathEffect(new android.graphics.DashPathEffect(new float[]{4 * d, 3 * d}, 0));
                c.drawCircle(cx, cy, r - p.getStrokeWidth() / 2, p);
                p.setPathEffect(null);
                if (s == Freedom.MISS) {
                    p.setColor(0xFFB0283A);
                    p.setStrokeWidth(2 * d);
                    c.drawLine(cx - r * 0.35f, cy + r * 0.45f, cx + r * 0.35f, cy - r * 0.45f, p);
                }
                if (labels[i] != null) c.drawText(labels[i], cx, cy + r + 18 * d, tp);
            }
        }
    }
}
