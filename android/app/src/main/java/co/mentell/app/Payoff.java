package co.mentell.app;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * The road to the EMI-free date, ported from roadSim() in financial/index.html (the website's
 * Payanam/Kuruvi tracker) so the app and the site give the same date.
 *
 * Every saving logged is treated as a prepayment on the highest-interest loan (avalanche order).
 * EMIs of closed loans roll over to the next loan. Months are fractional so a small saving moves
 * the date a little instead of not at all. Spends don't move the date.
 */
public final class Payoff {
    public static final int MAX_MONTHS = 600;
    public static final double DAYS_PER_MONTH = 30.44;

    public static final class Sim {
        public double months;       // from the start day until the last loan closes
        public boolean capped;      // some loan never closes
        public Double[] ends;       // per loan, months from start (null = never)
    }

    public static final class Road {
        public List<Store.Loan> loans;   // loans that can close (stuck ones are left out)
        public List<Store.Loan> stuck;   // EMI below the monthly interest
        public String start;
        public Sim base, now;
        public double elapsed;           // months since start
        public double gainDays;          // how many days closer the savings brought the date

        public LocalDate freeDate() {
            return dateAt(start, now.months);
        }

        public LocalDate loanEnd(int i) {
            Double m = now.ends[i];
            return m == null ? null : dateAt(start, m);
        }

        /** 0..1 share of the way from the start to the EMI-free date. */
        public double progress() {
            double total = base.months;
            if (total <= 0) return 1;
            return Math.max(0, Math.min(1, (total - now.months + elapsed) / total));
        }

        /** Loans whose projected end is still in the future: one padlock each on Kuruvi's cage. */
        public int openLoans() {
            int n = 0;
            for (Double e : now.ends) if (e == null || e > elapsed) n++;
            return n + stuck.size();
        }
    }

    public static LocalDate dateAt(String start, double months) {
        long days = Math.round(months * DAYS_PER_MONTH);
        return LocalDate.parse(start).plusDays(days);
    }

    static List<Integer> avalanche(List<Store.Loan> loans) {
        List<Integer> idx = new ArrayList<>();
        for (int i = 0; i < loans.size(); i++) idx.add(i);
        Collections.sort(idx, (a, b) -> {
            Store.Loan A = loans.get(a), B = loans.get(b);
            int c = Double.compare(B.rate, A.rate);
            return c != 0 ? c : Double.compare(A.balance, B.balance);
        });
        return idx;
    }

    /** lumps: {monthsFromStart, amount}, sorted by time. */
    public static Sim simulate(List<Store.Loan> loans, List<Integer> order, List<double[]> lumps) {
        int n = loans.size();
        double[] B = new double[n], r = new double[n], E = new double[n];
        Double[] end = new Double[n];
        for (int i = 0; i < n; i++) {
            B[i] = loans.get(i).balance;
            r[i] = loans.get(i).rate / 1200.0;
            E[i] = loans.get(i).emi;
        }
        int left = n, li = 0;
        double freed = 0;
        for (int m = 1; m <= MAX_MONTHS && left > 0; m++) {
            while (li < lumps.size() && lumps.get(li)[0] < m) {   // savings in this month prepay the costliest loan
                double amt = lumps.get(li)[1];
                double t = Math.max(m - 1, lumps.get(li)[0]);
                li++;
                for (int k : order) {
                    if (end[k] != null || amt <= 0) continue;
                    double p = Math.min(amt, B[k]);
                    B[k] -= p;
                    amt -= p;
                    if (B[k] <= 0.005) {
                        B[k] = 0; end[k] = t; left--; freed += E[k];
                    }
                }
            }
            double pool = freed;
            for (int k : order) {
                if (end[k] != null) continue;
                double due = B[k] + B[k] * r[k], avail = E[k] + pool;
                if (due <= avail) {
                    pool = avail - due;
                    B[k] = 0; end[k] = m - 1 + due / avail; left--; freed += E[k];
                } else {
                    B[k] = due - avail;
                    pool = 0;
                }
            }
        }
        Sim s = new Sim();
        s.ends = end;
        s.capped = left > 0;
        double max = 0;
        for (Double e : end) if (e != null && e > max) max = e;
        s.months = s.capped ? MAX_MONTHS : max;
        return s;
    }

    /** null when there are no usable loans. */
    public static Road road(List<Store.Loan> all, List<Store.Entry> entries, String start) {
        Road R = new Road();
        R.loans = new ArrayList<>();
        R.stuck = new ArrayList<>();
        for (Store.Loan l : all) {
            if (!l.valid()) continue;
            if (l.stuck()) R.stuck.add(l); else R.loans.add(l);
        }
        if (R.loans.isEmpty()) return R.stuck.isEmpty() ? null : R;
        R.start = start;
        LocalDate s0 = LocalDate.parse(start);
        List<double[]> lumps = new ArrayList<>();
        for (Store.Entry e : entries) {
            if (!e.isSave() || e.amount <= 0 || e.date == null || e.date.compareTo(start) < 0) continue;
            double m = ChronoUnit.DAYS.between(s0, LocalDate.parse(e.date)) / DAYS_PER_MONTH;
            lumps.add(new double[]{Math.max(0, m), e.amount});
        }
        Collections.sort(lumps, (a, b) -> Double.compare(a[0], b[0]));
        List<Integer> order = avalanche(R.loans);
        R.base = simulate(R.loans, order, new ArrayList<>());
        R.now = simulate(R.loans, order, lumps);
        R.elapsed = Math.max(0, ChronoUnit.DAYS.between(s0, LocalDate.now()) / DAYS_PER_MONTH);
        R.gainDays = Math.max(0, (R.base.months - R.now.months) * DAYS_PER_MONTH);
        return R;
    }
}
