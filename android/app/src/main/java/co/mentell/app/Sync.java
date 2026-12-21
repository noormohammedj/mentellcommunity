package co.mentell.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Keeps the phone's saves and spends in step with the person's Mentell account (the same tracker as the website),
 * through the API's me/* routes. The phone stays the first copy: everything works offline, and whatever was
 * logged offline is sent the next time the app is open with internet. Only runs when signed in.
 */
public final class Sync {
    private static final String FILE = "mentell_sync";
    private static final Object LOCK = new Object();

    private Sync() {}

    private static SharedPreferences sp(Context c) {
        return c.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    private static Set<String> set(Context c, String k) { return new HashSet<>(sp(c).getStringSet(k, new HashSet<>())); }

    /** Store calls this when an entry is deleted, so the account deletes it too. */
    static void noteDelete(Context c, String id) {
        Set<String> sent = set(c, "sent");
        if (!sent.contains(id)) return;
        Set<String> del = set(c, "deleted");
        del.add(id);
        sp(c).edit().putStringSet("deleted", del).apply();
    }

    static void forget(Context c) { sp(c).edit().clear().apply(); }

    public static void soon(Context c) {
        if (!Account.signedIn(c)) return;
        new Thread(() -> now(c)).start();
    }

    /** Send what is new, delete what was deleted, bring in what was logged on the website. Background thread. */
    public static boolean now(Context c) {
        synchronized (LOCK) {
            String tok = Account.token(c);
            if (tok == null) return false;
            try {
                Set<String> sent = set(c, "sent"), del = set(c, "deleted");
                for (String id : new HashSet<>(del)) {
                    Api.Result r = Api.postNow("me/delete", new JSONObject().put("p_id", id), tok);
                    if (r.ok() || (r.status >= 400 && r.status < 500 && r.status != 429 && r.status != 401)) { del.remove(id); sent.remove(id); }
                }
                for (Store.Entry e : Store.entries(c)) {
                    if (sent.contains(e.id)) continue;
                    Api.Result r = Api.postNow("me/log", new JSONObject().put("p_id", e.id).put("p_day", e.date).put("p_kind", e.kind)
                            .put("p_cat", e.cat == null || e.cat.isEmpty() ? JSONObject.NULL : e.cat)
                            .put("p_amount", Math.round(e.amount)).put("p_note", JSONObject.NULL), tok);
                    if (r.ok() && !"false".equals(String.valueOf(r.body.opt("ok")))) sent.add(e.id);
                    else if (r.status == 429 || r.status == 0) break;      // try again next time
                }
                Api.Result st = Api.postNow("me/state", new JSONObject(), tok);
                if (st.ok() && st.body.optBoolean("ok", true)) {
                    JSONArray logs = st.body.optJSONArray("logs");
                    List<Store.Entry> mine = Store.entries(c);
                    Set<String> have = new HashSet<>();
                    for (Store.Entry e : mine) have.add(e.id);
                    for (int i = 0; logs != null && i < logs.length(); i++) {
                        JSONObject l = logs.getJSONObject(i);
                        String id = l.optString("id");
                        if (id.isEmpty() || have.contains(id) || del.contains(id)) continue;
                        Store.importEntry(c, id, l.optString("kind"), l.optString("cat", ""), l.optDouble("amount", 0), l.optString("date"));
                        sent.add(id);
                    }
                    if (!st.body.optString("name").isEmpty()) Account.keepPerson(c, null, st.body.optString("name"));
                }
                sp(c).edit().putStringSet("sent", sent).putStringSet("deleted", del).putLong("at", System.currentTimeMillis()).apply();
                Account.refreshOrderNow(c);
                return true;
            } catch (Exception e) {
                return false;
            }
        }
    }

    public static long lastSync(Context c) { return sp(c).getLong("at", 0); }
}
