package co.mentell.app;

import android.app.AlertDialog;
import android.app.TimePickerDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.Switch;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class SettingsActivity extends BaseActivity {
    static final String PRIVACY_URL = "https://mentell.co.in/privacy/app/";
    static final String DELETE_URL = "https://mentell.co.in/delete-account/";
    static final String DELETE_WA = "https://wa.me/919629843122?text=";

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        makePage();
        header(getString(R.string.nav_settings), true);

        // language
        page.addView(label(R.string.set_language));
        LinearLayout langs = new LinearLayout(this);
        String[] names = getResources().getStringArray(R.array.lang_names);
        String cur = Store.lang(this);
        List<Button> btns = new ArrayList<>();
        for (int i = 0; i < Lang.CODES.length; i++) {
            final String code = Lang.CODES[i];
            Button c = Ui.chip(this, names[i], code.equals(cur));
            c.setOnClickListener(v -> {
                if (code.equals(Store.lang(this))) return;
                Store.setLang(this, code);
                Intent home = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(home);
            });
            btns.add(c);
            langs.addView(c);
            langs.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        }
        page.addView(langs, Ui.lpMargin(this, -1, -2, 8));

        // currency (2 Dec 2026): picked on the first run from the phone's country, changed only here
        page.addView(label(R.string.set_currency), Ui.lpMargin(this, -1, -2, 24));
        Button money = Ui.chip(this, Money.get().label(), false);
        money.setOnClickListener(v -> {
            final String[] ids = Money.ALL.keySet().toArray(new String[0]);
            String[] curNames = new String[ids.length];
            int at = 0;
            for (int i = 0; i < ids.length; i++) {
                curNames[i] = Money.ALL.get(ids[i]).label();
                if (ids[i].equals(Money.get().id)) at = i;
            }
            new AlertDialog.Builder(this).setTitle(R.string.set_currency).setSingleChoiceItems(curNames, at, (d, which) -> {
                d.dismiss();
                if (ids[which].equals(Money.get().id)) return;
                Store.setCurrency(this, ids[which]);
                Money.init(this);
                startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK));
            }).show();
        });
        page.addView(money, Ui.lpMargin(this, -2, -2, 8));
        page.addView(Ui.text(this, getString(R.string.set_currency_note), 13, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 6));

        // reminders
        page.addView(label(R.string.set_reminders), Ui.lpMargin(this, -1, -2, 24));
        Switch daily = sw(R.string.set_daily, Store.dailyOn(this));
        Switch emi = sw(R.string.set_emi, Store.emiOn(this));
        Button time = Ui.chip(this, timeLabel(Store.remindMinutes(this)), false);
        time.setOnClickListener(v -> {
            int m = Store.remindMinutes(this);
            new TimePickerDialog(this, (tp, h, mi) -> {
                Store.setReminders(this, daily.isChecked(), emi.isChecked(), h * 60 + mi);
                time.setText(timeLabel(h * 60 + mi));
            }, m / 60, m % 60, false).show();
        });
        daily.setOnCheckedChangeListener((x, on) -> Store.setReminders(this, on, emi.isChecked(), Store.remindMinutes(this)));
        emi.setOnCheckedChangeListener((x, on) -> Store.setReminders(this, daily.isChecked(), on, Store.remindMinutes(this)));
        page.addView(daily, Ui.lpMargin(this, -1, -2, 8));
        page.addView(emi, Ui.lpMargin(this, -1, -2, 8));
        LinearLayout tr = new LinearLayout(this);
        tr.setGravity(Gravity.CENTER_VERTICAL);
        tr.addView(Ui.text(this, getString(R.string.set_time), 16, 400, Ui.INK), Ui.weight(1));
        tr.addView(time);
        page.addView(tr, Ui.lpMargin(this, -1, -2, 8));
        Button test = Ui.chip(this, getString(R.string.set_test), false);
        test.setOnClickListener(v -> Reminders.fire(this, true));
        page.addView(test, Ui.lpMargin(this, -2, -2, 10));

        // sound
        page.addView(label(R.string.set_sound_h), Ui.lpMargin(this, -1, -2, 24));
        Switch sound = sw(R.string.set_sound, Store.soundOn(this));
        sound.setOnCheckedChangeListener((x, on) -> {
            Store.setSound(this, on);
            if (on) Sounds.chirp(this);
        });
        page.addView(sound, Ui.lpMargin(this, -1, -2, 8));

        // privacy + data
        page.addView(label(R.string.set_data), Ui.lpMargin(this, -1, -2, 24));
        page.addView(Ui.text(this, getString(R.string.set_data_body), 15, 400, Ui.INK), Ui.lpMargin(this, -1, -2, 6));
        Button priv = Ui.chip(this, getString(R.string.set_privacy), false);
        priv.setOnClickListener(v -> {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(PRIVACY_URL)));
            } catch (Exception ignored) {
            }
        });
        page.addView(priv, Ui.lpMargin(this, -2, -2, 10));
        Button wipe = Ui.button(this, getString(R.string.set_wipe), Ui.CREAM, 0xFFB3261E);
        wipe.setOnClickListener(v -> new AlertDialog.Builder(this)
                .setMessage(R.string.set_wipe_q)
                .setPositiveButton(R.string.set_wipe, (a, bb) -> {
                    Store.wipe(this);
                    startActivity(new Intent(this, OnboardActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK));
                })
                .setNegativeButton(R.string.cancel, null).show());
        page.addView(wipe, Ui.lpMargin(this, -1, -2, 14));

        // Google Play account-deletion rule: the app must offer a way to ask for the account to be deleted.
        // The request goes to Mentell on WhatsApp from the person's own number (same as mentell.co.in/delete-account).
        Button delAcc = Ui.button(this, getString(R.string.set_delete_account), Ui.CREAM, 0xFFB3261E);
        delAcc.setOnClickListener(v -> new AlertDialog.Builder(this)
                .setMessage(R.string.set_delete_account_q)
                .setPositiveButton(R.string.set_delete_account, (a, bb) -> {
                    String who = Account.phone(this);
                    String text = "Please delete my Mentell account" + (who.isEmpty() ? " (this number)" : " (+" + who + ")");
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(DELETE_WA + Uri.encode(text))));
                    } catch (Exception e) {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(DELETE_URL)));
                    }
                    Account.signOut(this);
                })
                .setNegativeButton(R.string.cancel, null).show());
        page.addView(delAcc, Ui.lpMargin(this, -1, -2, 10));

        TextView about = Ui.text(this, getString(R.string.set_about, BuildConfig.VERSION_NAME), 13, 400, Ui.INK_SOFT);
        page.addView(about, Ui.lpMargin(this, -1, -2, 24));
    }

    private TextView label(int res) {
        return Ui.text(this, getString(res), 14, 800, Ui.PURPLE);
    }

    private Switch sw(int res, boolean on) {
        Switch s = new Switch(this);
        s.setText(getString(res));
        s.setTextSize(16);
        s.setTypeface(Ui.font(this, 400));
        s.setTextColor(Ui.INK);
        s.setChecked(on);
        s.setMinHeight(Ui.dp(this, 48));
        return s;
    }

    private String timeLabel(int min) {
        int h = min / 60, m = min % 60;
        int h12 = h % 12 == 0 ? 12 : h % 12;
        return String.format(Locale.US, "%d:%02d %s", h12, m, h < 12 ? "AM" : "PM");
    }
}
