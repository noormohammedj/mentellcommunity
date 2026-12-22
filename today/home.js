/* =====================================================================
   Mentell simple home (v1, 22 Dec 2026), on all nine money pages. Drawn by /today/today.js in its "today" pane.
   Why: people paid, landed on a screen with no way to log above the fold, a "0% freedom" that was about
   logging days (not loans), two menus with eight places and four kinds of points. 43 of 248 buyers ever logged.
     1. Where am I going   the loan-free date and the flight path: one lock per loan, Kuruvi where you are now,
                           home at the end, and which loan closes next. Same maths as the Loans tab (roadState).
     2. What do I do       two big buttons, I saved (green) / I spent (red), like a Khatabook page.
     3. What did I do      this month's two totals and the last entries.
     4. One next step      the monthly gap if there is one, else the loan to attack first.
   Everything older still exists: the Money Audit, night check-in, badges and languages are under Me; the 30-day
   cage, reminder, 14 days, worry score and Jodi are under History.
   Switch off: simpleHome:false in MENTELL_CONFIG brings the 6 Dec screen back.
   Use: <script src="/today/home.js?v=1" data-lang="xx" defer></script> after skip-words.js, before skip.js and today.js
   ===================================================================== */
(function () {
  'use strict';
  if (window.MentellHome) return;
  var me = document.currentScript;
  var LANG = (me && me.getAttribute('data-lang')) || 'ta';
  var reduced = false; try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  var W = {
    ta: {
      nav: ['Home', 'En loans', 'History', 'Me'],
      dateL: 'Loan mudiyura date', here: 'Neenga inga', left1: '1 loan baaki', left: '{n} loan baaki', done: 'Ella loan-um mudinjadhu',
      next: 'Adhuthu mudiyuradhu: {l}, {d}', gained: 'Unga savings-aala {n} munnadiye', est: 'Estimate: neenga save panra panam loan-ku pona.',
      stuck: 'Ippo kattura EMI-la indha loan-ku mudiyura date illa. Noor-kitta pesunga.', out: '{l} indha date-la serala: andha EMI vatti-ku mattum dhaan pogudhu.',
      noLoan: 'Loan illa', noLoanP: 'Save pannunga, pudhu loan vaangaadha maari paathukonga.', noPlan: 'Unga loan-a add pannunga, eppo mudiyum nu kaattrom.', add: 'En loans add pannunga',
      ask: 'Inniku panam enna aachu?', saved: 'Save panninen', spent: 'Selavu panninen', nothing: 'Inniku edhuvum illa', noted: 'Sari, note panniyaachu. Naalaiku paakalaam.',
      month: 'Indha maasam', mSaved: 'Save', mSpent: 'Selavu', recent: 'Kadaisi entries', none: 'Innum edhuvum illa. Mela oru button tap pannunga, 5 second podhum.', all: 'Ellam paarunga', today: 'Inniku', yest: 'Nethu',
      stepL: 'Adutha step', gap: 'Maasam {a} kuraiyudhu. Edhai cut pannalaam nu paarunga', put: 'Indha maasa savings-a {l}-ku kattunga',
      qSave: 'Evlo save panneenga?', qSpend: 'Evlo selavu panneenga?', whatSave: 'Eppadi? (optional)', whatSpend: 'Edhuku? (optional)', skipped: '{n} skip', count: 'Niraya skip panneengala? Count pannunga',
      tSaved: '{a} save aachu', tSpent: '{a} selavu note aachu', del: 'Remove', none0: 'Innum edhuvum log pannala.', undo: 'Undo'
    },
    en: {
      nav: ['Home', 'My loans', 'History', 'Me'],
      dateL: 'Your loan-free date', here: 'You are here', left1: '1 loan left', left: '{n} loans left', done: 'All loans closed',
      next: 'Closes next: {l}, {d}', gained: '{n} earlier, thanks to your savings', est: 'Estimate, if the money you save goes to your loans.',
      stuck: 'At today’s EMI there is no closing date for this loan yet. Talk to Noor.', out: '{l} is not in this date: its EMI only covers the interest.',
      noLoan: 'No loans', noLoanP: 'Keep saving, so you never need a new one.', noPlan: 'Add your loans and we will show when they end.', add: 'Add my loans',
      ask: 'What happened with money today?', saved: 'I saved', spent: 'I spent', nothing: 'Nothing today', noted: 'Noted. See you tomorrow.',
      month: 'This month', mSaved: 'Saved', mSpent: 'Spent', recent: 'Last entries', none: 'Nothing here yet. Tap a button above, it takes 5 seconds.', all: 'See all', today: 'Today', yest: 'Yesterday',
      stepL: 'Next step', gap: 'You are {a} short every month. See what to cut', put: 'Pay this month’s savings into: {l}',
      qSave: 'How much did you save?', qSpend: 'How much did you spend?', whatSave: 'How? (optional)', whatSpend: 'On what? (optional)', skipped: 'Skipped: {n}', count: 'Skipped several things? Count them',
      tSaved: '{a} saved', tSpent: '{a} spend noted', del: 'Remove', none0: 'Nothing logged yet.', undo: 'Undo'
    },
    hi: {
      nav: ['होम', 'मेरे लोन', 'हिसाब', 'मैं'],
      dateL: 'आपके लोन खत्म होने की तारीख', here: 'आप यहाँ हैं', left1: '1 लोन बाकी', left: '{n} लोन बाकी', done: 'सारे लोन खत्म',
      next: 'अगला खत्म होगा: {l}, {d}', gained: 'आपकी बचत से {n} पहले', est: 'अनुमान: अगर आपकी बचत लोन में जाए।',
      stuck: 'आज की EMI पर इस लोन की कोई आखिरी तारीख नहीं बनती। Noor से बात करें।', out: '{l} इस तारीख में शामिल नहीं: उसकी EMI सिर्फ़ ब्याज भरती है।',
      noLoan: 'कोई लोन नहीं', noLoanP: 'बचत करते रहें, ताकि नया लोन न लेना पड़े।', noPlan: 'अपने लोन जोड़ें, हम दिखाएंगे कब खत्म होंगे।', add: 'मेरे लोन जोड़ें',
      ask: 'आज पैसों का क्या हुआ?', saved: 'मैंने बचाया', spent: 'मैंने खर्च किया', nothing: 'आज कुछ नहीं', noted: 'लिख लिया। कल मिलते हैं।',
      month: 'इस महीने', mSaved: 'बचत', mSpent: 'खर्च', recent: 'पिछली एंट्री', none: 'अभी कुछ नहीं। ऊपर एक बटन दबाएं, बस 5 सेकंड।', all: 'सब देखें', today: 'आज', yest: 'कल',
      stepL: 'अगला कदम', gap: 'हर महीने {a} कम पड़ते हैं। देखें क्या घटाना है', put: 'इस महीने की बचत यहाँ भरें: {l}',
      qSave: 'कितना बचाया?', qSpend: 'कितना खर्च किया?', whatSave: 'कैसे? (ज़रूरी नहीं)', whatSpend: 'किस पर? (ज़रूरी नहीं)', skipped: '{n} छोड़ा', count: 'कई चीज़ें छोड़ीं? गिनें',
      tSaved: '{a} की बचत', tSpent: '{a} खर्च लिखा', del: 'हटाएं', none0: 'अभी कुछ नहीं लिखा।', undo: 'वापस लें'
    },
    es: {
      nav: ['Inicio', 'Préstamos', 'Historial', 'Yo'],
      dateL: 'Tu fecha sin deudas', here: 'Estás aquí', left1: 'Queda 1 préstamo', left: 'Quedan {n} préstamos', done: 'Todo pagado',
      next: 'El próximo en cerrar: {l}, {d}', gained: '{n} antes, gracias a tu ahorro', est: 'Estimación, si lo que ahorras va a tus préstamos.',
      stuck: 'Con la cuota de hoy, este préstamo aún no tiene fecha final. Habla con Noor.', out: '{l} no está en esta fecha: su cuota solo cubre los intereses.',
      noLoan: 'Sin préstamos', noLoanP: 'Sigue ahorrando para no necesitar uno nuevo.', noPlan: 'Añade tus préstamos y verás cuándo terminan.', add: 'Añadir mis préstamos',
      ask: '¿Qué pasó hoy con tu dinero?', saved: 'Ahorré', spent: 'Gasté', nothing: 'Hoy nada', noted: 'Anotado. Hasta mañana.',
      month: 'Este mes', mSaved: 'Ahorrado', mSpent: 'Gastado', recent: 'Últimas anotaciones', none: 'Aún no hay nada. Toca un botón de arriba, son 5 segundos.', all: 'Ver todo', today: 'Hoy', yest: 'Ayer',
      stepL: 'Siguiente paso', gap: 'Te faltan {a} cada mes. Mira qué recortar', put: 'Paga con el ahorro de este mes: {l}',
      qSave: '¿Cuánto ahorraste?', qSpend: '¿Cuánto gastaste?', whatSave: '¿Cómo? (opcional)', whatSpend: '¿En qué? (opcional)', skipped: 'Evité: {n}', count: '¿Evitaste varias cosas? Cuéntalas',
      tSaved: '{a} ahorrados', tSpent: 'Gasto de {a} anotado', del: 'Quitar', none0: 'Aún no has anotado nada.', undo: 'Deshacer'
    },
    fr: {
      nav: ['Accueil', 'Mes prêts', 'Historique', 'Moi'],
      dateL: 'Votre date sans dettes', here: 'Vous êtes ici', left1: '1 prêt restant', left: '{n} prêts restants', done: 'Tout est remboursé',
      next: 'Prochain prêt terminé : {l}, {d}', gained: '{n} plus tôt, grâce à vos économies', est: 'Estimation, si vos économies vont à vos prêts.',
      stuck: 'Avec la mensualité actuelle, ce prêt n’a pas encore de date de fin. Parlez-en à Noor.', out: '{l} n’est pas compris dans cette date : sa mensualité ne couvre que les intérêts.',
      noLoan: 'Aucun prêt', noLoanP: 'Continuez d’épargner pour ne plus en avoir besoin.', noPlan: 'Ajoutez vos prêts pour voir quand ils se terminent.', add: 'Ajouter mes prêts',
      ask: 'Que s’est-il passé avec votre argent aujourd’hui ?', saved: 'J’ai économisé', spent: 'J’ai dépensé', nothing: 'Rien aujourd’hui', noted: 'C’est noté. À demain.',
      month: 'Ce mois-ci', mSaved: 'Économisé', mSpent: 'Dépensé', recent: 'Dernières entrées', none: 'Rien pour l’instant. Touchez un bouton ci-dessus, 5 secondes suffisent.', all: 'Tout voir', today: 'Aujourd’hui', yest: 'Hier',
      stepL: 'Prochaine étape', gap: 'Il vous manque {a} chaque mois. Voir quoi réduire', put: 'Versez les économies du mois sur : {l}',
      qSave: 'Combien avez-vous économisé ?', qSpend: 'Combien avez-vous dépensé ?', whatSave: 'Comment ? (facultatif)', whatSpend: 'Pour quoi ? (facultatif)', skipped: 'Évité : {n}', count: 'Plusieurs choses évitées ? Comptez-les',
      tSaved: '{a} économisés', tSpent: 'Dépense de {a} notée', del: 'Supprimer', none0: 'Rien de noté pour l’instant.', undo: 'Annuler'
    },
    de: {
      nav: ['Start', 'Kredite', 'Verlauf', 'Ich'],
      dateL: 'Dein schuldenfreies Datum', here: 'Du bist hier', left1: 'Noch 1 Kredit', left: 'Noch {n} Kredite', done: 'Alles abbezahlt',
      next: 'Als Nächstes fertig: {l}, {d}', gained: '{n} früher dank deiner Ersparnisse', est: 'Schätzung, wenn dein Erspartes in die Kredite geht.',
      stuck: 'Mit der heutigen Rate hat dieser Kredit noch kein Enddatum. Sprich mit Noor.', out: '{l} ist in diesem Datum nicht enthalten: Die Rate deckt nur die Zinsen.',
      noLoan: 'Keine Kredite', noLoanP: 'Spar weiter, damit du keinen neuen brauchst.', noPlan: 'Trag deine Kredite ein, dann siehst du, wann sie enden.', add: 'Kredite eintragen',
      ask: 'Was war heute mit deinem Geld?', saved: 'Gespart', spent: 'Ausgegeben', nothing: 'Heute nichts', noted: 'Notiert. Bis morgen.',
      month: 'Dieser Monat', mSaved: 'Gespart', mSpent: 'Ausgegeben', recent: 'Letzte Einträge', none: 'Noch nichts da. Tippe oben auf einen Knopf, es dauert 5 Sekunden.', all: 'Alle ansehen', today: 'Heute', yest: 'Gestern',
      stepL: 'Nächster Schritt', gap: 'Dir fehlen jeden Monat {a}. Sieh, was du streichen kannst', put: 'Zahl das Ersparte dieses Monats ein: {l}',
      qSave: 'Wie viel hast du gespart?', qSpend: 'Wie viel hast du ausgegeben?', whatSave: 'Wie? (optional)', whatSpend: 'Wofür? (optional)', skipped: 'Verzichtet: {n}', count: 'Auf mehreres verzichtet? Zähl es',
      tSaved: '{a} gespart', tSpent: 'Ausgabe von {a} notiert', del: 'Löschen', none0: 'Noch nichts eingetragen.', undo: 'Rückgängig'
    },
    ar: {
      nav: ['الرئيسية', 'قروضي', 'السجل', 'حسابي'],
      dateL: 'تاريخ تحررك من الديون', here: 'أنت هنا', left1: 'بقي قرض واحد', left: 'القروض المتبقية: {n}', done: 'سُددت كل القروض',
      next: 'القرض التالي في الانتهاء: {l}، {d}', gained: 'أقرب بـ {n} بفضل ادخارك', est: 'تقدير، إذا ذهب ما تدخره إلى قروضك.',
      stuck: 'بالقسط الحالي لا يوجد تاريخ انتهاء لهذا القرض بعد. تحدث مع Noor.', out: '{l} غير محسوب في هذا التاريخ: قسطه يغطي الفائدة فقط.',
      noLoan: 'لا قروض', noLoanP: 'واصل الادخار حتى لا تحتاج إلى قرض جديد.', noPlan: 'أضف قروضك لنريك متى تنتهي.', add: 'أضف قروضي',
      ask: 'ماذا حدث لمالك اليوم؟', saved: 'ادخرت', spent: 'أنفقت', nothing: 'لا شيء اليوم', noted: 'تم التسجيل. نراك غدًا.',
      month: 'هذا الشهر', mSaved: 'ادخار', mSpent: 'إنفاق', recent: 'آخر ما سجلته', none: 'لا شيء بعد. اضغط زرًا في الأعلى، 5 ثوانٍ تكفي.', all: 'عرض الكل', today: 'اليوم', yest: 'أمس',
      stepL: 'الخطوة التالية', gap: 'ينقصك {a} كل شهر. انظر ما يمكن تقليله', put: 'ادفع ادخار هذا الشهر في: {l}',
      qSave: 'كم ادخرت؟', qSpend: 'كم أنفقت؟', whatSave: 'كيف؟ (اختياري)', whatSpend: 'على ماذا؟ (اختياري)', skipped: 'تجنبت: {n}', count: 'تجنبت عدة أشياء؟ احسبها',
      tSaved: 'تم ادخار {a}', tSpent: 'سُجل إنفاق {a}', del: 'حذف', none0: 'لم تسجل شيئًا بعد.', undo: 'تراجع'
    },
    zh: {
      nav: ['首页', '我的贷款', '记录', '我的'],
      dateL: '你的还清日期', here: '你在这里', left1: '还剩 1 笔贷款', left: '还剩 {n} 笔贷款', done: '贷款全部还清',
      next: '下一笔还清：{l}，{d}', gained: '因为你的储蓄，提前了 {n}', est: '估算：前提是省下的钱用来还贷。',
      stuck: '按现在的月供，这笔贷款还没有还清日期。请联系 Noor。', out: '此日期不含{l}：它的月供只够付利息。',
      noLoan: '没有贷款', noLoanP: '继续储蓄，就不需要新的贷款。', noPlan: '添加你的贷款，看看什么时候能还清。', add: '添加我的贷款',
      ask: '今天的钱怎么样？', saved: '我省了钱', spent: '我花了钱', nothing: '今天没有', noted: '已记下，明天见。',
      month: '本月', mSaved: '已省', mSpent: '已花', recent: '最近记录', none: '还没有记录。点上面的按钮，5 秒就好。', all: '查看全部', today: '今天', yest: '昨天',
      stepL: '下一步', gap: '你每月还差 {a}。看看可以减少什么', put: '把本月省下的钱还到：{l}',
      qSave: '省了多少？', qSpend: '花了多少？', whatSave: '怎么省的？（可不填）', whatSpend: '花在哪里？（可不填）', skipped: '没花：{n}', count: '省了好几样？数一数',
      tSaved: '已省 {a}', tSpent: '已记支出 {a}', del: '删除', none0: '还没有记录。', undo: '撤销'
    },
    ja: {
      nav: ['ホーム', 'ローン', '記録', 'マイページ'],
      dateL: 'あなたの完済予定日', here: '今ここ', left1: '残り 1 件のローン', left: '残り {n} 件のローン', done: 'すべて完済',
      next: '次に終わるローン：{l}、{d}', gained: '貯金のおかげで {n} 早まりました', est: '貯めたお金を返済に回した場合の目安です。',
      stuck: '今の返済額では、このローンの完済日がまだ出ません。Noor に相談してください。', out: '{l}はこの日付に含まれません。返済額が利息分しかないためです。',
      noLoan: 'ローンなし', noLoanP: '新しい借入れがいらないように、貯金を続けましょう。', noPlan: 'ローンを追加すると、いつ終わるかわかります。', add: 'ローンを追加',
      ask: '今日のお金はどうでしたか？', saved: '貯めた', spent: '使った', nothing: '今日はなし', noted: '記録しました。また明日。',
      month: '今月', mSaved: '貯めた', mSpent: '使った', recent: '最近の記録', none: 'まだ記録がありません。上のボタンから 5 秒でできます。', all: 'すべて見る', today: '今日', yest: '昨日',
      stepL: '次の一歩', gap: '毎月 {a} 足りません。減らせるものを見る', put: '今月の貯金を返済へ：{l}',
      qSave: 'いくら貯めましたか？', qSpend: 'いくら使いましたか？', whatSave: 'どうやって？（任意）', whatSpend: '何に？（任意）', skipped: 'がまん：{n}', count: 'いくつもがまんした？数える',
      tSaved: '{a} 貯めました', tSpent: '{a} の支出を記録', del: '削除', none0: 'まだ記録がありません。', undo: '元に戻す'
    }
  };
  var T = Object.assign({}, W.en, W[LANG] || {});
  var SW = window.MENTELL_SKIP_WORDS || {}, S = Object.assign({}, SW.en || {}, SW[LANG] || {});

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function f(s, o) { return String(s == null ? '' : s).replace(/\{(\w+)\}/g, function (m, k) { return o && o[k] != null ? o[k] : m; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function A() { return window.MENTELL_API || {}; }
  function call(fn) { var a = A(), args = [].slice.call(arguments, 1); try { return typeof a[fn] === 'function' ? a[fn].apply(null, args) : undefined; } catch (e) { return undefined; } }
  function inr(n) { var v = call('inr', Math.round(n || 0)); return v != null ? v : String(Math.round(n || 0)); }
  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, Object.assign({ page: 'financial', lang: LANG }, p || {})); } catch (e) {} }
  function on() { return (window.MENTELL_CONFIG || {}).simpleHome !== false && !!window.MENTELL_API; }
  function span(days) {   // "12 days", "1 day", "5 hours"
    if (days < 1) return f(S.hours, { n: Math.max(1, Math.round(days * 24)) });
    var n = Math.round(days); return n === 1 ? S.days1 : f(S.days, { n: n });
  }
  function noDay(d) { return String(d || '').replace(/^\d{1,2}\.?\s+/, '').replace(/\s*\d{1,2}日$/, ''); }   // "28 May 2028" -> "May 2028"

  /* ---------- the journey, from the page's own road maths ---------- */
  function journey(loanName) {
    var R = call('roadState'), all = call('validEmis') || [];
    var left = all.filter(function (l) { return +l.emi <= +l.balance * +l.rate / 1200; });   // the EMI does not cover the interest: the date leaves these out
    if (!R) return { none: !all.length, stuck: all.length > 0 };
    var stops = R.emis.map(function (l, i) { return { name: loanName(l), end: R.now.ends[i] }; }).filter(function (s) { return s.end != null; })
      .sort(function (a, b) { return a.end - b.end; });
    var closed = stops.filter(function (s) { return s.end <= R.elapsed; }).length, nx = stops[closed];
    var prev = closed ? stops[closed - 1].end : 0;
    var part = nx ? Math.max(0, Math.min(1, (R.elapsed - prev) / Math.max(.01, nx.end - prev))) : 0;
    return {
      date: call('roadDate', R.start, R.now.months) || '', gain: R.gain || 0, stops: stops, closed: closed,
      at: stops.length ? Math.min(1, (closed + part) / stops.length) : 1,
      next: nx ? { name: nx.name, d: noDay(call('roadDate', R.start, nx.end)) } : null,
      out: left.map(loanName)
    };
  }
  /* the path climbs from the bottom start corner to the house. x and y in % of the picture */
  function px(t) { return 9 + t * 78; }
  function py(t) { return 80 - t * 42 + Math.sin(t * Math.PI * 2) * 5; }
  var LOCK = '<svg viewBox="0 0 20 22" aria-hidden="true"><path class="sh-bow" d="M5.5 10V6.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="2.5" y="9.5" width="15" height="11" rx="3" fill="var(--m-sun)" stroke="currentColor" stroke-width="1.8"/></svg>';
  var TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="var(--m-paddy)"/><path d="M6 10.4l2.8 2.8L14 7.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var HOUSE = '<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M8 20v21h32V20" fill="#fff" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M3 22L24 4l21 18" fill="var(--m-brick)" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 41V29h8v12" fill="var(--m-sun)" stroke="currentColor" stroke-width="2.2"/></svg>';
  var CHEV = '<svg class="sh-chev" viewBox="0 0 12 20" aria-hidden="true"><path d="M2 2l8 8-8 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function pathHTML(J) {
    var d = '', dd = '', i, N = 40;
    for (i = 0; i <= N; i++) { var t = i / N; d += (i ? 'L' : 'M') + px(t).toFixed(1) + ' ' + py(t).toFixed(1); if (t <= J.at + .001) dd += (i ? 'L' : 'M') + px(t).toFixed(1) + ' ' + py(t).toFixed(1); }
    var n = J.stops.length, h = '<svg class="sh-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="all" d="' + d + '"/><path class="past" d="' + dd + '"/></svg>';
    for (i = 0; i < n; i++) {
      var s = (i + 1) / n, last = i === n - 1;
      if (last) break;   // the last loan is the house itself
      h += '<span class="sh-stop' + (i < J.closed ? ' open' : '') + '" style="--x:' + px(s).toFixed(1) + '%;--y:' + py(s).toFixed(1) + '%">' + (i < J.closed ? TICK : LOCK) + '</span>';
    }
    return h + '<span class="sh-house" style="--x:' + px(1).toFixed(1) + '%;--y:' + py(1).toFixed(1) + '%">' + HOUSE + '</span>' +
      '<span class="sh-me" style="--x:' + px(J.at).toFixed(1) + '%;--y:' + py(J.at).toFixed(1) + '%"><em>' + esc(T.here) + '</em><i aria-hidden="true"></i></span>';
  }

  /* ---------- names of what was logged ---------- */
  function catName(cat, chipName) {
    var m = /^Skipped (.+?)(?: ×(\d+))?$/.exec(String(cat || ''));
    if (!m) return chipName(cat || '');
    var a = call('audit'), h = a && a.habits.filter(function (x) { return x.n === m[1]; })[0];
    return f(T.skipped, { n: h && !h.other ? (S.hn || {})[h.id] || h.n : m[1] }) + (m[2] ? ' ×' + m[2] : '');
  }

  /* ---------- the screen ---------- */
  function html(G, o) {
    var J = journey(o.loanName), logs = call('myLogs') || [], today = G.today, mon = today.slice(0, 7), a = call('audit');
    var spent = 0; logs.forEach(function (l) { if (l && l.kind === 'spend' && String(l.date).slice(0, 7) === mon) spent += +l.amount || 0; });
    var saved = call('monthSaved') || 0, rested = (G.week[6] || {}).s === 'rest', h = '';

    h += '<section class="sh-trip sky-' + o.sky + '">';
    if (J.date) {
      var left = J.stops.length - J.closed + J.out.length;   // a loan with no closing date is still a loan
      h += '<div class="sh-top"><small>' + esc(T.dateL) + '</small><b>' + esc(left ? J.date : T.done) + '</b>' + (J.gain >= .04 && left ? '<em>' + esc(f(T.gained, { n: span(J.gain) })) + '</em>' : '') + '</div>' +
        '<div class="sh-map' + (J.stops.length > 4 ? ' many' : '') + '">' + pathHTML(J) + '</div>' +
        '<button type="button" class="sh-next" data-sh="loans"><span><b>' + esc(left === 1 ? T.left1 : left ? f(T.left, { n: left }) : T.done) + '</b>' +
        (J.next ? esc(f(T.next, { l: J.next.name, d: J.next.d })) : '') + '</span>' + CHEV + '</button>';
    } else if (J.stuck) h += '<div class="sh-top"><small>' + esc(T.dateL) + '</small><p>' + esc(T.stuck) + '</p></div><button type="button" class="sh-next" data-sh="loans"><span><b>' + esc(T.nav[1]) + '</b></span>' + CHEV + '</button>';
    else if (a && a.salary > 0) h += '<div class="sh-top"><small>' + esc(T.dateL) + '</small><b>' + esc(T.noLoan) + '</b><p>' + esc(T.noLoanP) + '</p></div>';
    else h += '<div class="sh-top"><small>' + esc(T.dateL) + '</small><p>' + esc(T.noPlan) + '</p></div><button type="button" class="sh-next" data-td="edit"><span><b>' + esc(T.add) + '</b></span>' + CHEV + '</button>';
    h += '</section>';

    h += '<h3 class="sh-ask">' + esc(T.ask) + '</h3><div class="sh-two"><button type="button" class="sh-save" data-sh="save"><i aria-hidden="true">+</i>' + esc(T.saved) + '</button>' +
      '<button type="button" class="sh-spend" data-sh="spend"><i aria-hidden="true">−</i>' + esc(T.spent) + '</button></div>';
    if (G.todayState === 'empty' && !rested) h += '<button type="button" class="sk-link sh-nil" data-sh="nil">' + esc(T.nothing) + '</button>';

    h += '<section class="sh-book"><div class="sh-tot" aria-label="' + esc(T.month) + '"><span class="s"><small>' + esc(T.month) + ' · ' + esc(T.mSaved) + '</small><b>' + esc(inr(saved)) + '</b></span><span class="p"><small>' + esc(T.month) + ' · ' + esc(T.mSpent) + '</small><b>' + esc(inr(spent)) + '</b></span></div>';
    var last = logs.map(function (l, i) { return [l, i]; }).filter(function (x) { return x[0] && x[0].date; })
      .sort(function (x, y) { return String(y[0].date).localeCompare(String(x[0].date)) || y[1] - x[1]; }).slice(0, 3);
    if (!last.length) h += '<p class="sh-none">' + esc(T.none) + '</p>';
    else {
      h += '<ul>' + last.map(function (x) {
        var l = x[0], d = String(l.date).slice(0, 10), day = d === today ? T.today : d === o.yest ? T.yest : d.slice(8) + '/' + d.slice(5, 7), sv = l.kind !== 'spend';
        return '<li><span>' + esc(catName(l.cat || l.category, o.chipName)) + '<small>' + esc(day) + '</small></span><b class="' + (sv ? 's' : 'p') + '">' + (sv ? '+' : '−') + ' ' + esc(inr(+l.amount || 0)) + '</b></li>';
      }).join('') + '</ul><button type="button" class="sk-link" data-sh="hist">' + esc(T.all) + '</button>';
    }
    h += '</section>';

    /* one next step only */
    var r = window.MentellSkip && a && a.salary > 0 ? window.MentellSkip.report() : null, step = '';
    if (r && r.gap > 0) step = '<button type="button" class="td-next" data-sh="cut"><span><em>' + esc(T.stepL) + '</em>' + esc(f(T.gap, { a: inr(r.gap) })) + '</span>' + CHEV + '</button>';
    else if (o.first) step = '<button type="button" class="td-next" data-sh="loans"><span><em>' + esc(T.stepL) + '</em>' + esc(f(T.put, { l: o.first })) + '</span>' + CHEV + '</button>';
    h += step;
    if (J.date) h += '<p class="td-note">' + esc(T.est) + (J.out && J.out.length ? ' ' + esc(f(T.out, { l: J.out.join(', ') })) : '') + '</p>';
    return h;
  }

  /* ---------- History: every entry of the last 60 days, by day ---------- */
  function history(G, o) {
    var from = new Date(Date.parse(G.today + 'T00:00:00Z') - 60 * 864e5).toISOString().slice(0, 10), h = '<section class="sh-book sh-hist"><h3>' + esc(T.nav[2]) + '</h3>', day = '';
    var L = (call('myLogs') || []).map(function (l, i) { return [l, i]; }).filter(function (x) { return x[0] && x[0].date && String(x[0].date).slice(0, 10) >= from; })
      .sort(function (x, y) { return String(y[0].date).localeCompare(String(x[0].date)) || y[1] - x[1]; }).slice(0, 100);
    if (!L.length) return h + '<p class="sh-none">' + esc(T.none0) + '</p></section>';
    h += '<ul>';
    L.forEach(function (x) {
      var l = x[0], d = String(l.date).slice(0, 10), sv = l.kind !== 'spend', nm = catName(l.cat || l.category, o.chipName);
      if (d !== day) { day = d; h += '<li class="sh-day">' + esc(d === G.today ? T.today : d === o.yest ? T.yest : d.slice(8) + '/' + d.slice(5, 7)) + '</li>'; }
      h += '<li><span>' + esc(nm) + '</span><b class="' + (sv ? 's' : 'p') + '">' + (sv ? '+' : '−') + ' ' + esc(inr(+l.amount || 0)) + '</b>' + (l.id ? '<button type="button" class="sh-del" data-shdel="' + esc(l.id) + '" aria-label="' + esc(T.del + ': ' + nm) + '">×</button>' : '') + '</li>';
    });
    return h + '</ul></section>';
  }
  function undo(id) { var b = document.getElementById('tUndo'); if (b) { b.dataset.id = id; b.click(); } }   // the page's own undo (local + server)
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-shdel]'); if (!b) return;
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = T.del; setTimeout(function () { if (b.isConnected) { b.classList.remove('sure'); b.textContent = '×'; } }, 4000); return; }   // second tap removes it
    undo(b.getAttribute('data-shdel')); track('sh_delete');
  });

  /* ---------- after a log: one line with Undo, never a pop-up to close ---------- */
  var bar = null, barT = 0;
  function toast(text, sub, undoId) {
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'sh-toast'; bar.setAttribute('role', 'status'); document.body.appendChild(bar);
      if (LANG === 'ar') bar.dir = 'rtl';
      bar.addEventListener('click', function (e) {
        var u = e.target.closest('[data-shundo]'); if (!u) return;
        undo(u.getAttribute('data-shundo'));
        bar.hidden = true; track('sh_undo');
      });
    }
    bar.innerHTML = '<span><b>' + esc(text) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + (undoId ? '<button type="button" data-shundo="' + esc(undoId) + '">' + esc(T.undo) + '</button>' : '');
    bar.hidden = false; clearTimeout(barT); barT = setTimeout(function () { bar.hidden = true; }, 7000);
  }
  function after(before, entry) {
    var R = call('roadState'), save = entry.kind !== 'spend', gain = save && R && before.road != null ? R.gain - before.road : 0;
    toast(f(save ? T.tSaved : T.tSpent, { a: inr(entry.amount) }), gain >= .04 ? f(S.rewDate, { n: span(gain), d: call('roadDate', R.start, R.now.months) }) : '', entry.id);
    try { var F = window.MentellFriends; if (F && F.sfx) { F.sfx('chirp', 2); if (save) F.sfx('clink'); } } catch (e) {}
    var t = $('.sh-trip'); if (t && save && !reduced) { t.classList.add('up'); setTimeout(function () { t.classList.remove('up'); }, 1200); }
    track('sh_logged', { kind: entry.kind, closer: gain >= .04 ? 1 : 0 });
  }

  /* ---------- taps ---------- */
  function go(tab) { var b = $('.td [data-tdtab="' + tab + '"]'); if (b) b.click(); try { window.scrollTo(0, 0); } catch (e) {} }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sh]'); if (!b) return;
    var k = b.getAttribute('data-sh'), M = window.MentellToday, K = window.MentellSkip;
    track('sh_tap', { to: k });
    if (bar && k !== 'nil') bar.hidden = true;
    if (k === 'save' || k === 'spend') M.open(k, false);
    else if (k === 'loans') go('way');
    else if (k === 'hist') go('progress');
    else if (k === 'cut') K.open('audit', { step: 3 });
    else if (k === 'count') { M.close(); K.open('check'); }
    else if (k === 'nil') { M.rest(M.game().today); M.render(); toast(T.noted, '', ''); }
  });

  window.MentellHome = { v: 1, on: on, html: html, history: history, after: after, catName: catName, T: T };
})();
