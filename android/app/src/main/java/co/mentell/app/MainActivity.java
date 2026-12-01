package co.mentell.app;

import android.Manifest;
import android.app.Dialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/** Home: Kuruvi's cage, the flip counter to the EMI-free date, and one-tap logging. */
public class MainActivity extends BaseActivity {
    private KuruviView kuruvi;
    private TextView pct, msg, meta, todayLine, dateFull, closerLabel, nextLoan, roadNote, undoText;
    private Widgets.Strip strip;
    private FlipView flipDate, flipCloser;
    private LinearLayout roadBox, noLoansBox, recentBox, undoBar;
    private Button fixYesterday;
    private Widgets.Flow quick;
    private String undoId;
    private final Random rnd = new Random();
    private boolean askedNotif;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (BuildConfig.DEBUG && getIntent().hasExtra("demo")) {   // screenshots only, see Demo.java
            Demo.seed(this, getIntent().getStringExtra("demo"));
            startActivity(new Intent(this, MainActivity.class).putExtra("noAsk", true));
            finish();
            return;
        }
        if (!Store.onboarded(this)) {
            startActivity(new Intent(this, OnboardActivity.class));
            finish();
            return;
        }
        build();
        Reminders.schedule(this);
    }

    private void build() {
        LinearLayout p = makePage();

        // top row: wordmark + loans + settings
        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView mark = Ui.text(this, "Mentell", 26, 800, Ui.PURPLE);
        top.addView(mark, Ui.weight(1));
        Button loans = Ui.chip(this, getString(R.string.nav_loans), false);
        loans.setOnClickListener(v -> startActivity(new Intent(this, LoansActivity.class)));
        Button set = Ui.chip(this, getString(R.string.nav_settings), false);
        set.setOnClickListener(v -> startActivity(new Intent(this, SettingsActivity.class)));
        top.addView(loans);
        top.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        top.addView(set);
        p.addView(top);
        p.addView(Ui.gap(this, 14));

        // Kuruvi's freedom card
        LinearLayout cage = Ui.card(this);
        LinearLayout head = new LinearLayout(this);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.addView(Ui.text(this, getString(R.string.free_title), 20, 800, Ui.INK), Ui.weight(1));
        pct = Ui.text(this, "0%", 26, 800, Ui.PURPLE);
        head.addView(pct);
        cage.addView(head);
        kuruvi = new KuruviView(this);
        kuruvi.setTapLines(getResources().getStringArray(R.array.kuruvi_tap));
        cage.addView(kuruvi);
        msg = Ui.text(this, "", 17, 600, Ui.INK);
        cage.addView(msg);
        cage.addView(Ui.gap(this, 12));
        strip = new Widgets.Strip(this);
        cage.addView(strip);
        meta = Ui.text(this, "", 13, 400, Ui.INK_SOFT);
        cage.addView(meta, Ui.lpMargin(this, -1, -2, 6));
        fixYesterday = Ui.button(this, getString(R.string.fix_yesterday), Ui.YELLOW, Ui.INK);
        fixYesterday.setOnClickListener(v -> openEntry("save", -1));
        cage.addView(fixYesterday, Ui.lpMargin(this, -1, -2, 12));
        TextView rule = Ui.text(this, getString(R.string.free_rule), 13, 400, Ui.INK_SOFT);
        cage.addView(rule, Ui.lpMargin(this, -1, -2, 10));
        p.addView(cage);

        // one-tap saves
        p.addView(Ui.text(this, getString(R.string.quick_title), 15, 600, Ui.INK), Ui.lpMargin(this, -1, -2, 18));
        quick = new Widgets.Flow(this);
        p.addView(quick, Ui.lpMargin(this, -1, -2, 8));

        // undo bar
        undoBar = new LinearLayout(this);
        undoBar.setGravity(Gravity.CENTER_VERTICAL);
        undoBar.setBackground(Ui.box(Ui.INK, Ui.INK, 0, Ui.dp(this, 6)));
        undoBar.setPadding(Ui.dp(this, 14), Ui.dp(this, 6), Ui.dp(this, 6), Ui.dp(this, 6));
        undoText = Ui.text(this, "", 15, 600, Ui.CREAM);
        undoBar.addView(undoText, Ui.weight(1));
        Button undo = Ui.chip(this, getString(R.string.undo), false);
        undo.setOnClickListener(v -> {
            if (undoId != null) Store.removeEntry(this, undoId);
            undoId = null;
            undoBar.setVisibility(View.GONE);
            refresh(true);
        });
        undoBar.addView(undo);
        undoBar.setVisibility(View.GONE);
        p.addView(undoBar, Ui.lpMargin(this, -1, -2, 10));

        // big buttons
        LinearLayout two = new LinearLayout(this);
        Button saved = Ui.button(this, getString(R.string.i_saved), Ui.PURPLE, Ui.CREAM);
        saved.setOnClickListener(v -> openEntry("save", 0));
        Button spent = Ui.button(this, getString(R.string.i_spent), Ui.PEACH, Ui.INK);
        spent.setOnClickListener(v -> openEntry("spend", 0));
        two.addView(saved, Ui.weight(1));
        two.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 10), 1));
        two.addView(spent, Ui.weight(1));
        p.addView(two, Ui.lpMargin(this, -1, -2, 14));
        todayLine = Ui.text(this, "", 15, 600, Ui.INK);
        todayLine.setGravity(Gravity.CENTER);
        p.addView(todayLine, Ui.lpMargin(this, -1, -2, 10));

        // the road: EMI-free date
        LinearLayout road = Ui.card(this);
        road.addView(Ui.text(this, getString(R.string.road_title), 15, 600, Ui.INK_SOFT));
        roadBox = new LinearLayout(this);
        roadBox.setOrientation(LinearLayout.VERTICAL);
        flipDate = new FlipView(this, 34);
        roadBox.addView(flipDate, Ui.lpMargin(this, -1, -2, 10));
        dateFull = Ui.text(this, "", 16, 600, Ui.INK);
        dateFull.setGravity(Gravity.CENTER);
        roadBox.addView(dateFull, Ui.lpMargin(this, -1, -2, 6));
        flipCloser = new FlipView(this, 30);
        flipCloser.setColors(Ui.PURPLE, Ui.CREAM);
        roadBox.addView(flipCloser, Ui.lpMargin(this, -1, -2, 16));
        closerLabel = Ui.text(this, "", 15, 600, Ui.INK);
        closerLabel.setGravity(Gravity.CENTER);
        roadBox.addView(closerLabel, Ui.lpMargin(this, -1, -2, 6));
        nextLoan = Ui.text(this, "", 14, 400, Ui.INK_SOFT);
        nextLoan.setGravity(Gravity.CENTER);
        roadBox.addView(nextLoan, Ui.lpMargin(this, -1, -2, 10));
        road.addView(roadBox);
        roadNote = Ui.text(this, "", 14, 400, Ui.INK);
        road.addView(roadNote, Ui.lpMargin(this, -1, -2, 10));
        noLoansBox = new LinearLayout(this);
        noLoansBox.setOrientation(LinearLayout.VERTICAL);
        noLoansBox.addView(Ui.text(this, getString(R.string.road_empty), 16, 400, Ui.INK), Ui.lpMargin(this, -1, -2, 8));
        Button add = Ui.button(this, getString(R.string.add_loans), Ui.YELLOW, Ui.INK);
        add.setOnClickListener(v -> startActivity(new Intent(this, LoansActivity.class)));
        noLoansBox.addView(add, Ui.lpMargin(this, -1, -2, 12));
        road.addView(noLoansBox);
        p.addView(road, Ui.lpMargin(this, -1, -2, 18));

        // recent entries
        LinearLayout rec = Ui.card(this);
        rec.addView(Ui.text(this, getString(R.string.recent_title), 15, 600, Ui.INK_SOFT));
        recentBox = new LinearLayout(this);
        recentBox.setOrientation(LinearLayout.VERTICAL);
        rec.addView(recentBox);
        p.addView(rec, Ui.lpMargin(this, -1, -2, 18));

        TextView local = Ui.text(this, getString(R.string.data_local), 13, 400, Ui.INK_SOFT);
        local.setGravity(Gravity.CENTER);
        p.addView(local, Ui.lpMargin(this, -1, -2, 18));
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (kuruvi == null) return;
        kuruvi.setRunning(true);
        refresh(true);
        askNotifications();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (kuruvi != null) kuruvi.setRunning(false);
    }

    private void askNotifications() {
        if (askedNotif || Build.VERSION.SDK_INT < 33 || getIntent().getBooleanExtra("noAsk", false)) return;
        askedNotif = true;
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
        }
    }

    /* ---------------- render ---------------- */

    private void refresh(boolean animate) {
        List<Store.Entry> all = Store.entries(this);
        Freedom f = Freedom.of(this, all);
        Payoff.Road road = Payoff.road(Store.loans(this), all, Store.roadStart(this));
        String today = Store.today(), yday = Store.day(-1);
        boolean loggedToday = Store.loggedOn(all, today);

        // Kuruvi
        int locks = road == null ? 0 : road.openLoans();
        kuruvi.setState(locks, f.barsLeft(), !loggedToday && f.pct < 1, f.pct >= 1);
        pct.setText(Math.round(f.pct * 100) + "%");
        String m;
        if (f.pct >= 1) m = getString(R.string.free_done);
        else if (f.today == Freedom.FULL) m = getString(R.string.free_full);
        else if (f.today == Freedom.HALF) m = getString(R.string.free_half);
        else if (f.yesterdayMissed) m = getString(R.string.free_missed1);
        else m = getString(R.string.free_none);
        msg.setText(m);
        strip.set(f);
        meta.setText(getString(R.string.free_meta, f.day, f.logged, f.missed));
        fixYesterday.setVisibility(f.yesterdayMissed && f.today != Freedom.FULL ? View.VISIBLE : View.GONE);

        // quick saves
        quick.removeAllViews();
        String[] qn = getResources().getStringArray(R.array.quick_names);
        int[] qa = getResources().getIntArray(R.array.quick_amounts);
        for (int i = 0; i < qn.length && i < qa.length; i++) {
            final String name = qn[i];
            final int amt = qa[i];
            Button b = Ui.chip(this, "+" + Ui.inr(amt) + "  " + name, false);
            b.setOnClickListener(v -> logEntry("save", name, amt, today, "quick"));
            quick.addView(b);
        }

        todayLine.setText(getString(R.string.today_line, Ui.inr(Store.sumDay(all, today, "save")), Ui.inr(Store.sumDay(all, today, "spend"))));

        // road
        boolean hasRoad = road != null && !road.loans.isEmpty();
        roadBox.setVisibility(hasRoad ? View.VISIBLE : View.GONE);
        noLoansBox.setVisibility(road == null ? View.VISIBLE : View.GONE);
        StringBuilder note = new StringBuilder();
        if (hasRoad) {
            if (road.now.capped) {
                flipDate.set("--", false);
                dateFull.setText(getString(R.string.road_capped));
            } else {
                LocalDate free = road.freeDate();
                String code = free.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"));
                String before = Store.lastShown(this, "date");
                flipDate.set(before != null && !before.equals(code) ? before : code, false);
                flipDate.set(code, animate && before != null);
                Store.setLastShown(this, "date", code);
                dateFull.setText(Ui.date(this, free));
            }
            int days = (int) Math.floor(road.gainDays);
            String closer = String.valueOf(days);
            String beforeC = Store.lastShown(this, "closer");
            flipCloser.set(beforeC != null && !beforeC.equals(closer) && beforeC.length() == closer.length() ? beforeC : closer, false);
            flipCloser.set(closer, animate && beforeC != null);
            Store.setLastShown(this, "closer", closer);
            closerLabel.setText(getResources().getQuantityString(R.plurals.days_closer, days, days));
            // next loan to close
            int best = -1;
            for (int i = 0; i < road.loans.size(); i++) {
                Double e = road.now.ends[i];
                if (e == null || e <= road.elapsed) continue;
                if (best < 0 || e < road.now.ends[best]) best = i;
            }
            nextLoan.setText(best >= 0 ? getString(R.string.next_loan, road.loans.get(best).name, Ui.date(this, road.loanEnd(best))) : "");
        }
        if (road != null && !road.stuck.isEmpty()) {
            for (Store.Loan l : road.stuck) note.append(getString(R.string.loan_stuck, l.name)).append('\n');
        }
        roadNote.setText(note.toString().trim());
        roadNote.setVisibility(note.length() > 0 ? View.VISIBLE : View.GONE);

        // recent
        recentBox.removeAllViews();
        List<Store.Entry> rec = new ArrayList<>();
        for (int i = all.size() - 1; i >= 0; i--) {
            Store.Entry e = all.get(i);
            if (today.equals(e.date) || yday.equals(e.date)) rec.add(e);
        }
        if (rec.isEmpty()) {
            recentBox.addView(Ui.text(this, getString(R.string.recent_empty), 15, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 8));
        }
        for (Store.Entry e : rec) {
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            String label = e.cat + (yday.equals(e.date) ? "  (" + getString(R.string.yesterday) + ")" : "");
            row.addView(Ui.text(this, label, 15, 400, Ui.INK), Ui.weight(1));
            TextView amt = Ui.text(this, (e.isSave() ? "+ " : "- ") + Ui.inr(e.amount), 16, 800, e.isSave() ? Ui.PURPLE : Ui.INK);
            row.addView(amt);
            Button del = Ui.chip(this, getString(R.string.remove), false);
            del.setContentDescription(getString(R.string.remove) + " " + label);
            final String id = e.id;
            del.setOnClickListener(v -> {
                Store.removeEntry(this, id);
                refresh(true);
            });
            row.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 10), 1));
            row.addView(del);
            recentBox.addView(row, Ui.lpMargin(this, -1, -2, 8));
        }
    }

    /* ---------------- logging ---------------- */

    private void logEntry(String kind, String cat, double amount, String date, String source) {
        if (!(amount > 0)) return;
        boolean wasLogged = Store.loggedOn(Store.entries(this), Store.today());
        Store.Entry e = Store.addEntry(this, kind, cat, amount, date, source);
        undoId = e.id;
        undoText.setText(getString(kind.equals("save") ? R.string.undo_saved : R.string.undo_spent, Ui.inr(amount), cat));
        undoBar.setVisibility(View.VISIBLE);
        undoBar.removeCallbacks(hideUndo);
        undoBar.postDelayed(hideUndo, 8000);
        refresh(true);
        kuruvi.cheer();
        String[] lines = getResources().getStringArray(kind.equals("save") ? R.array.kuruvi_saved : R.array.kuruvi_spent);
        String line = !wasLogged && Store.today().equals(date) ? getString(R.string.kuruvi_out) : lines[rnd.nextInt(lines.length)];
        kuruvi.say(line);
        scroll.smoothScrollTo(0, 0);
    }

    private final Runnable hideUndo = () -> {
        if (undoBar != null) undoBar.setVisibility(View.GONE);
        undoId = null;
    };

    /** A bottom sheet: category chips, amount, today / yesterday. */
    private void openEntry(String kind, int dayOffset) {
        final boolean save = kind.equals("save");
        Dialog dlg = new Dialog(this);
        dlg.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad = Ui.dp(this, 20);
        box.setPadding(pad, pad, pad, pad);
        box.setBackground(Ui.box(Ui.CREAM, Ui.INK, Ui.dp(this, 2), Ui.dp(this, 10)));
        box.addView(Ui.text(this, getString(save ? R.string.entry_save_q : R.string.entry_spend_q), 20, 800, Ui.INK));

        String[] cats = getResources().getStringArray(save ? R.array.save_cats : R.array.spend_cats);
        int[] amts = getResources().getIntArray(R.array.save_amounts);
        Widgets.Flow flow = new Widgets.Flow(this);
        final String[] chosen = {cats[0]};
        EditText amount = Ui.numberField(this, getString(R.string.amount_hint));
        if (save && amts.length > 0) amount.setText(String.valueOf(amts[0]));
        List<Button> chips = new ArrayList<>();
        for (int i = 0; i < cats.length; i++) {
            final int idx = i;
            Button c = Ui.chip(this, cats[i], i == 0);
            c.setOnClickListener(v -> {
                chosen[0] = cats[idx];
                for (Button o : chips) Ui.chipState(this, o, o == c);
                if (save && idx < amts.length) amount.setText(String.valueOf(amts[idx]));
            });
            chips.add(c);
            flow.addView(c);
        }
        box.addView(flow, Ui.lpMargin(this, -1, -2, 14));
        box.addView(Ui.text(this, getString(R.string.amount_label), 14, 600, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 16));
        box.addView(amount, Ui.lpMargin(this, -1, -2, 6));

        LinearLayout days = new LinearLayout(this);
        final int[] off = {dayOffset};
        Button tBtn = Ui.chip(this, getString(R.string.today), dayOffset == 0);
        Button yBtn = Ui.chip(this, getString(R.string.yesterday), dayOffset == -1);
        tBtn.setOnClickListener(v -> { off[0] = 0; Ui.chipState(this, tBtn, true); Ui.chipState(this, yBtn, false); });
        yBtn.setOnClickListener(v -> { off[0] = -1; Ui.chipState(this, tBtn, false); Ui.chipState(this, yBtn, true); });
        days.addView(tBtn);
        days.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        days.addView(yBtn);
        box.addView(days, Ui.lpMargin(this, -1, -2, 14));

        TextView err = Ui.text(this, "", 14, 600, 0xFFB3261E);
        box.addView(err, Ui.lpMargin(this, -1, -2, 6));
        Button go = Ui.button(this, getString(save ? R.string.entry_save_btn : R.string.entry_spend_btn), save ? Ui.PURPLE : Ui.PEACH, save ? Ui.CREAM : Ui.INK);
        go.setOnClickListener(v -> {
            double a = Ui.num(amount);
            if (!(a > 0) || a > 10_00_00_000) {
                err.setText(getString(R.string.amount_error));
                return;
            }
            dlg.dismiss();
            logEntry(kind, chosen[0], a, Store.day(off[0]), "manual");
        });
        box.addView(go, Ui.lpMargin(this, -1, -2, 8));

        dlg.setContentView(box);
        Window w = dlg.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(0));
            w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            w.setGravity(Gravity.BOTTOM);
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        }
        dlg.show();
    }
}
