package co.mentell.app;

import android.app.AlertDialog;
import android.app.Dialog;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.List;
import java.util.UUID;

/** The loans behind the cage: balance, EMI, interest and EMI date. Each one is a padlock. */
public class LoansActivity extends BaseActivity {
    private LinearLayout list;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        makePage();
        header(getString(R.string.loans_title), true);
        page.addView(Ui.text(this, getString(R.string.loans_intro), 15, 400, Ui.INK));
        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        page.addView(list, Ui.lpMargin(this, -1, -2, 8));
        Button add = Ui.button(this, getString(R.string.loan_add), Ui.PURPLE, Ui.CREAM);
        add.setOnClickListener(v -> edit(null));
        page.addView(add, Ui.lpMargin(this, -1, -2, 16));
        page.addView(Ui.text(this, getString(R.string.loans_privacy), 13, 400, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 14));
        render();
        if (Store.loans(this).isEmpty()) edit(null);
    }

    private void render() {
        list.removeAllViews();
        List<Store.Loan> loans = Store.loans(this);
        Payoff.Road road = Payoff.road(loans, Store.entries(this), Store.roadStart(this));
        for (Store.Loan l : loans) {
            LinearLayout c = Ui.card(this);
            LinearLayout top = new LinearLayout(this);
            top.setGravity(Gravity.CENTER_VERTICAL);
            top.addView(Ui.text(this, l.name, 19, 800, Ui.INK), Ui.weight(1));
            Button e = Ui.chip(this, getString(R.string.edit), false);
            e.setOnClickListener(v -> edit(l));
            top.addView(e);
            c.addView(top);
            String line = getString(R.string.loan_line, Ui.inr(l.balance), Ui.inr(l.emi), Ui.plain(l.rate));
            c.addView(Ui.text(this, line, 15, 400, Ui.INK), Ui.lpMargin(this, -1, -2, 6));
            String end = "";
            if (l.stuck()) end = getString(R.string.loan_stuck, l.name);
            else if (road != null) {
                int i = road.loans.indexOf(l);
                if (i >= 0 && road.loanEnd(i) != null) end = getString(R.string.loan_ends, Ui.date(this, road.loanEnd(i)));
            }
            if (l.dueDay > 0) end = (end.isEmpty() ? "" : end + "\n") + getString(R.string.loan_due, l.dueDay);
            if (!end.isEmpty()) c.addView(Ui.text(this, end, 14, 600, l.stuck() ? 0xFFB3261E : Ui.PURPLE), Ui.lpMargin(this, -1, -2, 6));
            list.addView(c, Ui.lpMargin(this, -1, -2, 12));
        }
    }

    private void edit(Store.Loan existing) {
        final Store.Loan l = existing != null ? existing : new Store.Loan();
        Dialog dlg = new Dialog(this);
        dlg.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad = Ui.dp(this, 20);
        box.setPadding(pad, pad, pad, pad);
        box.setBackground(Ui.box(Ui.CREAM, Ui.INK, Ui.dp(this, 2), Ui.dp(this, 10)));
        box.addView(Ui.text(this, getString(existing == null ? R.string.loan_add : R.string.loan_edit), 20, 800, Ui.INK));

        EditText name = field(box, R.string.loan_name, Ui.textField(this, getString(R.string.loan_name_hint)));
        EditText bal = field(box, R.string.loan_balance, Ui.numberField(this, String.valueOf(Money.amt(250000, 9000))));
        EditText emi = field(box, R.string.loan_emi, Ui.numberField(this, String.valueOf(Money.amt(8500, 300))));
        EditText rate = field(box, R.string.loan_rate, Ui.numberField(this, "14"));
        EditText due = field(box, R.string.loan_dueday, Ui.numberField(this, "5"));
        if (existing != null) {
            name.setText(l.name);
            bal.setText(Ui.plain(l.balance));
            emi.setText(Ui.plain(l.emi));
            rate.setText(Ui.plain(l.rate));
            if (l.dueDay > 0) due.setText(String.valueOf(l.dueDay));
        }
        TextView err = Ui.text(this, "", 14, 600, 0xFFB3261E);
        box.addView(err, Ui.lpMargin(this, -1, -2, 8));

        Button ok = Ui.button(this, getString(R.string.save), Ui.PURPLE, Ui.CREAM);
        ok.setOnClickListener(v -> {
            double B = Ui.num(bal), E = Ui.num(emi), r = Ui.num(rate), d = Ui.num(due);
            String n = name.getText().toString().trim();
            if (n.isEmpty() || !(B > 0) || !(E > 0) || !(r >= 0) || r > 60) {
                err.setText(getString(R.string.loan_error));
                return;
            }
            l.id = l.id == null ? UUID.randomUUID().toString() : l.id;
            l.name = n;
            l.balance = B;
            l.emi = E;
            l.rate = r;
            l.dueDay = d >= 1 && d <= 31 ? (int) d : 0;
            Store.putLoan(this, l);
            dlg.dismiss();
            render();
        });
        box.addView(ok, Ui.lpMargin(this, -1, -2, 6));
        if (existing != null) {
            Button del = Ui.button(this, getString(R.string.loan_delete), Ui.CREAM, Ui.INK);
            del.setOnClickListener(v -> new AlertDialog.Builder(this)
                    .setMessage(getString(R.string.loan_delete_q, l.name))
                    .setPositiveButton(R.string.loan_delete, (a, b) -> {
                        Store.removeLoan(this, l.id);
                        dlg.dismiss();
                        render();
                    })
                    .setNegativeButton(R.string.cancel, null).show());
            box.addView(del, Ui.lpMargin(this, -1, -2, 10));
        }

        android.widget.ScrollView sv = new android.widget.ScrollView(this);
        sv.addView(box);
        dlg.setContentView(sv);
        Window w = dlg.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(0));
            w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            w.setGravity(Gravity.BOTTOM);
            w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE | WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
        }
        dlg.show();
    }

    private EditText field(LinearLayout box, int label, EditText e) {
        box.addView(Ui.text(this, Money.label(getString(label)), 14, 600, Ui.INK_SOFT), Ui.lpMargin(this, -1, -2, 12));
        box.addView(e, Ui.lpMargin(this, -1, -2, 4));
        return e;
    }
}
