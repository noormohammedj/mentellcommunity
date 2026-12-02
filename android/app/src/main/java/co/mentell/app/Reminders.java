package co.mentell.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

/**
 * One inexact alarm a day at the reminder time (default 9 PM). When it fires it may post:
 *  - the daily nudge, only if nothing was logged today
 *  - "EMI tomorrow" for each loan whose EMI date is tomorrow
 *  - "loan closes soon" when a loan's projected payoff date is 30 or 7 days away, and on the 1st of
 *    the month the EMI-free date
 * No exact-alarm permission is needed: a few minutes late is fine for these.
 */
public final class Reminders {
    static final String CH_DAILY = "daily", CH_LOANS = "loans";
    private static final int REQ = 42;

    public static void schedule(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(c, REQ, new Intent(c, Receiver.class).setAction("co.mentell.app.REMIND"),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        if (!Store.dailyOn(c) && !Store.emiOn(c)) return;
        int min = Store.remindMinutes(c);
        LocalDateTime t = LocalDate.now().atTime(min / 60, min % 60);
        if (!t.isAfter(LocalDateTime.now().plusMinutes(1))) t = t.plusDays(1);
        long at = t.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        nm.createNotificationChannel(new NotificationChannel(CH_DAILY, c.getString(R.string.ch_daily), NotificationManager.IMPORTANCE_DEFAULT));
        nm.createNotificationChannel(new NotificationChannel(CH_LOANS, c.getString(R.string.ch_loans), NotificationManager.IMPORTANCE_HIGH));
    }

    static void post(Context c, int id, String channel, String title, String body) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || !nm.areNotificationsEnabled()) return;
        channels(c);
        PendingIntent open = PendingIntent.getActivity(c, id, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, channel)
                .setSmallIcon(R.drawable.ic_notify)
                .setColor(Ui.PURPLE)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build();
        nm.notify(id, n);
    }

    /** Runs the checks; also used by the Settings "send a test reminder" button. */
    static void fire(Context base, boolean test) {
        Context c = Lang.wrap(base);
        Money.init(c);
        List<Store.Entry> entries = Store.entries(c);
        List<Store.Loan> loans = Store.loans(c);
        LocalDate today = LocalDate.now(), tomorrow = today.plusDays(1);

        if (test || (Store.dailyOn(c) && !Store.loggedOn(entries, today.toString()))) {
            String[] lines = c.getResources().getStringArray(R.array.notify_daily);
            post(c, 1, CH_DAILY, c.getString(R.string.notify_daily_title), lines[today.getDayOfYear() % lines.length]);
        }
        if (!Store.emiOn(c)) return;
        int id = 100;
        for (Store.Loan l : loans) {
            id++;
            if (l.dueDay <= 0) continue;
            int due = Math.min(l.dueDay, tomorrow.lengthOfMonth());
            if (tomorrow.getDayOfMonth() == due) {
                post(c, id, CH_LOANS, c.getString(R.string.notify_emi_title, l.name),
                        c.getString(R.string.notify_emi_body, Ui.inr(l.emi), l.name));
            }
        }
        Payoff.Road road = Payoff.road(loans, entries, Store.roadStart(c));
        if (road == null || road.loans.isEmpty()) return;
        for (int i = 0; i < road.loans.size(); i++) {
            LocalDate end = road.loanEnd(i);
            if (end == null) continue;
            long left = java.time.temporal.ChronoUnit.DAYS.between(today, end);
            if (left == 30 || left == 7) {
                post(c, 200 + i, CH_LOANS, c.getString(R.string.notify_close_title, road.loans.get(i).name),
                        c.getString(R.string.notify_close_body, road.loans.get(i).name, Ui.date(c, end), (int) left));
            }
        }
        if (today.getDayOfMonth() == 1 && !road.now.capped) {
            post(c, 300, CH_LOANS, c.getString(R.string.notify_month_title),
                    c.getString(R.string.notify_month_body, Ui.date(c, road.freeDate()), (int) Math.floor(road.gainDays)));
        }
    }

    public static class Receiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            String a = i.getAction();
            if ("co.mentell.app.REMIND".equals(a)) fire(c, false);
            schedule(c);   // the next one, also after a reboot, an update or a clock change
        }
    }
}
