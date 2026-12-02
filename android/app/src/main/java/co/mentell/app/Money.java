package co.mentell.app;

import android.content.Context;
import android.telephony.TelephonyManager;

import java.text.NumberFormat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * The currency the person's money is in (2 Dec 2026). Same list as the website (/en/ REGIONS).
 *
 * It is chosen once, on the first run, from the country the phone is in (SIM, then network, then the phone's
 * language), saved with their data, and never changes by itself: a person who travels keeps their currency.
 * Phones that already had loans or entries before this version are Indian users, so they stay in rupees.
 * The person can change it in Settings; the numbers they typed stay the same, only the sign changes.
 */
public final class Money {
    private Money() {}

    public static final class Cur {
        public final String id, name, sym;
        final Locale loc;
        final double u;   // local currency per 1 US dollar (0 = India, amounts are in rupees)
        final double k;   // Sri Lanka: rupee amounts times k

        Cur(String id, String name, String sym, Locale loc, double u, double k) {
            this.id = id; this.name = name; this.sym = sym; this.loc = loc; this.u = u; this.k = k;
        }

        public String label() { return name + " (" + sym.trim() + ")"; }
    }

    public static final Map<String, Cur> ALL = new LinkedHashMap<>();
    private static void add(String id, String name, String sym, Locale loc, double u, double k) { ALL.put(id, new Cur(id, name, sym, loc, u, k)); }
    static {
        Locale us = Locale.US;
        add("IN", "India", "₹", new Locale("en", "IN"), 0, 0);
        add("LK", "Sri Lanka", "Rs ", new Locale("en", "LK"), 0, 3.5);
        add("US", "USA", "$", us, 1, 0);
        add("CA", "Canada", "C$", Locale.CANADA, 1.37, 0);
        add("GB", "UK", "£", Locale.UK, 0.79, 0);
        add("EU", "Europe", "€", new Locale("en", "IE"), 0.92, 0);
        add("AE", "UAE", "AED ", us, 3.67, 0);
        add("SA", "Saudi Arabia", "SAR ", us, 3.75, 0);
        add("QA", "Qatar", "QAR ", us, 3.64, 0);
        add("KW", "Kuwait", "KD ", us, 0.31, 0);
        add("OM", "Oman", "OMR ", us, 0.385, 0);
        add("BH", "Bahrain", "BD ", us, 0.376, 0);
        add("SG", "Singapore", "S$", new Locale("en", "SG"), 1.35, 0);
        add("MY", "Malaysia", "RM ", new Locale("en", "MY"), 4.7, 0);
        add("AU", "Australia", "A$", new Locale("en", "AU"), 1.52, 0);
        add("NZ", "New Zealand", "NZ$", new Locale("en", "NZ"), 1.66, 0);
        add("CH", "Switzerland", "CHF ", new Locale("de", "CH"), 0.8, 0);
        add("NO", "Norway", "NOK ", us, 10.8, 0);
        add("SE", "Sweden", "SEK ", us, 10.5, 0);
        add("DK", "Denmark", "DKK ", us, 6.9, 0);
        add("ZA", "South Africa", "R ", new Locale("en", "ZA"), 18, 0);
        add("MU", "Mauritius", "Rs ", new Locale("en", "MU"), 46, 0);
    }
    private static final String EURO = "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK";

    private static Cur cur = ALL.get("IN");

    /** Call before formatting (activities, reminders). Picks and saves the currency on the first run. */
    public static Cur init(Context c) {
        String id = Store.currency(c);
        if (id == null || !ALL.containsKey(id)) {
            boolean hadData = !Store.loans(c).isEmpty() || !Store.entries(c).isEmpty();
            id = hadData ? "IN" : detect(c);   // v1 was rupees only: those phones stay in rupees
            Store.setCurrency(c, id);
        }
        cur = ALL.get(id);
        return cur;
    }

    public static Cur get() { return cur; }

    public static boolean india() { return "IN".equals(cur.id); }

    static String detect(Context c) {
        String cc = "";
        try {
            TelephonyManager tm = (TelephonyManager) c.getSystemService(Context.TELEPHONY_SERVICE);
            if (tm != null) {
                cc = tm.getSimCountryIso();
                if (cc == null || cc.length() != 2) cc = tm.getNetworkCountryIso();
            }
        } catch (Exception ignored) {
        }
        if (cc == null || cc.length() != 2) cc = Locale.getDefault().getCountry();
        return fromCountry(cc);
    }

    static String fromCountry(String cc) {
        cc = cc == null ? "" : cc.toUpperCase(Locale.ROOT);
        if (cc.isEmpty() || "IN".equals(cc)) return "IN";
        if (ALL.containsKey(cc) && !"EU".equals(cc)) return cc;
        if (EURO.contains(cc)) return "EU";
        if ("GG".equals(cc) || "JE".equals(cc) || "IM".equals(cc)) return "GB";
        return "US";
    }

    /** "£1,234", "₹1,23,456" (Indian grouping in India). */
    public static String fmt(double v) {
        NumberFormat f = NumberFormat.getIntegerInstance(cur.loc);
        long r = Math.round(v);
        return (r < 0 ? "-" : "") + cur.sym + f.format(Math.abs(r));
    }

    public static String sym() { return cur.sym.trim(); }

    /** An amount for this currency: the rupee value in India, the US-dollar value elsewhere (like the website's AMT). */
    public static int amt(double inr, double usd) {
        if (cur.u == 0 && cur.k == 0) return (int) Math.round(inr);
        if (cur.k > 0) return nice(inr * cur.k);
        return nice(usd * cur.u);
    }

    /** The quick-save chips in the app are rupee amounts; these are the same ideas in dollars. */
    public static int quick(int inr) {
        double usd;
        if (inr <= 20) usd = 1; else if (inr <= 50) usd = 2; else if (inr <= 100) usd = 5;
        else if (inr <= 150) usd = 6; else if (inr <= 200) usd = 8; else if (inr <= 300) usd = 12; else usd = inr / 25.0;
        return amt(inr, usd);
    }

    static int nice(double v) {
        if (v == 0) return 0;
        double a = Math.abs(v), p = a >= 10000 ? 1000 : a >= 1000 ? 100 : a >= 100 ? 10 : a >= 20 ? 5 : 1;
        return (int) Math.max(1, Math.round(v / p) * p);
    }

    /** "Amount (₹)" → "Amount (£)": labels written with ₹ in strings.xml. */
    public static String label(String s) { return s.replace("₹", sym()); }
}
