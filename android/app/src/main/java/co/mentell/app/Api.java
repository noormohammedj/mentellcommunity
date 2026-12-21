package co.mentell.app;

import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The app's only door to the internet: the Mentell API layer (supabase/functions/api in the repo).
 * The app never talks to the database, payments or login directly; every call is a named route there,
 * with the same input checks and rate limits as the website. HTTPS only (cleartext is off by default).
 */
public final class Api {
    public static final String BASE = "https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/api/v1/";
    private static final ExecutorService POOL = Executors.newFixedThreadPool(2);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    /** What came back. ok = HTTP 2xx. body is the JSON answer (or {"value": x} when the answer was not an object). */
    public static final class Result {
        public final int status;
        public final JSONObject body;
        public final String error;   // net, timeout, too_many_requests, login_needed, bad_input:..., http_500 ...

        Result(int status, JSONObject body, String error) {
            this.status = status;
            this.body = body == null ? new JSONObject() : body;
            this.error = error;
        }

        public boolean ok() { return status >= 200 && status < 300; }
    }

    public interface Done { void done(Result r); }

    private Api() {}

    /** Call a route on a background thread; the answer comes back on the main thread. */
    public static void post(String route, JSONObject body, String bearer, Done done) {
        POOL.execute(() -> {
            Result r = postNow(route, body, bearer);
            if (done != null) MAIN.post(() -> done.done(r));
        });
    }

    /** Blocking version, for code that is already on a background thread. */
    public static Result postNow(String route, JSONObject body, String bearer) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(BASE + route).openConnection();
            c.setRequestMethod("POST");
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("X-Mentell-Client", "android/" + BuildConfig.VERSION_NAME);
            if (bearer != null && !bearer.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + bearer);
            byte[] out = (body == null ? "{}" : body.toString()).getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = c.getOutputStream()) { os.write(out); }
            int st = c.getResponseCode();
            InputStream in = st >= 400 ? c.getErrorStream() : c.getInputStream();
            String txt = read(in).trim();
            JSONObject j = null;
            if (!txt.isEmpty()) {
                if (txt.startsWith("{")) j = new JSONObject(txt);
                else j = new JSONObject().put("value", new org.json.JSONTokener(txt).nextValue());
            }
            String err = null;
            if (st < 200 || st >= 300) err = j != null && j.has("message") ? j.optString("message") : "http_" + st;
            return new Result(st, j, err);
        } catch (java.net.SocketTimeoutException e) {
            return new Result(0, null, "timeout");
        } catch (Exception e) {
            return new Result(0, null, "net");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static String read(InputStream in) throws Exception {
        if (in == null) return "";
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        in.close();
        return b.toString("UTF-8");
    }
}
