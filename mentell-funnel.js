/* =====================================================================
   [v40, 21 Dec 2026] Mentell funnel events + source tracking (privacy-safe).

   Load it right after /mentell-config.js. It:
   1. Remembers WHERE a visitor came from, first touch and last touch, in localStorage
      ('mentell_attr'): utm_source / utm_medium / utm_campaign / utm_content / utm_term,
      a reel id (?reel= or ?rid=, else utm_content), ?src=, the referrer's host and the landing path.
      [v44] Every event also carries utm_source, ref and land; MentellFunnel.orderTag() is what the
      price screen saves on the order (public.tag_order) for the admin "Sales by source" table.
      The memory survives the Razorpay round trip, so payment_success keeps its reel.
   2. window.MentellFunnel.track(event, params) sends the event to:
        - GA4 (gtag) with the source fields, and
        - the Mentell database (public.log_funnel_event) for the admin "Funnel" report.
   3. Sends landing_view once per page per visit, bio_link_landing when the link is the
      Instagram bio link (?src=bio or utm_medium=bio), and whatsapp_click for every
      wa.me / api.whatsapp.com link tap on any page.

   NEVER sent: names, phone numbers, emails, salaries, EMIs, savings or any typed amount.
   track() drops any param whose name looks like one of those, and caps every value.
   ===================================================================== */
(function () {
  'use strict';
  var C = window.MENTELL_CONFIG || {};
  var EVENTS = ['landing_view', 'calculator_start', 'calculator_step_complete', 'calculator_complete', 'calculator_result_view', 'lead_submit',
    'paywall_view', 'pay_click', 'checkout_start', 'payment_success', 'payment_failed', 'payment_pending', 'refund_request',
    'whatsapp_click', 'bio_link_landing', 'script_toggle'];
  var BLOCK = /name|phone|mobile|email|mail|salary|income|emi|amount|saving|balance|otp|password|token|secret|card|upi/i;
  var KEY = 'mentell_attr', DKEY = 'mentell_did', SKEY = 'mentell_sid';

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clip(v, n) { return String(v == null ? '' : v).replace(/[^\w\-.:/ ]/g, '').slice(0, n || 60); }

  var did = ls(DKEY); if (!did) { did = 'd' + rid(); ls(DKEY, did); }
  var sid = ss(SKEY); if (!sid) { sid = 's' + rid(); ss(SKEY, sid); }

  // ---------- attribution ----------
  var q; try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
  function g(k) { return q ? (q.get(k) || '') : ''; }
  var ref = ''; try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
  if (ref === location.hostname || /razorpay|paypal/.test(ref)) ref = '';   // our own pages and payment returns are not a source
  var touch = {
    src: clip(g('utm_source') || g('src')), medium: clip(g('utm_medium')), campaign: clip(g('utm_campaign')),
    content: clip(g('utm_content')), term: clip(g('utm_term')), reel: clip(g('reel') || g('rid') || g('utm_content')),
    ref: clip(ref), land: clip(location.pathname, 80)
  };
  if (!touch.src && /instagram/.test(ref)) touch.src = 'instagram';
  else if (!touch.src && /facebook|fb\./.test(ref)) touch.src = 'facebook';
  else if (!touch.src && /google\./.test(ref)) touch.src = 'google';
  else if (!touch.src && /whatsapp|wa\.me/.test(ref)) touch.src = 'whatsapp';
  var fresh = !!(touch.src || touch.medium || touch.campaign || touch.reel);
  var attr = {}; try { attr = JSON.parse(ls(KEY) || '{}') || {}; } catch (e) { attr = {}; }
  touch.t = Date.now();
  if (!attr.first) attr.first = fresh ? touch : { src: 'direct', land: touch.land, t: touch.t };
  if (fresh) attr.last = touch;
  else if (!attr.last) attr.last = attr.first;
  ls(KEY, JSON.stringify(attr));

  function src() {
    var l = attr.last || {}, f = attr.first || {};
    return { src: l.src || 'direct', medium: l.medium || '', campaign: l.campaign || '', reel: l.reel || '', first_src: f.src || 'direct', first_reel: f.reel || '' };
  }
  // [v44, 25 Dec 2026] What is saved on the order (public.tag_order) so admin can count sales per source.
  // Last touch = the link that brought them this time (the ad); first touch kept beside it.
  function orderTag() {
    var l = attr.last || {}, f = attr.first || {};
    var s = l.src && l.src !== 'direct' ? l.src : '';
    return { utm_source: s, utm_medium: l.medium || '', utm_campaign: l.campaign || '', utm_content: l.content || '',
      first_src: f.src || 'direct', referrer: l.ref || f.ref || '', landing_page: l.land || f.land || '' };
  }
  function page() {
    var p = location.pathname.replace(/index\.html$/, '');
    return p === '/' ? 'home' : p.replace(/^\/|\/$/g, '') || 'home';
  }
  function lang() { return (document.documentElement.getAttribute('lang') || '').slice(0, 5); }

  // ---------- send ----------
  var SB = String(C.supabaseUrl || ''), KEYP = String(C.supabasePublishableKey || '');
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var sent = window.MENTELL_FUNNEL_LOG = window.MENTELL_FUNNEL_LOG || [];   // tests read this

  function track(ev, params) {
    if (EVENTS.indexOf(ev) < 0) return false;
    var p = {}, k;
    params = params || {};
    for (k in params) {
      if (!Object.prototype.hasOwnProperty.call(params, k) || BLOCK.test(k)) continue;
      var v = params[k];
      p[k] = typeof v === 'number' || typeof v === 'boolean' ? v : clip(v, 40);
    }
    var s = src(), row = { event: ev, page: page(), lang: lang(), device: did, session: sid };
    for (k in s) row[k] = s[k];
    row.utm_source = s.src;                                   // [v44] the brief's name for it, on every event
    row.ref = clip((attr.last || {}).ref || (attr.first || {}).ref || '', 100);
    row.land = clip((attr.last || {}).land || (attr.first || {}).land || '', 100);
    if (p.step != null) row.step = +p.step || 0;
    if (p.order_ref) row.order_ref = clip(p.order_ref, 40);
    if (p.value != null) row.value = Math.round(+p.value || 0);
    if (p.currency) row.currency = clip(p.currency, 3);
    sent.push({ event: ev, params: p, row: row });
    try {
      if (typeof window.gtag === 'function') {
        var ga = { page_pillar: row.page, lang: row.lang, src: s.src, src_medium: s.medium, src_campaign: s.campaign, reel_id: s.reel, first_src: s.first_src,
          utm_source: s.src, utm_medium: s.medium, utm_campaign: s.campaign };
        for (k in p) ga[k] = p[k];
        window.gtag('event', ev, ga);
      }
    } catch (e) {}
    if (LOCAL || !/^https:\/\//.test(SB) || !KEYP || !window.fetch) return true;
    try {
      fetch((window.MentellAPI ? window.MentellAPI.url('/rest/v1/rpc/log_funnel_event') : SB + '/rest/v1/rpc/log_funnel_event'), {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', apikey: KEYP },
        body: JSON.stringify({ p: row })
      }).catch(function () {});
    } catch (e) {}
    return true;
  }
  function once(ev, params, scope) {
    var k = 'mf_' + ev + '_' + (scope || page());
    if (ss(k)) return false; ss(k, '1'); return track(ev, params);
  }

  window.MentellFunnel = { track: track, once: once, attribution: function () { return JSON.parse(JSON.stringify(attr)); }, source: src, orderTag: orderTag, events: EVENTS.slice() };

  // ---------- automatic events ----------
  function boot() {
    once('landing_view', { path: location.pathname });
    if (g('src') === 'bio' || /^bio$/i.test(g('utm_medium')) || /bio/i.test(g('utm_source'))) once('bio_link_landing', { path: location.pathname });
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      var h = a.getAttribute('href') || '';
      if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//.test(h) || /whatsapp-redirect/.test(h)) {
        track('whatsapp_click', { location: clip(a.id || (a.closest('[id]') || {}).id || '', 30), refund: /refund/i.test(decodeURIComponent(h)) });
        if (/refund/i.test(decodeURIComponent(h))) track('refund_request', { location: clip(a.id || '', 30) });
      }
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
