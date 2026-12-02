package co.mentell.app;

import android.content.Context;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Kuruvi's 30-day freedom bar, the same rules as /companion/companion.js on the website:
 * saved + spent in a day (or 3+ entries) = a full bar, one kind only = half a bar,
 * a missed day costs half a bar, a rest day costs nothing. 30 points = the cage opens and Kuruvi is free.
 */
public final class Freedom {
    public static final int DAYS = 30;
    public static final int BARS = 7;

    public static final int FUTURE = 0, EMPTY = 1, HALF = 2, FULL = 3, MISS = 4, REST = 5;

    public int[] cells = new int[DAYS];
    public int day;            // 1..30, today's place in the cycle
    public double pct;         // 0..1
    public int logged, missed;
    public int today;          // EMPTY / HALF / FULL
    public boolean yesterdayMissed;

    /** Cage bars still standing (out of BARS). */
    public int barsLeft() {
        return (int) Math.round(BARS * (1 - pct));
    }

    public static Freedom of(Context c, List<Store.Entry> entries) {
        Map<String, int[]> by = new HashMap<>();   // date -> {saves, spends}
        String first = null;
        for (Store.Entry e : entries) {
            if (e.date == null || e.date.length() < 10) continue;
            int[] o = by.get(e.date);
            if (o == null) by.put(e.date, o = new int[2]);
            o[e.isSave() ? 0 : 1]++;
            if (first == null || e.date.compareTo(first) < 0) first = e.date;
        }
        String today = Store.today();
        String st = Store.cageStart(c);
        String start = first != null && (st == null || first.compareTo(st) < 0) ? first : (st != null ? st : today);
        if (start.compareTo(today) > 0) start = today;
        if (!start.equals(st)) Store.setCageStart(c, start);

        LocalDate t = LocalDate.now(), s = LocalDate.parse(start);
        long since = ChronoUnit.DAYS.between(s, t);
        long cyc = since / DAYS;
        LocalDate c0 = s.plusDays(cyc * DAYS);
        int dayIdx = (int) ChronoUnit.DAYS.between(c0, t);

        Freedom f = new Freedom();
        java.util.Set<String> rests = Store.rests(c);
        double pts = 0;
        for (int i = 0; i < DAYS; i++) {
            int[] o = by.get(c0.plusDays(i).toString());
            int state;
            if (i > dayIdx) state = FUTURE;
            else if (o != null && (o[0] + o[1] >= 3 || (o[0] > 0 && o[1] > 0))) { state = FULL; pts += 1; f.logged++; }
            else if (o != null) { state = HALF; pts += 0.5; f.logged++; }
            else if (i < dayIdx && rests.contains(c0.plusDays(i).toString())) state = REST;   // a rest day costs nothing
            else if (i < dayIdx) { state = MISS; pts -= 0.5; f.missed++; }
            else state = EMPTY;
            f.cells[i] = state;
        }
        f.day = dayIdx + 1;
        f.pct = Math.max(0, Math.min(1, pts / DAYS));
        f.today = f.cells[dayIdx];
        f.yesterdayMissed = dayIdx > 0 && f.cells[dayIdx - 1] == MISS;
        return f;
    }
}
