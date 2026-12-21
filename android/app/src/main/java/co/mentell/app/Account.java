package co.mentell.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.security.SecureRandom;
import java.time.Instant;

/**
 * The person's Mentell account in the app: the same account as on mentell.co.in.
 * One Rs99 payment (Google Play in the app, Razorpay on the web) opens the plan on both.
 *
 * Signing in never needs a password, exactly like the website:
 *   paid order -> API orders/link -> personal link token -> API account {action:link} -> session.
 *   No account yet -> API account {action:signup} with the number they paid with and a random password.
 *   Paid on the website before -> API access/restore (number + email on the Razorpay receipt) -> same as above.
 * The session (Supabase tokens) is kept in this app's private storage, renewed through API auth/refresh.
 */
public final class Account {
    private static final String FILE = "mentell_account";

    public interface Done { void done(boolean ok, String why); }

    private Account() {}

    private static SharedPreferences sp(Context c) {
        return c.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    /* ---------------- state ---------------- */

    public static boolean signedIn(Context c) { return !sp(c).getString("refresh", "").isEmpty(); }
    public static String phone(Context c) { return sp(c).getString("phone", ""); }
    public static String name(Context c) { return sp(c).getString("name", ""); }
    public static String orderId(Context c) { return sp(c).getString("order", ""); }
    public static String paidUntil(Context c) { return sp(c).getString("until", ""); }

    /** The Rs99 plan is active now (30 days from payment, or a lifetime gift). */
    public static boolean paid(Context c) {
        SharedPreferences s = sp(c);
        if (s.getBoolean("forever", false)) return true;
        String u = s.getString("until", "");
        if (u.isEmpty()) return false;
        try { return Instant.parse(u).isAfter(Instant.now()); } catch (Exception e) { return false; }
    }

    static void keepOrder(Context c, String id, String until, boolean forever) {
        sp(c).edit().putString("order", id == null ? "" : id).putString("until", until == null ? "" : until)
                .putBoolean("forever", forever).apply();
    }

    static void keepPerson(Context c, String phone, String name) {
        SharedPreferences.Editor e = sp(c).edit();
        if (phone != null && !phone.isEmpty()) e.putString("phone", phone);
        if (name != null && !name.isEmpty()) e.putString("name", name);
        e.apply();
    }

    private static void keepSession(Context c, JSONObject s) {
        if (s == null || s.optString("access_token").isEmpty()) return;
        long exp = System.currentTimeMillis() + (Math.max(120, s.optLong("expires_in", 3600)) - 60) * 1000L;
        sp(c).edit().putString("token", s.optString("access_token")).putString("refresh", s.optString("refresh_token"))
                .putLong("exp", exp).apply();
    }

    public static void signOut(Context c) {
        String tok = sp(c).getString("token", "");
        if (!tok.isEmpty()) Api.post("auth/logout", new JSONObject(), tok, null);
        sp(c).edit().clear().apply();
        Sync.forget(c);
    }

    /* ---------------- session ---------------- */

    /** A valid access token, renewed if it is about to run out. Background thread only. null = signed out. */
    public static synchronized String token(Context c) {
        SharedPreferences s = sp(c);
        String refresh = s.getString("refresh", "");
        if (refresh.isEmpty()) return null;
        if (System.currentTimeMillis() < s.getLong("exp", 0)) return s.getString("token", null);
        try {
            Api.Result r = Api.postNow("auth/refresh", new JSONObject().put("refresh_token", refresh), null);
            if (r.ok()) { keepSession(c, r.body); return s.getString("token", null); }
            if (r.status >= 400 && r.status < 500 && r.status != 429) s.edit().remove("token").remove("refresh").apply();   // signed out elsewhere
        } catch (Exception ignored) {
        }
        return null;
    }

    /* ---------------- signing in ---------------- */

    /** After a payment (or a restore): sign in to the account for that order, making it the first time. Background thread. */
    static String openForOrderNow(Context c, String orderId, String phone, String name) {
        try {
            Api.Result l = Api.postNow("orders/link", new JSONObject().put("p_order", orderId), null);
            String link = l.ok() ? l.body.optString("value", "") : "";
            if (link.matches("^[0-9a-fA-F-]{36}$")) {
                Api.Result a = Api.postNow("account", new JSONObject().put("action", "link").put("token", link), null);
                if (a.ok() && a.body.optBoolean("ok") && a.body.optJSONObject("session") != null) {
                    keepSession(c, a.body.optJSONObject("session"));
                    keepPerson(c, a.body.optString("phone").replaceAll("\\D", ""), a.body.optString("name"));
                    JSONObject o = a.body.optJSONObject("order");
                    if (o != null) keepOrder(c, o.optString("id"), o.optString("access_until", ""), o.optBoolean("forever"));
                    return null;
                }
            }
            // first time: an account with the number they paid with, no password to remember
            String digits = phone == null ? "" : phone.replaceAll("\\D", "");
            if (digits.length() == 12 && digits.startsWith("91")) digits = digits.substring(2);
            if (digits.length() < 8) return "no_phone";
            Api.Result s = Api.postNow("account", new JSONObject().put("action", "signup").put("phone", digits)
                    .put("name", name == null || name.trim().isEmpty() ? "Friend" : name.trim()).put("password", randomPassword()), null);
            if (!s.ok() || !s.body.optBoolean("ok") || s.body.optJSONObject("session") == null) {
                return s.error != null ? s.error : s.body.optString("err", "signup_failed");
            }
            keepSession(c, s.body.optJSONObject("session"));
            keepPerson(c, digits.length() == 10 ? "91" + digits : digits, name);
            return null;
        } catch (Exception e) {
            return "net";
        }
    }

    /** "Paid on mentell.co.in already?": the number and the email on the Razorpay receipt. */
    public static void restore(Context c, String phone, String email, Done done) {
        new Thread(() -> {
            String why;
            try {
                Api.Result r = Api.postNow("access/restore", new JSONObject().put("p_phone", phone.replaceAll("\\s", "")).put("p_email", email.trim()), null);
                if (!r.ok()) why = r.error;
                else if (!r.body.optBoolean("found") || r.body.optString("order_id").isEmpty()) why = "not_found";
                else {
                    keepOrder(c, r.body.optString("order_id"), r.body.optString("access_until", ""), r.body.optBoolean("forever"));
                    why = openForOrderNow(c, r.body.optString("order_id"), phone, "");
                }
            } catch (Exception e) {
                why = "net";
            }
            final String w = why;
            android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
            h.post(() -> done.done(w == null, w));
        }).start();
    }

    /** Refresh the plan's end date from the server (the person may have renewed on the website). Background thread. */
    static void refreshOrderNow(Context c) {
        String id = orderId(c);
        if (id.isEmpty()) return;
        try {
            Api.Result r = Api.postNow("orders/status", new JSONObject().put("p_order", id), null);
            if (r.ok() && "paid".equals(r.body.optString("status"))) keepOrder(c, id, r.body.optString("access_until", ""), r.body.optBoolean("forever"));
        } catch (Exception ignored) {
        }
    }

    private static String randomPassword() {
        String abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        SecureRandom r = new SecureRandom();
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 24; i++) b.append(abc.charAt(r.nextInt(abc.length())));
        return b.toString();
    }
}
