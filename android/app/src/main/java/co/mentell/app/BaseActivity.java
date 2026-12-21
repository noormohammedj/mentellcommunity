package co.mentell.app;

import android.app.Activity;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Shared shell: app language, cream page, edge-to-edge insets (required when targeting Android 15+). */
public abstract class BaseActivity extends Activity {
    protected LinearLayout page;
    protected ScrollView scroll;

    @Override
    protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Sounds.init(this);
        Money.init(this);
        getWindow().getDecorView().setBackgroundColor(Ui.CREAM);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }

    /** A scrolling column with the system bars padded out. */
    protected LinearLayout makePage() {
        scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Ui.CREAM);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        int p = Ui.dp(this, 18);
        page.setPadding(p, p, p, Ui.dp(this, 32));
        scroll.addView(page, new ScrollView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        FrameLayout root = new FrameLayout(this);
        root.addView(scroll);
        if (Build.VERSION.SDK_INT >= 30) {   // draw edge to edge everywhere, pad for bars, cutouts and the keyboard
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets s = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(s.left, s.top, s.right, s.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        return page;
    }

    /** Page title row with an optional back button. */
    protected void header(String title, boolean back) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        if (back) {
            Button b = Ui.chip(this, getString(R.string.back), false);
            b.setOnClickListener(v -> finish());
            row.addView(b);
            row.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 12), 1));
        }
        TextView t = Ui.text(this, title, 24, 800, Ui.INK);
        row.addView(t, Ui.weight(1));
        row.addView(Ui.logo(this, 34));   // the Mentell mark on every screen
        page.addView(row);
        page.addView(Ui.gap(this, 14));
    }
}
