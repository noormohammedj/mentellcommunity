package co.mentell.app;

import android.content.Context;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The game layer on the tracker, the same rules as /today/today.js on the website:
 *  - grains: 10 a logged day, 15 for a full day (save + spend), bonuses at 3, 7, 14, 21 and 30 days
 *    in a row, 50 for each freedom task ticked; rest days bought with grains are taken off.
 *    Grains have no rupee value.
 *  - streak: days in a row with any entry; a rest day keeps the run going.
 *  - flight level: 1 + one level every 6 logged days in this 30-day cycle, up to 5 (free).
 *  - rest day: one free each week (Monday to Sunday), then 50 grains.
 */
public final class Game {
    public static final int REST_COST = 50, TASK_GRAINS = 50;

    public int grains, streak, level, toNext;
    public int[] week = new int[7];         // Freedom states for the last 7 days, today last
    public String[] weekDays = new String[7];
    public boolean yesterdayMissed;
    public int restCost;                     // 0 = free this week

    private static int state(int[] o) {
        if (o == null) return -1;
        return (o[0] + o[1] >= 3 || (o[0] > 0 && o[1] > 0)) ? Freedom.FULL : Freedom.HALF;
    }

    public static Game of(Context c, List<Store.Entry> entries, Freedom f) {
        Map<String, int[]> by = new HashMap<>();
        String first = null;
        for (Store.Entry e : entries) {
            if (e.date == null || e.date.length() < 10) continue;
            int[] o = by.get(e.date);
            if (o == null) by.put(e.date, o = new int[2]);
            o[e.isSave() ? 0 : 1]++;
            if (first == null || e.date.compareTo(first) < 0) first = e.date;
        }
        Set<String> rests = Store.rests(c);
        LocalDate today = LocalDate.now();
        Game g = new Game();
        int run = 0, gr = 0;
        if (first != null) {
            for (LocalDate d = LocalDate.parse(first); !d.isAfter(today); d = d.plusDays(1)) {
                int s = state(by.get(d.toString()));
                if (s >= 0) {
                    gr += s == Freedom.FULL ? 15 : 10;
                    run++;
                    if (run == 3) gr += 20; else if (run == 7) gr += 50; else if (run == 14) gr += 100; else if (run == 21) gr += 150; else if (run == 30) gr += 300;
                } else if (!rests.contains(d.toString()) && d.isBefore(today)) run = 0;
            }
        }
        gr += Store.tasks(c).size() * TASK_GRAINS;
        gr -= Store.grainsSpent(c);
        g.grains = Math.max(0, gr);
        g.streak = run;
        g.level = Math.min(5, 1 + f.logged / 6);
        g.toNext = g.level >= 5 ? 0 : g.level * 6 - f.logged;
        for (int k = 0; k < 7; k++) {
            LocalDate d = today.minusDays(6 - k);
            String ds = d.toString();
            int s = state(by.get(ds));
            g.week[k] = s >= 0 ? s : rests.contains(ds) ? Freedom.REST : (k < 6 ? Freedom.MISS : Freedom.EMPTY);
            g.weekDays[k] = ds;
        }
        String y = today.minusDays(1).toString();
        g.yesterdayMissed = first != null && !by.containsKey(y) && !rests.contains(y) && y.compareTo(first) >= 0;
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        boolean usedThisWeek = false;
        for (String r : rests) {
            LocalDate d = LocalDate.parse(r);
            if (!d.isBefore(monday) && !d.isAfter(monday.plusDays(6))) usedThisWeek = true;
        }
        g.restCost = usedThisWeek ? REST_COST : 0;
        return g;
    }
}
