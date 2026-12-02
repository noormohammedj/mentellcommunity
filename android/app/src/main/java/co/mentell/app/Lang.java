package co.mentell.app;

import android.content.Context;
import android.content.res.Configuration;

import java.util.Locale;

/**
 * The app's own language choice (Tamil, English, Hindi), independent of the phone's language.
 * Tamil copy is written in Tanglish, the way Mentell talks to its audience on Instagram and the site.
 */
public final class Lang {
    public static final String[] CODES = {"ta", "en", "hi"};

    public static Context wrap(Context base) {
        String l = Store.lang(base);
        if (l.isEmpty()) return base;
        Locale loc = new Locale(l, "IN");
        Locale.setDefault(loc);
        Configuration cfg = new Configuration(base.getResources().getConfiguration());
        cfg.setLocale(loc);
        return base.createConfigurationContext(cfg);
    }
}
