package co.mentell.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Everything the app knows lives here, on the phone first (SharedPreferences, private to the app).
 * Since v1.2 (Dec 2026) saves and spends are also kept in the person's Mentell account when they are signed in
 * (see {@link Sync}); loans and settings stay on the phone.
 *
 * Phase 2 (bank SMS detection) adds entries through {@link #addEntry} with source = "sms",
 * so the tracker, Kuruvi and the payoff date treat them exactly like manual entries.
 */
public final class Store {
    private static final String FILE = "mentell";

    public static final class Loan {
        public String id;
        public String name;
        public double balance;   // outstanding today, in rupees
        public double emi;       // monthly EMI
        public double rate;      // yearly interest, percent
        public int dueDay;       // 1..28, the day of the month the EMI is debited (0 = not set)

        JSONObject json() throws Exception {
            return new JSONObject().put("id", id).put("name", name).put("balance", balance)
                    .put("emi", emi).put("rate", rate).put("dueDay", dueDay);
        }

        static Loan from(JSONObject o) {
            Loan l = new Loan();
            l.id = o.optString("id", UUID.randomUUID().toString());
            l.name = o.optString("name", "");
            l.balance = o.optDouble("balance", 0);
            l.emi = o.optDouble("emi", 0);
            l.rate = o.optDouble("rate", 0);
            l.dueDay = o.optInt("dueDay", 0);
            return l;
        }

        /** The EMI does not even cover the monthly interest: the loan never closes. */
        public boolean stuck() {
            return emi <= balance * rate / 1200.0;
        }

        public boolean valid() {
            return balance > 0 && emi > 0 && rate >= 0;
        }
    }

    public static final class Entry {
        public String id;
        public String kind;    // "save" or "spend"
        public String cat;     // category label as shown when it was logged
        public double amount;
        public String date;    // yyyy-MM-dd, the day it counts for
        public long at;        // when it was written (ms)
        public String source;  // "manual", "quick", later "sms"

        JSONObject json() throws Exception {
            return new JSONObject().put("id", id).put("kind", kind).put("cat", cat).put("amount", amount)
                    .put("date", date).put("at", at).put("source", source);
        }

        static Entry from(JSONObject o) {
            Entry e = new Entry();
            e.id = o.optString("id");
            e.kind = "spend".equals(o.optString("kind")) ? "spend" : "save";
            e.cat = o.optString("cat", "");
            e.amount = o.optDouble("amount", 0);
            e.date = o.optString("date");
            e.at = o.optLong("at");
            e.source = o.optString("source", "manual");
            return e;
        }

        public boolean isSave() {
            return "save".equals(kind);
        }
    }

    private static SharedPreferences sp(Context c) {
        return c.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    public static String today() {
        return LocalDate.now().toString();
    }

    public static String day(int offset) {
        return LocalDate.now().plusDays(offset).toString();
    }

    /* ---------------- loans ---------------- */

    public static List<Loan> loans(Context c) {
        List<Loan> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(sp(c).getString("loans", "[]"));
            for (int i = 0; i < a.length(); i++) out.add(Loan.from(a.getJSONObject(i)));
        } catch (Exception ignored) {
        }
        return out;
    }

    public static void saveLoans(Context c, List<Loan> loans) {
        try {
            JSONArray a = new JSONArray();
            for (Loan l : loans) a.put(l.json());
            // a changed balance is a new starting point for the road to the EMI-free date
            sp(c).edit().putString("loans", a.toString()).putString("roadStart", today()).apply();
        } catch (Exception ignored) {
        }
        Reminders.schedule(c);
    }

    public static void putLoan(Context c, Loan loan) {
        List<Loan> all = loans(c);
        boolean found = false;
        for (int i = 0; i < all.size(); i++) {
            if (all.get(i).id.equals(loan.id)) {
                all.set(i, loan);
                found = true;
            }
        }
        if (!found) all.add(loan);
        saveLoans(c, all);
    }

    public static void removeLoan(Context c, String id) {
        List<Loan> all = loans(c);
        for (int i = all.size() - 1; i >= 0; i--) if (all.get(i).id.equals(id)) all.remove(i);
        saveLoans(c, all);
    }

    /** The day the current loan balances were entered; savings after it count as prepayments. */
    public static String roadStart(Context c) {
        return sp(c).getString("roadStart", today());
    }

    /* ---------------- entries ---------------- */

    public static List<Entry> entries(Context c) {
        List<Entry> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(sp(c).getString("entries", "[]"));
            for (int i = 0; i < a.length(); i++) out.add(Entry.from(a.getJSONObject(i)));
        } catch (Exception ignored) {
        }
        return out;
    }

    private static void saveEntries(Context c, List<Entry> list) {
        try {
            JSONArray a = new JSONArray();
            for (Entry e : list) a.put(e.json());
            sp(c).edit().putString("entries", a.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    public static Entry addEntry(Context c, String kind, String cat, double amount, String date, String source) {
        Entry e = new Entry();
        e.id = UUID.randomUUID().toString();
        e.kind = kind;
        e.cat = cat;
        e.amount = Math.max(0, amount);
        e.date = date;
        e.at = System.currentTimeMillis();
        e.source = source;
        List<Entry> all = entries(c);
        all.add(e);
        saveEntries(c, all);
        return e;
    }

    public static void removeEntry(Context c, String id) {
        List<Entry> all = entries(c);
        for (int i = all.size() - 1; i >= 0; i--) if (all.get(i).id.equals(id)) all.remove(i);
        saveEntries(c, all);
        Sync.noteDelete(c, id);   // the account deletes it too, next sync
    }

    /** An entry that came from the person's account (logged on the website or another phone). */
    static void importEntry(Context c, String id, String kind, String cat, double amount, String date) {
        if (date == null || !date.matches("\\d{4}-\\d{2}-\\d{2}")) return;
        Entry e = new Entry();
        e.id = id;
        e.kind = "spend".equals(kind) ? "spend" : "save";
        e.cat = cat == null ? "" : cat;
        e.amount = Math.max(0, amount);
        e.date = date;
        e.at = System.currentTimeMillis();
        e.source = "account";
        List<Entry> all = entries(c);
        all.add(e);
        saveEntries(c, all);
    }

    public static double sumDay(List<Entry> list, String date, String kind) {
        double s = 0;
        for (Entry e : list) if (date.equals(e.date) && kind.equals(e.kind)) s += e.amount;
        return s;
    }

    public static boolean loggedOn(List<Entry> list, String date) {
        for (Entry e : list) if (date.equals(e.date)) return true;
        return false;
    }

    /* ---------------- settings ---------------- */

    public static String lang(Context c) {
        return sp(c).getString("lang", "");
    }

    public static void setLang(Context c, String lang) {
        sp(c).edit().putString("lang", lang).apply();
    }

    /** The currency id (Money.ALL), saved on the first run; null before that. */
    public static String currency(Context c) {
        return sp(c).getString("currency", null);
    }

    public static void setCurrency(Context c, String id) {
        sp(c).edit().putString("currency", id).apply();
    }

    public static boolean onboarded(Context c) {
        return sp(c).getBoolean("onboarded", false);
    }

    public static void setOnboarded(Context c) {
        sp(c).edit().putBoolean("onboarded", true).apply();
    }

    public static boolean soundOn(Context c) {
        return sp(c).getBoolean("sound", true);
    }

    public static void setSound(Context c, boolean on) {
        sp(c).edit().putBoolean("sound", on).apply();
    }

    public static boolean dailyOn(Context c) {
        return sp(c).getBoolean("daily", true);
    }

    public static boolean emiOn(Context c) {
        return sp(c).getBoolean("emiRemind", true);
    }

    public static int remindMinutes(Context c) {
        return sp(c).getInt("remindAt", 21 * 60);   // 9 PM on the phone's clock
    }

    public static void setReminders(Context c, boolean daily, boolean emi, int minutes) {
        sp(c).edit().putBoolean("daily", daily).putBoolean("emiRemind", emi).putInt("remindAt", minutes).apply();
        Reminders.schedule(c);
    }

    /** Remembered so the flip counter only flips when the number really changes. */
    public static String lastShown(Context c, String key) {
        return sp(c).getString("shown_" + key, null);
    }

    public static void setLastShown(Context c, String key, String v) {
        sp(c).edit().putString("shown_" + key, v).apply();
    }

    public static String cageStart(Context c) {
        return sp(c).getString("cageStart", null);
    }

    public static void setCageStart(Context c, String d) {
        sp(c).edit().putString("cageStart", d).apply();
    }

    /* ---------------- game: rest days, freedom tasks, grains spent (see Game.java) ---------------- */

    public static java.util.Set<String> rests(Context c) {
        return new java.util.HashSet<>(sp(c).getStringSet("rests", new java.util.HashSet<>()));
    }

    public static void addRest(Context c, String day, int cost) {
        java.util.Set<String> r = rests(c);
        r.add(day);
        sp(c).edit().putStringSet("rests", r).putInt("grainsSpent", grainsSpent(c) + cost).apply();
    }

    public static int grainsSpent(Context c) {
        return sp(c).getInt("grainsSpent", 0);
    }

    public static java.util.Set<String> tasks(Context c) {
        return new java.util.HashSet<>(sp(c).getStringSet("tasks", new java.util.HashSet<>()));
    }

    public static void toggleTask(Context c, String id) {
        java.util.Set<String> t = tasks(c);
        if (!t.remove(id)) t.add(id);
        sp(c).edit().putStringSet("tasks", t).apply();
    }

    public static boolean mateShownToday(Context c) {
        boolean shown = today().equals(sp(c).getString("mateDay", ""));
        if (!shown) sp(c).edit().putString("mateDay", today()).apply();
        return shown;
    }

    public static String tab(Context c) {
        return sp(c).getString("tab", "today");
    }

    public static void setTab(Context c, String t) {
        sp(c).edit().putString("tab", t).apply();
    }

    public static void wipe(Context c) {
        String lang = lang(c), cur = currency(c);
        SharedPreferences.Editor e = sp(c).edit().clear().putString("lang", lang);
        if (cur != null) e.putString("currency", cur);
        e.apply();
        Account.signOut(c);   // the account itself is deleted from mentell.co.in/delete-account
        Reminders.schedule(c);
    }
}
