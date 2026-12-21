package co.mentell.app;

import android.content.Intent;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** First run: pick a language, meet Kuruvi, add loans (or skip). */
public class OnboardActivity extends BaseActivity {
    private KuruviView kuruvi;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        makePage();
        if (Store.lang(this).isEmpty()) languageStep();
        else introStep();
    }

    private void languageStep() {
        LinearLayout mark = Ui.brand(this, 46);
        mark.setGravity(Gravity.CENTER);
        page.addView(mark, Ui.lpMargin(this, -1, -2, 40));
        TextView q = Ui.text(this, "Choose your language\nமொழியைத் தேர்ந்தெடுக்கவும் · भाषा चुनें", 17, 600, Ui.INK);
        q.setGravity(Gravity.CENTER);
        page.addView(q, Ui.lpMargin(this, -1, -2, 24));
        String[] names = {"Tamil (Tanglish)", "English", "हिन्दी"};
        for (int i = 0; i < Lang.CODES.length; i++) {
            final String code = Lang.CODES[i];
            Button btn = Ui.button(this, names[i], i == 0 ? Ui.PURPLE : Ui.CARD, i == 0 ? Ui.CREAM : Ui.INK);
            btn.setOnClickListener(v -> {
                Store.setLang(this, code);
                recreate();   // reload in the chosen language, then show the intro
            });
            page.addView(btn, Ui.lpMargin(this, -1, -2, 14));
        }
    }

    private void introStep() {
        page.addView(Ui.brand(this, 30));
        kuruvi = new KuruviView(this);
        kuruvi.setTapLines(getResources().getStringArray(R.array.kuruvi_tap));
        kuruvi.setState(1, Freedom.BARS, true, false);
        page.addView(kuruvi, Ui.lpMargin(this, -1, -2, 10));
        page.addView(Ui.text(this, getString(R.string.intro_title), 26, 800, Ui.INK), Ui.lpMargin(this, -1, -2, 12));
        String[] beats = getResources().getStringArray(R.array.intro_beats);
        for (int i = 0; i < beats.length; i++) {
            page.addView(Ui.text(this, (i + 1) + ".  " + beats[i], 16, 400, Ui.INK), Ui.lpMargin(this, -1, -2, 10));
        }
        Button add = Ui.button(this, getString(R.string.intro_add), Ui.PURPLE, Ui.CREAM);
        add.setOnClickListener(v -> {
            Store.setOnboarded(this);
            startActivity(new Intent(this, MainActivity.class));
            startActivity(new Intent(this, LoansActivity.class));
            finish();
        });
        page.addView(add, Ui.lpMargin(this, -1, -2, 24));
        Button skip = Ui.button(this, getString(R.string.intro_skip), Ui.CARD, Ui.INK);
        skip.setOnClickListener(v -> {
            Store.setOnboarded(this);
            startActivity(new Intent(this, MainActivity.class));
            finish();
        });
        page.addView(skip, Ui.lpMargin(this, -1, -2, 10));
        TextView note = Ui.text(this, getString(R.string.intro_note), 13, 400, Ui.INK_SOFT);
        note.setGravity(Gravity.CENTER);
        page.addView(note, Ui.lpMargin(this, -1, -2, 16));
        kuruvi.postDelayed(() -> kuruvi.say(getResources().getStringArray(R.array.kuruvi_hi)[0]), 700);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (kuruvi != null) kuruvi.setRunning(true);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (kuruvi != null) kuruvi.setRunning(false);
    }
}
