# Mentell WhatsApp message templates

Submit these in **WhatsApp Manager > Message templates > Create template**. The names must match
exactly, because the Edge Function (`supabase/functions/whatsapp`) sends them by name: `<name>_ta`,
`<name>_en`, `<name>_hi`.

- `_ta` is Tanglish (Tamil in English letters), so file it under language **English** (`en`).
  WhatsApp allows one template per name and language, which is why each language has its own name.
- `_en` uses language **English** (`en`). `_hi` uses language **Hindi** (`hi`), in Devanagari.
- A body may not start or end with a variable, so every body starts with a greeting.
- Quick-reply button texts must stay exactly as written. The function reads the tapped text.
- Meta may move a Utility template to Marketing. That's fine, it only costs more (₹0.86 instead of ₹0.12).

Rates (India, Nov 2026, before 18% GST): marketing ₹0.86, utility ₹0.115 per delivered message.
Replies inside 24 hours of the buyer's last message are free for the first 1,000 a month.

---

## 1. `mentell_pay_retry` · Utility · sent 10 min after a failed or timed-out payment

Variables: `{{1}}` first name · `{{2}}` amount in ₹ (99). Example: `Priya`, `99`.
Button: **Visit website**, dynamic URL `https://mentell.co.in/pay/?{{1}}`,
example `p=99&ph=9876543210`.

**`mentell_pay_retry_ta`** (English)
```
Vanakkam {{1}}, unga ₹{{2}} Mentell payment complete aagala (UPI time out).
Paisa cut aagiyirundha 5-7 naal-la unga bank-ku thirumbi varum.

Marupadiyum try panna keezha tap pannunga. GPay / PhonePe app option-a select panni, 2 nimishathukkulla PIN podunga.

Help venumna indha message-ku reply pannunga.
```
Button text: `Marupadiyum pay`

**`mentell_pay_retry_en`** (English)
```
Hi {{1}}, your ₹{{2}} Mentell payment did not go through (UPI timed out).
If money was deducted, your bank returns it in 5-7 days.

To try again, tap below, choose the GPay / PhonePe app option and enter your PIN within 2 minutes.

Reply here if you need help.
```
Button text: `Pay again`

**`mentell_pay_retry_hi`** (Hindi)
```
नमस्ते {{1}}, आपका ₹{{2}} Mentell पेमेंट पूरा नहीं हुआ (UPI टाइम आउट)।
अगर पैसे कटे हैं तो 5-7 दिन में आपके बैंक में वापस आ जाएँगे।

दोबारा कोशिश करने के लिए नीचे टैप कीजिए, GPay / PhonePe ऐप चुनिए और 2 मिनट के अंदर PIN डालिए।

मदद चाहिए तो यहीं जवाब दीजिए।
```
Button text: `फिर से पे करें`

---

## 2. `mentell_checkin_invite` · Utility · sent once after a ₹99 payment, and once to past buyers

Variables: `{{1}}` first name. Buttons: two **Quick reply** buttons.

**`mentell_checkin_invite_ta`** (English)
```
Vanakkam {{1}}, unga Mentell ₹99 plan active-aa irukku: mentell.co.in/financial/

Dhinamum website open panna vendaam. Ippo inga WhatsApp-laye check-in pannalaam: dhinamum 9 PM-ku oru kelvi, "inniku save panneengala?" Oru tap podhum, unga streak inga valarum.

Daily check-in venumaa? Eppo venumnaalum STOP anuppi niruthalaam.
```
Buttons: `Daily venum` · `Venaam`

**`mentell_checkin_invite_en`** (English)
```
Hi {{1}}, your Mentell ₹99 plan is active: mentell.co.in/en/

No need to open the website every day. You can now check in right here: one question at 9 PM, "did you save today?" One tap, and your streak grows here.

Do you want the daily check-in? You can send STOP any time to end it.
```
Buttons: `Yes, daily` · `No thanks`

**`mentell_checkin_invite_hi`** (Hindi)
```
नमस्ते {{1}}, आपका Mentell ₹99 प्लान चालू है: mentell.co.in/hi/

रोज़ वेबसाइट खोलने की ज़रूरत नहीं। अब यहीं चेक-इन कर सकते हैं: रोज़ रात 9 बजे एक सवाल, "आज बचत की?" एक टैप, और आपकी स्ट्रीक यहीं बढ़ेगी।

रोज़ का चेक-इन चाहिए? कभी भी STOP भेजकर बंद कर सकते हैं।
```
Buttons: `हाँ, रोज़` · `नहीं चाहिए`

---

## 3. `mentell_checkin` · Utility · every day at 9 PM IST to buyers who said yes

Variables: `{{1}}` first name · `{{2}}` current streak in days. Example: `Priya`, `4`.
If the buyer wrote to us in the last 23 hours, the function sends the same words as a free
in-chat message with buttons instead, so most regular users cost nothing.

**`mentell_checkin_ta`** (English)
```
Vanakkam {{1}}, inniku save panneengala? Streak: {{2}} naal. Oru tap podhum.
Nirutha STOP anuppunga.
```
Buttons: `Save panniten` · `Extra selavu` · `Inniku skip`

**`mentell_checkin_en`** (English)
```
Hi {{1}}, did you save today? Streak: {{2}} days. One tap is enough.
Send STOP to end these messages.
```
Buttons: `Saved today` · `Spent extra` · `Skip today`

**`mentell_checkin_hi`** (Hindi)
```
नमस्ते {{1}}, आज बचत की? स्ट्रीक: {{2}} दिन। एक टैप काफ़ी है।
बंद करने के लिए STOP भेजिए।
```
Buttons: `आज बचाया` · `ज़्यादा खर्च` · `आज स्किप`

---

## 4. `mentell_call_offer` · Marketing · one time, to past ₹99 buyers, only after Noor approves

Variables: `{{1}}` first name. Buttons: three **Quick reply** buttons. Tapping a price sends that
buyer the pay link for it (`mentell.co.in/pay/?p=499` or `p=999`).

**`mentell_call_offer_ta`** (English)
```
Vanakkam {{1}}, Mentell ₹99 plan eduthadhukku nandri.

Unga loan-a sikkiram mudikka Noor-oda neraa pesanumaa? 2 option:
• ₹499: 30 nimisha phone call. Unga loans-a serndhu paathu, edha first close pannanum, unga EMI-free date enna-nu clear-aa solluvaar.
• ₹999: 45 nimisha call + ezhudhi tharum loan-closing plan + 2 vaaram WhatsApp follow-up.

Venumna keezha tap pannunga.
```
Buttons: `₹499 call` · `₹999 call` · `Offers venaam`

**`mentell_call_offer_en`** (English)
```
Hi {{1}}, thank you for taking the Mentell ₹99 plan.

Want to talk to Noor directly and close your loans faster? Two options:
• ₹499: a 30-minute phone call. Noor goes through your loans with you and tells you which one to close first and your EMI-free date.
• ₹999: a 45-minute call + a written loan-closing plan + 2 weeks of WhatsApp follow-up.

Tap below if you want one.
```
Buttons: `₹499 call` · `₹999 call` · `No offers`

**`mentell_call_offer_hi`** (Hindi)
```
नमस्ते {{1}}, Mentell ₹99 प्लान लेने के लिए धन्यवाद।

लोन जल्दी खत्म करने के लिए सीधे Noor से बात करनी है? दो विकल्प:
• ₹499: 30 मिनट की फ़ोन कॉल। Noor आपके लोन साथ में देखकर बताएँगे कि पहले कौन-सा बंद करें और आपकी EMI-free तारीख क्या है।
• ₹999: 45 मिनट की कॉल + लिखा हुआ लोन-क्लोज़िंग प्लान + 2 हफ़्ते WhatsApp फ़ॉलो-अप।

चाहिए तो नीचे टैप कीजिए।
```
Buttons: `₹499 कॉल` · `₹999 कॉल` · `ऑफ़र नहीं`

---

## Replies the bot handles (no template needed)

| They send | What happens |
|---|---|
| `STOP` / `बंद` | Nothing more is sent, ever, until they send `START` |
| A check-in button | Recorded, streak updated, short reply |
| A number after "saved" (eg `200`) | Saved amount recorded, running total sent |
| `₹499 call` / `₹999 call` | Pay link for that call |
| `Offers venaam` / `No offers` | No more offers; check-ins continue |
| Anything else | "Noor will reply" (once), and it shows up in the admin page's WhatsApp inbox |
