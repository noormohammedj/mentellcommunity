/* =====================================================================
   [v43, 22 Dec 2026] Mentell buying path: the words of the free steps, the free result and the
   price screen, in every page language, in ONE file.

   Pages only carry the slots:   <p data-buy="refund"></p>
   and call                      MentellBuy.fill({price, paypal, sample})
   Facts (days, refund, merchant, WhatsApp) come from MENTELL_CONFIG through MentellOffer, never typed here.
   {p} price  {d} days  {r} refund days  {m} name on the payment page  {l} registered name
   {w} support WhatsApp  {s} sample saving  {x} days until unpaid answers are deleted
   Load after /mentell-offer.js. Nothing here sends data anywhere.
   ===================================================================== */
(function () {
  'use strict';
  var K = ['step', 'kick', 'h1', 'f1', 'f2', 'f3', 'noLoan', 's1', 's2', 's3', 'priv',
    'expTotal', 'expBreak', 'resDate', 'resLeak', 'interest', 'noEmi', 'never', 'est', 'resNext', 'resCta',
    'hSooner', 'hPlan', 'hSave', 'now', 'plan', 'locked', 'monthEnd', 'opens',
    'b1', 'b2', 'b3', 'b4', 'per', 'refund', 'own', 'career', 'onTrack',
    'name', 'phone', 'why', 'mkt', 'del', 'n1In', 'n1PP', 'n2', 'n3', 'sticky',
    'sampleQ', 'sampleTag', 'sa1', 'sa2', 'sa3', 'saCut', 'saSave',
    'faq', 'q1', 'a1', 'q2', 'a2', 'q3', 'a3', 'q4', 'a4', 'q5', 'a5',
    // buttons and small labels
    'sooner', 'payBtn', 'back', 'start', 'next', 'cont', 'stExp', 'stLeft', 'stShort', 'num', 'digits', 'local', 'stuckOut'];
  var W = {
    en: ['Free result: step {i} of {n}', 'EMI pressure?', 'See when your loans end', '3 minutes', 'No WhatsApp number needed', 'The result is free', 'We don’t give loans. We give you a plan to close them.',
      'Add your loans and salary', 'See what you have left each month', 'See the date your EMIs end', 'Your answers stay on this phone while you use the free steps. If you enter your name and WhatsApp on the price screen and continue, they are saved with Mentell together with your answers, so the plan can be sent to you.',
      'Monthly home expenses, in total', 'Enter it item by item (optional)', 'EMI-free date at today’s pace', 'Habits cost you every month', 'Interest {v}', 'No EMI', 'Your EMI does not cover the interest', 'An estimate from your numbers.', 'You can end this sooner. The plan shows how.', 'Show me how',
      'You can finish your loans sooner.', 'A clear plan to close your loans.', 'See how much you can save every month.', 'At today’s pace', 'With your plan', 'Your new date opens after payment', 'Left at month-end now', 'Opens after payment',
      'Which loan to close first', 'What to cut each month', '{d}-day tracker + PDF', 'WhatsApp help from Noor', 'one time · {d} days · no auto-debit', 'Not happy? Full refund within {r} days.', 'I closed all my own loans. Now I help you close yours.', '{y} years at {f}', '{n} people on track ({a})',
      'Your name', 'WhatsApp number', 'When you continue, your name, WhatsApp and answers are saved for your plan and help. No spam, no loan calls.', 'Also send me Noor’s new videos and offers (optional)', 'If you don’t pay, your details are deleted in {x} days.', 'Pay {p} by UPI or card', 'Pay {p} on PayPal', 'Come back to this page', 'Your plan opens', '{p} · {d} days · No auto-debit',
      'See a sample plan', 'Sample, not yours', '1. Close first: credit card, 36%', '2. Then: app loan, 30%', '3. Last: bike loan, 11%', 'Order food half as often, stop cigarettes', '+ {s} a month',
      'Questions before you pay', 'Will money be taken again?', 'No. You pay once for {d} days. There is no subscription. Pay {p} again only if you want to.', 'How do I get a refund?', 'Message WhatsApp {w} within {r} days. You get the full {p} back.', 'Who am I paying?', '“{m}”. The registered business name is {l}.', 'Do you give loans?', 'No. You get a plan to close the loans you have.', 'Is the date guaranteed?', 'No. All dates are estimates from your numbers. This is education, not investment advice.',
      'Up to {g} sooner', 'Pay {p} and open my plan', 'Back', 'Start', 'Next', 'Continue', 'Expenses', 'Left', 'Short', 'Number', '10 digits', 'About {v} in your currency. PayPal or your bank sets the exact amount.', 'Payment app not opening? Open this page in {b}'],
    tl: ['Free result: step {i}/{n}', 'EMI pressure-a?', 'Free EMI-free date', '3 nimisham', 'WhatsApp thevai illa', 'Result free', 'Loan thara maaten. Close panna plan tharen.',
      'Unga loan-um salary-um podunga', 'Maasam evlo meedhi nu paarunga', 'EMI eppo mudiyum nu paarunga', '',
      'Maasam veetu selavu, motham', 'Breakup podunga (optional)', 'Ippo irukura maari pona EMI-free date', 'Habits-la maasa leak', 'Interest {v}', 'EMI illa', 'EMI interest-a kooda cover aagala', 'Unga numbers vachu podra estimate.', 'Idha seekiram mudikka mudiyum. Eppadi nu plan kaattum.', 'Eppadi nu kaattunga',
      'Unga loan-a seekiram mudikkalaam.', 'Loan close panna oru clear plan.', 'Maasam evlo save panna mudiyum nu paarunga.', 'Ippo irukura maari', 'Mentell plan-oda', 'Pudhu date pay panna apram theriyum', 'Ippo maasa kadaisi-la', 'Pay panna apram theriyum',
      'Edha first close pannanum', 'Maasam edhai cut pannanum', '{d} naal tracker + PDF', 'Noor-kitta WhatsApp help', 'ore oru thadavai · {d} naal · auto-debit illa', 'Pidikkalana {r} naal-kulla full refund.', 'Naan en loan ellam close pannen. Ippo ungalukku help panren.', '{y} varusham {f}-la vela', '{n} per track-la ({a})',
      'Unga peyar', 'WhatsApp number', 'Continue panna peyar, WhatsApp, answers save aagum. Spam illa, loan call illa.', 'Noor-oda pudhu video / offer-um anuppunga (optional)', 'Pay pannalana unga details {x} naal-la delete aagidum.', '{p} UPI / card-la pay pannunga', '{p} PayPal-la pay pannunga', 'Indha page-ku thirumba vaanga', 'Plan thaanaa open aagum', '{p} · {d} naal · Auto-debit illa',
      'Sample plan paarunga', 'SAMPLE · Ungaludhu illa', '1. First close: credit card, 36%', '2. Adutha: app loan, 30%', '3. Kadaisi: bike loan, 11%', 'Swiggy paadhi, cigarette stop', '+ {s} / maasam',
      'Pay panna munnaadi kelvigal', 'Thirumba panam cut aaguma?', 'Illa. {d} naal-ku ore oru thadavai pay. Subscription illa. Venumna mattum thirumba {p} kattalaam.', 'Refund eppadi?', '{r} naal-kulla WhatsApp {w}-ku message pannunga. Full {p} thirumba varum.', 'Yaarukku pay panren?', '"{m}" nu varum. Registered business name {l}.', 'Loan tharuveengala?', 'Illa. Irukura loan-a close panna plan tharom.', 'Date guarantee-a?', 'Illa. Ellaa date-um unga numbers vachu podra estimate. Idhu education mattum, investment advice illa.',
      '{g} varaikkum seekiram', '{p} pay panni en plan open pannunga', 'Back', 'Start pannunga', 'Next', 'Continue', 'Selavu', 'Meedhi', 'Short', 'Number', '10 digits', 'Unga currency-la sumaar {v}. Exact amount-a PayPal illa unga bank decide pannum.', 'Payment app open aagalaiyaa? Indha page-a {b}-la open pannunga'],
    ta: ['இலவச result: படி {i}/{n}', 'EMI அழுத்தமா?', 'இலவச EMI-முடியும் தேதி', '3 நிமிடம்', 'WhatsApp தேவை இல்லை', 'Result இலவசம்', 'கடன் தர மாட்டேன். கடனை மூட திட்டம் தருவேன்.',
      'உங்கள் கடன், சம்பளம் போடுங்கள்', 'மாதம் எவ்வளவு மீதம் என்று பாருங்கள்', 'EMI எப்போது முடியும் என்று பாருங்கள்', '',
      'மாத வீட்டு செலவு, மொத்தம்', 'பிரித்துப் போடுங்கள் (விருப்பம்)', 'இப்படியே போனால் EMI முடியும் தேதி', 'பழக்கங்களில் மாத கசிவு', 'வட்டி {v}', 'EMI இல்லை', 'EMI வட்டியைக் கூட மூடவில்லை', 'உங்கள் எண்களை வைத்து போடும் கணிப்பு.', 'இதை சீக்கிரம் முடிக்கலாம். எப்படி என்று திட்டம் காட்டும்.', 'எப்படி என்று காட்டுங்கள்',
      'உங்கள் கடனை சீக்கிரம் முடிக்கலாம்.', 'கடனை மூட ஒரு தெளிவான திட்டம்.', 'மாதம் எவ்வளவு சேமிக்கலாம் என்று பாருங்கள்.', 'இப்படியே போனால்', 'Mentell திட்டத்துடன்', 'புதிய தேதி பணம் செலுத்திய பின் தெரியும்', 'இப்போது மாத கடைசியில்', 'பணம் செலுத்திய பின் தெரியும்',
      'எந்த கடனை முதலில் மூடணும்', 'மாதம் எதைக் குறைக்கணும்', '{d} நாள் டிராக்கர் + PDF', 'Noor-இடம் WhatsApp உதவி', 'ஒரே முறை · {d} நாள் · ஆட்டோ-டெபிட் இல்லை', 'பிடிக்கவில்லை என்றால் {r} நாட்களுக்குள் முழு பணமும் திரும்ப.', 'நான் என் கடன்கள் எல்லாவற்றையும் அடைத்தேன். இப்போது உங்களுக்கு உதவுகிறேன்.', '{y} ஆண்டுகள் {f}-ல் பணி', '{n} பேர் திட்டப்படி ({a})',
      'உங்கள் பெயர்', 'WhatsApp எண்', 'தொடர்ந்தால் பெயர், WhatsApp, பதில்கள் சேமிக்கப்படும். ஸ்பேம் இல்லை, கடன் அழைப்பு இல்லை.', 'Noor-இன் புதிய வீடியோ / ஆஃபரும் அனுப்புங்கள் (விருப்பம்)', 'பணம் செலுத்தவில்லை என்றால் உங்கள் விவரங்கள் {x} நாளில் நீக்கப்படும்.', '{p} UPI / கார்டில் செலுத்துங்கள்', '{p} PayPal-ல் செலுத்துங்கள்', 'இந்தப் பக்கத்துக்கு திரும்ப வாருங்கள்', 'திட்டம் தானாகத் திறக்கும்', '{p} · {d} நாள் · ஆட்டோ-டெபிட் இல்லை',
      'மாதிரி திட்டம் பாருங்கள்', 'மாதிரி · SAMPLE · உங்களுடையது அல்ல', '1. முதலில் மூட: கிரெடிட் கார்டு, 36%', '2. அடுத்து: ஆப் லோன், 30%', '3. கடைசி: பைக் லோன், 11%', 'Swiggy பாதி, சிகரெட் நிறுத்தம்', '+ {s} / மாதம்',
      'பணம் செலுத்தும் முன் கேள்விகள்', 'மீண்டும் பணம் கழிக்கப்படுமா?', 'இல்லை. {d} நாட்களுக்கு ஒரே முறை கட்டணம். சந்தா இல்லை. வேண்டுமென்றால் மட்டும் மீண்டும் {p} கட்டலாம்.', 'பணம் திரும்ப எப்படி?', '{r} நாட்களுக்குள் WhatsApp {w}-க்கு செய்தி அனுப்புங்கள். முழு {p} திரும்பக் கிடைக்கும்.', 'யாருக்கு பணம் செலுத்துகிறேன்?', '"{m}" என்று வரும். பதிவு செய்யப்பட்ட வணிகப் பெயர் {l}.', 'கடன் தருவீர்களா?', 'இல்லை. இருக்கும் கடனை மூட திட்டம் தருகிறோம்.', 'தேதி உறுதியா?', 'இல்லை. எல்லா தேதிகளும் உங்கள் எண்களை வைத்த கணிப்பு. இது கல்வி மட்டும், முதலீட்டு ஆலோசனை அல்ல.',
      '{g} வரை சீக்கிரம்', '{p} செலுத்தி திட்டத்தைத் திற', 'பின்', 'தொடங்கு', 'அடுத்து', 'தொடரவும்', 'செலவு', 'மீதம்', 'குறைவு', 'எண்', '10 இலக்கம்', 'உங்கள் நாணயத்தில் சுமார் {v}. சரியான தொகையை PayPal அல்லது வங்கி முடிவு செய்யும்.', 'கட்டண ஆப் திறக்கவில்லையா? இந்தப் பக்கத்தை {b}-இல் திறக்கவும்'],
    hi: ['मुफ़्त नतीजा: चरण {i}/{n}', 'EMI का बोझ?', 'देखें, लोन कब ख़त्म होंगे', '3 मिनट', 'WhatsApp नंबर नहीं चाहिए', 'नतीजा मुफ़्त', 'हम लोन नहीं देते। लोन बंद करने का प्लान देते हैं।',
      'अपने लोन और सैलरी डालें', 'देखें, हर महीने कितना बचता है', 'देखें, EMI कब ख़त्म होगी', 'मुफ़्त चरणों में आपके जवाब इसी फ़ोन में रहते हैं। कीमत वाली स्क्रीन पर नाम और WhatsApp डालकर आगे बढ़ने पर वे आपके जवाबों के साथ Mentell में सेव होते हैं, ताकि प्लान आपको भेजा जा सके।',
      'घर का महीने का कुल खर्च', 'एक-एक करके डालें (वैकल्पिक)', 'ऐसे ही चला तो EMI-मुक्त तारीख', 'आदतों पर हर महीने खर्च', 'ब्याज {v}', 'कोई EMI नहीं', 'EMI से ब्याज भी पूरा नहीं होता', 'आपके आंकड़ों से निकला अनुमान।', 'यह जल्दी ख़त्म हो सकता है। प्लान बताएगा कैसे।', 'कैसे, दिखाइए',
      'आपके लोन जल्दी ख़त्म हो सकते हैं।', 'लोन बंद करने का साफ़ प्लान।', 'देखें, हर महीने कितना बचा सकते हैं।', 'ऐसे ही चला तो', 'आपके प्लान के साथ', 'नई तारीख भुगतान के बाद दिखेगी', 'अभी महीने के आखिर में', 'भुगतान के बाद दिखेगा',
      'पहले कौन सा लोन बंद करें', 'हर महीने क्या कम करें', '{d} दिन का ट्रैकर + PDF', 'Noor से WhatsApp मदद', 'एक बार · {d} दिन · कोई ऑटो-डेबिट नहीं', 'पसंद नहीं आया? {r} दिन में पूरा पैसा वापस।', 'मैंने अपने सारे लोन बंद किए। अब आपके लोन बंद कराने में मदद।', '{f} में {y} साल', '{n} लोग सही राह पर ({a})',
      'आपका नाम', 'WhatsApp नंबर', 'आगे बढ़ने पर नाम, WhatsApp और जवाब प्लान और मदद के लिए सेव होते हैं। कोई स्पैम नहीं, लोन वाली कॉल नहीं।', 'Noor के नए वीडियो और ऑफ़र भी भेजें (वैकल्पिक)', 'भुगतान नहीं किया तो आपकी जानकारी {x} दिन में मिटा दी जाएगी।', 'UPI या कार्ड से {p} दें', 'PayPal पर {p} दें', 'इसी पेज पर लौटें', 'प्लान खुल जाएगा', '{p} · {d} दिन · ऑटो-डेबिट नहीं',
      'नमूना प्लान देखें', 'नमूना, आपका नहीं', '1. पहले बंद करें: क्रेडिट कार्ड, 36%', '2. फिर: ऐप लोन, 30%', '3. आखिर में: बाइक लोन, 11%', 'बाहर से खाना आधा, सिगरेट बंद', '+ {s} हर महीने',
      'भुगतान से पहले के सवाल', 'क्या दोबारा पैसे कटेंगे?', 'नहीं। {d} दिन के लिए एक ही बार भुगतान। कोई सब्सक्रिप्शन नहीं। चाहें तभी दोबारा {p} दें।', 'पैसा वापस कैसे मिलेगा?', '{r} दिन के अंदर WhatsApp {w} पर मैसेज करें। पूरा {p} वापस मिलेगा।', 'भुगतान किसे जा रहा है?', '“{m}” को। रजिस्टर्ड बिज़नेस नाम {l} है।', 'क्या आप लोन देते हैं?', 'नहीं। आपके मौजूदा लोन बंद करने का प्लान मिलता है।', 'क्या तारीख पक्की है?', 'नहीं। सभी तारीखें आपके आंकड़ों से निकले अनुमान हैं। यह शिक्षा है, निवेश सलाह नहीं।',
      '{g} तक पहले', '{p} देकर मेरा प्लान खोलें', 'पीछे', 'शुरू करें', 'आगे', 'जारी रखें', 'खर्च', 'बचा', 'कमी', 'नंबर', '10 अंक', 'आपकी मुद्रा में लगभग {v}। सही रकम PayPal या आपका बैंक तय करता है।', 'पेमेंट ऐप नहीं खुल रहा? यह पेज {b} में खोलें'],
    es: ['Resultado gratis: paso {i} de {n}', '¿Te agobian las cuotas?', 'Mira cuándo terminan tus préstamos', '3 minutos', 'Sin dar tu WhatsApp', 'El resultado es gratis', 'No damos préstamos. Te damos un plan para terminarlos.',
      'Añade tus préstamos y tu sueldo', 'Mira cuánto te queda cada mes', 'Mira cuándo terminan tus cuotas', 'Tus respuestas se quedan en este teléfono durante los pasos gratis. Si en la pantalla del precio escribes tu nombre y WhatsApp y continúas, se guardan en Mentell junto con tus respuestas para poder enviarte el plan.',
      'Gastos del hogar al mes, en total', 'Escribirlos uno por uno (opcional)', 'Fecha sin cuotas al ritmo actual', 'Tus hábitos cuestan al mes', 'Intereses {v}', 'Sin cuotas', 'Tu cuota no cubre ni los intereses', 'Es una estimación con tus números.', 'Puedes terminar antes. El plan te muestra cómo.', 'Muéstrame cómo',
      'Puedes terminar tus préstamos antes.', 'Un plan claro para terminar tus préstamos.', 'Mira cuánto puedes ahorrar cada mes.', 'Al ritmo actual', 'Con tu plan', 'Tu nueva fecha se abre después del pago', 'Ahora, a fin de mes', 'Se abre después del pago',
      'Qué préstamo terminar primero', 'Qué recortar cada mes', 'Registro de {d} días + PDF', 'Ayuda de Noor por WhatsApp', 'pago único · {d} días · sin cargos automáticos', '¿No te convence? Reembolso total en {r} días.', 'Terminé de pagar todos mis préstamos. Ahora te ayudo con los tuyos.', '{y} años en {f}', '{n} personas en camino ({a})',
      'Tu nombre', 'Número de WhatsApp', 'Al continuar, guardamos tu nombre, WhatsApp y respuestas para tu plan y ayudarte. Sin spam ni llamadas de préstamos.', 'Envíame también los vídeos y ofertas de Noor (opcional)', 'Si no pagas, tus datos se borran en {x} días.', 'Paga {p} con UPI o tarjeta', 'Paga {p} en PayPal', 'Vuelve a esta página', 'Tu plan se abre', '{p} · {d} días · Pago único',
      'Ver un plan de ejemplo', 'Ejemplo, no es el tuyo', '1. Primero: tarjeta de crédito, 36%', '2. Después: préstamo por app, 30%', '3. Al final: préstamo de moto, 11%', 'La mitad de comida a domicilio, sin tabaco', '+ {s} al mes',
      'Preguntas antes de pagar', '¿Me volverán a cobrar?', 'No. Pagas una vez por {d} días. No hay suscripción. Vuelve a pagar {p} solo si quieres.', '¿Cómo pido el reembolso?', 'Escribe al WhatsApp {w} en {r} días. Te devolvemos los {p} completos.', '¿A quién pago?', 'A «{m}». El nombre registrado de la empresa es {l}.', '¿Dan préstamos?', 'No. Recibes un plan para terminar los que ya tienes.', '¿La fecha está garantizada?', 'No. Todas las fechas son estimaciones con tus números. Es educación, no asesoría de inversión.',
      'Hasta {g} antes', 'Pagar {p} y abrir mi plan', 'Atrás', 'Empezar', 'Siguiente', 'Continuar', 'Gastos', 'Queda', 'Falta', 'Número', '10 dígitos', 'Unos {v} en tu moneda. PayPal o tu banco fija el importe exacto.', '¿No se abre la app de pago? Abre esta página en {b}'],
    fr: ['Résultat gratuit : étape {i} sur {n}', 'Trop de mensualités ?', 'Voyez quand vos prêts se terminent', '3 minutes', 'Sans donner votre WhatsApp', 'Le résultat est gratuit', 'Nous ne prêtons pas d’argent. Nous vous donnons un plan pour finir vos prêts.',
      'Ajoutez vos prêts et votre salaire', 'Voyez ce qu’il vous reste chaque mois', 'Voyez la date de fin de vos mensualités', 'Vos réponses restent sur ce téléphone pendant les étapes gratuites. Si vous entrez votre nom et votre WhatsApp sur l’écran du prix et continuez, ils sont enregistrés chez Mentell avec vos réponses, pour pouvoir vous envoyer le plan.',
      'Dépenses du foyer par mois, au total', 'Les saisir une par une (facultatif)', 'Date de fin au rythme actuel', 'Vos habitudes coûtent par mois', 'Intérêts {v}', 'Aucune mensualité', 'Votre mensualité ne couvre pas les intérêts', 'Une estimation à partir de vos chiffres.', 'Vous pouvez finir plus tôt. Le plan montre comment.', 'Montrez-moi comment',
      'Vous pouvez finir vos prêts plus tôt.', 'Un plan clair pour finir vos prêts.', 'Voyez combien vous pouvez économiser chaque mois.', 'Au rythme actuel', 'Avec votre plan', 'Votre nouvelle date s’affiche après le paiement', 'Aujourd’hui, en fin de mois', 'S’affiche après le paiement',
      'Quel prêt finir en premier', 'Quoi réduire chaque mois', 'Suivi de {d} jours + PDF', 'Aide de Noor sur WhatsApp', 'une seule fois · {d} jours · sans prélèvement automatique', 'Pas satisfait ? Remboursement complet sous {r} jours.', 'J’ai remboursé tous mes prêts. Je vous aide à finir les vôtres.', '{y} ans chez {f}', '{n} personnes sur la bonne voie ({a})',
      'Votre nom', 'Numéro WhatsApp', 'En continuant, votre nom, WhatsApp et réponses sont enregistrés pour votre plan et l’aide. Pas de spam, pas d’appels pour des prêts.', 'Envoyez-moi aussi les vidéos et offres de Noor (facultatif)', 'Sans paiement, vos données sont supprimées en {x} jours.', 'Payez {p} par UPI ou carte', 'Payez {p} sur PayPal', 'Revenez sur cette page', 'Votre plan s’ouvre', '{p} · {d} jours · Paiement unique',
      'Voir un exemple de plan', 'Exemple, pas le vôtre', '1. D’abord : carte de crédit, 36 %', '2. Ensuite : prêt sur application, 30 %', '3. En dernier : prêt moto, 11 %', 'Moitié moins de repas livrés, plus de cigarettes', '+ {s} par mois',
      'Questions avant de payer', 'Serai-je débité à nouveau ?', 'Non. Vous payez une fois pour {d} jours. Pas d’abonnement. Vous repayez {p} seulement si vous le voulez.', 'Comment être remboursé ?', 'Écrivez au WhatsApp {w} sous {r} jours. Les {p} vous sont rendus en entier.', 'Qui est-ce que je paie ?', '« {m} ». Le nom enregistré de l’entreprise est {l}.', 'Proposez-vous des prêts ?', 'Non. Vous recevez un plan pour finir ceux que vous avez.', 'La date est-elle garantie ?', 'Non. Toutes les dates sont des estimations à partir de vos chiffres. C’est de l’éducation, pas un conseil en investissement.',
      'Jusqu’à {g} plus tôt', 'Payer {p} et ouvrir mon plan', 'Retour', 'Commencer', 'Suivant', 'Continuer', 'Dépenses', 'Reste', 'Manque', 'Numéro', '10 chiffres', 'Environ {v} dans votre devise. PayPal ou votre banque fixe le montant exact.', 'L’appli de paiement ne s’ouvre pas ? Ouvrez cette page dans {b}'],
    de: ['Gratis-Ergebnis: Schritt {i} von {n}', 'Zu viele Raten?', 'Sieh, wann deine Kredite enden', '3 Minuten', 'Ohne WhatsApp-Nummer', 'Das Ergebnis ist gratis', 'Wir geben keine Kredite. Du bekommst einen Plan, sie abzuzahlen.',
      'Kredite und Gehalt eintragen', 'Sehen, was jeden Monat übrig bleibt', 'Sehen, wann deine Raten enden', 'Deine Antworten bleiben in den Gratis-Schritten auf diesem Handy. Wenn du auf der Preisseite Name und WhatsApp eingibst und fortfährst, werden sie mit deinen Antworten bei Mentell gespeichert, damit wir dir den Plan schicken können.',
      'Haushaltskosten im Monat, gesamt', 'Einzeln eintragen (optional)', 'Ratenfrei beim jetzigen Tempo', 'Gewohnheiten kosten im Monat', 'Zinsen {v}', 'Keine Raten', 'Deine Rate deckt nicht einmal die Zinsen', 'Eine Schätzung aus deinen Zahlen.', 'Das geht schneller. Der Plan zeigt wie.', 'Zeig mir wie',
      'Du kannst deine Kredite früher abzahlen.', 'Ein klarer Plan, um deine Kredite abzuzahlen.', 'Sieh, wie viel du jeden Monat sparen kannst.', 'Beim jetzigen Tempo', 'Mit deinem Plan', 'Dein neues Datum siehst du nach der Zahlung', 'Jetzt am Monatsende', 'Siehst du nach der Zahlung',
      'Welchen Kredit zuerst abzahlen', 'Was du monatlich kürzt', '{d}-Tage-Tracker + PDF', 'Hilfe von Noor per WhatsApp', 'einmalig · {d} Tage · keine automatische Abbuchung', 'Nicht zufrieden? Volle Erstattung in {r} Tagen.', 'Ich habe alle meine Kredite abbezahlt. Jetzt helfe ich dir.', '{y} Jahre bei {f}', '{n} Menschen auf Kurs ({a})',
      'Dein Name', 'WhatsApp-Nummer', 'Wenn du fortfährst, speichern wir Name, WhatsApp und Antworten für deinen Plan und Hilfe. Kein Spam, keine Kreditanrufe.', 'Schickt mir auch Noors neue Videos und Angebote (optional)', 'Ohne Zahlung werden deine Daten in {x} Tagen gelöscht.', '{p} per UPI oder Karte zahlen', '{p} mit PayPal zahlen', 'Zu dieser Seite zurückkommen', 'Dein Plan öffnet sich', '{p} · {d} Tage · Einmalig',
      'Beispielplan ansehen', 'Beispiel, nicht deiner', '1. Zuerst: Kreditkarte, 36 %', '2. Dann: App-Kredit, 30 %', '3. Zuletzt: Motorradkredit, 11 %', 'Halb so oft Essen bestellen, keine Zigaretten', '+ {s} im Monat',
      'Fragen vor der Zahlung', 'Wird noch einmal abgebucht?', 'Nein. Du zahlst einmal für {d} Tage. Kein Abo. {p} zahlst du nur wieder, wenn du willst.', 'Wie bekomme ich mein Geld zurück?', 'Schreib innerhalb von {r} Tagen an WhatsApp {w}. Du bekommst {p} komplett zurück.', 'Wen bezahle ich?', '„{m}“. Der eingetragene Firmenname ist {l}.', 'Gebt ihr Kredite?', 'Nein. Du bekommst einen Plan, deine Kredite abzuzahlen.', 'Ist das Datum garantiert?', 'Nein. Alle Daten sind Schätzungen aus deinen Zahlen. Das ist Bildung, keine Anlageberatung.',
      'Bis zu {g} früher', '{p} zahlen, Plan öffnen', 'Zurück', 'Starten', 'Weiter', 'Fortfahren', 'Ausgaben', 'Übrig', 'Fehlt', 'Nummer', '10 Ziffern', 'Etwa {v} in deiner Währung. PayPal oder deine Bank bestimmt den genauen Betrag.', 'Bezahl-App öffnet sich nicht? Öffne diese Seite in {b}'],
    ar: ['نتيجة مجانية: الخطوة {i} من {n}', 'هل ترهقك الأقساط؟', 'اعرف متى تنتهي قروضك', '3 دقائق', 'من دون رقم WhatsApp', 'النتيجة مجانية', 'لا نقدّم قروضًا. نعطيك خطة لإنهائها.',
      'أضف قروضك وراتبك', 'اعرف ما يتبقى لك كل شهر', 'اعرف متى تنتهي أقساطك', 'تبقى إجاباتك على هذا الهاتف خلال الخطوات المجانية. إذا كتبت اسمك ورقم WhatsApp في شاشة السعر وتابعت، تُحفظ لدى Mentell مع إجاباتك حتى نرسل لك الخطة.',
      'مصاريف البيت الشهرية، الإجمالي', 'أدخلها بندًا بندًا (اختياري)', 'موعد انتهاء الأقساط بالوتيرة الحالية', 'تكلفة عاداتك كل شهر', 'الفائدة {v}', 'لا توجد أقساط', 'قسطك لا يغطي حتى الفائدة', 'تقدير مبني على أرقامك.', 'يمكنك الانتهاء أبكر. الخطة تريك كيف.', 'أرني كيف',
      'يمكنك إنهاء قروضك أبكر.', 'خطة واضحة لإنهاء قروضك.', 'اعرف كم يمكنك أن توفّر كل شهر.', 'بالوتيرة الحالية', 'مع خطتك', 'يظهر موعدك الجديد بعد الدفع', 'الآن في نهاية الشهر', 'يظهر بعد الدفع',
      'أي قرض تنهيه أولًا', 'ماذا تقلّل كل شهر', 'متابعة {d} يومًا + PDF', 'مساعدة Noor على WhatsApp', 'مرة واحدة · {d} يومًا · بلا خصم تلقائي', 'لم تعجبك؟ استرداد كامل خلال {r} أيام.', 'أنهيت كل قروضي. والآن أساعدك على إنهاء قروضك.', '{y} سنة في {f}', '{n} شخصًا على الطريق ({a})',
      'اسمك', 'رقم WhatsApp', 'عند المتابعة يُحفظ اسمك ورقم WhatsApp وإجاباتك من أجل خطتك ومساعدتك. لا رسائل مزعجة ولا مكالمات قروض.', 'أرسلوا لي أيضًا فيديوهات Noor الجديدة والعروض (اختياري)', 'إذا لم تدفع، تُحذف بياناتك خلال {x} يومًا.', 'ادفع {p} عبر UPI أو البطاقة', 'ادفع {p} على PayPal', 'عد إلى هذه الصفحة', 'تفتح خطتك', '{p} · {d} يومًا · بلا خصم تلقائي',
      'شاهد نموذج خطة', 'نموذج، ليس خطتك', '1. أولًا: بطاقة ائتمان، 36%', '2. ثم: قرض تطبيق، 30%', '3. أخيرًا: قرض دراجة، 11%', 'نصف طلبات الطعام، والتوقف عن السجائر', '+ {s} في الشهر',
      'أسئلة قبل الدفع', 'هل سيُخصم المال مرة أخرى؟', 'لا. تدفع مرة واحدة مقابل {d} يومًا. لا يوجد اشتراك. ادفع {p} مجددًا فقط إذا أردت.', 'كيف أسترد المبلغ؟', 'راسل WhatsApp {w} خلال {r} أيام. يعود إليك مبلغ {p} كاملًا.', 'لمن أدفع؟', '«{m}». الاسم التجاري المسجّل هو {l}.', 'هل تقدّمون قروضًا؟', 'لا. تحصل على خطة لإنهاء قروضك الحالية.', 'هل الموعد مضمون؟', 'لا. كل المواعيد تقديرات مبنية على أرقامك. هذا محتوى تعليمي وليس نصيحة استثمارية.',
      'أبكر حتى {g}', 'ادفع {p} وافتح خطتي', 'رجوع', 'ابدأ', 'التالي', 'متابعة', 'المصاريف', 'المتبقي', 'العجز', 'الرقم', '10 أرقام', 'حوالي {v} بعملتك. يحدد PayPal أو بنكك المبلغ الدقيق.', 'تطبيق الدفع لا يفتح؟ افتح هذه الصفحة في {b}'],
    zh: ['免费结果：第 {i} 步，共 {n} 步', '月供压力大？', '看看贷款什么时候还清', '3分钟', '无需填写WhatsApp', '结果免费', '我们不放贷，只给你一份还清贷款的计划。',
      '填写贷款和工资', '看看每月还剩多少', '看看月供哪天结束', '免费步骤中，你的回答只保存在这部手机上。如果你在价格页填写姓名和WhatsApp并继续，它们会与你的回答一起保存到Mentell，以便把计划发给你。',
      '每月家庭开支总额', '逐项填写（可选）', '按现在的速度，还清日期', '习惯每月花费', '利息 {v}', '没有月供', '月供连利息都不够还', '根据你的数字估算。', '你可以更早还清。计划会告诉你怎么做。', '告诉我怎么做',
      '你可以更早还清贷款。', '一份清楚的还款计划。', '看看你每月能省多少。', '按现在的速度', '按你的计划', '付款后显示新的日期', '现在的月底', '付款后显示',
      '先还哪笔贷款', '每月该减少什么', '{d}天记录 + PDF', 'Noor的WhatsApp帮助', '一次付款 · {d}天 · 不自动扣款', '不满意？{r}天内全额退款。', '我还清了自己所有的贷款，现在来帮你。', '在{f}工作{y}年', '{n}人正按计划进行（{a}）',
      '你的姓名', 'WhatsApp号码', '继续后，你的姓名、WhatsApp和回答会被保存，用于计划和帮助。没有垃圾信息，没有贷款电话。', '也把Noor的新视频和优惠发给我（可选）', '如果不付款，你的资料会在{x}天内删除。', '用UPI或银行卡支付{p}', '在PayPal支付{p}', '回到这个页面', '计划自动打开', '{p} · {d}天 · 不自动扣款',
      '看一份示例计划', '示例，不是你的', '1. 先还：信用卡，36%', '2. 再还：App贷款，30%', '3. 最后：摩托车贷款，11%', '外卖减半，戒烟', '+ 每月{s}',
      '付款前的问题', '会再次扣款吗？', '不会。一次付款，使用{d}天，没有订阅。只有你愿意时才再付{p}。', '怎么退款？', '{r}天内发消息到WhatsApp {w}，{p}全额退回。', '钱付给谁？', '“{m}”。注册名称是{l}。', '你们放贷吗？', '不放贷。你得到的是还清现有贷款的计划。', '日期有保证吗？', '没有。所有日期都是根据你的数字估算的。这是理财知识，不是投资建议。',
      '最多提前{g}', '支付{p}，打开计划', '返回', '开始', '下一步', '继续', '开支', '剩余', '缺口', '号码', '10位数字', '约合{v}。确切金额由PayPal或你的银行决定。', '支付应用打不开？请在 {b} 中打开此页'],
    ja: ['無料の結果：{n}ステップ中{i}', '返済が苦しいですか？', 'ローンがいつ終わるか確認', '3分', 'WhatsApp番号は不要', '結果は無料', 'お金は貸しません。返し終えるためのプランをお渡しします。',
      'ローンと給料を入力', '毎月いくら残るかを確認', '返済が終わる日を確認', '無料ステップの回答はこのスマホだけに残ります。料金画面で名前とWhatsAppを入力して進むと、プランをお送りするために回答と一緒にMentellに保存されます。',
      '毎月の生活費（合計）', '項目ごとに入力（任意）', '今のペースでの完済日', '習慣にかかる毎月の費用', '利息 {v}', '返済なし', '返済額が利息に足りていません', 'あなたの数字からの目安です。', 'もっと早く終えられます。方法はプランで。', '方法を見る',
      'ローンはもっと早く返せます。', 'ローンを返し終えるための、わかりやすいプラン。', '毎月いくら貯められるかを確認。', '今のペース', 'プランを使うと', '新しい完済日はお支払い後に表示', '今の月末', 'お支払い後に表示',
      '先に返すローン', '毎月減らすもの', '{d}日間の記録 + PDF', 'NoorのWhatsAppサポート', '1回払い · {d}日間 · 自動引き落としなし', '合わなければ{r}日以内に全額返金。', '私は自分のローンをすべて返しました。次はあなたの番です。', '{f}で{y}年勤務', '{n}人が順調に進行中（{a}）',
      'お名前', 'WhatsApp番号', '進むと、お名前・WhatsApp・回答がプランとサポートのために保存されます。迷惑メッセージやローンの電話はありません。', 'Noorの新しい動画やお得な情報も受け取る（任意）', 'お支払いがない場合、情報は{x}日で削除されます。', 'UPIかカードで{p}を支払う', 'PayPalで{p}を支払う', 'このページに戻る', 'プランが開きます', '{p} · {d}日間 · 自動引き落としなし',
      'プランの見本を見る', '見本です。あなたのものではありません', '1. 最初に：クレジットカード 36%', '2. 次に：アプリローン 30%', '3. 最後に：バイクローン 11%', '出前を半分に、たばこをやめる', '+ 毎月{s}',
      'お支払い前の質問', 'また請求されますか？', 'いいえ。{d}日間で1回だけのお支払いです。定期購読ではありません。希望する場合だけ、もう一度{p}を支払います。', '返金の方法は？', '{r}日以内にWhatsApp {w}へご連絡ください。{p}を全額返金します。', '支払い先は？', '「{m}」です。登録事業者名は{l}です。', 'お金を貸していますか？', 'いいえ。今あるローンを返し終えるプランをお渡しします。', '日付は保証されますか？', 'いいえ。日付はすべて、あなたの数字からの目安です。教育目的であり、投資助言ではありません。',
      '最大{g}早く', '{p}を支払ってプランを開く', '戻る', '始める', '次へ', '続ける', '支出', '残り', '不足', '番号', '10桁', '現地通貨で約{v}。正確な金額はPayPalまたは銀行が決めます。', '支払いアプリが開かない場合は、このページを{b}で開いてください']
  };

  var ME = document.currentScript, PAGE_LANG = (ME && ME.getAttribute('data-lang')) || 'en';   // page language, set on the script tag
  var C = window.MENTELL_CONFIG || {}, O = window.MentellOffer || {};
  var ctx = { price: '', paypal: false, sample: '' };
  function lang() {
    var l = PAGE_LANG;
    if (l === 'ta') return window.MentellScript && window.MentellScript.get() === 'ta' ? 'ta' : 'tl';
    return W[l] ? l : 'en';
  }
  function t(key, v) {
    var i = K.indexOf(key), s = i < 0 ? '' : (W[lang()][i] || '');
    var m = { p: ctx.price || (O.price ? O.price() : ''), s: ctx.sample, d: O.days, r: O.refundDays, m: O.merchant, l: O.legal, w: O.support, x: O.deleteDays };
    if (v) Object.keys(v).forEach(function (k) { m[k] = v[k]; });
    return s.replace(/\{(\w)\}/g, function (all, k) { return m[k] == null ? all : String(m[k]); });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Who is behind this, in two short lines. Only facts switched on (ok:true) in mentell-config.js trust are shown.
  function trust() {
    var el = document.getElementById('pwTrust'); if (!el) return;
    var T = C.trust || {}, small = [];
    if (T.career && T.career.ok) small.push(t('career', { y: T.career.years, f: T.career.firms }));
    if (T.onTrack && T.onTrack.ok) small.push(t('onTrack', { n: T.onTrack.n, a: T.onTrack.asOf }));
    el.innerHTML = '<img src="' + esc(T.photo || '/noor-mohammed-mentell-founder.jpg') + '" alt="" width="52" height="52" decoding="async"><div><b>' +
      esc(T.name || 'Noor Mohammed J') + '</b><br>' + esc(T.ownLoans && T.ownLoans.ok ? t('own') : t('noLoan')) +
      (small.length ? '<br><span class="small">' + small.map(esc).join(' · ') + '</span>' : '') + '</div>';
  }
  function fill(c) {
    if (c) Object.keys(c).forEach(function (k) { ctx[k] = c[k]; });
    [].forEach.call(document.querySelectorAll('[data-buy]'), function (el) {
      var k = el.getAttribute('data-buy');
      if (k === 'n1') k = ctx.paypal ? 'n1PP' : 'n1In';
      el.textContent = k === 'del' && !O.deleteDays ? '' : t(k);
    });
    trust();
  }
  window.MentellBuy = { t: t, fill: fill, lang: lang, keys: K, words: W };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { fill(); }); else fill();
  document.addEventListener('mentell:script', function () { fill(); });
})();
