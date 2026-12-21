package co.mentell.app;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Colours, type and small view helpers. Palette from Noor, 30 Nov 2026. No emoji anywhere. */
public final class Ui {
    public static final int PURPLE = 0xFFA64AC9;
    public static final int YELLOW = 0xFFFCCD04;
    public static final int PEACH = 0xFFFFB48F;
    public static final int CREAM = 0xFFF5E6CC;
    public static final int AQUA = 0xFF17E9E0;
    public static final int INK = 0xFF2B1840;
    public static final int INK_SOFT = 0xFF6B5A78;
    public static final int CARD = 0xFFFFF8EC;
    public static final int LINE = 0x332B1840;

    private static Typeface reg, semi, bold;

    public static Typeface font(Context c, int weight) {
        if (reg == null) {
            try {
                reg = Typeface.createFromAsset(c.getAssets(), "fonts/archivo_regular.ttf");
                semi = Typeface.createFromAsset(c.getAssets(), "fonts/archivo_semibold.ttf");
                bold = Typeface.createFromAsset(c.getAssets(), "fonts/archivo_extrabold.ttf");
            } catch (Exception e) {
                reg = Typeface.DEFAULT;
                semi = Typeface.DEFAULT_BOLD;
                bold = Typeface.DEFAULT_BOLD;
            }
        }
        return weight >= 800 ? bold : weight >= 600 ? semi : reg;
    }

    public static int dp(Context c, float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics()));
    }

    public static GradientDrawable box(int fill, int strokeColor, int strokePx, float radiusPx) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setCornerRadius(radiusPx);
        if (strokePx > 0) g.setStroke(strokePx, strokeColor);
        return g;
    }

    public static TextView text(Context c, CharSequence s, float sp, int weight, int color) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTypeface(font(c, weight));
        t.setTextColor(color);
        t.setLineSpacing(0, 1.15f);
        return t;
    }

    /** Solid button: fill colour + ink or cream text, square-ish corners, ink outline. */
    public static Button button(Context c, CharSequence label, int fill, int textColor) {
        Button b = new Button(c);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        b.setTypeface(font(c, 800));
        b.setTextColor(textColor);
        b.setStateListAnimator(null);
        b.setMinHeight(dp(c, 54));
        b.setPadding(dp(c, 16), dp(c, 10), dp(c, 16), dp(c, 10));
        GradientDrawable bg = box(fill, INK, dp(c, 2), dp(c, 6));
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x332B1840), bg, null));
        return b;
    }

    public static Button chip(Context c, CharSequence label, boolean on) {
        Button b = new Button(c);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setTypeface(font(c, 600));
        b.setStateListAnimator(null);
        b.setMinHeight(dp(c, 44));
        b.setMinimumHeight(dp(c, 44));
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(dp(c, 14), dp(c, 6), dp(c, 14), dp(c, 6));
        chipState(c, b, on);
        return b;
    }

    public static void chipState(Context c, Button b, boolean on) {
        b.setSelected(on);
        b.setTextColor(on ? CREAM : INK);
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x332B1840),
                box(on ? INK : CARD, INK, dp(c, 1.5f), dp(c, 22)), null));
    }

    public static LinearLayout card(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setBackground(box(CARD, INK, dp(c, 2), dp(c, 8)));
        int p = dp(c, 18);
        l.setPadding(p, p, p, p);
        return l;
    }

    public static LinearLayout.LayoutParams lp(int w, int h) {
        return new LinearLayout.LayoutParams(w, h);
    }

    public static LinearLayout.LayoutParams lpMargin(Context c, int w, int h, float top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h);
        p.topMargin = dp(c, top);
        return p;
    }

    public static LinearLayout.LayoutParams weight(float w) {
        return new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, w);
    }

    public static EditText numberField(Context c, String hint) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        styleField(c, e);
        return e;
    }

    public static EditText textField(Context c, String hint) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        styleField(c, e);
        return e;
    }

    private static void styleField(Context c, EditText e) {
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        e.setTypeface(font(c, 600));
        e.setTextColor(INK);
        e.setHintTextColor(INK_SOFT);
        e.setSingleLine(true);
        e.setBackground(box(Color.WHITE, INK, dp(c, 1.5f), dp(c, 6)));
        e.setPadding(dp(c, 14), dp(c, 12), dp(c, 14), dp(c, 12));
        e.setMinHeight(dp(c, 52));
        e.setGravity(Gravity.CENTER_VERTICAL);
    }

    public static View gap(Context c, float h) {
        View v = new View(c);
        v.setLayoutParams(new LinearLayout.LayoutParams(1, dp(c, h)));
        return v;
    }

    public static double num(EditText e) {
        try {
            return Double.parseDouble(e.getText().toString().replace(",", "").trim());
        } catch (Exception ex) {
            return Double.NaN;
        }
    }

    /** ₹1,23,456 in India, £1,234 in the UK: the person's own currency (Money). */
    public static String inr(double v) {
        return Money.fmt(v);
    }

    public static String plain(double v) {
        if (v == Math.rint(v)) return String.valueOf((long) v);
        return String.valueOf(v);
    }

    /** "14 Mar 2029" with month names in the app's language. */
    public static String date(Context c, LocalDate d) {
        if (d == null) return "";
        Locale loc = c.getResources().getConfiguration().getLocales().get(0);
        return d.format(DateTimeFormatter.ofPattern("d MMM yyyy", loc));
    }

    /** The Mentell mark (white "m" on ink, the same mark as the website's favicon), sized in dp. */
    public static android.widget.ImageView logo(Context c, float sizeDp) {
        android.widget.ImageView v = new android.widget.ImageView(c);
        v.setImageResource(R.drawable.logo_mark);
        v.setContentDescription("Mentell");
        v.setLayoutParams(new LinearLayout.LayoutParams(dp(c, sizeDp), dp(c, sizeDp)));
        return v;
    }

    /** Logo + "mentell" wordmark, for the top of a screen. */
    public static LinearLayout brand(Context c, float sizeDp) {
        LinearLayout row = new LinearLayout(c);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.addView(logo(c, sizeDp));
        TextView w = text(c, "mentell", sizeDp * 0.72f, 800, INK);
        w.setPadding(dp(c, 8), 0, 0, 0);
        row.addView(w);
        return row;
    }

    public static boolean isDark(Context c) {
        return (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }
}
