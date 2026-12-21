package co.mentell.app;

import android.Manifest;
import android.app.Dialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.AbsoluteSizeSpan;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * Home, in three tabs (the same design as the website tracker, Dec 2026):
 *   Today     the scene (sky by time of day, brass cage, Kuruvi), freedom %, streak, grains, flight level,
 *             a 7-day strip, ONE Log button that opens the log sheet, rest days, the next step.
 *   Way out   which loan to pay first, when each one closes, this month's move, freedom tasks.
 *   Progress  the 30-day bar, one-tap saves, the EMI-free date flip counter, recent entries.
 * After each log a reward card shows grains, the streak, how much closer the date moved and the level.
 */
public class MainActivity extends BaseActivity {
    private static final String NOOR = "919629843122";

    private KuruviView kuruvi;
    private TextView pct, pctLabel, msg, meta, todayLine, dateFull, closerLabel, nextLoan, roadNote, undoText, streakChip, grainsChip, levelPill;
    private Widgets.Strip strip;
    private Widgets.Week week;
    private FlipView flipDate, flipCloser;
    private FrameLayout scene;
    private View sun;
    private LinearLayout roadBox, noLoansBox, recentBox, undoBar, paneToday, paneWay, paneProgress, paneLocked, restBox, nextCard, wayBox;
    private TextView nextText;
    private Button fixYesterday, logBtn, restBtn;
    private final List<Button> tabs = new ArrayList<>();
    private Widgets.Flow quick;
    private String undoId;
    private final Random rnd = new Random();
    private boolean askedNotif;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (BuildConfig.DEBUG && getIntent().hasExtra("demo")) {   // screenshots only, see Demo.java
            Demo.seed(this, getIntent().getStringExtra("demo"));
            Intent go = new Intent(this, MainActivity.class).putExtra("noAsk", true);
            if (getIntent().hasExtra("tab")) Store.setTab(this, getIntent().getStringExtra("tab"));
            startActivity(go);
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

    /* ---------------- layout ---------------- */

    private void build() {
        LinearLayout p = makePage();

        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.addView(Ui.brand(this, 30), Ui.weight(1));
        Button plan = Ui.chip(this, getString(R.string.nav_plan), false);
        plan.setOnClickListener(v -> startActivity(new Intent(this, PlanActivity.class)));
        top.addView(plan);
        top.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        Button loans = Ui.chip(this, getString(R.string.nav_loans), false);
        loans.setOnClickListener(v -> startActivity(new Intent(this, LoansActivity.class)));
        Button set = Ui.chip(this, getString(R.string.nav_settings), false);
        set.setOnClickListener(v -> startActivity(new Intent(this, SettingsActivity.class)));
        top.addView(loans);
        top.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        top.addView(set);
        p.addView(top);

        // tabs
        LinearLayout tabRow = new LinearLayout(this);
        int tp = Ui.dp(this, 4);
        tabRow.setPadding(tp, tp, tp, tp);
        tabRow.setBackground(Ui.box(Ui.CARD, Ui.LINE, Ui.dp(this, 1), Ui.dp(this, 14)));
        String[] names = {getString(R.string.tab_today), getString(R.string.tab_way), getString(R.string.tab_progress)};
        String[] keys = {"today", "way", "progress"};
        float[] w = {1f, 1.5f, 1f};
        for (int i = 0; i < 3; i++) {
            Button t = new Button(this);
            t.setText(names[i]);
            t.setAllCaps(false);
            t.setTextSize(14);
            t.setTypeface(Ui.font(this, 600));
            t.setStateListAnimator(null);
            t.setMinHeight(Ui.dp(this, 42));
            t.setMinimumHeight(Ui.dp(this, 42));
            t.setPadding(Ui.dp(this, 4), 0, Ui.dp(this, 4), 0);
            t.setTag(keys[i]);
            final String k = keys[i];
            t.setOnClickListener(v -> { setTab(k); scroll.smoothScrollTo(0, 0); });
            tabs.add(t);
            tabRow.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, w[i]));
        }
        p.addView(tabRow, Ui.lpMargin(this, -1, -2, 14));

        paneToday = pane(p);
        paneWay = pane(p);
        paneProgress = pane(p);
        paneLocked = pane(p);
        buildLocked(paneLocked);
        buildToday(paneToday);
        buildWay(paneWay);
        buildProgress(paneProgress);
        // the EMI-free date is free; a new person without the plan starts there (same order as the website)
        setTab(Account.paid(this) ? Store.tab(this) : "way");
    }

    /** Rs99 plan card shown in place of Today and Progress until the plan is active (Noor, 21 Dec 2026: same as the website). */
    private void buildLocked(LinearLayout p) {
        LinearLayout card = Ui.card(this);
        card.addView(Ui.logo(this, 44));
        card.addView(Ui.text(this, getString(R.string.lock_title), 20, 800, Ui.INK), Ui.lpMargin(this, -1, -2, 12));
        card.addView(Ui.text(this, getString(R.string.lock_body), 15, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 8));
        Button go = Ui.button(this, getString(R.string.lock_cta), Ui.YELLOW, Ui.INK);
        go.setOnClickListener(v -> startActivity(new Intent(this, PlanActivity.class)));
        card.addView(go, Ui.lpMargin(this, -1, -2, 16));
        p.addView(card);
    }

    private LinearLayout pane(LinearLayout parent) {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        parent.addView(l, Ui.lpMargin(this, -1, -2, 14));
        return l;
    }

    private TextView pill(int fill, int color) {
        TextView t = Ui.text(this, "", 14, 600, color);
        t.setBackground(Ui.box(fill, fill, 0, Ui.dp(this, 99)));
        t.setPadding(Ui.dp(this, 12), Ui.dp(this, 6), Ui.dp(this, 12), Ui.dp(this, 6));
        return t;
    }

    private void buildToday(LinearLayout p) {
        LinearLayout chips = new LinearLayout(this);
        streakChip = pill(Ui.CARD, Ui.INK);
        grainsChip = pill(Ui.CARD, Ui.INK);
        chips.addView(streakChip);
        chips.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        chips.addView(grainsChip);
        p.addView(chips);

        scene = new FrameLayout(this);
        scene.setClipToOutline(true);
        sun = new View(this);
        FrameLayout.LayoutParams sl = new FrameLayout.LayoutParams(Ui.dp(this, 46), Ui.dp(this, 46), Gravity.TOP | Gravity.END);
        sl.setMargins(0, Ui.dp(this, 20), Ui.dp(this, 22), 0);
        scene.addView(sun, sl);
        kuruvi = new KuruviView(this);
        kuruvi.setTapLines(getResources().getStringArray(R.array.kuruvi_tap));
        FrameLayout.LayoutParams kl = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM);
        kl.bottomMargin = Ui.dp(this, 4);
        scene.addView(kuruvi, kl);
        LinearLayout pc = new LinearLayout(this);
        pc.setOrientation(LinearLayout.VERTICAL);
        pct = Ui.text(this, "0%", 56, 800, Ui.INK);
        pct.setIncludeFontPadding(false);
        pctLabel = Ui.text(this, getString(R.string.free_title).toUpperCase(), 11, 800, Ui.INK);
        pctLabel.setLetterSpacing(0.08f);
        pc.addView(pct);
        pc.addView(pctLabel);
        FrameLayout.LayoutParams pl = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START);
        pl.setMargins(Ui.dp(this, 18), Ui.dp(this, 14), 0, 0);
        scene.addView(pc, pl);
        levelPill = Ui.text(this, "", 12, 800, Ui.CREAM);
        levelPill.setBackground(Ui.box(0xC72B1840, 0, 0, Ui.dp(this, 10)));
        levelPill.setPadding(Ui.dp(this, 10), Ui.dp(this, 6), Ui.dp(this, 10), Ui.dp(this, 6));
        FrameLayout.LayoutParams ll = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.END);
        ll.setMargins(0, 0, Ui.dp(this, 12), Ui.dp(this, 12));
        scene.addView(levelPill, ll);
        p.addView(scene, new LinearLayout.LayoutParams(-1, Ui.dp(this, 322)) {{ topMargin = Ui.dp(MainActivity.this, 12); }});

        week = new Widgets.Week(this);
        p.addView(week, Ui.lpMargin(this, -1, -2, 14));
        msg = Ui.text(this, "", 16, 400, Ui.INK);
        p.addView(msg, Ui.lpMargin(this, -1, -2, 8));

        logBtn = Ui.button(this, "", Ui.PURPLE, Ui.CREAM);
        logBtn.setBackground(Ui.box(0xFF7E2FA0, 0xFF7E2FA0, 0, Ui.dp(this, 18)));
        logBtn.setMinHeight(Ui.dp(this, 72));
        logBtn.setOnClickListener(v -> openEntry("save", 0));
        p.addView(logBtn, Ui.lpMargin(this, -1, -2, 14));

        // undo bar
        undoBar = new LinearLayout(this);
        undoBar.setGravity(Gravity.CENTER_VERTICAL);
        undoBar.setBackground(Ui.box(Ui.INK, Ui.INK, 0, Ui.dp(this, 12)));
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

        // rest day
        restBox = new LinearLayout(this);
        restBox.setOrientation(LinearLayout.VERTICAL);
        restBox.setBackground(Ui.box(0xFFFCDCC6, 0, 0, Ui.dp(this, 16)));
        int rp = Ui.dp(this, 14);
        restBox.setPadding(rp, rp, rp, rp);
        restBox.addView(Ui.text(this, getString(R.string.rest_hint), 14, 400, Ui.INK));
        LinearLayout rb = new LinearLayout(this);
        restBtn = outline("");
        restBtn.setOnClickListener(v -> useRest());
        Button yBtn = outline(getString(R.string.fix_yesterday));
        yBtn.setOnClickListener(v -> openEntry("save", -1));
        rb.addView(restBtn, Ui.weight(1));
        rb.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        rb.addView(yBtn, Ui.weight(1));
        restBox.addView(rb, Ui.lpMargin(this, -1, -2, 10));
        p.addView(restBox, Ui.lpMargin(this, -1, -2, 12));

        // next step
        nextCard = new LinearLayout(this);
        nextCard.setOrientation(LinearLayout.VERTICAL);
        nextCard.setBackground(Ui.box(Ui.CARD, 0, 0, Ui.dp(this, 16)));
        nextCard.setPadding(rp, rp, rp, rp);
        TextView nh = Ui.text(this, getString(R.string.next_step).toUpperCase(), 11, 800, 0xFF7E2FA0);
        nh.setLetterSpacing(0.08f);
        nextCard.addView(nh);
        nextText = Ui.text(this, "", 16, 600, Ui.INK);
        nextCard.addView(nextText, Ui.lpMargin(this, -1, -2, 2));
        nextCard.addView(Ui.text(this, getString(R.string.see_plan) + "  →", 14, 600, 0xFF7E2FA0), Ui.lpMargin(this, -1, -2, 4));
        nextCard.setOnClickListener(v -> { setTab("way"); scroll.smoothScrollTo(0, 0); });
        p.addView(nextCard, Ui.lpMargin(this, -1, -2, 12));
    }

    private Button outline(String label) {
        Button b = Ui.button(this, label, 0x00000000, Ui.INK);
        b.setTextSize(14);
        b.setBackground(Ui.box(0x00000000, Ui.INK, Ui.dp(this, 1.5f), Ui.dp(this, 14)));
        return b;
    }

    private void buildWay(LinearLayout p) {
        wayBox = new LinearLayout(this);
        wayBox.setOrientation(LinearLayout.VERTICAL);
        p.addView(wayBox);
    }

    private void buildProgress(LinearLayout p) {
        LinearLayout cage = Ui.card(this);
        cage.addView(Ui.text(this, getString(R.string.free_title), 20, 800, Ui.INK));
        strip = new Widgets.Strip(this);
        cage.addView(strip, Ui.lpMargin(this, -1, -2, 10));
        meta = Ui.text(this, "", 13, 400, Ui.INK_SOFT);
        cage.addView(meta, Ui.lpMargin(this, -1, -2, 6));
        fixYesterday = Ui.button(this, getString(R.string.fix_yesterday), Ui.YELLOW, Ui.INK);
        fixYesterday.setOnClickListener(v -> openEntry("save", -1));
        cage.addView(fixYesterday, Ui.lpMargin(this, -1, -2, 12));
        cage.addView(Ui.text(this, getString(R.string.free_rule), 13, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 10));
        p.addView(cage);

        p.addView(Ui.text(this, getString(R.string.quick_title), 15, 600, Ui.INK), Ui.lpMargin(this, -1, -2, 18));
        quick = new Widgets.Flow(this);
        p.addView(quick, Ui.lpMargin(this, -1, -2, 8));
        todayLine = Ui.text(this, "", 15, 600, Ui.INK);
        p.addView(todayLine, Ui.lpMargin(this, -1, -2, 10));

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

    private void setTab(String k) {
        Store.setTab(this, k);
        for (Button t : tabs) {
            boolean on = k.equals(t.getTag());
            t.setTextColor(on ? Ui.CREAM : Ui.INK_SOFT);
            t.setBackground(Ui.box(on ? Ui.INK : 0x00000000, 0, 0, Ui.dp(this, 10)));
        }
        boolean open = "way".equals(k) || Account.paid(this);
        paneToday.setVisibility(open && "today".equals(k) ? View.VISIBLE : View.GONE);
        paneWay.setVisibility("way".equals(k) ? View.VISIBLE : View.GONE);
        paneProgress.setVisibility(open && "progress".equals(k) ? View.VISIBLE : View.GONE);
        paneLocked.setVisibility(open ? View.GONE : View.VISIBLE);
        if (kuruvi != null) kuruvi.setRunning(open && "today".equals(k));
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (kuruvi == null) return;
        setTab(Store.tab(this));   // the plan may have just been bought or ended
        refresh(true);
        Billing.get(this).resume();   // finish a Play purchase the app was closed during
        Sync.soon(this);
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

    private static int sky() {
        int h = LocalTime.now().getHour();
        return h >= 5 && h < 10 ? 0 : h >= 10 && h < 16 ? 1 : h >= 16 && h < 19 ? 2 : 3;
    }

    private void refresh(boolean animate) {
        List<Store.Entry> all = Store.entries(this);
        Freedom f = Freedom.of(this, all);
        Game g = Game.of(this, all, f);
        Payoff.Road road = Payoff.road(Store.loans(this), all, Store.roadStart(this));
        String today = Store.today(), yday = Store.day(-1);
        boolean loggedToday = Store.loggedOn(all, today);
        boolean free = f.pct >= 1;

        /* ----- Today ----- */
        int s = sky();
        int[][] skies = {{0xFFFFD9C2, 0xFFFFB48F, 0xFFFCCD04}, {0xFFB9F6F2, 0xFFE4FBF9, Ui.CREAM}, {0xFF5B2A7A, Ui.PURPLE, Ui.PEACH}, {0xFF1C0F2C, Ui.INK, 0xFF7E2FA0}};
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, skies[s]);
        bg.setCornerRadius(Ui.dp(this, 24));
        scene.setBackground(bg);
        boolean darkSky = s >= 2;
        sun.setBackground(Ui.box(s == 3 ? Ui.CREAM : Ui.YELLOW, 0, 0, Ui.dp(this, 23)));
        sun.setAlpha(s == 3 ? 0.85f : 1f);
        pct.setTextColor(darkSky ? Ui.CREAM : Ui.INK);
        pctLabel.setTextColor(darkSky ? Ui.CREAM : Ui.INK);
        int locks = road == null ? 0 : road.openLoans();
        kuruvi.setState(locks, f.barsLeft(), !loggedToday && !free, free);
        pct.setText(Math.round(f.pct * 100) + "%");
        String[] lvl = getResources().getStringArray(R.array.level_names);
        levelPill.setText(getString(R.string.level_fmt, g.level, lvl[g.level - 1]));
        streakChip.setText(getResources().getQuantityString(R.plurals.streak_days, g.streak, g.streak));
        grainsChip.setText(getString(R.string.grains_fmt, g.grains));

        String[] wk = getResources().getStringArray(R.array.week_short);
        String[] labels = new String[7];
        for (int i = 0; i < 7; i++) labels[i] = wk[LocalDate.parse(g.weekDays[i]).getDayOfWeek().getValue() % 7];
        week.set(g.week, labels);

        String m;
        if (free) m = getString(R.string.free_done);
        else if (f.today == Freedom.FULL) m = getString(R.string.free_full);
        else if (f.today == Freedom.HALF) m = getString(R.string.free_half);
        else if (g.yesterdayMissed) m = getString(R.string.say_missed);
        else m = getString(R.string.free_none);
        msg.setText(m);

        long minsLeft = Math.max(0, java.time.Duration.between(java.time.LocalDateTime.now(), LocalDate.now().plusDays(1).atStartOfDay()).toMinutes());
        String l1 = loggedToday ? getString(R.string.log_more) : getString(R.string.log_today);
        String l2 = loggedToday ? getString(R.string.log_more_sub) : getString(R.string.log_today_sub, (int) (minsLeft / 60), (int) (minsLeft % 60));
        SpannableStringBuilder sb = new SpannableStringBuilder(l1 + "\n" + l2);
        sb.setSpan(new AbsoluteSizeSpan(13, true), l1.length() + 1, sb.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        logBtn.setText(sb);
        logBtn.setTextSize(19);

        restBox.setVisibility(g.yesterdayMissed && !free ? View.VISIBLE : View.GONE);
        restBtn.setText(getString(R.string.rest_btn) + "\n" + (g.restCost > 0 ? getString(R.string.rest_cost, g.restCost) : getString(R.string.rest_free)));
        restBtn.setEnabled(g.restCost == 0 || g.grains >= g.restCost);
        restBtn.setAlpha(restBtn.isEnabled() ? 1f : 0.45f);

        List<Integer> order = road != null && road.loans != null && !road.loans.isEmpty() ? Payoff.avalanche(road.loans) : null;
        if (order != null) {
            Store.Loan l0 = road.loans.get(order.get(0));
            nextText.setText(l0.name + " · " + Ui.plain(l0.rate) + "%");
            nextCard.setVisibility(View.VISIBLE);
        } else nextCard.setVisibility(View.GONE);

        /* ----- Way out ----- */
        renderWay(road, order, all);

        /* ----- Progress ----- */
        strip.set(f);
        meta.setText(getString(R.string.free_meta, f.day, f.logged, f.missed));
        fixYesterday.setVisibility(f.yesterdayMissed && f.today != Freedom.FULL ? View.VISIBLE : View.GONE);
        quick.removeAllViews();
        String[] qn = getResources().getStringArray(R.array.quick_names);
        int[] qa = getResources().getIntArray(R.array.quick_amounts);
        for (int i = 0; i < qn.length && i < qa.length; i++) {
            final String name = qn[i];
            final int amt = Money.quick(qa[i]);
            Button b = Ui.chip(this, "+" + Ui.inr(amt) + "  " + name, false);
            b.setOnClickListener(v -> logEntry("save", name, amt, today, "quick"));
            quick.addView(b);
        }
        todayLine.setText(getString(R.string.today_line, Ui.inr(Store.sumDay(all, today, "save")), Ui.inr(Store.sumDay(all, today, "spend"))));

        boolean hasRoad = road != null && !road.loans.isEmpty();
        roadBox.setVisibility(hasRoad ? View.VISIBLE : View.GONE);
        noLoansBox.setVisibility(road == null ? View.VISIBLE : View.GONE);
        StringBuilder note = new StringBuilder();
        if (hasRoad) {
            if (road.now.capped) {
                flipDate.set("--", false);
                dateFull.setText(getString(R.string.road_capped));
            } else {
                LocalDate fd = road.freeDate();
                String code = fd.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"));
                String before = Store.lastShown(this, "date");
                flipDate.set(before != null && !before.equals(code) ? before : code, false);
                flipDate.set(code, animate && before != null);
                Store.setLastShown(this, "date", code);
                dateFull.setText(Ui.date(this, fd));
            }
            int days = (int) Math.floor(road.gainDays);
            String closer = String.valueOf(days);
            String beforeC = Store.lastShown(this, "closer");
            flipCloser.set(beforeC != null && !beforeC.equals(closer) && beforeC.length() == closer.length() ? beforeC : closer, false);
            flipCloser.set(closer, animate && beforeC != null);
            Store.setLastShown(this, "closer", closer);
            closerLabel.setText(getResources().getQuantityString(R.plurals.days_closer, days, days));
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

        recentBox.removeAllViews();
        List<Store.Entry> rec = new ArrayList<>();
        for (int i = all.size() - 1; i >= 0; i--) {
            Store.Entry e = all.get(i);
            if (today.equals(e.date) || yday.equals(e.date)) rec.add(e);
        }
        if (rec.isEmpty()) recentBox.addView(Ui.text(this, getString(R.string.recent_empty), 15, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 8));
        for (Store.Entry e : rec) {
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            String label = e.cat + (yday.equals(e.date) ? "  (" + getString(R.string.yesterday) + ")" : "");
            row.addView(Ui.text(this, label, 15, 400, Ui.INK), Ui.weight(1));
            row.addView(Ui.text(this, (e.isSave() ? "+ " : "- ") + Ui.inr(e.amount), 16, 800, e.isSave() ? 0xFF0B7A75 : Ui.INK));
            Button del = Ui.chip(this, getString(R.string.remove), false);
            del.setContentDescription(getString(R.string.remove) + " " + label);
            final String id = e.id;
            del.setOnClickListener(v -> { Store.removeEntry(this, id); refresh(true); });
            row.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 10), 1));
            row.addView(del);
            recentBox.addView(row, Ui.lpMargin(this, -1, -2, 8));
        }
    }

    private TextView eyebrow(String s) {
        TextView t = Ui.text(this, s.toUpperCase(), 12, 800, 0xFF7E2FA0);
        t.setLetterSpacing(0.08f);
        return t;
    }

    private static boolean isCard(Store.Loan l) {
        String n = l.name == null ? "" : l.name.toLowerCase();
        return n.contains("card") || n.contains("कार्ड") || n.contains("கார்டு");
    }

    private void renderWay(Payoff.Road road, List<Integer> order, List<Store.Entry> all) {
        LinearLayout p = wayBox;
        p.removeAllViews();
        p.addView(Ui.text(this, getString(R.string.way_title), 26, 800, Ui.INK));
        if (order == null) {
            p.addView(Ui.text(this, getString(R.string.way_none), 16, 400, Ui.INK), Ui.lpMargin(this, -1, -2, 8));
            Button add = Ui.button(this, getString(R.string.add_loans), Ui.YELLOW, Ui.INK);
            add.setOnClickListener(v -> startActivity(new Intent(this, LoansActivity.class)));
            p.addView(add, Ui.lpMargin(this, -1, -2, 12));
        } else {
            // three dates
            LinearLayout dates = new LinearLayout(this);
            dates.setBackground(Ui.box(Ui.CARD, Ui.INK, Ui.dp(this, 1.5f), Ui.dp(this, 16)));
            dates.setClipToOutline(true);
            String base = road.base.capped ? "--" : Ui.date(this, Payoff.dateAt(road.start, road.base.months));
            String now = road.now.capped ? "--" : Ui.date(this, road.freeDate());
            dates.addView(dateCol(getString(R.string.way_now), base, false), Ui.weight(1));
            dates.addView(dateCol(getString(R.string.way_road), now, true), Ui.weight(1));
            int days = (int) Math.round(road.gainDays);
            dates.addView(dateCol(getString(R.string.way_closer), getResources().getQuantityString(R.plurals.days_n, days, days), false), Ui.weight(1));
            p.addView(dates, Ui.lpMargin(this, -1, -2, 12));

            p.addView(eyebrow(getString(R.string.way_steps)), Ui.lpMargin(this, -1, -2, 18));
            for (int k = 0; k < order.size(); k++) {
                int idx = order.get(k);
                Store.Loan l = road.loans.get(idx);
                LinearLayout c = new LinearLayout(this);
                c.setOrientation(LinearLayout.HORIZONTAL);
                c.setBackground(Ui.box(k == 0 ? 0xFFFCDCC6 : Ui.CARD, 0, 0, Ui.dp(this, 16)));
                int pd = Ui.dp(this, 14);
                c.setPadding(pd, pd, pd, pd);
                TextView n = Ui.text(this, String.valueOf(k + 1), 15, 800, Ui.INK);
                n.setGravity(Gravity.CENTER);
                n.setBackground(Ui.box(k == 0 ? Ui.YELLOW : Ui.CREAM, Ui.INK, Ui.dp(this, 1.5f), Ui.dp(this, 14)));
                c.addView(n, new LinearLayout.LayoutParams(Ui.dp(this, 28), Ui.dp(this, 28)));
                LinearLayout col = new LinearLayout(this);
                col.setOrientation(LinearLayout.VERTICAL);
                col.setPadding(Ui.dp(this, 12), 0, 0, 0);
                col.addView(Ui.text(this, l.name, 17, 800, Ui.INK));
                col.addView(Ui.text(this, getString(R.string.way_loan_line, Ui.inr(l.balance), Ui.plain(l.rate)), 13, 400, Ui.INK_SOFT));
                col.addView(Ui.text(this, getString(k == 0 ? R.string.way_first : R.string.way_then), 15, 400, Ui.INK), Ui.lpMargin(this, -1, -2, 4));
                LocalDate end = road.loanEnd(idx);
                if (end != null) col.addView(Ui.text(this, getString(R.string.way_closes, Ui.date(this, end)), 13, 600, 0xFF0B7A75), Ui.lpMargin(this, -1, -2, 4));
                c.addView(col, Ui.weight(1));
                p.addView(c, Ui.lpMargin(this, -1, -2, 8));
            }
            p.addView(Ui.text(this, getString(R.string.way_roll), 13, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 8));

            // this month
            String month = LocalDate.now().toString().substring(0, 7);
            double saved = 0;
            for (Store.Entry e : all) if (e.isSave() && e.date != null && e.date.startsWith(month)) saved += e.amount;
            LinearLayout mc = Ui.card(this);
            mc.setBackground(Ui.box(Ui.CARD, 0, 0, Ui.dp(this, 16)));
            mc.addView(eyebrow(getString(R.string.way_month)));
            mc.addView(Ui.text(this, getString(R.string.way_month_line, Ui.inr(saved)), 18, 800, Ui.INK), Ui.lpMargin(this, -1, -2, 4));
            Store.Loan l0 = road.loans.get(order.get(0));
            mc.addView(Ui.text(this, isCard(l0) ? getString(R.string.way_move_card) : getString(R.string.way_move, l0.name), 15, 400, Ui.INK), Ui.lpMargin(this, -1, -2, 6));
            p.addView(mc, Ui.lpMargin(this, -1, -2, 14));
        }

        // freedom tasks
        p.addView(eyebrow(getString(R.string.way_tasks)), Ui.lpMargin(this, -1, -2, 18));
        p.addView(Ui.text(this, getString(R.string.way_tasks_sub), 13, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 2));
        String[] ids = getResources().getStringArray(R.array.task_ids);
        String[] texts = getResources().getStringArray(R.array.task_texts);
        Set<String> done = Store.tasks(this);
        boolean anyCard = false;
        if (road != null && road.loans != null) for (Store.Loan l : road.loans) if (isCard(l)) anyCard = true;
        for (int i = 0; i < ids.length && i < texts.length; i++) {
            if ("card".equals(ids[i]) && !anyCard) continue;
            final String id = ids[i];
            boolean on = done.contains(id);
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setBackground(Ui.box(Ui.CARD, on ? 0xFF0B7A75 : 0x552B1840, Ui.dp(this, 1.5f), Ui.dp(this, 14)));
            int pd = Ui.dp(this, 12);
            row.setPadding(pd, pd, pd, pd);
            TextView box = Ui.text(this, on ? "✓" : "", 14, 800, Ui.CREAM);
            box.setGravity(Gravity.CENTER);
            box.setBackground(Ui.box(on ? 0xFF0B7A75 : 0x00000000, on ? 0xFF0B7A75 : Ui.INK, Ui.dp(this, 1.5f), Ui.dp(this, 7)));
            row.addView(box, new LinearLayout.LayoutParams(Ui.dp(this, 22), Ui.dp(this, 22)));
            TextView t = Ui.text(this, texts[i], 15, 400, on ? Ui.INK_SOFT : Ui.INK);
            if (on) t.setPaintFlags(t.getPaintFlags() | android.graphics.Paint.STRIKE_THRU_TEXT_FLAG);
            t.setPadding(Ui.dp(this, 10), 0, Ui.dp(this, 8), 0);
            row.addView(t, Ui.weight(1));
            row.addView(Ui.text(this, "+" + Game.TASK_GRAINS, 13, 800, 0xFF7E2FA0));
            row.setContentDescription(texts[i] + (on ? ", done" : ""));
            row.setOnClickListener(v -> {
                Store.toggleTask(this, id);
                if (!on) Sounds.chirp(this);
                refresh(false);
            });
            p.addView(row, Ui.lpMargin(this, -1, -2, 6));
        }
        Button wa = outline(getString(R.string.way_ask));
        wa.setOnClickListener(v -> {
            if (!Store.tasks(this).contains("noor")) Store.toggleTask(this, "noor");
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + NOOR + "?text=" + Uri.encode("Hi Noor, " + getString(R.string.way_title) + " (Mentell app)"))));
            } catch (Exception ignored) {
            }
        });
        p.addView(wa, Ui.lpMargin(this, -1, -2, 14));
        p.addView(Ui.text(this, getString(R.string.way_note), 12, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 12));
    }

    private LinearLayout dateCol(String label, String value, boolean hi) {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        int pd = Ui.dp(this, 10);
        c.setPadding(pd, Ui.dp(this, 12), pd, Ui.dp(this, 12));
        if (hi) c.setBackgroundColor(0xFF7E2FA0);
        TextView l = Ui.text(this, label.toUpperCase(), 10, 800, hi ? Ui.CREAM : Ui.INK);
        l.setLetterSpacing(0.05f);
        c.addView(l);
        c.addView(Ui.text(this, value, 18, 800, hi ? Ui.CREAM : Ui.INK), Ui.lpMargin(this, -1, -2, 4));
        return c;
    }

    /* ---------------- rest day ---------------- */

    private void useRest() {
        List<Store.Entry> all = Store.entries(this);
        Game g = Game.of(this, all, Freedom.of(this, all));
        if (g.restCost > 0 && g.grains < g.restCost) return;
        Store.addRest(this, Store.day(-1), g.restCost);
        Sounds.chirp(this);
        kuruvi.say(getString(R.string.rest_done));
        refresh(true);
    }

    /* ---------------- logging ---------------- */

    private void logEntry(String kind, String cat, double amount, String date, String source) {
        if (!(amount > 0)) return;
        List<Store.Entry> before = Store.entries(this);
        Freedom f0 = Freedom.of(this, before);
        Game g0 = Game.of(this, before, f0);
        Payoff.Road r0 = Payoff.road(Store.loans(this), before, Store.roadStart(this));
        Store.Entry e = Store.addEntry(this, kind, cat, amount, date, source);
        undoId = e.id;
        undoText.setText(getString(kind.equals("save") ? R.string.undo_saved : R.string.undo_spent, Ui.inr(amount), cat));
        undoBar.setVisibility(View.VISIBLE);
        undoBar.removeCallbacks(hideUndo);
        undoBar.postDelayed(hideUndo, 8000);
        refresh(true);
        kuruvi.cheer();
        scroll.smoothScrollTo(0, 0);
        reward(e, g0, r0);
    }

    private final Runnable hideUndo = () -> {
        if (undoBar != null) undoBar.setVisibility(View.GONE);
        undoId = null;
    };

    /** The card after each log: what changed, in plain numbers. */
    private void reward(Store.Entry e, Game g0, Payoff.Road r0) {
        List<Store.Entry> all = Store.entries(this);
        Freedom f = Freedom.of(this, all);
        Game g = Game.of(this, all, f);
        Payoff.Road r = Payoff.road(Store.loans(this), all, Store.roadStart(this));
        double closer = r != null && r0 != null && r.base != null && r0.base != null ? Math.max(0, r.gainDays - r0.gainDays) : 0;
        boolean up = g.level > g0.level;
        boolean mate = e.isSave() && Store.today().equals(e.date) && !Store.mateShownToday(this);

        Dialog dlg = new Dialog(this);
        dlg.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        int pad = Ui.dp(this, 22);
        box.setPadding(pad, pad, pad, pad);
        box.setBackground(Ui.box(Ui.INK, Ui.INK, 0, Ui.dp(this, 28)));

        View burst = new View(this);
        GradientDrawable glow = new GradientDrawable();
        glow.setShape(GradientDrawable.OVAL);
        glow.setGradientType(GradientDrawable.RADIAL_GRADIENT);
        glow.setGradientRadius(Ui.dp(this, 70));
        int c1 = f.today == Freedom.FULL ? Ui.AQUA : Ui.YELLOW;
        glow.setColors(new int[]{c1, c1, (c1 & 0x00FFFFFF) | 0x40000000, 0x00000000});
        burst.setBackground(glow);
        FrameLayout bf = new FrameLayout(this);
        bf.addView(burst, new FrameLayout.LayoutParams(Ui.dp(this, 150), Ui.dp(this, 150), Gravity.CENTER));
        android.widget.ImageView bird = new android.widget.ImageView(this);
        try (java.io.InputStream in = getAssets().open("kuruvi/perch.webp")) {
            android.graphics.Bitmap sheet = android.graphics.BitmapFactory.decodeStream(in);
            bird.setImageBitmap(android.graphics.Bitmap.createBitmap(sheet, 0, 0, 140, 225));
        } catch (Exception ignored) {
        }
        bf.addView(bird, new FrameLayout.LayoutParams(Ui.dp(this, 70), Ui.dp(this, 112), Gravity.CENTER));
        if (mate) {
            TextView v = Ui.text(this, getString(R.string.rew_mate), 12, 800, Ui.INK);
            v.setBackground(Ui.box(Ui.CREAM, 0, 0, Ui.dp(this, 8)));
            v.setPadding(Ui.dp(this, 8), Ui.dp(this, 4), Ui.dp(this, 8), Ui.dp(this, 4));
            v.setRotation(5);
            bf.addView(v, new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END));
        }
        box.addView(bf, new LinearLayout.LayoutParams(-1, Ui.dp(this, 160)));

        String head = getString(e.isSave() ? R.string.rew_saved : R.string.rew_spent, Ui.inr(e.amount)) + " " + getString(f.today == Freedom.FULL ? R.string.rew_full : R.string.rew_half);
        TextView h = Ui.text(this, head, 24, 800, Ui.CREAM);
        h.setGravity(Gravity.CENTER);
        box.addView(h, Ui.lpMargin(this, -1, -2, 8));
        String sub = up ? getString(R.string.rew_level_up, g.level) : g.toNext > 0 ? getResources().getQuantityString(R.plurals.rew_to_next, g.toNext, g.toNext) : "";
        if (!sub.isEmpty()) {
            TextView st = Ui.text(this, sub, 15, up ? 800 : 400, up ? Ui.YELLOW : 0xFFE8D9F0);
            st.setGravity(Gravity.CENTER);
            box.addView(st, Ui.lpMargin(this, -1, -2, 6));
        }
        Widgets.Flow gains = new Widgets.Flow(this);
        int dg = g.grains - g0.grains;
        if (dg > 0) gains.addView(gainChip(getString(R.string.rew_grains, dg)));
        if (g.streak > 1) gains.addView(gainChip(getResources().getQuantityString(R.plurals.streak_days, g.streak, g.streak)));
        if (closer >= 0.05) gains.addView(gainChip(closer >= 1 ? getResources().getQuantityString(R.plurals.rew_closer_days, (int) Math.round(closer), (int) Math.round(closer))
                : getString(R.string.rew_closer_hours, Math.max(1, (int) Math.round(closer * 24)))));
        box.addView(gains, Ui.lpMargin(this, -2, -2, 12));

        LinearLayout btns = new LinearLayout(this);
        Button tell = Ui.button(this, getString(R.string.rew_tell), Ui.YELLOW, Ui.INK);
        tell.setBackground(Ui.box(Ui.YELLOW, Ui.YELLOW, 0, Ui.dp(this, 14)));
        tell.setOnClickListener(v -> {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, getString(R.string.rew_share, f.day, "https://mentell.co.in/"));
            try { startActivity(Intent.createChooser(send, getString(R.string.rew_tell))); } catch (Exception ignored) { }
        });
        Button ok = Ui.button(this, getString(R.string.rew_done), 0x00000000, Ui.CREAM);
        ok.setBackground(Ui.box(0x00000000, 0x80F5E6CC, Ui.dp(this, 1.5f), Ui.dp(this, 14)));
        ok.setOnClickListener(v -> dlg.dismiss());
        btns.addView(tell, Ui.weight(1.4f));
        btns.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        btns.addView(ok, Ui.weight(1));
        box.addView(btns, Ui.lpMargin(this, -1, -2, 16));

        dlg.setContentView(box);
        Window w = dlg.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(0));
            w.setLayout(Math.min(getResources().getDisplayMetrics().widthPixels - Ui.dp(this, 32), Ui.dp(this, 380)), ViewGroup.LayoutParams.WRAP_CONTENT);
            w.setDimAmount(0.7f);
        }
        dlg.show();
        if (up) Sounds.flutter(this);
    }

    private TextView gainChip(String s) {
        TextView t = Ui.text(this, s, 13, 800, Ui.YELLOW);
        t.setBackground(Ui.box(0x1AF5E6CC, 0x4DF5E6CC, Ui.dp(this, 1), Ui.dp(this, 10)));
        t.setPadding(Ui.dp(this, 10), Ui.dp(this, 6), Ui.dp(this, 10), Ui.dp(this, 6));
        return t;
    }

    /** The log sheet: Saved / Spent, category chips, amount, today / yesterday. */
    private void openEntry(String kind0, int dayOffset) {
        final String[] kind = {kind0};
        Dialog dlg = new Dialog(this);
        dlg.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad = Ui.dp(this, 20);
        box.setPadding(pad, pad, pad, pad);
        GradientDrawable sheet = new GradientDrawable();
        sheet.setColor(Ui.CREAM);
        float r = Ui.dp(this, 24);
        sheet.setCornerRadii(new float[]{r, r, r, r, 0, 0, 0, 0});
        box.setBackground(sheet);
        box.addView(Ui.text(this, getString(R.string.sheet_q), 22, 800, Ui.INK));

        LinearLayout kinds = new LinearLayout(this);
        Button bs = Ui.button(this, getString(R.string.i_saved), 0, Ui.INK);
        Button bp = Ui.button(this, getString(R.string.i_spent), 0, Ui.INK);
        kinds.addView(bs, Ui.weight(1));
        kinds.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        kinds.addView(bp, Ui.weight(1));
        box.addView(kinds, Ui.lpMargin(this, -1, -2, 12));

        Widgets.Flow flow = new Widgets.Flow(this);
        box.addView(flow, Ui.lpMargin(this, -1, -2, 12));
        EditText amount = Ui.numberField(this, getString(R.string.amount_hint));
        amount.setTextSize(28);
        box.addView(amount, Ui.lpMargin(this, -1, -2, 12));
        final String[] chosen = {""};

        Runnable fill = () -> {
            boolean save = kind[0].equals("save");
            bs.setBackground(Ui.box(save ? 0xFF0B7A75 : 0x00000000, save ? 0xFF0B7A75 : Ui.INK, Ui.dp(this, 1.5f), Ui.dp(this, 14)));
            bs.setTextColor(save ? Ui.CREAM : Ui.INK);
            bp.setBackground(Ui.box(!save ? Ui.PEACH : 0x00000000, Ui.INK, Ui.dp(this, 1.5f), Ui.dp(this, 14)));
            String[] cats = getResources().getStringArray(save ? R.array.save_cats : R.array.spend_cats);
            int[] amts = getResources().getIntArray(R.array.save_amounts);
            for (int q = 0; q < amts.length; q++) amts[q] = Money.quick(amts[q]);
            flow.removeAllViews();
            List<Button> chips = new ArrayList<>();
            chosen[0] = cats[0];
            amount.setText(save && amts.length > 0 ? String.valueOf(amts[0]) : "");
            for (int i = 0; i < cats.length; i++) {
                final int idx = i;
                Button c = Ui.chip(this, (save && i < amts.length ? "+" + Ui.inr(amts[i]) + "  " : "") + cats[i], i == 0);
                c.setOnClickListener(v -> {
                    chosen[0] = cats[idx];
                    for (Button o : chips) Ui.chipState(this, o, o == c);
                    if (save && idx < amts.length) amount.setText(String.valueOf(amts[idx]));
                });
                chips.add(c);
                flow.addView(c);
            }
        };
        bs.setOnClickListener(v -> { kind[0] = "save"; fill.run(); });
        bp.setOnClickListener(v -> { kind[0] = "spend"; fill.run(); });
        fill.run();

        LinearLayout days = new LinearLayout(this);
        final int[] off = {dayOffset};
        Button tBtn = Ui.chip(this, getString(R.string.today), dayOffset == 0);
        Button yBtn = Ui.chip(this, getString(R.string.yesterday), dayOffset == -1);
        tBtn.setOnClickListener(v -> { off[0] = 0; Ui.chipState(this, tBtn, true); Ui.chipState(this, yBtn, false); });
        yBtn.setOnClickListener(v -> { off[0] = -1; Ui.chipState(this, tBtn, false); Ui.chipState(this, yBtn, true); });
        days.addView(tBtn);
        days.addView(Ui.gap(this, 0), new LinearLayout.LayoutParams(Ui.dp(this, 8), 1));
        days.addView(yBtn);
        box.addView(days, Ui.lpMargin(this, -1, -2, 12));

        TextView err = Ui.text(this, "", 14, 600, 0xFFB0283A);
        box.addView(err, Ui.lpMargin(this, -1, -2, 6));
        Button go = Ui.button(this, getString(R.string.sheet_log), 0, Ui.CREAM);
        go.setBackground(Ui.box(0xFF7E2FA0, 0xFF7E2FA0, 0, Ui.dp(this, 16)));
        go.setOnClickListener(v -> {
            double a = Ui.num(amount);
            if (!(a > 0) || a > 10_00_00_000) {
                err.setText(getString(R.string.amount_error));
                return;
            }
            dlg.dismiss();
            logEntry(kind[0], chosen[0], a, Store.day(off[0]), "manual");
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
