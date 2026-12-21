package co.mentell.app;

import android.content.Context;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Debug builds only: fills the app with sample loans and 12 days of entries so store screenshots can be
 * taken with adb (see android/RELEASE.md). Release builds never call this (BuildConfig.DEBUG is false).
 *   adb shell am start -n in.co.mentell.app/co.mentell.app.MainActivity --es demo en
 */
final class Demo {
    static void seed(Context base, String lang) {
        Store.wipe(base);
        Store.setLang(base, lang);
        Context c = Lang.wrap(base);   // category names in the chosen language
        Store.setOnboarded(c);
        Account.keepOrder(c, "demo", "", true);   // screenshots show the open tracker (debug builds only)
        List<Store.Loan> loans = new ArrayList<>();
        loans.add(loan("Bike loan", 120000, 5200, 11, 5));
        loans.add(loan("Credit card", 45000, 3000, 36, 12));
        loans.add(loan("Gold loan", 60000, 4000, 9, 20));
        Store.saveLoans(c, loans);
        c.getSharedPreferences("mentell", Context.MODE_PRIVATE).edit()
                .putString("roadStart", Store.day(-12)).putString("cageStart", Store.day(-12)).apply();
        String[] save = c.getResources().getStringArray(R.array.save_cats);
        String[] spend = c.getResources().getStringArray(R.array.spend_cats);
        int[][] plan = {   // day offset, saves, spends
                {-12, 1, 1}, {-11, 1, 0}, {-10, 1, 1}, {-9, 2, 1}, {-8, 0, 1}, {-6, 1, 1},
                {-5, 1, 1}, {-4, 2, 0}, {-3, 1, 1}, {-2, 1, 1}, {-1, 1, 1}, {0, 1, 0}};
        int[] amounts = {50, 200, 20, 150, 300, 100};
        int n = 0;
        for (int[] p : plan) {
            for (int i = 0; i < p[1]; i++, n++) Store.addEntry(c, "save", save[n % save.length], amounts[n % amounts.length], Store.day(p[0]), "manual");
            for (int i = 0; i < p[2]; i++, n++) Store.addEntry(c, "spend", spend[n % spend.length], 80 + (n * 37) % 400, Store.day(p[0]), "manual");
        }
    }

    private static Store.Loan loan(String name, double bal, double emi, double rate, int due) {
        Store.Loan l = new Store.Loan();
        l.id = UUID.randomUUID().toString();
        l.name = name;
        l.balance = bal;
        l.emi = emi;
        l.rate = rate;
        l.dueDay = due;
        return l;
    }
}
