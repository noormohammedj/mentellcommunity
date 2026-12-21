package co.mentell.app;

import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.time.Instant;
import java.time.ZoneId;

/**
 * The Rs99 plan screen: buy with Google Play, or open a plan already paid on mentell.co.in, and the
 * account (who is signed in, sync, sign out). The price shown on the button is the one Google gives.
 */
public class PlanActivity extends BaseActivity implements Billing.Listener {
    private TextView status, msg;
    private Button buy;
    private EditText name, phone;
    private LinearLayout buyBox, accountBox;
    private String priceLabel;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        makePage();
        header(getString(R.string.plan_title), true);

        status = Ui.text(this, "", 17, 600, Ui.INK);
        page.addView(status);

        // ---- buy ----
        buyBox = Ui.card(this);
        buyBox.addView(Ui.text(this, getString(R.string.lock_title), 20, 800, Ui.INK));
        buyBox.addView(Ui.text(this, getString(R.string.plan_offer), 15, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 8));
        name = Ui.textField(this, getString(R.string.plan_name));
        name.setText(Account.name(this));
        buyBox.addView(name, Ui.lpMargin(this, -1, -2, 14));
        phone = Ui.textField(this, getString(R.string.plan_phone));
        phone.setInputType(InputType.TYPE_CLASS_PHONE);
        String ph = Account.phone(this);
        phone.setText(ph.length() == 12 && ph.startsWith("91") ? ph.substring(2) : ph);
        buyBox.addView(phone, Ui.lpMargin(this, -1, -2, 10));
        buy = Ui.button(this, getString(R.string.plan_buy_plain), Ui.YELLOW, Ui.INK);
        buy.setOnClickListener(v -> startBuy());
        buyBox.addView(buy, Ui.lpMargin(this, -1, -2, 14));
        buyBox.addView(Ui.text(this, getString(R.string.plan_refund), 12, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 10));
        page.addView(buyBox, Ui.lpMargin(this, -1, -2, 14));

        msg = Ui.text(this, "", 15, 600, Ui.INK);
        msg.setVisibility(View.GONE);
        page.addView(msg, Ui.lpMargin(this, -1, -2, 12));

        // ---- paid on the website ----
        LinearLayout rs = Ui.card(this);
        rs.addView(Ui.text(this, getString(R.string.plan_restore_title), 17, 800, Ui.INK));
        rs.addView(Ui.text(this, getString(R.string.plan_restore_body), 14, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 6));
        EditText rPhone = Ui.textField(this, getString(R.string.plan_phone));
        rPhone.setInputType(InputType.TYPE_CLASS_PHONE);
        rs.addView(rPhone, Ui.lpMargin(this, -1, -2, 12));
        EditText rEmail = Ui.textField(this, getString(R.string.plan_email));
        rEmail.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        rs.addView(rEmail, Ui.lpMargin(this, -1, -2, 10));
        Button open = Ui.button(this, getString(R.string.plan_restore), Ui.PURPLE, Ui.CREAM);
        open.setOnClickListener(v -> {
            String p = digits(rPhone.getText().toString());
            if (p == null) { show(getString(R.string.plan_bad_phone)); return; }
            open.setEnabled(false);
            show(getString(R.string.plan_working));
            Account.restore(this, p, rEmail.getText().toString(), (ok, why) -> {
                open.setEnabled(true);
                if (ok) { Sync.soon(this); show(getString(R.string.plan_paid)); refresh(); }
                else show("not_found".equals(why) ? getString(R.string.plan_restore_none) : getString(R.string.plan_failed, why));
            });
        });
        rs.addView(open, Ui.lpMargin(this, -1, -2, 12));
        page.addView(rs, Ui.lpMargin(this, -1, -2, 18));

        // ---- account ----
        accountBox = new LinearLayout(this);
        accountBox.setOrientation(LinearLayout.VERTICAL);
        page.addView(accountBox, Ui.lpMargin(this, -1, -2, 18));

        Billing.get(this).setListener(this);
        Billing.get(this).price(label -> {
            priceLabel = label;
            if (label != null) buy.setText(getString(R.string.plan_buy, label));
        });
        refresh();
    }

    @Override
    protected void onDestroy() {
        Billing.get(this).setListener(null);
        super.onDestroy();
    }

    private void refresh() {
        boolean paid = Account.paid(this);
        String until = Account.paidUntil(this);
        if (paid) status.setText(until.isEmpty() ? getString(R.string.plan_forever) : getString(R.string.plan_active, day(until)));
        else if (!until.isEmpty()) status.setText(getString(R.string.plan_ended, day(until)));
        else status.setText("");
        status.setVisibility(status.getText().length() == 0 ? View.GONE : View.VISIBLE);
        buyBox.setVisibility(paid ? View.GONE : View.VISIBLE);

        accountBox.removeAllViews();
        if (!Account.signedIn(this)) return;
        String who = Account.phone(this);
        accountBox.addView(Ui.text(this, getString(R.string.plan_signed_in, who.isEmpty() ? Account.name(this) : "+" + who), 15, 600, Ui.INK));
        long at = Sync.lastSync(this);
        if (at > 0) accountBox.addView(Ui.text(this, getString(R.string.plan_synced,
                Ui.date(this, Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()).toLocalDate())), 13, 400, Ui.INK_SOFT));
        Button sync = Ui.chip(this, getString(R.string.plan_sync), false);
        sync.setOnClickListener(v -> {
            sync.setEnabled(false);
            new Thread(() -> { Sync.now(this); runOnUiThread(() -> { sync.setEnabled(true); refresh(); }); }).start();
        });
        accountBox.addView(sync, Ui.lpMargin(this, -2, -2, 10));
        Button out = Ui.chip(this, getString(R.string.plan_sign_out), false);
        out.setOnClickListener(v -> { Account.signOut(this); refresh(); });
        accountBox.addView(out, Ui.lpMargin(this, -2, -2, 10));
    }

    private void startBuy() {
        String p = digits(phone.getText().toString());
        if (p == null) { show(getString(R.string.plan_bad_phone)); return; }
        buy.setEnabled(false);
        show(getString(R.string.plan_working));
        Billing.get(this).buy(this, p, name.getText().toString().trim());
    }

    @Override
    public void onResult(String state) {
        buy.setEnabled(true);
        if ("paid".equals(state)) { show(getString(R.string.plan_paid)); refresh(); }
        else if ("pending".equals(state)) show(getString(R.string.plan_pending));
        else if ("cancelled".equals(state)) show(getString(R.string.plan_cancelled));
        else show(getString(R.string.plan_failed, state.replace("failed:", "")));
    }

    private void show(String s) {
        msg.setText(s);
        msg.setVisibility(View.VISIBLE);
    }

    /** 10-digit Indian mobile (with or without +91), or a foreign number with its country code. */
    private static String digits(String s) {
        String d = s.replaceAll("\\D", "");
        if (d.length() == 12 && d.startsWith("91")) d = d.substring(2);
        if (d.length() == 10 && d.matches("[6-9]\\d{9}")) return d;
        return d.length() >= 11 && d.length() <= 15 ? d : null;
    }

    private String day(String iso) {
        try { return Ui.date(this, Instant.parse(iso).atZone(ZoneId.systemDefault()).toLocalDate()); }
        catch (Exception e) { return iso.length() >= 10 ? iso.substring(0, 10) : iso; }
    }
}
