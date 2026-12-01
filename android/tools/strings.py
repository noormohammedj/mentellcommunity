# Generates res/values*/strings.xml for English, Tamil (Tanglish) and Hindi.
# Edit the copy here and run: python3 android/tools/strings.py
import os, html
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'app', 'src', 'main', 'res')

EN = {
 'app_name': 'Mentell',
 'back': 'Back', 'cancel': 'Cancel', 'save': 'Save', 'edit': 'Edit', 'remove': 'Remove', 'undo': 'Undo',
 'today': 'Today', 'yesterday': 'Yesterday',
 'nav_loans': 'Loans', 'nav_settings': 'Settings',
 'kuruvi_desc': 'Kuruvi the sparrow in her loan cage. Tap her.',
 'free_title': 'Kuruvi’s freedom',
 'free_none': 'Nothing logged yet today. Kuruvi is waiting.',
 'free_half': 'Half a bar today. One more entry (a spend or a saving) makes it full.',
 'free_full': 'Full bar today. Kuruvi felt that.',
 'free_missed1': 'Yesterday was missed. Kuruvi lost half a bar and the cage closed in.',
 'free_done': 'Kuruvi is free! 30 days done. Keep logging to keep it that way.',
 'free_meta': 'Day %1$d of 30 · %2$d days logged · %3$d missed',
 'free_rule': 'Saved + spent in a day = full bar. Only one = half. A missed day costs half a bar.',
 'fix_yesterday': 'Log yesterday now and win it back',
 'quick_title': 'One tap: I skipped this today',
 'i_saved': 'I saved', 'i_spent': 'I spent',
 'today_line': 'Today: saved %1$s · spent %2$s',
 'undo_saved': '%1$s saved · %2$s', 'undo_spent': '%1$s spent · %2$s',
 'road_title': 'Your EMI-free date',
 'road_empty': 'Add your loans and Kuruvi will show the day your last EMI ends. Every saving you log moves it closer.',
 'add_loans': 'Add my loans',
 'road_capped': 'At these EMIs the loans do not close. Check the EMI and interest in Loans.',
 'next_loan': 'Next to close: %1$s, around %2$s',
 'loan_stuck': '%1$s: the EMI is less than the monthly interest, so this loan never closes. Talk to your lender about it.',
 'recent_title': 'Today and yesterday',
 'recent_empty': 'Nothing logged yet. Tap a button above.',
 'data_local': 'Your entries stay on this phone. No sign-up, no bank access.',
 'entry_save_q': 'What did you save on?', 'entry_spend_q': 'What did you spend on?',
 'amount_label': 'Amount (₹)', 'amount_hint': 'e.g. 50',
 'amount_error': 'Type an amount above zero.',
 'entry_save_btn': 'Save it', 'entry_spend_btn': 'Add spend',
 'kuruvi_out': 'You logged today! The door is open, I am out!',
 'loans_title': 'Your loans',
 'loans_intro': 'Each loan is one padlock on Kuruvi’s cage. Type what is still left to pay today; update it whenever you like.',
 'loans_privacy': 'Mentell is a tracker. It does not lend money, and nothing here leaves your phone.',
 'loan_add': 'Add a loan', 'loan_edit': 'Edit loan',
 'loan_name': 'Name', 'loan_name_hint': 'e.g. Bike loan, Credit card',
 'loan_balance': 'Balance left to pay today (₹)', 'loan_emi': 'Monthly EMI (₹)',
 'loan_rate': 'Interest per year (%)', 'loan_dueday': 'EMI date (day of month, optional)',
 'loan_error': 'Fill the name, balance, EMI and interest (0 to 60%).',
 'loan_line': 'Left %1$s · EMI %2$s · %3$s%% a year',
 'loan_ends': 'Closes around %1$s',
 'loan_due': 'EMI due on day %1$d of every month',
 'loan_delete': 'Delete loan', 'loan_delete_q': 'Delete %1$s?',
 'intro_title': 'Kuruvi is locked in your loan cage.',
 'intro_add': 'Add my loans', 'intro_skip': 'Start without loans',
 'intro_note': 'Free. Works offline. Your money data never leaves this phone.',
 'set_language': 'LANGUAGE', 'set_reminders': 'REMINDERS',
 'set_daily': 'Daily reminder if I have not logged', 'set_emi': 'EMI-due and loan-closing alerts',
 'set_time': 'Reminder time', 'set_test': 'Send a test reminder',
 'set_sound_h': 'SOUND', 'set_sound': 'Kuruvi’s chirps and sounds',
 'set_data': 'YOUR DATA',
 'set_data_body': 'Loans and entries are stored only on this phone. Mentell has no server copy, so uninstalling the app or tapping Delete removes them.',
 'set_privacy': 'Privacy policy', 'set_wipe': 'Delete all my data',
 'set_wipe_q': 'Delete every loan and entry on this phone? This cannot be undone.',
 'set_about': 'Mentell %1$s · mentell.co.in · A tracker, not a lender. Not financial advice.',
 'ch_daily': 'Daily logging reminder', 'ch_loans': 'EMI and loan alerts',
 'notify_daily_title': 'Kuruvi is waiting',
 'notify_emi_title': '%1$s EMI is tomorrow', 'notify_emi_body': 'Keep %1$s ready in the account for %2$s.',
 'notify_close_title': '%1$s is almost done', 'notify_close_body': '%1$s closes around %2$s, %3$d days away. One lock off Kuruvi’s cage.',
 'notify_month_title': 'Your EMI-free date this month',
 'notify_month_body': 'Around %1$s. Your logged savings have brought it %2$d days closer.',
}
EN_ARR = {
 'intro_beats': ['Every day, log what you saved and what you spent. It takes one tap.',
                 'Each day logged breaks a bar of the cage. A missed day puts one back.',
                 'Every rupee you save is counted as a prepayment, so your EMI-free date flips closer.',
                 'Thirty days of logging and Kuruvi flies free.'],
 'kuruvi_tap': ['Hehe, that tickles!', 'I’m right here.', 'Cheep cheep!', 'Save something and I get out.'],
 'kuruvi_hi': ['Hi! I’m Kuruvi. Let’s get out of this together.'],
 'kuruvi_saved': ['Nice! That money is yours now.', 'Another one! The date just moved.', 'Cheep! Keep it going.'],
 'kuruvi_spent': ['Logged. Knowing is half the fight.', 'Good, nothing hidden.', 'Thanks for being honest. Cheep.'],
 'quick_names': ['Tea skip', 'Walked, no auto', 'Cooked at home'],
 'save_cats': ['Tea or coffee skipped', 'Walked, no auto', 'Cooked at home', 'No online order', 'Skipped shopping', 'Other saving'],
 'spend_cats': ['Food outside', 'Groceries', 'Travel', 'Shopping', 'Bills and recharge', 'EMI paid', 'Other spend'],
 'notify_daily': ['Nothing logged today. One tap is enough to break a bar.',
                  'Did you skip a tea or an auto today? Log it and Kuruvi gets closer to the door.',
                  'Miss today and a bar comes back at midnight. Log one thing now.'],
}
EN_PLURALS = {'days_closer': {'one': '%d day closer, from the savings you logged', 'other': '%d days closer, from the savings you logged'}}

TA = {
 'back': 'Pinnaadi', 'cancel': 'Vendaam', 'save': 'Save', 'edit': 'Maathu', 'remove': 'Neekku', 'undo': 'Thirumba',
 'today': 'Inniku', 'yesterday': 'Nethu',
 'nav_loans': 'Loans', 'nav_settings': 'Settings',
 'kuruvi_desc': 'Loan cage-la maatikitta Kuruvi. Tap pannunga.',
 'free_title': 'Kuruvi-yoda viduthalai',
 'free_none': 'Inniku innum edhuvum log pannala. Kuruvi wait pannudhu.',
 'free_half': 'Inniku paadhi bar. Innoru entry (selavu illa save) podunga, full bar aagum.',
 'free_full': 'Inniku full bar. Kuruvi romba happy.',
 'free_missed1': 'Nethu miss aachu. Kuruvi paadhi bar izhandhuchu, cage irukkiduchu.',
 'free_done': 'Kuruvi free! 30 naal mudinjudhu. Thodarndhu log pannunga.',
 'free_meta': '%1$d / 30 naal · %2$d naal log · %3$d miss',
 'free_rule': 'Oru naal-la save + selavu rendum = full bar. Onnu mattum = paadhi. Miss panna paadhi bar pochu.',
 'fix_yesterday': 'Nethu-a ippo log panni thirumba vaangunga',
 'quick_title': 'Oru tap: inniku idhai skip panninen',
 'i_saved': 'Save panninen', 'i_spent': 'Selavu panninen',
 'today_line': 'Inniku: save %1$s · selavu %2$s',
 'undo_saved': '%1$s save · %2$s', 'undo_spent': '%1$s selavu · %2$s',
 'road_title': 'Unga EMI-free date',
 'road_empty': 'Unga loans-a podunga. Kadaisi EMI endha naal mudiyum-nu Kuruvi kaattum. Ovvoru save-um adha kitta kondu varum.',
 'add_loans': 'En loans-a podu',
 'road_capped': 'Indha EMI-la loan mudiyaadhu. Loans-la EMI, interest-a check pannunga.',
 'next_loan': 'Adutha mudiyara loan: %1$s, %2$s vaakkil',
 'loan_stuck': '%1$s: EMI maasa interest-a vida kammi, adhanaala indha loan mudiyave mudiyaadhu. Lender-kitta pesunga.',
 'recent_title': 'Inniku, nethu',
 'recent_empty': 'Innum edhuvum log pannala. Mela tap pannunga.',
 'data_local': 'Unga entries indha phone-la mattum. Sign-up illa, bank access illa.',
 'entry_save_q': 'Edhai save panneenga?', 'entry_spend_q': 'Edhuku selavu panneenga?',
 'amount_label': 'Amount (₹)', 'amount_hint': 'eg. 50',
 'amount_error': 'Zero-ku mela oru amount podunga.',
 'entry_save_btn': 'Save pannu', 'entry_spend_btn': 'Selavu podu',
 'kuruvi_out': 'Inniku log pannineenga! Kadhavu thirandhuchu, naan veliya!',
 'loans_title': 'Unga loans',
 'loans_intro': 'Ovvoru loan-um Kuruvi cage-la oru poottu. Inniku innum katta vendiya balance-a podunga; eppo venaalum maathalaam.',
 'loans_privacy': 'Mentell oru tracker. Kadan kudukkaadhu. Inga irukkiradhu edhuvum unga phone-a vittu pogaadhu.',
 'loan_add': 'Loan podu', 'loan_edit': 'Loan maathu',
 'loan_name': 'Peyar', 'loan_name_hint': 'eg. Bike loan, Credit card',
 'loan_balance': 'Inniku meedhi balance (₹)', 'loan_emi': 'Maasa EMI (₹)',
 'loan_rate': 'Varusha interest (%)', 'loan_dueday': 'EMI date (maasathula endha naal, optional)',
 'loan_error': 'Peyar, balance, EMI, interest (0 to 60%) podunga.',
 'loan_line': 'Meedhi %1$s · EMI %2$s · varushathukku %3$s%%',
 'loan_ends': '%1$s vaakkil mudiyum',
 'loan_due': 'Ovvoru maasamum %1$d-aam thethi EMI',
 'loan_delete': 'Loan-a neekku', 'loan_delete_q': '%1$s-a neekkanuma?',
 'intro_title': 'Kuruvi unga loan cage-la maatikittu irukku.',
 'intro_add': 'En loans-a podu', 'intro_skip': 'Loans illaama aarambi',
 'intro_note': 'Free. Internet illaama-um velai seiyum. Unga panam data indha phone-a vittu pogaadhu.',
 'set_language': 'MOZHI', 'set_reminders': 'REMINDERS',
 'set_daily': 'Log pannalaena daily reminder', 'set_emi': 'EMI date, loan mudiyara alerts',
 'set_time': 'Reminder neram', 'set_test': 'Test reminder anuppu',
 'set_sound_h': 'SOUND', 'set_sound': 'Kuruvi-yoda chiv chiv sound',
 'set_data': 'UNGA DATA',
 'set_data_body': 'Loans, entries indha phone-la mattum irukku. Mentell server-la copy illa. App-a uninstall pannaalo Delete tap pannaalo ellaam pogum.',
 'set_privacy': 'Privacy policy', 'set_wipe': 'En data ellaam delete pannu',
 'set_wipe_q': 'Indha phone-la irukkira ella loan, entry-um delete aagum. Thirumba varaadhu. Sariya?',
 'set_about': 'Mentell %1$s · mentell.co.in · Tracker mattum, kadan kudukkaadhu. Financial advice illa.',
 'ch_daily': 'Daily log reminder', 'ch_loans': 'EMI, loan alerts',
 'notify_daily_title': 'Kuruvi wait pannudhu',
 'notify_emi_title': 'Naalaikku %1$s EMI', 'notify_emi_body': '%2$s-ku %1$s account-la ready-a vachukonga.',
 'notify_close_title': '%1$s kitta mudinjiduchu', 'notify_close_body': '%1$s %2$s vaakkil mudiyum, innum %3$d naal. Kuruvi cage-la oru poottu kuraiyum.',
 'notify_month_title': 'Indha maasam unga EMI-free date',
 'notify_month_body': '%1$s vaakkil. Neenga log panna save-aala %2$d naal kitta vandhirukku.',
}
TA_ARR = {
 'intro_beats': ['Daily save panna amount, selavu panna amount log pannunga. Oru tap podhum.',
                 'Log panna ovvoru naalum cage-la oru kambi udaiyum. Miss panna kambi thirumba varum.',
                 'Neenga save panra ovvoru rupaai-um prepayment-a kanakku aagum. Unga EMI-free date kitta flip aagum.',
                 '30 naal log pannunga, Kuruvi parandhu pogum.'],
 'kuruvi_tap': ['Hehe, kooch-am!', 'Naan inga dhaan irukken.', 'Chiv chiv!', 'Save pannunga, naan veliya varen.'],
 'kuruvi_hi': ['Vanakkam! Naan Kuruvi. Vaanga, sendhu veliya varalaam.'],
 'kuruvi_saved': ['Semma! Andha panam ippo unga pocket-la.', 'Innoru save! Date nagarndhuchu.', 'Chiv! Idhe maadhiri thodarunga.'],
 'kuruvi_spent': ['Log aachu. Therinjaale paadhi jeyichaachu.', 'Nalladhu, edhuvum maraikkala.', 'Unmaiya sonnadhukku nandri. Chiv.'],
 'quick_names': ['Tea skip', 'Nadandhen, auto illa', 'Veetla samaichen'],
 'save_cats': ['Tea/coffee skip', 'Nadandhen, auto illa', 'Veetla samaichen', 'Online order illa', 'Shopping skip', 'Vera save'],
 'spend_cats': ['Veliya saapadu', 'Maligai', 'Travel', 'Shopping', 'Bill, recharge', 'EMI kattinen', 'Vera selavu'],
 'notify_daily': ['Inniku innum log pannala. Oru tap podhum, oru kambi udaiyum.',
                  'Inniku oru tea, oru auto skip panneengala? Log pannunga, Kuruvi kadhavu kitta varum.',
                  'Inniku miss aanaa nadu raathiri oru kambi thirumba varum. Ippo onnu log pannunga.'],
}
TA_PLURALS = {'days_closer': {'one': '%d naal kitta, neenga log panna save-aala', 'other': '%d naal kitta, neenga log panna save-aala'}}

HI = {
 'back': 'वापस', 'cancel': 'रद्द करें', 'save': 'सेव करें', 'edit': 'बदलें', 'remove': 'हटाएँ', 'undo': 'वापस लें',
 'today': 'आज', 'yesterday': 'कल',
 'nav_loans': 'लोन', 'nav_settings': 'सेटिंग्स',
 'kuruvi_desc': 'लोन के पिंजरे में बंद कुरुवी। उसे टैप करें।',
 'free_title': 'कुरुवी की आज़ादी',
 'free_none': 'आज अभी तक कुछ नहीं लिखा। कुरुवी इंतज़ार कर रही है।',
 'free_half': 'आज आधी पट्टी। एक और एंट्री (खर्च या बचत) लिखें, पूरी पट्टी होगी।',
 'free_full': 'आज पूरी पट्टी। कुरुवी बहुत खुश है।',
 'free_missed1': 'कल छूट गया। कुरुवी ने आधी पट्टी खोई, पिंजरा कस गया।',
 'free_done': 'कुरुवी आज़ाद! 30 दिन पूरे। लिखते रहिए।',
 'free_meta': 'दिन %1$d / 30 · %2$d दिन लिखा · %3$d छूटे',
 'free_rule': 'एक दिन में बचत + खर्च = पूरी पट्टी। एक = आधी। छूटा दिन = आधी पट्टी कम।',
 'fix_yesterday': 'कल का अभी लिखें और वापस पाएँ',
 'quick_title': 'एक टैप: आज यह छोड़ा',
 'i_saved': 'मैंने बचाया', 'i_spent': 'मैंने खर्च किया',
 'today_line': 'आज: बचत %1$s · खर्च %2$s',
 'undo_saved': '%1$s बचाया · %2$s', 'undo_spent': '%1$s खर्च · %2$s',
 'road_title': 'आपकी EMI-मुक्त तारीख',
 'road_empty': 'अपने लोन जोड़ें, कुरुवी बताएगी कि आपकी आखिरी EMI कब खत्म होगी। हर बचत उसे पास लाती है।',
 'add_loans': 'मेरे लोन जोड़ें',
 'road_capped': 'इन EMI पर लोन खत्म नहीं होंगे। लोन में EMI और ब्याज जाँचें।',
 'next_loan': 'अगला खत्म होने वाला: %1$s, लगभग %2$s',
 'loan_stuck': '%1$s: EMI महीने के ब्याज से कम है, इसलिए यह लोन कभी खत्म नहीं होगा। अपने लेंडर से बात करें।',
 'recent_title': 'आज और कल',
 'recent_empty': 'अभी कुछ नहीं लिखा। ऊपर टैप करें।',
 'data_local': 'आपकी एंट्री सिर्फ़ इसी फ़ोन पर रहती हैं। न साइन-अप, न बैंक एक्सेस।',
 'entry_save_q': 'किस पर बचाया?', 'entry_spend_q': 'किस पर खर्च किया?',
 'amount_label': 'रकम (₹)', 'amount_hint': 'जैसे 50',
 'amount_error': 'शून्य से ज़्यादा रकम लिखें।',
 'entry_save_btn': 'सेव करें', 'entry_spend_btn': 'खर्च जोड़ें',
 'kuruvi_out': 'आज आपने लिखा! दरवाज़ा खुला, मैं बाहर!',
 'loans_title': 'आपके लोन',
 'loans_intro': 'हर लोन कुरुवी के पिंजरे पर एक ताला है। आज जितना चुकाना बाकी है वो लिखें; कभी भी बदल सकते हैं।',
 'loans_privacy': 'Mentell एक ट्रैकर है। यह कर्ज़ नहीं देता, और यहाँ का कुछ भी आपके फ़ोन से बाहर नहीं जाता।',
 'loan_add': 'लोन जोड़ें', 'loan_edit': 'लोन बदलें',
 'loan_name': 'नाम', 'loan_name_hint': 'जैसे बाइक लोन, क्रेडिट कार्ड',
 'loan_balance': 'आज बाकी रकम (₹)', 'loan_emi': 'महीने की EMI (₹)',
 'loan_rate': 'सालाना ब्याज (%)', 'loan_dueday': 'EMI तारीख (महीने का दिन, वैकल्पिक)',
 'loan_error': 'नाम, बाकी रकम, EMI और ब्याज (0 से 60%) भरें।',
 'loan_line': 'बाकी %1$s · EMI %2$s · %3$s%% सालाना',
 'loan_ends': 'लगभग %1$s को खत्म',
 'loan_due': 'हर महीने %1$d तारीख को EMI',
 'loan_delete': 'लोन हटाएँ', 'loan_delete_q': '%1$s हटाएँ?',
 'intro_title': 'कुरुवी आपके लोन के पिंजरे में बंद है।',
 'intro_add': 'मेरे लोन जोड़ें', 'intro_skip': 'बिना लोन शुरू करें',
 'intro_note': 'मुफ़्त। बिना इंटरनेट चलता है। आपका पैसों का डेटा इस फ़ोन से बाहर नहीं जाता।',
 'set_language': 'भाषा', 'set_reminders': 'रिमाइंडर',
 'set_daily': 'न लिखा हो तो रोज़ का रिमाइंडर', 'set_emi': 'EMI तारीख और लोन खत्म होने के अलर्ट',
 'set_time': 'रिमाइंडर का समय', 'set_test': 'टेस्ट रिमाइंडर भेजें',
 'set_sound_h': 'आवाज़', 'set_sound': 'कुरुवी की चहचहाहट और आवाज़ें',
 'set_data': 'आपका डेटा',
 'set_data_body': 'लोन और एंट्री सिर्फ़ इसी फ़ोन पर हैं। Mentell के सर्वर पर कोई कॉपी नहीं, इसलिए ऐप हटाने या Delete दबाने से सब मिट जाता है।',
 'set_privacy': 'प्राइवेसी पॉलिसी', 'set_wipe': 'मेरा सारा डेटा मिटाएँ',
 'set_wipe_q': 'इस फ़ोन से हर लोन और एंट्री मिटाएँ? यह वापस नहीं होगा।',
 'set_about': 'Mentell %1$s · mentell.co.in · ट्रैकर है, कर्ज़ देने वाला नहीं। वित्तीय सलाह नहीं।',
 'ch_daily': 'रोज़ लिखने का रिमाइंडर', 'ch_loans': 'EMI और लोन अलर्ट',
 'notify_daily_title': 'कुरुवी इंतज़ार कर रही है',
 'notify_emi_title': 'कल %1$s की EMI है', 'notify_emi_body': '%2$s के लिए खाते में %1$s तैयार रखें।',
 'notify_close_title': '%1$s लगभग खत्म', 'notify_close_body': '%1$s लगभग %2$s को खत्म, %3$d दिन बाकी। कुरुवी के पिंजरे से एक ताला कम।',
 'notify_month_title': 'इस महीने आपकी EMI-मुक्त तारीख',
 'notify_month_body': 'लगभग %1$s। आपकी लिखी बचत ने इसे %2$d दिन पास लाया है।',
}
HI_ARR = {
 'intro_beats': ['रोज़ लिखें क्या बचाया और क्या खर्च किया। एक टैप काफ़ी है।',
                 'हर लिखा दिन पिंजरे की एक सलाख तोड़ता है। छूटा दिन एक वापस लाता है।',
                 'आपकी हर बचत को प्रीपेमेंट माना जाता है, इसलिए आपकी EMI-मुक्त तारीख पास पलटती है।',
                 '30 दिन लिखिए और कुरुवी उड़ जाएगी।'],
 'kuruvi_tap': ['हीही, गुदगुदी!', 'मैं यहीं हूँ।', 'चीं चीं!', 'कुछ बचाइए, मैं बाहर आऊँगी।'],
 'kuruvi_hi': ['नमस्ते! मैं कुरुवी हूँ। चलो साथ में बाहर निकलें।'],
 'kuruvi_saved': ['बढ़िया! वो पैसा अब आपका है।', 'एक और! तारीख खिसक गई।', 'चीं! ऐसे ही चलते रहिए।'],
 'kuruvi_spent': ['लिख लिया। जानना आधी जीत है।', 'अच्छा, कुछ छिपा नहीं।', 'सच बताने का शुक्रिया। चीं।'],
 'quick_names': ['चाय छोड़ी', 'पैदल गए, ऑटो नहीं', 'घर पर खाना बनाया'],
 'save_cats': ['चाय/कॉफ़ी छोड़ी', 'पैदल गए, ऑटो नहीं', 'घर पर खाना बनाया', 'ऑनलाइन ऑर्डर नहीं', 'शॉपिंग छोड़ी', 'दूसरी बचत'],
 'spend_cats': ['बाहर खाना', 'किराना', 'सफ़र', 'शॉपिंग', 'बिल और रिचार्ज', 'EMI भरी', 'दूसरा खर्च'],
 'notify_daily': ['आज अभी कुछ नहीं लिखा। एक टैप से एक सलाख टूटेगी।',
                  'आज चाय या ऑटो छोड़ा? लिखिए, कुरुवी दरवाज़े के पास आएगी।',
                  'आज छूटा तो आधी रात को एक सलाख वापस आएगी। अभी एक चीज़ लिखें।'],
}
HI_PLURALS = {'days_closer': {'one': '%d दिन पास, आपकी लिखी बचत से', 'other': '%d दिन पास, आपकी लिखी बचत से'}}

FIXED_ARR = {  # not translated
 'lang_names': ['Tamil', 'English', 'हिन्दी'],
}
INT_ARR = {'quick_amounts': [20, 50, 200], 'save_amounts': [20, 50, 200, 150, 300, 100]}

def esc(s):
    s = html.escape(s, quote=False)
    s = s.replace('\\', '\\\\').replace("'", "\\'").replace('"', '\\"').replace('@', '\\@').replace('?', '\\?') if False else s
    s = s.replace("'", "\\'").replace('"', '\\"')
    if s.startswith('@') or s.startswith('?'): s = '\\' + s
    return s

def write(folder, strings, arrays, plurals, extra=True):
    os.makedirs(os.path.join(RES, folder), exist_ok=True)
    out = ['<?xml version="1.0" encoding="utf-8"?>', '<!-- Generated by android/tools/strings.py. Edit that file, not this one. -->', '<resources>']
    for k, v in strings.items():
        fmt = '' if ('%1$' in v or '%d' in v) else (' formatted="false"' if '%' in v else '')
        out.append('    <string name="%s"%s>%s</string>' % (k, fmt, esc(v)))
    for k, items in arrays.items():
        out.append('    <string-array name="%s">' % k)
        out += ['        <item>%s</item>' % esc(i) for i in items]
        out.append('    </string-array>')
    for k, q in plurals.items():
        out.append('    <plurals name="%s">' % k)
        out += ['        <item quantity="%s">%s</item>' % (qq, esc(v)) for qq, v in q.items()]
        out.append('    </plurals>')
    if extra:
        for k, items in FIXED_ARR.items():
            out.append('    <string-array name="%s" translatable="false">' % k)
            out += ['        <item>%s</item>' % esc(i) for i in items]
            out.append('    </string-array>')
        for k, items in INT_ARR.items():
            out.append('    <integer-array name="%s">' % k)
            out += ['        <item>%d</item>' % i for i in items]
            out.append('    </integer-array>')
    out.append('</resources>')
    open(os.path.join(RES, folder, 'strings.xml'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')

for name, d in (('ta', TA), ('hi', HI)):
    missing = set(EN) - set(d) - {'app_name'}
    assert not missing, (name, missing)
write('values', EN, EN_ARR, EN_PLURALS)
write('values-ta', TA, TA_ARR, TA_PLURALS, extra=False)
write('values-hi', HI, HI_ARR, HI_PLURALS, extra=False)
print('ok')
