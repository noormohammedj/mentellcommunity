package co.mentell.app;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.SoundPool;

import java.util.Random;

/** Kuruvi's chirps (the same synthesized house-sparrow calls as the website), a wing flutter, a flip and a clink. */
public final class Sounds {
    private static SoundPool pool;
    private static int[] chirps;
    private static int flutter, flip, clink;
    private static final Random rnd = new Random();

    public static void init(Context c) {
        if (pool != null) return;
        pool = new SoundPool.Builder().setMaxStreams(6).setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
        Context a = c.getApplicationContext();
        chirps = new int[]{pool.load(a, R.raw.chirp1, 1), pool.load(a, R.raw.chirp2, 1),
                pool.load(a, R.raw.chirp3, 1), pool.load(a, R.raw.chirp4, 1)};
        flutter = pool.load(a, R.raw.chirp5, 1);
        flip = pool.load(a, R.raw.flip, 1);
        clink = pool.load(a, R.raw.clink, 1);
    }

    private static void play(Context c, int id, float vol, float rate) {
        if (pool == null || id == 0 || !Store.soundOn(c)) return;
        pool.play(id, vol, vol, 1, 0, rate);
    }

    public static void chirp(Context c) {
        if (chirps != null) play(c, chirps[rnd.nextInt(chirps.length)], 0.9f, 0.95f + rnd.nextFloat() * 0.1f);
    }

    public static void flutter(Context c) {
        play(c, flutter, 0.8f, 1f);
    }

    public static void flip(Context c) {
        play(c, flip, 0.55f, 0.9f + rnd.nextFloat() * 0.2f);
    }

    public static void clink(Context c) {
        play(c, clink, 0.7f, 1f);
    }
}
