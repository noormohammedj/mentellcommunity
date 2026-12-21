package co.mentell.app;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import com.android.billingclient.api.AccountIdentifiers;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONObject;

import java.util.Collections;
import java.util.List;

/**
 * Buying the Rs99 Mentell plan inside the app with Google Play Billing (Noor's choice, 21 Dec 2026;
 * the website keeps Razorpay). The app never grants the plan by itself:
 *   1. API play/start makes a pending order for the person's number (same rules as the website).
 *   2. Google's purchase sheet opens for Play product money_plan_30d, tagged with that order id.
 *   3. The purchase token goes to API play/verify, which asks Google's server, grants 30 days and consumes it.
 * If the app closes between 2 and 3, {@link #resume} finds the unfinished purchase next time and finishes it.
 */
public final class Billing implements PurchasesUpdatedListener {
    public static final String PRODUCT = "money_plan_30d";
    private static Billing one;

    /** Tells the screen what happened: paid, pending (UPI still waiting), cancelled, failed:<why>. */
    public interface Listener { void onResult(String state); }

    private final Context app;
    private final BillingClient client;
    private final Handler main = new Handler(Looper.getMainLooper());
    private ProductDetails product;
    private Listener listener;

    public static synchronized Billing get(Context c) {
        if (one == null) one = new Billing(c.getApplicationContext());
        return one;
    }

    private Billing(Context c) {
        app = c;
        client = BillingClient.newBuilder(c)
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
    }

    public void setListener(Listener l) { listener = l; }

    private void tell(String s) { main.post(() -> { if (listener != null) listener.onResult(s); }); }

    private void connected(Runnable then) {
        if (client.isReady()) { then.run(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) then.run();
                else tell("failed:play_" + r.getResponseCode());
            }
            @Override public void onBillingServiceDisconnected() {}
        });
    }

    /** The price as Google shows it to this person (e.g. "₹99.00"), or null while not known. */
    public void price(java.util.function.Consumer<String> done) {
        connected(() -> {
            QueryProductDetailsParams p = QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(
                    QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build())).build();
            client.queryProductDetailsAsync(p, (r, res) -> {
                List<ProductDetails> list = res.getProductDetailsList();
                product = list != null && !list.isEmpty() ? list.get(0) : null;
                String label = product != null && product.getOneTimePurchaseOfferDetails() != null
                        ? product.getOneTimePurchaseOfferDetails().getFormattedPrice() : null;
                main.post(() -> done.accept(label));
            });
        });
    }

    /** Start a purchase for this number and name. */
    public void buy(Activity a, String phone, String name) {
        new Thread(() -> {
            try {
                Api.Result r = Api.postNow("play/start", new JSONObject().put("p_phone", phone).put("p_name", name), null);
                String order = r.ok() ? r.body.optString("order_id") : "";
                if (order.isEmpty()) { tell("failed:" + (r.error == null ? "order" : r.error)); return; }
                Account.keepPerson(app, phone.replaceAll("\\D", ""), name);
                pending().edit().putString(order, phone + "\n" + name).apply();
                main.post(() -> connected(() -> {
                    if (product == null) { price(x -> launch(a, order)); return; }
                    launch(a, order);
                }));
            } catch (Exception e) {
                tell("failed:net");
            }
        }).start();
    }

    private void launch(Activity a, String order) {
        if (product == null) { tell("failed:no_product"); return; }
        BillingFlowParams f = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product).build()))
                .setObfuscatedAccountId(order)      // an order id, never a phone number or name
                .build();
        BillingResult r = client.launchBillingFlow(a, f);
        if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) tell("failed:play_" + r.getResponseCode());
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> purchases) {
        int code = r.getResponseCode();
        if (code == BillingClient.BillingResponseCode.USER_CANCELED) { tell("cancelled"); return; }
        if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) { resume(); return; }   // last one was never finished
        if (code != BillingClient.BillingResponseCode.OK || purchases == null) { tell("failed:play_" + code); return; }
        for (Purchase p : purchases) handle(p);
    }

    /** On every app start: finish any purchase that was paid but not yet granted (app closed, no internet...). */
    public void resume() {
        connected(() -> client.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (r, list) -> { if (list != null) for (Purchase p : list) handle(p); }));
    }

    private void handle(Purchase p) {
        if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) { tell("pending"); return; }
        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED || !p.getProducts().contains(PRODUCT)) return;
        AccountIdentifiers ids = p.getAccountIdentifiers();
        String order = ids == null ? null : ids.getObfuscatedAccountId();
        if (order == null || order.isEmpty()) return;
        new Thread(() -> verify(order, p.getPurchaseToken())).start();
    }

    private void verify(String order, String token) {
        try {
            Api.Result r = Api.postNow("play/verify", new JSONObject().put("order_id", order).put("product_id", PRODUCT).put("purchase_token", token), null);
            if (!r.ok()) { tell("failed:" + r.error); return; }
            String st = r.body.optString("status");
            if ("pending".equals(st)) { tell("pending"); return; }
            if (!"paid".equals(st)) { tell("failed:" + r.body.optString("why", st)); return; }
            Account.keepOrder(app, order, r.body.optString("access_until", ""), r.body.optBoolean("forever"));
            String who = pending().getString(order, "\n");
            String[] pn = who.split("\n", -1);
            if (!Account.signedIn(app)) Account.openForOrderNow(app, order, pn[0], pn.length > 1 ? pn[1] : "");
            pending().edit().remove(order).apply();
            Sync.now(app);
            tell("paid");
        } catch (Exception e) {
            tell("failed:net");
        }
    }

    private SharedPreferences pending() { return app.getSharedPreferences("mentell_play_orders", Context.MODE_PRIVATE); }
}
